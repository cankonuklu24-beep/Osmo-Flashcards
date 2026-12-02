import {
  type AchievementDef,
  type CefrLevel,
  type ChallengeDef,
  type DailyGoalOption,
  type DailyStat,
  type DatasetSource,
  type DeckChallengeRecord,
  type FriendshipRecord,
  type LeaderboardRow,
  type PrivacySettings,
  type RawVocabEntry,
  type SrsStateRecord,
  type StudyCard,
  type StudyDirection,
  type UserProfile,
  type VocabularyDeck,
} from '../types/vocab';
import { scheduleSrsOutcome } from '../lib/fsrs';
import {
  buildStudyCardsForDirection,
  getStarterRawEntries,
  getStarterSource,
} from '../lib/vocabLoader';
import { buildSpanishLevelDecks, normalizeSpanishEntry } from '../lib/spanishCorpus';
import {
  calculateLevelFromXp,
  computeLeagueTier,
  evaluateAnswerXp,
  getStreakRequirement,
} from '../lib/xp';

export const BUILTIN_ACHIEVEMENTS: AchievementDef[] = [
  {
    code: 'first_step',
    title_en: 'First Word Mastered',
    title_tr: 'İlk Kelime',
    description_en: 'Answer your first vocabulary card correctly.',
    description_tr: 'İlk kelime kartını doğru yanıtla.',
    threshold: 1,
    xp_reward: 20,
  },
  {
    code: 'streak_3',
    title_en: '3-Day Momentum',
    title_tr: '3 Günlük Seri',
    description_en: 'Complete your daily goal 3 days in a row.',
    description_tr: 'Günlük hedefini art arda 3 gün tamamla.',
    threshold: 3,
    xp_reward: 40,
  },
  {
    code: 'streak_7',
    title_en: '7-Day Discipline',
    title_tr: '7 Günlük Disiplin',
    description_en: 'Complete your daily goal 7 days in a row.',
    description_tr: 'Günlük hedefini art arda 7 gün tamamla.',
    threshold: 7,
    xp_reward: 100,
  },
  {
    code: 'words_50',
    title_en: 'Fifty Lemmas',
    title_tr: 'Elli Sözcük',
    description_en: 'Study 50 distinct vocabulary entries.',
    description_tr: '50 farklı sözcüğü çalış.',
    threshold: 50,
    xp_reward: 75,
  },
  {
    code: 'words_200',
    title_en: 'Lexicon Builder',
    title_tr: 'Sözlük Kurucu',
    description_en: 'Study 200 distinct vocabulary entries.',
    description_tr: '200 farklı sözcüğü çalış.',
    threshold: 200,
    xp_reward: 150,
  },
  {
    code: 'social_challenger',
    title_en: 'Friendly Rival',
    title_tr: 'Dostça Rekabet',
    description_en: 'Complete a vocabulary deck challenge with a friend.',
    description_tr: 'Bir arkadaşınla deste düellosu tamamla.',
    threshold: 1,
    xp_reward: 50,
  },
];

export const BUILTIN_CHALLENGES: ChallengeDef[] = [
  {
    id: 'ch-daily-10',
    code: 'daily_10_words',
    cadence: 'daily',
    metric: 'unique_words',
    target_value: 10,
    xp_reward: 25,
    title_en: 'Study 10 unique words today',
    title_tr: 'Bugün 10 farklı kelime çalış',
  },
  {
    id: 'ch-daily-15',
    code: 'daily_15_correct',
    cadence: 'daily',
    metric: 'correct_answers',
    target_value: 15,
    xp_reward: 35,
    title_en: 'Score 15 correct answers today',
    title_tr: 'Bugün 15 doğru yanıt ver',
  },
  {
    id: 'ch-weekly-60',
    code: 'weekly_60_words',
    cadence: 'weekly',
    metric: 'unique_words',
    target_value: 60,
    xp_reward: 80,
    title_en: 'Study 60 unique words this week',
    title_tr: 'Bu hafta 60 farklı kelime çalış',
  },
  {
    id: 'ch-weekly-5',
    code: 'weekly_5_days',
    cadence: 'weekly',
    metric: 'streak_days',
    target_value: 5,
    xp_reward: 100,
    title_en: 'Hit your daily goal on 5 days this week',
    title_tr: 'Bu hafta 5 gün günlük hedefini tamamla',
  },
];

