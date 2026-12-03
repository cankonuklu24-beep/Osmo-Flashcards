/**
 * Builds one short study session (~5–8 minutes) from three ingredients:
 *  A. scheduled revisions (due cards, most urgent first)
 *  B. a few new words, taken set by set from the curriculum
 *  C. weak-word practice (cards the learner keeps missing)
 *
 * Order: 2–3 easy reviews to warm up → first new words → mixed reviews/weak words →
 * more new words → the rest, with weak words spread out (never back to back).
 * The session has a fixed length, so there is always a clear stopping point; a large
 * overdue backlog is worked through over several sessions instead of all at once.
 */
import type { SrsStateRecord, StudyCard } from '../types/vocab';
import {
  buildCurriculum,
  cardTypable,
  developingShare,
  emptyCounts,
  isWeak,
  masteryStage,
  priorityScore,
  UNLOCK_THRESHOLD,
  weaknessScore,
  type Curriculum,
  type StageCounts,
} from './mastery';
import { isScriptLevel } from './scriptCourses';

export interface PlanOptions {
  sessionLimit: number;
  /** Max new words in this session (daily-goal driven). */
  maxNew?: number;
  now?: number;
  rng?: () => number;
  curriculum?: Curriculum;
}

export type PlannedKind = 'review' | 'weak' | 'new' | 'extra';

