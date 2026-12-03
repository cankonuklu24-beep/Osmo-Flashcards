import type {
  FrenchLevel,
  JapaneseEntryKind,
  JapaneseLevel,
  PartOfSpeech,
  RawVocabEntry,
  VocabLevel,
  VocabularyDeck,
} from '../types/vocab';
import { normalizeCefrLevel, normalizeEntryLevels } from './levels';

export type CsvDelimiter = ',' | ';' | '\t';

export const FRENCH_LEVELS: FrenchLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const JAPANESE_LEVELS: JapaneseLevel[] = [
  'JLPT N5',
  'JLPT N4',
  'JLPT N3',
  'JLPT N2',
  'JLPT N1',
];

export interface CsvInvalidRow {
  rowNumber: number; // 1-based line number in the uploaded CSV
  reason: string;
  rawPreview: string;
}

export interface CsvDuplicateRow {
  rowNumber: number;
  term: string;
  reason: 'within-file' | 'already-imported';
}

export interface LanguageCsvParseResult {
  language: 'fr' | 'ja';
  fileName: string;
  byteSize: number;
  detectedDelimiter: CsvDelimiter;
  headers: string[];
  totalDataRows: number;
  entries: RawVocabEntry[];
  previewRows: RawVocabEntry[];
  invalidRows: CsvInvalidRow[];
  duplicateRows: CsvDuplicateRow[];
  structuralErrors: string[];
  levelCounts: Record<string, number>;
  vocabCount: number;
  kanjiCount: number;
  hasTurkishTranslations: boolean;
  hasEnglishTranslations: boolean;
  originalCsv: string;
}

export interface StoredLanguageDataset {
  language: 'fr' | 'ja';
  fileName: string;
  uploadedAt: string;
  byteSize: number;
  detectedDelimiter: CsvDelimiter;
  originalCsv: string;
  entries: RawVocabEntry[];
}

export function stripUtf8Bom(raw: string): string {
  return raw.replace(/^\uFEFF/, '');
}

/**
 * Auto-detects comma (`,`), semicolon (`;`), or tab (`\t`) delimiter by counting
 * unquoted separator occurrences across the header and first several data lines.
 */
export function detectCsvDelimiter(rawCsv: string): CsvDelimiter {
  const clean = stripUtf8Bom(rawCsv);
  const sampleLines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 12);

  if (sampleLines.length === 0) return ',';

  const candidates: CsvDelimiter[] = [',', ';', '\t'];
  const headerLine = sampleLines[0];

  const countOutsideQuotes = (line: string, delim: CsvDelimiter): number => {
    let inQuotes = false;
    let count = 0;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delim && !inQuotes) {
        count++;
      }
    }
    return count;
  };

  let bestDelim: CsvDelimiter = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    const headerCount = countOutsideQuotes(headerLine, delim);
    if (headerCount === 0) continue;

    let consistentLines = 0;
    for (let i = 1; i < sampleLines.length; i++) {
      const c = countOutsideQuotes(sampleLines[i], delim);
      if (c === headerCount) consistentLines++;
    }
    const score = headerCount * 10 + consistentLines * 25;
    if (score > bestScore) {
      bestScore = score;
      bestDelim = delim;
    }
  }

  return bestDelim;
}

export interface ParsedCsvRow {
  rowNumber: number;
  fields: string[];
  rawPreview: string;
}

/**
 * RFC-4180 compliant CSV parser supporting UTF-8, quoted fields, escaped quotes (""),
 * embedded newlines inside quotes, and custom delimiters (`,`, `;`, `\t`), while
 * tracking exact 1-based source line numbers for transparent error reporting.
 */
export function parseCsvRows(rawCsv: string, delimiter: CsvDelimiter): ParsedCsvRow[] {
  const text = stripUtf8Bom(rawCsv);
  const rows: ParsedCsvRow[] = [];

  let fields: string[] = [];
  let current = '';
  let inQuotes = false;
  let lineNumber = 1;
  let rowStartLine = 1;
  let rowRawStart = 0;

  const flushRow = (endIdx: number) => {
    fields.push(current.trim());
    const hasContent = fields.some((f) => f.length > 0);
    if (hasContent) {
      const snippet = text
        .slice(rowRawStart, endIdx)
        .replace(/\r?\n/g, ' ↵ ')
        .trim()
        .slice(0, 140);
      rows.push({
        rowNumber: rowStartLine,
        fields,
        rawPreview: snippet,
      });
    }
    fields = [];
    current = '';
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === '\n') lineNumber++;
        current += ch;
      }
      continue;
    }

    if (ch === '"' && current.length === 0) {
      inQuotes = true;
    } else if (ch === delimiter) {
      fields.push(current.trim());
      current = '';
    } else if (ch === '\r' && text[i + 1] === '\n') {
      flushRow(i);
      i++;
      lineNumber++;
      rowStartLine = lineNumber;
      rowRawStart = i + 1;
    } else if (ch === '\n' || ch === '\r') {
      flushRow(i);
      lineNumber++;
      rowStartLine = lineNumber;
      rowRawStart = i + 1;
    } else {
      current += ch;
    }
  }

  if (current.length > 0 || fields.length > 0) {
    flushRow(text.length);
  }

  return rows;
}

