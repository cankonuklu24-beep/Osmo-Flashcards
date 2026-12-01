import type {
  CefrLevel,
  PartOfSpeech,
  RawVocabEntry,
  SpanishCorpusManifest,
  SpanishLevelSummary,
  VocabularyDeck,
} from '../types/vocab';

const LEVELS: CefrLevel[] = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'C3'];

// Feminine nouns in Spanish that take singular article "el" before a stressed a-/ha-
const FEMININE_EL_NOUNS = new Set([
  'agua',
  'alma',
  'arma',
  'águila',
  'aguila',
  'hacha',
  'hada',
  'área',
  'area',
  'ala',
  'hambre',
  'aula',
  'ave',
  'álgebra',
  'algebra',
  'alba',
  'ancla',
  'arca',
  'asma',
  'asta',
  'habla',
]);

// Core survival A0 anchors carved cleanly from A1 when splitting an A1-C2 corpus into A0-C3
const A0_CORE_WORDS = new Set([
  'hola',
  'adiós',
  'adios',
  'gracias',
  'por favor',
  'sí',
  'si',
  'no',
  'bueno',
  'malo',
  'grande',
  'pequeño',
  'pequeno',
  'nuevo',
  'viejo',
  'uno',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
  'nueve',
  'diez',
  'yo',
  'tú',
  'tu',
  'él',
  'el',
  'ella',
  'nosotros',
  'ellos',
  'ser',
  'estar',
  'tener',
  'hacer',
  'ir',
  'venir',
  'ver',
  'dar',
  'decir',
  'querer',
  'poder',
  'saber',
  'comer',
  'beber',
  'dormir',
  'hablar',
  'leer',
  'agua',
  'pan',
  'leche',
  'café',
  'cafe',
  'manzana',
  'comida',
  'casa',
  'mesa',
  'silla',
  'puerta',
  'cama',
  'libro',
  'día',
  'dia',
  'noche',
  'hoy',
  'ayer',
  'mañana',
  'manana',
  'tiempo',
  'año',
  'ano',
  'hora',
  'persona',
  'hombre',
  'mujer',
  'niño',
  'nino',
  'familia',
  'madre',
  'padre',
  'hermano',
  'hermana',
  'amigo',
  'amiga',
  'perro',
  'gato',
  'pájaro',
  'pajaro',
  'serpiente',
  'sol',
  'luna',
  'cielo',
  'mar',
  'tierra',
  'árbol',
  'arbol',
  'flor',
  'calle',
  'ciudad',
  'país',
  'pais',
  'dinero',
  'trabajo',
  'escuela',
  'nombre',
  'cosa',
  'mano',
  'ojo',
  'cabeza',
  'corazón',
  'corazon',
  'rojo',
  'azul',
  'verde',
  'blanco',
  'negro',
  'amarillo',
  'aquí',
  'aqui',
  'allí',
  'alli',
  'ahora',
  'siempre',
  'nunca',
  'muy',
  'mucho',
  'poco',
  'más',
  'mas',
  'menos',
  'todo',
  'nada',
  'algo',
  'quién',
  'quien',
  'qué',
  'que',
  'dónde',
  'donde',
  'cuándo',
  'cuando',
  'cómo',
  'como',
  'por qué',
  'porque',
  'y',
  'o',
  'pero',
  'con',
  'sin',
  'para',
  'por',
  'en',
  'de',
  'a',
]);

const PREPOSITIONS = new Set([
  'a', 'ante', 'bajo', 'con', 'contra', 'de', 'desde', 'durante', 'en', 'entre',
  'hacia', 'hasta', 'mediante', 'para', 'por', 'según', 'segun', 'sin', 'sobre', 'tras',
]);

const CONJUNCTIONS = new Set([
  'y', 'e', 'o', 'u', 'pero', 'sino', 'aunque', 'porque', 'pues', 'mientras', 'cuando', 'si',
]);

