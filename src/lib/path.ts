// Ścieżki w Windows i Unix: dzielimy po obu separatorach, łączymy separatorem źródła.

export function sepOf(p: string): string {
  return p.includes('\\') ? '\\' : '/';
}

export function baseName(p: string): string {
  const parts = p.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? p;
}

export function parentOf(p: string): string | null {
  const sep = sepOf(p);
  const trimmed = p.replace(/[\\/]+$/, '');
  const idx = Math.max(trimmed.lastIndexOf('\\'), trimmed.lastIndexOf('/'));
  if (idx <= 0) return null;
  const parent = trimmed.slice(0, idx);
  return /^[A-Za-z]:$/.test(parent) ? parent + sep : parent;
}

export function isInside(child: string, root: string): boolean {
  const norm = (s: string) => s.replace(/[\\/]+$/, '').toLowerCase();
  const c = norm(child);
  const r = norm(root);
  return c === r || c.startsWith(r + '\\') || c.startsWith(r + '/');
}

/** Ścieżki od korzenia do folderu, włącznie z obydwoma końcami. */
export function chainFrom(root: string, target: string): string[] {
  const chain: string[] = [];
  let cur: string | null = target;
  while (cur && isInside(cur, root)) {
    chain.unshift(cur);
    if (cur.replace(/[\\/]+$/, '').toLowerCase() === root.replace(/[\\/]+$/, '').toLowerCase()) break;
    cur = parentOf(cur);
  }
  return chain;
}

export function relativeTo(p: string, root: string): string {
  if (!isInside(p, root)) return p;
  const rest = p.slice(root.replace(/[\\/]+$/, '').length).replace(/^[\\/]+/, '');
  return rest;
}

/**
 * Adres pliku dla protokołu asset://. Każdy segment kodujemy osobno, żeby względne ścieżki
 * z modelu (tekstury, .bin, .mtl) rozwiązywały się względem jego folderu.
 */
export function toAssetUrl(p: string): string {
  return 'asset://local/' + p.split(/[\\/]/).filter(Boolean).map(encodeURIComponent).join('/');
}

export function extOf(p: string): string {
  const name = baseName(p);
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(i + 1).toLowerCase() : '';
}