function normalizeHeaderKey(header: string): string {
  return header
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[()]/g, ' ')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function mapPartOfSpeech(raw: string): PartOfSpeech {
  const s = raw.trim().toLowerCase();
  if (!s) return 'phrase';
  if (s === 'n' || s === 'noun' || s === 'nom' || s === 'substantive' || s.startsWith('noun')) {
    return 'noun';
  }
  if (s === 'v' || s === 'verb' || s === 'verbe' || s.startsWith('verb')) {
    return 'verb';
  }
  if (s === 'adj' || s === 'adjective' || s === 'adjectif' || s.includes('adjective')) {
    return 'adjective';
  }
  if (s === 'adv' || s === 'adverb' || s === 'adverbe' || s.includes('adverb')) {
    return 'adverb';
  }
  if (s === 'pron' || s === 'pronoun' || s === 'pronom') return 'pronoun';
  if (s === 'prep' || s === 'preposition' || s === 'préposition') return 'preposition';
  if (s === 'conj' || s === 'conjunction' || s === 'conjonction') return 'conjunction';
  if (s === 'interj' || s === 'interjection') return 'interjection';
  if (s === 'det' || s === 'determiner' || s === 'article') return 'determiner';
  return 'phrase';
}

function parseOptionalPositiveInt(
  raw: string,
): { ok: true; value: number | null } | { ok: false } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (!/^\d+$/.test(trimmed)) return { ok: false };
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return { ok: false };
  return { ok: true, value: parsed };
}

function normalizeFrenchLevel(
  raw: string,
): { ok: true; level: FrenchLevel | null } | { ok: false } {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) return { ok: true, level: null };
  // Legacy A0 / pre-A1 / C3 labels fold into A1 / C2
  const folded = normalizeCefrLevel(trimmed);
  if (folded) return { ok: true, level: folded };
  return { ok: false };
}

function normalizeFrenchGender(raw: string): 'm' | 'f' | 'm/f' | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  if (s === 'm/f' || s === 'f/m' || s === 'mf' || s === 'both' || s === 'masculine/feminine') {
    return 'm/f';
  }
  if (s === 'm' || s === 'masc' || s === 'masculine' || s === 'masculin' || s === 'm pl') {
    return 'm';
  }
  if (s === 'f' || s === 'fem' || s === 'feminine' || s === 'féminin' || s === 'feminin' || s === 'f pl') {
    return 'f';
  }
  return null;
}

function inferFrenchGenderFromHeadword(word: string): 'm' | 'f' | 'm/f' | null {
  const w = word.trim();
  const parenMatch = w.match(/\((m\/f|f\/m|m\s+pl|f\s+pl|m|f)\)\s*$/i);
  if (parenMatch) {
    return normalizeFrenchGender(parenMatch[1]);
  }
  const lower = w.toLowerCase();
  if (/^le\/la\s+|^un\/une\s+/.test(lower)) return 'm/f';
  if (/\s+\/\s+la\s+/.test(lower) || /\s+\/\s+le\s+/.test(lower)) return 'm/f';
  if (/^le\s+|^un\s+/.test(lower)) return 'm';
  if (/^la\s+|^une\s+/.test(lower)) return 'f';
  return null;
}

