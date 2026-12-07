import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Theme, useTheme} from '@astryxdesign/core/theme';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel} from '@astryxdesign/core/Layout';
import {ResizeHandle, useResizable} from '@astryxdesign/core/Resizable';
import {Stack, StackItem} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {Heading} from '@astryxdesign/core/Heading';
import {Button} from '@astryxdesign/core/Button';
import {IconButton} from '@astryxdesign/core/IconButton';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Icon} from '@astryxdesign/core/Icon';
import {Breadcrumbs, BreadcrumbItem} from '@astryxdesign/core/Breadcrumbs';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Spinner} from '@astryxdesign/core/Spinner';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {useToast} from '@astryxdesign/core/Toast';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Drawer as DrawerFigure, Query} from '@lucasmarkes/hairline/react';
import {DropdownMenu, DropdownMenuRadioGroup, DropdownMenuRadioItem} from '@astryxdesign/core/DropdownMenu';
import {FolderPlusIcon, LanguageIcon, MagnifyingGlassIcon, MoonIcon, StarIcon, SunIcon} from '@heroicons/react/24/outline';

import {appTheme} from './theme';
import {ViewerPanel} from './components/ViewerPanel';
import {FolderTree} from './components/FolderTree';
import {FileList, type Row} from './components/FileList';
import {DocViewer, type OpenDoc} from './components/DocViewer';
import {useViewer} from './lib/useViewer';
import {cancelThumbs} from './lib/thumbs';
import {baseName, chainFrom, isInside, parentOf, relativeTo} from './lib/path';
import {I18nProvider, LANGUAGES, useT, type Lang} from './lib/i18n';
import type {FileEntry, FolderEntry, Listing, Settings} from './lib/types';

const SEARCH_LIMIT = 500;

export function App() {
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    window.host.getSettings().then(setSettings);
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings(s => (s ? {...s, ...patch} : s));
    window.host.setSettings(patch);
  }, []);

  return (
    <I18nProvider lang={settings?.lang ?? 'en'}>
      <Theme theme={appTheme} mode={settings?.mode ?? 'system'}>
        {settings ? (
          <Shell settings={settings} update={update} />
        ) : (
          <Stack height="100%" hAlign="center" vAlign="center">
            <Spinner label="Loading library" />
          </Stack>
        )}
      </Theme>
    </I18nProvider>
  );
}

type ListState = {status: 'idle'} | {status: 'loading'; path: string} | {status: 'error'; path: string; message: string} | {status: 'ready'; listing: Listing};
type SearchState = {status: 'idle'} | {status: 'loading'; root: string} | {status: 'ready'; root: string; files: FileEntry[]; truncated: boolean};

