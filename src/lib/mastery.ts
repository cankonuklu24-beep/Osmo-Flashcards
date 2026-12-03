/**
 * Learning-state helpers that sit on top of FSRS:
 * answer history, mastery stages, weakness/priority scores, question-mode choice
 * and the Level → Chapter (~100 words) → Set (~20 words) curriculum.
 *
 * Everything here is pure (no storage, no React) so it can be unit-tested.
 */
import type { MasteryStage, QuestionMode, SrsStateRecord, StudyCard } from '../types/vocab';
import { isTypable } from './answerCheck';

const DAY_MS = 86_400_000;
const RECENT_LEN = 12;
const SUCCESS_DAYS_KEPT = 8;

export function localDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// ---------------------------------------------------------------------------
// Answer history
// ---------------------------------------------------------------------------

export interface AnswerInfo {
  isCorrect: boolean;
  /** 'typed' only for an exact typed answer; near misses count as 'choice'. */
  credit: QuestionMode;
  isRetry: boolean;
  now: Date;
  isNewCard: boolean;
}

/** Copies the learning history from `prev` onto the freshly scheduled `next` and adds this answer. */
export function recordAnswerStats(prev: SrsStateRecord, next: SrsStateRecord, a: AnswerInfo): SrsStateRecord {
  const nowIso = a.now.toISOString();
  const out: SrsStateRecord = {
    ...next,
    first_seen: prev.first_seen ?? (a.isNewCard ? nowIso : prev.last_review ?? nowIso),
    typed_correct: prev.typed_correct ?? 0,
    choice_correct: prev.choice_correct ?? 0,
    wrong_count: prev.wrong_count ?? 0,
    streak: prev.streak ?? 0,
    recent: prev.recent ?? '',
    success_days: [...(prev.success_days ?? [])],
    best_gap_days: prev.best_gap_days ?? 0,
  };

  if (a.isCorrect) {
    if (a.credit === 'typed') out.typed_correct! += 1;
    else out.choice_correct! += 1;
  } else {
    out.wrong_count! += 1;
  }
  out.recent = (out.recent + (a.isCorrect ? (a.credit === 'typed' ? 'T' : 'C') : 'x')).slice(-RECENT_LEN);

  if (!a.isCorrect) out.streak = 0;
  else if (!a.isRetry) out.streak! += 1;

  if (a.isCorrect && !a.isRetry) {
    const day = localDayKey(a.now);
    if (!out.success_days!.includes(day)) {
      out.success_days = [...out.success_days!, day].sort().slice(-SUCCESS_DAYS_KEPT);
    }
    if (prev.last_review) {
      const gap = (a.now.getTime() - new Date(prev.last_review).getTime()) / DAY_MS;
      if (gap > out.best_gap_days!) out.best_gap_days = Number(gap.toFixed(2));
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Mastery stages
// ---------------------------------------------------------------------------

export const STAGE_ORDER: MasteryStage[] = ['new', 'introduced', 'developing', 'familiar', 'secure', 'mastered'];

export function stageRank(stage: MasteryStage): number {
  return STAGE_ORDER.indexOf(stage);
}

export const STAGE_LABELS: Record<MasteryStage, { en: string; tr: string }> = {
  new: { en: 'New', tr: 'Yeni' },
  introduced: { en: 'Introduced', tr: 'Tanıştı' },
  developing: { en: 'Developing', tr: 'Gelişiyor' },
  familiar: { en: 'Familiar', tr: 'Tanıdık' },
  secure: { en: 'Secure', tr: 'Kalıcı' },
  mastered: { en: 'Long-term', tr: 'Uzun vadeli' },
};

/**
 * NEW        – never studied
 * INTRODUCED – seen, but never answered right yet (or the last answer was wrong and
 *              it has never been right)
 * DEVELOPING – answered right at least once
 * FAMILIAR   – right on 2+ different days, including at least one typed answer
 * SECURE     – right on 3+ different days, including typed recall, and once after a 7+ day gap
 * MASTERED   – secure, and right again after a 21+ day gap
 *
 * Cards that can't be typed (Japanese script answers, long definitions) skip the typed
 * requirement but need one extra successful day instead.
 * A card whose most recent answer was wrong is held at DEVELOPING until it is right again.
 */
export function masteryStage(state: SrsStateRecord | undefined, typable: boolean): MasteryStage {
  if (!state) return 'new';
  const typed = state.typed_correct ?? 0;
  const choice = state.choice_correct ?? 0;
  const everRight = typed + choice > 0 || state.first_correct_awarded;
  if (!everRight) return 'introduced';

  const recent = state.recent ?? '';
  if (recent.endsWith('x')) return 'developing';

  const days = state.success_days?.length ?? 0;
  const gap = state.best_gap_days ?? 0;
  const typedOk = !typable || typed > 0;
  const extraDay = typable ? 0 : 1;

  if (typedOk && days >= 3 + extraDay && gap >= 7) {
    return gap >= 21 && days >= 4 + extraDay ? 'mastered' : 'secure';
  }
  if (typedOk && days >= 2 + extraDay) return 'familiar';
  return 'developing';
}

export function isSecure(stage: MasteryStage): boolean {
  return stage === 'secure' || stage === 'mastered';
}

/** Whether a card's answer can be typed (cached per answer string). */
const typableCache = new Map<string, boolean>();
export function cardTypable(card: Pick<StudyCard, 'correctTranslation' | 'targetLanguage'>): boolean {
  if (card.targetLanguage === 'ja') return false;
  const key = card.correctTranslation;
  let v = typableCache.get(key);
  if (v === undefined) {
    v = isTypable(key);
    if (typableCache.size > 50_000) typableCache.clear();
    typableCache.set(key, v);
  }
  return v;
}

// ---------------------------------------------------------------------------
// Weakness & priority
// ---------------------------------------------------------------------------

/** 0..1 — how shaky this card is for this learner. */
export function weaknessScore(state: SrsStateRecord | undefined): number {
  if (!state) return 0;
  const recent = (state.recent ?? '').slice(-8);
  const errorRate = recent.length
    ? recent.split('').filter((c) => c === 'x').length / recent.length
    : state.reps > 0
      ? Math.min(1, state.lapses / state.reps)
      : 0;
  const lapses = Math.min(1, state.lapses / 4);
  const difficulty = Math.min(1, Math.max(0, (state.difficulty - 1) / 9));
  return 0.5 * errorRate + 0.25 * lapses + 0.25 * difficulty;
}

/** 0..1 — how far past its review date a card is, relative to its interval. */
export function overdueRatio(state: SrsStateRecord | undefined, now: number): number {
  if (!state) return 0;
  const due = new Date(state.due).getTime();
  if (due > now) return 0;
  const overdueDays = (now - due) / DAY_MS;
  return Math.min(1, overdueDays / Math.max(1, state.scheduled_days || 1));
}

export function priorityScore(state: SrsStateRecord | undefined, now: number): number {
  return 0.6 * weaknessScore(state) + 0.4 * overdueRatio(state, now);
}

export function isWeak(state: SrsStateRecord | undefined): boolean {
  if (!state) return false;
  return (state.recent ?? '').endsWith('x') || weaknessScore(state) >= 0.4;
}

// ---------------------------------------------------------------------------
// Question mode (multiple choice vs typed)
// ---------------------------------------------------------------------------

export interface ModeContext {
  /** Modes of the previous questions in this session, oldest first. */
  previousModes: QuestionMode[];
  /** Typed answers in this session so far. */
  typedAsked: number;
  typedRight: number;
  isRetry: boolean;
}

/**
 * Mostly multiple choice, with typed recall for words the learner already got right:
 * ~30% typed overall, more for cards that have only ever been recognised, fewer when the
 * learner is struggling with typing today. Never the same mode 3 times in a row
 * (unless the card can't be typed).
 */
export function pickQuestionMode(
  card: StudyCard,
  state: SrsStateRecord | undefined,
  ctx: ModeContext,
  rng: () => number = Math.random,
): QuestionMode {
  if (ctx.isRetry || !cardTypable(card)) return 'choice';
  const everRight = Boolean(state && ((state.typed_correct ?? 0) + (state.choice_correct ?? 0) > 0 || state.first_correct_awarded));
  if (!everRight) return 'choice';

  const last2 = ctx.previousModes.slice(-2);
  if (last2.length === 2 && last2[0] === last2[1]) return last2[0] === 'choice' ? 'typed' : 'choice';

  let p = 0.3;
  if ((state?.typed_correct ?? 0) === 0) p = 0.5; // recognised but never recalled
  if (ctx.typedAsked >= 4) {
    const acc = ctx.typedRight / ctx.typedAsked;
    if (acc < 0.5) p *= 0.6;
    else if (acc > 0.85) p = Math.min(0.55, p + 0.1);
  }
  return rng() < p ? 'typed' : 'choice';
}

// ---------------------------------------------------------------------------
// Curriculum: Level → Chapter (~100) → Set (~20)
// ---------------------------------------------------------------------------

export const LEVEL_SEQUENCE = [
  // reading courses: letters, then words to sound out, then a first vocabulary
  'Hiragana', 'Katakana', 'Letters', 'Sounds', 'Reading', 'First words', 'Ancient Greek',
  'A1', 'A2', 'B1', 'B2', 'C1', 'C2',
  'JLPT N5', 'JLPT N4', 'JLPT N3', 'JLPT N2', 'JLPT N1',
  'TOPIK 1', 'TOPIK 2', 'TOPIK 3', 'TOPIK 4', 'TOPIK 5', 'TOPIK 6',
  'HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5', 'HSK 6',
  'Foundations', 'Intermediate', 'Advanced',
];

export function levelOf(card: StudyCard): string {
  return card.cefrLevel ?? card.jlptLevel ?? (card.levelLabel && card.levelLabel !== 'Unassigned' ? card.levelLabel : 'General');
}

export interface CurriculumSet {
  id: string; // "A1/1/1"
  level: string;
  chapter: number; // 1-based within the level
  set: number; // 1-based within the chapter
  /** Position of this set within its level (0-based), for unlocking. */
  indexInLevel: number;
  senseIds: string[];
}

export interface CurriculumChapter {
  level: string;
  chapter: number;
  sets: CurriculumSet[];
}

export interface CurriculumLevel {
  level: string;
  total: number;
  chapters: CurriculumChapter[];
}

export interface Curriculum {
  levels: CurriculumLevel[];
  setOf: Map<string, CurriculumSet>;
  /** Global teaching order of each card. */
  order: Map<string, number>;
}

export const SET_SIZE = 20;
export const SETS_PER_CHAPTER = 5;

function splitEvenly<T>(items: T[], target: number): T[][] {
  if (items.length === 0) return [];
  const parts = Math.max(1, Math.round(items.length / target));
  const out: T[][] = [];
  const base = Math.floor(items.length / parts);
  let extra = items.length % parts;
  let i = 0;
  for (let p = 0; p < parts; p++) {
    const size = base + (extra > 0 ? 1 : 0);
    if (extra > 0) extra--;
    out.push(items.slice(i, i + size));
    i += size;
  }
  return out;
}

/** Spreads cards of the same topic apart inside a set, so near-synonyms don't arrive together. */
function spreadTopics(cards: StudyCard[]): StudyCard[] {
  const byTopic = new Map<string, StudyCard[]>();
  for (const c of cards) {
    const k = c.semanticDomain || '';
    if (!byTopic.has(k)) byTopic.set(k, []);
    byTopic.get(k)!.push(c);
  }
  const queues = Array.from(byTopic.values());
  const out: StudyCard[] = [];
  while (out.length < cards.length) {
    for (const q of queues) {
      const c = q.shift();
      if (c) out.push(c);
    }
  }
  return out;
}

/**
 * Splits cards into Level → Chapter → Set. Common words (low frequency rank) come first
 * within each level. The split adapts to the real number of words per level.
 */
export function buildCurriculum(cards: StudyCard[]): Curriculum {
  const byLevel = new Map<string, { card: StudyCard; idx: number }[]>();
  cards.forEach((card, idx) => {
    const lvl = levelOf(card);
    if (!byLevel.has(lvl)) byLevel.set(lvl, []);
    byLevel.get(lvl)!.push({ card, idx });
  });

  const levelNames = Array.from(byLevel.keys()).sort((a, b) => {
    const ia = LEVEL_SEQUENCE.indexOf(a);
    const ib = LEVEL_SEQUENCE.indexOf(b);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b);
  });

  const levels: CurriculumLevel[] = [];
  const setOf = new Map<string, CurriculumSet>();
  const order = new Map<string, number>();
  let pos = 0;

  for (const level of levelNames) {
    const items = byLevel.get(level)!;
    items.sort(
      (a, b) =>
        (a.card.frequencyRank ?? Number.MAX_SAFE_INTEGER) - (b.card.frequencyRank ?? Number.MAX_SAFE_INTEGER) ||
        a.idx - b.idx,
    );
    const sets = splitEvenly(items.map((i) => i.card), SET_SIZE);
    const chapterGroups = splitEvenly(sets, SETS_PER_CHAPTER);
    const chapters: CurriculumChapter[] = [];
    let indexInLevel = 0;
    chapterGroups.forEach((group, ci) => {
      const chapterSets: CurriculumSet[] = group.map((setCards, si) => {
        const ordered = spreadTopics(setCards);
        const s: CurriculumSet = {
          id: `${level}/${ci + 1}/${si + 1}`,
          level,
          chapter: ci + 1,
          set: si + 1,
          indexInLevel: indexInLevel++,
          senseIds: ordered.map((c) => c.senseId),
        };
        for (const c of ordered) {
          setOf.set(c.senseId, s);
          order.set(c.senseId, pos++);
        }
        return s;
      });
      chapters.push({ level, chapter: ci + 1, sets: chapterSets });
    });
    levels.push({ level, total: items.length, chapters });
  }
  return { levels, setOf, order };
}

export function formatSetLabel(s: Pick<CurriculumSet, 'level' | 'chapter' | 'set'>, lang: 'en' | 'tr' = 'en'): string {
  const ch = String(s.chapter).padStart(2, '0');
  const st = String(s.set).padStart(2, '0');
  return lang === 'tr' ? `${s.level} › Bölüm ${ch} › Set ${st}` : `${s.level} › Chapter ${ch} › Set ${st}`;
}

/** A set unlocks once ~80% of the previous set (same level) is at least DEVELOPING. */
export const UNLOCK_THRESHOLD = 0.8;

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

export interface StageCounts {
  total: number;
  new: number;
  introduced: number;
  developing: number;
  familiar: number;
  secure: number; // secure + mastered
  mastered: number;
}

export function emptyCounts(): StageCounts {
  return { total: 0, new: 0, introduced: 0, developing: 0, familiar: 0, secure: 0, mastered: 0 };
}

function addStage(c: StageCounts, stage: MasteryStage) {
  c.total++;
  if (stage === 'mastered') {
    c.mastered++;
    c.secure++;
  } else {
    c[stage]++;
  }
}

/** Share of cards at DEVELOPING or better. */
export function developingShare(c: StageCounts): number {
  if (c.total === 0) return 0;
  return (c.developing + c.familiar + c.secure) / c.total;
}

export function securePct(c: StageCounts): number {
  return c.total === 0 ? 0 : (c.secure / c.total) * 100;
}

export interface SetProgress {
  set: CurriculumSet;
  counts: StageCounts;
  unlocked: boolean;
}

export interface ChapterProgress {
  chapter: CurriculumChapter;
  counts: StageCounts;
  sets: SetProgress[];
}

export interface LevelProgress {
  level: string;
  counts: StageCounts;
  chapters: ChapterProgress[];
  /** First set that isn't ≥80% developing yet (where the learner is now). */
  currentSet: SetProgress | null;
}

export function computeProgress(
  curriculum: Curriculum,
  cardsById: Map<string, StudyCard>,
  srsMap: Record<string, SrsStateRecord>,
  direction: string,
): LevelProgress[] {
  return curriculum.levels.map((lvl) => {
    const levelCounts = emptyCounts();
    let prevShare = 1;
    let currentSet: SetProgress | null = null;
    const chapters = lvl.chapters.map((ch) => {
      const chCounts = emptyCounts();
      const sets = ch.sets.map((s) => {
        const counts = emptyCounts();
        for (const id of s.senseIds) {
          const card = cardsById.get(id);
          const st = srsMap[`${direction}:${id}`];
          const stage = masteryStage(st, card ? cardTypable(card) : false);
          addStage(counts, stage);
          addStage(chCounts, stage);
          addStage(levelCounts, stage);
        }
        const unlocked = s.indexInLevel === 0 || prevShare >= UNLOCK_THRESHOLD;
        prevShare = developingShare(counts);
        const sp: SetProgress = { set: s, counts, unlocked };
        if (!currentSet && unlocked && prevShare < UNLOCK_THRESHOLD) currentSet = sp;
        return sp;
      });
      return { chapter: ch, counts: chCounts, sets };
    });
    return { level: lvl.level, counts: levelCounts, chapters, currentSet };
  });
}

/** Next round-number milestone for the secure percentage (5% steps). */
export function nextMilestonePct(currentPct: number): number {
  const next = Math.floor(currentPct / 5) * 5 + 5;
  return Math.min(100, next);
}