function normalizeJapaneseLevel(
  raw: string,
): { ok: true; level: JapaneseLevel | null; rawTag?: string } | { ok: false } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, level: null };

  const upper = trimmed.toUpperCase().replace(/\s+/g, ' ');
  if (upper === 'BEGINNER' || upper === 'PRE-N5' || upper === 'PRE N5' || upper === 'STARTER') {
    return { ok: true, level: 'JLPT N5' };
  }
  if (upper === 'N5' || upper === 'JLPT N5' || upper === 'JLPT-N5' || upper === 'JLPT5') {
    return { ok: true, level: 'JLPT N5' };
  }
  if (upper === 'N4' || upper === 'JLPT N4' || upper === 'JLPT-N4' || upper === 'JLPT4') {
    return { ok: true, level: 'JLPT N4' };
  }
  if (upper === 'N3' || upper === 'JLPT N3' || upper === 'JLPT-N3' || upper === 'JLPT3') {
    return { ok: true, level: 'JLPT N3' };
  }
  if (upper === 'N2' || upper === 'JLPT N2' || upper === 'JLPT-N2' || upper === 'JLPT2') {
    return { ok: true, level: 'JLPT N2' };
  }
  if (upper === 'N1' || upper === 'JLPT N1' || upper === 'JLPT-N1' || upper === 'JLPT1') {
    return { ok: true, level: 'JLPT N1' };
  }
  if (upper === 'N1+' || upper === 'JLPT N1+' || upper === 'JLPT-N1+') {
    return { ok: true, level: 'JLPT N1', rawTag: 'N1+' };
  }

  return { ok: false };
}

function isSingleKanjiChar(text: string): boolean {
  const chars = Array.from(text.trim());
  if (chars.length !== 1) return false;
  return /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF]/.test(chars[0]);
}

function findColumnIndex(normalizedHeaders: string[], aliases: string[]): number {
  for (const alias of aliases) {
    const idx = normalizedHeaders.indexOf(alias);
    if (idx !== -1) return idx;
  }
  return -1;
}

function getCell(fields: string[], idx: number): string {
  if (idx < 0 || idx >= fields.length) return '';
  return fields[idx]?.trim() ?? '';
}

/**
 * Parses and validates a French vocabulary CSV (UTF-8 / UTF-8 BOM, `,` / `;` / `\t`).
 * Preserves French accents/ligatures, supports A1–C2, detects duplicates,
 * reports every invalid row transparently, and preserves the exact original CSV text.
 */
