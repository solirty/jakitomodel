// Wczytywanie modeli z dysku przez protokół asset://. Jedna funkcja dla wszystkich formatów,
// zwraca obiekt sceny, animacje i listę zasobów, których nie udało się znaleźć.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/examples/jsm/loaders/DRACOLoader.js';
import {KTX2Loader} from 'three/examples/jsm/loaders/KTX2Loader.js';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {OBJLoader} from 'three/examples/jsm/loaders/OBJLoader.js';
import {MTLLoader} from 'three/examples/jsm/loaders/MTLLoader.js';
import {STLLoader} from 'three/examples/jsm/loaders/STLLoader.js';
import {PLYLoader} from 'three/examples/jsm/loaders/PLYLoader.js';
import {ColladaLoader} from 'three/examples/jsm/loaders/ColladaLoader.js';
import {strings} from './i18n';
import {ThreeMFLoader} from 'three/examples/jsm/loaders/3MFLoader.js';
import {TGALoader} from 'three/examples/jsm/loaders/TGALoader.js';
import {DDSLoader} from 'three/examples/jsm/loaders/DDSLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {baseName, extOf, parentOf, toAssetUrl} from './path';

export const MODEL_FORMATS = ['glb', 'gltf', 'fbx', 'obj', 'stl', 'dae', 'ply', '3mf'] as const;

export type Loaded = {
  object: THREE.Object3D;
  animations: THREE.AnimationClip[];
  missing: string[];
};

// Dekodery są wspólne dla podglądu i miniaturek: każdy z nich startuje własne wątki robocze.
let draco: DRACOLoader | null = null;
let ktx2: KTX2Loader | null = null;

function decoders(renderer: THREE.WebGLRenderer) {
  if (!draco) {
    draco = new DRACOLoader();
    draco.setDecoderPath(new URL('decoders/draco/', document.baseURI).href);
  }
  if (!ktx2) {
    ktx2 = new KTX2Loader();
    ktx2.setTranscoderPath(new URL('decoders/basis/', document.baseURI).href);
    ktx2.detectSupport(renderer);
  }
  return {draco, ktx2};
}

