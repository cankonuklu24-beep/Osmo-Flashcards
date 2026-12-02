import { useCallback, useEffect, useMemo, useState } from 'react';
import { Flame, Moon, Settings, Sun } from 'lucide-react';
import type {
  CefrLevel,
  ChallengeDef,
  DailyGoalOption,
  DatasetSource,
  DeckChallengeRecord,
  PrivacySettings,
  RawVocabEntry,
  StudyCard,
  StudyDirection,
  ThemeMode,
  UiLanguage,
  UserProfile,
  VocabularyDeck,
} from './types/vocab';
import { t } from './lib/i18n';
import { getStreakRequirement } from './lib/xp';
import {
  BUILTIN_ACHIEVEMENTS,
  BUILTIN_CHALLENGES,
  buildLocalFriendships,
  buildLocalLeaderboard,
  buildStudyCardsForDirection,
  currentWeekKey,
  defaultPrivacy,
  getCourseDirectionPair,
  loadLocalWorkspace,
  saveLocalWorkspace,
  selectMixedDirectionSessionCards,
  submitLocalAnswer,
  todayDateKey,
  type AnswerSubmissionResult,
  type LocalWorkspaceState,
} from './services/vocabStore';
import { StudyArena } from './components/StudyArena';
import { LanguagesView } from './components/LanguagesView';
import { DecksView } from './components/DecksView';
import { SocialView } from './components/SocialView';
import { ProgressView } from './components/ProgressView';
import { AdminView } from './components/AdminView';
import { AuthProfileModal } from './components/AuthProfileModal';
import { SettingsView } from './components/SettingsView';
import { HomeView, type CourseId } from './components/HomeView';
import { ThemeBackdrop } from './components/ThemeBackdrop';
import { useThemeCustomization } from './context/ThemeContext';
import {
  buildSpanishLevelDecks,
  clearSpanishCorpusFromIdb,
  fetchStaticSpanishLevel,
  fetchStaticSpanishManifest,
  loadSpanishCorpusFromIdb,
  normalizeSpanishEntry,
  saveSpanishCorpusToIdb,
  type SpanishSplitResult,
} from './lib/spanishCorpus';
import {
  loadSavedActiveSpanishNodeId,
  saveActiveSpanishNodeId,
} from './lib/spanishNodes';
import {
  buildFrenchLevelDecks,
  buildJapaneseLevelDecks,
  clearLanguageDatasetFromIdb,
  loadLanguageDatasetFromIdb,
  parseFrenchCsv,
  parseJapaneseCsv,
  saveLanguageDatasetToIdb,
  type StoredLanguageDataset,
} from './lib/languageCsvImport';

type AppTab = 'home' | 'study' | 'languages' | 'decks' | 'social' | 'progress' | 'settings' | 'admin';

const VALID_TABS = new Set<AppTab>([
  'home',
  'study',
  'languages',
  'decks',
  'social',
  'progress',
  'settings',
  'admin',
]);