export interface LocalWorkspaceState {
  activeUserId: string;
  profiles: Record<string, UserProfile>;
  entries: RawVocabEntry[];
  sources: DatasetSource[];
  srsByUser: Record<string, Record<string, SrsStateRecord>>; // userId -> `${direction}:${senseId}` -> state
  dailyStatsByUser: Record<string, Record<string, DailyStat>>; // userId -> YYYY-MM-DD -> DailyStat
  awardedTodayByUser: Record<string, string[]>; // userId -> [`${date}:${direction}:${senseId}`]
  dailyBonusAwardedByUser: Record<string, string[]>; // userId -> [YYYY-MM-DD]
  unlockedAchievementsByUser: Record<string, string[]>; // userId -> code[]
  claimedChallengesByUser: Record<string, string[]>; // userId -> `${code}:${periodKey}`[]
  decks: VocabularyDeck[];
  friendships: {
    id: string;
    requester_id: string;
    addressee_id: string;
    status: 'pending' | 'accepted' | 'declined' | 'blocked';
  }[];
  deckChallenges: DeckChallengeRecord[];
}

const LOCAL_STORAGE_KEY = 'vocabarena_workspace_v1';

export function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function currentWeekKey(): string {
  const d = new Date();
  const onejan = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - onejan.getTime()) / 86400000 + onejan.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function defaultPrivacy(): PrivacySettings {
  return {
    profile_visibility: 'friends',
    show_on_leaderboard: true,
    show_streak_to_friends: true,
    allow_friend_requests: true,
  };
}

function createInitialLocalState(): LocalWorkspaceState {
  const ownerId = 'local-owner';
  const starterEntries = getStarterRawEntries();
  const esA1Ids = starterEntries
    .filter((e) => e.language === 'es' && e.cefr_level === 'A1')
    .slice(0, 10)
    .map((e) => e.id!);
  const enTrA1Ids = starterEntries
    .filter((e) => e.language === 'en' && e.target_language === 'tr' && e.cefr_level === 'A1')
    .slice(0, 10)
    .map((e) => e.id!);

  const ownerProfile: UserProfile = {
    id: ownerId,
    username: 'owner',
    display_name: 'Arena Owner',
    role: 'owner',
    ui_language: 'en',
    preferred_direction: 'es-en',
    preferred_level: 'A1',
    daily_goal: 20,
    theme: 'light',
    invite_code: 'ownerarena',
    privacy_settings: defaultPrivacy(),
    xp_total: 0,
    current_level: 1,
    streak_count: 0,
    longest_streak: 0,
    last_study_date: null,
    league_tier: 'bronze',
  };

  return {
    activeUserId: ownerId,
    profiles: { [ownerId]: ownerProfile },
    entries: starterEntries,
    sources: [getStarterSource()],
    srsByUser: { [ownerId]: {} },
    dailyStatsByUser: { [ownerId]: {} },
    awardedTodayByUser: { [ownerId]: [] },
    dailyBonusAwardedByUser: { [ownerId]: [] },
    unlockedAchievementsByUser: { [ownerId]: [] },
    claimedChallengesByUser: { [ownerId]: [] },
    decks: [
      ...buildSpanishLevelDecks(starterEntries, ownerId),
      {
        id: 'deck-official-entr-a1',
        owner_id: ownerId,
        owner_username: 'owner',
        title: 'English to Turkish A1 Foundations',
        description: 'High-frequency everyday English lemmas with verified Turkish translations.',
        direction: 'en-tr',
        cefr_level: 'A1',
        is_public: true,
        is_official: true,
        share_code: 'entr101',
        sense_ids: enTrA1Ids,
        created_at: new Date().toISOString(),
      },
    ],
    friendships: [],
    deckChallenges: [],
  };
}

