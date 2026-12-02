import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';

/** Stroke data converted from KanjiVG (CC BY-SA 3.0) — see public/data/kanji/LICENSE.md */
interface KanjiStrokes {
  k: string;
  s: string[]; // stroke paths, in writing order (109×109 grid)
  n: [number, number][]; // where each stroke's number goes
  r?: { char: string; strokes: number[] }; // radical and which strokes form it
}

// Kanji are grouped into 16 files by the last hex digit of their code point (fewer files to ship)
const bundles = new Map<string, Promise<Record<string, KanjiStrokes> | null>>();

function loadKanji(char: string): Promise<KanjiStrokes | null> {
  const hex = char.codePointAt(0)!.toString(16).padStart(5, '0');
  const b = hex.slice(-1);
  if (!bundles.has(b)) {
    bundles.set(
      b,
      fetch(`${import.meta.env.BASE_URL}data/kanji/bundle-${b}.json`)
        .then((r) => (r.ok ? (r.json() as Promise<Record<string, KanjiStrokes>>) : null))
        .catch(() => null),
    );
  }
  return bundles.get(b)!.then((m) => m?.[hex] ?? null);
}

/** Kanji characters found in a piece of text (kana and Latin letters are skipped). */
export function kanjiIn(text: string): string[] {
  return Array.from(new Set(Array.from(text).filter((c) => /[一-鿿々]/.test(c)))).slice(0, 6);
}

const STROKE_MS = 550;

export function StrokeOrder({ text, uiLang }: { text: string; uiLang: UiLanguage }) {
  const chars = useMemo(() => kanjiIn(text), [text]);
  const [active, setActive] = useState(0);
  const char = chars[Math.min(active, chars.length - 1)];
  const [data, setData] = useState<KanjiStrokes | null>(null);
  const [missing, setMissing] = useState(false);
  // How many strokes are drawn; `play` animates from 0 to all
  const [shown, setShown] = useState(0);
  const [run, setRun] = useState(0);
  const [showNumbers, setShowNumbers] = useState(true);

  useEffect(() => setActive(0), [text]);

  useEffect(() => {
    if (!char) return;
    let alive = true;
    setData(null);
    setMissing(false);
    void loadKanji(char).then((d) => {
      if (!alive) return;
      if (!d) setMissing(true);
      setData(d);
      setShown(0);
      setRun((r) => r + 1);
    });
    return () => {
      alive = false;
    };
  }, [char]);

  // Autoplay: reveal one stroke at a time
  useEffect(() => {
    if (!data || run === 0) return;
    setShown(0);
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setShown(i);
      if (i >= data.s.length) window.clearInterval(id);
    }, STROKE_MS);
    return () => window.clearInterval(id);
  }, [data, run]);

  if (chars.length === 0) return null;

  const radical = data?.r;
  const radicalSet = new Set(radical?.strokes ?? []);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-500 dark:text-slate-400">{t(uiLang, 'Stroke order', 'Yazılış sırası')}</span>
        {chars.length > 1 && (
          <div className="flex gap-1">
            {chars.map((c, i) => (
              <button
                key={c}
                type="button"
                onClick={() => setActive(i)}
                aria-pressed={i === active}
                className={`h-7 w-7 rounded-md text-sm font-bold cursor-pointer ${
                  i === active ? 'va-accent-bg' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-start gap-3">
        <svg
          viewBox="0 0 109 109"
          className="h-36 w-36 shrink-0 rounded-xl border-2 border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950"
          role="img"
          aria-label={t(uiLang, `How to write ${char}`, `${char} nasıl yazılır`)}
        >
          {/* practice-sheet guide lines */}
          <line x1="54.5" y1="0" x2="54.5" y2="109" stroke="currentColor" strokeWidth="0.5" strokeDasharray="2 2" className="text-slate-300 dark:text-slate-700" />
          <line x1="0" y1="54.5" x2="109" y2="54.5" stroke="currentColor" strokeWidth="0.5" strokeDasharray="2 2" className="text-slate-300 dark:text-slate-700" />
          {data?.s.map((d, i) => (
            <path key={`ghost-${i}`} d={d} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="text-slate-200 dark:text-slate-800" />
          ))}
          {data?.s.slice(0, shown).map((d, i) => (
            <path
              key={`${run}-${i}`}
              d={d}
              pathLength={1}
              fill="none"
              stroke={radicalSet.has(i) ? 'var(--va-accent)' : 'currentColor'}
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="osmo-stroke text-slate-900 dark:text-slate-100"
              style={{ animationDuration: `${STROKE_MS - 80}ms` }}
            />
          ))}
          {showNumbers &&
            data?.n.slice(0, shown).map(([x, y], i) => (
              <text key={`n-${i}`} x={x} y={y} fontSize="7" fontWeight="700" className="fill-slate-400">
                {i + 1}
              </text>
            ))}
          {missing && (
            <text x="54.5" y="58" fontSize="8" textAnchor="middle" className="fill-slate-400">
              —
            </text>
          )}
        </svg>

        <div className="min-w-0 space-y-2 text-sm">
          {data && (
            <p className="font-semibold text-slate-900 tabular-nums dark:text-slate-100">
              {Math.min(shown, data.s.length)} / {data.s.length} {t(uiLang, 'strokes', 'çizgi')}
            </p>
          )}
          {radical && (
            <p className="text-slate-600 dark:text-slate-300">
              {t(uiLang, 'Radical', 'Kök')}: <span className="va-accent-text text-lg font-bold">{radical.char}</span>
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setShown((s) => Math.max(0, s - 1))}
              aria-label={t(uiLang, 'Previous stroke', 'Önceki çizgi')}
              className="va-btn-secondary flex h-8 w-8 items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => data && setShown((s) => Math.min(data.s.length, s + 1))}
              aria-label={t(uiLang, 'Next stroke', 'Sonraki çizgi')}
              className="va-btn-secondary flex h-8 w-8 items-center justify-center cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setRun((r) => r + 1)}
              aria-label={t(uiLang, 'Replay', 'Tekrar oynat')}
              className="va-btn-secondary flex h-8 w-8 items-center justify-center cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
            <input type="checkbox" checked={showNumbers} onChange={(e) => setShowNumbers(e.target.checked)} className="va-range" />
            {t(uiLang, 'Numbers', 'Numaralar')}
          </label>
        </div>
      </div>
      <p className="text-[10px] text-slate-400">
        {t(uiLang, 'Stroke data: KanjiVG (CC BY-SA 3.0)', 'Çizgi verisi: KanjiVG (CC BY-SA 3.0)')}
      </p>
    </div>
  );
}
