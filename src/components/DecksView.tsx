import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ClipboardPaste,
  Download,
  Flag,
  Gamepad2,
  Globe,
  ImagePlus,
  LayoutGrid,
  Link2,
  Pin,
  PinOff,
  Play,
  Plus,
  Rocket,
  Send,
  Share2,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  FriendshipRecord,
  RawVocabEntry,
  StudyDirection,
  UiLanguage,
  UserProfile,
  VocabularyDeck,
} from '../types/vocab';
import { DIRECTION_LABELS, t } from '../lib/i18n';
import { buildStudyCardsForDirection } from '../lib/vocabLoader';
import { levelSystemFor } from '../lib/levels';
import { resizeImageToDataUrl } from '../lib/images';
import type { GameKind } from './GamesView';
import { cloudEnabled, fetchCommunityDecks, reportDeck, type CommunityDeck } from '../lib/cloud';
import { parseCustomCards, type CustomCardInput } from '../lib/customCards';
import { COURSES } from './HomeView';
import { COURSE_ICON, iconUrl, pinKey, togglePin, usePins } from '../lib/pins';
import { AiDeckMaker } from './AiDeckMaker';
import { AnkiImportButton } from './AnkiImportButton';
import { PublishConfirmModal, RateDeckModal } from './CommunityModals';

export type { CustomCardInput };

interface DecksViewProps {
  profile: UserProfile;
  uiLang: UiLanguage;
  decks: VocabularyDeck[];
  entries: RawVocabEntry[];
  friends: FriendshipRecord[];
  signedIn: boolean;
  onStartDeck: (deck: VocabularyDeck) => void;
  onCreateDeck: (
    deck: Omit<VocabularyDeck, 'id' | 'owner_id' | 'share_code' | 'created_at'>,
    customCards?: CustomCardInput[],
  ) => Promise<VocabularyDeck>;
  onPublishDeck: (deck: VocabularyDeck) => Promise<void>;
  onImportCommunityDeck: (deck: CommunityDeck) => void;
  onPlayGame: (deck: VocabularyDeck, game: GameKind) => void;
  /** Bumped by the home "+ Add" menu to open the deck maker ('paste' opens the import box). */
  builderRequest?: { n: number; mode: 'write' | 'paste' | 'ai' | 'anki' } | null;
  onRequestSignIn: () => void;
  onChallengeFriend: (deck: VocabularyDeck, friendId: string) => Promise<void>;
  onStartCourse: (direction: StudyDirection, deckId?: string) => void;
}

const DIRECTIONS: StudyDirection[] = ['es-en', 'en-es', 'fr-en', 'en-fr', 'ja-en', 'en-ja', 'en-tr', 'tr-en', 'tr-tr', 'en-en'];

interface CardRow {
  key: number;
  front: string;
  back: string;
  image: string | null;
  /** Wrong answers for multiple choice (AI deck maker or typed) */
  choices: string[];
}

let rowKey = 0;
const emptyRow = (): CardRow => ({ key: ++rowKey, front: '', back: '', image: null, choices: [] });

/** The language a direction is "about" — used to pick its level scale. */
function courseOf(direction: StudyDirection): string {
  const [a, b] = direction.split('-');
  if (a === b) return 'exam'; // same-language decks: TYT, AYT, SAT …
  if ((a === 'en' && b === 'tr') || (a === 'tr' && b === 'en')) return 'en';
  return a === 'en' || a === 'tr' ? b : a;
}