function Shell({settings, update}: {settings: Settings; update: (patch: Partial<Settings>) => void}) {
  const {mode} = useTheme();
  const t = useT();
  const showToast = useToast();
  const searchRef = useRef<HTMLDivElement>(null);

  const [current, setCurrent] = useState<string | null>(null);
  const [list, setList] = useState<ListState>({status: 'idle'});
  const [childrenOf, setChildrenOf] = useState<Map<string, FolderEntry[]>>(() => new Map());
  const [view, setView] = useState<'folder' | 'favorites'>('folder');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<SearchState>({status: 'idle'});
  const [selected, setSelected] = useState(0);
  const [openDoc, setOpenDoc] = useState<OpenDoc | null>(null);
  const cameFrom = useRef<string | null>(null);

  const viewer = useViewer({wireframe: settings.wireframe, grid: settings.grid, autoRotate: settings.autoRotate, mode});
  const shownPath = viewer.model?.file.path ?? null;
  const favorites = useMemo(() => new Set(settings.favorites), [settings.favorites]);

  // nowa wersja z GitHub Releases pobrała się w tle: jedno kliknięcie ją instaluje,
  // a bez kliknięcia zainstaluje się sama przy zamknięciu aplikacji
  useEffect(
    () =>
      window.host.onUpdateReady(version =>
        showToast({
          body: t.updateReady(version),
          uniqueID: 'update',
          isAutoHide: false,
          endContent: <Button label={t.restart} variant="secondary" size="sm" onClick={() => window.host.installUpdate()} />,
        }),
      ),
    [showToast, t],
  );

  const viewerPanel = useResizable({defaultSize: 440, minSize: 340, maxSize: 720, autoSaveId: 'panel-viewer'});
  const treePanel = useResizable({defaultSize: 260, minSize: 180, maxSize: 480, collapsible: true, autoSaveId: 'panel-tree'});

  // ---------- foldery ----------
  const loadChildren = useCallback(async (path: string) => {
    try {
      const listing = await window.host.list(path);
      setChildrenOf(prev => new Map(prev).set(path, listing.folders));
    } catch {
      setChildrenOf(prev => new Map(prev).set(path, []));
    }
  }, []);

  const openFolder = useCallback(
    async (path: string) => {
      cancelThumbs();
      cameFrom.current = current;
      setCurrent(path);
      setView('folder');
      setQuery('');
      setList({status: 'loading', path});
      update({lastFolder: path});
      try {
        const listing = await window.host.list(path);
        setChildrenOf(prev => new Map(prev).set(path, listing.folders));
        setList({status: 'ready', listing});
      } catch (err) {
        setList({status: 'error', path, message: err instanceof Error ? err.message : String(err)});
      }
    },
    [current, update],
  );

  const addFolder = useCallback(async () => {
    const picked = await window.host.pickFolder();
    if (!picked) return;
    const inside = settings.roots.find(r => isInside(picked, r));
    if (!inside) update({roots: [...settings.roots, picked]});
    openFolder(picked);
  }, [settings.roots, update, openFolder]);

  const removeRoot = useCallback(
    (root: string) => {
      const roots = settings.roots.filter(r => r !== root);
      update({roots});
      if (current && isInside(current, root)) {
        if (roots[0]) openFolder(roots[0]);
        else {
          setCurrent(null);
          setList({status: 'idle'});
        }
      }
    },
    [settings.roots, current, update, openFolder],
  );

  // start: ostatni folder albo pierwszy z biblioteki
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    (async () => {
      const last = settings.lastFolder;
      if (last && settings.roots.some(r => isInside(last, r)) && (await window.host.exists(last))) openFolder(last);
      else if (settings.roots[0]) openFolder(settings.roots[0]);
    })();
  }, [settings, openFolder]);

  const root = current ? settings.roots.find(r => isInside(current, r)) ?? null : null;
  const isAtRoot = root != null && current != null && root.toLowerCase() === current.toLowerCase();

  // ---------- wyszukiwanie w bieżącym folderze i podfolderach ----------
  const trimmed = query.trim().toLowerCase();
  useEffect(() => {
    if (!trimmed || !current || view !== 'folder') return;
    if (search.status !== 'idle' && search.root === current) return;
    setSearch({status: 'loading', root: current});
    window.host.walk(current).then(res => setSearch({status: 'ready', root: current, ...res}));
  }, [trimmed, current, view, search]);

  // ---------- wiersze listy ----------
  const {rows, totalMatches} = useMemo((): {rows: Row[]; totalMatches: number} => {
    if (view === 'favorites') {
      const rows: Row[] = settings.favorites
        .filter(p => !trimmed || baseName(p).toLowerCase().includes(trimmed))
        .map(p => ({kind: 'file', path: p, name: baseName(p), ext: p.split('.').pop()?.toLowerCase() ?? '', size: 0, where: baseName(parentOf(p) ?? '')}));
      return {rows, totalMatches: rows.length};
    }
    if (trimmed) {
      if (search.status !== 'ready' || search.root !== current) return {rows: [], totalMatches: 0};
      const words = trimmed.split(/\s+/);
      const hits = search.files.filter(f => {
        const hay = relativeTo(f.path, current!).toLowerCase();
        return words.every(w => hay.includes(w));
      });
      const rows: Row[] = hits.slice(0, SEARCH_LIMIT).map(f => ({
        ...f,
        kind: 'file' as const,
        where: relativeTo(parentOf(f.path) ?? '', current!) || undefined,
      }));
      return {rows, totalMatches: hits.length};
    }
    if (list.status !== 'ready') return {rows: [], totalMatches: 0};
    const {listing} = list;
    const rows: Row[] = [];
    const parent = parentOf(listing.path);
    if (!isAtRoot && parent) rows.push({kind: 'up', path: parent, name: t.folderUp});
    for (const f of listing.folders) rows.push({kind: 'folder', path: f.path, name: f.name});
    // README i LICENSE od razu pod folderami: przy paczkach z itch.io to pierwsze, co warto przeczytać
    for (const d of listing.docs ?? []) rows.push({kind: 'doc', path: d.path, name: d.name, format: d.format, size: d.size});
    for (const f of listing.files) rows.push({...f, kind: 'file'});
    return {rows, totalMatches: listing.files.length};
  }, [view, settings.favorites, trimmed, search, current, list, isAtRoot, t]);

  // po zmianie zawartości: zaznacz folder, z którego wróciliśmy, albo pierwszy plik
  useEffect(() => {
    const back = cameFrom.current;
    const idx = back ? rows.findIndex(r => r.kind === 'folder' && r.path.toLowerCase() === back.toLowerCase()) : -1;
    if (idx >= 0) {
      setSelected(idx);
      return;
    }
    const shownIdx = shownPath ? rows.findIndex(r => r.path === shownPath) : -1;
    setSelected(shownIdx >= 0 ? shownIdx : Math.max(0, rows.findIndex(r => r.kind === 'file')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  // ---------- akcje na wierszach ----------
  const selectRow = useCallback(
    (index: number) => {
      const row = rows[index];
      if (!row) return;
      setSelected(index);
      if (row.kind === 'file') viewer.open(row);
    },
    [rows, viewer],
  );

  const activateRow = useCallback(
    (index: number) => {
      const row = rows[index];
      if (!row) return;
      setSelected(index);
      if (row.kind === 'file') {
        if (shownPath === row.path) viewer.frame();
        else viewer.open(row);
      } else if (row.kind === 'doc') setOpenDoc({path: row.path, name: row.name});
      else openFolder(row.path);
    },
    [rows, viewer, shownPath, openFolder],
  );

  const toggleFavorite = useCallback(
    (path: string) => {
      const next = favorites.has(path) ? settings.favorites.filter(p => p !== path) : [...settings.favorites, path];
      update({favorites: next});
    },
    [favorites, settings.favorites, update],
  );

  const step = useCallback(
    (delta: number) => {
      if (!rows.length) return;
      const i = Math.min(rows.length - 1, Math.max(0, selected + delta));
      if (i !== selected) selectRow(i);
    },
    [rows, selected, selectRow],
  );

  const goUp = useCallback(() => {
    if (view === 'favorites') return setView('folder');
    if (current && !isAtRoot) {
      const parent = parentOf(current);
      if (parent) openFolder(parent);
    }
  }, [view, current, isAtRoot, openFolder]);

  // ---------- klawiatura ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // otwarty dokument ma własną obsługę klawiszy (Esc zamyka, strzałki przewijają)
      if (openDoc) return;
      const t = e.target as HTMLElement;
      const inText = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA';
      const inSlider = t.getAttribute('role') === 'slider';
      // drzewo folderów ma własną nawigację strzałkami i Enterem
      const inTree = !!t.closest('[role="tree"], [role="treeitem"]');
      if (e.defaultPrevented) return;

      if ((e.ctrlKey && e.key.toLowerCase() === 'f') || (!inText && e.key === '/')) {
        e.preventDefault();
        searchRef.current?.querySelector('input')?.focus();
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (inSlider || inTree) return;
        e.preventDefault();
        step(e.key === 'ArrowDown' ? 1 : -1);
        return;
      }
      if (e.key === 'Enter' && (inText || t === document.body || t.closest('.app-row'))) {
        e.preventDefault();
        activateRow(selected);
        return;
      }
      if (e.key === 'Escape' && inText) {
        setQuery('');
        (t as HTMLInputElement).blur();
        return;
      }
      if (inText || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (e.key === ' ') {
        // Spacja na wierszu listy steruje animacją; na zwykłym przycisku zostaje jego kliknięciem
        if (t.closest('button') && !t.closest('.app-row')) return;
        e.preventDefault();
        viewer.toggle();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        goUp();
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !inSlider && !inTree) {
        e.preventDefault();
        viewer.orbit((e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 90 : 30));
      } else if (key === 'f') {
        const path = shownPath ?? (rows[selected]?.kind === 'file' ? rows[selected].path : null);
        if (path) toggleFavorite(path);
      } else if (key === 'w') {
        update({wireframe: !settings.wireframe});
      } else if (key === 'g') {
        update({grid: !settings.grid});
      } else if (key === 'r') {
        update({autoRotate: !settings.autoRotate});
      } else if (key === 'c' || e.key === 'Home') {
        viewer.frame();
      } else if (e.key === '[' || e.key === ']') {
        viewer.stepClip(e.key === '[' ? -1 : 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, activateRow, selected, viewer, shownPath, goUp, rows, toggleFavorite, update, settings.wireframe, settings.grid, settings.autoRotate, openDoc]);

  // ---------- widok ----------
  const fileCount = rows.filter(r => r.kind === 'file').length;
  const folderCount = rows.filter(r => r.kind === 'folder').length;
  const docCount = rows.filter(r => r.kind === 'doc').length;
  const crumbs = root && current ? chainFrom(root, current) : [];

  const header = (
    <LayoutHeader hasDivider padding={2} label={t.toolbar}>
      <Stack direction="horizontal" gap={3} vAlign="center" paddingInline={2}>
        <Text weight="semibold" textWrap="nowrap">
          Jakitomodel
        </Text>
        <StackItem size="fill" style={{minWidth: 0}}>
          {view === 'favorites' ? (
            <Breadcrumbs label={t.location}>
              <BreadcrumbItem onClick={() => setView('folder')}>{t.library}</BreadcrumbItem>
              <BreadcrumbItem isCurrent>{t.favorites}</BreadcrumbItem>
            </Breadcrumbs>
          ) : crumbs.length ? (
            <Breadcrumbs label={t.location}>
              {crumbs.map((p, i) => (
                <BreadcrumbItem key={p} isCurrent={i === crumbs.length - 1} onClick={i === crumbs.length - 1 ? undefined : () => openFolder(p)}>
                  {baseName(p)}
                </BreadcrumbItem>
              ))}
            </Breadcrumbs>
          ) : null}
        </StackItem>
        <Stack direction="horizontal" width={300} ref={searchRef as React.Ref<HTMLElement>}>
          <TextInput
            label={view === 'favorites' ? t.searchFavorites : t.searchFolderLabel}
            isLabelHidden
            type="search"
            size="md"
            width="100%"
            value={query}
            onChange={setQuery}
            placeholder={view === 'favorites' ? t.searchFavorites : t.searchFolder}
            startIcon={MagnifyingGlassIcon}
            hasSpellCheck={false}
            hasClear
            isLoading={search.status === 'loading' && !!trimmed}
            isDisabled={!current && view === 'folder'}
          />
        </Stack>
        <ToggleButton
          label={t.favorites}
          isPressed={view === 'favorites'}
          onPressedChange={on => setView(on ? 'favorites' : 'folder')}
          icon={<Icon icon={StarIcon} />}
        >
          {t.favorites}
        </ToggleButton>
        <Button label={t.addFolder} variant="secondary" icon={<Icon icon={FolderPlusIcon} />} onClick={addFolder} />
        <IconButton
          label={mode === 'dark' ? t.lightMode : t.darkMode}
          tooltip={mode === 'dark' ? t.lightMode : t.darkMode}
          variant="ghost"
          icon={<Icon icon={mode === 'dark' ? SunIcon : MoonIcon} />}
          onClick={() => {
            const next = mode === 'dark' ? 'light' : 'dark';
            update({mode: next});
            window.host.setMode(next);
          }}
        />
        <DropdownMenu
          alignment="end"
          renderTrigger={props => <IconButton {...props} label={t.language} tooltip={t.language} variant="ghost" icon={<Icon icon={LanguageIcon} />} />}
        >
          <DropdownMenuRadioGroup label={t.language} value={settings.lang} onChange={value => update({lang: value as Lang})}>
            {LANGUAGES.map(l => (
              <DropdownMenuRadioItem key={l.value} value={l.value} label={l.label} />
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenu>
      </Stack>
    </LayoutHeader>
  );

  const listTitle = view === 'favorites' ? t.favorites : trimmed ? t.resultsFor(query.trim()) : current ? baseName(current) : t.library;
  const listMeta =
    view === 'favorites'
      ? t.models(fileCount)
      : trimmed
        ? totalMatches > SEARCH_LIMIT
          ? t.showingOf(SEARCH_LIMIT, totalMatches)
          : t.modelsBelow(totalMatches)
        : list.status === 'ready'
          ? [
              folderCount ? t.folders(folderCount) : null,
              docCount ? t.documents(docCount) : null,
              t.models(fileCount),
            ]
              .filter(Boolean)
              .join(', ')
          : '';

  const listBody = (() => {
    if (view === 'folder' && settings.roots.length === 0) {
      return (
        <Stack direction="vertical" hAlign="center" vAlign="center" height="100%" padding={6}>
          <Stack direction="vertical" width={280}>
            <DrawerFigure intensity={0.5} aria-label={t.emptyLibraryFigure} />
          </Stack>
          <EmptyState
            headingLevel={2}
            title={t.emptyLibraryTitle}
            description={t.emptyLibraryText}
            actions={<Button label={t.chooseFolder} variant="primary" icon={<Icon icon={FolderPlusIcon} />} onClick={addFolder} />}
          />
        </Stack>
      );
    }
    if (view === 'folder' && !trimmed && (list.status === 'loading' || list.status === 'idle')) {
      return (
        <Stack direction="vertical" gap={2} padding={4} aria-busy="true">
          <VisuallyHidden>{t.loadingFolder}</VisuallyHidden>
          {Array.from({length: 10}, (_, i) => (
            <Skeleton key={i} height={28} index={i} />
          ))}
        </Stack>
      );
    }
    if (view === 'folder' && !trimmed && list.status === 'error') {
      return (
        <EmptyState
          headingLevel={2}
          title={t.folderErrorTitle}
          description={t.folderErrorText(list.message)}
          actions={
            <Stack direction="horizontal" gap={2}>
              <Button label={t.retry} variant="secondary" onClick={() => openFolder(list.path)} />
              {root && <Button label={t.backToRoot} variant="ghost" onClick={() => openFolder(root)} />}
            </Stack>
          }
        />
      );
    }
    if (trimmed && view === 'folder' && search.status !== 'ready') {
      return (
        <Stack direction="vertical" hAlign="center" vAlign="center" height="100%" gap={3}>
          <Spinner label={t.searchingSubfolders} />
          <Text color="secondary">{t.searchingSubfoldersText}</Text>
        </Stack>
      );
    }
    if (!rows.length) {
      if (view === 'favorites' && !trimmed) {
        return (
          <EmptyState
            headingLevel={2}
            icon={<Icon icon={StarIcon} size="lg" color="secondary" />}
            title={t.noFavoritesTitle}
            description={t.noFavoritesText}
          />
        );
      }
      if (trimmed) {
        return (
          <Stack direction="vertical" hAlign="center" vAlign="center" height="100%" padding={6}>
            <Stack direction="vertical" width={200}>
              <Query intensity={0.5} aria-label={t.questionMark} />
            </Stack>
            <EmptyState
              headingLevel={2}
              title={t.noMatch(query.trim())}
              description={t.noMatchText}
              actions={
                <Stack direction="horizontal" gap={2}>
                  {view === 'folder' && root && !isAtRoot && (
                    <Button
                      label={t.searchWholeLibrary}
                      variant="secondary"
                      onClick={() => {
                        const q = query;
                        openFolder(root).then(() => setQuery(q));
                      }}
                    />
                  )}
                  <Button label={t.clearSearch} variant="ghost" onClick={() => setQuery('')} />
                </Stack>
              }
            />
          </Stack>
        );
      }
      return (
        <EmptyState
          headingLevel={2}
          title={t.emptyFolderTitle}
          description={t.emptyFolderText}
          actions={!isAtRoot ? <Button label={t.folderUp} variant="secondary" onClick={goUp} /> : undefined}
        />
      );
    }
    return (
      <FileList
        rows={rows}
        selected={selected}
        shownPath={shownPath}
        favorites={favorites}
        onSelect={selectRow}
        onActivate={activateRow}
        onFavorite={toggleFavorite}
      />
    );
  })();

  const footer = (
    <LayoutFooter hasDivider padding={1} label={t.statusBar}>
      <Stack direction="horizontal" gap={4} paddingInline={3} vAlign="center" hAlign="between">
        <Text type="supporting" color="secondary" maxLines={1}>
          {view === 'favorites' ? t.favoritesFromLibrary : current ?? t.noFolderOpen}
        </Text>
        <Stack direction="horizontal" gap={4} vAlign="center">
          <FooterKey keys="↑ ↓" text={t.keyPreview} />
          <FooterKey keys="← →" text={t.keyOrbit} />
          <FooterKey keys="Enter" text={t.keyOpen} />
          <FooterKey keys="Backspace" text={t.keyUp} />
        </Stack>
      </Stack>
    </LayoutFooter>
  );

  return (
    <>
    <DocViewer doc={openDoc} onClose={() => setOpenDoc(null)} />
    <Layout
      height="fill"
      header={header}
      footer={footer}
      start={
        <>
          <LayoutPanel width={viewerPanel.size} padding={0} label={t.viewerRegion} role="region">
            <ViewerPanel
              model={viewer.model}
              anim={viewer.anim}
              canvasRef={viewer.canvasRef}
              wireframe={settings.wireframe}
              grid={settings.grid}
              autoRotate={settings.autoRotate}
              isFavorite={shownPath ? favorites.has(shownPath) : false}
              onWireframe={v => update({wireframe: v})}
              onGrid={v => update({grid: v})}
              onAutoRotate={v => update({autoRotate: v})}
              onFrame={viewer.frame}
              onFavorite={() => shownPath && toggleFavorite(shownPath)}
              onReveal={() => shownPath && window.host.reveal(shownPath)}
              onCopy={() => {
                if (!shownPath) return;
                window.host.copy(shownPath);
                showToast({body: t.pathCopied, uniqueID: 'copy'});
              }}
              onClip={viewer.playClip}
              onPlay={viewer.setPlaying}
              onSeek={viewer.seek}
            />
          </LayoutPanel>
          <ResizeHandle direction="horizontal" hasDivider isAlwaysVisible={false} resizable={viewerPanel.props} label={t.resizeViewer} />
        </>
      }
      content={
        <LayoutContent padding={0} isScrollable={false} role="main">
          <VisuallyHidden as="h1">{t.pageTitle}</VisuallyHidden>
          <Layout
            height="fill"
            start={
              <>
                {!treePanel.isCollapsed && (
                  <LayoutPanel width={treePanel.size} padding={2} label={t.foldersRegion}>
                    {settings.roots.length ? (
                      <FolderTree roots={settings.roots} childrenOf={childrenOf} current={view === 'folder' ? current : null} onOpen={openFolder} onLoad={loadChildren} onRemoveRoot={removeRoot} />
                    ) : (
                      <Stack padding={3}>
                        <Text type="supporting" color="secondary">
                          {t.treeEmpty}
                        </Text>
                      </Stack>
                    )}
                  </LayoutPanel>
                )}
                <ResizeHandle direction="horizontal" hasDivider isAlwaysVisible={false} resizable={treePanel.props} label={t.resizeTree} />
              </>
            }
            content={
              <LayoutContent padding={0} isScrollable={false}>
                <Stack direction="vertical" height="100%">
                  {(settings.roots.length > 0 || view === 'favorites') && (
                    <Stack direction="horizontal" gap={3} vAlign="end" hAlign="between" paddingInline={4} paddingBlockStart={4} paddingBlockEnd={2}>
                      <Stack direction="vertical" gap={1} style={{minWidth: 0}}>
                        <Heading level={2} maxLines={1}>
                          {listTitle}
                        </Heading>
                        <Text type="supporting" color="secondary">
                          {listMeta || ' '}
                        </Text>
                      </Stack>
                      {rows.some(r => r.kind === 'file') && (
                        <Stack direction="horizontal" gap={3} paddingInlineEnd={2} vAlign="center">
                          <Stack direction="horizontal" width={64} hAlign="end">
                            <Text type="supporting" color="secondary">
                              {t.colFormat}
                            </Text>
                          </Stack>
                          <Stack direction="horizontal" width={64} hAlign="end">
                            <Text type="supporting" color="secondary">
                              {t.colSize}
                            </Text>
                          </Stack>
                          <Stack width={32} />
                        </Stack>
                      )}
                    </Stack>
                  )}
                  <StackItem size="fill" isScrollable style={{minHeight: 0}}>
                    <Stack paddingInline={2} paddingBlockEnd={4} height="100%">
                      {listBody}
                    </Stack>
                  </StackItem>
                </Stack>
              </LayoutContent>
            }
          />
        </LayoutContent>
      }
    />
    </>
  );
}

function FooterKey({keys, text}: {keys: string; text: string}) {
  return (
    <Stack direction="horizontal" gap={1.5} vAlign="center">
      <Kbd keys={keys} />
      <Text type="supporting" color="secondary" textWrap="nowrap">
        {text}
      </Text>
    </Stack>
  );
}
