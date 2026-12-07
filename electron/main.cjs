// Proces główny: okno, dostęp do plików, protokół asset:// do wczytywania modeli i tekstur
// oraz pamięć podręczna miniaturek na dysku.
const {app, BrowserWindow, ipcMain, dialog, shell, clipboard, protocol, nativeImage, nativeTheme} = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const crypto = require('node:crypto');
const {createReadStream} = require('node:fs');
const {Readable} = require('node:stream');

const MODEL_EXT = new Set(['.glb', '.gltf', '.fbx', '.obj', '.stl', '.dae', '.ply', '.3mf']);
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tga', '.dds', '.ktx2', '.basis']);
const RESOURCE_EXT = new Set([...IMAGE_EXT, '.bin', '.mtl']);
const BROWSER_IMAGE = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp']);

const MIME = {
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.obj': 'text/plain',
  '.mtl': 'text/plain',
  '.dae': 'model/vnd.collada+xml',
  '.stl': 'model/stl',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
};
const mimeOf = p => MIME[path.extname(p).toLowerCase()] || 'application/octet-stream';

const WALK_LIMIT = 20000;

protocol.registerSchemesAsPrivileged([
  {scheme: 'asset', privileges: {standard: true, secure: true, stream: true, supportFetchAPI: true, corsEnabled: true, bypassCSP: true}},
]);

// ---------- ustawienia ----------
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
const defaults = {
  roots: [],
  lastFolder: null,
  favorites: [],
  mode: 'system',
  wireframe: false,
  grid: true,
  autoRotate: false,
  lang: 'en',
};

// Teksty procesu głównego; resztę interfejsu tłumaczy src/lib/i18n.tsx.
const MAIN_TEXT = {
  en: {pickFolder: 'Choose a folder with models', notText: 'This is not a text file', tooBig: 'The file is larger than 2 MB'},
  pl: {pickFolder: 'Wybierz folder z modelami', notText: 'To nie jest plik tekstowy', tooBig: 'Plik jest większy niż 2 MB'},
};
const tr = key => (MAIN_TEXT[settings.lang] ?? MAIN_TEXT.en)[key];
let settings = {...defaults};
let saveTimer = null;

async function loadSettings() {
  try {
    const raw = await fs.readFile(settingsFile(), 'utf8');
    settings = {...defaults, ...JSON.parse(raw)};
  } catch {
    settings = {...defaults};
  }
}

function saveSettingsSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.mkdir(path.dirname(settingsFile()), {recursive: true})
      .then(() => fs.writeFile(settingsFile(), JSON.stringify(settings, null, 2)))
      .catch(err => console.error('Nie zapisano ustawień:', err));
  }, 250);
}

// ---------- system plików ----------
const extOf = name => path.extname(name).toLowerCase();
const isModel = name => MODEL_EXT.has(extOf(name));

// Dokumenty z paczek: README, LICENSE, CREDITS i inne pliki tekstowe.
const DOC_EXT = new Set(['.md', '.markdown', '.txt']);
const DOC_BARE = /^(readme|license|licence|copying|credits|attribution|authors|notice|changelog)$/i;
const DOC_MAX_BYTES = 2 * 1024 * 1024;

function isDoc(name) {
  const ext = extOf(name);
  if (DOC_EXT.has(ext)) return true;
  return ext === '' && DOC_BARE.test(name);
}

function docFormat(name) {
  const ext = extOf(name);
  return ext === '.md' || ext === '.markdown' ? 'markdown' : 'text';
}

/** Tekst z wykryciem kodowania: BOM UTF-8/UTF-16, potem UTF-8, a gdy się nie zgadza, Windows-1250. */
function decodeText(buf) {
  if (buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf.subarray(2));
  if (buf[0] === 0xfe && buf[1] === 0xff) return new TextDecoder('utf-16be').decode(buf.subarray(2));
  if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) return new TextDecoder('utf-8').decode(buf.subarray(3));
  try {
    return new TextDecoder('utf-8', {fatal: true}).decode(buf);
  } catch {
    return new TextDecoder('windows-1250').decode(buf);
  }
}

const collator = new Intl.Collator('pl', {numeric: true, sensitivity: 'base'});

async function hasSubdirs(dir) {
  try {
    const entries = await fs.readdir(dir, {withFileTypes: true});
    return entries.some(e => e.isDirectory() && !e.name.startsWith('.'));
  } catch {
    return false;
  }
}

async function sizeOf(p) {
  try {
    const st = await fs.stat(p);
    return st.isFile() ? st.size : 0;
  } catch {
    return 0;
  }
}