export function DecksView({
  profile,
  uiLang,
  decks,
  entries,
  friends,
  signedIn,
  onStartDeck,
  onCreateDeck,
  onPublishDeck,
  onImportCommunityDeck,
  onPlayGame,
  builderRequest,
  onRequestSignIn,
  onChallengeFriend,
  onStartCourse,
}: DecksViewProps) {
  const pins = usePins();
  const [filterDir, setFilterDir] = useState<StudyDirection | 'ALL'>('ALL');
  const [showBuilder, setShowBuilder] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [challengeDeckId, setChallengeDeckId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Builder state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [direction, setDirection] = useState<StudyDirection>('es-en');
  const levelSystem = levelSystemFor(courseOf(direction));
  const [level, setLevel] = useState<string>(levelSystem.levels[0]);
  const [source, setSource] = useState<'pick' | 'write'>('pick');
  const [rows, setRows] = useState<CardRow[]>(() => [emptyRow(), emptyRow(), emptyRow()]);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [publishAfterSave, setPublishAfterSave] = useState(false);
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [selectedSenseIds, setSelectedSenseIds] = useState<string[]>([]);
  const [showAi, setShowAi] = useState(false);
  const [importedFrom, setImportedFrom] = useState<'anki' | 'ai' | undefined>(undefined);
  const [publishDeck, setPublishDeck] = useState<VocabularyDeck | null>(null);
  const [rateTarget, setRateTarget] = useState<VocabularyDeck | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!levelSystem.levels.includes(level)) setLevel(levelSystem.levels[0]);
  }, [levelSystem, level]);

  const acceptedFriends = useMemo(() => friends.filter((f) => f.status === 'accepted'), [friends]);

  const builderCandidates = useMemo(() => {
    return buildStudyCardsForDirection(entries, direction).filter(
      (c) => c.cefrLevel === level || c.levelLabel === level || c.jlptLevel === level,
    );
  }, [entries, direction, level]);

  const customCards = useMemo<CustomCardInput[]>(
    () =>
      rows
        .filter((r) => r.front.trim() && r.back.trim())
        .map((r) => ({
          front: r.front.trim(),
          back: r.back.trim(),
          image: r.image,
          choices: r.choices.map((c) => c.trim()).filter(Boolean).slice(0, 3),
        })),
    [rows],
  );
  const pastePreview = useMemo(() => parseCustomCards(pasteText), [pasteText]);

  const updateRow = (key: number, patch: Partial<CardRow>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const addPastedRows = () => {
    if (pastePreview.length === 0) return;
    setRows((prev) => [
      ...prev.filter((r) => r.front.trim() || r.back.trim() || r.image),
      ...pastePreview.map((c) => ({ ...emptyRow(), front: c.front, back: c.back })),
    ]);
    setPasteText('');
    setShowPaste(false);
  };

  const pickRowImage = async (key: number, file: File | undefined) => {
    if (!file) return;
    try {
      // Small, so hundreds of cards still fit in the browser
      updateRow(key, { image: await resizeImageToDataUrl(file, 360, 0.72) });
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  // Opened from the home "+ Add" menu
  useEffect(() => {
    if (!builderRequest) return;
    setShowBuilder(true);
    setSource('write');
    setShowPaste(builderRequest.mode === 'paste' || builderRequest.mode === 'anki');
    setShowAi(builderRequest.mode === 'ai');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [builderRequest]);

  const filteredDecks = useMemo(() => {
    if (filterDir === 'ALL') return decks;
    return decks.filter((d) => d.direction === filterDir);
  }, [decks, filterDir]);

  const handleCopyShareLink = (deck: VocabularyDeck) => {
    const url = `${window.location.origin}${import.meta.env.BASE_URL}?deck=${deck.share_code}`;
    void navigator.clipboard?.writeText(url);
    setCopiedId(deck.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const toggleWord = (senseId: string) => {
    setSelectedSenseIds((prev) =>
      prev.includes(senseId) ? prev.filter((id) => id !== senseId) : [...prev, senseId],
    );
  };

  const handlePickCover = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      setCoverImage(await resizeImageToDataUrl(file));
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const cardCount = source === 'pick' ? selectedSenseIds.length : customCards.length;

  const handleSubmitDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || cardCount === 0) return;
    setErrorMsg(null);
    const created = await onCreateDeck(
      {
        owner_username: profile.username,
        title: title.trim(),
        description: description.trim(),
        direction,
        cefr_level: level as VocabularyDeck['cefr_level'],
        is_public: isPublic,
        is_official: false,
        sense_ids: source === 'pick' ? selectedSenseIds : [],
        cover_image: coverImage,
        publish_status: 'private',
        ...(source === 'write' && importedFrom ? { imported_from: importedFrom } : {}),
      },
      source === 'write' ? customCards : undefined,
    );

    const msg = t(uiLang, 'Deck saved. It’s ready to study.', 'Deste kaydedildi. Çalışmaya hazır.');
    if (publishAfterSave) setPublishDeck(created);

    setTitle('');
    setDescription('');
    setSelectedSenseIds([]);
    setRows([emptyRow(), emptyRow(), emptyRow()]);
    setPasteText('');
    setShowPaste(false);
    setCoverImage(null);
    setPublishAfterSave(false);
    setImportedFrom(undefined);
    setShowAi(false);
    setShowBuilder(false);
    setStatusMsg(msg);
  };

  const ownDecks = filteredDecks.filter((d) => !d.is_official);
  const curatedDecks = filteredDecks.filter((d) => d.is_official);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-slate-900 dark:text-slate-100">
            {t(uiLang, 'Decks', 'Desteler')}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowBuilder((prev) => !prev)}
          className="va-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {showBuilder ? t(uiLang, 'Close', 'Kapat') : t(uiLang, 'New deck', 'Yeni deste')}
        </button>
      </div>

      {statusMsg && (
        <div className="va-card flex items-start justify-between gap-3 px-4 py-3 text-sm text-slate-800 dark:text-slate-200">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="text-xs underline cursor-pointer">
            {t(uiLang, 'OK', 'Tamam')}
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Deck builder */}
      {showBuilder && (
        <form onSubmit={(e) => void handleSubmitDeck(e)} className="va-card space-y-5 p-6">
          <h2 className="font-display text-xl text-slate-900 dark:text-slate-100">
            {t(uiLang, 'New deck', 'Yeni deste')}
          </h2>

          <div className="grid gap-5 sm:grid-cols-[160px_1fr]">
            {/* Cover image */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t(uiLang, 'Cover image', 'Kapak görseli')}
              </span>
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="va-inset mt-1.5 flex aspect-[4/3] w-full items-center justify-center overflow-hidden text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {coverImage ? (
                  <img src={coverImage} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex flex-col items-center gap-1 text-xs">
                    <ImagePlus className="h-6 w-6" aria-hidden="true" />
                    {t(uiLang, 'Add image', 'Görsel ekle')}
                  </span>
                )}
              </button>
              {coverImage && (
                <button
                  type="button"
                  onClick={() => setCoverImage(null)}
                  className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500 hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  {t(uiLang, 'Remove', 'Kaldır')}
                </button>
              )}
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void handlePickCover(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="deck-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t(uiLang, 'Title', 'Başlık')}
                </label>
                <input
                  id="deck-title"
                  type="text"
                  required
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t(uiLang, 'e.g. Kitchen words', 'ör. Mutfak kelimeleri')}
                  className="va-input mt-1.5 w-full px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="deck-direction" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t(uiLang, 'Language', 'Dil')}
                  </label>
                  <select
                    id="deck-direction"
                    value={direction}
                    onChange={(e) => {
                      setDirection(e.target.value as StudyDirection);
                      setSelectedSenseIds([]);
                    }}
                    className="va-input mt-1.5 w-full px-3 py-2 text-sm"
                  >
                    {DIRECTIONS.map((d) => (
                      <option key={d} value={d}>
                        {DIRECTION_LABELS[d][uiLang]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="deck-level" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t(uiLang, 'Level', 'Seviye')} ({levelSystem.name})
                  </label>
                  <select
                    id="deck-level"
                    value={level}
                    onChange={(e) => {
                      setLevel(e.target.value);
                      setSelectedSenseIds([]);
                    }}
                    className="va-input mt-1.5 w-full px-3 py-2 text-sm"
                  >
                    {levelSystem.levels.map((l) => (
                      <option key={l} value={l}>
                        {levelSystem.labels[l]?.[uiLang] ?? l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="deck-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t(uiLang, 'Description', 'Açıklama')}
                </label>
                <input
                  id="deck-desc"
                  type="text"
                  maxLength={180}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t(uiLang, 'Optional — what’s in it?', 'İsteğe bağlı — içinde ne var?')}
                  className="va-input mt-1.5 w-full px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Card source */}
          <div>
            <div className="va-inset inline-flex p-1">
              {(['pick', 'write'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSource(mode)}
                  className={`px-3 py-1.5 text-xs font-semibold va-radius-xs cursor-pointer ${
                    source === mode
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {mode === 'pick'
                    ? t(uiLang, 'Pick words from Osmo', 'Osmo’dan kelime seç')
                    : t(uiLang, 'Write my own cards', 'Kendi kartlarımı yaz')}
                </button>
              ))}
            </div>

            {source === 'pick' ? (
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    {selectedSenseIds.length} {t(uiLang, 'selected', 'seçili')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedSenseIds(builderCandidates.map((c) => c.senseId))}
                    disabled={builderCandidates.length === 0}
                    className="va-accent-text text-xs font-semibold hover:underline disabled:opacity-40 cursor-pointer"
                  >
                    {t(uiLang, 'Select all at this level', 'Bu seviyedekilerin hepsini seç')}
                  </button>
                </div>
                <div className="mt-2 grid max-h-56 gap-2 overflow-y-auto rounded-xl border border-slate-200 p-3 sm:grid-cols-3 dark:border-slate-800">
                  {builderCandidates.length === 0 && (
                    <p className="text-xs text-slate-500 sm:col-span-3">
                      {t(uiLang, 'No words at this level yet.', 'Bu seviyede henüz kelime yok.')}
                    </p>
                  )}
                  {builderCandidates.slice(0, 150).map((card) => {
                    const picked = selectedSenseIds.includes(card.senseId);
                    return (
                      <button
                        key={card.senseId}
                        type="button"
                        onClick={() => toggleWord(card.senseId)}
                        aria-pressed={picked}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                          picked
                            ? 'border-[var(--va-accent)] bg-[var(--va-accent-soft)] text-slate-900 dark:text-slate-100'
                            : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                        }`}
                      >
                        <span className="truncate font-semibold">{card.promptWord}</span>
                        <span className="ml-2 truncate text-slate-500 dark:text-slate-400">{card.correctTranslation}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 tabular-nums">
                    {customCards.length} {t(uiLang, 'cards ready', 'kart hazır')}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAi((v) => !v)}
                      aria-pressed={showAi}
                      className="va-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      {t(uiLang, 'Make with AI', 'AI ile yap')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPaste((v) => !v)}
                      className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                      {t(uiLang, 'Import from Quizlet / Anki', 'Quizlet / Anki’den aktar')}
                    </button>
                  </div>
                </div>

                {showAi && (
                  <AiDeckMaker
                    uiLang={uiLang}
                    signedIn={signedIn}
                    onRequestSignIn={onRequestSignIn}
                    onCards={(result) => {
                      setRows((prev) => [
                        ...prev.filter((r) => r.front.trim() || r.back.trim() || r.image),
                        ...result.cards.map((c) => ({ ...emptyRow(), front: c.front, back: c.back, choices: c.choices ?? [] })),
                      ]);
                      if (!title.trim()) setTitle(result.title.slice(0, 80));
                      setImportedFrom('ai');
                      setShowAi(false);
                      setStatusMsg(
                        t(
                          uiLang,
                          `${result.cards.length} cards made. Check them below, then save the deck.`,
                          `${result.cards.length} kart yapıldı. Aşağıda kontrol et, sonra desteyi kaydet.`,
                        ),
                      );
                    }}
                  />
                )}

                {showPaste && (
                  <div className="va-inset space-y-2 p-3">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {t(
                        uiLang,
                        'Quizlet: open a set → ⋯ → Export → Copy text. Anki: File → Export → “Notes in plain text”. Or type one card per line as “front - back”.',
                        'Quizlet: seti aç → ⋯ → Dışa aktar → Metni kopyala. Anki: Dosya → Dışa aktar → “Notes in plain text”. Ya da her satıra “ön - arka” yaz.',
                      )}
                    </p>
                    <AnkiImportButton
                      uiLang={uiLang}
                      onCards={async (deckName, cards) => {
                        setImportedFrom('anki');
                        if (cards.length <= 300) {
                          setRows((prev) => [
                            ...prev.filter((r) => r.front.trim() || r.back.trim() || r.image),
                            ...cards.map((c) => ({
                              ...emptyRow(),
                              front: c.front,
                              back: c.back,
                              image: c.image ?? null,
                              choices: c.choices ?? [],
                            })),
                          ]);
                          if (!title.trim()) setTitle(deckName.slice(0, 80));
                          setShowPaste(false);
                          setStatusMsg(
                            t(uiLang, `${cards.length} cards imported. Check them, then save.`, `${cards.length} kart aktarıldı. Kontrol et, sonra kaydet.`),
                          );
                          return;
                        }
                        // Big decks go straight in; editing thousands of rows here would be slow
                        await onCreateDeck(
                          {
                            owner_username: profile.username,
                            title: (title.trim() || deckName).slice(0, 80),
                            description: description.trim(),
                            direction,
                            cefr_level: level as VocabularyDeck['cefr_level'],
                            is_public: false,
                            is_official: false,
                            sense_ids: [],
                            cover_image: coverImage,
                            publish_status: 'private',
                            imported_from: 'anki',
                          },
                          cards,
                        );
                        setShowBuilder(false);
                        setImportedFrom(undefined);
                        setStatusMsg(
                          t(
                            uiLang,
                            `“${deckName}” imported with ${cards.length.toLocaleString()} cards. It’s in Your decks.`,
                            `“${deckName}” ${cards.length.toLocaleString()} kartla aktarıldı. Destelerin bölümünde.`,
                          ),
                        );
                      }}
                    />
                    <textarea
                      rows={6}
                      value={pasteText}
                      onChange={(e) => setPasteText(e.target.value)}
                      placeholder={'la cuchara\tspoon\nel tenedor - fork\nel cuchillo | knife'}
                      className="va-input w-full px-3 py-2 text-sm"
                      aria-label={t(uiLang, 'Pasted cards', 'Yapıştırılan kartlar')}
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500 tabular-nums">
                        {pastePreview.length} {t(uiLang, 'cards found', 'kart bulundu')}
                      </span>
                      <button
                        type="button"
                        onClick={addPastedRows}
                        disabled={pastePreview.length === 0}
                        className="va-btn-primary px-3 py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        {t(uiLang, 'Add these cards', 'Bu kartları ekle')}
                      </button>
                    </div>
                  </div>
                )}

                <ol className="space-y-2">
                  {rows.map((row, i) => (
                    <li key={row.key} className="va-inset flex items-start gap-2 p-2 sm:items-center">
                      <span className="mt-2.5 w-5 shrink-0 text-center text-xs font-bold text-slate-400 tabular-nums sm:mt-0">
                        {i + 1}
                      </span>
                      <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                        <input
                          data-row-front
                          value={row.front}
                          onChange={(e) => updateRow(row.key, { front: e.target.value })}
                          placeholder={t(uiLang, 'Term', 'Terim')}
                          aria-label={t(uiLang, `Card ${i + 1} term`, `Kart ${i + 1} terim`)}
                          className="va-input w-full px-3 py-2 text-sm"
                        />
                        <input
                          value={row.back}
                          onChange={(e) => updateRow(row.key, { back: e.target.value })}
                          onKeyDown={(e) => {
                            // Tab/Enter on the last definition adds a new row, like Quizlet
                            if ((e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) && i === rows.length - 1) {
                              e.preventDefault();
                              setRows((prev) => [...prev, emptyRow()]);
                              setTimeout(() => {
                                const inputs = document.querySelectorAll<HTMLInputElement>('[data-row-front]');
                                inputs[inputs.length - 1]?.focus();
                              }, 0);
                            }
                          }}
                          placeholder={t(uiLang, 'Definition', 'Tanım')}
                          aria-label={t(uiLang, `Card ${i + 1} definition`, `Kart ${i + 1} tanım`)}
                          className="va-input w-full px-3 py-2 text-sm"
                        />
                        {row.choices.length > 0 && (
                          <input
                            value={row.choices.join('; ')}
                            onChange={(e) => updateRow(row.key, { choices: e.target.value.split(';').map((c) => c.trimStart()) })}
                            aria-label={t(uiLang, `Card ${i + 1} wrong answers`, `Kart ${i + 1} yanlış cevaplar`)}
                            title={t(uiLang, 'Wrong answers for multiple choice, separated by ;', 'Çoktan seçmeli için yanlış cevaplar, ; ile ayır')}
                            className="va-input w-full px-3 py-1.5 text-xs text-slate-500 sm:col-span-2"
                          />
                        )}
                      </div>
                      <label
                        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-slate-300 text-slate-400 hover:text-slate-600 dark:border-slate-600"
                        title={t(uiLang, 'Add a picture', 'Resim ekle')}
                      >
                        {row.image ? (
                          <img src={row.image} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <ImagePlus className="h-4 w-4" aria-hidden="true" />
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          aria-label={t(uiLang, `Picture for card ${i + 1}`, `Kart ${i + 1} resmi`)}
                          onChange={(e) => {
                            void pickRowImage(row.key, e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== row.key) : [emptyRow()]))
                        }
                        aria-label={t(uiLang, `Remove card ${i + 1}`, `Kart ${i + 1}’i sil`)}
                        className="mt-2 shrink-0 text-slate-400 hover:text-rose-500 cursor-pointer sm:mt-0"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ol>
                <button
                  type="button"
                  onClick={() => setRows((prev) => [...prev, emptyRow()])}
                  className="va-btn-secondary inline-flex w-full items-center justify-center gap-1.5 px-3 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {t(uiLang, 'Add card', 'Kart ekle')}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="va-range h-4 w-4"
              />
              {t(uiLang, 'Anyone with the link can study it', 'Bağlantısı olan herkes çalışabilir')}
            </label>

            <label
              className={`flex items-start gap-2 text-sm ${
                cloudEnabled ? 'text-slate-700 dark:text-slate-300 cursor-pointer' : 'text-slate-400'
              }`}
            >
              <input
                type="checkbox"
                disabled={!cloudEnabled}
                checked={publishAfterSave}
                onChange={(e) => {
                  if (e.target.checked && !signedIn) {
                    onRequestSignIn();
                    return;
                  }
                  setPublishAfterSave(e.target.checked);
                }}
                className="va-range mt-0.5 h-4 w-4"
              />
              <span>
                {t(uiLang, 'Publish to Community decks', 'Topluluk destelerinde yayınla')}
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  {cloudEnabled
                    ? t(
                        uiLang,
                        'You’ll confirm you made the cards. A quick review checks it, then everyone can find and rate it.',
                        'Kartları senin yaptığını onaylayacaksın. Kısa bir incelemeden sonra herkes bulup puanlayabilir.',
                      )
                    : t(uiLang, 'Opens once accounts are live.', 'Hesaplar açılınca kullanılabilir.')}
                </span>
              </span>
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!title.trim() || cardCount === 0}
                className="va-btn-primary px-5 py-2 text-sm font-semibold disabled:opacity-40 cursor-pointer"
              >
                {t(uiLang, 'Save deck', 'Desteyi kaydet')}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Direction filter */}
      <div className="va-inset flex w-fit flex-wrap items-center gap-1 p-1">
        {(['ALL', ...Array.from(new Set<StudyDirection>([...DIRECTIONS, ...decks.map((d) => d.direction)]))] as Array<
          StudyDirection | 'ALL'
        >).map((dir) => (
          <button
            key={dir}
            type="button"
            onClick={() => setFilterDir(dir)}
            className={`px-3 py-1.5 text-xs font-semibold transition-colors va-radius-xs cursor-pointer ${
              filterDir === dir
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {dir === 'ALL' ? t(uiLang, 'All', 'Tümü') : DIRECTION_LABELS[dir].short}
          </button>
        ))}
      </div>

      {/* Courses that come with Osmo: pin any of them to Home */}
      {filterDir === 'ALL' && (
        <DeckSection title={t(uiLang, 'Courses', 'Kurslar')}>
          {COURSES.map((c) => {
            const key = pinKey('course', c.id);
            const pinned = pins.includes(key);
            return (
              <article key={c.id} className="va-card flex items-center gap-3 p-4">
                <img src={iconUrl(COURSE_ICON[c.id])} alt="" className="h-10 w-10 shrink-0" />
                <span className="min-w-0 flex-1 truncate text-base font-extrabold text-slate-900 dark:text-slate-100">{c.title[uiLang]}</span>
                <PinButton uiLang={uiLang} pinned={pinned} onClick={() => togglePin(key)} />
                <button
                  type="button"
                  onClick={() => onStartCourse(c.direction, c.deckId)}
                  aria-label={t(uiLang, `Study ${c.title.en}`, `${c.title.tr} çalış`)}
                  className="va-btn-primary inline-flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
                >
                  <Play className="h-4 w-4" fill="currentColor" aria-hidden="true" />
                </button>
              </article>
            );
          })}
        </DeckSection>
      )}

      {ownDecks.length > 0 && (
        <DeckSection title={t(uiLang, 'Your decks', 'Destelerin')}>
          {ownDecks.map((deck) => renderDeck(deck))}
        </DeckSection>
      )}

      {publishDeck && (
        <PublishConfirmModal
          uiLang={uiLang}
          deckTitle={publishDeck.title}
          importedFrom={publishDeck.imported_from}
          onClose={() => setPublishDeck(null)}
          onConfirm={async () => {
            await onPublishDeck(publishDeck);
            setStatusMsg(
              t(
                uiLang,
                'Sent for review. It appears in Community decks once it’s approved.',
                'İncelemeye gönderildi. Onaylanınca Topluluk destelerinde görünür.',
              ),
            );
          }}
        />
      )}
      {rateTarget && (
        <RateDeckModal
          uiLang={uiLang}
          deckId={rateTarget.id.slice('community-'.length)}
          deckTitle={rateTarget.title}
          onClose={() => setRateTarget(null)}
        />
      )}

      <DeckSection title={t(uiLang, 'Osmo decks', 'Osmo desteleri')}>
        {curatedDecks.length === 0 ? (
          <p className="text-sm text-slate-500">{t(uiLang, 'Nothing here for this language yet.', 'Bu dil için henüz bir şey yok.')}</p>
        ) : (
          curatedDecks.map((deck) => renderDeck(deck))
        )}
      </DeckSection>

    </div>
  );

  function renderDeck(deck: VocabularyDeck) {
    return (
      <article key={deck.id} className="va-card flex flex-col overflow-hidden">
        {deck.cover_image && <img src={deck.cover_image} alt="" className="h-36 w-full object-cover" />}
        <div className="flex flex-1 flex-col justify-between p-5">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>{DIRECTION_LABELS[deck.direction][uiLang]}</span>
              <span aria-hidden="true">·</span>
              <span>{deck.cefr_level}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {deck.sense_ids.length.toLocaleString()} {t(uiLang, 'words', 'kelime')}
              </span>
              {deck.publish_status === 'pending' && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  {t(uiLang, 'In review', 'İncelemede')}
                </span>
              )}
              {deck.publish_status === 'published' && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  {t(uiLang, 'Published', 'Yayında')}
                </span>
              )}
            </div>

            <h3 className="font-display mt-2 text-lg text-slate-900 dark:text-slate-100">{deck.title}</h3>
            {deck.description && !deck.is_official && (
              <p className="mt-1 line-clamp-1 text-sm text-slate-600 dark:text-slate-400">{deck.description}</p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200/60 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => onStartDeck(deck)}
              className="va-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {t(uiLang, 'Study', 'Çalış')}
            </button>

            {!deck.is_official && (
              <PinButton
                uiLang={uiLang}
                pinned={pins.includes(pinKey('deck', deck.id))}
                onClick={() => togglePin(pinKey('deck', deck.id))}
              />
            )}

            <button
              type="button"
              onClick={() => handleCopyShareLink(deck)}
              aria-label={t(uiLang, 'Share link', 'Bağlantıyı paylaş')}
              title={t(uiLang, 'Share link', 'Bağlantıyı paylaş')}
              className="va-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
            >
              {copiedId === deck.id ? (
                <Check className="h-4 w-4 va-accent-text" aria-hidden="true" />
              ) : (
                <Share2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onPlayGame(deck, 'match')}
              aria-label={t(uiLang, 'Link Up', 'Bağla')}
              title={t(uiLang, 'Link Up', 'Bağla')}
              className="va-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onPlayGame(deck, 'meteor')}
              aria-label={t(uiLang, 'Meteor Defense', 'Meteor Savunması')}
              title={t(uiLang, 'Meteor Defense', 'Meteor Savunması')}
              className="va-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
            >
              <Shield className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setChallengeDeckId((prev) => (prev === deck.id ? null : deck.id))}
              aria-label={t(uiLang, 'Challenge a friend', 'Arkadaşına meydan oku')}
              title={t(uiLang, 'Challenge a friend', 'Arkadaşına meydan oku')}
              className="va-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
            >
              <Swords className="h-4 w-4" aria-hidden="true" />
            </button>

            {deck.id.startsWith('community-') && !deck.id.startsWith('community-featured-') && cloudEnabled && (
              <button
                type="button"
                onClick={() => (signedIn ? setRateTarget(deck) : onRequestSignIn())}
                aria-label={t(uiLang, 'Rate this deck', 'Bu desteyi puanla')}
                title={t(uiLang, 'Rate this deck', 'Bu desteyi puanla')}
                className="va-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
              >
                <Star className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            {!deck.is_official && !deck.id.startsWith('community-') && cloudEnabled && (!deck.publish_status || deck.publish_status === 'private' || deck.publish_status === 'rejected') && (
              <button
                type="button"
                onClick={async () => {
                  if (!signedIn) {
                    onRequestSignIn();
                    return;
                  }
                  setPublishDeck(deck);
                }}
                aria-label={t(uiLang, 'Publish', 'Yayınla')}
              title={t(uiLang, 'Publish', 'Yayınla')}
              className="va-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {challengeDeckId === deck.id && (
            <div className="va-inset mt-3 p-3">
              {acceptedFriends.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {t(
                      uiLang,
                      'Add friends in Community first to challenge them.',
                      'Meydan okumak için önce Topluluk’tan arkadaş ekle.',
                    )}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t(uiLang, 'Pick opponent:', 'Rakip seç:')}
                  </span>
                  {acceptedFriends.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={async () => {
                        await onChallengeFriend(deck, f.friend_profile.id);
                        setChallengeDeckId(null);
                        setStatusMsg(
                          t(
                            uiLang,
                            `Challenge sent to @${f.friend_profile.username}! Finish the deck now to set your score.`,
                            `@${f.friend_profile.username} kullanıcısına meydan okundu! Skorunu belirlemek için desteyi bitir.`,
                          ),
                        );
                      }}
                      className="va-btn-secondary px-2.5 py-1 text-xs font-semibold cursor-pointer"
                    >
                      @{f.friend_profile.username}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </article>
    );
  }
}

function DeckSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display mb-3 text-xl text-slate-900 dark:text-slate-100">{title}</h2>
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

/** Put a course or deck on Home (or take it off). */
function PinButton({ uiLang, pinned, onClick }: { uiLang: UiLanguage; pinned: boolean; onClick: () => void }) {
  const label = pinned ? t(uiLang, 'On Home: tap to remove', 'Ana sayfada: kaldırmak için dokun') : t(uiLang, 'Add to Home', 'Ana sayfaya ekle');
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pinned}
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full cursor-pointer ${pinned ? 'va-accent-bg' : 'va-btn-secondary'}`}
    >
      {pinned ? <PinOff className="h-4 w-4" aria-hidden="true" /> : <Pin className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}
