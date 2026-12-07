// Miniaturki modeli: jeden niewidoczny renderer, kolejka po jednym pliku naraz
// i pamięć podręczna na dysku (proces główny trzyma pliki .webp w folderze aplikacji).
import * as THREE from 'three';
import {disposeObject, loadModel} from './loaders';
import {frameCamera, placeOnFloor, setupStage} from './viewer';

const SIZE = 192;
const MAX_BYTES = 60 * 1024 * 1024;

type Job = {path: string; size: number; resolve: (url: string | null) => void};

const memory = new Map<string, string | null>();
const waiting = new Map<string, Promise<string | null>>();
let queue: Job[] = [];
let busy = false;
let stage: {renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; holder: THREE.Group} | null = null;

function getStage() {
  if (stage) return stage;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, preserveDrawingBuffer: true});
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  const scene = new THREE.Scene();
  setupStage(renderer, scene);
  const holder = new THREE.Group();
  scene.add(holder);
  stage = {renderer, scene, camera: new THREE.PerspectiveCamera(30, 1, 0.01, 1000), holder};
  return stage;
}

export function cachedThumb(path: string): string | null | undefined {
  return memory.get(path);
}

/** Miniaturka modelu albo null, gdy nie da się jej zrobić (za duży plik, błąd, sam szkielet). */
export function requestThumb(path: string, size: number): Promise<string | null> {
  if (memory.has(path)) return Promise.resolve(memory.get(path)!);
  const pending = waiting.get(path);
  if (pending) return pending;
  const promise = new Promise<string | null>(resolve => {
    queue.push({path, size, resolve});
    pump();
  }).then(url => {
    waiting.delete(path);
    return url;
  });
  waiting.set(path, promise);
  return promise;
}

/** Porzuca kolejkę po zmianie folderu: nowe wiersze zgłoszą się same. */
export function cancelThumbs() {
  for (const job of queue) {
    waiting.delete(job.path);
    job.resolve(memory.get(job.path) ?? null);
  }
  queue = [];
}

async function pump() {
  if (busy) return;
  const job = queue.shift();
  if (!job) return;
  busy = true;
  let url: string | null = null;
  try {
    url = await window.host.getThumb(job.path);
    if (!url && job.size <= MAX_BYTES) url = await render(job.path);
  } catch (err) {
    console.warn('Miniaturka:', job.path, err);
    url = null;
  }
  memory.set(job.path, url);
  job.resolve(url);
  busy = false;
  // następny plik od razu: wczytywanie i tak oddaje wątek przy każdym await, a setTimeout
  // w ukrytym oknie Chromium spowalnia do jednego wywołania na sekundę
  queueMicrotask(pump);
}

async function render(path: string): Promise<string | null> {
  const {renderer, scene, camera, holder} = getStage();
  const {object, animations} = await loadModel(path, renderer);
  try {
    let hasMesh = false;
    object.traverse(o => {
      if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) hasMesh = true;
    });
    if (!hasMesh) return null;
    holder.add(object);
    // postać z animacją: pierwsza klatka spoczynkowej animacji wygląda lepiej niż poza T
    if (animations.length) {
      const mixer = new THREE.AnimationMixer(object);
      const clip = animations.find(c => /idle/i.test(c.name)) ?? animations[0];
      mixer.clipAction(clip).play();
      mixer.update(0);
    }
    placeOnFloor(holder, object);
    frameCamera(camera, object, new THREE.Vector3(), 1.02);
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/webp', 0.86);
    return (await window.host.putThumb(path, dataUrl)) ?? dataUrl;
  } finally {
    holder.remove(object);
    disposeObject(object);
    renderer.renderLists.dispose();
  }
}