export function loadLocalWorkspace(): LocalWorkspaceState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialLocalState();
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as LocalWorkspaceState;
    if (!parsed.entries || parsed.entries.length === 0) {
      parsed.entries = getStarterRawEntries();
    } else {
      parsed.entries = parsed.entries.map(normalizeSpanishEntry);
    }
    if (!parsed.sources || parsed.sources.length === 0) {
      parsed.sources = [getStarterSource()];
    }
    // Hydrate official Spanish A1–C2 decks cleanly and drop legacy A0/C3 official shells
    const nonLegacyDecks = (parsed.decks ?? []).filter(
      (d) =>
        !(
          d.is_official &&
          (d.id === 'deck-official-es-a0' || d.id === 'deck-official-es-c3')
        ),
    );
    const existingIds = new Set(nonLegacyDecks.map((d) => d.id));
    const missingSpanishDecks = buildSpanishLevelDecks(parsed.entries, 'local-owner').filter(
      (d) => !existingIds.has(d.id),
    );
    parsed.decks = [...nonLegacyDecks, ...missingSpanishDecks];
    return parsed;
  } catch {
    return createInitialLocalState();
  }
}

export function saveLocalWorkspace(state: LocalWorkspaceState): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota fallback
  }
}

export interface AnswerSubmissionResult {
  isCorrect: boolean;
  xpAwarded: number;
  comboMultiplier: number;
  xpTotal: number;
  currentLevel: number;
  streakCount: number;
  leagueTier: UserProfile['league_tier'];
  uniqueToday: number;
  goalCompleted: boolean;
  nextSrs: SrsStateRecord;
  newlyUnlockedAchievements: string[];
}