export function parseFrenchCsv(
  rawCsv: string,
  fileName: string,
  existingEntries: RawVocabEntry[] = [],
): LanguageCsvParseResult {
  const detectedDelimiter = detectCsvDelimiter(rawCsv);
  const rows = parseCsvRows(rawCsv, detectedDelimiter);
  const byteSize = new TextEncoder().encode(rawCsv).length;

  const baseResult: LanguageCsvParseResult = {
    language: 'fr',
    fileName,
    byteSize,
    detectedDelimiter,
    headers: [],
    totalDataRows: 0,
    entries: [],
    previewRows: [],
    invalidRows: [],
    duplicateRows: [],
    structuralErrors: [],
    levelCounts: {},
    vocabCount: 0,
    kanjiCount: 0,
    hasTurkishTranslations: false,
    hasEnglishTranslations: false,
    originalCsv: rawCsv,
  };

  if (rows.length < 2) {
    baseResult.structuralErrors.push(
      'CSV must contain a header row and at least one vocabulary record.',
    );
    return baseResult;
  }

  const rawHeaders = rows[0].fields;
  const normHeaders = rawHeaders.map(normalizeHeaderKey);
  baseResult.headers = rawHeaders;
  baseResult.totalDataRows = rows.length - 1;

  const colFrench = findColumnIndex(normHeaders, [
    'french',
    'fr',
    'word',
    'lemma',
    'canonical_word',
    'expression',
    'term',
  ]);
  const colEnglish = findColumnIndex(normHeaders, [
    'english',
    'en',
    'translation',
    'translation_text',
    'meaning',
    'meanings',
  ]);
  const colTurkish = findColumnIndex(normHeaders, ['turkish', 'tr', 'turkish_translation']);
  const colLevel = findColumnIndex(normHeaders, ['level', 'cefr_level', 'cefr']);
  const colPos = findColumnIndex(normHeaders, ['part_of_speech', 'pos', 'type']);
  const colGender = findColumnIndex(normHeaders, ['gender', 'genre']);
  const colPlural = findColumnIndex(normHeaders, ['plural', 'pluriel']);
  const colPron = findColumnIndex(normHeaders, ['pronunciation', 'ipa', 'phonetic']);
  const colExFr = findColumnIndex(normHeaders, [
    'example_french',
    'example',
    'example_sentence',
    'fr_example',
  ]);
  const colExEn = findColumnIndex(normHeaders, [
    'example_english',
    'example_translation',
    'en_example',
  ]);
  const colFreq = findColumnIndex(normHeaders, ['frequency_rank', 'frequency', 'rank']);
  const colSource = findColumnIndex(normHeaders, ['source', 'corpus_source']);

  if (colFrench === -1) {
    baseResult.structuralErrors.push(
      'Missing required French column (expected header: french, word, or canonical_word).',
    );
  }
  if (colEnglish === -1 && colTurkish === -1) {
    baseResult.structuralErrors.push(
      'Missing translation column (expected header: english and/or turkish).',
    );
  }
  if (baseResult.structuralErrors.length > 0) {
    return baseResult;
  }

  const existingKeys = new Set(
    existingEntries
      .filter((e) => e.language === 'fr')
      .map(
        (e) =>
          `${e.canonical_word.trim().toLowerCase()}|${e.part_of_speech}|${e.translation_text.trim().toLowerCase()}`,
      ),
  );
  const seenInFile = new Set<string>();

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const french = getCell(row.fields, colFrench);
    const english = getCell(row.fields, colEnglish);
    const turkish = getCell(row.fields, colTurkish);
    const levelRaw = getCell(row.fields, colLevel);
    const posRaw = getCell(row.fields, colPos);
    const genderRaw = getCell(row.fields, colGender);
    const plural = getCell(row.fields, colPlural);
    const pronunciation = getCell(row.fields, colPron);
    const exFr = getCell(row.fields, colExFr);
    const exEn = getCell(row.fields, colExEn);
    const freqRaw = getCell(row.fields, colFreq);
    const sourceRaw = getCell(row.fields, colSource);

    if (!french) {
      baseResult.invalidRows.push({
        rowNumber: row.rowNumber,
        reason: 'Missing French headword.',
        rawPreview: row.rawPreview,
      });
      continue;
    }

    if (!english && !turkish) {
      baseResult.invalidRows.push({
        rowNumber: row.rowNumber,
        reason: `Missing English or Turkish translation for "${french}".`,
        rawPreview: row.rawPreview,
      });
      continue;
    }

    const levelParsed = normalizeFrenchLevel(levelRaw);
    if (!levelParsed.ok) {
      baseResult.invalidRows.push({
        rowNumber: row.rowNumber,
        reason: `Invalid French level "${levelRaw}" (expected A1–C2 or blank).`,
        rawPreview: row.rawPreview,
      });
      continue;
    }

    const freqParsed = parseOptionalPositiveInt(freqRaw);
    if (!freqParsed.ok) {
      baseResult.invalidRows.push({
        rowNumber: row.rowNumber,
        reason: `Invalid frequency_rank "${freqRaw}" (expected positive integer).`,
        rawPreview: row.rawPreview,
      });
      continue;
    }

    const pos = mapPartOfSpeech(posRaw);
    const primaryTargetLang = english ? 'en' : 'tr';
    const primaryTranslation = english || turkish;

    const dedupeKey = `${french.toLowerCase()}|${pos}|${primaryTranslation.toLowerCase()}`;
    if (seenInFile.has(dedupeKey)) {
      baseResult.duplicateRows.push({
        rowNumber: row.rowNumber,
        term: french,
        reason: 'within-file',
      });
      continue;
    }
    if (existingKeys.has(dedupeKey)) {
      baseResult.duplicateRows.push({
        rowNumber: row.rowNumber,
        term: french,
        reason: 'already-imported',
      });
      continue;
    }
    seenInFile.add(dedupeKey);

    const frenchGender =
      normalizeFrenchGender(genderRaw) ??
      (pos === 'noun' ? inferFrenchGenderFromHeadword(french) : null);

    const levelLabel = levelParsed.level ?? 'Unassigned';
    baseResult.levelCounts[levelLabel] = (baseResult.levelCounts[levelLabel] ?? 0) + 1;
    if (english) baseResult.hasEnglishTranslations = true;
    if (turkish) baseResult.hasTurkishTranslations = true;

    const entry: RawVocabEntry = {
      id: `fr-csv-${levelLabel.toLowerCase()}-${baseResult.entries.length + 1}`,
      source_id: `fr-csv-${fileName}`,
      language: 'fr',
      canonical_word: french,
      part_of_speech: pos,
      gender: frenchGender === 'm' || frenchGender === 'f' ? frenchGender : null,
      article: null,
      cefr_level: levelParsed.level,
      level_label: levelLabel,
      semantic_domain: pos === 'noun' ? 'french_nouns' : pos === 'verb' ? 'french_verbs' : 'french_lexicon',
      sense_index: 1,
      example_sentence: exFr,
      target_language: primaryTargetLang,
      translation_text: primaryTranslation,
      turkish_translation: turkish || undefined,
      example_translation: exEn,
      frequency_rank: freqParsed.value,
      corpus_source: sourceRaw || fileName,
      french_gender: frenchGender,
      plural: plural || undefined,
      pronunciation: pronunciation || undefined,
    };

    baseResult.entries.push(entry);
  }

  baseResult.vocabCount = baseResult.entries.length;
  baseResult.previewRows = baseResult.entries.slice(0, 25);
  return baseResult;
}