export interface PlannedCard {
  card: StudyCard;
  kind: PlannedKind;
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Picks new cards set by set; a set opens once ~80% of the previous one is DEVELOPING. */
export function pickNewCards(
  candidates: StudyCard[],
  srsMap: Record<string, SrsStateRecord>,
  direction: string,
  count: number,
  curriculum: Curriculum,
  rng: () => number,
): StudyCard[] {
  if (count <= 0) return [];
  const byId = new Map(candidates.map((c) => [c.senseId, c]));
  const picked: StudyCard[] = [];

  // Reading courses go strictly step by step: no words to sound out before the letters are
  // familiar. (Ordinary levels each keep their first set open, so any level can be started.)
  let stageOpen = true;
  for (const level of curriculum.levels) {
    const staged = isScriptLevel(level.level);
    if (staged) {
      if (!stageOpen) continue;
      let total = 0;
      let familiar = 0;
      for (const chapter of level.chapters) {
        for (const set of chapter.sets) {
          for (const id of set.senseIds) {
            const card = byId.get(id);
            if (!card) continue;
            total++;
            const stage = masteryStage(srsMap[`${direction}:${id}`], cardTypable(card));
            if (stage !== 'new' && stage !== 'introduced') familiar++;
          }
        }
      }
      stageOpen = total === 0 || familiar / total >= UNLOCK_THRESHOLD;
    }
    let prevShare = 1;
    levelLoop: for (const chapter of level.chapters) {
      for (const set of chapter.sets) {
        const counts: StageCounts = emptyCounts();
        const fresh: StudyCard[] = [];
        for (const id of set.senseIds) {
          const card = byId.get(id);
          if (!card) continue;
          const st = srsMap[`${direction}:${id}`];
          counts.total++;
          const stage = masteryStage(st, cardTypable(card));
          if (stage === 'new') fresh.push(card);
          else if (stage === 'introduced') counts.introduced++;
          else counts.developing++; // developing or better — only the share matters here
        }
        const unlocked = set.indexInLevel === 0 || prevShare >= UNLOCK_THRESHOLD;
        if (!unlocked) break levelLoop; // this set and the rest of the level stay locked
        prevShare = developingShare(counts);
        if (fresh.length) {
          // Keep the set's topic-spread order but vary it a little between sessions
          const window = shuffle(fresh.slice(0, Math.max(6, count * 2)), rng);
          for (const c of window) {
            if (picked.length >= count) return picked;
            picked.push(c);
          }
        }
        if (picked.length >= count) return picked;
      }
    }
    // Each level's first set is always open, so switching level (or "All levels") still gets new words
  }
  return picked;
}

/** Places items of `b` evenly among `a`, keeping both orders. */
function interleave<T>(a: T[], b: T[]): T[] {
  if (!b.length) return [...a];
  if (!a.length) return [...b];
  const out: T[] = [];
  const step = (a.length + b.length) / b.length;
  let bi = 0;
  let ai = 0;
  for (let i = 0; i < a.length + b.length; i++) {
    const wantB = bi < b.length && i >= Math.round(bi * step + step / 2) - 1;
    if ((wantB || ai >= a.length) && bi < b.length) out.push(b[bi++]);
    else out.push(a[ai++]);
  }
  return out;
}

export function planSession(
  candidates: StudyCard[],
  srsMap: Record<string, SrsStateRecord>,
  direction: string,
  options: PlanOptions,
): PlannedCard[] {
  const now = options.now ?? Date.now();
  const rng = options.rng ?? Math.random;
  const limit = Math.max(1, options.sessionLimit);
  const curriculum = options.curriculum ?? buildCurriculum(candidates);

  const due: { card: StudyCard; state: SrsStateRecord; prio: number; weak: boolean }[] = [];
  const failedNotDue: { card: StudyCard; state: SrsStateRecord }[] = [];
  const future: { card: StudyCard; state: SrsStateRecord }[] = [];

  for (const card of candidates) {
    const state = srsMap[`${direction}:${card.senseId}`];
    if (!state) continue;
    const dueAt = new Date(state.due).getTime();
    if (dueAt <= now) {
      due.push({ card, state, prio: priorityScore(state, now), weak: isWeak(state) });
    } else if ((state.recent ?? '').endsWith('x') && state.last_review && now - new Date(state.last_review).getTime() > 3_600_000) {
      failedNotDue.push({ card, state });
    } else {
      future.push({ card, state });
    }
  }

  // Quotas: ~55% revisions, ~20% weak practice, ~25% new (all flexible)
  const newTarget = Math.min(options.maxNew ?? 10, Math.max(1, Math.round(limit * 0.25)));
  const weakTarget = Math.max(1, Math.round(limit * 0.2));

  due.sort((a, b) => b.prio - a.prio);
  const weakPool = [
    ...due.filter((d) => d.weak),
    ...failedNotDue.sort((a, b) => weaknessScore(b.state) - weaknessScore(a.state)).map((f) => ({ ...f, prio: 0, weak: true })),
  ];
  const reviewPool = due.filter((d) => !d.weak);

  const used = new Set<string>();
  const take = <T extends { card: StudyCard }>(pool: T[], n: number): T[] => {
    const out: T[] = [];
    for (const p of pool) {
      if (out.length >= n) break;
      if (used.has(p.card.senseId)) continue;
      used.add(p.card.senseId);
      out.push(p);
    }
    return out;
  };

  let weak = take(weakPool, weakTarget);
  let newCards = pickNewCards(candidates, srsMap, direction, newTarget, curriculum, rng).filter((c) => {
    if (used.has(c.senseId)) return false;
    used.add(c.senseId);
    return true;
  });
  let reviews = take(reviewPool, limit - weak.length - newCards.length);

  // Fill gaps: more reviews → more weak → more new (still capped by maxNew) → upcoming cards
  let missing = limit - weak.length - newCards.length - reviews.length;
  if (missing > 0) {
    weak = [...weak, ...take(weakPool, missing)];
    missing = limit - weak.length - newCards.length - reviews.length;
  }
  if (missing > 0) {
    const cap = Math.max(0, (options.maxNew ?? limit) - newCards.length);
    const more = pickNewCards(candidates, srsMap, direction, newCards.length + Math.min(missing, cap), curriculum, rng)
      .filter((c) => !used.has(c.senseId));
    for (const c of more.slice(0, Math.min(missing, cap))) {
      used.add(c.senseId);
      newCards.push(c);
    }
    missing = limit - weak.length - newCards.length - reviews.length;
  }
  let extras: StudyCard[] = [];
  if (missing > 0) {
    // Nothing due and no new words left: light practice with the cards due soonest
    const upcoming = [...future, ...failedNotDue].sort(
      (a, b) => new Date(a.state.due).getTime() - new Date(b.state.due).getTime(),
    );
    extras = take(upcoming, missing).map((u) => u.card);
  }

  // --- Sequence ---
  // Warm-up: 2–3 strongest due reviews
  const byStrength = [...reviews].sort((a, b) => weaknessScore(a.state) - weaknessScore(b.state));
  const warmCount = Math.min(byStrength.length, reviews.length >= 6 ? 3 : 2);
  const warm = byStrength.slice(0, warmCount);
  const warmIds = new Set(warm.map((w) => w.card.senseId));
  const restReviews = shuffle(reviews.filter((r) => !warmIds.has(r.card.senseId)), rng);

  const firstNew = newCards.slice(0, Math.ceil(newCards.length / 2));
  const secondNew = newCards.slice(firstNew.length);

  const mixed: PlannedCard[] = interleave<PlannedCard>(
    [
      ...restReviews.map((r) => ({ card: r.card, kind: 'review' as const })),
      ...extras.map((c) => ({ card: c, kind: 'extra' as const })),
    ],
    weak.map((w) => ({ card: w.card, kind: 'weak' as const })),
  );
  const mid = Math.ceil(mixed.length / 2);

  return [
    ...warm.map((w) => ({ card: w.card, kind: 'review' as const })),
    ...firstNew.map((c) => ({ card: c, kind: 'new' as const })),
    ...mixed.slice(0, mid),
    ...secondNew.map((c) => ({ card: c, kind: 'new' as const })),
    ...mixed.slice(mid),
  ].slice(0, limit);
}
