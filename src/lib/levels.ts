/**
 * Level systems per course.
 *
 * Every language is graded with the scale learners actually use for it:
 *  - European languages (Spanish, French, English, German, Portuguese, Russian …) → CEFR A1–C2
 *  - Japanese → JLPT N5–N1
 *  - Korean → TOPIK 1–6
 *  - Chinese → HSK 1–6
 *  - Arabic → CEFR-style A1–C2 (no single dominant exam; ACTFL maps onto it)
 *  - Ancient Egyptian, skeletal anatomy and muscular anatomy → Foundations / Intermediate / Advanced
 *
 * There are no custom tiers (no A0, no C3, no "Beginner" below N5).
 * Old data that still carries those labels is folded into the nearest real level.
 */
import type { CefrLevel, JapaneseLevel } from '../types/vocab';

export type LevelSystemId = 'cefr' | 'jlpt' | 'topik' | 'hsk' | 'stages' | 'exam';

export interface LevelSystem {
  id: LevelSystemId;
  name: string;
  levels: string[];
  labels: Record<string, { en: string; tr: string }>;
}

export const CEFR_LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const JLPT_LEVELS: JapaneseLevel[] = ['JLPT N5', 'JLPT N4', 'JLPT N3', 'JLPT N2', 'JLPT N1'];

export const LEVEL_SYSTEMS: Record<LevelSystemId, LevelSystem> = {
  cefr: {
    id: 'cefr',
    name: 'CEFR',
    levels: CEFR_LEVELS,
    labels: {
      A1: { en: 'A1 · Beginner', tr: 'A1 · Başlangıç' },
      A2: { en: 'A2 · Elementary', tr: 'A2 · Temel' },
      B1: { en: 'B1 · Intermediate', tr: 'B1 · Orta' },
      B2: { en: 'B2 · Upper intermediate', tr: 'B2 · Orta üstü' },
      C1: { en: 'C1 · Advanced', tr: 'C1 · İleri' },
      C2: { en: 'C2 · Mastery', tr: 'C2 · Ustalık' },
    },
  },
  jlpt: {
    id: 'jlpt',
    name: 'JLPT',
    levels: JLPT_LEVELS,
    labels: {
      'JLPT N5': { en: 'N5 · Basic', tr: 'N5 · Temel' },
      'JLPT N4': { en: 'N4 · Elementary', tr: 'N4 · Başlangıç üstü' },
      'JLPT N3': { en: 'N3 · Intermediate', tr: 'N3 · Orta' },
      'JLPT N2': { en: 'N2 · Upper intermediate', tr: 'N2 · Orta üstü' },
      'JLPT N1': { en: 'N1 · Advanced', tr: 'N1 · İleri' },
    },
  },
  topik: {
    id: 'topik',
    name: 'TOPIK',
    levels: ['TOPIK 1', 'TOPIK 2', 'TOPIK 3', 'TOPIK 4', 'TOPIK 5', 'TOPIK 6'],
    labels: {
      'TOPIK 1': { en: 'TOPIK 1 · Beginner', tr: 'TOPIK 1 · Başlangıç' },
      'TOPIK 2': { en: 'TOPIK 2 · Elementary', tr: 'TOPIK 2 · Temel' },
      'TOPIK 3': { en: 'TOPIK 3 · Intermediate', tr: 'TOPIK 3 · Orta' },
      'TOPIK 4': { en: 'TOPIK 4 · Upper intermediate', tr: 'TOPIK 4 · Orta üstü' },
      'TOPIK 5': { en: 'TOPIK 5 · Advanced', tr: 'TOPIK 5 · İleri' },
      'TOPIK 6': { en: 'TOPIK 6 · Mastery', tr: 'TOPIK 6 · Ustalık' },
    },
  },
  hsk: {
    id: 'hsk',
    name: 'HSK',
    levels: ['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5', 'HSK 6'],
    labels: {
      'HSK 1': { en: 'HSK 1 · Beginner', tr: 'HSK 1 · Başlangıç' },
      'HSK 2': { en: 'HSK 2 · Elementary', tr: 'HSK 2 · Temel' },
      'HSK 3': { en: 'HSK 3 · Intermediate', tr: 'HSK 3 · Orta' },
      'HSK 4': { en: 'HSK 4 · Upper intermediate', tr: 'HSK 4 · Orta üstü' },
      'HSK 5': { en: 'HSK 5 · Advanced', tr: 'HSK 5 · İleri' },
      'HSK 6': { en: 'HSK 6 · Mastery', tr: 'HSK 6 · Ustalık' },
    },
  },
  exam: {
    id: 'exam',
    name: 'Exam',
    levels: ['TYT', 'AYT', 'YDT', 'KPSS', 'LGS', 'SAT', 'Gaokao', 'Zhongkao', 'General'],
    labels: {
      TYT: { en: 'TYT', tr: 'TYT' },
      AYT: { en: 'AYT', tr: 'AYT' },
      YDT: { en: 'YDT', tr: 'YDT' },
      KPSS: { en: 'KPSS', tr: 'KPSS' },
      LGS: { en: 'LGS', tr: 'LGS' },
      SAT: { en: 'SAT', tr: 'SAT' },
      Gaokao: { en: 'Gaokao (高考)', tr: 'Gaokao (高考)' },
      Zhongkao: { en: 'Zhongkao (中考)', tr: 'Zhongkao (中考)' },
      General: { en: 'General', tr: 'Genel' },
    },
  },
  stages: {
    id: 'stages',
    name: 'Stages',
    levels: ['Foundations', 'Intermediate', 'Advanced'],
    labels: {
      Foundations: { en: 'Foundations', tr: 'Temeller' },
      Intermediate: { en: 'Intermediate', tr: 'Orta' },
      Advanced: { en: 'Advanced', tr: 'İleri' },
    },
  },
};

