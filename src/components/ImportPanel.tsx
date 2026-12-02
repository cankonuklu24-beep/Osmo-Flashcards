import { useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, FileText } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';
import { PASTE_LIMIT, PASTE_SEPARATORS, parsePastedCards, type CustomCardInput, type PasteSeparator } from '../lib/customCards';
import { AnkiImportButton } from './AnkiImportButton';

const SEPARATOR_LABELS: Record<PasteSeparator, [string, string]> = {
  auto: ['Find it for me', 'Otomatik bul'],
  tab: ['Tab (Quizlet, spreadsheets)', 'Sekme (Quizlet, tablolar)'],
  comma: ['Comma  ,', 'Virgül  ,'],
  semicolon: ['Semicolon  ;', 'Noktalı virgül  ;'],
  dash: ['Dash  -', 'Tire  -'],
  pipe: ['Bar  |', 'Dikey çizgi  |'],
  equals: ['Equals  =', 'Eşittir  ='],
  colon: ['Colon  :', 'İki nokta  :'],
  lines: ['Every other line', 'Alt alta satırlar'],
};

/**
 * Bring cards in from elsewhere: an Anki file, or text from Quizlet, a spreadsheet or a list.
 * Shows what it found before anything is added.
 */
export function ImportPanel({
  uiLang,
  onAnki,
  onPasted,
}: {
  uiLang: UiLanguage;
  onAnki: (deckName: string, cards: CustomCardInput[]) => Promise<void> | void;
  onPasted: (cards: CustomCardInput[], name: string) => Promise<void> | void;
}) {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [separator, setSeparator] = useState<PasteSeparator>('auto');
  const [swap, setSwap] = useState(false);
  const [help, setHelp] = useState<'quizlet' | 'sheet' | 'anki' | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parsePastedCards(text, { separator, swap }), [text, separator, swap]);

  const readTextFile = async (file: File | undefined) => {
    if (!file) return;
    setText(await file.text());
    setFileName(file.name.replace(/\.[^.]+$/, ''));
  };

  const helpText: Record<'quizlet' | 'sheet' | 'anki', [string, string]> = {
    quizlet: [
      'Open the set on quizlet.com → the ⋯ button → Export → Copy text, then paste it here. Leave the separators on Tab and New line.',
      'Seti quizlet.com’da aç → ⋯ düğmesi → Dışa aktar → Metni kopyala, sonra buraya yapıştır. Ayırıcıları Sekme ve Yeni satır olarak bırak.',
    ],
    sheet: [
      'In Google Sheets or Excel, select two columns (front and back) and copy. Or open a .csv / .txt file.',
      'Google E-Tablolar veya Excel’de iki sütunu (ön ve arka) seçip kopyala. Ya da bir .csv / .txt dosyası aç.',
    ],
    anki: [
      'Best: File → Export → “Anki Deck Package (.apkg)” and choose the file on the left; it keeps pictures. For text: “Notes in Plain Text”.',
      'En iyisi: Dosya → Dışa aktar → “Anki Deck Package (.apkg)” ve dosyayı soldan seç; resimleri de alır. Metin için: “Notes in Plain Text”.',
    ],
  };

  return (
    <div className="va-inset space-y-3 p-3">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {/* Anki file */}
        <div className="min-w-0 space-y-1.5">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{t(uiLang, 'Anki deck file', 'Anki deste dosyası')}</p>
          <AnkiImportButton uiLang={uiLang} onCards={onAnki} />
        </div>

        {/* Text */}
        <div className="min-w-0 space-y-1.5">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
            {t(uiLang, 'Quizlet, a spreadsheet or a list', 'Quizlet, tablo ya da liste')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(['quizlet', 'sheet', 'anki'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setHelp((h) => (h === k ? null : k))}
                aria-pressed={help === k}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  help === k
                    ? 'border-[var(--va-accent)] bg-[var(--va-accent-soft)] text-slate-900 dark:text-slate-100'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {k === 'quizlet'
                  ? t(uiLang, 'From Quizlet?', 'Quizlet’ten mi?')
                  : k === 'sheet'
                    ? t(uiLang, 'From a spreadsheet?', 'Tablodan mı?')
                    : t(uiLang, 'From Anki?', 'Anki’den mi?')}
              </button>
            ))}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 cursor-pointer dark:border-slate-700 dark:text-slate-300"
            >
              <FileText className="h-3 w-3" aria-hidden="true" />
              {t(uiLang, 'Open .txt / .csv', '.txt / .csv aç')}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.csv,.tsv,text/plain,text/csv"
              className="hidden"
              onChange={(e) => {
                void readTextFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
          {help && <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{t(uiLang, ...helpText[help])}</p>}
        </div>
      </div>

      <textarea
        rows={6}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void readTextFile(e.dataTransfer.files?.[0]);
        }}
        placeholder={t(
          uiLang,
          'Paste here, one card per line:\nla cuchara\tspoon\nel tenedor - fork\nel cuchillo, knife',
          'Buraya yapıştır, her satıra bir kart:\nla cuchara\tspoon\nel tenedor - fork\nel cuchillo, knife',
        )}
        className={`va-input w-full px-3 py-2 font-mono text-xs ${dragOver ? 'ring-2 ring-[var(--va-accent)]' : ''}`}
        aria-label={t(uiLang, 'Pasted cards', 'Yapıştırılan kartlar')}
      />

      {text.trim() && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              {t(uiLang, 'Split at', 'Ayır')}
              <select
                value={separator}
                onChange={(e) => setSeparator(e.target.value as PasteSeparator)}
                className="va-input px-2 py-1 text-xs"
              >
                {PASTE_SEPARATORS.map((s) => (
                  <option key={s} value={s}>
                    {s === 'auto'
                      ? `${t(uiLang, ...SEPARATOR_LABELS.auto)} (${t(uiLang, ...SEPARATOR_LABELS[parsed.separator]).split('  ')[0]})`
                      : t(uiLang, ...SEPARATOR_LABELS[s])}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => setSwap((v) => !v)}
              aria-pressed={swap}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-semibold cursor-pointer ${
                swap
                  ? 'border-[var(--va-accent)] bg-[var(--va-accent-soft)] text-slate-900 dark:text-slate-100'
                  : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              {t(uiLang, 'Swap sides', 'Yerlerini değiştir')}
            </button>
          </div>

          {parsed.cards.length > 0 ? (
            <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full table-fixed text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                  <tr>
                    <th className="px-2 py-1.5 font-semibold">{t(uiLang, 'Front', 'Ön')}</th>
                    <th className="px-2 py-1.5 font-semibold">{t(uiLang, 'Back', 'Arka')}</th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.cards.slice(0, 5).map((c, i) => (
                    <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="truncate px-2 py-1.5 font-semibold text-slate-900 dark:text-slate-100">{c.front}</td>
                      <td className="truncate px-2 py-1.5 text-slate-600 dark:text-slate-300">{c.back}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-rose-600">
              {t(
                uiLang,
                'No cards found. Try another “Split at” option.',
                'Kart bulunamadı. Başka bir “Ayır” seçeneği dene.',
              )}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 tabular-nums">
              {parsed.cards.length.toLocaleString()} {t(uiLang, 'cards found', 'kart bulundu')}
              {parsed.skipped > 0 && ` · ${parsed.skipped} ${t(uiLang, 'lines skipped', 'satır atlandı')}`}
              {parsed.truncated && ` · ${t(uiLang, `first ${PASTE_LIMIT.toLocaleString()} kept`, `ilk ${PASTE_LIMIT.toLocaleString()} alındı`)}`}
            </span>
            <button
              type="button"
              disabled={parsed.cards.length === 0 || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onPasted(parsed.cards, fileName);
                  setText('');
                  setFileName('');
                } finally {
                  setBusy(false);
                }
              }}
              className="va-btn-primary px-3 py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              {t(uiLang, `Add ${parsed.cards.length.toLocaleString()} cards`, `${parsed.cards.length.toLocaleString()} kartı ekle`)}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
