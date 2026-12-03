/**
 * German, Italian and Portuguese courses.
 *
 * Word lists are built by scripts/build_wiktionary_lang.py from FrequencyWords
 * (OpenSubtitles counts, CC BY-SA 4.0) and English Wiktionary (CC BY-SA 3.0), and
 * are shared under CC BY-SA. German genders come from german-nouns (CC BY-SA 4.0).
 * They're downloaded in the background and kept by the browser's cache.
 */
import type { CefrLevel, PartOfSpeech, RawVocabEntry, StudyDirection, VocabLanguage, VocabularyDeck } from '../types/vocab';

export type ExtraLanguage = 'de' | 'it' | 'pt';
export const EXTRA_LANGUAGES: ExtraLanguage[] = ['de', 'it', 'pt'];

export const EXTRA_LANGUAGE_NAMES: Record<ExtraLanguage, { en: string; tr: string }> = {
  de: { en: 'German', tr: 'Almanca' },
  it: { en: 'Italian', tr: 'İtalyanca' },
  pt: { en: 'Portuguese', tr: 'Portekizce' },
};

export const EXTRA_DIRECTIONS: Record<ExtraLanguage, StudyDirection> = { de: 'de-en', it: 'it-en', pt: 'pt-en' };

const LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const LEVEL_NAMES: Record<CefrLevel, string> = {
  A1: 'Beginner',
  A2: 'Elementary',
  B1: 'Intermediate',
  B2: 'Upper intermediate',
  C1: 'Advanced',
  C2: 'Mastery',
};

interface CompactEntry {
  w: string; // word
  p: PartOfSpeech;
  t: string; // English meaning
  l: CefrLevel;
  a?: string; // German article (der / die / das)
  x?: 1; // hidden: taken out of the course, but keeps its place so other words keep their ids
}

export function isExtraLanguage(lang: string): lang is ExtraLanguage {
  return (EXTRA_LANGUAGES as string[]).includes(lang);
}

export async function loadExtraLanguage(lang: ExtraLanguage): Promise<RawVocabEntry[]> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/lang/${lang}.json`);
  if (!res.ok) return [];
  const data = (await res.json()) as { entries: CompactEntry[] };
  const all = data.entries.map((e, i) => ({
    hidden: e.x === 1,
    id: `${lang}-${i + 1}`,
    language: lang as VocabLanguage,
    canonical_word: e.a ? `${e.a} ${e.w}` : e.w,
    part_of_speech: e.p,
    cefr_level: e.l,
    level_label: e.l,
    semantic_domain: e.p,
    sense_index: 1,
    example_sentence: '',
    target_language: 'en',
    translation_text: e.t,
    example_translation: '',
    frequency_rank: i + 1,
    corpus_source: 'wiktionary',
  }));
  return all.filter((e) => !e.hidden).map(({ hidden: _hidden, ...entry }) => entry as RawVocabEntry);
}

export function buildExtraLevelDecks(entries: RawVocabEntry[], ownerId: string | null = 'local-owner'): VocabularyDeck[] {
  const decks: VocabularyDeck[] = [];
  for (const lang of EXTRA_LANGUAGES) {
    const mine = entries.filter((e) => e.language === lang && e.target_language === 'en' && e.id);
    if (mine.length === 0) continue;
    const name = EXTRA_LANGUAGE_NAMES[lang].en;
    for (const lvl of LEVELS) {
      const lvlEntries = mine.filter((e) => e.cefr_level === lvl);
      if (lvlEntries.length === 0) continue;
      decks.push({
        id: `deck-official-${lang}-${lvl.toLowerCase()}`,
        owner_id: ownerId,
        owner_username: 'owner',
        title: `${name} ${lvl} · ${LEVEL_NAMES[lvl]}`,
        description: `${lvlEntries.length.toLocaleString()} ${name} words at ${lvl}.`,
        direction: EXTRA_DIRECTIONS[lang],
        cefr_level: lvl,
        is_public: true,
        is_official: true,
        share_code: `${lang}${lvl.toLowerCase()}hub`,
        sense_ids: lvlEntries.map((e) => e.id!),
        created_at: '2026-12-03T00:00:00Z',
      });
    }
  }
  return decks;
}
