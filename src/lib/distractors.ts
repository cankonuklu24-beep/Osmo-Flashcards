import type { MultipleChoiceOption, StudyCard } from '../types/vocab';
import { isScriptLevel } from './scriptCourses';

const CEFR_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const JLPT_ORDER = ['JLPT N5', 'JLPT N4', 'JLPT N3', 'JLPT N2', 'JLPT N1'];
const OPTION_LABELS = ['A', 'B', 'C', 'D'];

// Remember recently shown wrong answers so the same decoys don't keep reappearing.
const RECENT_DISTRACTOR_MEMORY = 36;
const recentDistractors: string[] = [];

function normalize(text: string): string {
  return text.trim().toLowerCase().replace(/^to\s+/, '');
}

function levelDistance(a: StudyCard, b: StudyCard): number {
  if (a.jlptLevel || b.jlptLevel) {
    const ia = a.jlptLevel ? JLPT_ORDER.indexOf(a.jlptLevel) : -1;
    const ib = b.jlptLevel ? JLPT_ORDER.indexOf(b.jlptLevel) : -1;
    if (ia === -1 || ib === -1) return 1;
    return Math.abs(ia - ib);
  }
  const ia = a.cefrLevel ? CEFR_ORDER.indexOf(a.cefrLevel) : -1;
  const ib = b.cefrLevel ? CEFR_ORDER.indexOf(b.cefrLevel) : -1;
  if (ia === -1 || ib === -1) return 1;
  return Math.abs(ia - ib);
}

function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function sampleArray<T>(items: T[], maxCount: number, rng: () => number = Math.random): T[] {
  if (items.length <= maxCount) return shuffleArray(items, rng);
  const picked: T[] = [];
  const used = new Set<number>();
  let attempts = 0;
  const maxAttempts = Math.min(items.length * 2, maxCount * 6);
  while (picked.length < maxCount && attempts < maxAttempts) {
    let idx = Math.floor(rng() * items.length);
    while (used.has(idx) && used.size < items.length) {
      idx = (idx + 1) % items.length;
    }
    if (!used.has(idx)) {
      used.add(idx);
      picked.push(items[idx]);
    }
    attempts++;
  }
  return picked;
}

function deckOfCard(senseId: string): string | null {
  const m = /^(.*)-card-\d+$/.exec(senseId);
  return m ? m[1] : null;
}

/**
 * Generates 4 multiple-choice options with intelligent mixed distractors:
 * - Combines 1-2 semantically or grammatically related distractors (same POS / domain)
 *   with 1-2 distinct distractors from nearby proficiency levels.
 * - Strictly excludes duplicate spellings, identical translations, and multiple valid answers.
 */
