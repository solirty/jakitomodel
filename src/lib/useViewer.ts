import {useCallback, useEffect, useRef, useState} from 'react';
import {ModelViewer, type AnimState} from './viewer';
import {over, resolveTokens} from './colors';
import type {FileEntry} from './types';
import type {ModelState} from '../components/ViewerPanel';

const NO_ANIM: AnimState = {clip: -1, isPlaying: false, time: 0, duration: 0};

type Options = {wireframe: boolean; grid: boolean; autoRotate: boolean; mode: string};

export function useViewer({wireframe, grid, autoRotate, mode}: Options) {
  const viewerRef = useRef<ModelViewer | null>(null);
  // numer bieżącego podglądu: rośnie, gdy płótno dostaje nowy renderer (np. po gorącym przeładowaniu)
  const [generation, setGeneration] = useState(0);
  const [model, setModel] = useState<ModelState | null>(null);
  const [anim, setAnim] = useState<AnimState>(NO_ANIM);
  const shownPath = useRef<string | null>(null);
  const shownFile = useRef<FileEntry | null>(null);
  const openRef = useRef<(file: FileEntry) => void>(() => {});

  // Płótno żyje przez całą sesję; React 19 wywoła zwrócone sprzątanie przy odmontowaniu.
  const canvasRef = useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    const viewer = new ModelViewer(canvas);
    // czas animacji odświeża panel najwyżej 12 razy na sekundę; zmiana klipu lub pauza od razu
    let last = 0;
    let prev = NO_ANIM;
    viewer.onAnim = s => {
      const now = performance.now();
      if (s.clip !== prev.clip || s.isPlaying !== prev.isPlaying || now - last > 80 || !s.isPlaying) {
        last = now;
        setAnim(s);
      }
      prev = s;
    };
    viewerRef.current = viewer;
    setGeneration(g => g + 1);
    // nowy renderer na tym samym płótnie: pokazujemy w nim ten sam model co wcześniej
    const file = shownFile.current;
    if (file) {
      shownPath.current = null;
      queueMicrotask(() => openRef.current(file));
    }
    return () => {
      viewer.dispose();
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => viewerRef.current?.setWireframe(wireframe), [wireframe, generation]);
  useEffect(() => viewerRef.current?.setGrid(grid), [grid, generation]);
  useEffect(() => viewerRef.current?.setAutoRotate(autoRotate), [autoRotate, generation]);

  // kolory siatki podłogi z tokenów motywu, po każdej zmianie trybu jasny/ciemny
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const id = requestAnimationFrame(() => {
      const c = resolveTokens(viewer.renderer.domElement, {
        body: '--color-background-body',
        muted: '--color-background-muted',
        major: '--color-border-emphasized',
        minor: '--color-border',
      });
      const bg = over(c.muted, c.body);
      viewer.setColors({gridMajor: over(c.major, bg), gridMinor: over(c.minor, bg)});
    });
    return () => cancelAnimationFrame(id);
  }, [mode, generation]);

  const open = useCallback(async (file: FileEntry) => {
    const viewer = viewerRef.current;
    if (!viewer || shownPath.current === file.path) return;
    shownPath.current = file.path;
    shownFile.current = file;
    setModel({file, status: 'loading'});
    try {
      const info = await viewer.show(file.path);
      if (!info || shownPath.current !== file.path) return;
      setModel({file, status: 'ready', info});
    } catch (err) {
      if (shownPath.current !== file.path) return;
      viewer.clear();
      const message = err instanceof Error ? err.message : String(err);
      setModel({file, status: 'error', message: friendly(message, file.ext, err)});
    }
  }, []);

  openRef.current = open;

  const reload = useCallback(() => {
    const file = model?.file;
    if (!file) return;
    shownPath.current = null;
    open(file);
  }, [model, open]);

  const v = () => viewerRef.current;
  return {
    model,
    anim,
    canvasRef,
    open,
    reload,
    frame: () => v()?.frame(),
    orbit: (deg: number) => v()?.orbit(deg),
    playClip: (i: number) => v()?.playClip(i),
    setPlaying: (on: boolean) => v()?.setPlaying(on),
    toggle: () => v()?.setPlaying(!anim.isPlaying),
    seek: (t: number) => v()?.seek(t),
    stepClip: (delta: number) => {
      const n = model?.status === 'ready' ? model.info.clips.length : 0;
      if (n) v()?.playClip((anim.clip + delta + n) % n);
    },
  };
}

/** Komunikaty loaderów są po angielsku i techniczne; najczęstsze tłumaczymy. */
function friendly(message: string, ext: string, err: unknown): string {
  if (/404|Brak pliku/i.test(message)) return 'Nie znaleziono pliku. Mógł zostać przeniesiony lub usunięty.';
  if (/FBX version not supported/i.test(message)) return 'Ta wersja FBX jest za stara (przed 7.0). Otwórz plik w Blenderze i wyeksportuj ponownie.';
  if (/ASCII FBX/i.test(message)) return 'Ten plik FBX jest zapisany jako tekst w starym formacie, którego podgląd nie obsługuje.';
  if (/Unexpected token|JSON/i.test(message)) return 'Plik glTF jest uszkodzony albo nie jest prawidłowym JSON-em.';
  // błąd w środku parsera (TypeError, RangeError) to prawie zawsze uszkodzony lub ucięty plik
  if (err instanceof TypeError || err instanceof RangeError) return `Plik ${ext.toUpperCase()} jest uszkodzony albo zapisany w wariancie, którego podgląd nie rozumie. Szczegóły: ${message}`;
  return message;
}
