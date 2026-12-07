import {createContext, useContext, useMemo, type ReactNode} from 'react';

/**
 * Teksty interfejsu w dwóch językach. Angielski jest domyślny, polski wybiera się w menu języka.
 * Komponenty biorą teksty z useT(); kod poza Reactem (loadery, formatowanie liczb) z strings() i locale().
 */
export type Lang = 'en' | 'pl';

export const LANGUAGES: {value: Lang; label: string}[] = [
  {value: 'en', label: 'English'},
  {value: 'pl', label: 'Polski'},
];

const enCount = (one: string, many: string) => (n: number) => `${n} ${n === 1 ? one : many}`;

function plCount(one: string, few: string, many: string) {
  return (n: number) => {
    const d = n % 10;
    const t = n % 100;
    const word = n === 1 ? one : d >= 2 && d <= 4 && (t < 12 || t > 14) ? few : many;
    return `${n} ${word}`;
  };
}

const en = {
  loadingLibrary: 'Loading library',
  updateReady: (version: string) => `Version ${version} is ready. It installs when you close the app, or right now.`,
  restart: 'Restart',

  toolbar: 'Toolbar',
  location: 'Location',
  library: 'Library',
  favorites: 'Favorites',
  searchFavorites: 'Search favorites',
  searchFolderLabel: 'Search this folder and subfolders',
  searchFolder: 'Search folder',
  addFolder: 'Add folder',
  lightMode: 'Light mode',
  darkMode: 'Dark mode',
  language: 'Language',

  resultsFor: (q: string) => `Results for “${q}”`,
  models: enCount('model', 'models'),
  folders: enCount('folder', 'folders'),
  documents: enCount('document', 'documents'),
  showingOf: (shown: number, total: number) => `Showing ${shown} of ${total}. Narrow the search.`,
  modelsBelow: (n: number) => `${enCount('model', 'models')(n)} in this folder and subfolders`,
  colFormat: 'Format',
  colSize: 'Size',

  emptyLibraryFigure: 'A drawer waiting for the first folder',
  emptyLibraryTitle: 'Add your first folder of models',
  emptyLibraryText: 'Pick an unpacked asset pack, for example one from itch.io. The app only reads files: it never copies or changes anything.',
  chooseFolder: 'Choose folder',
  loadingFolder: 'Loading folder',
  folderErrorTitle: 'Can’t open this folder',
  folderErrorText: (message: string) => `The folder may have been moved, or access was denied. ${message}`,
  retry: 'Try again',
  backToRoot: 'Back to the library root',
  searchingSubfolders: 'Searching subfolders',
  searchingSubfoldersText: 'Searching subfolders…',
  noFavoritesTitle: 'No favorites yet',
  noFavoritesText: 'Press F or the star next to a file. Favorites collect models from different packs in one place.',
  questionMark: 'Question mark',
  noMatch: (q: string) => `Nothing matches “${q}”`,
  noMatchText: 'The search looks at file and folder names. Try a shorter word.',
  searchWholeLibrary: 'Search the whole library',
  clearSearch: 'Clear search',
  emptyFolderTitle: 'This folder is empty',
  emptyFolderText: 'There are no models or subfolders here. Supported formats: GLB, glTF, FBX, OBJ, STL, DAE, PLY and 3MF.',
  folderUp: 'Up one folder',

  statusBar: 'Status bar',
  favoritesFromLibrary: 'Favorites from the whole library',
  noFolderOpen: 'No folder open',
  keyPreview: 'preview',
  keyOrbit: 'orbit',
  keyOpen: 'open',
  keyUp: 'up',

  viewerRegion: 'Model preview',
  pathCopied: 'Path copied to clipboard',
  resizeViewer: 'Resize the preview',
  resizeTree: 'Resize the folder tree',
  pageTitle: '3D model browser',
  foldersRegion: 'Folders',
  treeEmpty: 'Folders from your library will show up here.',

  reveal: 'Show in folder',
  copyPath: 'Copy path',
  canvas: (name: string) => `3D preview: ${name}. Drag to rotate, scroll to zoom.`,
  canvasEmpty: '3D preview',
  loadingModel: 'Loading model',
  floor: 'Floor (G)',
  wireframe: 'Wireframe (W)',
  autoRotate: 'Rotate slowly (R)',
  frame: 'Center view (C)',
  favorite: 'Favorite (F)',
  openError: 'Can’t open the model',
  missingTitle: (n: number) => (n === 1 ? '1 file is missing' : `${n} files are missing`),
  missingText: (list: string) => `The model points to files that are neither in the pack nor next to it: ${list}`,
  skeletonTitle: 'Animated skeleton only',
  skeletonText: 'This file has bones but no mesh. Files like this usually add an animation to a character.',
  emptyModelTitle: 'Empty model',
  emptyModelText: 'There is no mesh in this file to show.',
  details: 'Details',
  triangles: 'Triangles',
  vertices: 'Vertices',
  meshes: 'Meshes',
  materials: 'Materials',
  textures: 'Textures',
  bones: 'Bones',
  dimensions: 'Dimensions',
  dragLabel: (name: string) => `Drag ${name} into a project`,
  dragHint: 'Drag from here into a game engine, Blender or a folder',
  animations: 'Animations',
  animationCount: enCount('animation', 'animations'),
  play: 'Play',
  pause: 'Pause',
  animationTime: 'Animation time',
  animationList: 'Animation list',
  emptyViewerFigure: 'An exploded model waiting for the first file',
  emptyViewerTitle: 'Nothing to preview yet',
  emptyViewerText: 'Click a model in the list or move to it with the arrow keys. The selected model shows up here right away.',
  spaceKey: 'Space',
  shortcutPrevNext: 'previous and next model',
  shortcutRotate: 'rotate the view',
  shortcutPlay: 'play or pause the animation',
  shortcutOpen: 'open a folder or document',
  shortcutUp: 'up one folder',
  shortcutFavorite: 'add to favorites',

  listLabel: 'Models and folders',
  addFavorite: (name: string) => `Add ${name} to favorites`,
  removeFavorite: (name: string) => `Remove ${name} from favorites`,
  docLicense: 'license',
  docText: 'text',

  treeLoading: 'Loading…',
  removeRoot: (name: string) => `Remove ${name} from the library`,
  removeRootTip: 'Remove from the library (files stay on disk)',

  docPreview: (name: string) => `Preview: ${name}`,
  docPreviewEmpty: 'Document preview',
  docError: 'Can’t open the file',
  docEmpty: 'This file is empty.',

  errNotFound: 'File not found. It may have been moved or deleted.',
  errFbxOld: 'This FBX version is too old (before 7.0). Open the file in Blender and export it again.',
  errFbxAscii: 'This FBX file is saved as text in an old format the preview doesn’t support.',
  errGltf: 'The glTF file is damaged or isn’t valid JSON.',
  errCorrupt: (ext: string, message: string) => `The ${ext} file is damaged or uses a variant the preview doesn’t understand. Details: ${message}`,
  errCollada: 'Empty Collada file',
  errUnsupported: (ext: string) => `The .${ext} format isn’t supported`,
  clipName: (index: number | null) => (index == null ? 'Animation' : `Animation ${index}`),
};

