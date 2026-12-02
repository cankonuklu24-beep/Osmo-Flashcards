import { useEffect, useState } from 'react';
import { Check, Layers, Plus, Play } from 'lucide-react';
import type { StudyDirection, UiLanguage, VocabularyDeck } from '../types/vocab';
import { t } from '../lib/i18n';
import type { CommunityDeck } from '../lib/cloud';

/** Hand-picked decks shipped with the site (public/data/community): exam words, anatomy … */
export interface FeaturedDeckMeta {
  id: string;
  file: string;
  title: string;
  description: string;
  direction: StudyDirection;
  level: string;
  author: string;
  count: number;
  cover?: string;
  category?: string;
}

const BASE = `${import.meta.env.BASE_URL}data/community/`;

interface FeaturedLibraryProps {
  uiLang: UiLanguage;
  decks: VocabularyDeck[];
  onImportCommunityDeck: (deck: CommunityDeck) => void;
  onStartDeck?: (deck: VocabularyDeck) => void;
  /** Only show decks for one study direction (Decks page filter) */
  filterDir?: StudyDirection | 'ALL';
}

export function FeaturedLibrary({ uiLang, decks, onImportCommunityDeck, onStartDeck, filterDir = 'ALL' }: FeaturedLibraryProps) {
  const [featured, setFeatured] = useState<FeaturedDeckMeta[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${BASE}index.json`)
      .then((r) => (r.ok ? r.json() : { decks: [] }))
      .then((data: { decks?: FeaturedDeckMeta[] }) => setFeatured(data.decks ?? []))
      .catch(() => setFeatured([]));
  }, []);

  const add = async (meta: FeaturedDeckMeta) => {
    setBusyId(meta.id);
    setError(null);
    try {
      const res = await fetch(BASE + meta.file);
      if (!res.ok) throw new Error(t(uiLang, 'Could not load that deck.', 'Bu deste yüklenemedi.'));
      const data = (await res.json()) as { cards: Array<{ front: string; back: string; image?: string }> };
      onImportCommunityDeck({
        id: meta.id,
        owner_id: 'featured',
        owner_name: meta.author,
        title: meta.title,
        description: meta.description,
        direction: meta.direction,
        level: meta.level,
        cover_url: meta.cover ? BASE + meta.cover : null,
        cards: data.cards.map((c) => ({
          front: c.front,
          back: c.back,
          image_url: c.image ? (/^https?:/.test(c.image) ? c.image : BASE + c.image) : null,
        })),
        status: 'published',
        report_count: 0,
        created_at: new Date().toISOString(),
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  if (featured === null) return null;
  const list = featured.filter((f) => filterDir === 'ALL' || f.direction === filterDir);
  if (list.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        {t(uiLang, 'Exam decks (TYT, AYT, SAT…) are on the way.', 'Sınav desteleri (TYT, AYT, SAT…) yolda.')}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-sm font-semibold text-rose-600">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((f) => {
          const added = decks.find((d) => d.id === `community-${f.id}`);
          return (
            <article key={f.id} className="va-card flex flex-col overflow-hidden p-0">
              {f.cover && (
                <div className="flex h-36 items-center justify-center overflow-hidden">
                  <img src={BASE + f.cover} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
                </div>
              )}
              <div className="flex flex-1 items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-base font-bold text-slate-900 dark:text-slate-100" title={f.description}>
                    {f.title}
                  </h3>
                  <p className="flex items-center gap-1 text-xs font-semibold text-slate-500">
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    {f.count}
                    <span aria-hidden="true">·</span>
                    {f.level}
                  </p>
                </div>
                {added ? (
                  onStartDeck ? (
                    <button
                      type="button"
                      onClick={() => onStartDeck(added)}
                      className="va-btn-primary inline-flex shrink-0 items-center gap-1 px-3 py-2 text-xs font-semibold cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      {t(uiLang, 'Study', 'Çalış')}
                    </button>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-emerald-600">
                      <Check className="h-4 w-4" aria-hidden="true" />
                      {t(uiLang, 'Added', 'Eklendi')}
                    </span>
                  )
                ) : (
                  <button
                    type="button"
                    disabled={busyId === f.id}
                    onClick={() => void add(f)}
                    className="va-btn-secondary inline-flex shrink-0 items-center gap-1 px-3 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(uiLang, 'Add', 'Ekle')}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
