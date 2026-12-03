import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { gradeReadingAnswer } from '../lib/answerCheck';
import { cleanCourseEntries, cleanMeaning } from '../lib/cleanWords';
import { buildCurriculum } from '../lib/mastery';
import { pickNewCards } from '../lib/sessionPlanner';
import { buildStudyCardsForDirection } from '../lib/vocabLoader';
import type { RawVocabEntry, SrsStateRecord } from '../types/vocab';

describe('typed readings', () => {
  const cases: Array<[string, string, string | null, string[], string]> = [
    ['restoran', 'restoran', 'ru', [], 'correct'],
    ['chai', 'chay', 'ru', [], 'correct'],
    ['horosho', 'khorosho', 'ru', [], 'correct'],
    ['taxi', 'taksi', 'ru', [], 'correct'],
    ['kopi', 'keopi', 'ko', [], 'correct'],
    ['coffee', 'keopi', 'ko', [], 'wrong'],
    ['susi', 'sushi', 'ja', [], 'correct'],
    ['tokyo', 'Tōkyō', 'ja', [], 'correct'],
    ['tempura', 'tenpura', 'ja', [], 'correct'],
    ['kentro', 'kéndro', 'el', [], 'correct'],
    ['kitab', 'kitāb', 'ar', [], 'correct'],
    ['nihao', 'nǐ hǎo', 'zh', [], 'correct'],
    // single letters: accents may be left out, nothing else
    ['s', 'ṣ', null, [], 'correct'],
    ['sh', 's', null, [], 'wrong'],
    ['s', 'ss', null, [], 'wrong'],
    ['k', 'g', null, ['k'], 'correct'],
    ['ng', 'ng (silent at the start)', null, [], 'correct'],
    ['at', 'a / at (feminine ending)', null, [], 'correct'],
  ];
  it.each(cases)('%s for %s (%s)', (typed, answer, lang, alts, verdict) => {
    expect(gradeReadingAnswer(typed, answer, lang, alts).verdict).toBe(verdict);
  });
});

describe('built-in courses stay clean', () => {
  it('trims crude extra senses and drops crude words', () => {
    expect(cleanMeaning('rooster, cock')).toBe('rooster');
    expect(cleanMeaning('shit, damn (vulgar)')).toBeNull();
    expect(cleanMeaning("idiot, jerk; cunt (vulgar; c'est con = that's stupid)")).toBe('idiot, jerk');
    expect(cleanMeaning('dirty, slutty; mean (derogatory); slut (vulgar, derogatory) (noun)')).toBeNull();
    expect(cleanMeaning('to retard, to delay')).toBe('to delay');
  });
  it('leaves ordinary words alone', () => {
    for (const ok of ['book', 'peacock', 'offensive, insulting', 'crude (vulgar)', 'appetite (bon appétit! = enjoy your meal!)', 'tit (bird)']) {
      expect(cleanMeaning(ok)).toBe(ok);
    }
  });
  it('returns the same array when nothing changes', () => {
    const list = [{ canonical_word: 'libro', language: 'es', translation_text: 'book' }] as RawVocabEntry[];
    expect(cleanCourseEntries(list)).toBe(list);
  });
});

describe('reading courses teach letters before words', () => {
  const file = JSON.parse(readFileSync(path.join(process.cwd(), 'public', 'data', 'scripts', 'ru.json'), 'utf8')) as {
    entries: Array<{ i: string; o: number; d: string; k: 'l' | 'r' | 'w'; w: string; t: string; v: string }>;
  };
  const kind = { l: 'letter', r: 'reading', w: 'vocab' } as const;
  const entries = file.entries.map(
    (c) =>
      ({
        id: c.i,
        language: 'ru',
        canonical_word: c.w,
        part_of_speech: 'noun',
        level_label: c.v,
        semantic_domain: c.d,
        sense_index: 1,
        example_sentence: '',
        target_language: 'en',
        translation_text: c.t,
        example_translation: '',
        frequency_rank: c.o,
        entry_kind: kind[c.k],
      }) as RawVocabEntry,
  );
  const cards = buildStudyCardsForDirection(entries, 'ru-en');
  const curriculum = buildCurriculum(cards);

  it('orders the stages', () => {
    expect(curriculum.levels.map((l) => l.level)).toEqual(['Letters', 'Reading', 'First words']);
  });
  it('gives a new learner letters only', () => {
    const picked = pickNewCards(cards, {}, 'ru-en', 40, curriculum, Math.random);
    expect(picked.length).toBeGreaterThan(0);
    expect(picked.every((c) => c.entryKind === 'letter')).toBe(true);
  });
  it('opens the words once most letters are familiar', () => {
    const srs: Record<string, SrsStateRecord> = {};
    const letters = cards.filter((c) => c.entryKind === 'letter');
    for (const c of letters.slice(0, 28)) {
      srs[`ru-en:${c.senseId}`] = { choice_correct: 1, typed_correct: 0, recent: 'o', first_correct_awarded: true, due: new Date().toISOString() } as unknown as SrsStateRecord;
    }
    const picked = pickNewCards(cards, srs, 'ru-en', 40, curriculum, Math.random);
    expect(picked.some((c) => c.entryKind === 'reading')).toBe(true);
  });
});