/**
 * Parses and validates a Japanese / Kanji vocabulary CSV (UTF-8 / UTF-8 BOM, `,` / `;` / `\t`).
 * - Preserves multi-kanji vocabulary words intact (never splits them into individual kanji).
 * - Distinguishes vocabulary words (`vocab`) vs individual Kanji entries (`kanji`).
 * - Preserves Hiragana, Katakana, Onyomi, Kunyomi verbatim; never invents missing readings/translations.
 * - Never auto-assigns JLPT levels when omitted (`jlpt_level: null`, `level_label: 'Unassigned'`).
 * - Never forces CEFR levels onto Japanese entries (`cefr_level: undefined`).
 * - Reports every invalid row transparently and preserves the exact original CSV text.
 */
export function parseJapaneseCsv(
  rawCsv: string,
  fileName: string,
  existingEntries: RawVocabEntry[] = [],
): LanguageCsvParseResult {
  const detectedDelimiter = detectCsvDelimiter(rawCsv);
  const rows = parseCsvRows(rawCsv, detectedDelimiter);
  const byteSize = new TextEncoder().encode(rawCsv).length;

  const baseResult: LanguageCsvParseResult = {
    language: 'ja',
    fileName,
    byteSize,
    detectedDelimiter,
    headers: [],
    totalDataRows: 0,
    entries: [],
    previewRows: [],
    invalidRows: [],
    duplicateRows: [],
    structuralErrors: [],
    levelCounts: {},
    vocabCount: 0,
    kanjiCount: 0,
    hasTurkishTranslations: false,
    hasEnglishTranslations: false,
    originalCsv: rawCsv,
  };

  if (rows.length < 2) {
    baseResult.structuralErrors.push(
      'CSV must contain a header row and at least one Japanese or Kanji record.',
    );
    return baseResult;
  }

  const rawHeaders = rows[0].fields;
  const normHeaders = rawHeaders.map(normalizeHeaderKey);
  baseResult.headers = rawHeaders;
  baseResult.totalDataRows = rows.length - 1;

  const colKanji = findColumnIndex(normHeaders, [
    'kanji',
    'word',
    'japanese',
    'expression',
    'canonical_word',
    'term',
  ]);
  const colHiragana = findColumnIndex(normHeaders, ['hiragana', 'kana', 'reading']);
  const colKatakana = findColumnIndex(normHeaders, ['katakana']);
  const colRomaji = findColumnIndex(normHeaders, ['romaji', 'romanization']);
  const colEnglish = findColumnIndex(normHeaders, [
    'english',
    'meanings',
    'meaning',
    'translation',
    'translation_text',
    'en',
  ]);
  const colTurkish = findColumnIndex(normHeaders, ['turkish', 'tr', 'turkish_translation']);
  const colJlpt = findColumnIndex(normHeaders, ['jlpt_level', 'jlpt', 'level']);
  const colPos = findColumnIndex(normHeaders, ['part_of_speech', 'pos', 'type']);
  const colPron = findColumnIndex(normHeaders, ['pronunciation', 'pitch', 'phonetic']);
  const colExJa = findColumnIndex(normHeaders, [
    'example_japanese',
    'example_words',
    'example',
    'example_sentence',
  ]);
  const colExEn = findColumnIndex(normHeaders, [
    'example_english',
    'example_translation',
  ]);
  const colOnyomi = findColumnIndex(normHeaders, [
    'onyomi',
    'on_readings_kana',
    'on_readings',
    'on_reading',
    'on',
  ]);
  const colKunyomi = findColumnIndex(normHeaders, [
    'kunyomi',
    'kun_readings_kana',
    'kun_readings',
    'kun_reading',
    'kun',
  ]);
  const colOnNote = findColumnIndex(normHeaders, [
    'on_turkish_spelling',
    'onyomi_note',
    'on_romaji',
  ]);
  const colKunNote = findColumnIndex(normHeaders, [
    'kun_turkish_spelling',
    'kunyomi_note',
    'kun_romaji',
  ]);
  const colStrokes = findColumnIndex(normHeaders, ['stroke_count', 'strokes']);
  const colGrade = findColumnIndex(normHeaders, ['school_grade', 'grade']);
  const colFreq = findColumnIndex(normHeaders, ['frequency_rank', 'frequency', 'rank']);
  const colKind = findColumnIndex(normHeaders, ['entry_kind', 'entry_type', 'kind']);

  if (colKanji === -1 && colHiragana === -1 && colKatakana === -1 && colRomaji === -1) {
    baseResult.structuralErrors.push(
      'Missing Japanese text column (expected at least one of: kanji, hiragana, katakana, romaji, or word).',
    );
  }
  if (colEnglish === -1 && colTurkish === -1) {
    baseResult.structuralErrors.push(
      'Missing translation column (expected header: english, meanings, and/or turkish).',
    );
  }
  if (baseResult.structuralErrors.length > 0) {
    return baseResult;
  }

  const hasKanjiTableMetadata = colOnyomi !== -1 || colKunyomi !== -1 || colStrokes !== -1;

  const existingKeys = new Set(
    existingEntries
      .filter((e) => e.language === 'ja')
      .map(
        (e) =>
          `${e.entry_kind ?? 'vocab'}|${e.canonical_word.trim()}|${e.hiragana ?? ''}|${e.katakana ?? ''}`,
      ),
  );
  const seenInFile = new Set<string>();

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const kanji = getCell(row.fields, colKanji);
    const hiragana = getCell(row.fields, colHiragana);
    const katakana = getCell(row.fields, colKatakana);
    const romaji = getCell(row.fields, colRomaji);
    const english = getCell(row.fields, colEnglish);
    const turkish = getCell(row.fields, colTurkish);
    const jlptRaw = getCell(row.fields, colJlpt);
    const posRaw = getCell(row.fields, colPos);
    const pronunciation = getCell(row.fields, colPron);
    const exJa = getCell(row.fields, colExJa);
    const exEn = getCell(row.fields, colExEn);
    const onyomi = getCell(row.fields, colOnyomi);
    const kunyomi = getCell(row.fields, colKunyomi);
    const onNote = getCell(row.fields, colOnNote);
    const kunNote = getCell(row.fields, colKunNote);
    const strokesRaw = getCell(row.fields, colStrokes);
    const schoolGrade = getCell(row.fields, colGrade);
    const freqRaw = getCell(row.fields, colFreq);
    const kindRaw = getCell(row.fields, colKind).toLowerCase();

    // Keep full Japanese vocabulary expressions intact — NEVER split multi-kanji words
    const primaryWord = kanji || hiragana || katakana || romaji;
    if (!primaryWord) {
      baseResult.invalidRows.push({
        rowNumber: row.rowNumber,
        reason: 'Missing Japanese text (kanji, hiragana, katakana, or romaji).',
        rawPreview: row.rawPreview,
      });
      continue;
    }

    if (!english && !turkish) {
      baseResult.invalidRows.push({
        rowNumber: row.rowNumber,
        reason: `Missing English or Turkish translation for "${primaryWord}".`,
        rawPreview: row.rawPreview,
      });
      continue;
    }

    const jlptParsed = normalizeJapaneseLevel(jlptRaw);
    if (!jlptParsed.ok) {
      baseResult.invalidRows.push({
        rowNumber: row.rowNumber,
        reason: `Invalid JLPT level "${jlptRaw}" (expected JLPT N5–N1, N5–N1, N1+, or blank; CEFR is not used for Japanese).`,
        rawPreview: row.rawPreview,
      });
      continue;
    }

    const strokesParsed = parseOptionalPositiveInt(strokesRaw);
    if (!strokesParsed.ok) {
      baseResult.invalidRows.push({
        rowNumber: row.rowNumber,
        reason: `Invalid stroke_count "${strokesRaw}" (expected positive integer).`,
        rawPreview: row.rawPreview,
      });
      continue;
    }

    const freqParsed = parseOptionalPositiveInt(freqRaw);
    if (!freqParsed.ok) {
      baseResult.invalidRows.push({
        rowNumber: row.rowNumber,
        reason: `Invalid frequency_rank "${freqRaw}" (expected positive integer).`,
        rawPreview: row.rawPreview,
      });
      continue;
    }

    // Distinguish individual Kanji entries vs vocabulary words clearly
    let entryKind: JapaneseEntryKind;
    if (kindRaw === 'kanji') {
      entryKind = 'kanji';
    } else if (kindRaw === 'radical') {
      entryKind = 'radical';
    } else if (kindRaw === 'vocab' || kindRaw === 'vocabulary' || kindRaw === 'word') {
      entryKind = 'vocab';
    } else if (
      kanji &&
      isSingleKanjiChar(kanji) &&
      (hasKanjiTableMetadata || Boolean(onyomi) || Boolean(kunyomi) || strokesParsed.value !== null)
    ) {
      entryKind = 'kanji';
    } else {
      entryKind = 'vocab';
    }

    const dedupeKey = `${entryKind}|${primaryWord}|${hiragana}|${katakana}`;
    if (seenInFile.has(dedupeKey)) {
      baseResult.duplicateRows.push({
        rowNumber: row.rowNumber,
        term: primaryWord,
        reason: 'within-file',
      });
      continue;
    }
    if (existingKeys.has(dedupeKey)) {
      baseResult.duplicateRows.push({
        rowNumber: row.rowNumber,
        term: primaryWord,
        reason: 'already-imported',
      });
      continue;
    }
    seenInFile.add(dedupeKey);

    const pos = posRaw ? mapPartOfSpeech(posRaw) : entryKind === 'kanji' ? 'noun' : 'phrase';
    const primaryTargetLang = english ? 'en' : 'tr';
    const primaryTranslation = english || turkish;
    const levelLabel = jlptParsed.level ?? 'Unassigned';

    baseResult.levelCounts[levelLabel] = (baseResult.levelCounts[levelLabel] ?? 0) + 1;
    if (entryKind === 'kanji' || entryKind === 'radical') {
      baseResult.kanjiCount++;
    } else {
      baseResult.vocabCount++;
    }
    if (english) baseResult.hasEnglishTranslations = true;
    if (turkish) baseResult.hasTurkishTranslations = true;

    const entry: RawVocabEntry = {
      id: `ja-${entryKind}-${baseResult.entries.length + 1}`,
      source_id: `ja-csv-${fileName}`,
      language: 'ja',
      canonical_word: primaryWord,
      part_of_speech: pos,
      gender: null,
      article: null,
      // Explicitly undefined: never force CEFR levels onto Japanese vocabulary
      cefr_level: undefined,
      level_label: levelLabel,
      semantic_domain:
        entryKind === 'kanji' ? 'japanese_kanji' : entryKind === 'radical' ? 'japanese_radical' : 'japanese_vocabulary',
      sense_index: 1,
      example_sentence: exJa,
      target_language: primaryTargetLang,
      translation_text: primaryTranslation,
      turkish_translation: turkish || undefined,
      example_translation: exEn,
      frequency_rank: freqParsed.value,
      corpus_source: fileName,
      entry_kind: entryKind,
      kanji: kanji || undefined,
      hiragana: hiragana || undefined,
      katakana: katakana || undefined,
      romaji: romaji || undefined,
      pronunciation: pronunciation || undefined,
      onyomi: onyomi || undefined,
      kunyomi: kunyomi || undefined,
      onyomi_note: onNote || undefined,
      kunyomi_note: kunNote || undefined,
      stroke_count: strokesParsed.value,
      school_grade: schoolGrade || undefined,
      jlpt_level: jlptParsed.level,
      jlpt_raw_level: jlptParsed.rawTag,
    };

    baseResult.entries.push(entry);
  }

  baseResult.previewRows = baseResult.entries.slice(0, 25);
  return baseResult;
}