export function buildMultipleChoiceOptions(
  target: StudyCard,
  pool: StudyCard[],
  rng: () => number = Math.random,
): MultipleChoiceOption[] {
  const targetTransNorm = normalize(target.correctTranslation);
  const targetPromptNorm = normalize(target.promptWord);

  // Cards with their own written wrong answers (AI-made or typed) use those
  const own = Array.from(
    new Set((target.choices ?? []).map((c) => c.trim()).filter((c) => c && normalize(c) !== targetTransNorm)),
  ).slice(0, 3);
  if (own.length >= 3) {
    const mixed = shuffleArray(
      [
        { id: target.senseId, text: target.correctTranslation, correct: true },
        ...own.map((text, i) => ({ id: `${target.senseId}#wrong${i}`, text, correct: false })),
      ],
      rng,
    );
    return mixed.map((o, idx) => ({
      senseId: o.id,
      label: OPTION_LABELS[idx] ?? String(idx + 1),
      translationText: o.text,
      promptWord: o.correct ? target.promptWord : '',
      spanishArticle: o.correct ? target.spanishArticle : null,
      spanishSide: o.correct ? target.spanishSide : null,
      isCorrect: o.correct,
    }));
  }

  const seenTranslations = new Set<string>([targetTransNorm]);
  const seenPrompts = new Set<string>([targetPromptNorm]);

  let eligible = pool.filter((card) => {
    if (card.senseId === target.senseId) return false;
    if (card.direction !== target.direction) return false;
    if ((card.entryKind ?? 'vocab') !== (target.entryKind ?? 'vocab')) return false;
    const tNorm = normalize(card.correctTranslation);
    const pNorm = normalize(card.promptWord);
    if (tNorm === targetTransNorm || pNorm === targetPromptNorm) return false;
    return true;
  });

  // Hand-made and Library decks: wrong answers come from the same deck, so a bone
  // question never offers a cell-biology answer that gives itself away.
  const targetDeck = deckOfCard(target.senseId);
  if (targetDeck) {
    const sameDeck = eligible.filter((c) => deckOfCard(c.senseId) === targetDeck);
    if (sameDeck.length >= 3) eligible = sameDeck;
  }

  // Reading courses: wrong answers come from the same deck (letters with letters of that
  // alphabet, modern Greek words with modern ones), so the odd one out is never obvious.
  if (isScriptLevel(target.levelLabel)) {
    const sameDeck = eligible.filter((c) => c.semanticDomain === target.semanticDomain && c.levelLabel === target.levelLabel);
    if (sameDeck.length >= 3) eligible = sameDeck;
  }

  // Bucket 1: Same POS & same semantic domain within ±1 level (plausible semantic distractors)
  const semanticRelated = sampleArray(
    eligible.filter(
      (c) =>
        c.partOfSpeech === target.partOfSpeech &&
        c.semanticDomain === target.semanticDomain &&
        levelDistance(c, target) <= 1,
    ),
    24,
    rng,
  );

  // Bucket 2: Same POS within ±1 level (grammatically aligned distractors)
  const posRelated = sampleArray(
    eligible.filter(
      (c) =>
        c.partOfSpeech === target.partOfSpeech &&
        c.semanticDomain !== target.semanticDomain &&
        levelDistance(c, target) <= 1,
    ),
    24,
    rng,
  );

  // Bucket 3: Unrelated domain at same or adjacent level (mixed contrast distractors)
  const unrelatedMixed = sampleArray(
    eligible.filter(
      (c) =>
        c.semanticDomain !== target.semanticDomain &&
        levelDistance(c, target) <= 2,
    ),
    32,
    rng,
  );

  // Bucket 4: Any remaining valid card in direction
  const fallbackPool = sampleArray(eligible, 32, rng);

  const chosen: StudyCard[] = [];
  const tryPick = (list: StudyCard[], maxCount: number, allowRecent: boolean) => {
    let picked = 0;
    for (const item of list) {
      if (chosen.length >= 3 || picked >= maxCount) break;
      if (!allowRecent && recentDistractors.includes(item.senseId)) continue;
      const tNorm = normalize(item.correctTranslation);
      const pNorm = normalize(item.promptWord);
      if (seenTranslations.has(tNorm) || seenPrompts.has(pNorm)) continue;
      seenTranslations.add(tNorm);
      seenPrompts.add(pNorm);
      chosen.push(item);
      picked++;
    }
  };

  // Vary the mix of distractor types every question so there is no fixed
  // "one similar, one same-type, one random" pattern a learner can exploit.
  const buckets = shuffleArray(
    [
      { list: semanticRelated, max: rng() < 0.5 ? 1 : 2 },
      { list: posRelated, max: rng() < 0.5 ? 1 : 2 },
      { list: unrelatedMixed, max: rng() < 0.5 ? 1 : 2 },
    ],
    rng,
  );
  for (const b of buckets) tryPick(b.list, b.max, false);
  tryPick(fallbackPool, 3, false);
  // Small pools: allow recently used distractors rather than showing fewer than 4 options
  tryPick(fallbackPool, 3, true);

  for (const c of chosen) {
    recentDistractors.push(c.senseId);
  }
  if (recentDistractors.length > RECENT_DISTRACTOR_MEMORY) {
    recentDistractors.splice(0, recentDistractors.length - RECENT_DISTRACTOR_MEMORY);
  }

  const combined = shuffleArray([target, ...chosen], rng);

  return combined.map((card, idx) => ({
    senseId: card.senseId,
    label: OPTION_LABELS[idx] ?? String(idx + 1),
    translationText: card.correctTranslation,
    promptWord: card.promptWord,
    spanishArticle: card.spanishArticle,
    spanishSide: card.spanishSide,
    isCorrect: card.senseId === target.senseId,
  }));
}

/**
 * Re-queues an incorrectly answered card after `interveningCount` cards
 * so the learner revisits it within the current session.
 */
export function requeueMissedCard<T extends { senseId: string }>(
  remainingQueue: T[],
  missedCard: T,
  interveningCount = 3,
): T[] {
  const insertAt = Math.min(interveningCount, remainingQueue.length);
  const next = [...remainingQueue];
  next.splice(insertAt, 0, missedCard);
  return next;
}
