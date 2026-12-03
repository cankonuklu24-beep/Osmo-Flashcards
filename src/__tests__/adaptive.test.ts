import { describe, expect, it } from 'vitest';
import { acceptedAnswers, gradeTypedAnswer, isTypable } from '../lib/answerCheck';
import {
  buildCurriculum,
  computeProgress,
  localDayKey,
  masteryStage,
  pickQuestionMode,
  priorityScore,
  recordAnswerStats,
  weaknessScore,
} from '../lib/mastery';
import { planSession } from '../lib/sessionPlanner';
import type { SrsStateRecord, StudyCard } from '../types/vocab';

const DAY = 86_400_000;

function card(i: number, over: Partial<StudyCard> = {}): StudyCard {
  return {
    senseId: `s${i}`,
    lemmaId: `l${i}`,
    direction: 'es-en',
    promptLanguage: 'es',
    targetLanguage: 'en',
    promptWord: `palabra${i}`,
    correctTranslation: `word${i}`,
    partOfSpeech: 'noun',
    spanishArticle: null,
    spanishGender: null,
    spanishSide: 'prompt',
    cefrLevel: 'A1',
    levelLabel: 'A1',
    semanticDomain: i % 2 ? 'food' : 'home',
    exampleSentence: '',
    exampleTranslation: '',
    frequencyRank: i,
    ...over,
  };
}

function baseState(id: string, over: Partial<SrsStateRecord> = {}): SrsStateRecord {
  return {
    senseId: id,
    direction: 'es-en',
    stability: 1,
    difficulty: 5,
    elapsed_days: 0,
    scheduled_days: 1,
    reps: 1,
    lapses: 0,
    state: 2,
    last_review: new Date(Date.now() - DAY).toISOString(),
    due: new Date(Date.now() - 1000).toISOString(),
    first_correct_awarded: true,
    ...over,
  };
}

/** Applies a sequence of answers on given days (FSRS fields untouched — history only). */
function history(answers: { day: number; ok: boolean; typed?: boolean; retry?: boolean }[]): SrsStateRecord {
  const start = new Date('2026-01-01T10:00:00');
  let st: SrsStateRecord = baseState('h', { last_review: null, first_correct_awarded: false });
  let first = true;
  for (const a of answers) {
    const now = new Date(start.getTime() + a.day * DAY);
    const next = { ...st, last_review: now.toISOString(), first_correct_awarded: st.first_correct_awarded || a.ok };
    st = recordAnswerStats(st, next, {
      isCorrect: a.ok,
      credit: a.typed ? 'typed' : 'choice',
      isRetry: Boolean(a.retry),
      now,
      isNewCard: first,
    });
    first = false;
  }
  return st;
}

describe('Typed answer grading', () => {
  it('accepts exact answers regardless of case, spaces and punctuation', () => {
    expect(gradeTypedAnswer('  Apple! ', 'apple').verdict).toBe('correct');
  });
  it('accepts any listed meaning and ignores parentheses / articles / "to"', () => {
    expect(gradeTypedAnswer('consume', 'to eat, consume').verdict).toBe('correct');
    expect(gradeTypedAnswer('eat', 'to eat (food)').verdict).toBe('correct');
    expect(gradeTypedAnswer('casa', 'la casa').verdict).toBe('correct');
    expect(acceptedAnswers('to eat; dine')).toContain('dine');
  });
  it('treats missing accents as a near miss, not a full pass', () => {
    const g = gradeTypedAnswer('cancion', 'canción');
    expect(g.verdict).toBe('near');
    expect(g.reason).toBe('accent');
  });
  it('treats a small typo in a longer word as near, but short words must be exact', () => {
    expect(gradeTypedAnswer('elephnt', 'elephant').verdict).toBe('near');
    expect(gradeTypedAnswer('cot', 'cat').verdict).toBe('wrong');
  });
  it('a typo that spells another option is wrong', () => {
    expect(gradeTypedAnswer('brother', 'brothel', { otherAnswers: ['brother'] }).verdict).toBe('wrong');
  });
  it('handles Turkish letters', () => {
    expect(gradeTypedAnswer('ağaç', 'ağaç').verdict).toBe('correct');
    expect(gradeTypedAnswer('agac', 'ağaç').verdict).toBe('near');
    expect(gradeTypedAnswer('Istanbul', 'istanbul').verdict).toBe('correct');
  });
  it('wrong or empty answers are wrong', () => {
    expect(gradeTypedAnswer('banana', 'apple').verdict).toBe('wrong');
    expect(gradeTypedAnswer('', 'apple').verdict).toBe('wrong');
  });
  it('only short Latin-script answers are typable', () => {
    expect(isTypable('house')).toBe(true);
    expect(isTypable('el árbol')).toBe(true);
    expect(isTypable('水')).toBe(false);
    expect(isTypable('the long bone of the upper arm in humans')).toBe(false);
  });
});