async function listDir(dir) {
  const entries = await fs.readdir(dir, {withFileTypes: true});
  const folders = [];
  const files = [];
  const docs = [];
  await Promise.all(
    entries.map(async e => {
      if (e.name.startsWith('.')) return;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        folders.push({name: e.name, path: full, kind: 'folder', hasChildren: await hasSubdirs(full)});
      } else if (e.isFile() && isModel(e.name)) {
        files.push({name: e.name, path: full, kind: 'file', ext: extOf(e.name).slice(1), size: await sizeOf(full)});
      } else if (e.isFile() && isDoc(e.name)) {
        docs.push({name: e.name, path: full, kind: 'doc', format: docFormat(e.name), size: await sizeOf(full)});
      }
    }),
  );
  folders.sort((a, b) => collator.compare(a.name, b.name));
  files.sort((a, b) => collator.compare(a.name, b.name));
  docs.sort((a, b) => collator.compare(a.name, b.name));
  return {path: dir, folders, files, docs};
}

async function walk(root) {
  const out = [];
  const stack = [root];
  let truncated = false;
  while (stack.length) {
    const dir = stack.pop();
    let entries;
    try {
      entries = await fs.readdir(dir, {withFileTypes: true});
    } catch {
      continue;
    }
    for (const e of entries) {
      if (e.name.startsWith('.')) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) stack.push(full);
      else if (e.isFile() && isModel(e.name)) {
        if (out.length >= WALK_LIMIT) {
          truncated = true;
          break;
        }
        out.push({name: e.name, path: full, kind: 'file', ext: extOf(e.name).slice(1), size: 0});
      }
    }
    if (truncated) break;
  }
  out.sort((a, b) => collator.compare(a.path, b.path));
  return {files: out, truncated};
}

// ---------- szukanie zgubionych tekstur ----------
// FBX i OBJ często mają w środku ścieżki z dysku autora (C:\Users\artist\...). Gdy pliku nie ma
// tam, gdzie wskazuje model, szukamy go po nazwie obok modelu, w folderach wyżej i w ich podfolderach.
const SEARCH_DEPTH = 3;
const SEARCH_MAX_DIRS = 600;
const resourceCache = new Map();

const stemOf = name => name.slice(0, name.length - path.extname(name).length);

async function findResource(fileName, fromDir) {
  const want = fileName.toLowerCase();
  const key = fromDir.toLowerCase() + '|' + want;
  if (resourceCache.has(key)) return resourceCache.get(key);

  const wantStem = stemOf(want);
  // obrazki, które przeglądarka dekoduje sama, mogą się zastąpić: wood.jpg zamiast wood.png
  const swappable = BROWSER_IMAGE.has(path.extname(want));
  const starts = [fromDir, path.dirname(fromDir), path.dirname(path.dirname(fromDir))].filter((d, i, a) => a.indexOf(d) === i);
  const seen = new Set();
  let visited = 0;
  let alt = null;

  for (const start of starts) {
    const queue = [[start, 0]];
    while (queue.length && visited < SEARCH_MAX_DIRS) {
      const [dir, depth] = queue.shift();
      if (seen.has(dir)) continue;
      seen.add(dir);
      visited++;
      let entries;
      try {
        entries = await fs.readdir(dir, {withFileTypes: true});
      } catch {
        continue;
      }
      for (const e of entries) {
        if (!e.isFile()) continue;
        const lower = e.name.toLowerCase();
        if (lower === want) {
          const hit = path.join(dir, e.name);
          resourceCache.set(key, hit);
          return hit;
        }
        if (swappable && !alt && BROWSER_IMAGE.has(path.extname(lower)) && stemOf(lower) === wantStem) alt = path.join(dir, e.name);
      }
      if (depth < SEARCH_DEPTH) {
        for (const e of entries) if (e.isDirectory() && !e.name.startsWith('.')) queue.push([path.join(dir, e.name), depth + 1]);
      }
    }
  }
  resourceCache.set(key, alt);
  return alt;
}

// ---------- miniaturki ----------
const thumbDir = () => path.join(app.getPath('userData'), 'thumbs');

async function thumbKey(p) {
  const st = await fs.stat(p);
  return crypto.createHash('sha1').update(`v4|${p.toLowerCase()}|${st.size}|${st.mtimeMs}`).digest('hex');
}

function openExternalSafe(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:') shell.openExternal(u.toString());
  } catch {}
}