function readTabFromHash(): AppTab {
  if (typeof window === 'undefined') return 'study';
  const raw = window.location.hash.replace(/^#\/?/, '').toLowerCase() as AppTab;
  return VALID_TABS.has(raw) ? raw : 'study';
}

export default function App() {
  const { colorMode, setColorMode } = useThemeCustomization();
  const [workspace, setWorkspace] = useState<LocalWorkspaceState>(() => loadLocalWorkspace());
  const [activeTab, setActiveTab] = useState<AppTab>(() => readTabFromHash());
  const [levelFilter, setLevelFilter] = useState<CefrLevel | 'ALL'>('ALL');
  const [activeDeck, setActiveDeck] = useState<VocabularyDeck | null>(null);
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>(null);
  const [sessionSeed, setSessionSeed] = useState(0);
  const [leaderboardPeriod, setLeaderboardPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [leaderboardScope, setLeaderboardScope] = useState<'global' | 'friends'>('friends');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [bannerInfo, setBannerInfo] = useState<string | null>(null);
  const [spanishCorpusEntries, setSpanishCorpusEntries] = useState<RawVocabEntry[]>([]);
  const [spanishCorpusSourceName, setSpanishCorpusSourceName] = useState<string | null>(null);
  const [frenchDataset, setFrenchDataset] = useState<StoredLanguageDataset | null>(null);
  const [japaneseDataset, setJapaneseDataset] = useState<StoredLanguageDataset | null>(null);
  const [loadingCourses, setLoadingCourses] = useState<CourseId[]>(['fr', 'ja']);
  const [browseTrack, setBrowseTrack] = useState<CourseId | null>(null);
  const [activeSpanishNodeId, setActiveSpanishNodeId] = useState<string | null>(() =>
    loadSavedActiveSpanishNodeId(),
  );

  const handleSelectSpanishNode = useCallback((nodeId: string) => {
    setActiveSpanishNodeId(nodeId);
    saveActiveSpanishNodeId(nodeId);
  }, []);

  const activeProfile: UserProfile = workspace.profiles[workspace.activeUserId];
  const uiLang: UiLanguage = activeProfile.ui_language;
  const theme: ThemeMode = colorMode;

  const navigateTab = useCallback((next: AppTab) => {
    setActiveTab(next);
    if (typeof window !== 'undefined') {
      const targetHash = `#${next}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setActiveTab(readTabFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Persist local workspace whenever changed
  useEffect(() => {
    saveLocalWorkspace(workspace);
  }, [workspace]);

  // Load persisted Spanish corpus from IndexedDB or static JSON shards (merging A0->A1 and C3->C2 with zero word loss)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const idb = await loadSpanishCorpusFromIdb();
      if (!cancelled && idb && idb.entries.length > 0) {
        setSpanishCorpusEntries(idb.entries.map(normalizeSpanishEntry));
        setSpanishCorpusSourceName(idb.manifest.sourceName);
        return;
      }
      const staticManifest = await fetchStaticSpanishManifest();
      if (!cancelled && staticManifest && staticManifest.totalEntries > 0) {
        const levels: CefrLevel[] = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'C3'];
        const shards = await Promise.all(levels.map((lvl) => fetchStaticSpanishLevel(lvl)));
        if (!cancelled) {
          setSpanishCorpusEntries(shards.flat().map(normalizeSpanishEntry));
          setSpanishCorpusSourceName(staticManifest.sourceName);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load persisted French and Japanese datasets (with preserved original CSVs) from IndexedDB
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [fr, ja] = await Promise.all([
        loadLanguageDatasetFromIdb('fr'),
        loadLanguageDatasetFromIdb('ja'),
      ]);
      if (cancelled) return;
      if (fr) setFrenchDataset(fr);
      if (ja) setJapaneseDataset(ja);

      // Preloaded courses: if nothing was imported yet, load the bundled French and
      // Japanese/Kanji word lists so every course works out of the box.
      const preload = async (
        lang: 'fr' | 'ja',
        url: string,
        fileName: string,
      ): Promise<StoredLanguageDataset | null> => {
        try {
          const res = await fetch(url);
          if (!res.ok) return null;
          const raw = await res.text();
          const parsed = lang === 'fr' ? parseFrenchCsv(raw, fileName) : parseJapaneseCsv(raw, fileName);
          if (parsed.entries.length === 0) return null;
          const dataset: StoredLanguageDataset = {
            language: lang,
            fileName,
            uploadedAt: new Date().toISOString(),
            byteSize: parsed.byteSize,
            detectedDelimiter: parsed.detectedDelimiter,
            originalCsv: parsed.originalCsv,
            entries: parsed.entries,
          };
          await saveLanguageDatasetToIdb(dataset).catch(() => undefined);
          return dataset;
        } catch {
          return null;
        }
      };

      const [frLoaded, jaLoaded] = await Promise.all([
        fr ? Promise.resolve(null) : preload('fr', '/assets/aistudio/french-15k_779fc026.csv', 'french-15k.csv'),
        ja ? Promise.resolve(null) : preload('ja', '/assets/aistudio/kanji-n1_56f41f84.csv', 'kanji-n1.csv'),
      ]);
      if (cancelled) return;
      if (frLoaded) setFrenchDataset(frLoaded);
      if (jaLoaded) setJapaneseDataset(jaLoaded);
      setLoadingCourses([]);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Handle ?invite=CODE or ?deck=SHARE_CODE deep links
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('invite');
    const deckCode = params.get('deck');

    if (deckCode) {
      const found = workspace.decks.find((d) => d.share_code === deckCode);
      if (found) {
        setActiveDeck(found);
        navigateTab('study');
      }
    }

    if (inviteCode) {
      const target = Object.values(workspace.profiles).find(
        (p) => p.invite_code === inviteCode && p.id !== workspace.activeUserId,
      );
      if (target) {
        setWorkspace((prev) => {
          const exists = prev.friendships.some(
            (f) =>
              (f.requester_id === prev.activeUserId && f.addressee_id === target.id) ||
              (f.requester_id === target.id && f.addressee_id === prev.activeUserId),
          );
          if (exists) return prev;
          return {
            ...prev,
            friendships: [
              ...prev.friendships,
              {
                id: `fr-${Date.now()}`,
                requester_id: prev.activeUserId,
                addressee_id: target.id,
                status: 'accepted',
              },
            ],
          };
        });
        setBannerInfo(t(uiLang, `Connected with @${target.username}!`, `@${target.username} ile bağlantı kuruldu!`));
      }
      window.history.replaceState({}, '', window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeEntries = workspace.entries;
  const activeSources = workspace.sources;

  const frenchEntries = useMemo(() => frenchDataset?.entries ?? [], [frenchDataset]);
  const japaneseEntries = useMemo(() => japaneseDataset?.entries ?? [], [japaneseDataset]);

  const mergedEntries = useMemo(() => {
    const normalizedActive = activeEntries.map(normalizeSpanishEntry);
    const seen = new Set(
      normalizedActive.map(
        (e) => `${e.language}:${e.canonical_word.trim().toLowerCase()}:${e.part_of_speech}`,
      ),
    );
    const extras: RawVocabEntry[] = [];
    for (const raw of spanishCorpusEntries) {
      const e = normalizeSpanishEntry(raw);
      const key = `${e.language}:${e.canonical_word.trim().toLowerCase()}:${e.part_of_speech}`;
      if (seen.has(key)) continue;
      seen.add(key);
      extras.push(e);
    }
    return [...normalizedActive, ...extras, ...frenchEntries, ...japaneseEntries];
  }, [activeEntries, spanishCorpusEntries, frenchEntries, japaneseEntries]);

  const spanishEntries = useMemo(
    () =>
      mergedEntries.filter((e) => e.language === 'es' && e.target_language === 'en'),
    [mergedEntries],
  );

  const englishEntries = useMemo(
    () =>
      mergedEntries.filter(
        (e) =>
          (e.language === 'en' && e.target_language === 'tr') ||
          (e.language === 'tr' && e.target_language === 'en'),
      ),
    [mergedEntries],
  );

  const activeSrsMap = workspace.srsByUser[workspace.activeUserId] ?? {};
  const activeDailyStats = workspace.dailyStatsByUser[workspace.activeUserId] ?? {};
  const activeAchievements = workspace.unlockedAchievementsByUser[workspace.activeUserId] ?? [];
  const activeClaimedChallenges = workspace.claimedChallengesByUser[workspace.activeUserId] ?? [];
  const baseDecks = workspace.decks;

  const activeDecks = useMemo(() => {
    const generatedEs = buildSpanishLevelDecks(spanishEntries, activeProfile.id);
    const generatedFr = buildFrenchLevelDecks(frenchEntries, activeProfile.id);
    const generatedJa = buildJapaneseLevelDecks(japaneseEntries, activeProfile.id);
    const nonGeneratedOfficial = baseDecks.filter(
      (d) =>
        !(
          d.is_official &&
          (d.id.startsWith('deck-official-es-') ||
            d.id.startsWith('deck-official-fr-') ||
            d.id.startsWith('deck-official-ja-'))
        ),
    );
    return [...generatedEs, ...generatedFr, ...generatedJa, ...nonGeneratedOfficial];
  }, [baseDecks, spanishEntries, frenchEntries, japaneseEntries, activeProfile.id]);

  const activeFriendships = useMemo(
    () => buildLocalFriendships(workspace),
    [workspace],
  );
  const activeDeckChallenges = workspace.deckChallenges;

  const activeDirection = activeDeck ? activeDeck.direction : activeProfile.preferred_direction;
  const activeCoursePair = useMemo(
    () => getCourseDirectionPair(activeDirection),
    [activeDirection],
  );

  const allCardsForDirection = useMemo(() => {
    const forwardCards = buildStudyCardsForDirection(mergedEntries, activeCoursePair.forward);
    const reverseCards = buildStudyCardsForDirection(mergedEntries, activeCoursePair.reverse);
    return [...forwardCards, ...reverseCards];
  }, [mergedEntries, activeCoursePair.forward, activeCoursePair.reverse]);

  const sessionQueueInitial = useMemo(
    () =>
      selectMixedDirectionSessionCards(
        allCardsForDirection,
        activeSrsMap,
        activeDirection,
        levelFilter,
        activeProfile.daily_goal,
        activeDeck?.sense_ids,
      ),
    // Rebuild queue only when explicitly starting a new session, changing course, level, or deck
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allCardsForDirection, activeDirection, levelFilter, activeDeck?.id, sessionSeed],
  );

  const leaderboardRows = useMemo(
    () => buildLocalLeaderboard(workspace, leaderboardScope),
    [workspace, leaderboardScope],
  );

  const handleChangeDirection = async (dir: StudyDirection) => {
    setActiveDeck(null);
    setActiveChallengeId(null);
    // Japanese uses JLPT levels, not CEFR, so a CEFR filter would hide every card
    if (dir.includes('ja')) {
      setLevelFilter('ALL');
    } else if (dir === 'es-en' || dir === 'en-es') {
      setLevelFilter((prev) => (prev === 'A0' ? 'A1' : prev === 'C3' ? 'C2' : prev));
    }
    setWorkspace((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [prev.activeUserId]: { ...prev.profiles[prev.activeUserId], preferred_direction: dir },
      },
    }));
  };

  const handleSubmitAnswer = async (
    card: StudyCard,
    selectedSenseId: string,
    responseMs: number,
    isRetry: boolean,
    comboCount = 0,
  ): Promise<AnswerSubmissionResult> => {
    const { workspace: nextWs, result } = submitLocalAnswer(
      workspace,
      card,
      selectedSenseId,
      responseMs,
      isRetry,
      comboCount,
    );
    setWorkspace(nextWs);
    return result;
  };

  const handleCompleteSession = async (summary: {
    totalUnique: number;
    firstAttemptCorrect: number;
    totalXp: number;
    durationMs: number;
    deckId?: string | null;
    challengeId?: string | null;
  }) => {
    if (!summary.challengeId) return;
    const scorePct = Math.round((summary.firstAttemptCorrect / Math.max(1, summary.totalUnique)) * 100);

    setWorkspace((prev) => ({
      ...prev,
      deckChallenges: prev.deckChallenges.map((c) => {
        if (c.id !== summary.challengeId) return c;
        const isChallenger = c.challenger_id === prev.activeUserId;
        const next = {
          ...c,
          challenger_score: isChallenger ? scorePct : c.challenger_score,
          challenger_time_ms: isChallenger ? summary.durationMs : c.challenger_time_ms,
          challenged_score: !isChallenger ? scorePct : c.challenged_score,
          challenged_time_ms: !isChallenger ? summary.durationMs : c.challenged_time_ms,
        };
        next.status =
          next.challenger_score !== null && next.challenged_score !== null
            ? 'completed'
            : 'pending';
        return next;
      }),
    }));
  };

  const handleChangeDailyGoal = async (goal: DailyGoalOption) => {
    setWorkspace((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [prev.activeUserId]: { ...prev.profiles[prev.activeUserId], daily_goal: goal },
      },
    }));
  };

  const handleClaimChallenge = async (ch: ChallengeDef) => {
    const periodKey = ch.cadence === 'daily' ? todayDateKey() : currentWeekKey();
    const claimKey = `${ch.code}:${periodKey}`;
    setWorkspace((prev) => {
      const uid = prev.activeUserId;
      const claimed = prev.claimedChallengesByUser[uid] ?? [];
      if (claimed.includes(claimKey)) return prev;
      const p = prev.profiles[uid];
      const nextXp = p.xp_total + ch.xp_reward;
      return {
        ...prev,
        profiles: {
          ...prev.profiles,
          [uid]: {
            ...p,
            xp_total: nextXp,
            current_level: Math.floor(Math.sqrt(nextXp / 100)) + 1,
          },
        },
        claimedChallengesByUser: {
          ...prev.claimedChallengesByUser,
          [uid]: [...claimed, claimKey],
        },
      };
    });
  };

  const handleCreateDeck = async (
    deckInput: Omit<VocabularyDeck, 'id' | 'owner_id' | 'share_code' | 'created_at'>,
  ) => {
    const newDeck: VocabularyDeck = {
      ...deckInput,
      id: `deck-${Date.now()}`,
      owner_id: workspace.activeUserId,
      share_code: Math.random().toString(36).slice(2, 10),
      created_at: new Date().toISOString(),
    };
    setWorkspace((prev) => ({ ...prev, decks: [newDeck, ...prev.decks] }));
  };

  const handleChallengeFriend = async (deck: VocabularyDeck, friendId: string) => {
    const friend = workspace.profiles[friendId];
    const chId = `ch-${Date.now()}`;
    const newChallenge: DeckChallengeRecord = {
      id: chId,
      challenger_id: workspace.activeUserId,
      challenged_id: friendId,
      challenger_name: activeProfile.display_name,
      challenged_name: friend?.display_name ?? 'Friend',
      deck_id: deck.id,
      deck_title: deck.title,
      direction: deck.direction,
      challenger_score: null,
      challenger_time_ms: null,
      challenged_score: null,
      challenged_time_ms: null,
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      ...prev,
      deckChallenges: [newChallenge, ...prev.deckChallenges],
    }));
    setActiveDeck(deck);
    setActiveChallengeId(chId);
    navigateTab('study');
    setSessionSeed((s) => s + 1);
  };

  const handleToggleColorMode = () => {
    const nextMode: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setColorMode(nextMode);
    setWorkspace((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [prev.activeUserId]: { ...prev.profiles[prev.activeUserId], theme: nextMode },
      },
    }));
  };

  const handleUpdatePreferences = async (updates: {
    display_name: string;
    ui_language: UiLanguage;
    theme: ThemeMode;
    privacy_settings: PrivacySettings;
  }) => {
    setColorMode(updates.theme);
    setWorkspace((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [prev.activeUserId]: { ...prev.profiles[prev.activeUserId], ...updates },
      },
    }));
  };

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'home', label: t(uiLang, 'Home', 'Ana Sayfa') },
    { id: 'study', label: t(uiLang, 'Study', 'Çalış') },
    { id: 'languages', label: t(uiLang, 'Learn', 'Öğren') },
    { id: 'decks', label: t(uiLang, 'Decks', 'Desteler') },
    { id: 'social', label: t(uiLang, 'Social', 'Sosyal') },
    { id: 'progress', label: t(uiLang, 'Progress', 'İlerleme') },
  ];

  const todayStat = activeDailyStats[todayDateKey()];
  const dailyThreshold = getStreakRequirement(activeProfile.daily_goal);
  const uniqueToday = todayStat?.unique_words_studied ?? 0;
  const dailyPct = Math.min(100, Math.round((uniqueToday / dailyThreshold) * 100));
  const dailyGoalTitle = `${t(uiLang, 'Daily goal', 'Günlük hedef')}: ${uniqueToday}/${dailyThreshold}${
    activeProfile.daily_goal === 0
      ? ` (${t(uiLang, 'Unlimited · 10 for streak', 'Sınırsız · seri için 10')})`
      : ''
  }`;
  const streakTitle = `${activeProfile.streak_count} ${t(uiLang, 'day streak', 'gün seri')}`;

  return (
    <div className="relative min-h-screen text-slate-900 dark:text-slate-100">
      <ThemeBackdrop />

      {/* Main Navigation Bar */}
      <header className="va-header sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6 md:flex-nowrap">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              navigateTab('home');
            }}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            VocabArena
          </a>

          <nav
            aria-label={t(uiLang, 'Primary Navigation', 'Ana Gezinme')}
            className="order-3 flex w-full items-center gap-5 overflow-x-auto border-t border-slate-200/60 pt-2 text-sm font-medium dark:border-slate-700/50 md:order-2 md:w-auto md:border-t-0 md:pt-0"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'font-semibold text-slate-900 dark:text-slate-50'
                      : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
                  }`}
                  style={active ? { borderColor: 'var(--va-accent)' } : undefined}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="order-2 flex flex-wrap items-center justify-end gap-2 shrink-0 md:order-3 md:flex-nowrap">
            {/* Daily Streak & Daily Goal (Theme-Harmonized Grouped HUD) */}
            <div className="va-hud-tray flex h-[34px] items-center gap-2.5 px-2.5 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              <div
                className="va-streak-badge flex items-center gap-1 font-bold whitespace-nowrap"
                title={streakTitle}
                aria-label={streakTitle}
              >
                <Flame className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
                <span>{activeProfile.streak_count}</span>
              </div>
              <span className="va-hud-divider" aria-hidden="true" />
              <div
                className="flex items-center gap-2 whitespace-nowrap"
                title={dailyGoalTitle}
                aria-label={dailyGoalTitle}
              >
                <span className="hidden xl:inline text-[11px] font-medium">
                  {t(uiLang, 'Goal', 'Hedef')}
                </span>
                <strong className="font-semibold text-slate-900 dark:text-slate-100">
                  {uniqueToday}/{dailyThreshold}
                </strong>
                <div
                  className="va-progress-track w-14 sm:w-20"
                  role="progressbar"
                  aria-valuenow={uniqueToday}
                  aria-valuemin={0}
                  aria-valuemax={dailyThreshold}
                  aria-label={t(uiLang, 'Daily goal progress', 'Günlük hedef ilerlemesi')}
                >
                  <div
                    className="va-progress-fill"
                    style={{ width: `${dailyPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Theme-Harmonized Horizontal Dark/Light Mode Slider Toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              onClick={handleToggleColorMode}
              aria-label={
                theme === 'dark'
                  ? t(uiLang, 'Dark mode enabled. Switch to light mode', 'Koyu mod etkin. Açık moda geç')
                  : t(uiLang, 'Light mode enabled. Switch to dark mode', 'Açık mod etkin. Koyu moda geç')
              }
              title={
                theme === 'dark'
                  ? t(uiLang, 'Dark mode active — switch to Light', 'Koyu mod etkin — Açık moda geç')
                  : t(uiLang, 'Light mode active — switch to Dark', 'Açık mod etkin — Koyu moda geç')
              }
              className="va-mode-slider"
            >
              <span
                aria-hidden="true"
                className={`va-mode-slider-thumb ${
                  theme === 'dark' ? 'translate-x-[26px]' : 'translate-x-0'
                }`}
              />
              <span className="relative z-10 flex h-[26px] w-[26px] items-center justify-center">
                <Sun
                  className={`h-3.5 w-3.5 transition-colors duration-200 ${
                    theme === 'light'
                      ? 'text-[var(--va-accent-contrast)]'
                      : 'va-mode-slider-icon-inactive'
                  }`}
                  aria-hidden="true"
                />
              </span>
              <span className="relative z-10 flex h-[26px] w-[26px] items-center justify-center">
                <Moon
                  className={`h-3.5 w-3.5 transition-colors duration-200 ${
                    theme === 'dark'
                      ? 'text-[var(--va-accent-contrast)]'
                      : 'va-mode-slider-icon-inactive'
                  }`}
                  aria-hidden="true"
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTab('settings')}
              aria-current={activeTab === 'settings' ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer va-radius-sm ${
                activeTab === 'settings'
                  ? 'va-btn-primary shadow-sm'
                  : 'va-btn-secondary'
              }`}
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t(uiLang, 'Settings', 'Ayarlar')}</span>
            </button>

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="va-btn-primary px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              @{activeProfile.username}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {bannerInfo && (
          <div className="va-card mb-6 flex items-center justify-between px-4 py-3 text-sm">
            <span>{bannerInfo}</span>
            <button
              type="button"
              onClick={() => setBannerInfo(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              {t(uiLang, 'Dismiss', 'Kapat')}
            </button>
          </div>
        )}

        {activeTab === 'home' ? (
          <HomeView
            profile={activeProfile}
            uiLang={uiLang}
            entries={mergedEntries}
            srsMap={activeSrsMap}
            todayStat={activeDailyStats[todayDateKey()]}
            loadingCourses={loadingCourses}
            onStartCourse={(dir) => {
              void handleChangeDirection(dir);
              setLevelFilter('ALL');
              navigateTab('study');
              setSessionSeed((s) => s + 1);
            }}
            onBrowseCourse={(id) => {
              setBrowseTrack(id);
              navigateTab('languages');
            }}
            onContinue={() => {
              navigateTab('study');
              setSessionSeed((s) => s + 1);
            }}
            onOpenDecks={() => navigateTab('decks')}
            onOpenSocial={() => navigateTab('social')}
            onOpenProgress={() => navigateTab('progress')}
          />
        ) : activeTab === 'study' ? (
          <StudyArena
            profile={activeProfile}
            uiLang={uiLang}
            allCardsForDirection={allCardsForDirection}
            sessionQueueInitial={sessionQueueInitial}
            srsMap={activeSrsMap}
            todayStat={activeDailyStats[todayDateKey()]}
            activeDeck={activeDeck}
            activeChallengeId={activeChallengeId}
            levelFilter={levelFilter}
            onChangeDirection={(dir) => void handleChangeDirection(dir)}
            onChangeLevel={setLevelFilter}
            onClearDeck={() => {
              setActiveDeck(null);
              setActiveChallengeId(null);
            }}
            onSubmitAnswer={handleSubmitAnswer}
            onCompleteSession={(summary) => void handleCompleteSession(summary)}
            onRestartSession={() => setSessionSeed((s) => s + 1)}
          />
        ) : activeTab === 'languages' ? (
          <LanguagesView
            key={browseTrack ?? 'default'}
            initialTrackOverride={
              browseTrack === 'es'
                ? 'spanish'
                : browseTrack === 'en'
                  ? 'english'
                  : browseTrack === 'fr'
                    ? 'french'
                    : browseTrack === 'ja'
                      ? 'japanese'
                      : undefined
            }
            profile={activeProfile}
            uiLang={uiLang}
            spanishEntries={spanishEntries}
            englishEntries={englishEntries}
            frenchEntries={frenchEntries}
            japaneseEntries={japaneseEntries}
            frenchDatasetMeta={frenchDataset}
            japaneseDatasetMeta={japaneseDataset}
            hasUploadedCorpus={spanishCorpusEntries.length > 0}
            uploadedSourceName={spanishCorpusSourceName}
            srsMap={activeSrsMap}
            activeSpanishNodeId={activeSpanishNodeId}
            onSelectSpanishNode={handleSelectSpanishNode}
            onStudyLanguageLevel={async (level, dir, batchSenseIds, batchLabel, spanishNodeId) => {
              if (spanishNodeId) {
                handleSelectSpanishNode(spanishNodeId);
              }
              await handleChangeDirection(dir);
              if (
                level === 'A0' ||
                level === 'A1' ||
                level === 'A2' ||
                level === 'B1' ||
                level === 'B2' ||
                level === 'C1' ||
                level === 'C2' ||
                level === 'C3'
              ) {
                const isSpanishDir = dir === 'es-en' || dir === 'en-es';
                setLevelFilter(
                  isSpanishDir
                    ? level === 'A0'
                      ? 'A1'
                      : level === 'C3'
                        ? 'C2'
                        : level
                    : level,
                );
              } else {
                setLevelFilter('ALL');
              }
              if (batchSenseIds && batchSenseIds.length > 0) {
                setActiveDeck({
                  id: spanishNodeId ?? `lang-batch-${dir}-${level}-${Date.now()}`,
                  owner_id: activeProfile.id,
                  title: batchLabel ?? `${dir.toUpperCase()} ${level} Practice`,
                  description: `${level} focused study batch`,
                  direction: dir,
                  cefr_level: level,
                  is_public: false,
                  is_official: false,
                  share_code: '',
                  sense_ids: batchSenseIds,
                  created_at: new Date().toISOString(),
                });
              } else {
                setActiveDeck(null);
              }
              setActiveChallengeId(null);
              navigateTab('study');
              setSessionSeed((s) => s + 1);
            }}
            onCreateDeck={handleCreateDeck}
            onLoadSplitSpanishCorpus={async (result: SpanishSplitResult) => {
              const normalizedEntries = result.entries.map(normalizeSpanishEntry);
              await saveSpanishCorpusToIdb(normalizedEntries, result.manifest);
              setSpanishCorpusEntries(normalizedEntries);
              setSpanishCorpusSourceName(result.manifest.sourceName);
            }}
            onResetUploadedCorpus={async () => {
              await clearSpanishCorpusFromIdb();
              setSpanishCorpusEntries([]);
              setSpanishCorpusSourceName(null);
            }}
            onSaveLanguageDataset={async (dataset: StoredLanguageDataset) => {
              await saveLanguageDatasetToIdb(dataset);
              if (dataset.language === 'fr') {
                setFrenchDataset(dataset);
              } else {
                setJapaneseDataset(dataset);
              }
            }}
            onClearLanguageDataset={async (lang: 'fr' | 'ja') => {
              await clearLanguageDatasetFromIdb(lang);
              if (lang === 'fr') {
                setFrenchDataset(null);
              } else {
                setJapaneseDataset(null);
              }
            }}
            onOpenAdmin={
              activeProfile.role === 'owner' ? () => navigateTab('admin') : undefined
            }
          />
        ) : activeTab === 'decks' ? (
          <DecksView
            profile={activeProfile}
            uiLang={uiLang}
            decks={activeDecks}
            entries={mergedEntries}
            friends={activeFriendships}
            onStartDeck={(deck) => {
              setActiveDeck(deck);
              setActiveChallengeId(null);
              navigateTab('study');
              setSessionSeed((s) => s + 1);
            }}
            onCreateDeck={handleCreateDeck}
            onChallengeFriend={handleChallengeFriend}
          />
        ) : activeTab === 'social' ? (
          <SocialView
            profile={activeProfile}
            uiLang={uiLang}
            friendships={activeFriendships}
            deckChallenges={activeDeckChallenges}
            leaderboardPeriod={leaderboardPeriod}
            leaderboardScope={leaderboardScope}
            leaderboardRows={leaderboardRows}
            onChangeLeaderboardPeriod={setLeaderboardPeriod}
            onChangeLeaderboardScope={setLeaderboardScope}
            onSendFriendRequest={async (username) => {
              const target = Object.values(workspace.profiles).find(
                (p) => p.username === username.toLowerCase() && p.id !== workspace.activeUserId,
              );
              if (!target) {
                throw new Error(
                  t(
                    uiLang,
                    'User not found in local profiles. Add a profile in Profile settings first.',
                    'Kullanıcı yerel profillerde bulunamadı. Önce Profil ayarlarından bir profil ekleyin.',
                  ),
                );
              }
              setWorkspace((prev) => ({
                ...prev,
                friendships: [
                  ...prev.friendships,
                  {
                    id: `fr-${Date.now()}`,
                    requester_id: prev.activeUserId,
                    addressee_id: target.id,
                    status: 'pending',
                  },
                ],
              }));
            }}
            onAcceptInviteCode={async (code) => {
              const target = Object.values(workspace.profiles).find(
                (p) => p.invite_code === code && p.id !== workspace.activeUserId,
              );
              if (!target) throw new Error(t(uiLang, 'Invite code not found.', 'Davet kodu bulunamadı.'));
              setWorkspace((prev) => ({
                ...prev,
                friendships: [
                  ...prev.friendships,
                  {
                    id: `fr-${Date.now()}`,
                    requester_id: prev.activeUserId,
                    addressee_id: target.id,
                    status: 'accepted',
                  },
                ],
              }));
            }}
            onRespondFriendRequest={async (id, action) => {
              setWorkspace((prev) => ({
                ...prev,
                friendships: prev.friendships.map((f) =>
                  f.id === id ? { ...f, status: action } : f,
                ),
              }));
            }}
            onRemoveFriendship={async (id) => {
              setWorkspace((prev) => ({
                ...prev,
                friendships: prev.friendships.filter((f) => f.id !== id),
              }));
            }}
            onPlayDeckChallenge={(ch) => {
              const deck = activeDecks.find((d) => d.id === ch.deck_id);
              if (deck) {
                setActiveDeck(deck);
                setActiveChallengeId(ch.id);
                navigateTab('study');
                setSessionSeed((s) => s + 1);
              }
            }}
          />
        ) : activeTab === 'progress' ? (
          <ProgressView
            profile={activeProfile}
            uiLang={uiLang}
            srsMap={activeSrsMap}
            dailyStats={activeDailyStats}
            achievements={BUILTIN_ACHIEVEMENTS}
            unlockedAchievementCodes={activeAchievements}
            challenges={BUILTIN_CHALLENGES}
            claimedChallengeKeys={activeClaimedChallenges}
            todayKey={todayDateKey()}
            weekKey={currentWeekKey()}
            onChangeDailyGoal={handleChangeDailyGoal}
            onClaimChallenge={handleClaimChallenge}
          />
        ) : activeTab === 'settings' ? (
          <SettingsView
            uiLang={uiLang}
            darkMode={theme}
            onChangeDarkMode={(mode) =>
              void handleUpdatePreferences({
                display_name: activeProfile.display_name,
                ui_language: activeProfile.ui_language,
                theme: mode,
                privacy_settings: activeProfile.privacy_settings,
              })
            }
            onBackToApp={() => navigateTab('home')}
          />
        ) : (
          <AdminView
            uiLang={uiLang}
            entries={mergedEntries}
            sources={activeSources}
            decks={activeDecks}
            onImportEntries={async (src, newEntries) => {
              const newSource: DatasetSource = {
                id: `src-${Date.now()}`,
                name: src.name,
                license: src.license,
                source_url: src.source_url ?? null,
                attribution: src.attribution,
                word_count: newEntries.length,
                created_at: new Date().toISOString(),
              };
              setWorkspace((prev) => ({
                ...prev,
                sources: [newSource, ...prev.sources],
                entries: [
                  ...newEntries.map((e) => ({ ...e, source_id: newSource.id })),
                  ...prev.entries,
                ],
              }));
            }}
            onUpdateEntry={async (entry) => {
              setWorkspace((prev) => ({
                ...prev,
                entries: prev.entries.map((e) => (e.id === entry.id ? entry : e)),
              }));
            }}
            onDeleteEntry={async (entryId) => {
              setWorkspace((prev) => ({
                ...prev,
                entries: prev.entries.filter((e) => e.id !== entryId),
              }));
            }}
            onToggleOfficialDeck={async (deckId) => {
              setWorkspace((prev) => ({
                ...prev,
                decks: prev.decks.map((d) =>
                  d.id === deckId ? { ...d, is_official: !d.is_official } : d,
                ),
              }));
            }}
            onDeleteDeck={async (deckId) => {
              setWorkspace((prev) => ({
                ...prev,
                decks: prev.decks.filter((d) => d.id !== deckId),
              }));
            }}
          />
        )}
      </main>

      <AuthProfileModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        profile={activeProfile}
        uiLang={uiLang}
        theme={theme}
        localProfiles={Object.values(workspace.profiles)}
        onSwitchLocalProfile={(userId) => {
          setWorkspace((prev) => ({ ...prev, activeUserId: userId }));
          setSessionSeed((s) => s + 1);
        }}
        onCreateLocalProfile={(username, displayName) => {
          const clean = username.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
          if (clean.length < 3) return;
          const id = `local-${clean}-${Date.now()}`;
          const newProfile: UserProfile = {
            id,
            username: clean,
            display_name: displayName,
            role: 'member',
            ui_language: uiLang,
            preferred_direction: 'es-en',
            preferred_level: 'A1',
            daily_goal: 20,
            theme,
            invite_code: clean.slice(0, 6) + Math.random().toString(36).slice(2, 6),
            privacy_settings: defaultPrivacy(),
            xp_total: 0,
            current_level: 1,
            streak_count: 0,
            longest_streak: 0,
            last_study_date: null,
            league_tier: 'bronze',
          };
          setWorkspace((prev) => ({
            ...prev,
            activeUserId: id,
            profiles: { ...prev.profiles, [id]: newProfile },
            srsByUser: { ...prev.srsByUser, [id]: {} },
            dailyStatsByUser: { ...prev.dailyStatsByUser, [id]: {} },
          }));
        }}
        onUpdatePreferences={handleUpdatePreferences}
        onOpenAdmin={() => navigateTab('admin')}
        onOpenSettings={() => navigateTab('settings')}
      />
    </div>
  );
}