export function submitLocalAnswer(
  workspace: LocalWorkspaceState,
  card: StudyCard,
  selectedSenseId: string,
  responseMs: number,
  isRetryInSession: boolean,
  comboCount = 0,
): { workspace: LocalWorkspaceState; result: AnswerSubmissionResult } {
  const uid = workspace.activeUserId;
  const profile = workspace.profiles[uid];
  const today = todayDateKey();
  const srsKey = `${card.direction}:${card.senseId}`;
  const userSrs = { ...(workspace.srsByUser[uid] ?? {}) };
  const prevSrs = userSrs[srsKey];
  const isCorrect = selectedSenseId === card.senseId;

  const nextSrs = scheduleSrsOutcome(
    prevSrs,
    card.senseId,
    card.direction,
    isCorrect,
    new Date(),
    isRetryInSession,
  );
  userSrs[srsKey] = nextSrs;

  const awardedKeys = new Set(workspace.awardedTodayByUser[uid] ?? []);
  const senseTodayKey = `${today}:${card.direction}:${card.senseId}`;
  const alreadyAwardedToday = awardedKeys.has(senseTodayKey);

  const userDaily = { ...(workspace.dailyStatsByUser[uid] ?? {}) };
  const prevStat: DailyStat = userDaily[today] ?? {
    stat_date: today,
    words_studied: 0,
    unique_words_studied: 0,
    correct_answers: 0,
    total_answers: 0,
    xp_earned: 0,
    goal_target: profile.daily_goal,
    goal_completed: false,
  };

  // Track unique senses studied today via a per-day key prefix in awardedKeys or separate count
  const studiedTodayPrefix = `studied:${today}:`;
  const studiedKey = `${studiedTodayPrefix}${card.senseId}`;
  const isNewUniqueToday = !awardedKeys.has(studiedKey);
  if (isNewUniqueToday) {
    awardedKeys.add(studiedKey);
  }
  const uniqueToday = Array.from(awardedKeys).filter((k) => k.startsWith(studiedTodayPrefix)).length;

  const dailyBonuses = new Set(workspace.dailyBonusAwardedByUser[uid] ?? []);
  const bonusAlreadyAwarded = dailyBonuses.has(today);

  const xpEval = evaluateAnswerXp({
    isCorrect,
    isRetryInSession,
    wasPreviouslyCorrect: Boolean(prevSrs?.first_correct_awarded),
    alreadyAwardedTodayForSense: alreadyAwardedToday,
    uniqueWordsTodayAfter: uniqueToday,
    dailyGoal: profile.daily_goal,
    dailyGoalBonusAlreadyAwarded: bonusAlreadyAwarded,
    comboCount,
  });

  if (xpEval.answerXp > 0) {
    awardedKeys.add(senseTodayKey);
  }

  let newStreak = profile.streak_count;
  let newLongest = profile.longest_streak;
  let newLastDate = profile.last_study_date;

  if (xpEval.goalCompleted && !bonusAlreadyAwarded) {
    dailyBonuses.add(today);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (profile.last_study_date === yesterday) {
      newStreak = profile.streak_count + 1;
    } else if (profile.last_study_date !== today) {
      newStreak = 1;
    }
    newLongest = Math.max(profile.longest_streak, newStreak);
    newLastDate = today;
  }

  const nextStat: DailyStat = {
    stat_date: today,
    words_studied: prevStat.words_studied + 1,
    unique_words_studied: uniqueToday,
    correct_answers: prevStat.correct_answers + (isCorrect ? 1 : 0),
    total_answers: prevStat.total_answers + 1,
    xp_earned: prevStat.xp_earned + xpEval.totalXpAwarded,
    goal_target: profile.daily_goal,
    goal_completed: xpEval.goalCompleted,
  };
  userDaily[today] = nextStat;

  // Achievement checks
  const unlocked = new Set(workspace.unlockedAchievementsByUser[uid] ?? []);
  const newlyUnlocked: string[] = [];
  let achievementBonusXp = 0;

  const totalUniqueStudiedAllTime = Object.keys(userSrs).length;
  const checkUnlock = (code: string, condition: boolean) => {
    if (condition && !unlocked.has(code)) {
      unlocked.add(code);
      newlyUnlocked.push(code);
      const def = BUILTIN_ACHIEVEMENTS.find((a) => a.code === code);
      if (def) achievementBonusXp += def.xp_reward;
    }
  };

  checkUnlock('first_step', isCorrect);
  checkUnlock('streak_3', newStreak >= 3);
  checkUnlock('streak_7', newStreak >= 7);
  checkUnlock('words_50', totalUniqueStudiedAllTime >= 50);
  checkUnlock('words_200', totalUniqueStudiedAllTime >= 200);

  const nextXpTotal = profile.xp_total + xpEval.totalXpAwarded + achievementBonusXp;
  const nextLevel = calculateLevelFromXp(nextXpTotal);
  const nextLeague = computeLeagueTier(nextXpTotal);

  const nextProfile: UserProfile = {
    ...profile,
    xp_total: nextXpTotal,
    current_level: nextLevel,
    streak_count: newStreak,
    longest_streak: newLongest,
    last_study_date: newLastDate,
    league_tier: nextLeague,
  };

  const nextWorkspace: LocalWorkspaceState = {
    ...workspace,
    profiles: { ...workspace.profiles, [uid]: nextProfile },
    srsByUser: { ...workspace.srsByUser, [uid]: userSrs },
    dailyStatsByUser: { ...workspace.dailyStatsByUser, [uid]: userDaily },
    awardedTodayByUser: { ...workspace.awardedTodayByUser, [uid]: Array.from(awardedKeys) },
    dailyBonusAwardedByUser: { ...workspace.dailyBonusAwardedByUser, [uid]: Array.from(dailyBonuses) },
    unlockedAchievementsByUser: { ...workspace.unlockedAchievementsByUser, [uid]: Array.from(unlocked) },
  };

  void responseMs;

  return {
    workspace: nextWorkspace,
    result: {
      isCorrect,
      xpAwarded: xpEval.totalXpAwarded + achievementBonusXp,
      comboMultiplier: xpEval.comboMultiplier,
      xpTotal: nextXpTotal,
      currentLevel: nextLevel,
      streakCount: newStreak,
      leagueTier: nextLeague,
      uniqueToday,
      goalCompleted: xpEval.goalCompleted,
      nextSrs,
      newlyUnlockedAchievements: newlyUnlocked,
    },
  };
}

function shuffleCards<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface CourseDirectionPair {
  courseId: 'es' | 'fr' | 'ja' | 'en';
  forward: StudyDirection;
  reverse: StudyDirection;
}

/**
 * Resolves any study direction to its canonical course pair:
 * - forward: target/aim language -> known language (asked ~5 out of 7 times)
 * - reverse: known language -> target/aim language (asked ~2 out of 7 times)
 */
export function getCourseDirectionPair(direction: StudyDirection): CourseDirectionPair {
  switch (direction) {
    case 'es-en':
    case 'en-es':
      return { courseId: 'es', forward: 'es-en', reverse: 'en-es' };
    case 'fr-en':
    case 'en-fr':
      return { courseId: 'fr', forward: 'fr-en', reverse: 'en-fr' };
    case 'ja-en':
    case 'en-ja':
      return { courseId: 'ja', forward: 'ja-en', reverse: 'en-ja' };
    case 'en-tr':
    case 'tr-en':
      return { courseId: 'en', forward: 'en-tr', reverse: 'tr-en' };
    default:
      return { courseId: 'es', forward: 'es-en', reverse: 'en-es' };
  }
}