const PRONOUNS = new Set([
  'yo', 'tú', 'usted', 'él', 'ella', 'nosotros', 'nosotras', 'vosotros', 'ustedes',
  'ellos', 'ellas', 'me', 'te', 'se', 'nos', 'os', 'algo', 'nada', 'alguien', 'nadie',
]);

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i + 1] === '"') {
      current += '"';
      i++;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function extractSpanishNounInfo(
  rawSpanish: string,
  pos: PartOfSpeech,
): {
  canonicalWord: string;
  article: 'el' | 'la' | null;
  gender: 'm' | 'f' | null;
} {
  const trimmed = rawSpanish.trim();
  if (pos !== 'noun') {
    return { canonicalWord: trimmed, article: null, gender: null };
  }

  const match = /^(el|la|los|las)\s+(.+)$/i.exec(trimmed);
  if (!match) {
    return { canonicalWord: trimmed, article: null, gender: null };
  }

  const rawArt = match[1].toLowerCase();
  const word = match[2].trim();
  const lowerWord = word.toLowerCase();

  if (rawArt === 'la' || rawArt === 'las') {
    return {
      canonicalWord: word,
      article: 'la',
      gender: 'f',
    };
  }

  // rawArt is 'el' or 'los'
  if (rawArt === 'el' && FEMININE_EL_NOUNS.has(lowerWord)) {
    return {
      canonicalWord: word,
      article: 'el',
      gender: 'f',
    };
  }

  return {
    canonicalWord: word,
    article: 'el',
    gender: 'm',
  };
}

export function mapSpanishCsvType(rawType: string, lowerWord: string): PartOfSpeech {
  const t = rawType.trim().toLowerCase();
  if (t === 'noun' || t === 'sustantivo') return 'noun';
  if (t === 'verb' || t === 'verbo') return 'verb';
  if (t === 'adjective' || t === 'adj' || t === 'adjetivo') return 'adjective';
  if (t === 'adverb' || t === 'adv' || t === 'adverbio') return 'adverb';
  if (t === 'pronoun') return 'pronoun';
  if (t === 'preposition') return 'preposition';
  if (t === 'conjunction') return 'conjunction';
  if (t === 'interjection') return 'interjection';
  if (t === 'determiner') return 'determiner';

  if (PREPOSITIONS.has(lowerWord)) return 'preposition';
  if (CONJUNCTIONS.has(lowerWord)) return 'conjunction';
  if (PRONOUNS.has(lowerWord)) return 'pronoun';
  return 'phrase';
}

export function isSpanishDeckCsvHeader(headers: string[]): boolean {
  const norm = headers.map((h) => h.trim().toLowerCase());
  return norm.includes('spanish') && norm.includes('english') && norm.includes('level');
}

export interface SpanishSplitResult {
  entries: RawVocabEntry[];
  byLevel: Record<CefrLevel, RawVocabEntry[]>;
  manifest: SpanishCorpusManifest;
  duplicatesSkipped: number;
  errors: string[];
}

export function splitSpanishCsvToA0C3(
  rawCsv: string,
  sourceName = 'Spanish 15k CEFR Corpus',
): SpanishSplitResult {
  const cleanCsv = rawCsv.replace(/^\uFEFF/, '');
  const lines = cleanCsv.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const emptyBuckets: Record<CefrLevel, RawVocabEntry[]> = {
    A0: [],
    A1: [],
    A2: [],
    B1: [],
    B2: [],
    C1: [],
    C2: [],
    C3: [],
  };

  if (lines.length < 2) {
    return {
      entries: [],
      byLevel: emptyBuckets,
      manifest: buildSpanishManifest([], sourceName),
      duplicatesSkipped: 0,
      errors: ['CSV must contain a header row and at least one vocabulary row.'],
    };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const colIndex = {
    level: headers.indexOf('level'),
    spanish: headers.indexOf('spanish'),
    english: headers.indexOf('english'),
    type: headers.indexOf('type'),
    rank: headers.indexOf('frequency rank'),
    source: headers.indexOf('source'),
  };

  if (colIndex.level === -1 || colIndex.spanish === -1 || colIndex.english === -1) {
    return {
      entries: [],
      byLevel: emptyBuckets,
      manifest: buildSpanishManifest([], sourceName),
      duplicatesSkipped: 0,
      errors: ['Expected CSV columns: Level,Spanish,English,Type,Frequency rank,Source'],
    };
  }

  interface ParsedCandidate {
    rawLevel: string;
    canonicalWord: string;
    english: string;
    pos: PartOfSpeech;
    article: 'el' | 'la' | null;
    gender: 'm' | 'f' | null;
    frequencyRank: number | null;
    corpusSource: string;
  }

  const seen = new Set<string>();
  const candidates: ParsedCandidate[] = [];
  const errors: string[] = [];
  let duplicatesSkipped = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const rawLevel = (cols[colIndex.level] ?? '').trim().toUpperCase();
    const rawSpanish = (cols[colIndex.spanish] ?? '').trim();
    const rawEnglish = (cols[colIndex.english] ?? '').trim();
    const rawType = colIndex.type >= 0 ? (cols[colIndex.type] ?? '') : 'expression / other';
    const rawRank = colIndex.rank >= 0 ? (cols[colIndex.rank] ?? '').trim() : '';
    const corpusSource =
      colIndex.source >= 0 && (cols[colIndex.source] ?? '').trim()
        ? (cols[colIndex.source] ?? '').trim()
        : 'curated';

    if (!rawSpanish || !rawEnglish) continue;
    if (!['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'C3'].includes(rawLevel)) {
      if (errors.length < 15) {
        errors.push(`Row ${i + 1}: unsupported level "${rawLevel}"`);
      }
      continue;
    }

    const pos = mapSpanishCsvType(rawType, rawSpanish.toLowerCase());
    const { canonicalWord, article, gender } = extractSpanishNounInfo(rawSpanish, pos);
    const key = `${canonicalWord.toLowerCase()}:${pos}`;
    if (seen.has(key)) {
      duplicatesSkipped++;
      continue;
    }
    seen.add(key);

    const parsedRank = rawRank && !Number.isNaN(Number(rawRank)) ? Number(rawRank) : null;

    candidates.push({
      rawLevel,
      canonicalWord,
      english: rawEnglish,
      pos,
      article,
      gender,
      frequencyRank: parsedRank,
      corpusSource,
    });
  }

  // Partition A1 -> A0 + A1, and C2 -> C2 + C3 when raw CSV uses A1..C2
  const hasExplicitA0 = candidates.some((c) => c.rawLevel === 'A0');
  const hasExplicitC3 = candidates.some((c) => c.rawLevel === 'C3');

  const c2Ranked = candidates
    .filter((c) => c.rawLevel === 'C2' && c.frequencyRank !== null)
    .sort((a, b) => (a.frequencyRank ?? 0) - (b.frequencyRank ?? 0));

  let c3RankCutoff = 10500;
  if (c2Ranked.length >= 10) {
    // Top ~25% rarest frequency items in C2 become scholarly C3
    const idx = Math.floor(c2Ranked.length * 0.75);
    c3RankCutoff = Math.max(8500, c2Ranked[idx]?.frequencyRank ?? 10500);
  }

  const a1Count = candidates.filter((c) => c.rawLevel === 'A1').length;
  const a0Budget =
    a1Count > 40
      ? Math.min(180, Math.round(a1Count * 0.12))
      : Math.floor(a1Count * 0.67);
  let a0Assigned = 0;

  const entries: RawVocabEntry[] = [];
  const byLevel: Record<CefrLevel, RawVocabEntry[]> = {
    A0: [],
    A1: [],
    A2: [],
    B1: [],
    B2: [],
    C1: [],
    C2: [],
    C3: [],
  };

  candidates.forEach((c, idx) => {
    let targetLevel = c.rawLevel as CefrLevel;

    if (!hasExplicitA0 && targetLevel === 'A1' && a0Assigned < a0Budget) {
      const lower = c.canonicalWord.toLowerCase();
      const isCoreAnchor = A0_CORE_WORDS.has(lower);
      const isUltraFrequent = c.frequencyRank !== null && c.frequencyRank <= 160;
      if (isCoreAnchor || isUltraFrequent) {
        targetLevel = 'A0';
        a0Assigned++;
      }
    }

    if (!hasExplicitC3 && targetLevel === 'C2') {
      const isRareRank = c.frequencyRank !== null && c.frequencyRank >= c3RankCutoff;
      const isRareCurated =
        c2Ranked.length < 10 &&
        c.frequencyRank === null &&
        candidates.filter((x) => x.rawLevel === 'C2').indexOf(c) >=
          Math.floor(candidates.filter((x) => x.rawLevel === 'C2').length * 0.78);
      if (isRareRank || isRareCurated) {
        targetLevel = 'C3';
      }
    }

    const slug = c.canonicalWord
      .toLowerCase()
      .replace(/[^a-z0-9áéíóúñü]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 28);

    const entry: RawVocabEntry = {
      id: `es15k-${targetLevel.toLowerCase()}-${idx + 1}-${slug}`,
      source_id: 'spanish-a0-c3-corpus',
      language: 'es',
      canonical_word: c.canonicalWord,
      part_of_speech: c.pos,
      gender: c.gender,
      article: c.article,
      cefr_level: targetLevel,
      semantic_domain: c.pos === 'noun' ? 'lexicon' : c.pos,
      sense_index: 1,
      definition_note:
        c.frequencyRank !== null
          ? `${c.corpusSource} · #${c.frequencyRank}`
          : c.corpusSource,
      example_sentence: '',
      target_language: 'en',
      translation_text: c.english,
      example_translation: '',
      frequency_rank: c.frequencyRank,
      corpus_source: c.corpusSource,
    };

    entries.push(entry);
    byLevel[targetLevel].push(entry);
  });

  // Sort each level cleanly: curated first, then ascending frequency rank
  for (const lvl of LEVELS) {
    byLevel[lvl].sort((a, b) => {
      const ra = a.frequency_rank ?? Number.MAX_SAFE_INTEGER;
      const rb = b.frequency_rank ?? Number.MAX_SAFE_INTEGER;
      if (ra !== rb) return ra - rb;
      return a.canonical_word.localeCompare(b.canonical_word, 'es');
    });
  }

  return {
    entries,
    byLevel,
    manifest: buildSpanishManifest(entries, sourceName),
    duplicatesSkipped,
    errors,
  };
}

export function buildSpanishManifest(
  entries: RawVocabEntry[],
  sourceName = 'VocabArena Spanish A0–C3 Corpus',
): SpanishCorpusManifest {
  const levels = {} as Record<CefrLevel, SpanishLevelSummary>;

  for (const lvl of LEVELS) {
    const list = entries.filter((e) => e.cefr_level === lvl);
    let minRank: number | null = null;
    let maxRank: number | null = null;
    let curatedCount = 0;
    let frequencyCount = 0;

    for (const e of list) {
      if (e.frequency_rank !== null && e.frequency_rank !== undefined) {
        frequencyCount++;
        minRank = minRank === null ? e.frequency_rank : Math.min(minRank, e.frequency_rank);
        maxRank = maxRank === null ? e.frequency_rank : Math.max(maxRank, e.frequency_rank);
      } else {
        curatedCount++;
      }
    }

    levels[lvl] = {
      level: lvl,
      count: list.length,
      nounCount: list.filter((e) => e.part_of_speech === 'noun').length,
      verbCount: list.filter((e) => e.part_of_speech === 'verb').length,
      adjectiveCount: list.filter((e) => e.part_of_speech === 'adjective').length,
      curatedCount,
      frequencyCount,
      minRank,
      maxRank,
    };
  }

  return {
    version: 1,
    createdAt: new Date().toISOString(),
    sourceName,
    totalEntries: entries.length,
    levels,
  };
}

export function buildSpanishLevelDecks(
  entries: RawVocabEntry[],
  ownerId: string | null = 'local-owner',
): VocabularyDeck[] {
  const spanishOnly = entries.filter((e) => e.language === 'es' && e.target_language === 'en');
  const levelTitles: Record<CefrLevel, string> = {
    A0: 'Spanish A0 · Starter Essentials',
    A1: 'Spanish A1 · Breakthrough Core',
    A2: 'Spanish A2 · Elementary Builder',
    B1: 'Spanish B1 · Intermediate Fluency',
    B2: 'Spanish B2 · Upper Intermediate',
    C1: 'Spanish C1 · Advanced Nuance',
    C2: 'Spanish C2 · Mastery Lexicon',
    C3: 'Spanish C3 · Scholarly & Rare',
  };

  return LEVELS.map((lvl) => {
    const lvlEntries = spanishOnly.filter((e) => e.cefr_level === lvl && e.id);
    return {
      id: `deck-official-es-${lvl.toLowerCase()}`,
      owner_id: ownerId,
      owner_username: 'owner',
      title: levelTitles[lvl],
      description: `Canonical Spanish ${lvl} vocabulary deck (${lvlEntries.length} lemmas).`,
      direction: 'es-en' as const,
      cefr_level: lvl,
      is_public: true,
      is_official: true,
      share_code: `es${lvl.toLowerCase()}hub`,
      sense_ids: lvlEntries.map((e) => e.id!),
      created_at: '2026-12-01T00:00:00Z',
    };
  }).filter((d) => d.sense_ids.length > 0);
}

// IndexedDB Persistence for large (up to 15k+) client-side Spanish corpora
const IDB_NAME = 'vocabarena_spanish_corpus_db';
const IDB_STORE = 'corpus_store';
const IDB_KEY = 'active_spanish_corpus_v1';

interface StoredSpanishCorpus {
  manifest: SpanishCorpusManifest;
  entries: RawVocabEntry[];
}

function openCorpusDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not available'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveSpanishCorpusToIdb(
  entries: RawVocabEntry[],
  manifest: SpanishCorpusManifest,
): Promise<void> {
  try {
    const db = await openCorpusDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put({ entries, manifest } satisfies StoredSpanishCorpus, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
    });
    db.close();
  } catch {
    // Graceful no-op in non-browser/SSR environments
  }
}

