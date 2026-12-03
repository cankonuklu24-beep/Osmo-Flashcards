import { useRef, useState } from 'react';
import { FileUp, Loader2 } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';
import { resizeImageToDataUrl } from '../lib/images';
import type { CustomCardInput } from '../lib/customCards';

const MAX_PICTURES = 3000;

/** "Choose an Anki file" button: reads .apkg on this device and hands back cards with pictures. */
export function AnkiImportButton({
  uiLang,
  onCards,
}: {
  uiLang: UiLanguage;
  onCards: (deckName: string, cards: CustomCardInput[]) => Promise<void> | void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handle = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.(apkg|colpkg)$/i.test(file.name)) {
      setError(t(uiLang, 'That isn’t an Anki file. Use an .apkg file, or paste the cards as text.', 'Bu bir Anki dosyası değil. .apkg dosyası kullan ya da kartları metin olarak yapıştır.'));
      return;
    }
    setError(null);
    setBusy(t(uiLang, 'Reading the Anki file…', 'Anki dosyası okunuyor…'));
    try {
      // Loaded only when needed, so the app stays small
      const { readAnkiFile } = await import('../lib/ankiImport');
      const result = await readAnkiFile(file, file.name);
      if (result.cards.length === 0) throw new Error(t(uiLang, 'No cards found in that file.', 'Bu dosyada kart bulunamadı.'));

      // Shrink the pictures so thousands of cards still fit on the device
      const pictures = new Map<string, string>();
      let done = 0;
      for (const [name, blob] of result.media) {
        if (pictures.size >= MAX_PICTURES) break;
        done++;
        if (done % 25 === 0) setBusy(t(uiLang, `Preparing pictures… ${done}/${result.media.size}`, `Resimler hazırlanıyor… ${done}/${result.media.size}`));
        try {
          pictures.set(name, await resizeImageToDataUrl(new File([blob], name, { type: blob.type }), 480, 0.75));
        } catch {
          /* skip unreadable pictures */
        }
      }
      const cards = result.cards.map((c) => ({ ...c, image: c.image ? pictures.get(c.image) ?? null : null }));
      setBusy(t(uiLang, 'Adding cards…', 'Kartlar ekleniyor…'));
      await onCards(result.deckName, cards);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={Boolean(busy)}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handle(e.dataTransfer.files?.[0]);
        }}
        className={`flex w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-3 py-4 text-center text-sm font-semibold transition-colors disabled:opacity-70 cursor-pointer ${
          dragOver
            ? 'border-[var(--va-accent)] bg-[var(--va-accent-soft)] text-slate-900 dark:text-slate-100'
            : 'border-slate-300 text-slate-700 hover:border-[var(--va-accent)] dark:border-slate-600 dark:text-slate-200'
        }`}
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <FileUp className="h-5 w-5" aria-hidden="true" />}
        <span>{busy ?? t(uiLang, 'Choose or drop an .apkg file', '.apkg dosyası seç ya da sürükle')}</span>
        {!busy && <span className="text-[11px] font-normal text-slate-500">{t(uiLang, 'Keeps pictures and cloze cards', 'Resimleri ve boşluk doldurmaları da alır')}</span>}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".apkg,.colpkg"
        className="hidden"
        onChange={(e) => {
          void handle(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {error && <p className="text-sm font-semibold text-rose-600">{error}</p>}
      <p className="text-[11px] text-slate-500">
        {t(
          uiLang,
          'In Anki: File → Export → “Anki Deck Package”. Set the deck’s language above first. The file stays on your device; imported decks are private.',
          'Anki’de: Dosya → Dışa aktar → “Anki Deck Package”. Önce yukarıdan destenin dilini seç. Dosya cihazında kalır; aktarılan desteler gizlidir.',
        )}
      </p>
    </div>
  );
}
