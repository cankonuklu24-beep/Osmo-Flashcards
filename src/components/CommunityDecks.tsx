import { useEffect, useState } from 'react';
import { Download, Flag, Globe } from 'lucide-react';
import type { StudyDirection, UiLanguage, VocabularyDeck } from '../types/vocab';
import { DIRECTION_LABELS, t } from '../lib/i18n';
import { cloudEnabled, fetchCommunityDecks, reportDeck, type CommunityDeck } from '../lib/cloud';

/** Decks other learners published (online). Adding one puts it in your Decks. */
export function CommunityDecks({
  uiLang,
  decks,
  signedIn,
  onImportCommunityDeck,
  onRequestSignIn,
}: {
  uiLang: UiLanguage;
  decks: VocabularyDeck[];
  signedIn: boolean;
  onImportCommunityDeck: (deck: CommunityDeck) => void;
  onRequestSignIn: () => void;
}) {
  const [communityDecks, setCommunityDecks] = useState<CommunityDeck[]>([]);
  const [communityState, setCommunityState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!cloudEnabled) return;
    setCommunityState('loading');
    fetchCommunityDecks()
      .then((list) => {
        setCommunityDecks(list);
        setCommunityState('idle');
      })
      .catch(() => setCommunityState('error'));
  }, []);

  return (
    <>
      {(statusMsg || errorMsg) && (
        <p className={`text-sm font-semibold ${errorMsg ? 'text-rose-600' : 'text-emerald-600'}`}>{errorMsg ?? statusMsg}</p>
      )}
      {/* Community decks */}
      <section>
        <h2 className="font-display mb-3 flex items-center gap-2 text-xl text-slate-900 dark:text-slate-100">
          <Globe className="h-5 w-5 va-accent-text" aria-hidden="true" />
          {t(uiLang, 'Community decks', 'Topluluk desteleri')}
        </h2>
        {!cloudEnabled ? (
          <div className="va-card p-5 text-sm text-slate-600 dark:text-slate-300">
            {t(
              uiLang,
              'Soon you’ll be able to browse decks other learners made and share yours. Every published deck is reviewed first.',
              'Yakında diğer öğrencilerin yaptığı destelere göz atıp kendininkini paylaşabileceksin. Yayınlanan her deste önce incelenir.',
            )}
          </div>
        ) : communityState === 'loading' ? (
          <p className="text-sm text-slate-500">{t(uiLang, 'Loading…', 'Yükleniyor…')}</p>
        ) : communityState === 'error' ? (
          <p className="text-sm text-slate-500">{t(uiLang, 'Couldn’t load community decks.', 'Topluluk desteleri yüklenemedi.')}</p>
        ) : communityDecks.length === 0 ? (
          <p className="text-sm text-slate-500">
            {t(uiLang, 'No community decks yet — be the first to publish one.', 'Henüz topluluk destesi yok — ilk yayınlayan sen ol.')}
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {communityDecks
              .filter((cd) => !decks.some((d) => d.id === `community-${cd.id}`))
              .map((cd) => (
                <article key={cd.id} className="va-card flex flex-col overflow-hidden">
                  {cd.cover_url && <img src={cd.cover_url} alt="" className="h-36 w-full object-cover" loading="lazy" />}
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {DIRECTION_LABELS[cd.direction as StudyDirection]?.[uiLang] ?? cd.direction} · {cd.level} ·{' '}
                      {cd.cards.length} {t(uiLang, 'cards', 'kart')} · {t(uiLang, 'by', '')} {cd.owner_name}
                    </p>
                    <h3 className="font-display mt-1 text-lg text-slate-900 dark:text-slate-100">{cd.title}</h3>
                    {cd.description && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{cd.description}</p>}
                    <div className="mt-auto flex items-center gap-2 pt-4">
                      <button
                        type="button"
                        disabled={decks.some((d) => d.id === `community-${cd.id}`)}
                        onClick={() => {
                          onImportCommunityDeck(cd);
                          setStatusMsg(t(uiLang, `“${cd.title}” added to your decks.`, `“${cd.title}” destelerine eklendi.`));
                        }}
                        className="va-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        {t(uiLang, 'Add to my decks', 'Destelerime ekle')}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!signedIn) {
                            onRequestSignIn();
                            return;
                          }
                          const reason = window.prompt(
                            t(uiLang, 'What’s wrong with this deck?', 'Bu destede sorun ne?'),
                          );
                          if (!reason?.trim()) return;
                          try {
                            await reportDeck(cd.id, reason.trim());
                            setStatusMsg(t(uiLang, 'Thanks — a moderator will take a look.', 'Teşekkürler — bir moderatör bakacak.'));
                          } catch (err) {
                            setErrorMsg((err as Error).message);
                          }
                        }}
                        className="ml-auto inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                        {t(uiLang, 'Report', 'Bildir')}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
          </div>
        )}
      </section>
    </>
  );
}
