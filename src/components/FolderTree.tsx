import {useEffect, useMemo} from 'react';
import {TreeList, type TreeListItemData} from '@astryxdesign/core/TreeList';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {FolderIcon, FolderOpenIcon, XMarkIcon, ArchiveBoxIcon} from '@heroicons/react/24/outline';
import type {FolderEntry} from '../lib/types';
import {useT} from '../lib/i18n';
import {baseName, chainFrom, isInside} from '../lib/path';

type Props = {
  roots: string[];
  childrenOf: Map<string, FolderEntry[]>;
  current: string | null;
  onOpen: (path: string) => void;
  onLoad: (path: string) => void;
  onRemoveRoot: (path: string) => void;
};

/** Wiersz-zaślepka: gdy zostanie pokazany (folder rozwinięty), doczytuje zawartość. */
function LoadOnShow({path, onLoad}: {path: string; onLoad: (p: string) => void}) {
  useEffect(() => {
    onLoad(path);
  }, [path, onLoad]);
  const t = useT();
  return (
    <Text type="supporting" color="secondary">
      {t.treeLoading}
    </Text>
  );
}

/**
 * Kliknięcie w wiersz folderu otwiera go i rozwija, jak w eksploratorze VS Code.
 * Ponowne kliknięcie w już otwarty, rozwinięty folder go zwija. Używamy przycisku-strzałki
 * drzewa, żeby stan rozwinięcia był w jednym miejscu, także po kliknięciu samej strzałki.
 */
function toggleFromRow(target: HTMLElement | null, isCurrent: boolean) {
  const row = target?.closest<HTMLElement>('[role="treeitem"]');
  if (!row) return;
  const toggle = [...row.querySelectorAll<HTMLButtonElement>('[data-tree-toggle]')].find(
    b => b.closest('[role="treeitem"]') === row,
  );
  if (!toggle) return;
  const isExpanded = toggle.getAttribute('aria-expanded') === 'true';
  if (!isExpanded || isCurrent) toggle.click();
}

export function FolderTree({roots, childrenOf, current, onOpen, onLoad, onRemoveRoot}: Props) {
  const t = useT();
  const items = useMemo(() => {
    const root = current ? roots.find(r => isInside(current, r)) : undefined;
    const openChain = new Set(root && current ? chainFrom(root, current).slice(0, -1).map(p => p.toLowerCase()) : []);

    const build = (path: string, name: string, hasChildren: boolean, isRoot: boolean): TreeListItemData => {
      const loaded = childrenOf.get(path);
      const isCurrent = current != null && current.toLowerCase() === path.toLowerCase();
      let children: TreeListItemData[] | undefined;
      if (loaded) {
        children = loaded.length ? loaded.map(f => build(f.path, f.name, f.hasChildren, false)) : undefined;
      } else if (hasChildren) {
        children = [{id: path + '\u0000loading', label: <LoadOnShow path={path} onLoad={onLoad} />}];
      }
      return {
        id: path,
        label: <Text maxLines={1}>{name}</Text>,
        startContent: <Icon icon={isRoot ? ArchiveBoxIcon : isCurrent ? FolderOpenIcon : FolderIcon} size="xsm" color={isCurrent ? 'primary' : 'secondary'} />,
        endContent: isRoot ? (
          <IconButton
            label={t.removeRoot(name)}
            tooltip={t.removeRootTip}
            icon={<Icon icon={XMarkIcon} />}
            variant="ghost"
            size="sm"
            onClick={() => onRemoveRoot(path)}
          />
        ) : undefined,
        isSelected: isCurrent,
        isExpanded: isRoot || openChain.has(path.toLowerCase()),
        children,
        onClick: (e: React.MouseEvent) => {
          onOpen(path);
          toggleFromRow(e.currentTarget as HTMLElement | null, isCurrent);
        },
      };
    };

    return roots.map(r => build(r, baseName(r), true, true));
  }, [roots, childrenOf, current, onOpen, onLoad, onRemoveRoot, t]);

  return <TreeList items={items} density="compact" />;
}
