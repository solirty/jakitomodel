import {locale} from './i18n';

const decimal = (s: string) => (locale() === 'pl-PL' ? s.replace('.', ',') : s);

export function formatClock(sec: number): string {
  const s = Math.max(0, sec || 0);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${decimal(r.toFixed(2).padStart(5, '0'))}`;
}

export function formatSize(bytes: number | null | undefined): string {
  if (!bytes) return '–';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${decimal((bytes / 1024 / 1024).toFixed(1))} MB`;
}

export function formatCount(n: number): string {
  return new Intl.NumberFormat(locale()).format(n);
}

/** Wymiary modelu w jednostkach pliku: 1.2 × 0.8 × 2.05 (po polsku z przecinkiem). */
export function formatDimension(size: {x: number; y: number; z: number}): string {
  const max = Math.max(size.x, size.y, size.z);
  if (!max) return '–';
  const digits = max >= 100 ? 0 : max >= 10 ? 1 : 2;
  const fmt = new Intl.NumberFormat(locale(), {maximumFractionDigits: digits});
  return `${fmt.format(size.x)} × ${fmt.format(size.y)} × ${fmt.format(size.z)}`;
}
