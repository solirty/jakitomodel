export function formatClock(sec: number): string {
  const s = Math.max(0, sec || 0);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r.toFixed(2).padStart(5, '0').replace('.', ',')}`;
}

export function formatSize(bytes: number | null | undefined): string {
  if (!bytes) return '–';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

const counter = new Intl.NumberFormat('pl-PL');

export function formatCount(n: number): string {
  return counter.format(n);
}

/** Wymiary modelu w jednostkach pliku: 1,2 × 0,8 × 2,05. */
export function formatDimension(size: {x: number; y: number; z: number}): string {
  const max = Math.max(size.x, size.y, size.z);
  if (!max) return '–';
  const digits = max >= 100 ? 0 : max >= 10 ? 1 : 2;
  const fmt = new Intl.NumberFormat('pl-PL', {maximumFractionDigits: digits});
  return `${fmt.format(size.x)} × ${fmt.format(size.y)} × ${fmt.format(size.z)}`;
}

export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const d = n % 10;
  const t = n % 100;
  if (d >= 2 && d <= 4 && (t < 12 || t > 14)) return few;
  return many;
}
