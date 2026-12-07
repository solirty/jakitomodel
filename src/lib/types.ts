import type {Lang} from './i18n';
export type FolderEntry = {
  kind: 'folder';
  name: string;
  path: string;
  hasChildren: boolean;
};

export type FileEntry = {
  kind: 'file';
  name: string;
  path: string;
  ext: string;
  size: number;
};

export type DocEntry = {
  kind: 'doc';
  name: string;
  path: string;
  format: 'markdown' | 'text';
  size: number;
};

export type Listing = {
  path: string;
  folders: FolderEntry[];
  files: FileEntry[];
  docs: DocEntry[];
};

export type ColorMode = 'system' | 'light' | 'dark';

export type Settings = {
  roots: string[];
  lastFolder: string | null;
  favorites: string[];
  mode: ColorMode;
  wireframe: boolean;
  grid: boolean;
  autoRotate: boolean;
  lang: Lang;
};

export type HostApi = {
  getSettings(): Promise<Settings>;
  setSettings(patch: Partial<Settings>): Promise<Settings>;
  pickFolder(): Promise<string | null>;
  list(dir: string): Promise<Listing>;
  walk(root: string): Promise<{files: FileEntry[]; truncated: boolean}>;
  exists(path: string): Promise<boolean>;
  reveal(path: string): Promise<void>;
  openExternal(url: string): Promise<void>;
  readDoc(path: string): Promise<{text: string; format: 'markdown' | 'text'}>;
  getThumb(path: string): Promise<string | null>;
  putThumb(path: string, dataUrl: string): Promise<string | null>;
  copy(text: string): Promise<void>;
  startDrag(path: string): void;
  setMode(mode: ColorMode): Promise<void>;
  version(): Promise<string>;
  installUpdate(): Promise<void>;
  onUpdateReady(cb: (version: string) => void): () => void;
};

declare global {
  interface Window {
    host: HostApi;
  }
}
