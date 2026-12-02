/**
 * Card pictures live in IndexedDB, not localStorage: localStorage only holds ~5 MB,
 * which a few dozen photos would fill. Entries keep a short key ("img-…") instead.
 */
import { useEffect, useState } from 'react';

const DB_NAME = 'osmo-images';
const STORE = 'images';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

export function newImageRef(): string {
  return `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function putImage(ref: string, dataUrl: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(dataUrl, ref);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  cache.set(ref, dataUrl);
}

const cache = new Map<string, string>();

export async function getImage(ref: string): Promise<string | null> {
  if (cache.has(ref)) return cache.get(ref)!;
  // Remote pictures (community decks) are plain URLs
  if (/^(https?:|data:|\/)/.test(ref)) return ref;
  try {
    const db = await openDb();
    const value = await new Promise<string | null>((resolve, reject) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(ref);
      req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    if (value) cache.set(ref, value);
    return value;
  } catch {
    return null;
  }
}

/** Resolves an image key (or URL) to something an <img> can show. */
export function useImage(ref: string | null | undefined): string | null {
  const [src, setSrc] = useState<string | null>(() => (ref && cache.get(ref)) || null);
  useEffect(() => {
    let alive = true;
    if (!ref) {
      setSrc(null);
      return;
    }
    void getImage(ref).then((v) => {
      if (alive) setSrc(v);
    });
    return () => {
      alive = false;
    };
  }, [ref]);
  return src;
}
