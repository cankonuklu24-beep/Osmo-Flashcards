import { useMemo, useState } from 'react';
import { Check, Copy, Play, Plus, Swords, Users } from 'lucide-react';
import type {
  CefrLevel,
  FriendshipRecord,
  RawVocabEntry,
  StudyDirection,
  UiLanguage,
  UserProfile,
  VocabularyDeck,
} from '../types/vocab';
import { DIRECTION_LABELS, t } from '../lib/i18n';
import { buildStudyCardsForDirection } from '../lib/vocabLoader';

interface DecksViewProps {
  profile: UserProfile;
  uiLang: UiLanguage;
  decks: VocabularyDeck[];
  entries: RawVocabEntry[];
  friends: FriendshipRecord[];
  onStartDeck: (deck: VocabularyDeck) => void;
  onCreateDeck: (deck: Omit<VocabularyDeck, 'id' | 'owner_id' | 'share_code' | 'created_at'>) => Promise<void>;
  onChallengeFriend: (deck: VocabularyDeck, friendId: string) => Promise<void>;
}

const LEVELS: CefrLevel[] = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'C3'];
const DIRECTIONS: StudyDirection[] = ['es-en', 'en-es', 'en-tr', 'tr-en'];

export function DecksView({
  profile,
  uiLang,
  decks,
  entries,
  friends,
  onStartDeck,
  onCreateDeck,
  onChallengeFriend,
}: DecksViewProps) {
  const [filterDir, setFilterDir] = useState<StudyDirection | 'ALL'>('ALL');
  const [showBuilder, setShowBuilder] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [challengeDeckId, setChallengeDeckId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Builder state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [direction, setDirection] = useState<StudyDirection>('es-en');
  const [cefrLevel, setCefrLevel] = useState<CefrLevel>('A1');
  const [isPublic, setIsPublic] = useState(true);
  const [selectedSenseIds, setSelectedSenseIds] = useState<string[]>([]);

  const acceptedFriends = useMemo(
    () => friends.filter((f) => f.status === 'accepted'),
    [friends],
  );

  const builderCandidates = useMemo(() => {
    return buildStudyCardsForDirection(entries, direction).filter(
      (c) => c.cefrLevel === cefrLevel,
    );
  }, [entries, direction, cefrLevel]);

  const filteredDecks = useMemo(() => {
    if (filterDir === 'ALL') return decks;
    return decks.filter((d) => d.direction === filterDir);
  }, [decks, filterDir]);

  const handleCopyShareLink = (deck: VocabularyDeck) => {
    const url = `${window.location.origin}/?deck=${deck.share_code}`;
    void navigator.clipboard?.writeText(url);
    setCopiedId(deck.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const toggleWord = (senseId: string) => {
    setSelectedSenseIds((prev) =>
      prev.includes(senseId) ? prev.filter((id) => id !== senseId) : [...prev, senseId],
    );
  };

  const handleSubmitDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || selectedSenseIds.length === 0) return;
    await onCreateDeck({
      owner_username: profile.username,
      title: title.trim(),
      description: description.trim(),
      direction,
      cefr_level: cefrLevel,
      is_public: isPublic,
      is_official: false,
      sense_ids: selectedSenseIds,
    });
    setTitle('');
    setDescription('');
    setSelectedSenseIds([]);
    setShowBuilder(false);
    setStatusMsg(t(uiLang, 'Deck created and ready to study.', 'Deste oluşturuldu ve çalışmaya hazır.'));
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {t(uiLang, 'Shared Vocabulary Decks', 'Paylaşılan Kelime Desteleri')}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t(
              uiLang,
              'Study curated decks, build custom sets, share links, or challenge friends.',
              'Hazır desteleri çalışın, kendi destenizi kurun, bağlantı paylaşın veya arkadaşlarınıza meydan okuyun.',
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowBuilder((prev) => !prev)}
          className="va-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {showBuilder
            ? t(uiLang, 'Close Builder', 'Oluşturucuyu Kapat')
            : t(uiLang, 'Create Deck', 'Deste Oluştur')}
        </button>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* Create Deck Drawer */}
      {showBuilder && (
        <form
          onSubmit={(e) => void handleSubmitDeck(e)}
          className="va-card p-6 space-y-5"
        >
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {t(uiLang, 'New Vocabulary Deck', 'Yeni Kelime Destesi')}
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t(uiLang, 'Deck Title', 'Deste Başlığı')}
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t(uiLang, 'e.g. Travel & Directions A2', 'ör. Seyahat ve Yönler A2')}
                className="va-input mt-1.5 w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t(uiLang, 'Direction', 'Yön')}
                </label>
                <select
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
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t(uiLang, 'Level', 'Düzey')}
                </label>
                <select
                  value={cefrLevel}
                  onChange={(e) => {
                    setCefrLevel(e.target.value as CefrLevel);
                    setSelectedSenseIds([]);
                  }}
                  className="va-input mt-1.5 w-full px-3 py-2 text-sm"
                >
                  {LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t(uiLang, 'Description', 'Açıklama')}
            </label>
            <input
              type="text"
              maxLength={180}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t(uiLang, 'Optional summary for friends', 'Arkadaşlar için kısa açıklama')}
              className="va-input mt-1.5 w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t(uiLang, 'Select Vocabulary Items', 'Kelime Öğelerini Seçin')} ({selectedSenseIds.length})
              </span>
              <button
                type="button"
                onClick={() => setSelectedSenseIds(builderCandidates.map((c) => c.senseId))}
                className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400 cursor-pointer"
              >
                {t(uiLang, 'Select all in level', 'Düzeydekilerin tümünü seç')}
              </button>
            </div>
            <div className="mt-2 grid max-h-52 gap-2 overflow-y-auto rounded-xl border border-slate-200 p-3 sm:grid-cols-3 dark:border-slate-800">
              {builderCandidates.slice(0, 120).map((card) => {
                const picked = selectedSenseIds.includes(card.senseId);
                return (
                  <button
                    key={card.senseId}
                    type="button"
                    onClick={() => toggleWord(card.senseId)}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      picked
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-100'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                    }`}
                  >
                    <span className="truncate font-semibold">{card.promptWord}</span>
                    <span className="ml-2 truncate text-slate-500 dark:text-slate-400">
                      {card.correctTranslation}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="h-4 w-4 rounded accent-emerald-600"
              />
              {t(uiLang, 'Share publicly via deck link', 'Deste bağlantısı ile herkese açık paylaş')}
            </label>

            <button
              type="submit"
              disabled={!title.trim() || selectedSenseIds.length === 0}
              className="va-btn-primary px-5 py-2 text-sm font-semibold disabled:opacity-40 cursor-pointer"
            >
              {t(uiLang, 'Save Deck', 'Desteyi Kaydet')}
            </button>
          </div>
        </form>
      )}

      {/* Direction Filter Bar */}
      <div className="va-inset flex flex-wrap items-center gap-1 p-1 w-fit">
        <button
          type="button"
          onClick={() => setFilterDir('ALL')}
          className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer va-radius-xs ${
            filterDir === 'ALL'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          {t(uiLang, 'All Directions', 'Tüm Yönler')}
        </button>
        {Array.from(
          new Set<StudyDirection>([
            ...DIRECTIONS,
            ...decks.map((d) => d.direction),
          ]),
        ).map((dir) => (
          <button
            key={dir}
            type="button"
            onClick={() => setFilterDir(dir)}
            className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer va-radius-xs ${
              filterDir === dir
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {DIRECTION_LABELS[dir].short}
          </button>
        ))}
      </div>

      {/* Deck Grid */}
      {filteredDecks.length === 0 ? (
        <div className="va-card p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {t(uiLang, 'No decks found for this language direction.', 'Bu dil yönü için deste bulunamadı.')}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredDecks.map((deck) => (
            <article
              key={deck.id}
              className="va-card flex flex-col justify-between p-6"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{DIRECTION_LABELS[deck.direction][uiLang]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{deck.cefr_level}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {deck.sense_ids.length.toLocaleString()} {t(uiLang, 'words', 'kelime')}
                  </span>
                  {deck.is_official && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {t(uiLang, 'Curated', 'Seçki')}
                      </span>
                    </>
                  )}
                </div>

                <h3 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  {deck.title}
                </h3>
                {deck.description && (
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    {deck.description}
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200/60 pt-4 dark:border-slate-700/60">
                <button
                  type="button"
                  onClick={() => onStartDeck(deck)}
                  className="va-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(uiLang, 'Study Deck', 'Desteyi Çalış')}
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyShareLink(deck)}
                  className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedId === deck.id ? (
                    <Check className="h-3.5 w-3.5 va-accent-text" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedId === deck.id
                    ? t(uiLang, 'Link Copied', 'Kopyalandı')
                    : t(uiLang, 'Share Link', 'Bağlantı Paylaş')}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setChallengeDeckId((prev) => (prev === deck.id ? null : deck.id))
                  }
                  className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(uiLang, 'Challenge Friend', 'Arkadaşa Meydan Oku')}
                </button>
              </div>

              {challengeDeckId === deck.id && (
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                  {acceptedFriends.length === 0 ? (
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {t(
                          uiLang,
                          'Add friends in the Social tab first to challenge them on this deck.',
                          'Bu destede düello başlatmak için önce Sosyal sekmesinden arkadaş ekleyin.',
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
                                `Challenge sent to @${f.friend_profile.username}! Complete the deck now to set your score.`,
                                `@${f.friend_profile.username} kullanıcısına meydan okuma gönderildi! Skorunu belirlemek için desteyi tamamla.`,
                              ),
                            );
                          }}
                          className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          @{f.friend_profile.username}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