describe('Mastery stages', () => {
  it('new → introduced → developing', () => {
    expect(masteryStage(undefined, true)).toBe('new');
    expect(masteryStage(history([{ day: 0, ok: false }]), true)).toBe('introduced');
    expect(masteryStage(history([{ day: 0, ok: true }]), true)).toBe('developing');
  });
  it('one correct answer never makes a card secure', () => {
    expect(masteryStage(history([{ day: 0, ok: true, typed: true }]), true)).toBe('developing');
  });
  it('familiar needs two separate days and a typed answer', () => {
    const choiceOnly = history([{ day: 0, ok: true }, { day: 1, ok: true }, { day: 3, ok: true }]);
    expect(masteryStage(choiceOnly, true)).toBe('developing');
    const withTyped = history([{ day: 0, ok: true }, { day: 1, ok: true, typed: true }]);
    expect(masteryStage(withTyped, true)).toBe('familiar');
  });
  it('secure needs 3 days, typed recall and a 7+ day gap; mastered needs a 21+ day gap', () => {
    const noGap = history([{ day: 0, ok: true }, { day: 1, ok: true, typed: true }, { day: 3, ok: true }]);
    expect(masteryStage(noGap, true)).toBe('familiar');
    const gap = history([{ day: 0, ok: true }, { day: 1, ok: true, typed: true }, { day: 9, ok: true }]);
    expect(masteryStage(gap, true)).toBe('secure');
    const long = history([
      { day: 0, ok: true },
      { day: 1, ok: true, typed: true },
      { day: 9, ok: true },
      { day: 35, ok: true, typed: true },
    ]);
    expect(masteryStage(long, true)).toBe('mastered');
  });
  it('recognition only (multiple choice) never reaches secure for typable cards', () => {
    const mc = history([{ day: 0, ok: true }, { day: 2, ok: true }, { day: 10, ok: true }, { day: 40, ok: true }]);
    expect(masteryStage(mc, true)).toBe('developing');
    // Cards that can't be typed (e.g. Japanese answers) need one extra day instead
    expect(masteryStage(mc, false)).toBe('secure');
  });
  it('a wrong latest answer drops the card back to developing', () => {
    const s = history([{ day: 0, ok: true }, { day: 1, ok: true, typed: true }, { day: 9, ok: true }, { day: 20, ok: false }]);
    expect(masteryStage(s, true)).toBe('developing');
  });
  it('in-session retries do not count as a successful day', () => {
    const s = history([{ day: 0, ok: false }, { day: 0, ok: true, retry: true }]);
    expect(s.success_days).toEqual([]);
    expect(masteryStage(s, true)).toBe('developing');
  });
  it('records history counters', () => {
    const s = history([{ day: 0, ok: true }, { day: 1, ok: false }, { day: 1, ok: true, typed: true, retry: true }]);
    expect(s.choice_correct).toBe(1);
    expect(s.typed_correct).toBe(1);
    expect(s.wrong_count).toBe(1);
    expect(s.recent).toBe('CxT');
    expect(s.first_seen).toBeTruthy();
    expect(s.success_days).toEqual([localDayKey(new Date('2026-01-01T10:00:00'))]);
  });
});

describe('Weakness & priority', () => {
  it('cards that keep failing score as weak', () => {
    const weak = baseState('w', { lapses: 4, difficulty: 9, recent: 'xxCx' });
    const strong = baseState('s', { lapses: 0, difficulty: 2, recent: 'CTCT' });
    expect(weaknessScore(weak)).toBeGreaterThan(0.6);
    expect(weaknessScore(strong)).toBeLessThan(0.15);
    const now = Date.now();
    expect(priorityScore(weak, now)).toBeGreaterThan(priorityScore(strong, now));
  });
});

