import type { DailyGoalOption, LeagueTier } from '../types/vocab';

export const UNLIMITED_STREAK_THRESHOLD = 10;
export const COMBO_BLUE_THRESHOLD = 10; // More than 10 combos (11+) turns the combo bar blue

export function getComboMultiplier(comboCount: number): number {
  if (comboCount >= 10) return 2;
  if (comboCount >= 5) return 1.5;
  return 1;
}

export function isComboBlueOverdrive(comboCount: number): boolean {
  return comboCount > COMBO_BLUE_THRESHOLD;
}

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
  comboCount?: number;
}

export interface XpAwardResult {
  baseAnswerXp: number;
  comboMultiplier: number;
  answerXp: number;
  dailyGoalBonusXp: number;
  totalXpAwarded: number;
  goalCompleted: boolean;
}

/**
 * Deterministic XP computation enforcing anti-farming guardrails + Combo Multiplier:
 * - Retries after an incorrect answer in the same session earn 0 XP.
 * - Repeating the same word on the same calendar day earns 0 XP.
 * - First-time mastery of a sense in a direction earns 15 base XP.
 * - Spaced review on a later day earns 5 base XP.
 * - Combo Multiplier scales eligible answer XP: 1.5x at 5+ combos, 2x at 10+ combos.
 * - Completing daily target (or 10 unique words in Unlimited mode) earns +25 XP once per day.
 */
export function evaluateAnswerXp(input: XpAwardInput): XpAwardResult {
  let baseAnswerXp = 0;

  if (input.isCorrect && !input.isRetryInSession && !input.alreadyAwardedTodayForSense) {
    baseAnswerXp = input.wasPreviouslyCorrect ? 5 : 15;
  }

  const comboMultiplier = input.isCorrect ? getComboMultiplier(input.comboCount ?? 0) : 1;
  const answerXp = Math.round(baseAnswerXp * comboMultiplier);

  const threshold = getStreakRequirement(input.dailyGoal);
  const goalCompleted = input.uniqueWordsTodayAfter >= threshold;
  const dailyGoalBonusXp =
    goalCompleted && !input.dailyGoalBonusAlreadyAwarded ? 25 : 0;

  return {
    baseAnswerXp,
    comboMultiplier,
    answerXp,
    dailyGoalBonusXp,
    totalXpAwarded: answerXp + dailyGoalBonusXp,
    goalCompleted,
  };
}
