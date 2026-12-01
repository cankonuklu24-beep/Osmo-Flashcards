import { useMemo, useState } from 'react';
import { Edit3, FileUp, Save, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  CefrLevel,
  DatasetSource,
  RawVocabEntry,
  UiLanguage,
  VocabularyDeck,
} from '../types/vocab';
import { t } from '../lib/i18n';
import { findDuplicateEntries, parseImportPayload } from '../lib/vocabLoader';

interface AdminViewProps {
  uiLang: UiLanguage;
  entries: RawVocabEntry[];
  sources: DatasetSource[];
  decks: VocabularyDeck[];
  onImportEntries: (
    source: { name: string; license: string; source_url?: string; attribution: string },
    newEntries: RawVocabEntry[],
  ) => Promise<void>;
  onUpdateEntry: (entry: RawVocabEntry) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onToggleOfficialDeck: (deckId: string) => Promise<void>;
  onDeleteDeck: (deckId: string) => Promise<void>;
}

const LEVELS: CefrLevel[] = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'C3'];

export function AdminView({
  uiLang,
  entries,
  sources,
  decks,
  onImportEntries,
  onUpdateEntry,
  onDeleteEntry,
  onToggleOfficialDeck,
  onDeleteDeck,
}: AdminViewProps) {
  const [tab, setTab] = useState<'library' | 'import' | 'sources' | 'decks'>('library');
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<CefrLevel | 'ALL'>('ALL');
  const [editing, setEditing] = useState<RawVocabEntry | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Import state
  const [rawImport, setRawImport] = useState('');
  const [sourceName, setSourceName] = useState('Community Open Corpus');
  const [sourceLicense, setSourceLicense] = useState('CC-BY-SA-4.0');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceAttribution, setSourceAttribution] = useState('Open Educational Contributors');

  const duplicates = useMemo(() => findDuplicateEntries(entries), [entries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (levelFilter !== 'ALL' && e.cefr_level !== levelFilter) return false;
      if (!q) return true;
      return (
        e.canonical_word.toLowerCase().includes(q) ||
        e.translation_text.toLowerCase().includes(q) ||
        e.semantic_domain.toLowerCase().includes(q)
      );
    });
  }, [entries, search, levelFilter]);

  const parsedPreview = useMemo(() => {
    if (!rawImport.trim()) return null;
    return parseImportPayload(rawImport, entries);
  }, [rawImport, entries]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setRawImport(String(reader.result ?? ''));
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = async () => {
    if (!parsedPreview || parsedPreview.valid.length === 0) return;
    const meta = parsedPreview.sourceMeta ?? {
      name: sourceName.trim() || 'Imported Corpus',
      license: sourceLicense.trim() || 'CC0-1.0',
      source_url: sourceUrl.trim() || undefined,
      attribution: sourceAttribution.trim() || 'Owner Import',
    };
    await onImportEntries(meta, parsedPreview.valid);
    setRawImport('');
    setStatusMsg(
      t(
        uiLang,
        `Imported ${parsedPreview.valid.length} canonical entries.`,
        `${parsedPreview.valid.length} temel sözlük kaydı içe aktarıldı.`,
      ),
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {t(uiLang, 'Vocabulary & Corpus Administration', 'Kelime ve Veri Kümesi Yönetimi')}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            {entries.length} {t(uiLang, 'canonical entries', 'temel sözcük')} · {sources.length}{' '}
            {t(uiLang, 'licensed datasets', 'lisanslı veri seti')} · {duplicates.length}{' '}
            {t(uiLang, 'duplicate groups', 'yinelenen grup')}
          </p>
        </div>

        <div className="va-inset flex flex-wrap items-center gap-1 p-1">
          {(
            [
              ['library', t(uiLang, 'Lexicon', 'Sözlük')],
              ['import', t(uiLang, 'CSV / JSON Import', 'CSV / JSON İçe Aktar')],
              ['sources', t(uiLang, 'Licenses', 'Lisanslar')],
              ['decks', t(uiLang, 'Decks', 'Desteler')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`va-radius-xs px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === id
                  ? 'va-btn-primary shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}

      {tab === 'library' && (
        <section className="va-card p-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(uiLang, 'Search lemma, translation, or domain...', 'Sözcük, çeviri veya alan ara...')}
              className="va-input w-full sm:max-w-xs px-3 py-2 text-sm"
            />
            <div className="va-inset flex flex-wrap items-center gap-1 p-1">
              {(['ALL', ...LEVELS] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className={`va-radius-xs px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                    levelFilter === lvl
                      ? 'va-btn-primary shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          {duplicates.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <div className="font-bold">
                {t(uiLang, 'Duplicate Lemma Warning', 'Yinelenen Sözcük Uyarısı')} ({duplicates.length})
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {duplicates.map((grp) => (
                  <button
                    key={grp.key}
                    type="button"
                    onClick={async () => {
                      for (const extra of grp.items.slice(1)) {
                        if (extra.id) await onDeleteEntry(extra.id);
                      }
                      setStatusMsg(t(uiLang, `Removed duplicate entries for ${grp.key}.`, `${grp.key} kopyaları silindi.`));
                    }}
                    className="rounded-md bg-amber-700 px-2.5 py-1 font-semibold text-white hover:bg-amber-800 cursor-pointer"
                  >
                    {t(uiLang, 'Deduplicate', 'Temizle')}: {grp.key}
                  </button>
                ))}
              </div>
            </div>
          )}

          {editing && (
            <div className="va-inset va-selected-ring p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t(uiLang, 'Edit Entry', 'Kaydı Düzenle')}: {editing.canonical_word}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  {t(uiLang, 'Cancel', 'İptal')}
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <input
                  value={editing.canonical_word}
                  onChange={(e) => setEditing({ ...editing, canonical_word: e.target.value })}
                  className="va-input px-3 py-1.5 text-sm"
                  placeholder="Lemma"
                />
                <input
                  value={editing.translation_text}
                  onChange={(e) => setEditing({ ...editing, translation_text: e.target.value })}
                  className="va-input px-3 py-1.5 text-sm"
                  placeholder="Translation"
                />
                <select
                  value={editing.cefr_level ?? 'A1'}
                  onChange={(e) => setEditing({ ...editing, cefr_level: e.target.value as CefrLevel })}
                  className="va-input px-3 py-1.5 text-sm"
                >
                  {LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <select
                  value={editing.article ?? ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      article: (e.target.value as 'el' | 'la') || null,
                      gender: e.target.value === 'el' ? 'm' : e.target.value === 'la' ? 'f' : editing.gender,
                    })
                  }
                  className="va-input px-3 py-1.5 text-sm"
                >
                  <option value="">{t(uiLang, 'No ES article', 'Artikel yok')}</option>
                  <option value="el">el (m)</option>
                  <option value="la">la (f)</option>
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={editing.example_sentence}
                  onChange={(e) => setEditing({ ...editing, example_sentence: e.target.value })}
                  className="va-input px-3 py-1.5 text-sm"
                  placeholder="Example sentence"
                />
                <input
                  value={editing.example_translation}
                  onChange={(e) => setEditing({ ...editing, example_translation: e.target.value })}
                  className="va-input px-3 py-1.5 text-sm"
                  placeholder="Example translation"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  await onUpdateEntry(editing);
                  setEditing(null);
                  setStatusMsg(t(uiLang, 'Entry updated.', 'Kayıt güncellendi.'));
                }}
                className="va-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                {t(uiLang, 'Save Changes', 'Değişiklikleri Kaydet')}
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4 font-semibold">{t(uiLang, 'Pair', 'Çift')}</th>
                  <th className="py-2.5 pr-4 font-semibold">{t(uiLang, 'Lemma', 'Sözcük')}</th>
                  <th className="py-2.5 pr-4 font-semibold">{t(uiLang, 'Translation', 'Çeviri')}</th>
                  <th className="py-2.5 pr-4 font-semibold">{t(uiLang, 'POS', 'Tür')}</th>
                  <th className="py-2.5 pr-4 font-semibold">{t(uiLang, 'Level', 'Düzey')}</th>
                  <th className="py-2.5 text-right font-semibold">{t(uiLang, 'Actions', 'İşlem')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredEntries.slice(0, 60).map((entry) => (
                  <tr key={entry.id ?? `${entry.language}-${entry.canonical_word}`} className="hover:bg-slate-50 dark:hover:bg-slate-950/60">
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-500 uppercase">
                      {entry.language}→{entry.target_language}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-slate-100">
                      {entry.article ? `${entry.article} ` : ''}
                      {entry.canonical_word}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">
                      {entry.translation_text}
                    </td>
                    <td className="py-2.5 pr-4 text-xs capitalize text-slate-500">
                      {entry.part_of_speech}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {entry.jlpt_raw_level ?? entry.jlpt_level ?? entry.cefr_level ?? entry.level_label ?? '—'}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditing(entry)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
                          aria-label={t(uiLang, 'Edit', 'Düzenle')}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {entry.id && (
                          <button
                            type="button"
                            onClick={() => void onDeleteEntry(entry.id!)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                            aria-label={t(uiLang, 'Delete', 'Sil')}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredEntries.length > 60 && (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                {t(
                  uiLang,
                  `Showing first 60 of ${filteredEntries.length} matching entries. Narrow search to filter.`,
                  `Eşleşen ${filteredEntries.length} kaydın ilk 60 tanesi gösteriliyor.`,
                )}
              </p>
            )}
          </div>
        </section>
      )}

      {tab === 'import' && (
        <section className="va-card p-6 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                <FileUp className="h-5 w-5 va-accent-text" aria-hidden="true" />
                {t(uiLang, 'Import Open Vocabulary Dataset (CSV or JSON)', 'Açık Kelime Veri Kümesi İçe Aktar (CSV / JSON)')}
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {t(
                  uiLang,
                  'Only import openly licensed canonical headwords (lemmas). Duplicates are automatically skipped.',
                  'Yalnızca açık lisanslı temel sözlük başlıklarını içe aktarın. Yinelenen kayıtlar otomatik atlanır.',
                )}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="Dataset Name"
              className="va-input px-3 py-2 text-sm"
            />
            <input
              value={sourceLicense}
              onChange={(e) => setSourceLicense(e.target.value)}
              placeholder="License (e.g. CC-BY-SA-4.0)"
              className="va-input px-3 py-2 text-sm"
            />
            <input
              value={sourceAttribution}
              onChange={(e) => setSourceAttribution(e.target.value)}
              placeholder="Attribution"
              className="va-input px-3 py-2 text-sm"
            />
            <input
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="Source URL (optional)"
              className="va-input px-3 py-2 text-sm"
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>
                {t(
                  uiLang,
                  'CSV header: language,canonical_word,part_of_speech,gender,article,cefr_level,semantic_domain,sense_index,definition_note,example_sentence,target_language,translation_text,example_translation',
                  'CSV başlığı: language,canonical_word,part_of_speech,gender,article,cefr_level,semantic_domain,sense_index,definition_note,example_sentence,target_language,translation_text,example_translation',
                )}
              </span>
              <label className="va-accent-text cursor-pointer font-semibold hover:underline">
                {t(uiLang, 'Upload .csv / .json file', '.csv / .json dosyası seç')}
                <input
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
            <textarea
              rows={8}
              value={rawImport}
              onChange={(e) => setRawImport(e.target.value)}
              placeholder="Paste CSV or JSON dataset here..."
              className="va-input w-full p-3 font-mono text-xs"
            />
          </div>

          {parsedPreview && (
            <div className="va-inset p-4 text-xs space-y-2">
              <div className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {t(uiLang, 'Validation Summary', 'Doğrulama Özeti')}: {parsedPreview.valid.length}{' '}
                {t(uiLang, 'valid', 'geçerli')} · {parsedPreview.duplicatesInPayload}{' '}
                {t(uiLang, 'duplicates skipped', 'kopya atlandı')} · {parsedPreview.errors.length}{' '}
                {t(uiLang, 'errors', 'hata')}
              </div>
              {parsedPreview.errors.slice(0, 5).map((err, i) => (
                <div key={i} className="text-rose-600 dark:text-rose-400">
                  {err}
                </div>
              ))}
              <button
                type="button"
                disabled={parsedPreview.valid.length === 0}
                onClick={() => void handleConfirmImport()}
                className="va-btn-primary mt-2 px-4 py-2 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                {t(uiLang, `Import ${parsedPreview.valid.length} Words`, `${parsedPreview.valid.length} Kelimeyi İçe Aktar`)}
              </button>
            </div>
          )}
        </section>
      )}

      {tab === 'sources' && (
        <section className="va-card p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            <ShieldCheck className="h-5 w-5 va-accent-text" aria-hidden="true" />
            {t(uiLang, 'Dataset Sources & Licensing Attribution', 'Veri Seti Kaynakları ve Lisans Atıfları')}
          </h2>
          <div className="mt-4 divide-y divide-slate-200/60 dark:divide-slate-700/60">
            {sources.map((src) => (
              <div key={src.id} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">{src.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {src.license} · {src.attribution}
                  </div>
                </div>
                <div className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                  {src.word_count} {t(uiLang, 'entries', 'kayıt')}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'decks' && (
        <section className="va-card p-6">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            {t(uiLang, 'Manage Shared Decks', 'Paylaşılan Desteleri Yönet')}
          </h2>
          <div className="mt-4 divide-y divide-slate-200/60 dark:divide-slate-700/60">
            {decks.map((deck) => (
              <div key={deck.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {deck.title}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {deck.direction} · {deck.cefr_level} · {deck.sense_ids.length} words
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onToggleOfficialDeck(deck.id)}
                    className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      deck.is_official ? 'va-btn-primary' : 'va-btn-secondary'
                    }`}
                  >
                    {deck.is_official
                      ? t(uiLang, 'Curated', 'Seçki')
                      : t(uiLang, 'Mark Curated', 'Seçki Yap')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteDeck(deck.id)}
                    className="va-btn-secondary p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    aria-label={t(uiLang, 'Delete deck', 'Desteyi sil')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