export async function loadSpanishCorpusFromIdb(): Promise<StoredSpanishCorpus | null> {
  try {
    const db = await openCorpusDb();
    const res = await new Promise<StoredSpanishCorpus | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve((req.result as StoredSpanishCorpus | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
    });
    db.close();
    return res;
  } catch {
    return null;
  }
}

export async function clearSpanishCorpusFromIdb(): Promise<void> {
  try {
    const db = await openCorpusDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB delete failed'));
    });
    db.close();
  } catch {
    // No-op
  }
}

/**
 * Attempts to fetch pre-split static JSON shards from /data/spanish/manifest.json
 * when deployed on Cloudflare Pages with static assets generated by scripts/split_spanish_corpus.ts.
 */
export async function fetchStaticSpanishManifest(): Promise<SpanishCorpusManifest | null> {
  try {
    const res = await fetch('/data/spanish/manifest.json');
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('json')) return null;
    return (await res.json()) as SpanishCorpusManifest;
  } catch {
    return null;
  }
}

export async function fetchStaticSpanishLevel(level: CefrLevel): Promise<RawVocabEntry[]> {
  try {
    const res = await fetch(`/data/spanish/${level.toLowerCase()}.json`);
    if (!res.ok) return [];
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('json')) return [];
    const data = (await res.json()) as { entries?: RawVocabEntry[] } | RawVocabEntry[];
    return Array.isArray(data) ? data : data.entries ?? [];
  } catch {
    return [];
  }
}
