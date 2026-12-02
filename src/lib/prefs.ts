/**
 * Small look-and-feel choices that sit outside the theme system.
 * Stored in localStorage; every component using usePref() updates instantly.
 */
import { useSyncExternalStore } from 'react';

export interface Prefs {
  /** Home course cards: poster artwork, scattered letters, or just colour. */
  courseArt: 'posters' | 'letters' | 'plain';
  /** Sidebar icons: tinted to the theme's accent, or each a different colour. */
  navIcons: 'theme' | 'colour';
}

const KEY = 'osmo_prefs_v1';
const DEFAULTS: Prefs = { courseArt: 'posters', navIcons: 'theme' };

function read(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return {
      courseArt: ['posters', 'letters', 'plain'].includes(parsed.courseArt as string)
        ? (parsed.courseArt as Prefs['courseArt'])
        : DEFAULTS.courseArt,
      navIcons: parsed.navIcons === 'colour' ? 'colour' : 'theme',
    };
  } catch {
    return DEFAULTS;
  }
}

let current: Prefs = typeof window === 'undefined' ? DEFAULTS : read();
const listeners = new Set<() => void>();

export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]) {
  current = { ...current, [key]: value };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // storage unavailable: keep for this visit only
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, () => current, () => DEFAULTS);
}
