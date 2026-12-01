import type { MultipleChoiceOption, StudyCard } from '../types/vocab';

const CEFR_ORDER = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'C3'];
const JLPT_ORDER = ['Beginner', 'JLPT N5', 'JLPT N4', 'JLPT N3', 'JLPT N2', 'JLPT N1'];
const OPTION_LABELS = ['A', 'B', 'C', 'D'];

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

  const seenTranslations = new Set<string>([targetTransNorm]);
  const seenPrompts = new Set<string>([targetPromptNorm]);

  const eligible = pool.filter((card) => {
    if (card.senseId === target.senseId) return false;
    if (card.direction !== target.direction) return false;
    const tNorm = normalize(card.correctTranslation);
    const pNorm = normalize(card.promptWord);
    if (tNorm === targetTransNorm || pNorm === targetPromptNorm) return false;
    return true;
  });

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
  const tryPick = (list: StudyCard[], maxCount: number) => {
    let picked = 0;
    for (const item of list) {
      if (chosen.length >= 3 || picked >= maxCount) break;
      const tNorm = normalize(item.correctTranslation);
      const pNorm = normalize(item.promptWord);
      if (seenTranslations.has(tNorm) || seenPrompts.has(pNorm)) continue;
      seenTranslations.add(tNorm);
      seenPrompts.add(pNorm);
      chosen.push(item);
      picked++;
    }
  };

  tryPick(semanticRelated, 1);
  tryPick(posRelated, 1);
  tryPick(unrelatedMixed, 2);
  tryPick(fallbackPool, 3);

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
