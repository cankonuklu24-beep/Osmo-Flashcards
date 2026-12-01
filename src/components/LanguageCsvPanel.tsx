import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileUp,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  JapaneseEntryKind,
  RawVocabEntry,
  SrsStateRecord,
  StudyDirection,
  UiLanguage,
  UserProfile,
  VocabLevel,
  VocabularyDeck,
} from '../types/vocab';
import {
  FRENCH_LEVEL_DESCRIPTIONS,
  JAPANESE_LEVEL_DESCRIPTIONS,
  t,
} from '../lib/i18n';
import { formatIntervalLabel } from '../lib/fsrs';
import {
  FRENCH_LEVELS,
  JAPANESE_LEVELS,
  formatDelimiterLabel,
  parseFrenchCsv,
  parseJapaneseCsv,
  type LanguageCsvParseResult,
  type StoredLanguageDataset,
} from '../lib/languageCsvImport';

const BATCH_SIZE = 25;
const PAGE_SIZE = 50;

interface LanguageCsvPanelProps {
  language: 'fr' | 'ja';
  profile: UserProfile;
  uiLang: UiLanguage;
  entries: RawVocabEntry[];
  datasetMeta: StoredLanguageDataset | null;
  srsMap: Record<string, SrsStateRecord>;
  onSaveDataset: (dataset: StoredLanguageDataset) => Promise<void>;
  onClearDataset: () => Promise<void>;
  onStudyBatch: (
    level: VocabLevel,
    direction: StudyDirection,
    senseIds: string[],
    label: string,
  ) => void;
  onCreateDeck: (
    deck: Omit<VocabularyDeck, 'id' | 'owner_id' | 'share_code' | 'created_at'>,
  ) => Promise<void>;
}

function getEntryLevelKey(entry: RawVocabEntry, language: 'fr' | 'ja'): VocabLevel {
  if (language === 'ja') {
    return entry.jlpt_level ?? 'Unassigned';
  }
  return entry.cefr_level ?? entry.level_label ?? 'Unassigned';
}

