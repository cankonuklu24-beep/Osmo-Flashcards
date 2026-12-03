import { useSyncExternalStore } from 'react';

/**
 * What sits on Home. Nothing is pinned by default: you add courses or decks with the "+"
 * slots on Home or the pin button in Decks. Stored on this device.
 *   "course:es"  → a built-in course
 *   "deck:<id>"  → one of your decks (made by you or added from Community)
 */
const KEY = 'osmo_home_pins_v1';
const listeners = new Set<() => void>();
let cache: string[] | null = null;

function read(): string[] {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    cache = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: string[]) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage unavailable: pins last for this visit
  }
  listeners.forEach((l) => l());
}

export function pinKey(kind: 'course' | 'deck', id: string) {
  return `${kind}:${id}`;
}
export function isPinned(key: string) {
  return read().includes(key);
}
export function pin(key: string) {
  if (!read().includes(key)) write([...read(), key]);
}
export function unpin(key: string) {
  write(read().filter((k) => k !== key));
}
export function togglePin(key: string) {
  if (isPinned(key)) unpin(key);
  else pin(key);
}

export function usePins(): string[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    read,
  );
}

/** Twemoji icon (CC BY 4.0, see /icons/README.md) for a course or deck. */
const ICON_BASE = `${import.meta.env.BASE_URL}icons/`;
export const COURSE_ICON: Record<string, string> = {
  es: '1f1ea-1f1f8',
  ja: '1f1ef-1f1f5',
  kanji: '1f58c',
  radicals: '1f9e9',
  fr: '1f1eb-1f1f7',
  de: '1f1e9-1f1ea',
  it: '1f1ee-1f1f9',
  pt: '1f1f5-1f1f9',
  kana: '1f530',
  ru: '1f1f7-1f1fa',
  el: '1f1ec-1f1f7',
  ar: '1f1ea-1f1ec',
  hi: '1f1ee-1f1f3',
  ko: '1f1f0-1f1f7',
  zh: '1f1e8-1f1f3',
  en: '1f1ec-1f1e7',
};
const DECK_ICON: Record<string, string> = {
  'community-featured-skeletal-anatomy': '1f9b4',
  'community-featured-muscular-anatomy': '1f4aa',
  'community-featured-cell-biology': '1f52c',
  'community-featured-sat-starter': '1f393',
  'community-featured-digestive-system': '1f37d',
  'community-featured-nervous-system': '1f9e0',
  'community-featured-heart-vessels': '1fac0',
  'community-featured-eye-ear': '1f441',
  'community-featured-respiratory-system': '1fac1',
  'community-featured-urinary-system': '1f4a7',
  'community-featured-blood-cells': '1fa78',
  'community-featured-tissues-skin': '1f9eb',
  'community-featured-reproductive-system': '1f9ec',
  'community-featured-microbes': '1f9a0',
};
export function iconUrl(code: string) {
  return `${ICON_BASE}${code}.svg`;
}
export function deckIconUrl(deckId: string) {
  return iconUrl(DECK_ICON[deckId] ?? '1f4da');
}
