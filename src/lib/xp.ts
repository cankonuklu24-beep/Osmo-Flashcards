import type { DailyGoalOption, LeagueTier } from '../types/vocab';

export const UNLIMITED_STREAK_THRESHOLD = 10;

export function calculateLevelFromXp(xp: number): number {
  const safeXp = Math.max(0, Math.floor(xp));
  return Math.floor(Math.sqrt(safeXp / 100)) + 1;
}

export function xpBoundsForLevel(level: number): { currentFloor: number; nextThreshold: number } {
  const safeLevel = Math.max(1, level);
  const currentFloor = Math.pow(safeLevel - 1, 2) * 100;
  const nextThreshold = Math.pow(safeLevel, 2) * 100;
  return { currentFloor, nextThreshold };
}

export function computeLeagueTier(xp: number): LeagueTier {
  if (xp >= 2500) return 'diamond';
  if (xp >= 1000) return 'gold';
  if (xp >= 300) return 'silver';
  return 'bronze';
}

export function getStreakRequirement(dailyGoal: DailyGoalOption): number {
  return dailyGoal === 0 ? UNLIMITED_STREAK_THRESHOLD : dailyGoal;
}

export interface XpAwardInput {
  isCorrect: boolean;
  isRetryInSession: boolean;
  wasPreviouslyCorrect: boolean;
  alreadyAwardedTodayForSense: boolean;
  uniqueWordsTodayAfter: number;
  dailyGoal: DailyGoalOption;
  dailyGoalBonusAlreadyAwarded: boolean;
}

export interface XpAwardResult {
  answerXp: number;
  dailyGoalBonusXp: number;
  totalXpAwarded: number;
  goalCompleted: boolean;
}

/**
 * Deterministic XP computation enforcing anti-farming guardrails:
 * - Retries after an incorrect answer in the same session earn 0 XP.
 * - Repeating the same word on the same calendar day earns 0 XP.
 * - First-time mastery of a sense in a direction earns 15 XP.
 * - Spaced review on a later day earns 5 XP.
 * - Completing daily target (or 10 unique words in Unlimited mode) earns +25 XP once per day.
 */
export function evaluateAnswerXp(input: XpAwardInput): XpAwardResult {
  let answerXp = 0;

  if (input.isCorrect && !input.isRetryInSession && !input.alreadyAwardedTodayForSense) {
    answerXp = input.wasPreviouslyCorrect ? 5 : 15;
  }

  const threshold = getStreakRequirement(input.dailyGoal);
  const goalCompleted = input.uniqueWordsTodayAfter >= threshold;
  const dailyGoalBonusXp =
    goalCompleted && !input.dailyGoalBonusAlreadyAwarded ? 25 : 0;

  return {
    answerXp,
    dailyGoalBonusXp,
    totalXpAwarded: answerXp + dailyGoalBonusXp,
    goalCompleted,
  };
}
