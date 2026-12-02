import { useEffect, useState } from 'react';
import { Flag, Loader2, Send, Star, X } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';
import { fetchDeckReviews, fetchMyRating, rateDeck, reportDeck, type DeckRating, type ReportReason } from '../lib/cloud';

function Modal({ title, onClose, children, uiLang }: { title: string; onClose: () => void; children: React.ReactNode; uiLang: UiLanguage }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="va-modal w-full max-w-md space-y-4 rounded-b-none p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-b-[inherit]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(uiLang, 'Close', 'Kapat')}
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Five tappable stars. */
export function StarPicker({ value, onChange, uiLang }: { value: number; onChange: (n: number) => void; uiLang: UiLanguage }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label={t(uiLang, 'Stars', 'Yıldız')}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={t(uiLang, `${n} star${n > 1 ? 's' : ''}`, `${n} yıldız`)}
          onClick={() => onChange(n)}
          className="p-0.5 cursor-pointer"
        >
          <Star className={`h-8 w-8 ${n <= value ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'}`} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

/** "★ 4.6 (23)" */
export function RatingBadge({ avg, count, uiLang }: { avg?: number; count?: number; uiLang: UiLanguage }) {
  if (!count) return <span className="text-xs text-slate-400">{t(uiLang, 'No ratings yet', 'Henüz puan yok')}</span>;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-200">
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
      {Number(avg ?? 0).toFixed(1)}
      <span className="font-semibold text-slate-400">({count})</span>
    </span>
  );
}

export function RateDeckModal({
  uiLang,
  deckId,
  deckTitle,
  onClose,
}: {
  uiLang: UiLanguage;
  deckId: string;
  deckTitle: string;
  onClose: () => void;
}) {
  const [stars, setStars] = useState(0);
  const [review, setReview] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [reviews, setReviews] = useState<DeckRating[]>([]);

  useEffect(() => {
    void fetchMyRating(deckId).then((r) => {
      if (r) {
        setStars(r.stars);
        setReview(r.review);
      }
    });
    void fetchDeckReviews(deckId).then(setReviews);
  }, [deckId]);

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      await rateDeck(deckId, stars, review);
      setMsg(t(uiLang, 'Thanks! Your rating helps others find good decks.', 'Teşekkürler! Puanın, iyi desteleri bulmaya yardım eder.'));
      setTimeout(onClose, 1200);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={t(uiLang, 'Rate this deck', 'Bu desteyi puanla')} onClose={onClose} uiLang={uiLang}>
      <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">{deckTitle}</p>
      <p className="text-xs text-slate-500">
        {t(
          uiLang,
          '5 = accurate and well made. 1 = full of mistakes or hard to use.',
          '5 = doğru ve iyi hazırlanmış. 1 = hatalı veya kullanışsız.',
        )}
      </p>
      <StarPicker value={stars} onChange={setStars} uiLang={uiLang} />
      <textarea
        rows={3}
        maxLength={300}
        value={review}
        onChange={(e) => setReview(e.target.value)}
        placeholder={t(uiLang, 'Optional: what was good or wrong?', 'İsteğe bağlı: ne iyiydi, ne yanlıştı?')}
        className="va-input w-full px-3 py-2 text-sm"
      />
      {err && <p className="text-sm font-semibold text-rose-600">{err}</p>}
      {msg && <p className="text-sm font-semibold text-emerald-600">{msg}</p>}
      <button
        type="button"
        disabled={stars === 0 || busy}
        onClick={() => void save()}
        className="va-btn-primary inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold disabled:opacity-40 cursor-pointer"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {t(uiLang, 'Save rating', 'Puanı kaydet')}
      </button>
      {reviews.length > 0 && (
        <div className="max-h-48 space-y-2 overflow-y-auto border-t border-slate-200 pt-3 dark:border-slate-700">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t(uiLang, 'Reviews', 'Yorumlar')}</p>
          {reviews.map((r) => (
            <div key={r.user_id} className="text-sm">
              <span className="mr-1 font-bold text-amber-500">{'★'.repeat(r.stars)}</span>
              <span className="text-slate-700 dark:text-slate-300">{r.review}</span>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

const REASONS: Array<{ id: ReportReason; en: string; tr: string }> = [
  { id: 'wrong', en: 'Wrong answers or mistakes', tr: 'Yanlış cevaplar veya hatalar' },
  { id: 'copyright', en: 'Copied from a book, course or someone else', tr: 'Kitaptan, kurstan veya başkasından kopyalanmış' },
  { id: 'spam', en: 'Spam or nonsense', tr: 'Spam veya anlamsız' },
  { id: 'offensive', en: 'Offensive or harmful', tr: 'Saldırgan veya zararlı' },
  { id: 'other', en: 'Something else', tr: 'Başka bir şey' },
];

export function ReportDeckModal({ uiLang, deckId, onClose }: { uiLang: UiLanguage; deckId: string; onClose: () => void }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const send = async () => {
    if (!reason) return;
    setBusy(true);
    setErr(null);
    try {
      await reportDeck(deckId, `${reason}${details.trim() ? `: ${details.trim()}` : ''}`);
      setMsg(t(uiLang, 'Thanks. A moderator will check it.', 'Teşekkürler. Bir moderatör kontrol edecek.'));
      setTimeout(onClose, 1200);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={t(uiLang, 'Report this deck', 'Bu desteyi bildir')} onClose={onClose} uiLang={uiLang}>
      <div className="space-y-1.5">
        {REASONS.map((r) => (
          <label key={r.id} className="flex items-center gap-2 rounded-lg p-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <input type="radio" name="report-reason" checked={reason === r.id} onChange={() => setReason(r.id)} />
            <span className="text-slate-800 dark:text-slate-200">{uiLang === 'tr' ? r.tr : r.en}</span>
          </label>
        ))}
      </div>
      <textarea
        rows={2}
        maxLength={400}
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        placeholder={
          reason === 'copyright'
            ? t(uiLang, 'Where is it copied from?', 'Nereden kopyalanmış?')
            : t(uiLang, 'Details (optional)', 'Ayrıntı (isteğe bağlı)')
        }
        className="va-input w-full px-3 py-2 text-sm"
      />
      {err && <p className="text-sm font-semibold text-rose-600">{err}</p>}
      {msg && <p className="text-sm font-semibold text-emerald-600">{msg}</p>}
      <button
        type="button"
        disabled={!reason || busy}
        onClick={() => void send()}
        className="va-btn-primary inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold disabled:opacity-40 cursor-pointer"
      >
        <Flag className="h-4 w-4" aria-hidden="true" />
        {t(uiLang, 'Send report', 'Bildirimi gönder')}
      </button>
      <p className="text-[11px] text-slate-500">
        {t(
          uiLang,
          'Copyright owners can also email us; see the Terms page. Decks with several reports are hidden until checked.',
          'Telif sahipleri bize e-posta da gönderebilir; Koşullar sayfasına bak. Birkaç kez bildirilen desteler kontrol edilene kadar gizlenir.',
        )}
      </p>
    </Modal>
  );
}

/** Asked before a deck goes to the community: the person confirms they may share it. */
export function PublishConfirmModal({
  uiLang,
  deckTitle,
  importedFrom,
  onConfirm,
  onClose,
}: {
  uiLang: UiLanguage;
  deckTitle: string;
  importedFrom?: 'anki' | 'ai';
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  return (
    <Modal title={t(uiLang, 'Publish to the community', 'Toplulukta yayınla')} onClose={onClose} uiLang={uiLang}>
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{deckTitle}</p>
      {importedFrom === 'anki' && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
          {t(
            uiLang,
            'This deck was imported from Anki. Only publish it if you made these cards yourself. Shared Anki decks often contain pictures and text from books and paid courses.',
            'Bu deste Anki’den aktarıldı. Sadece kartları kendin yaptıysan yayınla. Paylaşılan Anki desteleri genellikle kitap ve ücretli kurslardan resim ve metin içerir.',
          )}
        </p>
      )}
      {importedFrom === 'ai' && (
        <p className="rounded-lg bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-950/50 dark:text-sky-200">
          {t(
            uiLang,
            'Made with AI: check the answers first. Don’t publish cards made from a copyrighted book unless the cards are in your own words.',
            'AI ile yapıldı: önce cevapları kontrol et. Telifli bir kitaptan yapılan kartları, kendi cümlelerinle değilse yayınlama.',
          )}
        </p>
      )}
      <label className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-0.5 h-4 w-4" />
        <span>
          {t(
            uiLang,
            'I made these cards myself or have the right to share them. They don’t copy text or pictures from books, paid courses or other people.',
            'Bu kartları kendim yaptım veya paylaşma hakkım var. Kitaplardan, ücretli kurslardan veya başkalarından metin ya da resim kopyalamıyor.',
          )}
        </span>
      </label>
      {err && <p className="text-sm font-semibold text-rose-600">{err}</p>}
      <button
        type="button"
        disabled={!ok || busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            await onConfirm();
            onClose();
          } catch (e) {
            setErr((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
        className="va-btn-primary inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold disabled:opacity-40 cursor-pointer"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
        {t(uiLang, 'Send for review', 'İncelemeye gönder')}
      </button>
      <p className="text-[11px] text-slate-500">
        {t(
          uiLang,
          'A moderator checks every deck before it goes public. Others can rate it and report problems.',
          'Her deste herkese açılmadan önce bir moderatör tarafından kontrol edilir. Başkaları puanlayıp sorun bildirebilir.',
        )}
      </p>
    </Modal>
  );
}