/** Neutralny materiał dla formatów bez materiałów (STL, PLY). */
function plainMaterial(geometry: THREE.BufferGeometry) {
  return new THREE.MeshStandardMaterial({
    color: geometry.hasAttribute('color') ? 0xffffff : 0xb9b4ad,
    vertexColors: geometry.hasAttribute('color'),
    roughness: 0.7,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
}

function geometryObject(geometry: THREE.BufferGeometry, asPoints = false): THREE.Object3D {
  if (asPoints) {
    // chmura punktów (PLY bez ścian): stały rozmiar punktu na ekranie, niezależny od skali modelu
    return new THREE.Points(geometry, new THREE.PointsMaterial({size: 2, sizeAttenuation: false, vertexColors: geometry.hasAttribute('color'), color: geometry.hasAttribute('color') ? 0xffffff : 0xb9b4ad}));
  }
  if (!geometry.hasAttribute('normal')) geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, plainMaterial(geometry));
}

/** Nazwa pliku z adresu internetowego, np. https://cdn.example.com/tex/wood.png?v=2 → wood.png. */
function remoteName(url: string): string {
  let name = '';
  try {
    name = decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '');
  } catch {}
  return name.replace(/[\\/:*?"<>|]/g, '') || 'remote-file';
}

/**
 * Menedżer wczytywania jednego modelu. Każdy zasób dostaje parametr from= z folderem modelu,
 * żeby proces główny mógł znaleźć teksturę po nazwie, gdy ścieżka zapisana w pliku nie istnieje.
 */
function managerFor(path: string, missing: Set<string>) {
  const manager = new THREE.LoadingManager();
  const dir = parentOf(path) ?? path;
  const from = encodeURIComponent(dir);
  manager.setURLModifier(url => {
    let u = url;
    if (/^[a-zA-Z]:[\\/]/.test(u) || u.startsWith('\\\\') || u.startsWith('/')) u = toAssetUrl(u);
    else if (/^file:/i.test(u)) u = toAssetUrl(decodeURIComponent(u.replace(/^file:\/*/i, '')));
    else if (/^(data|blob):/i.test(u)) return u;
    else if (!u.startsWith('asset://')) {
      // Adres z internetu (http, https, ftp…): model nie może niczego pobierać, bo plik z paczki
      // mógłby tak zdradzić, że ktoś go otworzył. Szukamy pliku o tej nazwie na dysku obok modelu.
      u = toAssetUrl(`${dir}\\${remoteName(u)}`);
    }
    return u + (u.includes('?') ? '&' : '?') + 'from=' + from;
  });
  manager.onError = url => {
    const clean = url.split('?')[0];
    let name = clean;
    try {
      name = decodeURIComponent(clean);
    } catch {}
    missing.add(baseName(name));
  };
  manager.addHandler(/\.tga$/i, new TGALoader(manager));
  manager.addHandler(/\.dds$/i, new DDSLoader(manager));

  // Licznik zasobów w drodze: OBJ i FBX zwracają model, zanim tekstury się wczytają,
  // a miniaturka zrobiona w tej chwili byłaby czarna.
  let active = 0;
  let waiters: (() => void)[] = [];
  const start = manager.itemStart.bind(manager);
  const end = manager.itemEnd.bind(manager);
  manager.itemStart = url => {
    active++;
    start(url);
  };
  manager.itemEnd = url => {
    end(url);
    active = Math.max(0, active - 1);
    if (!active) {
      waiters.forEach(w => w());
      waiters = [];
    }
  };
  const settled = (timeout = 15000) =>
    new Promise<void>(resolve => {
      if (!active) return resolve();
      waiters.push(resolve);
      setTimeout(resolve, timeout);
    });
  return {manager, settled};
}

export async function loadModel(path: string, renderer: THREE.WebGLRenderer): Promise<Loaded> {
  const ext = extOf(path);
  const missing = new Set<string>();
  const {manager, settled} = managerFor(path, missing);
  const url = toAssetUrl(path);
  const dirUrl = url.slice(0, url.lastIndexOf('/') + 1);

  let object: THREE.Object3D;
  let animations: THREE.AnimationClip[] = [];

  switch (ext) {
    case 'glb':
    case 'gltf': {
      const {draco, ktx2} = decoders(renderer);
      const loader = new GLTFLoader(manager).setDRACOLoader(draco).setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(url);
      object = gltf.scene;
      animations = gltf.animations;
      break;
    }
    case 'fbx': {
      const group = await new FBXLoader(manager).loadAsync(url);
      object = group;
      animations = group.animations;
      break;
    }
    case 'obj': {
      const text = (await new THREE.FileLoader(manager).loadAsync(url)) as string;
      const loader = new OBJLoader(manager);
      const mtlName = /^mtllib\s+(.+?)\s*$/m.exec(text)?.[1];
      if (mtlName) {
        try {
          const mtl = new MTLLoader(manager);
          mtl.setResourcePath(dirUrl);
          const materials = await mtl.loadAsync(dirUrl + mtlName);
          materials.preload();
          loader.setMaterials(materials);
        } catch {
          missing.add(mtlName);
        }
      }
      object = loader.parse(text);
      break;
    }
    case 'stl': {
      const geometry = await new STLLoader(manager).loadAsync(url);
      // wiele eksporterów zapisuje w STL zerowe normalne; liczymy je od nowa z trójkątów
      geometry.deleteAttribute('normal');
      object = geometryObject(geometry);
      // STL zwykle jest w układzie Z do góry
      object.rotation.x = -Math.PI / 2;
      break;
    }
    case 'ply': {
      const geometry = await new PLYLoader(manager).loadAsync(url);
      object = geometryObject(geometry, !geometry.index);
      break;
    }
    case 'dae': {
      const collada = await new ColladaLoader(manager).loadAsync(url);
      if (!collada) throw new Error(strings().errCollada);
      object = collada.scene;
      animations = collada.scene.animations ?? [];
      break;
    }
    case '3mf': {
      object = await new ThreeMFLoader(manager).loadAsync(url);
      break;
    }
    default:
      throw new Error(strings().errUnsupported(ext));
  }

  await settled();

  // OBJ bez MTL dostaje szary materiał zamiast domyślnego, a tekstury, których nie udało się
  // wczytać, odpinamy: bez tego materiał rysuje się na czarno zamiast w swoim kolorze
  object.traverse(o => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (!mesh.material) mesh.material = plainMaterial(mesh.geometry);
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const slots = m as unknown as Record<string, unknown>;
      for (const [key, value] of Object.entries(slots)) {
        if (!(value instanceof THREE.Texture) || !isBroken(value)) continue;
        slots[key] = null;
        value.dispose();
        m.needsUpdate = true;
      }
    }
  });

  // wieloznaczne nazwy z pliku (Take 001, mixamo.com) zamieniamy na czytelne
  animations.forEach((clip, i) => {
    if (!clip.name || /^(take\s*0*1|mixamo\.com|animation|default|anim)$/i.test(clip.name)) clip.name = strings().clipName(animations.length > 1 ? i + 1 : null);
  });

  return {object, animations, missing: [...missing]};
}

function isBroken(tex: THREE.Texture): boolean {
  const img = tex.image as {width?: number; naturalWidth?: number; data?: unknown} | null | undefined;
  if (!img) return true;
  // TGA i DDS: tekstura z danymi, które nigdy nie przyszły
  if ((tex as THREE.DataTexture).isDataTexture && !img.data) return true;
  if ((tex as THREE.CompressedTexture).isCompressedTexture && !(tex as THREE.CompressedTexture).mipmaps?.length) return true;
  if (typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement) return !img.complete || img.naturalWidth === 0;
  return img.width === 0;
}

/** Zwalnia geometrię, materiały i tekstury modelu z pamięci karty graficznej. */
export function disposeObject(root: THREE.Object3D) {
  root.traverse(o => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const m of mats) {
      for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
      m.dispose();
    }
  });
}

export type ModelStats = {
  meshes: number;
  vertices: number;
  triangles: number;
  materials: number;
  textures: number;
  bones: number;
  size: THREE.Vector3;
};

export function statsOf(root: THREE.Object3D): ModelStats {
  let meshes = 0;
  let vertices = 0;
  let triangles = 0;
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const bones = new Set<THREE.Bone>();
  root.updateWorldMatrix(true, true);
  root.traverse(o => {
    const mesh = o as THREE.Mesh;
    if ((o as THREE.Bone).isBone) bones.add(o as THREE.Bone);
    if (!mesh.isMesh && !(o as THREE.Points).isPoints) return;
    meshes++;
    const pos = mesh.geometry.getAttribute('position');
    const count = pos?.count ?? 0;
    vertices += count;
    if (mesh.isMesh) triangles += mesh.geometry.index ? mesh.geometry.index.count / 3 : count / 3;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      materials.add(m);
      for (const value of Object.values(m)) if (value instanceof THREE.Texture) textures.add(value);
    }
  });
  const box = new THREE.Box3().setFromObject(root);
  const size = box.isEmpty() ? new THREE.Vector3() : box.getSize(new THREE.Vector3());
  return {meshes, vertices, triangles: Math.round(triangles), materials: materials.size, textures: textures.size, bones: bones.size, size};
}