// ---------- okno ----------
let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 1000,
    minHeight: 640,
    title: 'Jakitomodel',
    // w zbudowanej wersji ikonę daje plik .exe; tu dla trybu deweloperskiego
    ...(app.isPackaged ? {} : {icon: path.join(__dirname, '..', 'build', 'icon.png')}),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1c1b1a' : '#f7f6f4',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  // Linki z README otwierają się w przeglądarce, nigdy w oknie aplikacji.
  win.webContents.setWindowOpenHandler(({url}) => {
    openExternalSafe(url);
    return {action: 'deny'};
  });
  win.webContents.on('will-navigate', (e, url) => {
    e.preventDefault();
    openExternalSafe(url);
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  blockInternet(win.webContents.session, devUrl);
  if (devUrl) win.loadURL(devUrl);
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

// Okno aplikacji nie łączy się z internetem: wszystko (interfejs, fonty, dekodery, modele) jest lokalne.
// Blokada chroni przed plikami z paczek, które wskazują zasoby w sieci, np. żeby sprawdzić, kto je otworzył.
// Aktualizacje idą przez osobną sesję electron-updater, a linki otwiera przeglądarka, więc działają dalej.
function blockInternet(session, devUrl) {
  const dev = devUrl ? new URL(devUrl) : null;
  session.webRequest.onBeforeRequest({urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*']}, (details, callback) => {
    let allowed = false;
    try {
      allowed = dev != null && new URL(details.url).host === dev.host; // serwer Vite w trybie deweloperskim
    } catch {}
    if (!allowed) console.warn('Zablokowano połączenie z internetem:', details.url);
    callback({cancel: !allowed});
  });
}

// Ikona przeciągania pliku: Windows wymaga niepustego obrazu.
const dragIcon = (() => {
  const size = 24;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const inside = Math.abs(x - 11.5) < 9 && Math.abs(y - 11.5) < 9;
      buf[i] = 0x5e; buf[i + 1] = 0xa3; buf[i + 2] = 0xf0; buf[i + 3] = inside ? 230 : 0; // BGRA
    }
  }
  return nativeImage.createFromBitmap(buf, {width: size, height: size});
})();

/** Pliki, które muszą pojechać razem z modelem, żeby zadziałał w innym programie (.bin i tekstury glTF, .mtl obok OBJ). */
async function companions(p) {
  const ext = extOf(p);
  const dir = path.dirname(p);
  const out = [p];
  try {
    if (ext === '.gltf') {
      const json = JSON.parse(await fs.readFile(p, 'utf8'));
      const uris = [...(json.buffers || []), ...(json.images || [])].map(x => x.uri).filter(u => u && !u.startsWith('data:'));
      for (const u of uris) {
        const full = path.join(dir, decodeURIComponent(u));
        if (await sizeOf(full)) out.push(full);
      }
    } else if (ext === '.obj') {
      const text = await fs.readFile(p, 'utf8');
      for (const m of text.matchAll(/^mtllib\s+(.+?)\s*$/gm)) {
        const full = path.join(dir, m[1]);
        if (await sizeOf(full)) out.push(full);
      }
    }
  } catch {}
  return [...new Set(out)];
}