/** Which scale each course uses. Add new courses here. */
export const COURSE_LEVEL_SYSTEM: Record<string, LevelSystemId> = {
  es: 'cefr',
  fr: 'cefr',
  en: 'cefr',
  de: 'cefr',
  pt: 'cefr',
  it: 'cefr',
  ru: 'cefr',
  ar: 'cefr',
  ja: 'jlpt',
  ko: 'topik',
  zh: 'hsk',
  egy: 'stages', // Ancient Egyptian (hieroglyphs)
  exam: 'exam', // same-language exam decks (tr-tr, en-en)
  'anatomy-skeletal': 'stages', // human skeletal anatomy (bones)
  'anatomy-muscular': 'stages', // human muscular anatomy (muscles)
};

export function levelSystemFor(course: string): LevelSystem {
  return LEVEL_SYSTEMS[COURSE_LEVEL_SYSTEM[course] ?? 'cefr'];
}

/** Folds legacy custom tiers into real CEFR levels: A0 → A1, C3 → C2. */
export function normalizeCefrLevel(raw: string | null | undefined): CefrLevel | null {
  if (!raw) return null;
  const up = raw.trim().toUpperCase();
  if (up === 'A0' || up === 'PRE-A1' || up === 'PRE A1' || up === 'STARTER') return 'A1';
  if (up === 'C3') return 'C2';
  return (CEFR_LEVELS as string[]).includes(up) ? (up as CefrLevel) : null;
}

/** Folds the legacy "Beginner" (pre-N5) tier into JLPT N5. */
export function normalizeJlptLevel(raw: string | null | undefined): JapaneseLevel | null {
  if (!raw) return null;
  if (raw === 'Beginner') return 'JLPT N5';
  return (JLPT_LEVELS as string[]).includes(raw) ? (raw as JapaneseLevel) : null;
}

/** Applies both normalizers to an entry-like object; returns the same object when nothing changed. */
export function normalizeEntryLevels<
  T extends { cefr_level?: string | null; level_label?: string; jlpt_level?: string | null },
>(e: T): T {
  let changed = false;
  const next: Record<string, unknown> = { ...e };
  if (e.cefr_level === 'A0' || e.cefr_level === 'C3') {
    next.cefr_level = normalizeCefrLevel(e.cefr_level);
    changed = true;
  }
  if (e.level_label === 'A0' || e.level_label === 'C3') {
    next.level_label = normalizeCefrLevel(e.level_label) ?? undefined;
    changed = true;
  }
  if (e.level_label === 'Beginner') {
    next.level_label = 'JLPT N5';
    changed = true;
  }
  if (e.jlpt_level === 'Beginner') {
    next.jlpt_level = 'JLPT N5';
    changed = true;
  }
  return changed ? (next as T) : e;
}
