/**
 * Downloads and reads the built-in French and Japanese word lists, then keeps them on the
 * device. Runs inside a background worker (see src/workers/courses.worker.ts) so the app
 * stays smooth on the first visit; falls back to the main thread if workers are unavailable.
 */
import {
  parseFrenchCsv,
  parseJapaneseCsv,
  saveLanguageDatasetToIdb,
  type StoredLanguageDataset,
} from './languageCsvImport';

/** Name the built-in French list is saved under on the device. */
export const BUILT_IN_FRENCH = 'french-15k-v2.csv';
/** The first built-in French list; replaced by the current one the next time the app opens. */
export const OLD_BUILT_IN_FRENCH = 'french-15k.csv';

export async function preloadFrench(base: string): Promise<StoredLanguageDataset | null> {
  try {
    // v2: every word has a frequency rank, so lessons start with the commonest words
    const fileName = BUILT_IN_FRENCH;
    const res = await fetch(`${base}assets/aistudio/french-15k_v2.csv`);
    if (!res.ok) return null;
    const raw = await res.text();
    const parsed = parseFrenchCsv(raw, fileName);
    if (parsed.entries.length === 0) return null;
    const dataset: StoredLanguageDataset = {
      language: 'fr',
      fileName,
      uploadedAt: new Date().toISOString(),
      byteSize: parsed.byteSize,
      detectedDelimiter: parsed.detectedDelimiter,
      originalCsv: parsed.originalCsv,
      entries: parsed.entries,
    };
    await saveLanguageDatasetToIdb(dataset).catch(() => undefined);
    return dataset;
  } catch {
    return null;
  }
}

/** Japanese course = JLPT words; the Kanji and Radicals courses use the other two files. */
export async function preloadJapanese(base: string): Promise<StoredLanguageDataset | null> {
  try {
    const dir = `${base}assets/aistudio/`;
    const [kanjiRaw, wordsRaw, radicalsRaw] = await Promise.all(
      ['kanji-n1_56f41f84.csv', 'japanese-words.csv', 'japanese-radicals.csv'].map(async (f) => {
        const res = await fetch(dir + f);
        return res.ok ? res.text() : '';
      }),
    );
    const kanji = kanjiRaw ? parseJapaneseCsv(kanjiRaw, 'kanji-n1.csv').entries : [];
    const words = wordsRaw ? parseJapaneseCsv(wordsRaw, 'japanese-words.csv').entries : [];
    const radicals = radicalsRaw ? parseJapaneseCsv(radicalsRaw, 'japanese-radicals.csv').entries : [];
    const entries = [...kanji, ...words, ...radicals];
    if (entries.length === 0) return null;
    const dataset: StoredLanguageDataset = {
      language: 'ja',
      fileName: 'osmo-japanese-v2',
      uploadedAt: new Date().toISOString(),
      byteSize: wordsRaw.length,
      detectedDelimiter: ',',
      originalCsv: wordsRaw,
      entries,
    };
    await saveLanguageDatasetToIdb(dataset).catch(() => undefined);
    return dataset;
  } catch {
    return null;
  }
}

export interface PreloadRequest {
  base: string;
  french: boolean;
  japanese: boolean;
}

export interface PreloadResult {
  fr: StoredLanguageDataset | null;
  ja: StoredLanguageDataset | null;
}

export async function preloadCourses(req: PreloadRequest): Promise<PreloadResult> {
  const [fr, ja] = await Promise.all([
    req.french ? preloadFrench(req.base) : Promise.resolve(null),
    req.japanese ? preloadJapanese(req.base) : Promise.resolve(null),
  ]);
  return { fr, ja };
}

/** Runs the preload in a worker when possible. */
export function preloadCoursesInBackground(req: PreloadRequest): Promise<PreloadResult> {
  if (typeof Worker === 'undefined') return preloadCourses(req);
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('../workers/courses.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      resolve(preloadCourses(req));
      return;
    }
    const fallback = () => {
      worker.terminate();
      resolve(preloadCourses(req));
    };
    worker.onmessage = (e: MessageEvent<PreloadResult | { error: string }>) => {
      worker.terminate();
      if ('error' in e.data) resolve(preloadCourses(req));
      else resolve(e.data);
    };
    worker.onerror = fallback;
    worker.postMessage(req);
  });
}