describe('Question mode', () => {
  const c = card(1, { correctTranslation: 'apple' });
  const known = baseState('s1', { recent: 'C', choice_correct: 1 });
  it('new cards and retries are always multiple choice', () => {
    expect(pickQuestionMode(c, undefined, { previousModes: [], typedAsked: 0, typedRight: 0, isRetry: false }, () => 0)).toBe('choice');
    expect(pickQuestionMode(c, known, { previousModes: [], typedAsked: 0, typedRight: 0, isRetry: true }, () => 0)).toBe('choice');
  });
  it('cards with Japanese answers are never typed', () => {
    const ja = card(2, { targetLanguage: 'ja', correctTranslation: '水' });
    expect(pickQuestionMode(ja, known, { previousModes: [], typedAsked: 0, typedRight: 0, isRetry: false }, () => 0)).toBe('choice');
  });
  it('never the same mode three times in a row', () => {
    expect(pickQuestionMode(c, known, { previousModes: ['choice', 'choice'], typedAsked: 0, typedRight: 0, isRetry: false }, () => 0.99)).toBe('typed');
    expect(pickQuestionMode(c, known, { previousModes: ['typed', 'typed'], typedAsked: 0, typedRight: 0, isRetry: false }, () => 0)).toBe('choice');
  });
  it('is mostly multiple choice overall', () => {
    let typed = 0;
    let rng = 1;
    const rand = () => ((rng = (rng * 16807) % 2147483647) / 2147483647);
    const prev: ('choice' | 'typed')[] = [];
    const st = baseState('s1', { recent: 'T', typed_correct: 1, choice_correct: 1 });
    for (let i = 0; i < 2000; i++) {
      const m = pickQuestionMode(c, st, { previousModes: prev.slice(-2), typedAsked: 0, typedRight: 0, isRetry: false }, rand);
      prev.push(m);
      if (m === 'typed') typed++;
    }
    expect(typed / 2000).toBeGreaterThan(0.2);
    expect(typed / 2000).toBeLessThan(0.45);
  });
});

describe('Curriculum (Level → Chapter → Set)', () => {
  it('splits ~100 words per chapter and ~20 per set, sized from the real word count', () => {
    const cards = [
      ...Array.from({ length: 612 }, (_, i) => card(i)),
      ...Array.from({ length: 95 }, (_, i) => card(1000 + i, { cefrLevel: 'A2', levelLabel: 'A2' })),
    ];
    const cur = buildCurriculum(cards);
    expect(cur.levels.map((l) => l.level)).toEqual(['A1', 'A2']);
    const a1Sets = cur.levels[0].chapters.flatMap((c) => c.sets);
    expect(a1Sets.length).toBe(31);
    expect(cur.levels[0].chapters.length).toBe(6);
    for (const s of a1Sets) expect(s.senseIds.length).toBeGreaterThanOrEqual(19);
    expect(cur.levels[1].chapters.flatMap((c) => c.sets).length).toBe(5);
    // Common words first
    expect(a1Sets[0].senseIds).toContain('s0');
    expect(cur.setOf.size).toBe(707);
  });
  it('15,000 words → ~750 sets and ~150 chapters, quickly', () => {
    const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
    const cards = Array.from({ length: 15000 }, (_, i) =>
      card(i, { cefrLevel: levels[i % 6], levelLabel: levels[i % 6] }),
    );
    const t0 = performance.now();
    const cur = buildCurriculum(cards);
    const progress = computeProgress(cur, new Map(cards.map((c) => [c.senseId, c])), {}, 'es-en');
    const ms = performance.now() - t0;
    const sets = cur.levels.flatMap((l) => l.chapters.flatMap((c) => c.sets)).length;
    const chapters = cur.levels.flatMap((l) => l.chapters).length;
    expect(sets).toBe(750);
    expect(chapters).toBe(150);
    expect(progress[0].counts.total).toBe(2500);
    expect(ms).toBeLessThan(1500);
  });
});