const FRENCH_LEVEL_NAMES: Record<FrenchLevel, string> = {
  A1: 'Beginner',
  A2: 'Elementary',
  B1: 'Intermediate',
  B2: 'Upper intermediate',
  C1: 'Advanced',
  C2: 'Mastery',
};

export function buildFrenchLevelDecks(
  entries: RawVocabEntry[],
  ownerId: string,
): VocabularyDeck[] {
  const levelsToCheck: Array<FrenchLevel | 'Unassigned'> = [...FRENCH_LEVELS, 'Unassigned'];
  const decks: VocabularyDeck[] = [];

  for (const lvl of levelsToCheck) {
    const matching = entries.filter(
      (e) => e.language === 'fr' && (e.level_label ?? e.cefr_level ?? 'Unassigned') === lvl && e.id,
    );
    if (matching.length === 0) continue;
    const hasEn = matching.some((e) => e.target_language === 'en');
    decks.push({
      id: `deck-official-fr-${lvl.toLowerCase()}`,
      owner_id: ownerId,
      owner_username: 'owner',
      title: lvl === 'Unassigned' ? 'French · more words' : `French ${lvl} · ${FRENCH_LEVEL_NAMES[lvl]}`,
      description: `${matching.length.toLocaleString()} French words${lvl === 'Unassigned' ? '' : ` at ${lvl}`}.`,
      direction: hasEn ? 'fr-en' : 'fr-tr',
      cefr_level: lvl,
      is_public: true,
      is_official: true,
      share_code: `fr${lvl.toLowerCase()}`,
      sense_ids: matching.map((e) => e.id!),
      created_at: '2026-12-01T00:00:00Z',
    });
  }

  return decks;
}