function interleaveDirectionCards(
  forwardCards: StudyCard[],
  reverseCards: StudyCard[],
  rng: () => number = Math.random,
): StudyCard[] {
  const fwd = shuffleCards(forwardCards, rng);
  const rev = shuffleCards(reverseCards, rng);
  if (rev.length === 0) return fwd;
  if (fwd.length === 0) return rev;

  const total = fwd.length + rev.length;
  const result: Array<StudyCard | null> = new Array(total).fill(null);

  let prevSlot = -2;
  for (let k = 0; k < rev.length; k++) {
    const segStart = Math.floor((k * total) / rev.length);
    const segEnd = Math.max(segStart, Math.floor(((k + 1) * total) / rev.length) - 1);
    const minSlot = k === 0 && segEnd > segStart ? segStart + 1 : segStart;
    const span = segEnd - minSlot + 1;
    let slot = minSlot + Math.floor(rng() * span);

    if (slot === prevSlot + 1 && slot < segEnd) {
      slot += 1;
    }
    while (slot < total && result[slot] !== null) {
      slot += 1;
    }
    if (slot >= total) {
      slot = result.findIndex((item) => item === null);
    }
    if (slot >= 0) {
      result[slot] = rev[k];
      prevSlot = slot;
    }
  }

  let fIdx = 0;
  for (let i = 0; i < total; i++) {
    if (result[i] === null && fIdx < fwd.length) {
      result[i] = fwd[fIdx++];
    }
  }

  return result.filter((c): c is StudyCard => c !== null);
}

/**
 * Builds a Duolingo-style mixed-direction study session (~5 forward : 2 reverse),
 * favoring aim-language recognition (target -> known) while mixing in active recall
 * (known -> target) without repeating the same word in both directions in one session.
 */
