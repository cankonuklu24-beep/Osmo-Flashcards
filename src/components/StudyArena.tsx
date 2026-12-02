import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useImage } from '../lib/imageStore';
import { StrokeOrder } from './StrokeOrder';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Flame,
  Info,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import type {
  CefrLevel,
  DailyStat,
  MultipleChoiceOption,
  SrsStateRecord,
  StudyCard,
  StudyDirection,
  UiLanguage,
  UserProfile,
  VocabLanguage,
  VocabularyDeck,
} from '../types/vocab';
import { isSpeechSupported, loadAutoSpeak, saveAutoSpeak, speak } from '../lib/speech';
import { buildMultipleChoiceOptions, requeueMissedCard } from '../lib/distractors';
import { formatIntervalLabel } from '../lib/fsrs';
import { DIRECTION_LABELS, t } from '../lib/i18n';
import { formatSpanishWithArticle } from '../lib/vocabLoader';
import { getStreakRequirement } from '../lib/xp';
import type { AnswerSubmissionResult } from '../services/vocabStore';
import { HudDropdown, type HudDropdownOption } from './HudDropdown';

const ALL_LEVELS: Array<CefrLevel | 'ALL'> = ['ALL', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const HUD_DIRECTIONS: StudyDirection[] = [
  'es-en',
  'en-es',
  'fr-en',
  'en-fr',
  'ja-en',
  'en-ja',
  'en-tr',
  'tr-en',
  'fr-tr',
  'tr-fr',
  'ja-tr',
  'tr-ja',
];

const FOREIGN_LANGS: VocabLanguage[] = ['es', 'fr', 'ja'];

/** The language being learned on this card (the one worth hearing pronounced). */
function learningLanguageOf(card: StudyCard): VocabLanguage {
  if (FOREIGN_LANGS.includes(card.promptLanguage)) return card.promptLanguage;
  if (FOREIGN_LANGS.includes(card.targetLanguage)) return card.targetLanguage;
  return card.promptLanguage === 'en' ? 'en' : card.targetLanguage;
}

/** Text to pronounce for a card's word in the learning language. */
function spokenWordFor(card: StudyCard): string {
  const lang = learningLanguageOf(card);
  const promptIsLearning = card.promptLanguage === lang;
  if (lang === 'ja' && card.entryKind === 'radical' && card.hiragana) {
    return card.hiragana.split('/')[0].trim();
  }
  if (lang === 'ja' && card.hiragana && card.entryKind !== 'kanji') {
    return promptIsLearning ? card.promptWord : card.correctTranslation;
  }
  if (promptIsLearning) {
    return card.spanishSide === 'prompt'
      ? formatSpanishWithArticle(card.promptWord, card.spanishArticle, true)
      : card.promptWord;
  }
  return card.spanishSide === 'target'
    ? formatSpanishWithArticle(card.correctTranslation, card.spanishArticle, true)
    : card.correctTranslation;
}

interface StudyArenaProps {
  profile: UserProfile;
  uiLang: UiLanguage;
  allCardsForDirection: StudyCard[];
  sessionQueueInitial: StudyCard[];
  srsMap: Record<string, SrsStateRecord>;
  todayStat?: DailyStat;
  activeDeck?: VocabularyDeck | null;
  activeChallengeId?: string | null;
  levelFilter: CefrLevel | 'ALL';
  onChangeDirection: (dir: StudyDirection) => void;
  onChangeLevel: (lvl: CefrLevel | 'ALL') => void;
  onClearDeck: () => void;
  onSubmitAnswer: (
    card: StudyCard,
    selectedSenseId: string,
    responseMs: number,
    isRetry: boolean,
  ) => Promise<AnswerSubmissionResult>;
  onCompleteSession: (summary: {
    totalUnique: number;
    firstAttemptCorrect: number;
    totalXp: number;
    durationMs: number;
    deckId?: string | null;
    challengeId?: string | null;
  }) => void;
  onRestartSession: () => void;
  /** Leaves the lesson (phone close button). */
  onExit?: () => void;
}

export function StudyArena({
  profile,
  uiLang,
  allCardsForDirection,
  sessionQueueInitial,
  srsMap,
  todayStat,
  activeDeck,
  activeChallengeId,
  levelFilter,
  onChangeDirection,
  onChangeLevel,
  onClearDeck,
  onSubmitAnswer,
  onCompleteSession,
  onRestartSession,
  onExit,
}: StudyArenaProps) {
  const [queue, setQueue] = useState<StudyCard[]>(sessionQueueInitial);
  const [retrySet, setRetrySet] = useState<Set<string>>(new Set());
  const [selectedOption, setSelectedOption] = useState<MultipleChoiceOption | null>(null);
  const [answerResult, setAnswerResult] = useState<AnswerSubmissionResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [infoHeld, setInfoHeld] = useState(false);
  const [infoToggled, setInfoToggled] = useState(false);
  // Phone: lesson settings (direction, audio, level) stay tucked away until asked for
  const [showSettings, setShowSettings] = useState(false);
  const [sessionXp, setSessionXp] = useState(0);
  const [firstAttemptCorrect, setFirstAttemptCorrect] = useState(0);
  const [uniqueAttempted, setUniqueAttempted] = useState<Set<string>>(new Set());
  const [sessionFinished, setSessionFinished] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() => loadAutoSpeak());
  const speechOk = isSpeechSupported();

  const cardStartRef = useRef<number>(Date.now());
  const sessionStartRef = useRef<number>(Date.now());

  useEffect(() => {
    setQueue(sessionQueueInitial);
    setRetrySet(new Set());
    setSelectedOption(null);
    setAnswerResult(null);
    setInfoHeld(false);
    setInfoToggled(false);
    setSessionXp(0);
    setFirstAttemptCorrect(0);
    setUniqueAttempted(new Set());
    setSessionFinished(false);
    setErrorMsg(null);
    cardStartRef.current = Date.now();
    sessionStartRef.current = Date.now();
  }, [sessionQueueInitial, profile.preferred_direction, levelFilter, activeDeck?.id]);

  const currentCard = queue[0] ?? null;
  const isCurrentRetry = currentCard ? retrySet.has(currentCard.senseId) : false;

  const promptSpokenText = currentCard
    ? currentCard.spanishSide === 'prompt'
      ? formatSpanishWithArticle(currentCard.promptWord, currentCard.spanishArticle, true)
      : currentCard.promptWord
    : '';

  const speakPrompt = useCallback(() => {
    if (!currentCard) return;
    speak(promptSpokenText, currentCard.promptLanguage);
  }, [currentCard, promptSpokenText]);

  const speakLearningWord = useCallback(() => {
    if (!currentCard) return;
    speak(spokenWordFor(currentCard), learningLanguageOf(currentCard));
  }, [currentCard]);

  // Auto-pronounce new prompts (only when the prompt itself is in the language being learned,
  // so audio never gives away the answer).
  useEffect(() => {
    if (!autoSpeak || !currentCard || sessionFinished) return;
    if (currentCard.promptLanguage !== learningLanguageOf(currentCard)) return;
    const id = window.setTimeout(speakPrompt, 250);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCard?.senseId, queue.length, autoSpeak, sessionFinished]);

  // After answering a card whose prompt was in the learner's own language, say the answer aloud.
  useEffect(() => {
    if (!autoSpeak || !currentCard || !selectedOption) return;
    if (currentCard.promptLanguage === learningLanguageOf(currentCard)) return;
    speakLearningWord();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOption]);

  const options = useMemo(() => {
    if (!currentCard) return [];
    return buildMultipleChoiceOptions(currentCard, allCardsForDirection);
    // Recompute only when the current card index/id or retry turn changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCard?.senseId, queue.length, allCardsForDirection]);

  const handleSelectOption = useCallback(
    async (opt: MultipleChoiceOption) => {
      if (!currentCard || selectedOption || isSubmitting) return;
      setIsSubmitting(true);
      setErrorMsg(null);
      const responseMs = Math.max(150, Date.now() - cardStartRef.current);

      try {
        const res = await onSubmitAnswer(currentCard, opt.senseId, responseMs, isCurrentRetry);
        setSelectedOption(opt);
        setAnswerResult(res);
        setSessionXp((prev) => prev + res.xpAwarded);

        if (!isCurrentRetry) {
          setUniqueAttempted((prev) => new Set(prev).add(currentCard.senseId));
          if (res.isCorrect) {
            setFirstAttemptCorrect((prev) => prev + 1);
          }
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t(uiLang, 'Unable to record answer. Please retry.', 'Yanıt kaydedilemedi. Tekrar deneyin.'),
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [currentCard, selectedOption, isSubmitting, onSubmitAnswer, isCurrentRetry, uiLang],
  );

  const handleContinue = useCallback(() => {
    if (!currentCard || !selectedOption || !answerResult) return;

    const rest = queue.slice(1);
    let nextQueue = rest;

    if (!answerResult.isCorrect) {
      // Missed words return after 3 intervening questions in the current session
      nextQueue = requeueMissedCard(rest, currentCard, 3);
      setRetrySet((prev) => new Set(prev).add(currentCard.senseId));
    } else if (isCurrentRetry) {
      setRetrySet((prev) => {
        const copy = new Set(prev);
        copy.delete(currentCard.senseId);
        return copy;
      });
    }

    setSelectedOption(null);
    setAnswerResult(null);
    setInfoHeld(false);
    setInfoToggled(false);
    cardStartRef.current = Date.now();

    if (nextQueue.length === 0) {
      setSessionFinished(true);
      onCompleteSession({
        totalUnique: Math.max(1, uniqueAttempted.size),
        firstAttemptCorrect,
        totalXp: sessionXp,
        durationMs: Date.now() - sessionStartRef.current,
        deckId: activeDeck?.id ?? null,
        challengeId: activeChallengeId ?? null,
      });
    } else {
      setQueue(nextQueue);
    }
  }, [
    currentCard,
    selectedOption,
    answerResult,
    queue,
    isCurrentRetry,
    onCompleteSession,
    uniqueAttempted.size,
    firstAttemptCorrect,
    sessionXp,
    activeDeck?.id,
    activeChallengeId,
  ]);

  // Keyboard shortcuts: 1-4 or A-D to answer, Enter/Space to continue, I to toggle info
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        (e.target instanceof HTMLElement && Boolean(e.target.closest('[data-hud-dropdown="true"]')))
      ) {
        return;
      }

      if (e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setInfoToggled((prev) => !prev);
        return;
      }

      if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (selectedOption) speakLearningWord();
        else speakPrompt();
        return;
      }

      if (selectedOption) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleContinue();
        }
        return;
      }

      const keyMap: Record<string, number> = {
        '1': 0,
        a: 0,
        '2': 1,
        b: 1,
        '3': 2,
        c: 2,
        '4': 3,
        d: 3,
      };
      const idx = keyMap[e.key.toLowerCase()];
      if (idx !== undefined && options[idx]) {
        e.preventDefault();
        void handleSelectOption(options[idx]);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedOption, options, handleContinue, handleSelectOption, speakPrompt, speakLearningWord]);

  const cardImage = useImage(currentCard?.imageRef);
  const dailyThreshold = getStreakRequirement(profile.daily_goal);
  const uniqueToday = todayStat?.unique_words_studied ?? 0;
  const dailyPct = Math.min(100, Math.round((uniqueToday / dailyThreshold) * 100));
  const showInfoPanel = infoHeld || infoToggled || Boolean(selectedOption);

  const totalUniqueSession = Math.max(sessionQueueInitial.length, uniqueAttempted.size);
  const completedCount = Math.max(0, totalUniqueSession - queue.length);

  // Result + Continue. On phones it is portalled to <body> and pinned to the bottom of the
  // screen (glass cards create their own containing block, so position: fixed can't live inside them).
  const renderResultBar = (pinned: boolean) => {
    if (!answerResult) return null;
    const tone = answerResult.isCorrect
      ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950'
      : 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950';
    return (
      <div
        className={
          pinned
            ? `fixed inset-x-0 bottom-0 z-50 flex items-center justify-between gap-3 border-t-2 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${tone}`
            : 'flex items-center justify-between gap-3'
        }
      >
                  <div className="flex items-center gap-2.5">
                    {answerResult.isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                    )}
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {answerResult.isCorrect
                          ? t(uiLang, 'Correct', 'Doğru')
                          : t(uiLang, 'Incorrect — Returning shortly', 'Yanlış — Kısa süre sonra tekrar sorulacak')}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                        {t(uiLang, 'Next review', 'Sonraki tekrar')}:{' '}
                        {formatIntervalLabel(answerResult.nextSrs.due, uiLang)}
                        {answerResult.xpAwarded > 0 && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                              +{answerResult.xpAwarded} XP
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleContinue}
                    className="va-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-extrabold uppercase tracking-wide whitespace-nowrap shrink-0 cursor-pointer lg:px-5 lg:py-2.5 lg:normal-case lg:tracking-normal"
                  >
                    {t(uiLang, 'Continue', 'Devam Et')}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                      </div>
    );
  };

  const sessionPct = Math.min(100, Math.round((completedCount / Math.max(1, totalUniqueSession)) * 100));

  return (
    <div className={`mx-auto max-w-5xl space-y-4 lg:space-y-6 ${selectedOption ? 'pb-28 lg:pb-0' : ''}`}>
      {/* Phone lesson bar: close · progress · settings, like a Duolingo lesson */}
      <div className="flex items-center gap-3 lg:hidden">
        <button
          type="button"
          onClick={onExit}
          aria-label={t(uiLang, 'Close lesson', 'Dersi kapat')}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="h-6 w-6" strokeWidth={2.75} aria-hidden="true" />
        </button>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div
            className="va-accent-bg h-full rounded-full shadow-[inset_0_-4px_0_rgba(0,0,0,0.12)] transition-[width] duration-300"
            style={{ width: `${Math.max(sessionPct, 3)}%` }}
          />
        </div>
        <span className="shrink-0 text-sm font-extrabold text-slate-500 tabular-nums">
          {Math.min(completedCount + 1, Math.max(1, totalUniqueSession))}/{totalUniqueSession}
        </span>
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          aria-expanded={showSettings}
          aria-label={t(uiLang, 'Lesson settings', 'Ders ayarları')}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full cursor-pointer ${
            showSettings ? 'va-accent-text bg-slate-200/70 dark:bg-slate-800' : 'text-slate-500'
          }`}
        >
          <SlidersHorizontal className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>

      {/* Study Configuration & Daily Goal Bar */}
      <section className={`va-card p-4 ${showSettings ? '' : 'hidden'} lg:block`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <HudDropdown<StudyDirection>
              ariaLabel={t(uiLang, 'Language Direction', 'Dil Yönü')}
              triggerPrefix={t(uiLang, 'Direction', 'Yön')}
              value={activeDeck ? activeDeck.direction : profile.preferred_direction}
              options={HUD_DIRECTIONS.map<HudDropdownOption<StudyDirection>>((dir) => ({
                value: dir,
                label: DIRECTION_LABELS[dir].short,
                subtitle: DIRECTION_LABELS[dir][uiLang],
              }))}
              onSelect={(dir) => onChangeDirection(dir)}
              minMenuWidthClass="min-w-[196px]"
            />

            {speechOk && (
              <button
                type="button"
                onClick={() => {
                  setAutoSpeak((prev) => {
                    saveAutoSpeak(!prev);
                    return !prev;
                  });
                }}
                aria-pressed={autoSpeak}
                title={t(uiLang, 'Auto-pronounce words (P to play)', 'Kelimeleri otomatik seslendir (P ile çal)')}
                className={`va-radius-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  autoSpeak ? 'va-btn-primary' : 'va-btn-secondary'
                }`}
              >
                {autoSpeak ? (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {t(uiLang, 'Audio', 'Ses')}
              </button>
            )}

            {!activeDeck && !profile.preferred_direction.includes('ja') && (
              <HudDropdown<CefrLevel | 'ALL'>
                ariaLabel={t(uiLang, 'Level Filter', 'Seviye Filtresi')}
                triggerPrefix={t(uiLang, 'Level', 'Düzey')}
                value={levelFilter}
                options={ALL_LEVELS.map<HudDropdownOption<CefrLevel | 'ALL'>>((lvl) => ({
                  value: lvl,
                  label: lvl === 'ALL' ? t(uiLang, 'All', 'Tümü') : lvl,
                }))}
                onSelect={(lvl) => onChangeLevel(lvl)}
                minMenuWidthClass="min-w-[136px]"
              />
            )}
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
              <Flame className="h-4 w-4" aria-hidden="true" />
              <span>
                {profile.streak_count} {t(uiLang, 'day streak', 'gün seri')}
              </span>
            </div>
            <span aria-hidden="true">·</span>
            <div className="flex items-center gap-2 tabular-nums">
              <span>
                {t(uiLang, 'Daily goal', 'Günlük hedef')}:{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {uniqueToday}/{dailyThreshold}
                </strong>
                {profile.daily_goal === 0
                  ? ` (${t(uiLang, 'Unlimited · 10 for streak', 'Sınırsız · seri için 10')})`
                  : ''}
              </span>
              <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                <div
                  className="va-accent-bg h-full transition-transform duration-200"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {activeDeck && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
            <div className="text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {activeDeck.title}
              </span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>{DIRECTION_LABELS[activeDeck.direction][uiLang]}</span>
              {activeChallengeId && (
                <>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {t(uiLang, 'Friend Deck Challenge Active', 'Arkadaş Deste Düellosu Aktif')}
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={onClearDeck}
              className="font-medium text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
            >
              {t(uiLang, 'Exit deck', 'Desteden çık')}
            </button>
          </div>
        )}
      </section>

      {/* Main Study Viewport */}
      {sessionFinished ? (
        <section className="va-card p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Trophy className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 text-balance">
            {t(uiLang, 'Session Complete', 'Oturum Tamamlandı')}
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {t(
              uiLang,
              'Your spaced-repetition intervals and daily statistics have been saved.',
              'Aralıklı tekrar aralıkların ve günlük istatistiklerin kaydedildi.',
            )}
          </p>

          <div className="mx-auto mt-6 grid max-w-lg grid-cols-3 gap-4 border-y border-slate-200 py-5 dark:border-slate-800">
            <div>
              <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {uniqueAttempted.size}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t(uiLang, 'Words Reviewed', 'Çalışılan Kelime')}
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold va-accent-text tabular-nums">
                {uniqueAttempted.size > 0
                  ? Math.round((firstAttemptCorrect / uniqueAttempted.size) * 100)
                  : 100}
                %
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t(uiLang, 'First-Try Accuracy', 'İlk Deneme Doğruluğu')}
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                +{sessionXp}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t(uiLang, 'XP Earned', 'Kazanılan XP')}
              </div>
            </div>
          </div>

          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={onRestartSession}
              className="va-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t(uiLang, 'Start Another Session', 'Yeni Oturum Başlat')}
            </button>
          </div>
        </section>
      ) : !currentCard ? (
        <section className="va-card p-8 text-center">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {t(uiLang, 'No vocabulary cards match this filter', 'Bu filtreye uygun kelime kartı bulunamadı')}
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {t(
              uiLang,
              'Try selecting "All" levels or import additional vocabulary in the Admin workspace.',
              '"Tümü" düzeyini seçin veya Yönetim ekranından ek kelime verisi içe aktarın.',
            )}
          </p>
          <button
            type="button"
            onClick={() => onChangeLevel('ALL')}
            className="va-btn-primary mt-4 px-4 py-2 text-sm font-semibold cursor-pointer"
          >
            {t(uiLang, 'Show All Levels', 'Tüm Düzeyleri Göster')}
          </button>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Primary Flashcard Stage */}
          <section className="va-card lg:col-span-8 p-4 sm:p-8">
            {/* Progress & Metadata Kicker */}
            <div className="hidden items-center justify-between gap-4 lg:flex">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{DIRECTION_LABELS[currentCard.direction][uiLang]}</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {currentCard.entryKind === 'radical' ? t(uiLang, 'Kanji building block', 'Kanji parçası') : currentCard.levelLabel}
                </span>
                {currentCard.entryKind && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {currentCard.entryKind === 'kanji'
                        ? t(uiLang, 'Kanji', 'Kanji')
                        : currentCard.entryKind === 'radical'
                          ? t(uiLang, 'Radical', 'Radikal')
                          : t(uiLang, 'Word', 'Kelime')}
                    </span>
                  </>
                )}
                {isCurrentRetry && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                      {t(uiLang, 'Retry in session (0 XP)', 'Oturum tekrarı (0 XP)')}
                    </span>
                  </>
                )}
              </div>
              <div className="text-sm font-extrabold text-slate-500 dark:text-slate-400 tabular-nums">
                {Math.min(completedCount + 1, totalUniqueSession)} / {totalUniqueSession}
              </div>
            </div>

            <div className="mt-3 hidden h-4 w-full overflow-hidden rounded-full bg-slate-200 lg:block dark:bg-slate-700">
              <div
                className="va-accent-bg h-full rounded-full shadow-[inset_0_-4px_0_rgba(0,0,0,0.12)] transition-[width] duration-300"
                style={{
                  width: `${Math.min(100, Math.round((completedCount / Math.max(1, totalUniqueSession)) * 100))}%`,
                }}
              />
            </div>

            {/* Prompt Word + Hold-to-Reveal Trigger */}
            <div className="my-3 flex flex-col items-center text-center sm:my-8">
              {cardImage && (
                <img
                  src={cardImage}
                  alt=""
                  className="mb-3 max-h-40 w-auto max-w-full rounded-xl object-contain sm:max-h-56"
                />
              )}
              <button
                type="button"
                onPointerDown={() => setInfoHeld(true)}
                onPointerUp={() => setInfoHeld(false)}
                onPointerLeave={() => setInfoHeld(false)}
                onPointerCancel={() => setInfoHeld(false)}
                onClick={() => setInfoToggled((prev) => !prev)}
                aria-expanded={showInfoPanel}
                aria-label={t(
                  uiLang,
                  'Press and hold or click to inspect word grammar and example context',
                  'Kelime bilgisini ve örnek cümleyi görmek için basılı tutun veya tıklayın',
                )}
                className="group select-none rounded-xl px-6 py-4 transition-colors hover:bg-slate-50/70 focus-visible:outline-2 focus-visible:outline-[var(--va-accent)] dark:hover:bg-slate-800/60 cursor-pointer"
              >
                {/* Japanese words: the reading sits above the word, like furigana */}
                {currentCard.promptLanguage === 'ja' &&
                  (currentCard.entryKind ?? 'vocab') === 'vocab' &&
                  currentCard.hiragana &&
                  currentCard.hiragana !== currentCard.promptWord && (
                    <span className="mb-1 block text-base font-bold text-slate-500 sm:text-lg dark:text-slate-400">
                      {currentCard.hiragana}
                    </span>
                  )}
                <span className="block font-display text-4xl font-black tracking-tight text-slate-900 sm:text-5xl dark:text-slate-50">
                  {currentCard.spanishSide === 'prompt'
                    ? formatSpanishWithArticle(
                        currentCard.promptWord,
                        currentCard.spanishArticle,
                        true,
                      )
                    : currentCard.promptWord}
                </span>
                <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 group-hover:text-slate-700 sm:mt-3 dark:text-slate-400 dark:group-hover:text-slate-200">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sm:hidden">{t(uiLang, 'Tap the word for details', 'Ayrıntılar için kelimeye dokun')}</span>
                  <span className="hidden sm:inline">
                    {t(
                      uiLang,
                      'Hold word or press I for grammar & example',
                      'Dilbilgisi ve örnek için kelimeye basılı tutun veya I tuşuna basın',
                    )}
                  </span>
                </span>
              </button>
              {speechOk && (
                <button
                  type="button"
                  onClick={speakPrompt}
                  aria-label={t(uiLang, 'Play pronunciation', 'Telaffuzu dinle')}
                  title={t(uiLang, 'Play pronunciation (P)', 'Telaffuzu dinle (P)')}
                  className="va-btn-secondary va-radius-sm mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  {t(uiLang, 'Listen', 'Dinle')}
                </button>
              )}
            </div>

            {/* 4 Multiple-Choice Answers */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {options.map((opt) => {
                const isSelected = selectedOption?.senseId === opt.senseId;
                const isRevealed = Boolean(selectedOption);

                let buttonStyle =
                  'va-subcard text-slate-900 hover:border-[var(--va-accent)] dark:text-slate-100';

                if (isRevealed) {
                  if (opt.isCorrect) {
                    buttonStyle =
                      'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-100';
                  } else if (isSelected && !opt.isCorrect) {
                    buttonStyle =
                      'border-rose-600 bg-rose-50 text-rose-950 dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-100';
                  } else {
                    buttonStyle =
                      'va-subcard opacity-60';
                  }
                }

                return (
                  <button
                    key={opt.senseId}
                    type="button"
                    disabled={Boolean(selectedOption) || isSubmitting}
                    onClick={() => void handleSelectOption(opt)}
                    className={`flex min-h-[72px] items-center justify-between gap-2 border-2 border-b-4 px-3 py-2.5 sm:min-h-[64px] sm:gap-3 sm:px-4 sm:py-3 text-left transition-all duration-100 active:translate-y-0.5 active:border-b-2 focus-visible:outline-2 focus-visible:outline-[var(--va-accent)] cursor-pointer disabled:cursor-default va-radius-sm ${buttonStyle}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-slate-200 text-sm font-extrabold text-slate-400 sm:flex dark:border-slate-600">
                        {opt.label}
                      </span>
                      <span className="line-clamp-2 break-words text-base font-bold leading-snug sm:text-lg">
                        {opt.spanishSide === 'target' && isRevealed
                          ? formatSpanishWithArticle(opt.translationText, opt.spanishArticle, true)
                          : opt.translationText}
                      </span>
                    </div>

                    {isRevealed && opt.isCorrect && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    )}
                    {isRevealed && isSelected && !opt.isCorrect && (
                      <XCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {errorMsg && (
              <p className="mt-4 text-sm font-medium text-rose-600 dark:text-rose-400" role="alert">
                {errorMsg}
              </p>
            )}

            {/* Post-Answer Feedback + All 4 Opposite-Language Translations */}
            {selectedOption && answerResult && (
              <div className="mt-4 sm:mt-6">
                {createPortal(<div className="lg:hidden">{renderResultBar(true)}</div>, document.body)}
                <div className="mb-4 hidden lg:block">{renderResultBar(false)}</div>

                {/* Translation of ALL 4 Options in Opposite Language */}
                <div className="va-inset p-4 lg:mt-4">
                  <div className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {t(uiLang, 'All four choices translated', 'Dört şıkkın karşılıkları')}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {options.map((opt) => {
                      const leftWord =
                        opt.spanishSide === 'target'
                          ? formatSpanishWithArticle(opt.translationText, opt.spanishArticle, true)
                          : opt.translationText;
                      const rightWord =
                        opt.spanishSide === 'prompt'
                          ? formatSpanishWithArticle(opt.promptWord, opt.spanishArticle, true)
                          : opt.promptWord;
                      return (
                        <div
                          key={opt.senseId}
                          className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${
                            opt.isCorrect
                              ? 'bg-emerald-100/70 font-semibold text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-100'
                              : 'bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          <span>{leftWord}</span>
                          <span className="text-slate-400" aria-hidden="true">=</span>
                          <span className="inline-flex items-center gap-1.5">
                            {rightWord}
                            {speechOk && (
                              <button
                                type="button"
                                onClick={() => {
                                  const lang = learningLanguageOf(currentCard);
                                  speak(
                                    lang === currentCard.promptLanguage ? rightWord : leftWord,
                                    lang,
                                  );
                                }}
                                aria-label={t(uiLang, 'Play pronunciation', 'Telaffuzu dinle')}
                                className="opacity-60 hover:opacity-100 cursor-pointer"
                              >
                                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Word Information & SRS Inspector Side Panel */}
          <aside className={`lg:col-span-4 space-y-4 ${infoHeld || infoToggled ? '' : 'hidden'} lg:block`}>
            <div className="va-card p-6">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Info className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  {t(uiLang, 'Word Information', 'Kelime Bilgisi')}
                </h3>
                <button
                  type="button"
                  onClick={() => setInfoToggled((prev) => !prev)}
                  className="va-accent-text text-xs font-semibold hover:underline cursor-pointer"
                >
                  {showInfoPanel
                    ? t(uiLang, 'Hide', 'Gizle')
                    : t(uiLang, 'Reveal (I)', 'Göster (I)')}
                </button>
              </div>

              {showInfoPanel ? (
                <div className="mt-4 space-y-3 text-sm">
                  <div className="grid grid-cols-2 gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {t(uiLang, 'Part of Speech', 'Sözcük Türü')}
                      </div>
                      <div className="font-semibold capitalize text-slate-900 dark:text-slate-100">
                        {currentCard.partOfSpeech}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {t(uiLang, 'Level', 'Düzey')}
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {currentCard.entryKind === 'radical' ? t(uiLang, 'Radical', 'Radikal') : currentCard.levelLabel}
                      </div>
                    </div>
                  </div>

                  {currentCard.spanishSide && currentCard.partOfSpeech === 'noun' && (
                    <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {t(uiLang, 'Spanish Article & Gender', 'İspanyolca Artikel ve Cinsiyet')}
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {currentCard.spanishArticle ?? '—'} ·{' '}
                        {currentCard.spanishGender === 'f'
                          ? t(uiLang, 'Feminine', 'Dişil')
                          : currentCard.spanishGender === 'm'
                            ? t(uiLang, 'Masculine', 'Eril')
                            : '—'}
                      </div>
                    </div>
                  )}

                  {(currentCard.frenchGender || currentCard.plural || currentCard.pronunciation) && (
                    <div className="space-y-1.5 border-b border-slate-100 pb-3 dark:border-slate-800">
                      {currentCard.frenchGender && (
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {t(uiLang, 'Gender', 'Cinsiyet')}
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {currentCard.frenchGender === 'f'
                              ? t(uiLang, 'Feminine (f)', 'Dişil (f)')
                              : currentCard.frenchGender === 'm'
                                ? t(uiLang, 'Masculine (m)', 'Eril (m)')
                                : t(uiLang, 'Masculine / Feminine (m/f)', 'Eril / Dişil (m/f)')}
                          </div>
                        </div>
                      )}
                      {currentCard.plural && (
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {t(uiLang, 'Plural', 'Çoğul')}
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {currentCard.plural}
                          </div>
                        </div>
                      )}
                      {currentCard.pronunciation && (
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {t(uiLang, 'Pronunciation', 'Telaffuz')}
                          </div>
                          <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {currentCard.pronunciation}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {(currentCard.promptLanguage === 'ja' || currentCard.targetLanguage === 'ja') && (
                    <div className="space-y-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {t(uiLang, 'Entry Type', 'Kayıt Türü')}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {currentCard.entryKind === 'kanji'
                            ? t(uiLang, 'Kanji', 'Kanji')
                            : currentCard.entryKind === 'radical'
                              ? t(uiLang, 'Radical (kanji building block)', 'Radikal (kanji parçası)')
                              : t(uiLang, 'Word', 'Kelime')}
                          {currentCard.strokeCount ? ` · ${currentCard.strokeCount} ${t(uiLang, 'strokes', 'çizgi')}` : ''}
                        </span>
                      </div>

                      <StrokeOrder
                        uiLang={uiLang}
                        text={
                          currentCard.kanji ||
                          (currentCard.promptLanguage === 'ja' ? currentCard.promptWord : currentCard.correctTranslation)
                        }
                      />

                      {currentCard.hiragana && (
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {currentCard.entryKind === 'radical' ? t(uiLang, 'Japanese name', 'Japonca adı') : t(uiLang, 'Reading', 'Okunuş')}
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {currentCard.hiragana}
                          </div>
                        </div>
                      )}
                      {currentCard.katakana && (
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">Katakana</div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {currentCard.katakana}
                          </div>
                        </div>
                      )}
                      {currentCard.romaji && (
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">Romaji</div>
                          <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {currentCard.romaji}
                          </div>
                        </div>
                      )}
                      {currentCard.onyomi && (
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">Onyomi</div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {currentCard.onyomi}
                            {currentCard.onyomiNote ? (
                              <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                                ({currentCard.onyomiNote})
                              </span>
                            ) : null}
                          </div>
                        </div>
                      )}
                      {currentCard.kunyomi && (
                        <div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">Kunyomi</div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {currentCard.kunyomi}
                            {currentCard.kunyomiNote ? (
                              <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                                ({currentCard.kunyomiNote})
                              </span>
                            ) : null}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {(currentCard.frequencyRank || currentCard.corpusSource) && (
                    <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {t(uiLang, 'Corpus Metadata', 'Veri Kümesi Bilgisi')}
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {currentCard.corpusSource ? currentCard.corpusSource : 'lexicon'}
                        {currentCard.frequencyRank ? ` · #${currentCard.frequencyRank}` : ''}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {currentCard.entryKind === 'radical'
                        ? t(uiLang, 'Kanji that use it', 'Bunu kullanan kanjiler')
                        : currentCard.entryKind === 'kanji'
                          ? t(uiLang, 'Example words', 'Örnek kelimeler')
                          : t(uiLang, 'Example', 'Örnek')}
                    </div>
                    <p className="mt-1 text-slate-800 dark:text-slate-200 leading-relaxed">
                      {currentCard.exampleSentence ||
                        t(
                          uiLang,
                          'No example sentence attached to this frequency entry.',
                          'Bu frekans kaydında örnek cümle bulunmuyor.',
                        )}
                    </p>
                  </div>

                  {/* CRITICAL: Never expose example translation before answer submission */}
                  {selectedOption && currentCard.exampleTranslation ? (
                    <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {t(uiLang, 'Example Translation', 'Örnek Çevirisi')}
                      </div>
                      <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                        {currentCard.exampleTranslation}
                      </p>
                    </div>
                  ) : !selectedOption ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t(
                        uiLang,
                        'Translation stays hidden until you submit an answer.',
                        'Çeviri siz yanıt verene kadar gizli tutulur.',
                      )}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {t(
                    uiLang,
                    'Press and hold the word card (or press I) to inspect part of speech, Spanish gender/article, level, and an example sentence without revealing the answer.',
                    'Yanıtı görmeden sözcük türünü, İspanyolca artikel/cinsiyetini, düzeyi ve örnek cümleyi incelemek için kelimeye basılı tutun (veya I tuşuna basın).',
                  )}
                </p>
              )}
            </div>

          </aside>
        </div>
      )}
    </div>
  );
}
