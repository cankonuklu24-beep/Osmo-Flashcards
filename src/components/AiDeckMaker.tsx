import { useEffect, useRef, useState } from 'react';
import { FileText, ImagePlus, Loader2, Sparkles, X } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';
import { cloudEnabled } from '../lib/cloud';
import { AI_MAX_FILES, AiDeckError, fetchAiQuota, makeDeckWithAi, type AiDeckResult, type AiQuota } from '../lib/aiDecks';

/** Panel inside the deck maker: PDF / photos / notes in, cards with wrong answers out. */
export function AiDeckMaker({
  uiLang,
  signedIn,
  onRequestSignIn,
  onCards,
}: {
  uiLang: UiLanguage;
  signedIn: boolean;
  onRequestSignIn: () => void;
  onCards: (result: AiDeckResult) => void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState('');
  const [count, setCount] = useState(20);
  const [mode, setMode] = useState<'qa' | 'terms'>('qa');
  const [language, setLanguage] = useState('auto');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quota, setQuota] = useState<AiQuota | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (signedIn) void fetchAiQuota().then(setQuota);
  }, [signedIn]);

  const left = quota ? Math.max(0, quota.limit - quota.used) : null;

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    // Copy now: the input is cleared right after, which empties the live FileList
    const picked = Array.from(list);
    if (picked.length === 0) return;
    setError(null);
    setFiles((prev) => [...prev, ...picked].slice(0, AI_MAX_FILES));
  };

  const run = async () => {
    if (!signedIn) {
      onRequestSignIn();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await makeDeckWithAi({ files, text, count, mode, language });
      setQuota(result.quota);
      onCards(result);
      setFiles([]);
      setText('');
    } catch (err) {
      const e = err as AiDeckError;
      if (e.code === 'signin') onRequestSignIn();
      if (e.code === 'limit') {
        if (e.quota) setQuota(e.quota);
        setError(
          e.quota?.plan === 'premium'
            ? t(uiLang, 'You’ve used all your AI decks this month. They reset on the 1st.', 'Bu ayki tüm AI destelerini kullandın. Ayın 1’inde yenilenir.')
            : t(
                uiLang,
                'You’ve used your free AI decks this month. Premium gives you 50 a month.',
                'Bu ayki ücretsiz AI destelerini kullandın. Premium ile ayda 50 deste.',
              ),
        );
      } else {
        setError(e.message);
      }
    } finally {
      setBusy(false);
    }
  };

  if (!cloudEnabled) {
    return (
      <div className="va-inset p-4 text-sm text-slate-600 dark:text-slate-300">
        <p className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
          <Sparkles className="h-4 w-4 va-accent-text" aria-hidden="true" />
          {t(uiLang, 'Make cards with AI', 'AI ile kart yap')}
        </p>
        <p className="mt-1">
          {t(
            uiLang,
            'Turn a PDF or a photo of your notes into flashcards. Opens once accounts are live.',
            'Bir PDF’i ya da notlarının fotoğrafını karta çevir. Hesaplar açılınca kullanılabilir.',
          )}
        </p>
      </div>
    );
  }

  const canRun = !busy && (files.length > 0 || text.trim().length >= 40) && (left === null || left > 0);

  return (
    <div className="va-inset space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
          <Sparkles className="h-4 w-4 va-accent-text" aria-hidden="true" />
          {t(uiLang, 'Make cards with AI', 'AI ile kart yap')}
        </p>
        {quota && (
          <span className="text-xs font-semibold text-slate-500 tabular-nums">
            {t(uiLang, `${left} of ${quota.limit} left this month`, `Bu ay ${quota.limit} hakkın ${left} kaldı`)}
            {quota.plan === 'premium' ? ' · Premium' : ''}
          </span>
        )}
      </div>

      {/* Files */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer"
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          {t(uiLang, 'PDF or photos', 'PDF veya fotoğraf')}
        </button>
        <button
          type="button"
          onClick={() => cameraRef.current?.click()}
          className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer sm:hidden"
        >
          <ImagePlus className="h-4 w-4" aria-hidden="true" />
          {t(uiLang, 'Take a photo', 'Fotoğraf çek')}
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="application/pdf,image/*"
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="inline-flex max-w-full items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm dark:bg-slate-800 dark:text-slate-200"
            >
              <span className="truncate max-w-[12rem]">{f.name}</span>
              <button
                type="button"
                onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                aria-label={t(uiLang, `Remove ${f.name}`, `${f.name} kaldır`)}
                className="text-slate-400 hover:text-rose-500 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <textarea
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t(uiLang, '…or paste your notes here', '…ya da notlarını buraya yapıştır')}
        aria-label={t(uiLang, 'Notes', 'Notlar')}
        className="va-input w-full px-3 py-2 text-sm"
      />

      <div className="grid gap-2 sm:grid-cols-3">
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          {t(uiLang, 'Cards', 'Kart')}
          <select value={count} onChange={(e) => setCount(Number(e.target.value))} className="va-input mt-1 w-full px-2 py-1.5 text-sm">
            {[10, 20, 30, 40, 50].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          {t(uiLang, 'Type', 'Tür')}
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as 'qa' | 'terms')}
            className="va-input mt-1 w-full px-2 py-1.5 text-sm"
          >
            <option value="qa">{t(uiLang, 'Questions', 'Sorular')}</option>
            <option value="terms">{t(uiLang, 'Terms and meanings', 'Terimler ve anlamları')}</option>
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          {t(uiLang, 'Language', 'Dil')}
          <select value={language} onChange={(e) => setLanguage(e.target.value)} className="va-input mt-1 w-full px-2 py-1.5 text-sm">
            <option value="auto">{t(uiLang, 'Same as the file', 'Dosyayla aynı')}</option>
            <option value="en">English</option>
            <option value="tr">Türkçe</option>
            <option value="es">Español</option>
            <option value="fr">Français</option>
            <option value="de">Deutsch</option>
          </select>
        </label>
      </div>

      {error && <p className="text-sm font-semibold text-rose-600">{error}</p>}

      <button
        type="button"
        onClick={() => void run()}
        disabled={!canRun}
        className="va-btn-primary inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold disabled:opacity-40 cursor-pointer"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
        {busy
          ? t(uiLang, 'Reading… this can take a minute', 'Okunuyor… bir dakika sürebilir')
          : signedIn
            ? t(uiLang, 'Make cards', 'Kartları yap')
            : t(uiLang, 'Sign in to make cards', 'Kart yapmak için giriş yap')}
      </button>
      <p className="text-[11px] text-slate-500">
        {t(
          uiLang,
          'Each card gets three wrong answers for multiple choice. Check the cards before you study; AI can make mistakes.',
          'Her karta çoktan seçmeli için üç yanlış cevap eklenir. Çalışmadan önce kartları kontrol et; AI hata yapabilir.',
        )}
      </p>
    </div>
  );
}