export const JA_KANJI_DECK_ID = 'deck-official-ja-kanji';
export const JA_RADICALS_DECK_ID = 'deck-official-ja-radicals';

/**
 * Japanese decks: words per JLPT level, kanji per JLPT level plus one "all kanji" deck,
 * and one radicals deck (the Kanji and Radicals courses on Home open those two).
 */
export function buildJapaneseLevelDecks(
  entries: RawVocabEntry[],
  ownerId: string,
): VocabularyDeck[] {
  const ja = entries.filter((e) => e.language === 'ja' && e.id);
  const kindOf = (e: RawVocabEntry) => e.entry_kind ?? 'vocab';
  const decks: VocabularyDeck[] = [];
  const base = (id: string, title: string, description: string, list: RawVocabEntry[], level: VocabLevel): VocabularyDeck => ({
    id,
    owner_id: ownerId,
    owner_username: 'owner',
    title,
    description,
    direction: list.some((e) => e.target_language === 'en') ? 'ja-en' : 'ja-tr',
    cefr_level: level,
    is_public: true,
    is_official: true,
    share_code: id.replace('deck-official-', ''),
    sense_ids: list.map((e) => e.id!),
    created_at: '2026-12-01T00:00:00Z',
  });
  const levels: Array<JapaneseLevel | 'Unassigned'> = [...JAPANESE_LEVELS, 'Unassigned'];

  for (const lvl of levels) {
    const words = ja.filter((e) => kindOf(e) === 'vocab' && (e.jlpt_level ?? 'Unassigned') === lvl);
    if (words.length === 0) continue;
    const short = lvl.replace('JLPT ', '');
    const slug = short.toLowerCase().replace(/\s+/g, '-');
    decks.push(base(`deck-official-ja-words-${slug}`, `Japanese ${short} · words`, `${words.length.toLocaleString()} Japanese words at ${short}.`, words, lvl));
  }
  for (const lvl of levels) {
    const kanji = ja.filter((e) => kindOf(e) === 'kanji' && (e.jlpt_level ?? 'Unassigned') === lvl);
    if (kanji.length === 0) continue;
    const short = lvl.replace('JLPT ', '');
    const slug = short.toLowerCase().replace(/\s+/g, '-');
    decks.push(base(`deck-official-ja-kanji-${slug}`, `Kanji ${short}`, `${kanji.length.toLocaleString()} kanji at ${short}.`, kanji, lvl));
  }
  const allKanji = ja.filter((e) => kindOf(e) === 'kanji');
  if (allKanji.length > 0) {
    decks.push(base(JA_KANJI_DECK_ID, 'Kanji · all levels', `All ${allKanji.length.toLocaleString()} kanji, easiest first.`, allKanji, 'JLPT N5'));
  }
  const radicals = ja.filter((e) => kindOf(e) === 'radical');
  if (radicals.length > 0) {
    decks.push(base(JA_RADICALS_DECK_ID, 'Radicals', `${radicals.length} building blocks of kanji, most useful first.`, radicals, 'Unassigned'));
  }
  return decks;
}

