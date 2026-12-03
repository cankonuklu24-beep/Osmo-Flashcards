import { useEffect, useMemo, useState } from 'react';
import { Play, Volume2, X } from 'lucide-react';
import type { RawVocabEntry, UiLanguage, VocabularyDeck } from '../types/vocab';
import { t } from '../lib/i18n';
import { isSpeechSupported, speak } from '../lib/speech';

/**
 * A whole alphabet on one screen: every letter with its sound. Tap a letter to hear it and
 * read its note. Opened from the "Chart" button on the letter decks of the reading courses.
 */

// The classic 5-column kana table (a i u e o across), with gaps where a sound doesn't exist
const KANA_BASIC = 'あいうえお|かきくけこ|さしすせそ|たちつてと|なにぬねの|はひふへほ|まみむめも|や ゆ よ|らりるれろ|わ   を|ん';

function toKatakana(text: string): string {
  return Array.from(text)
    .map((c) => (c >= 'ぁ' && c <= 'ゖ' ? String.fromCharCode(c.charCodeAt(0) + 0x60) : c))
    .join('');
}

interface Section {
  title: string | null;
  columns: number;
  cells: Array<RawVocabEntry | null>;
}

function shortAnswer(e: RawVocabEntry): string {
  const short = e.translation_text.replace(/\([^)]*\)/g, '').trim();
  // "ʿ (ayn)": a lone mark says nothing, so keep the name with it
  return /[a-z]/i.test(short.normalize('NFD')) ? short : e.translation_text;
}

function buildSections(letters: RawVocabEntry[], uiLang: UiLanguage): Section[] {
  const groups = new Map<string, RawVocabEntry[]>();
  for (const e of letters) {
    const key = e.level_label ?? '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(e);
  }
  const out: Section[] = [];
  const many = groups.size > 1;
  for (const [label, list] of groups) {
    if (label === 'Hiragana' || label === 'Katakana') {
      const byGlyph = new Map(list.map((e) => [e.canonical_word, e]));
      const conv = label === 'Katakana' ? toKatakana : (s: string) => s;
      const basic: Array<RawVocabEntry | null> = [];
      for (const row of KANA_BASIC.split('|')) {
        for (const ch of Array.from(row.padEnd(5, ' '))) basic.push(ch === ' ' ? null : (byGlyph.get(conv(ch)) ?? null));
      }
      const placed = new Set(basic.filter(Boolean).map((e) => e!.id));
      const rest = list.filter((e) => !placed.has(e.id));
      out.push({ title: label, columns: 5, cells: basic });
      const voiced = rest.filter((e) => Array.from(e.canonical_word).length === 1);
      const combined = rest.filter((e) => Array.from(e.canonical_word).length > 1);
      if (voiced.length) out.push({ title: `${label} · ${t(uiLang, 'voiced', 'ötümlü')}`, columns: 5, cells: voiced });
      if (combined.length) out.push({ title: `${label} · ${t(uiLang, 'combined', 'birleşik')}`, columns: 3, cells: combined });
      continue;
    }
    const longest = Math.max(...list.map((e) => Array.from(e.canonical_word).length));
    out.push({ title: many ? label : null, columns: longest <= 2 ? 5 : longest <= 5 ? 4 : 2, cells: list });
  }
  return out;
}

