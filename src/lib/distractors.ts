import type { MultipleChoiceOption, SrsStateRecord, StudyCard } from '../types/vocab';

const CEFR_ORDER = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'C3'];
const JLPT_ORDER = ['Beginner', 'JLPT N5', 'JLPT N4', 'JLPT N3', 'JLPT N2', 'JLPT N1'];
const OPTION_LABELS = ['A', 'B', 'C', 'D'];

// Remember recently shown wrong answers so the same decoys don't keep reappearing back-to-back.
const RECENT_DISTRACTOR_MEMORY = 36;
const recentDistractors: string[] = [];

function normalize(text: string): string {
  return text.trim().toLowerCase().replace(/^to\s+/, '');
}

function isExactSameLevel(a: StudyCard, b: StudyCard): boolean {
  if (a.jlptLevel || b.jlptLevel) {
    if (a.jlptLevel && b.jlptLevel) return a.jlptLevel === b.jlptLevel;
    return a.levelLabel === b.levelLabel;
  }
  if (a.cefrLevel && b.cefrLevel) {
    return a.cefrLevel === b.cefrLevel;
  }
  return a.levelLabel === b.levelLabel;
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
 * Extracts a recency map (senseId -> most recent review timestamp in ms) from SRS history.
 * Includes words with reps > 0 or a recorded last_review so recently learned words
 * across either study direction can be prioritized as high-retention distractors.
 */
function buildRecentlyLearnedMap(srsMap?: Record<string, SrsStateRecord>): Map<string, number> {
  const recency = new Map<string, number>();
  if (!srsMap) return recency;

  for (const record of Object.values(srsMap)) {
    if (!record || (record.reps <= 0 && !record.last_review)) continue;
    const ts = record.last_review ? Date.parse(record.last_review) : 1;
    const safeTs = Number.isNaN(ts) ? 1 : ts;
    const prev = recency.get(record.senseId) ?? -1;
    if (safeTs > prev) {
      recency.set(record.senseId, safeTs);
    }
  }
  return recency;
}

/**
 * Generates 4 multiple-choice options with strict same-POS and same-CEFR-level distractors:
 * 1. Primary: Recently learned words with the EXACT same part of speech and EXACT same CEFR/JLPT level.
 * 2. Secondary: Lexicon words with the EXACT same part of speech and EXACT same CEFR/JLPT level.
 * 3. Graceful sparse fallback: Same POS (±1 level -> any level) -> Same level -> any remaining eligible card.
 * Strictly excludes duplicate spellings, identical translations, and multiple valid answers.
 */
export function buildMultipleChoiceOptions(
  target: StudyCard,
  pool: StudyCard[],
  rng: () => number = Math.random,
  srsMap?: Record<string, SrsStateRecord>,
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

  const recentlyLearnedMap = buildRecentlyLearnedMap(srsMap);

  const samePosExactLevel = eligible.filter(
    (c) => c.partOfSpeech === target.partOfSpeech && isExactSameLevel(c, target),
  );

  // Tier 1: Recently learned words matching EXACT same POS and EXACT same CEFR/JLPT level
  const recentlyLearnedExact = samePosExactLevel
    .filter((c) => recentlyLearnedMap.has(c.senseId))
    .sort((a, b) => (recentlyLearnedMap.get(b.senseId) ?? 0) - (recentlyLearnedMap.get(a.senseId) ?? 0));

  // Take the freshest recently-learned window and gently shuffle so decoys stay varied while staying recent
  const recentFreshWindow =
    recentlyLearnedExact.length > 6
      ? [
          ...shuffleArray(recentlyLearnedExact.slice(0, 12), rng),
          ...shuffleArray(recentlyLearnedExact.slice(12, 36), rng),
        ]
      : shuffleArray(recentlyLearnedExact, rng);

  // Tier 2: Full course pool matching EXACT same POS and EXACT same CEFR/JLPT level
  const exactPoolNonRecent = sampleArray(
    samePosExactLevel.filter((c) => !recentlyLearnedMap.has(c.senseId)),
    36,
    rng,
  );

  // Tier 3 (Sparse fallbacks only when <3 exact POS + level candidates exist)
  const samePosNearLevel = sampleArray(
    eligible.filter(
      (c) =>
        c.partOfSpeech === target.partOfSpeech &&
        !isExactSameLevel(c, target) &&
        levelDistance(c, target) <= 1,
    ),
    24,
    rng,
  );

  const samePosAnyLevel = sampleArray(
    eligible.filter(
      (c) => c.partOfSpeech === target.partOfSpeech && levelDistance(c, target) > 1,
    ),
    24,
    rng,
  );

  const sameLevelAnyPos = sampleArray(
    eligible.filter(
      (c) => c.partOfSpeech !== target.partOfSpeech && isExactSameLevel(c, target),
    ),
    24,
    rng,
  );

  const fallbackPool = sampleArray(eligible, 32, rng);

  const chosen: StudyCard[] = [];
  const chosenIds = new Set<string>();

  const tryPick = (list: StudyCard[], allowRecentlyShown: boolean) => {
    for (const item of list) {
      if (chosen.length >= 3) break;
      if (chosenIds.has(item.senseId)) continue;
      if (!allowRecentlyShown && recentDistractors.includes(item.senseId)) continue;
      const tNorm = normalize(item.correctTranslation);
      const pNorm = normalize(item.promptWord);
      if (seenTranslations.has(tNorm) || seenPrompts.has(pNorm)) continue;
      seenTranslations.add(tNorm);
      seenPrompts.add(pNorm);
      chosenIds.add(item.senseId);
      chosen.push(item);
    }
  };

  // Strict priority cascade:
  // 1) Recently learned same POS + same level (prefer not shown on immediately prior turn, then allow)
  tryPick(recentFreshWindow, false);
  tryPick(recentFreshWindow, true);
  // 2) Same POS + same level from course lexicon
  tryPick(exactPoolNonRecent, false);
  tryPick(exactPoolNonRecent, true);
  // 3) Graceful fallbacks if a tiny deck or sparse POS/level slice has <3 matches
  tryPick(samePosNearLevel, false);
  tryPick(samePosNearLevel, true);
  tryPick(samePosAnyLevel, false);
  tryPick(samePosAnyLevel, true);
  tryPick(sameLevelAnyPos, false);
  tryPick(sameLevelAnyPos, true);
  tryPick(fallbackPool, false);
  tryPick(fallbackPool, true);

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