export function selectMixedDirectionSessionCards(
  dualDirectionCards: StudyCard[],
  srsMap: Record<string, SrsStateRecord>,
  activeDirection: StudyDirection,
  levelFilter: CefrLevel | 'ALL',
  dailyGoal: DailyGoalOption,
  deckSenseIds?: string[],
  rng: () => number = Math.random,
): StudyCard[] {
  const { forward, reverse } = getCourseDirectionPair(activeDirection);
  let candidates = dualDirectionCards.filter(
    (c) => c.direction === forward || c.direction === reverse,
  );

  if (deckSenseIds && deckSenseIds.length > 0) {
    const idSet = new Set(deckSenseIds);
    candidates = candidates.filter((c) => idSet.has(c.senseId));
  } else if (levelFilter !== 'ALL') {
    candidates = candidates.filter(
      (c) => c.cefrLevel === levelFilter || c.levelLabel === levelFilter,
    );
  }

  const forwardBySense = new Map<string, StudyCard>();
  const reverseBySense = new Map<string, StudyCard>();
  const orderedSenseIds: string[] = [];
  const seenSenseIds = new Set<string>();

  for (const card of candidates) {
    if (!seenSenseIds.has(card.senseId)) {
      seenSenseIds.add(card.senseId);
      orderedSenseIds.push(card.senseId);
    }
    if (card.direction === forward && !forwardBySense.has(card.senseId)) {
      forwardBySense.set(card.senseId, card);
    } else if (card.direction === reverse && !reverseBySense.has(card.senseId)) {
      reverseBySense.set(card.senseId, card);
    }
  }

  if (orderedSenseIds.length === 0) return [];

  const now = Date.now();
  const dueMeta: Array<{ id: string; earliestDue: number }> = [];
  const newIds: string[] = [];
  const futureMeta: Array<{ id: string; earliestDue: number }> = [];

  for (const id of orderedSenseIds) {
    const fwdSrs = srsMap[`${forward}:${id}`];
    const revSrs = srsMap[`${reverse}:${id}`];
    if (!fwdSrs && !revSrs) {
      newIds.push(id);
      continue;
    }
    const fwdDue = fwdSrs ? new Date(fwdSrs.due).getTime() : Number.POSITIVE_INFINITY;
    const revDue = revSrs ? new Date(revSrs.due).getTime() : Number.POSITIVE_INFINITY;
    const earliestDue = Math.min(fwdDue, revDue);
    if (earliestDue <= now) {
      dueMeta.push({ id, earliestDue });
    } else {
      futureMeta.push({ id, earliestDue });
    }
  }

  dueMeta.sort((a, b) => a.earliestDue - b.earliestDue);
  futureMeta.sort((a, b) => a.earliestDue - b.earliestDue);

  const sessionLimit = dailyGoal === 0 ? 15 : Math.min(dailyGoal, 20);
  const dueIds = dueMeta.map((m) => m.id);
  const newWindow = shuffleCards(newIds.slice(0, Math.max(sessionLimit * 4, 60)), rng);

  const reviewSlots = Math.min(dueIds.length, Math.ceil(sessionLimit * 0.7));
  const pickedDue = dueIds.slice(0, reviewSlots);
  const pickedNew = newWindow.slice(0, sessionLimit - pickedDue.length);
  const topUpDue = dueIds.slice(
    reviewSlots,
    reviewSlots + (sessionLimit - pickedDue.length - pickedNew.length),
  );

  let selectedIds = [...pickedDue, ...pickedNew, ...topUpDue];
  if (selectedIds.length < sessionLimit) {
    const pickedSet = new Set(selectedIds);
    for (const f of futureMeta) {
      if (selectedIds.length >= sessionLimit) break;
      if (!pickedSet.has(f.id)) {
        selectedIds.push(f.id);
        pickedSet.add(f.id);
      }
    }
  }
  selectedIds = selectedIds.slice(0, Math.min(orderedSenseIds.length, sessionLimit));

  const reverseCapableIds = selectedIds.filter((id) => reverseBySense.has(id));
  const reverseOnlyIds = selectedIds.filter((id) => !forwardBySense.has(id) && reverseBySense.has(id));
  const desiredReverse =
    selectedIds.length <= 1
      ? reverseOnlyIds.length
      : Math.min(
          reverseCapableIds.length,
          Math.max(reverseOnlyIds.length, Math.round((selectedIds.length * 2) / 7)),
        );

  const reverseSet = new Set<string>(reverseOnlyIds);
  const remainingReverseCandidates = shuffleCards(
    reverseCapableIds.filter((id) => !reverseSet.has(id)),
    rng,
  );

  // Prefer words whose reverse card is due while keeping selection varied
  remainingReverseCandidates.sort((a, b) => {
    const aRevDue = srsMap[`${reverse}:${a}`]
      ? new Date(srsMap[`${reverse}:${a}`].due).getTime() <= now
      : false;
    const bRevDue = srsMap[`${reverse}:${b}`]
      ? new Date(srsMap[`${reverse}:${b}`].due).getTime() <= now
      : false;
    return Number(bRevDue) - Number(aRevDue);
  });

  for (const id of remainingReverseCandidates) {
    if (reverseSet.size >= desiredReverse) break;
    reverseSet.add(id);
  }

  const forwardPicked: StudyCard[] = [];
  const reversePicked: StudyCard[] = [];
  for (const id of selectedIds) {
    if (reverseSet.has(id) && reverseBySense.has(id)) {
      reversePicked.push(reverseBySense.get(id)!);
    } else if (forwardBySense.has(id)) {
      forwardPicked.push(forwardBySense.get(id)!);
    } else if (reverseBySense.has(id)) {
      reversePicked.push(reverseBySense.get(id)!);
    }
  }

  return interleaveDirectionCards(forwardPicked, reversePicked, rng);
}