describe('Session planning', () => {
  const cards = Array.from({ length: 200 }, (_, i) => card(i));
  const rng = () => 0.42;

  it('brand-new learner: only new words, from the first set, capped by the new-word target', () => {
    const plan = planSession(cards, {}, 'es-en', { sessionLimit: 15, maxNew: 8, rng });
    expect(plan.every((p) => p.kind === 'new' || p.kind === 'extra')).toBe(true);
    const newOnes = plan.filter((p) => p.kind === 'new');
    expect(newOnes.length).toBe(8);
    const firstSet = buildCurriculum(cards).levels[0].chapters[0].sets[0].senseIds;
    expect(newOnes.every((p) => firstSet.includes(p.card.senseId))).toBe(true);
  });

  it('no card appears twice in a session', () => {
    const srs: Record<string, SrsStateRecord> = {};
    for (let i = 0; i < 60; i++) srs[`es-en:s${i}`] = baseState(`s${i}`, { recent: i % 3 ? 'C' : 'x', lapses: i % 3 ? 0 : 2 });
    const plan = planSession(cards, srs, 'es-en', { sessionLimit: 20, maxNew: 5, rng });
    const ids = plan.map((p) => p.card.senseId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(20);
  });

  it('hundreds of overdue cards: a normal-sized session, weakest/most overdue first, still some new words', () => {
    const big = Array.from({ length: 800 }, (_, i) => card(i));
    const srs: Record<string, SrsStateRecord> = {};
    for (let i = 0; i < 500; i++) {
      srs[`es-en:s${i}`] = baseState(`s${i}`, {
        due: new Date(Date.now() - (i % 30) * DAY).toISOString(),
        recent: i === 7 ? 'xxx' : 'CC',
        lapses: i === 7 ? 5 : 0,
        difficulty: i === 7 ? 9 : 3,
      });
    }
    const plan = planSession(big, srs, 'es-en', { sessionLimit: 20, maxNew: 8, rng });
    expect(plan.length).toBe(20);
    expect(plan.some((p) => p.card.senseId === 's7')).toBe(true);
    expect(plan.filter((p) => p.kind === 'new').length).toBeGreaterThan(0);
  });

  it('weak words are spread out, never back to back', () => {
    const srs: Record<string, SrsStateRecord> = {};
    for (let i = 0; i < 40; i++) {
      srs[`es-en:s${i}`] = baseState(`s${i}`, { recent: i < 8 ? 'xx' : 'CC', lapses: i < 8 ? 3 : 0 });
    }
    const plan = planSession(cards, srs, 'es-en', { sessionLimit: 20, maxNew: 4, rng });
    for (let i = 1; i < plan.length; i++) {
      expect(plan[i].kind === 'weak' && plan[i - 1].kind === 'weak').toBe(false);
    }
  });

  it('the next set stays locked until ~80% of the current set has been learned', () => {
    const cur = buildCurriculum(cards);
    const set1 = cur.levels[0].chapters[0].sets[0].senseIds;
    const set2 = cur.levels[0].chapters[0].sets[1].senseIds;
    // Every word of set 1 has been seen, but most were answered wrong
    const srs: Record<string, SrsStateRecord> = {};
    set1.forEach((id, i) => {
      srs[`es-en:${id}`] = baseState(id, {
        due: new Date(Date.now() + DAY).toISOString(),
        recent: i < 10 ? 'x' : 'C',
        first_correct_awarded: i >= 10,
        choice_correct: i < 10 ? 0 : 1,
      });
    });
    let plan = planSession(cards, srs, 'es-en', { sessionLimit: 10, maxNew: 5, rng });
    expect(plan.filter((p) => p.kind === 'new').length).toBe(0);

    // Now 17 of 20 are right → set 2 opens
    set1.forEach((id, i) => {
      if (i < 7) srs[`es-en:${id}`] = { ...srs[`es-en:${id}`], recent: 'C', first_correct_awarded: true, choice_correct: 1 };
    });
    plan = planSession(cards, srs, 'es-en', { sessionLimit: 10, maxNew: 5, rng });
    const fresh = plan.filter((p) => p.kind === 'new');
    expect(fresh.length).toBe(5);
    expect(fresh.every((p) => set2.includes(p.card.senseId))).toBe(true);
  });

  it('switching level still gets new words from that level', () => {
    const mixed = [...cards, ...Array.from({ length: 40 }, (_, i) => card(500 + i, { cefrLevel: 'B1', levelLabel: 'B1' }))];
    const b1 = mixed.filter((c) => c.cefrLevel === 'B1');
    const plan = planSession(b1, {}, 'es-en', { sessionLimit: 10, maxNew: 6, rng });
    expect(plan.filter((p) => p.kind === 'new').length).toBe(6);
  });

  it('non-language decks (no CEFR level) work the same way', () => {
    const deck = Array.from({ length: 30 }, (_, i) =>
      card(i, { cefrLevel: null, levelLabel: 'Foundations', correctTranslation: `femur ${i}`, frequencyRank: null }),
    );
    const plan = planSession(deck, {}, 'es-en', { sessionLimit: 10, maxNew: 10, rng });
    expect(plan.length).toBe(10);
  });
});