const GRID: Record<number, string> = { 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4', 5: 'grid-cols-5' };

export default function LetterChart({
  uiLang,
  deck,
  entries,
  onClose,
  onStudy,
}: {
  uiLang: UiLanguage;
  deck: VocabularyDeck;
  entries: RawVocabEntry[];
  onClose: () => void;
  onStudy: () => void;
}) {
  const letters = useMemo(() => {
    const list = entries.filter((e) => e.entry_kind === 'letter');
    const language = list[0]?.language;
    // Lessons teach the easy letters first; a chart is for looking things up, so Greek,
    // Russian and Korean go back to alphabetical order here. (Ё belongs right after Е.)
    if (language === 'el' || language === 'ru' || language === 'ko') {
      const key = (e: RawVocabEntry) => (e.canonical_word.startsWith('Ё') ? 0x415 + 0.5 : (e.canonical_word.codePointAt(0) ?? 0));
      return list.sort((a, b) => key(a) - key(b) || (a.frequency_rank ?? 0) - (b.frequency_rank ?? 0));
    }
    return list.sort((a, b) => (a.frequency_rank ?? 0) - (b.frequency_rank ?? 0));
  }, [entries]);
  const sections = useMemo(() => buildSections(letters, uiLang), [letters, uiLang]);
  const [selected, setSelected] = useState<RawVocabEntry | null>(null);
  const speechOk = isSpeechSupported();
  const lang = letters[0]?.language ?? 'en';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pick = (e: RawVocabEntry) => {
    setSelected(e);
    if (speechOk) speak(e.spoken_text ?? e.canonical_word, e.language);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={deck.title} onClick={onClose}>
      <div
        className="va-card flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-b-none bg-white sm:rounded-b-[var(--va-radius,24px)] dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 px-4 py-3 dark:border-slate-700/70">
          <h2 className="font-display text-lg leading-tight text-slate-900 dark:text-slate-100">{deck.title}</h2>
          <button type="button" onClick={onClose} aria-label={t(uiLang, 'Close', 'Kapat')} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {speechOk ? t(uiLang, 'Tap a letter to hear it and see its note.', 'Dinlemek ve notunu görmek için bir harfe dokun.') : t(uiLang, 'Tap a letter to see its note.', 'Notunu görmek için bir harfe dokun.')}
          </p>
          {sections.map((section, si) => (
            <div key={si}>
              {section.title && <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">{section.title}</h3>}
              {/* Arabic is laid out right to left, the way its alphabet is always printed */}
              <div dir={lang === 'ar' ? 'rtl' : undefined} className={`grid gap-1.5 ${GRID[section.columns]}`}>
                {section.cells.map((e, i) =>
                  e ? (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => pick(e)}
                      aria-pressed={selected?.id === e.id}
                      className={`flex min-h-16 flex-col items-center justify-center rounded-xl border-2 px-1 py-1.5 text-center cursor-pointer ${
                        selected?.id === e.id
                          ? 'border-[var(--va-accent)] bg-[var(--va-accent)]/10'
                          : 'border-slate-200 bg-white/70 hover:border-[var(--va-accent)] dark:border-slate-700 dark:bg-slate-800/60'
                      }`}
                    >
                      <span lang={lang} dir="auto" className={`font-black leading-tight text-slate-900 dark:text-slate-50 ${section.columns === 2 ? 'text-lg' : 'text-2xl'}`}>
                        {e.canonical_word}
                      </span>
                      <span className="mt-0.5 line-clamp-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">{shortAnswer(e)}</span>
                    </button>
                  ) : (
                    <span key={`gap-${si}-${i}`} aria-hidden="true" />
                  ),
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-200/70 px-4 py-3 dark:border-slate-700/70">
          {selected ? (
            <div className="flex items-start gap-3">
              <span lang={lang} dir="auto" className="min-w-12 text-center text-4xl font-black leading-none text-slate-900 dark:text-slate-50">
                {selected.canonical_word}
              </span>
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-extrabold text-slate-900 dark:text-slate-100">{selected.translation_text}</p>
                {selected.definition_note && <p className="mt-0.5 text-slate-600 dark:text-slate-300">{selected.definition_note}</p>}
                {selected.example_sentence && (
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                    <span lang={lang}>{selected.example_sentence}</span>
                    {selected.example_translation ? ` · ${selected.example_translation}` : ''}
                  </p>
                )}
              </div>
              {speechOk && (
                <button
                  type="button"
                  onClick={() => speak(selected.spoken_text ?? selected.canonical_word, selected.language)}
                  aria-label={t(uiLang, 'Play pronunciation', 'Telaffuzu dinle')}
                  className="va-btn-secondary flex h-10 w-10 shrink-0 items-center justify-center rounded-full cursor-pointer"
                >
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onStudy}
              className="va-btn-primary inline-flex w-full items-center justify-center gap-2 px-5 py-3 text-sm font-extrabold uppercase tracking-wide cursor-pointer"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {t(uiLang, `Learn these ${letters.length}`, `Bu ${letters.length} kartı öğren`)}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
