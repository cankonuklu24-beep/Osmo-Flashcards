import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card,
} from 'ts-fsrs';
import type { SrsStateRecord, StudyDirection } from '../types/vocab';

const scheduler = fsrs(
  generatorParameters({
    enable_fuzz: true,
    maximum_interval: 365,
    request_retention: 0.9,
  }),
);

export function createInitialSrsState(senseId: string, direction: StudyDirection): SrsStateRecord {
  const empty = createEmptyCard(new Date());
  return {
    senseId,
    direction,
    stability: empty.stability,
    difficulty: empty.difficulty,
    elapsed_days: 0,
    scheduled_days: empty.scheduled_days,
    reps: empty.reps,
    lapses: empty.lapses,
    state: empty.state,
    learning_steps: empty.learning_steps,
    last_review: null,
    due: empty.due.toISOString(),
    first_correct_awarded: false,
  };
}

function toFsrsCard(state: SrsStateRecord): Card {
  const base = createEmptyCard(new Date());
  return {
    ...base,
    due: new Date(state.due),
    stability: state.stability,
    difficulty: state.difficulty,
    scheduled_days: state.scheduled_days,
    reps: state.reps,
    lapses: state.lapses,
    state: state.state as State,
    learning_steps: state.learning_steps ?? 0,
    last_review: state.last_review ? new Date(state.last_review) : undefined,
  };
}

/**
 * Evaluates a binary vocabulary outcome (correct / incorrect) using FSRS.
 * - Incorrect answers use Rating.Again (short interval, higher lapse count)
 * - Correct answers use Rating.Good (progressively longer interval)
 */
export function scheduleSrsOutcome(
  current: SrsStateRecord | undefined,
  senseId: string,
  direction: StudyDirection,
  isCorrect: boolean,
  now: Date = new Date(),
  isRetryInSession = false,
): SrsStateRecord {
  const base = current ?? createInitialSrsState(senseId, direction);
  const card = toFsrsCard(base);
  const rating = isCorrect ? Rating.Good : Rating.Again;
  const scheduled = scheduler.next(card, now, rating);
  const nextCard = scheduled.card;
  const elapsedDays = base.last_review
    ? Math.max(0, Math.floor((now.getTime() - new Date(base.last_review).getTime()) / 86400000))
    : 0;

  return {
    senseId,
    direction,
    stability: Number(nextCard.stability.toFixed(4)),
    difficulty: Number(nextCard.difficulty.toFixed(4)),
    elapsed_days: elapsedDays,
    scheduled_days: nextCard.scheduled_days,
    reps: nextCard.reps,
    lapses: nextCard.lapses,
    state: nextCard.state,
    learning_steps: nextCard.learning_steps,
    last_review: now.toISOString(),
    due: nextCard.due.toISOString(),
    first_correct_awarded: base.first_correct_awarded || (isCorrect && !isRetryInSession),
  };
}

export function isCardDue(state: SrsStateRecord | undefined, now: Date = new Date()): boolean {
  if (!state) return true;
  return new Date(state.due).getTime() <= now.getTime();
}

export function formatIntervalLabel(dueIso: string, lang: 'en' | 'tr' = 'en', now: Date = new Date()): string {
  const diffMs = Math.max(0, new Date(dueIso).getTime() - now.getTime());
  const mins = Math.round(diffMs / 60000);
  if (mins < 60) {
    const val = Math.max(1, mins);
    return lang === 'tr' ? `${val} dk sonra` : `In ${val} min`;
  }
  const hours = Math.round(mins / 60);
  if (hours < 24) {
    return lang === 'tr' ? `${hours} sa sonra` : `In ${hours} hr`;
  }
  const days = Math.round(hours / 24);
  if (lang === 'tr') return `${days} gün sonra`;
  return days === 1 ? 'In 1 day' : `In ${days} days`;
}