export function selectSessionCards(
  allCards: StudyCard[],
  srsMap: Record<string, SrsStateRecord>,
  direction: StudyDirection,
  levelFilter: CefrLevel | 'ALL',
  dailyGoal: DailyGoalOption,
  deckSenseIds?: string[],
): StudyCard[] {
  let candidates = allCards.filter((c) => c.direction === direction);

  if (deckSenseIds && deckSenseIds.length > 0) {
    const idSet = new Set(deckSenseIds);
    candidates = candidates.filter((c) => idSet.has(c.senseId));
  } else if (levelFilter !== 'ALL') {
    candidates = candidates.filter(
      (c) => c.cefrLevel === levelFilter || c.levelLabel === levelFilter,
    );
  }

  const now = Date.now();
  const dueCards: StudyCard[] = [];
  const newCards: StudyCard[] = [];
  const futureCards: StudyCard[] = [];

  for (const card of candidates) {
    const state = srsMap[`${direction}:${card.senseId}`];
    if (!state) {
      newCards.push(card);
    } else if (new Date(state.due).getTime() <= now) {
      dueCards.push(card);
    } else {
      futureCards.push(card);
    }
  }

  // Sort due cards earliest-due first (most overdue reviews get priority)
  dueCards.sort((a, b) => {
    const da = new Date(srsMap[`${direction}:${a.senseId}`].due).getTime();
    const db = new Date(srsMap[`${direction}:${b.senseId}`].due).getTime();
    return da - db;
  });

  const sessionLimit = dailyGoal === 0 ? 15 : Math.min(dailyGoal, 20);

  // New cards: keep the easy-first (dataset/frequency) order as a rough guide, but pick
  // randomly from a sliding window so sessions never repeat the same word sequence.
  const newWindow = shuffleCards(newCards.slice(0, Math.max(sessionLimit * 4, 60)));

  // Mix reviews and new words (≈70% reviews when available), then shuffle the whole
  // session so the order of questions is never predictable.
  const reviewSlots = Math.min(dueCards.length, Math.ceil(sessionLimit * 0.7));
  const pickedDue = dueCards.slice(0, reviewSlots);
  const pickedNew = newWindow.slice(0, sessionLimit - pickedDue.length);
  const topUpDue = dueCards.slice(reviewSlots, reviewSlots + (sessionLimit - pickedDue.length - pickedNew.length));
  const ordered = shuffleCards([...pickedDue, ...pickedNew, ...topUpDue]);

  if (ordered.length >= sessionLimit) {
    return ordered.slice(0, sessionLimit);
  }

  // If user finished all due & new cards in this level, allow extra practice from earliest upcoming cards
  futureCards.sort((a, b) => {
    const da = new Date(srsMap[`${direction}:${a.senseId}`].due).getTime();
    const db = new Date(srsMap[`${direction}:${b.senseId}`].due).getTime();
    return da - db;
  });

  return [...ordered, ...futureCards].slice(0, Math.max(ordered.length, Math.min(candidates.length, sessionLimit)));
}

export function buildLocalLeaderboard(
  workspace: LocalWorkspaceState,
  scope: 'global' | 'friends',
): LeaderboardRow[] {
  const uid = workspace.activeUserId;
  const friendIds = new Set<string>([uid]);

  for (const f of workspace.friendships) {
    if (f.status === 'accepted') {
      if (f.requester_id === uid) friendIds.add(f.addressee_id);
      if (f.addressee_id === uid) friendIds.add(f.requester_id);
    }
  }

  return Object.values(workspace.profiles)
    .filter((p) => {
      if (scope === 'friends') return friendIds.has(p.id);
      return p.id === uid || p.privacy_settings.show_on_leaderboard;
    })
    .map((p) => ({
      user_id: p.id,
      username: p.username,
      display_name: p.display_name,
      league_tier: p.league_tier,
      current_level: p.current_level,
      streak_count:
        p.id === uid || p.privacy_settings.show_streak_to_friends ? p.streak_count : 0,
      period_xp: p.xp_total,
      is_self: p.id === uid,
    }))
    .sort((a, b) => b.period_xp - a.period_xp);
}

export function buildLocalFriendships(workspace: LocalWorkspaceState): FriendshipRecord[] {
  const uid = workspace.activeUserId;
  return workspace.friendships
    .filter((f) => f.requester_id === uid || f.addressee_id === uid)
    .map((f) => {
      const otherId = f.requester_id === uid ? f.addressee_id : f.requester_id;
      const other = workspace.profiles[otherId];
      return {
        id: f.id,
        requester_id: f.requester_id,
        addressee_id: f.addressee_id,
        status: f.status,
        direction: f.requester_id === uid ? 'outgoing' : 'incoming',
        friend_profile: {
          id: other?.id ?? otherId,
          username: other?.username ?? 'learner',
          display_name: other?.display_name ?? 'Learner',
          xp_total: other?.xp_total ?? 0,
          current_level: other?.current_level ?? 1,
          streak_count: other?.streak_count ?? 0,
          league_tier: other?.league_tier ?? 'bronze',
          privacy_settings: other?.privacy_settings ?? defaultPrivacy(),
        },
      };
    });
}

export { buildStudyCardsForDirection, getStreakRequirement };