app.whenReady().then(async () => {
  await loadSettings();

  // asset://local/D%3A/folder/model.fbx?from=<folder modelu>  ->  plik z dysku.
  // Ścieżka jest kodowana po segmencie, więc względne adresy tekstur i .bin rozwiązują się same.
  // asset://thumb/<klucz>.webp  ->  miniaturka z pamięci podręcznej.
  protocol.handle('asset', async request => {
    const url = new URL(request.url);
    const cors = {'Access-Control-Allow-Origin': '*'};
    let filePath;
    try {
      filePath = decodeURIComponent(url.pathname.slice(1));
    } catch {
      return new Response('Zły adres', {status: 400, headers: cors});
    }
    if (url.hostname === 'thumb') {
      const file = path.join(thumbDir(), path.basename(filePath));
      const size = await sizeOf(file);
      if (!size) return new Response('Brak miniaturki', {status: 404, headers: cors});
      return new Response(Readable.toWeb(createReadStream(file)), {headers: {...cors, 'Content-Type': 'image/webp', 'Cache-Control': 'max-age=31536000'}});
    }
    filePath = path.normalize(filePath);
    const ext = extOf(filePath);
    if (!MODEL_EXT.has(ext) && !RESOURCE_EXT.has(ext)) return new Response('Nieobsługiwany plik', {status: 403, headers: cors});

    let size = await sizeOf(filePath);
    const from = url.searchParams.get('from');
    if (!size && from && RESOURCE_EXT.has(ext)) {
      // ścieżka zapisana w modelu nie istnieje: szukamy pliku po samej nazwie
      const name = filePath.split(/[\\/]/).pop();
      const found = await findResource(name, path.normalize(from));
      if (found) {
        filePath = found;
        size = await sizeOf(found);
      }
    }
    if (!size) return new Response('Brak pliku', {status: 404, headers: cors});
    return new Response(Readable.toWeb(createReadStream(filePath)), {
      status: 200,
      headers: {...cors, 'Content-Type': mimeOf(filePath), 'Content-Length': String(size)},
    });
  });

  ipcMain.handle('settings:get', () => settings);
  ipcMain.handle('settings:set', (_e, patch) => {
    settings = {...settings, ...patch};
    saveSettingsSoon();
    return settings;
  });

  ipcMain.handle('dialog:pickFolder', async () => {
    const res = await dialog.showOpenDialog(win, {properties: ['openDirectory'], title: tr('pickFolder')});
    return res.canceled ? null : res.filePaths[0];
  });

  ipcMain.handle('fs:list', (_e, dir) => listDir(dir));
  ipcMain.handle('fs:walk', (_e, root) => walk(root));
  ipcMain.handle('fs:exists', async (_e, p) => {
    try {
      return (await fs.stat(p)).isDirectory();
    } catch {
      return false;
    }
  });

  ipcMain.handle('shell:reveal', (_e, p) => shell.showItemInFolder(p));
  ipcMain.handle('shell:openExternal', (_e, url) => openExternalSafe(String(url)));
  ipcMain.handle('fs:readDoc', async (_e, p) => {
    if (typeof p !== 'string' || !isDoc(path.basename(p))) throw new Error(tr('notText'));
    const {size} = await fs.stat(p);
    if (size > DOC_MAX_BYTES) throw new Error(tr('tooBig'));
    return {text: decodeText(await fs.readFile(p)), format: docFormat(p)};
  });

  ipcMain.handle('thumb:get', async (_e, p) => {
    try {
      const key = await thumbKey(p);
      if (!(await sizeOf(path.join(thumbDir(), key + '.webp')))) return null;
      return `asset://thumb/${key}.webp`;
    } catch {
      return null;
    }
  });
  ipcMain.handle('thumb:put', async (_e, p, dataUrl) => {
    if (typeof p !== 'string' || !isModel(p)) return null;
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/webp;base64,')) return null;
    const key = await thumbKey(p);
    await fs.mkdir(thumbDir(), {recursive: true});
    await fs.writeFile(path.join(thumbDir(), key + '.webp'), Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
    return `asset://thumb/${key}.webp`;
  });

  ipcMain.handle('clipboard:write', (_e, text) => clipboard.writeText(String(text)));
  ipcMain.on('drag:start', async (e, p) => {
    if (typeof p !== 'string' || !isModel(p)) return;
    const files = await companions(p);
    e.sender.startDrag(files.length > 1 ? {file: p, files, icon: dragIcon} : {file: p, icon: dragIcon});
  });
  ipcMain.handle('theme:set', (_e, mode) => {
    nativeTheme.themeSource = mode;
  });

  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('update:install', () => {
    // instalator NSIS w trybie cichym, potem start nowej wersji
    require('electron-updater').autoUpdater.quitAndInstall(true, true);
  });

  nativeTheme.themeSource = settings.mode || 'system';
  createWindow();
  setupUpdates();
});

// ---------- aktualizacje z GitHub Releases ----------
// Tylko w zainstalowanej wersji: w trybie deweloperskim nie ma czego aktualizować,
// a wersji portable electron-updater nie potrafi podmienić. Wersję ze Sklepu aktualizuje Microsoft Store.
function setupUpdates() {
  if (!app.isPackaged || process.env.PORTABLE_EXECUTABLE_DIR || process.windowsStore) return;
  const {autoUpdater} = require('electron-updater');
  autoUpdater.logger = null; // bez pełnych nagłówków HTTP w konsoli
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', info => win?.webContents.send('update:ready', info.version));
  autoUpdater.on('error', err => console.warn('Aktualizacja:', String(err?.message ?? err).split('\n')[0]));
  // chwilę po starcie, żeby nie spowalniać otwierania biblioteki; potem co 6 godzin
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 8000);
  setInterval(check, 6 * 60 * 60 * 1000);
}

app.on('window-all-closed', () => app.quit());
