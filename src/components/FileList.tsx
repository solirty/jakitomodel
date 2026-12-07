import {memo, useEffect, useRef, useState} from 'react';
import {Stack} from '@astryxdesign/core/Stack';
import {Item} from '@astryxdesign/core/Item';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Thumbnail} from '@astryxdesign/core/Thumbnail';
import {ArrowUturnLeftIcon, CubeIcon, DocumentTextIcon, FolderIcon, ScaleIcon, StarIcon} from '@heroicons/react/24/outline';
import {StarIcon as StarSolidIcon} from '@heroicons/react/24/solid';
import {cachedThumb, requestThumb} from '../lib/thumbs';
import {formatSize} from '../lib/format';
import {useT} from '../lib/i18n';

export type Row =
  | {kind: 'up'; path: string; name: string}
  | {kind: 'folder'; path: string; name: string}
  | {kind: 'doc'; path: string; name: string; format: 'markdown' | 'text'; size: number}
  | {kind: 'file'; path: string; name: string; ext: string; size: number; where?: string};

type Props = {
  rows: Row[];
  selected: number;
  shownPath: string | null;
  favorites: Set<string>;
  onSelect: (index: number) => void;
  onActivate: (index: number) => void;
  onFavorite: (path: string) => void;
};

export function FileList({rows, selected, shownPath, favorites, onSelect, onActivate, onFavorite}: Props) {
  const listRef = useRef<HTMLElement>(null);
  const t = useT();

  // zaznaczony wiersz zawsze widoczny, także przy nawigacji strzałkami
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`[data-row="${selected}"]`);
    el?.scrollIntoView({block: 'nearest'});
    // fokus idzie za zaznaczeniem, żeby nie było dwóch podświetlonych wierszy
    if (el && list?.contains(document.activeElement) && !el.contains(document.activeElement)) {
      el.querySelector<HTMLElement>('button, a, [tabindex="0"]')?.focus({preventScroll: true});
    }
  }, [selected, rows]);

  return (
    <Stack as="ul" direction="vertical" gap={0} ref={listRef} aria-label={t.listLabel} className="app-list">
      {rows.map((row, i) => (
        <FileRow
          key={row.kind + row.path}
          row={row}
          index={i}
          isSelected={i === selected}
          isShown={row.kind === 'file' && row.path === shownPath}
          isFavorite={favorites.has(row.path)}
          onSelect={onSelect}
          onActivate={onActivate}
          onFavorite={onFavorite}
        />
      ))}
    </Stack>
  );
}

type RowProps = {
  row: Row;
  index: number;
  isSelected: boolean;
  isShown: boolean;
  isFavorite: boolean;
  onSelect: (i: number) => void;
  onActivate: (i: number) => void;
  onFavorite: (path: string) => void;
};

/** Miniaturka modelu: renderuje się w tle dopiero, gdy wiersz pojawi się na ekranie. */
function ModelThumb({path, size, name}: {path: string; size: number; name: string}) {
  const ref = useRef<HTMLElement>(null);
  const [url, setUrl] = useState<string | null | undefined>(() => cachedThumb(path));

  useEffect(() => {
    if (url !== undefined) return;
    const el = ref.current;
    if (!el) return;
    let alive = true;
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      requestThumb(path, size).then(u => alive && setUrl(u));
    });
    io.observe(el);
    return () => {
      alive = false;
      io.disconnect();
    };
  }, [path, size, url]);

  return (
    <Stack ref={ref} width={64} height={64} hAlign="center" vAlign="center" className="app-thumb">
      {url ? <Thumbnail src={url} alt="" label={name} /> : url === null ? <Icon icon={CubeIcon} size="sm" color="secondary" /> : <Thumbnail isLoading label={name} />}
    </Stack>
  );
}

const FileRow = memo(function FileRow({row, index, isSelected, isShown, isFavorite, onSelect, onActivate, onFavorite}: RowProps) {
  const isFile = row.kind === 'file';
  const t = useT();
  const icon = row.kind === 'up' ? ArrowUturnLeftIcon : row.kind === 'folder' ? FolderIcon : row.kind === 'doc' && isLicense(row.name) ? ScaleIcon : DocumentTextIcon;

  return (
    <Stack
      as="li"
      direction="vertical"
      data-row={index}
      draggable={isFile}
      onDragStart={(e: React.DragEvent) => {
        if (!isFile) return;
        e.preventDefault();
        window.host.startDrag(row.path);
      }}
      className={isShown ? 'app-row app-row-shown' : 'app-row'}
    >
      <Item
        label={row.name}
        labelLines={1}
        description={row.kind === 'file' && row.where ? row.where : undefined}
        descriptionLines={1}
        density="compact"
        isSelected={isSelected}
        startContent={
          row.kind === 'file' ? (
            <ModelThumb path={row.path} size={row.size} name={row.name} />
          ) : (
            <Stack width={64} hAlign="center">
              <Icon icon={icon} size="sm" color="primary" />
            </Stack>
          )
        }
        endContent={
          row.kind === 'file' ? (
            <Stack direction="horizontal" gap={3} vAlign="center">
              <Stack direction="horizontal" width={64} hAlign="end">
                <Text type="supporting" color={isShown ? 'primary' : 'secondary'}>
                  {row.ext.toUpperCase()}
                </Text>
              </Stack>
              <Stack direction="horizontal" width={64} hAlign="end">
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {formatSize(row.size)}
                </Text>
              </Stack>
              <IconButton
                label={isFavorite ? t.removeFavorite(row.name) : t.addFavorite(row.name)}
                icon={<Icon icon={isFavorite ? StarSolidIcon : StarIcon} color={isFavorite ? 'primary' : 'secondary'} />}
                variant="ghost"
                size="sm"
                onClick={() => onFavorite(row.path)}
              />
            </Stack>
          ) : row.kind === 'doc' ? (
            <Stack direction="horizontal" gap={3} vAlign="center">
              <Stack direction="horizontal" width={64} hAlign="end">
                <Text type="supporting" color="secondary">
                  {isLicense(row.name) ? t.docLicense : t.docText}
                </Text>
              </Stack>
              <Stack direction="horizontal" width={64} hAlign="end">
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {formatSize(row.size)}
                </Text>
              </Stack>
              <Stack width={32} />
            </Stack>
          ) : undefined
        }
        onClick={() => (row.kind === 'file' ? onSelect(index) : onActivate(index))}
      />
    </Stack>
  );
});

export function isLicense(name: string): boolean {
  return /^(license|licence|copying|attribution|credits)/i.test(name);
}