export function LanguageCsvPanel({
  language,
  profile,
  uiLang,
  entries,
  datasetMeta,
  srsMap,
  onSaveDataset,
  onClearDataset,
  onStudyBatch,
  onCreateDeck,
}: LanguageCsvPanelProps) {
  const isFrench = language === 'fr';

  const hasEnglish = useMemo(
    () => entries.some((e) => e.target_language === 'en'),
    [entries],
  );
  const hasTurkish = useMemo(
    () => entries.some((e) => e.target_language === 'tr' || Boolean(e.turkish_translation)),
    [entries],
  );

  const availableDirections = useMemo<StudyDirection[]>(() => {
    const dirs: StudyDirection[] = [];
    if (isFrench) {
      if (hasEnglish || !hasTurkish) dirs.push('fr-en', 'en-fr');
      if (hasTurkish) dirs.push('fr-tr', 'tr-fr');
    } else {
      if (hasEnglish || !hasTurkish) dirs.push('ja-en', 'en-ja');
      if (hasTurkish) dirs.push('ja-tr', 'tr-ja');
    }
    return dirs;
  }, [isFrench, hasEnglish, hasTurkish]);

  const [direction, setDirection] = useState<StudyDirection>(isFrench ? 'fr-en' : 'ja-en');
  const activeDirection = availableDirections.includes(direction)
    ? direction
    : availableDirections[0];

  const [showImporter, setShowImporter] = useState<boolean>(entries.length === 0);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [pendingParse, setPendingParse] = useState<LanguageCsvParseResult | null>(null);
  const [showAllInvalid, setShowAllInvalid] = useState(false);
  const [busySave, setBusySave] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [selectedLevel, setSelectedLevel] = useState<VocabLevel | 'ALL'>('ALL');
  const [kindFilter, setKindFilter] = useState<JapaneseEntryKind | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);

  const baseLevels: VocabLevel[] = useMemo(
    () => (isFrench ? [...FRENCH_LEVELS] : [...JAPANESE_LEVELS]),
    [isFrench],
  );

  const hasUnassigned = useMemo(
    () => entries.some((e) => getEntryLevelKey(e, language) === 'Unassigned'),
    [entries, language],
  );

  const visibleLevels: VocabLevel[] = useMemo(
    () => (hasUnassigned ? [...baseLevels, 'Unassigned'] : baseLevels),
    [baseLevels, hasUnassigned],
  );

  const levelStats = useMemo(() => {
    return visibleLevels.map((lvl) => {
      const items = entries.filter((e) => getEntryLevelKey(e, language) === lvl);
      let studied = 0;
      let vocabCount = 0;
      let kanjiCount = 0;
      let nounCount = 0;
      let verbCount = 0;
      let adjCount = 0;

      for (const item of items) {
        if (item.entry_kind === 'kanji') kanjiCount++;
        else vocabCount++;
        if (item.part_of_speech === 'noun') nounCount++;
        if (item.part_of_speech === 'verb') verbCount++;
        if (item.part_of_speech === 'adjective') adjCount++;
        if (item.id && srsMap[`${activeDirection}:${item.id}`]?.reps > 0) {
          studied++;
        }
      }

      return {
        level: lvl,
        items,
        count: items.length,
        studied,
        vocabCount,
        kanjiCount,
        nounCount,
        verbCount,
        adjCount,
      };
    });
  }, [visibleLevels, entries, language, srsMap, activeDirection]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (selectedLevel !== 'ALL' && getEntryLevelKey(e, language) !== selectedLevel) {
        return false;
      }
      if (!isFrench && kindFilter !== 'ALL' && (e.entry_kind ?? 'vocab') !== kindFilter) {
        return false;
      }
      if (!q) return true;
      return (
        e.canonical_word.toLowerCase().includes(q) ||
        e.translation_text.toLowerCase().includes(q) ||
        (e.turkish_translation?.toLowerCase().includes(q) ?? false) ||
        (e.hiragana?.toLowerCase().includes(q) ?? false) ||
        (e.katakana?.toLowerCase().includes(q) ?? false) ||
        (e.romaji?.toLowerCase().includes(q) ?? false) ||
        (e.onyomi?.toLowerCase().includes(q) ?? false) ||
        (e.kunyomi?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [entries, selectedLevel, language, isFrench, kindFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = filteredEntries.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const levelBatches = useMemo(() => {
    if (selectedLevel === 'ALL') return [];
    const list = entries.filter(
      (e) => getEntryLevelKey(e, language) === selectedLevel && e.id,
    );
    const batches: Array<{ index: number; start: number; end: number; senseIds: string[] }> = [];
    for (let i = 0; i < list.length; i += BATCH_SIZE) {
      const slice = list.slice(i, i + BATCH_SIZE);
      batches.push({
        index: batches.length + 1,
        start: i + 1,
        end: i + slice.length,
        senseIds: slice.map((x) => x.id!),
      });
    }
    return batches;
  }, [entries, language, selectedLevel]);

  const totalKanjiCount = useMemo(
    () => entries.filter((e) => e.entry_kind === 'kanji').length,
    [entries],
  );
  const totalVocabCount = entries.length - totalKanjiCount;

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rawCsv = String(reader.result ?? '');
      const existingForDedupe = importMode === 'append' ? entries : [];
      const parsed = isFrench
        ? parseFrenchCsv(rawCsv, file.name, existingForDedupe)
        : parseJapaneseCsv(rawCsv, file.name, existingForDedupe);
      setPendingParse(parsed);
      setShowAllInvalid(false);
    };
    reader.readAsText(file, 'UTF-8');
    // Reset input value so selecting the same filename again still triggers onChange
    e.target.value = '';
  };

  const handleConfirmImport = async () => {
    if (!pendingParse || pendingParse.entries.length === 0) return;
    setBusySave(true);
    try {
      const finalEntries =
        importMode === 'append' && entries.length > 0
          ? [
              ...entries,
              ...pendingParse.entries.map((entry, idx) => ({
                ...entry,
                id: `${entry.id}-app-${Date.now()}-${idx}`,
              })),
            ]
          : pendingParse.entries;

      const stored: StoredLanguageDataset = {
        language,
        fileName: pendingParse.fileName,
        uploadedAt: new Date().toISOString(),
        byteSize: pendingParse.byteSize,
        detectedDelimiter: pendingParse.detectedDelimiter,
        originalCsv: pendingParse.originalCsv,
        entries: finalEntries,
      };
      await onSaveDataset(stored);
      setStatusMsg(
        isFrench
          ? t(
              uiLang,
              `Imported ${pendingParse.entries.length.toLocaleString()} French records from "${pendingParse.fileName}". Original CSV preserved.`,
              `"${pendingParse.fileName}" dosyasından ${pendingParse.entries.length.toLocaleString()} Fransızca kayıt içe aktarıldı. Orijinal CSV korundu.`,
            )
          : t(
              uiLang,
              `Imported ${pendingParse.entries.length.toLocaleString()} Japanese / Kanji records (${pendingParse.vocabCount} vocab, ${pendingParse.kanjiCount} kanji) from "${pendingParse.fileName}". Original CSV preserved.`,
              `"${pendingParse.fileName}" dosyasından ${pendingParse.entries.length.toLocaleString()} Japonca / Kanji kaydı (${pendingParse.vocabCount} kelime, ${pendingParse.kanjiCount} kanji) içe aktarıldı. Orijinal CSV korundu.`,
            ),
      );
      setPendingParse(null);
      setShowImporter(false);
      setSelectedLevel('ALL');
      setPage(0);
    } finally {
      setBusySave(false);
    }
  };

  const handleDownloadOriginalCsv = () => {
    if (!datasetMeta?.originalCsv) return;
    const blob = new Blob([datasetMeta.originalCsv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = datasetMeta.fileName || `${language}-dataset.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveLevelDeck = async (lvl: VocabLevel) => {
    const ids = entries
      .filter((e) => getEntryLevelKey(e, language) === lvl && e.id)
      .map((e) => e.id!);
    if (ids.length === 0) return;
    const langName = isFrench ? 'French' : 'Japanese';
    const deckTitle = `${langName} ${lvl} Deck`;
    await onCreateDeck({
      owner_username: profile.username,
      title: deckTitle,
      description: `${langName} ${lvl} imported vocabulary (${ids.length.toLocaleString()} entries).`,
      direction: activeDirection,
      cefr_level: lvl,
      is_public: true,
      is_official: false,
      sense_ids: ids,
    });
    setStatusMsg(
      t(
        uiLang,
        `Saved "${deckTitle}" to Shared Decks.`,
        `"${deckTitle}" Paylaşılan Destelere kaydedildi.`,
      ),
    );
  };

  const previewLevelKeys = useMemo(() => {
    if (!pendingParse) return [];
    const ordered: string[] = isFrench
      ? [...FRENCH_LEVELS, 'Unassigned']
      : [...JAPANESE_LEVELS, 'Unassigned'];
    return ordered.filter((k) => (pendingParse.levelCounts[k] ?? 0) > 0);
  }, [pendingParse, isFrench]);

  const invalidRowsToShow = pendingParse
    ? showAllInvalid
      ? pendingParse.invalidRows
      : pendingParse.invalidRows.slice(0, 15)
    : [];

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-xs font-semibold underline cursor-pointer"
          >
            {t(uiLang, 'Dismiss', 'Kapat')}
          </button>
        </div>
      )}

      {/* Language Header & Controls Bar */}
      <section className="va-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
            {isFrench
              ? t(uiLang, 'French A0–C2 Lexicon', 'Fransızca A0–C2 Sözlüğü')
              : t(uiLang, 'Japanese & Kanji (JLPT) Lexicon', 'Japonca & Kanji (JLPT) Sözlüğü')}
          </div>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            {entries.length.toLocaleString()}{' '}
            {t(uiLang, 'imported records', 'içe aktarılan kayıt')}
            {!isFrench && entries.length > 0
              ? ` (${totalVocabCount.toLocaleString()} ${t(uiLang, 'vocab', 'kelime')} · ${totalKanjiCount.toLocaleString()} kanji)`
              : ''}
            {datasetMeta?.fileName ? ` · ${datasetMeta.fileName}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {entries.length > 0 && (
            <div
              role="group"
              aria-label={t(uiLang, 'Study Direction', 'Çalışma Yönü')}
              className="va-inset flex flex-wrap items-center gap-1 p-1"
            >
              {availableDirections.map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setDirection(dir)}
                  className={`va-radius-xs inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeDirection === dir
                      ? 'va-btn-primary shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
                  }`}
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  {dir.toUpperCase().replace('-', ' → ')}
                </button>
              ))}
            </div>
          )}

          {datasetMeta?.originalCsv && (
            <button
              type="button"
              onClick={handleDownloadOriginalCsv}
              className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {t(uiLang, 'Original CSV', 'Orijinal CSV')}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowImporter((prev) => !prev)}
            className="va-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
            {showImporter
              ? t(uiLang, 'Close CSV Importer', 'CSV Aktarıcıyı Kapat')
              : entries.length > 0
                ? t(uiLang, 'Import CSV', 'CSV Yükle')
                : t(uiLang, 'Upload CSV', 'CSV Yükle')}
          </button>

          {entries.length > 0 && (
            <button
              type="button"
              onClick={async () => {
                await onClearDataset();
                setPendingParse(null);
                setShowImporter(true);
                setStatusMsg(
                  isFrench
                    ? t(uiLang, 'Cleared French dataset.', 'Fransızca veri seti temizlendi.')
                    : t(uiLang, 'Cleared Japanese dataset.', 'Japonca veri seti temizlendi.'),
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/30 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t(uiLang, 'Clear', 'Temizle')}
            </button>
          )}
        </div>
      </section>

      {/* CSV Upload, Validation & Pre-Confirmation Preview */}
      {showImporter && (
        <section className="va-card p-6 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                {isFrench
                  ? t(uiLang, 'French Vocabulary CSV Importer', 'Fransızca Kelime CSV İçe Aktarıcı')
                  : t(uiLang, 'Japanese & Kanji CSV Importer', 'Japonca & Kanji CSV İçe Aktarıcı')}
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {isFrench
                  ? t(
                      uiLang,
                      'Supports UTF-8 / UTF-8 BOM with French accents and auto-detects comma (,), semicolon (;), or tab delimiters. Levels: A0–C2. Optional columns: french, english, turkish, level, part_of_speech/type, gender, plural, pronunciation, example_french, example_english, frequency_rank.',
                      'UTF-8 / UTF-8 BOM ile Fransızca aksanları destekler; virgül (,), noktalı virgül (;) veya sekme ayırıcılarını otomatik algılar. Seviyeler: A0–C2.',
                    )
                  : t(
                      uiLang,
                      'Supports UTF-8 / UTF-8 BOM with Kanji, Hiragana, Katakana and auto-detects comma (,), semicolon (;), or tab delimiters. Levels: Beginner, JLPT N5–N1 (never auto-assigned if blank; no CEFR forced). Multi-kanji words stay intact and are distinguished from individual Kanji entries.',
                      'UTF-8 / UTF-8 BOM ile Kanji, Hiragana, Katakana destekler; virgül (,), noktalı virgül (;) veya sekme ayırıcılarını otomatik algılar. Seviyeler: Beginner, JLPT N5–N1 (boşsa otomatik atanmaz).',
                    )}
              </p>
            </div>

            {entries.length > 0 && (
              <div className="va-inset flex items-center gap-1 p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`va-radius-xs px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                    importMode === 'replace'
                      ? 'va-btn-primary'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t(uiLang, 'Replace', 'Değiştir')}
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('append')}
                  className={`va-radius-xs px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                    importMode === 'append'
                      ? 'va-btn-primary'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t(uiLang, 'Append', 'Ekle')}
                </button>
              </div>
            )}
          </div>

          <label className="va-inset flex cursor-pointer flex-col items-center justify-center border-2 border-dashed px-6 py-8 text-center transition-colors">
            <FileUp className="h-7 w-7 va-accent-text" aria-hidden="true" />
            <span className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {pendingParse
                ? pendingParse.fileName
                : isFrench
                  ? t(uiLang, 'Choose French CSV file (.csv / .tsv)', 'Fransızca CSV dosyası seçin (.csv / .tsv)')
                  : t(uiLang, 'Choose Japanese / Kanji CSV file (.csv / .tsv)', 'Japonca / Kanji CSV dosyası seçin (.csv / .tsv)')}
            </span>
            <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t(
                uiLang,
                'Preview parsed records, duplicates, and validation errors before importing. Original CSV is preserved locally.',
                'Onaylamadan önce ayrıştırılan kayıtları, kopyaları ve doğrulama hatalarını önizleyin. Orijinal CSV yerel olarak saklanır.',
              )}
            </span>
            <input
              type="file"
              accept=".csv,.tsv,text/csv,text/tab-separated-values,text/plain"
              onChange={handleFileSelected}
              className="hidden"
            />
          </label>

          {/* Pre-Confirmation Parse & Validation Preview */}
          {pendingParse && (
            <div className="va-inset p-4 space-y-4">
              {pendingParse.structuralErrors.length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {t(uiLang, 'File Structure Validation Error', 'Dosya Yapısı Doğrulama Hatası')}
                  </div>
                  {pendingParse.structuralErrors.map((err, i) => (
                    <div key={i}>{err}</div>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2 font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span>
                      {pendingParse.entries.length.toLocaleString()}{' '}
                      {t(uiLang, 'valid records', 'geçerli kayıt')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {pendingParse.duplicateRows.length.toLocaleString()}{' '}
                      {t(uiLang, 'duplicates', 'yinelenen')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        pendingParse.invalidRows.length > 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : ''
                      }
                    >
                      {pendingParse.invalidRows.length.toLocaleString()}{' '}
                      {t(uiLang, 'invalid rows', 'geçersiz satır')}
                    </span>
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 tabular-nums">
                    {t(uiLang, 'Delimiter', 'Ayırıcı')}: {formatDelimiterLabel(pendingParse.detectedDelimiter)} ·{' '}
                    {pendingParse.totalDataRows.toLocaleString()} {t(uiLang, 'rows scanned', 'satır tarandı')}
                    {!isFrench && (
                      <>
                        {' '}· {pendingParse.vocabCount.toLocaleString()} {t(uiLang, 'vocab words', 'kelime')} ·{' '}
                        {pendingParse.kanjiCount.toLocaleString()} {t(uiLang, 'individual kanji', 'tekil kanji')}
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPendingParse(null)}
                    className="va-btn-secondary px-3 py-2 text-xs font-semibold cursor-pointer"
                  >
                    {t(uiLang, 'Cancel', 'İptal')}
                  </button>
                  <button
                    type="button"
                    disabled={busySave || pendingParse.entries.length === 0}
                    onClick={() => void handleConfirmImport()}
                    className="va-btn-primary px-4 py-2 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    {busySave
                      ? t(uiLang, 'Saving...', 'Kaydediliyor...')
                      : t(
                          uiLang,
                          `Confirm & Import (${pendingParse.entries.length.toLocaleString()})`,
                          `Onayla ve Aktar (${pendingParse.entries.length.toLocaleString()})`,
                        )}
                  </button>
                </div>
              </div>

              {/* Level Distribution Preview */}
              {previewLevelKeys.length > 0 && (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-7">
                  {previewLevelKeys.map((lvl) => (
                    <div key={lvl} className="va-subcard p-2 text-center">
                      <div className="va-accent-text font-mono text-[11px] font-bold">
                        {lvl}
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {(pendingParse.levelCounts[lvl] ?? 0).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Explicit Validation Errors List (Never silently discarded) */}
              {pendingParse.invalidRows.length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs dark:border-rose-900/60 dark:bg-rose-950/30 space-y-2">
                  <div className="flex items-center justify-between gap-2 font-bold text-rose-800 dark:text-rose-300">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {t(
                        uiLang,
                        `Invalid Records Detected (${pendingParse.invalidRows.length}) — Shown explicitly, never silently dropped`,
                        `Geçersiz Kayıtlar Bulundu (${pendingParse.invalidRows.length}) — Sessizce atlanmadan listelenir`,
                      )}
                    </span>
                    {pendingParse.invalidRows.length > 15 && (
                      <button
                        type="button"
                        onClick={() => setShowAllInvalid((prev) => !prev)}
                        className="underline cursor-pointer"
                      >
                        {showAllInvalid
                          ? t(uiLang, 'Show fewer', 'Daha az göster')
                          : t(uiLang, `Show all ${pendingParse.invalidRows.length}`, `Tümünü göster (${pendingParse.invalidRows.length})`)}
                      </button>
                    )}
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1 font-mono text-[11px] text-rose-900 dark:text-rose-200">
                    {invalidRowsToShow.map((inv) => (
                      <div key={`${inv.rowNumber}-${inv.reason}`}>
                        <strong>Line {inv.rowNumber}:</strong> {inv.reason}{' '}
                        <span className="opacity-70">[{inv.rawPreview}]</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Duplicates Summary */}
              {pendingParse.duplicateRows.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                  <strong>
                    {pendingParse.duplicateRows.length.toLocaleString()}{' '}
                    {t(uiLang, 'duplicate rows detected and skipped:', 'yinelenen satır algılandı ve atlandı:')}
                  </strong>{' '}
                  {pendingParse.duplicateRows
                    .slice(0, 8)
                    .map((d) => `L${d.rowNumber} "${d.term}"`)
                    .join(', ')}
                  {pendingParse.duplicateRows.length > 8 ? '…' : ''}
                </div>
              )}

              {/* Sample Parsed Records Table Before Confirmation */}
              {pendingParse.previewRows.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t(
                      uiLang,
                      `Preview of first ${Math.min(12, pendingParse.previewRows.length)} parsed records`,
                      `Ayrıştırılan ilk ${Math.min(12, pendingParse.previewRows.length)} kaydın önizlemesi`,
                    )}
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-slate-200/70 dark:border-slate-700/70">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200/70 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                        {isFrench ? (
                          <tr>
                            <th className="px-3 py-2 font-semibold">{t(uiLang, 'Level', 'Düzey')}</th>
                            <th className="px-3 py-2 font-semibold">{t(uiLang, 'French', 'Fransızca')}</th>
                            <th className="px-3 py-2 font-semibold">{t(uiLang, 'Translation', 'Çeviri')}</th>
                            <th className="px-3 py-2 font-semibold">{t(uiLang, 'POS / Gender', 'Tür / Cinsiyet')}</th>
                            <th className="px-3 py-2 font-semibold">{t(uiLang, 'Rank / Pron.', 'Frekans / Telaffuz')}</th>
                          </tr>
                        ) : (
                          <tr>
                            <th className="px-3 py-2 font-semibold">JLPT</th>
                            <th className="px-3 py-2 font-semibold">{t(uiLang, 'Kind', 'Tür')}</th>
                            <th className="px-3 py-2 font-semibold">{t(uiLang, 'Kanji / Word', 'Kanji / Kelime')}</th>
                            <th className="px-3 py-2 font-semibold">{t(uiLang, 'Readings', 'Okunuşlar')}</th>
                            <th className="px-3 py-2 font-semibold">{t(uiLang, 'Meanings', 'Anlamlar')}</th>
                          </tr>
                        )}
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {pendingParse.previewRows.slice(0, 12).map((row) =>
                          isFrench ? (
                            <tr key={row.id}>
                              <td className="px-3 py-2 font-mono font-bold va-accent-text">
                                {row.level_label ?? 'Unassigned'}
                              </td>
                              <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100">
                                {row.canonical_word}
                                {row.plural ? (
                                  <span className="ml-1 text-[11px] font-normal text-slate-500">
                                    (pl: {row.plural})
                                  </span>
                                ) : null}
                              </td>
                              <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                                {row.translation_text}
                                {row.turkish_translation && row.target_language !== 'tr' ? (
                                  <span className="ml-1.5 text-[11px] text-slate-500">
                                    · TR: {row.turkish_translation}
                                  </span>
                                ) : null}
                              </td>
                              <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                                {row.part_of_speech}
                                {row.french_gender ? ` (${row.french_gender})` : ''}
                              </td>
                              <td className="px-3 py-2 text-slate-500 dark:text-slate-400 tabular-nums">
                                {row.pronunciation ?? (row.frequency_rank ? `#${row.frequency_rank}` : '—')}
                              </td>
                            </tr>
                          ) : (
                            <tr key={row.id}>
                              <td className="px-3 py-2 font-mono font-bold va-accent-text whitespace-nowrap">
                                {row.jlpt_raw_level ?? row.jlpt_level ?? 'Unassigned'}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                {row.entry_kind === 'kanji' ? 'Kanji' : 'Vocab'}
                                {row.stroke_count ? ` · ${row.stroke_count}st` : ''}
                              </td>
                              <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100">
                                {row.canonical_word}
                              </td>
                              <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                                {[
                                  row.hiragana,
                                  row.katakana,
                                  row.romaji,
                                  row.onyomi ? `On: ${row.onyomi}` : '',
                                  row.kunyomi ? `Kun: ${row.kunyomi}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ') || '—'}
                              </td>
                              <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                                {row.translation_text}
                                {row.turkish_translation && row.target_language !== 'tr' ? (
                                  <span className="ml-1.5 text-[11px] text-slate-500">
                                    · TR: {row.turkish_translation}
                                  </span>
                                ) : null}
                              </td>
                            </tr>
                          ),
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Level Progression Grid */}
      {entries.length > 0 && (
        <>
          <section className="space-y-3">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                {isFrench
                  ? t(uiLang, 'French A0–C2 Level Decks', 'Fransızca A0–C2 Seviye Desteleri')
                  : t(uiLang, 'Japanese JLPT Level Decks', 'Japonca JLPT Seviye Desteleri')}
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isFrench
                  ? t(
                      uiLang,
                      'A0 is a custom Pre-A1 starter level; A1–C2 follow CEFR.',
                      'A0 özel A1 öncesi başlangıç seviyesidir; A1–C2 CEFR uyumludur.',
                    )
                  : t(
                      uiLang,
                      'Beginner is Pre-N5; JLPT N5–N1 preserve your CSV levels without CEFR mapping.',
                      'Beginner N5 öncesidir; JLPT N5–N1 CEFR zorlaması olmadan CSV düzeylerini korur.',
                    )}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {levelStats.map((stat) => {
                const pct =
                  stat.count > 0
                    ? Math.min(100, Math.round((stat.studied / stat.count) * 100))
                    : 0;
                const isSelected = selectedLevel === stat.level;
                const descMap = isFrench
                  ? FRENCH_LEVEL_DESCRIPTIONS[stat.level as keyof typeof FRENCH_LEVEL_DESCRIPTIONS]
                  : JAPANESE_LEVEL_DESCRIPTIONS[stat.level as keyof typeof JAPANESE_LEVEL_DESCRIPTIONS];

                return (
                  <article
                    key={stat.level}
                    className={`va-card flex flex-col justify-between p-5 transition-colors ${
                      isSelected ? 'va-selected-ring' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-mono text-lg font-extrabold text-slate-900 dark:text-slate-50">
                          {stat.level}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                          {stat.count.toLocaleString()} {t(uiLang, 'items', 'kayıt')}
                        </span>
                      </div>

                      <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                        {descMap?.[uiLang]?.split('·')[1]?.trim() ?? stat.level}
                      </p>

                      <div className="mt-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {isFrench
                          ? `${stat.nounCount} ${t(uiLang, 'nouns', 'isim')} · ${stat.verbCount} ${t(uiLang, 'verbs', 'fiil')} · ${stat.adjCount} ${t(uiLang, 'adj', 'sıfat')}`
                          : `${stat.vocabCount} ${t(uiLang, 'vocab', 'kelime')} · ${stat.kanjiCount} kanji`}
                      </div>

                      <div className="mt-3">
                        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                          <span>{t(uiLang, 'Progress', 'İlerleme')}</span>
                          <span>
                            {stat.studied}/{stat.count} ({pct}%)
                          </span>
                        </div>
                        <div className="va-inset mt-1.5 h-1.5 w-full overflow-hidden rounded-full">
                          <div
                            className="va-accent-bg h-full transition-all duration-200"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-slate-200/60 pt-3 dark:border-slate-700/60">
                      <button
                        type="button"
                        disabled={stat.count === 0}
                        onClick={() => {
                          const ids = stat.items.map((x) => x.id!).filter(Boolean);
                          onStudyBatch(
                            stat.level,
                            activeDirection,
                            ids,
                            `${isFrench ? 'French' : 'Japanese'} ${stat.level} (${activeDirection.toUpperCase().replace('-', ' → ')})`,
                          );
                        }}
                        className="va-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold disabled:opacity-40 whitespace-nowrap cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        {t(uiLang, 'Study', 'Çalış')}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLevel(stat.level);
                          setPage(0);
                        }}
                        className="va-btn-secondary px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        {t(uiLang, 'Browse', 'İncele')}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* 25-Item Practice Batches */}
          {selectedLevel !== 'ALL' && levelBatches.length > 0 && (
            <section className="va-card p-6 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    <Layers className="h-4 w-4 va-accent-text" aria-hidden="true" />
                    {selectedLevel} · {t(uiLang, '25-Item Practice Sets', '25 Kayıtlık Çalışma Setleri')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t(
                      uiLang,
                      'Study structured 25-item sets in order or save this level to Shared Decks.',
                      'Sıralı 25 kayıtlık setlerle çalışın veya bu seviyeyi Paylaşılan Destelere kaydedin.',
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSaveLevelDeck(selectedLevel)}
                  className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {t(uiLang, `Save ${selectedLevel} Deck`, `${selectedLevel} Destesini Kaydet`)}
                </button>
              </div>

              <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto pt-1">
                {levelBatches.slice(0, 48).map((batch) => (
                  <button
                    key={batch.index}
                    type="button"
                    onClick={() =>
                      onStudyBatch(
                        selectedLevel,
                        activeDirection,
                        batch.senseIds,
                        `${isFrench ? 'French' : 'Japanese'} ${selectedLevel} · Set ${batch.index} (#${batch.start}–${batch.end})`,
                      )
                    }
                    className="va-btn-secondary px-3 py-1.5 text-xs font-semibold tabular-nums cursor-pointer"
                  >
                    {t(uiLang, 'Set', 'Set')} {batch.index} ({batch.start}–{batch.end})
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Lexicon Explorer */}
          <section className="va-card p-6 space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  <BookOpen className="h-5 w-5 va-accent-text" aria-hidden="true" />
                  {isFrench
                    ? t(uiLang, 'French Vocabulary Explorer', 'Fransızca Sözlük Tarayıcı')
                    : t(uiLang, 'Japanese & Kanji Explorer', 'Japonca & Kanji Tarayıcı')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {filteredEntries.length.toLocaleString()}{' '}
                  {t(uiLang, 'matching records', 'eşleşen kayıt')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(0);
                    }}
                    placeholder={
                      isFrench
                        ? t(uiLang, 'Search French, English, Turkish...', 'Fransızca, İngilizce, Türkçe ara...')
                        : t(uiLang, 'Search Kanji, kana, reading, meaning...', 'Kanji, kana, okunuş veya anlam ara...')
                    }
                    className="va-input w-60 py-1.5 pl-9 pr-3 text-sm"
                  />
                </div>

                {!isFrench && (
                  <select
                    value={kindFilter}
                    onChange={(e) => {
                      setKindFilter(e.target.value as JapaneseEntryKind | 'ALL');
                      setPage(0);
                    }}
                    aria-label={t(uiLang, 'Filter vocabulary vs kanji', 'Kelime veya kanji filtrele')}
                    className="va-input px-3 py-1.5 text-xs font-semibold"
                  >
                    <option value="ALL">{t(uiLang, 'Vocab & Kanji', 'Kelime & Kanji')}</option>
                    <option value="vocab">{t(uiLang, 'Vocabulary Words', 'Kelimeler')}</option>
                    <option value="kanji">{t(uiLang, 'Individual Kanji', 'Tekil Kanji')}</option>
                  </select>
                )}

                {(selectedLevel !== 'ALL' || kindFilter !== 'ALL' || search) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLevel('ALL');
                      setKindFilter('ALL');
                      setSearch('');
                      setPage(0);
                    }}
                    className="va-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(uiLang, 'Reset', 'Sıfırla')}
                  </button>
                )}
              </div>
            </div>

            <div className="va-inset flex flex-wrap items-center gap-1 p-1 w-fit">
              {(['ALL', ...visibleLevels] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setSelectedLevel(lvl);
                    setPage(0);
                  }}
                  className={`va-radius-xs px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    selectedLevel === lvl
                      ? 'va-btn-primary shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lvl === 'ALL' ? t(uiLang, 'All', 'Tümü') : lvl}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  {isFrench ? (
                    <tr>
                      <th className="py-2.5 pr-4 font-semibold">{t(uiLang, 'Level', 'Düzey')}</th>
                      <th className="py-2.5 pr-4 font-semibold">{t(uiLang, 'French', 'Fransızca')}</th>
                      <th className="py-2.5 pr-4 font-semibold">{t(uiLang, 'Translation', 'Çeviri')}</th>
                      <th className="py-2.5 pr-4 font-semibold">{t(uiLang, 'POS / Info', 'Tür / Bilgi')}</th>
                      <th className="py-2.5 text-right font-semibold">{t(uiLang, 'SRS', 'Tekrar')}</th>
                    </tr>
                  ) : (
                    <tr>
                      <th className="py-2.5 pr-4 font-semibold">JLPT</th>
                      <th className="py-2.5 pr-4 font-semibold">{t(uiLang, 'Kanji / Expression', 'Kanji / İfade')}</th>
                      <th className="py-2.5 pr-4 font-semibold">{t(uiLang, 'Kana / On / Kun', 'Kana / On / Kun')}</th>
                      <th className="py-2.5 pr-4 font-semibold">{t(uiLang, 'Meanings', 'Anlamlar')}</th>
                      <th className="py-2.5 text-right font-semibold">{t(uiLang, 'SRS', 'Tekrar')}</th>
                    </tr>
                  )}
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pageItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                        {t(uiLang, 'No entries match your filters.', 'Filtrelere uyan kayıt bulunamadı.')}
                      </td>
                    </tr>
                  ) : (
                    pageItems.map((entry) => {
                      const srs = entry.id ? srsMap[`${activeDirection}:${entry.id}`] : undefined;
                      if (isFrench) {
                        return (
                          <tr
                            key={entry.id ?? entry.canonical_word}
                            className="hover:bg-slate-50 dark:hover:bg-slate-950/60"
                          >
                            <td className="va-accent-text py-2.5 pr-4 font-mono text-xs font-bold whitespace-nowrap">
                              {entry.level_label ?? entry.cefr_level ?? 'Unassigned'}
                            </td>
                            <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-slate-100">
                              {entry.canonical_word}
                              {entry.french_gender ? (
                                <span className="ml-1.5 font-mono text-xs font-normal text-slate-400">
                                  ({entry.french_gender})
                                </span>
                              ) : null}
                              {entry.plural ? (
                                <span className="ml-1.5 text-xs font-normal text-slate-500">
                                  pl: {entry.plural}
                                </span>
                              ) : null}
                            </td>
                            <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">
                              {entry.translation_text}
                              {entry.turkish_translation && entry.target_language !== 'tr' ? (
                                <span className="ml-2 text-xs text-slate-500">
                                  · {entry.turkish_translation}
                                </span>
                              ) : null}
                            </td>
                            <td className="py-2.5 pr-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              <span className="capitalize">{entry.part_of_speech}</span>
                              {entry.pronunciation ? ` · ${entry.pronunciation}` : ''}
                              {entry.frequency_rank ? ` · #${entry.frequency_rank}` : ''}
                            </td>
                            <td className="py-2.5 text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                              {srs ? formatIntervalLabel(srs.due, uiLang) : t(uiLang, 'New', 'Yeni')}
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr
                          key={entry.id ?? entry.canonical_word}
                          className="hover:bg-slate-50 dark:hover:bg-slate-950/60"
                        >
                          <td className="va-accent-text py-2.5 pr-4 font-mono text-xs font-bold whitespace-nowrap">
                            {entry.jlpt_raw_level ?? entry.jlpt_level ?? 'Unassigned'}
                          </td>
                          <td className="py-2.5 pr-4">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {entry.canonical_word}
                              </span>
                              <span className="font-mono text-[10px] uppercase text-slate-500 dark:text-slate-400">
                                {entry.entry_kind === 'kanji' ? 'kanji' : 'vocab'}
                                {entry.stroke_count ? ` · ${entry.stroke_count}st` : ''}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 pr-4 text-xs text-slate-600 dark:text-slate-300">
                            {[
                              entry.hiragana,
                              entry.katakana,
                              entry.romaji,
                              entry.onyomi ? `On: ${entry.onyomi}` : '',
                              entry.kunyomi ? `Kun: ${entry.kunyomi}` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ') || '—'}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">
                            {entry.translation_text}
                            {entry.turkish_translation && entry.target_language !== 'tr' ? (
                              <span className="ml-2 text-xs text-slate-500">
                                · {entry.turkish_translation}
                              </span>
                            ) : null}
                          </td>
                          <td className="py-2.5 text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {srs ? formatIntervalLabel(srs.due, uiLang) : t(uiLang, 'New', 'Yeni')}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200/60 pt-4 text-xs text-slate-600 dark:border-slate-700/60 dark:text-slate-400 tabular-nums">
                <span>
                  {t(uiLang, 'Page', 'Sayfa')} {safePage + 1} / {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="va-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(uiLang, 'Prev', 'Önceki')}
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages - 1}
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="va-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    {t(uiLang, 'Next', 'Sonraki')}
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