// IndexedDB persistence for French and Japanese datasets + preserved original CSV files
const LANG_DB_NAME = 'vocabarena_language_datasets_v1';
const LANG_STORE_NAME = 'datasets';

function openLangDatasetDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(LANG_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(LANG_STORE_NAME)) {
        db.createObjectStore(LANG_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLanguageDatasetToIdb(dataset: StoredLanguageDataset): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openLangDatasetDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(LANG_STORE_NAME, 'readwrite');
    tx.objectStore(LANG_STORE_NAME).put(dataset, dataset.language);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadLanguageDatasetFromIdb(
  language: 'fr' | 'ja',
): Promise<StoredLanguageDataset | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openLangDatasetDb();
    const record = await new Promise<StoredLanguageDataset | undefined>((resolve, reject) => {
      const tx = db.transaction(LANG_STORE_NAME, 'readonly');
      const req = tx.objectStore(LANG_STORE_NAME).get(language);
      req.onsuccess = () => resolve(req.result as StoredLanguageDataset | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!record || !Array.isArray(record.entries)) return null;
    return { ...record, entries: record.entries.map(normalizeEntryLevels) };
  } catch {
    return null;
  }
}

export async function clearLanguageDatasetFromIdb(language: 'fr' | 'ja'): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openLangDatasetDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(LANG_STORE_NAME, 'readwrite');
    tx.objectStore(LANG_STORE_NAME).delete(language);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export function formatDelimiterLabel(delim: CsvDelimiter): string {
  if (delim === ';') return 'Semicolon (;)';
  if (delim === '\t') return 'Tab (\\t)';
  return 'Comma (,)';
}
