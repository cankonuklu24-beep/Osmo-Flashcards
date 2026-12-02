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

  const handle = async (file: File | undefined) => {
    if (!file) return;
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
        className="va-btn-secondary inline-flex w-full items-center justify-center gap-2 px-3 py-2.5 text-sm font-semibold disabled:opacity-60 cursor-pointer"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FileUp className="h-4 w-4" aria-hidden="true" />}
        {busy ?? t(uiLang, 'Choose an Anki file (.apkg)', 'Anki dosyası seç (.apkg)')}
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
          'Pick the deck’s language above first. In Anki: File → Export → “Anki Deck Package (.apkg)”. The file stays on your device, and imported decks are private.',
          'Önce yukarıdan destenin dilini seç. Anki’de: Dosya → Dışa aktar → “Anki Deck Package (.apkg)”. Dosya cihazında kalır, aktarılan desteler gizlidir.',
        )}
      </p>
    </div>
  );
}