export type Strings = typeof en;

const pl: Strings = {
  loadingLibrary: 'Wczytywanie biblioteki',
  updateReady: version => `Wersja ${version} jest gotowa. Zainstaluje się przy zamknięciu albo teraz.`,
  restart: 'Uruchom ponownie',

  toolbar: 'Pasek narzędzi',
  location: 'Położenie',
  library: 'Biblioteka',
  favorites: 'Ulubione',
  searchFavorites: 'Szukaj w ulubionych',
  searchFolderLabel: 'Szukaj w tym folderze i podfolderach',
  searchFolder: 'Szukaj w folderze',
  addFolder: 'Dodaj folder',
  lightMode: 'Tryb jasny',
  darkMode: 'Tryb ciemny',
  language: 'Język',

  resultsFor: q => `Wyniki dla „${q}”`,
  models: plCount('model', 'modele', 'modeli'),
  folders: plCount('folder', 'foldery', 'folderów'),
  documents: plCount('dokument', 'dokumenty', 'dokumentów'),
  showingOf: (shown, total) => `Pokazano ${shown} z ${total}. Zawęź wyszukiwanie.`,
  modelsBelow: n => `${plCount('model', 'modele', 'modeli')(n)} w tym folderze i podfolderach`,
  colFormat: 'Format',
  colSize: 'Rozmiar',

  emptyLibraryFigure: 'Szuflada czeka na pierwszy folder',
  emptyLibraryTitle: 'Dodaj pierwszy folder z modelami',
  emptyLibraryText: 'Wskaż rozpakowaną paczkę assetów, na przykład z itch.io. Aplikacja tylko czyta pliki, niczego nie kopiuje ani nie zmienia.',
  chooseFolder: 'Wybierz folder',
  loadingFolder: 'Wczytywanie folderu',
  folderErrorTitle: 'Nie można otworzyć tego folderu',
  folderErrorText: message => `Folder mógł zostać przeniesiony albo brakuje uprawnień. ${message}`,
  retry: 'Spróbuj ponownie',
  backToRoot: 'Wróć do początku biblioteki',
  searchingSubfolders: 'Przeszukiwanie podfolderów',
  searchingSubfoldersText: 'Przeszukuję podfoldery…',
  noFavoritesTitle: 'Nie masz jeszcze ulubionych',
  noFavoritesText: 'Naciśnij F albo gwiazdkę przy pliku. Ulubione zbierają modele z różnych paczek w jednym miejscu.',
  questionMark: 'Znak zapytania',
  noMatch: q => `Nic nie pasuje do „${q}”`,
  noMatchText: 'Szukam w nazwach plików i folderów. Spróbuj krótszego słowa albo angielskiej nazwy, bo paczki zwykle są po angielsku.',
  searchWholeLibrary: 'Szukaj w całej bibliotece',
  clearSearch: 'Wyczyść wyszukiwanie',
  emptyFolderTitle: 'Ten folder jest pusty',
  emptyFolderText: 'Nie ma tu modeli ani podfolderów. Obsługiwane formaty to GLB, glTF, FBX, OBJ, STL, DAE, PLY i 3MF.',
  folderUp: 'Folder wyżej',

  statusBar: 'Pasek stanu',
  favoritesFromLibrary: 'Ulubione z całej biblioteki',
  noFolderOpen: 'Brak otwartego folderu',
  keyPreview: 'podgląd',
  keyOrbit: 'obrót',
  keyOpen: 'otwórz',
  keyUp: 'wyżej',

  viewerRegion: 'Podgląd modelu',
  pathCopied: 'Skopiowano ścieżkę do schowka',
  resizeViewer: 'Zmień szerokość podglądu',
  resizeTree: 'Zmień szerokość drzewa folderów',
  pageTitle: 'Przeglądarka modeli 3D',
  foldersRegion: 'Foldery',
  treeEmpty: 'Tu pojawią się foldery z Twojej biblioteki.',

  reveal: 'Pokaż w folderze',
  copyPath: 'Kopiuj ścieżkę',
  canvas: name => `Podgląd 3D: ${name}. Przeciągnij, żeby obrócić, kółko przybliża.`,
  canvasEmpty: 'Podgląd 3D',
  loadingModel: 'Wczytywanie modelu',
  floor: 'Podłoga (G)',
  wireframe: 'Siatka modelu (W)',
  autoRotate: 'Obracaj powoli (R)',
  frame: 'Wyśrodkuj widok (C)',
  favorite: 'Ulubiony (F)',
  openError: 'Nie można otworzyć modelu',
  missingTitle: n => `Brakuje ${n} ${n === 1 ? 'pliku' : 'plików'}`,
  missingText: list => `Model wskazuje pliki, których nie ma w paczce ani obok niej: ${list}`,
  skeletonTitle: 'Sam szkielet z animacją',
  skeletonText: 'Ten plik nie ma siatki, tylko kości. Takie pliki zwykle dokłada się do postaci jako animację.',
  emptyModelTitle: 'Pusty model',
  emptyModelText: 'W pliku nie ma żadnej siatki do pokazania.',
  details: 'Szczegóły',
  triangles: 'Trójkąty',
  vertices: 'Wierzchołki',
  meshes: 'Siatki',
  materials: 'Materiały',
  textures: 'Tekstury',
  bones: 'Kości',
  dimensions: 'Wymiary',
  dragLabel: name => `Przeciągnij ${name} do projektu`,
  dragHint: 'Przeciągnij stąd do silnika gry, Blendera albo folderu',
  animations: 'Animacje',
  animationCount: plCount('animacja', 'animacje', 'animacji'),
  play: 'Odtwórz',
  pause: 'Pauza',
  animationTime: 'Czas animacji',
  animationList: 'Lista animacji',
  emptyViewerFigure: 'Model rozłożony na części czeka na pierwszy plik',
  emptyViewerTitle: 'Nic jeszcze nie oglądasz',
  emptyViewerText: 'Kliknij model na liście albo zaznacz go strzałkami. Każdy zaznaczony model od razu pojawia się tutaj.',
  spaceKey: 'Spacja',
  shortcutPrevNext: 'poprzedni i następny model',
  shortcutRotate: 'obróć widok',
  shortcutPlay: 'odtwarzaj lub pauzuj animację',
  shortcutOpen: 'otwórz folder lub dokument',
  shortcutUp: 'folder wyżej',
  shortcutFavorite: 'dodaj do ulubionych',

  listLabel: 'Modele i foldery',
  addFavorite: name => `Dodaj ${name} do ulubionych`,
  removeFavorite: name => `Usuń ${name} z ulubionych`,
  docLicense: 'licencja',
  docText: 'tekst',

  treeLoading: 'Wczytywanie…',
  removeRoot: name => `Usuń ${name} z biblioteki`,
  removeRootTip: 'Usuń z biblioteki (pliki zostają na dysku)',

  docPreview: name => `Podgląd: ${name}`,
  docPreviewEmpty: 'Podgląd dokumentu',
  docError: 'Nie można otworzyć pliku',
  docEmpty: 'Ten plik jest pusty.',

  errNotFound: 'Nie znaleziono pliku. Mógł zostać przeniesiony lub usunięty.',
  errFbxOld: 'Ta wersja FBX jest za stara (przed 7.0). Otwórz plik w Blenderze i wyeksportuj ponownie.',
  errFbxAscii: 'Ten plik FBX jest zapisany jako tekst w starym formacie, którego podgląd nie obsługuje.',
  errGltf: 'Plik glTF jest uszkodzony albo nie jest prawidłowym JSON-em.',
  errCorrupt: (ext, message) => `Plik ${ext} jest uszkodzony albo zapisany w wariancie, którego podgląd nie rozumie. Szczegóły: ${message}`,
  errCollada: 'Pusty plik Collada',
  errUnsupported: ext => `Format .${ext} nie jest obsługiwany`,
  clipName: index => (index == null ? 'Animacja' : `Animacja ${index}`),
};

const DICTIONARIES: Record<Lang, Strings> = {en, pl};

let activeLang: Lang = 'en';

/** Teksty bieżącego języka dla kodu spoza Reacta. */
export const strings = (): Strings => DICTIONARIES[activeLang];
/** Locale do Intl: separator dziesiętny i grupowanie cyfr zgodne z językiem. */
export const locale = (): string => (activeLang === 'pl' ? 'pl-PL' : 'en-US');

const I18nContext = createContext<Strings>(en);

export function I18nProvider({lang, children}: {lang: Lang; children: ReactNode}) {
  const value = useMemo(() => {
    activeLang = DICTIONARIES[lang] ? lang : 'en';
    document.documentElement.lang = activeLang;
    return DICTIONARIES[activeLang];
  }, [lang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useT = (): Strings => useContext(I18nContext);
