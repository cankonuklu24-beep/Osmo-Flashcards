import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Heart, RotateCcw, Rocket, Timer, Trophy } from 'lucide-react';
import type { StudyCard, UiLanguage, VocabularyDeck } from '../types/vocab';
import { t } from '../lib/i18n';

export type GameKind = 'match' | 'meteor';

interface GamesViewProps {
  uiLang: UiLanguage;
  deck: VocabularyDeck;
  kind: GameKind;
  cards: StudyCard[];
  onSwitch: (kind: GameKind) => void;
  onExit: () => void;
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function loadBest(key: string): number | null {
  try {
    const v = localStorage.getItem(key);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

function saveBest(key: string, value: number) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // ignore
  }
}

export function GamesView({ uiLang, deck, kind, cards, onSwitch, onExit }: GamesViewProps) {
  const tooFew = cards.length < 4;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onExit}
          aria-label={t(uiLang, 'Back to decks', 'Destelere dön')}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-slate-500">{deck.title}</p>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
            {kind === 'match' ? t(uiLang, 'Match', 'Eşleştirme') : t(uiLang, 'Meteor', 'Meteor')}
          </h1>
        </div>
        <div className="va-inset flex p-1">
          {(['match', 'meteor'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => onSwitch(k)}
              aria-pressed={kind === k}
              className={`px-3 py-1.5 text-xs font-bold va-radius-xs cursor-pointer ${
                kind === k ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100' : 'text-slate-500'
              }`}
            >
              {k === 'match' ? t(uiLang, 'Match', 'Eşleştir') : t(uiLang, 'Meteor', 'Meteor')}
            </button>
          ))}
        </div>
      </div>

      {tooFew ? (
        <div className="va-card p-6 text-center text-sm font-semibold text-slate-600 dark:text-slate-300">
          {t(uiLang, 'This deck needs at least 4 cards to play.', 'Oynamak için destede en az 4 kart olmalı.')}
        </div>
      ) : kind === 'match' ? (
        <MatchGame uiLang={uiLang} deckId={deck.id} cards={cards} />
      ) : (
        <MeteorGame uiLang={uiLang} deckId={deck.id} cards={cards} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Match (Quizlet "Eşleştirme"): tap a term and its meaning to clear them; fastest time wins.
// A wrong pair adds a 1-second penalty.
// ---------------------------------------------------------------------------

interface Tile {
  id: string;
  pairId: string;
  text: string;
  side: 'front' | 'back';
}

const MATCH_PAIRS = 6;

function MatchGame({ uiLang, deckId, cards }: { uiLang: UiLanguage; deckId: string; cards: StudyCard[] }) {
  const bestKey = `osmo_match_best_${deckId}`;
  const [round, setRound] = useState(0);
  const tiles = useMemo<Tile[]>(() => {
    // Avoid two cards with the same text in one round
    const seen = new Set<string>();
    const picked: StudyCard[] = [];
    for (const c of shuffle(cards)) {
      const a = c.promptWord.toLowerCase();
      const b = c.correctTranslation.toLowerCase();
      if (seen.has(a) || seen.has(b)) continue;
      seen.add(a);
      seen.add(b);
      picked.push(c);
      if (picked.length === MATCH_PAIRS) break;
    }
    return shuffle(
      picked.flatMap((c) => [
        { id: `${c.senseId}-f`, pairId: c.senseId, text: c.promptWord, side: 'front' as const },
        { id: `${c.senseId}-b`, pairId: c.senseId, text: c.correctTranslation, side: 'back' as const },
      ]),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, round]);

  const [selected, setSelected] = useState<Tile | null>(null);
  const [cleared, setCleared] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<[string, string] | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [penalty, setPenalty] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [finishedMs, setFinishedMs] = useState<number | null>(null);
  const [best, setBest] = useState<number | null>(() => loadBest(bestKey));

  const pairCount = tiles.length / 2;
  const done = finishedMs !== null;

  useEffect(() => {
    if (startedAt === null || done) return;
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [startedAt, done]);

  const elapsed = finishedMs ?? (startedAt ? now - startedAt + penalty : 0);

  const restart = () => {
    setRound((r) => r + 1);
    setSelected(null);
    setCleared(new Set());
    setWrong(null);
    setStartedAt(null);
    setPenalty(0);
    setFinishedMs(null);
  };

  const tap = (tile: Tile) => {
    if (done || cleared.has(tile.pairId) || wrong) return;
    const start = startedAt ?? Date.now();
    if (startedAt === null) setStartedAt(start);
    if (!selected) {
      setSelected(tile);
      return;
    }
    if (selected.id === tile.id) {
      setSelected(null);
      return;
    }
    if (selected.pairId === tile.pairId && selected.side !== tile.side) {
      const next = new Set(cleared);
      next.add(tile.pairId);
      setCleared(next);
      setSelected(null);
      if (next.size === pairCount) {
        const total = Date.now() - start + penalty;
        setFinishedMs(total);
        if (best === null || total < best) {
          setBest(total);
          saveBest(bestKey, total);
        }
      }
    } else {
      setWrong([selected.id, tile.id]);
      setPenalty((p) => p + 1000);
      window.setTimeout(() => {
        setWrong(null);
        setSelected(null);
      }, 450);
    }
  };

  const seconds = (ms: number) => (ms / 1000).toFixed(1);

  if (done) {
    const isBest = best !== null && finishedMs !== null && finishedMs <= best;
    return (
      <div className="va-card p-8 text-center">
        <Trophy className="mx-auto h-12 w-12 text-amber-500" aria-hidden="true" />
        <p className="mt-3 text-4xl font-black text-slate-900 tabular-nums dark:text-slate-100">{seconds(finishedMs!)}s</p>
        <p className="mt-1 text-sm font-semibold text-slate-500">
          {isBest
            ? t(uiLang, 'New best time!', 'Yeni rekor!')
            : t(uiLang, `Best: ${seconds(best ?? 0)}s`, `Rekor: ${seconds(best ?? 0)}sn`)}
        </p>
        <button
          type="button"
          onClick={restart}
          className="va-btn-primary mt-6 inline-flex items-center gap-2 px-6 py-3 text-sm uppercase tracking-wide cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {t(uiLang, 'Play again', 'Tekrar oyna')}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm font-bold text-slate-500">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Timer className="h-4 w-4" aria-hidden="true" />
          {seconds(elapsed)}s
        </span>
        <span>
          {startedAt === null
            ? t(uiLang, 'Tap a card to start', 'Başlamak için bir karta dokun')
            : best !== null
              ? t(uiLang, `Best ${seconds(best)}s`, `Rekor ${seconds(best)}sn`)
              : ''}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3">
        {tiles.map((tile) => {
          const isCleared = cleared.has(tile.pairId);
          const isSelected = selected?.id === tile.id;
          const isWrong = wrong?.includes(tile.id);
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => tap(tile)}
              disabled={isCleared}
              className={`flex min-h-[84px] items-center justify-center rounded-xl border-2 border-b-4 p-2 text-center text-sm font-bold leading-snug transition-all duration-150 sm:min-h-[96px] sm:text-base cursor-pointer ${
                isCleared
                  ? 'pointer-events-none scale-90 border-transparent bg-transparent text-transparent opacity-0'
                  : isWrong
                    ? 'border-rose-400 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-100'
                    : isSelected
                      ? 'border-sky-400 bg-sky-50 text-sky-900 dark:bg-sky-950/50 dark:text-sky-100'
                      : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
              }`}
            >
              <span className="line-clamp-4 break-words">{tile.text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Meteor (Quizlet "Gravity"): words fall; type the meaning before they land.
// Three lives; it speeds up as you go.
// ---------------------------------------------------------------------------

/** Lower-case, no accents, no "to"/articles, no bracketed notes. */
function normalizeAnswer(text: string): string {
  return text
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/^(to|the|a|an|el|la|los|las|le|les|un|une)\s+/, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** "so much, so many" accepts "so much", "so many" or the whole thing. */
function acceptedAnswers(answer: string): string[] {
  const parts = answer.split(/[,;/]|\bor\b/i).map(normalizeAnswer).filter(Boolean);
  return Array.from(new Set([normalizeAnswer(answer), ...parts]));
}

interface Meteor {
  id: number;
  card: StudyCard;
  x: number; // % from left
  y: number; // px from top
  answers: string[];
}

const LIVES = 3;

function MeteorGame({ uiLang, deckId, cards }: { uiLang: UiLanguage; deckId: string; cards: StudyCard[] }) {
  const bestKey = `osmo_meteor_best_${deckId}`;
  const arenaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Meteors live in a ref (mutated once per frame) and are copied into state to render.
  const meteorsRef = useRef<Meteor[]>([]);
  const [meteors, setMeteors] = useState<Meteor[]>([]);
  const [typed, setTyped] = useState('');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [running, setRunning] = useState(false);
  const [over, setOver] = useState(false);
  const [missed, setMissed] = useState<StudyCard | null>(null);
  const [best, setBest] = useState<number | null>(() => loadBest(bestKey));
  const [flash, setFlash] = useState<number | null>(null);

  const state = useRef({ nextId: 1, lastSpawn: 0, lastFrame: 0, deck: shuffle(cards), deckPos: 0, score: 0, lives: LIVES });

  const nextCard = useCallback(() => {
    const s = state.current;
    if (s.deckPos >= s.deck.length) {
      s.deck = shuffle(cards);
      s.deckPos = 0;
    }
    return s.deck[s.deckPos++];
  }, [cards]);

  const start = () => {
    state.current = { nextId: 1, lastSpawn: 0, lastFrame: 0, deck: shuffle(cards), deckPos: 0, score: 0, lives: LIVES };
    meteorsRef.current = [];
    setMeteors([]);
    setScore(0);
    setLives(LIVES);
    setOver(false);
    setMissed(null);
    setTyped('');
    setRunning(true);
    window.setTimeout(() => inputRef.current?.focus(), 50);
  };

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const loop = (time: number) => {
      const s = state.current;
      const dt = s.lastFrame ? Math.min(64, time - s.lastFrame) : 16;
      s.lastFrame = time;
      const height = arenaRef.current?.clientHeight ?? 400;
      // Speeds up every 5 points
      const speed = 28 + Math.min(70, Math.floor(s.score / 5) * 9); // px per second
      const spawnEvery = Math.max(1700, 4200 - s.score * 110);

      let next = meteorsRef.current.map((m) => ({ ...m, y: m.y + (speed * dt) / 1000 }));
      const landed = next.filter((m) => m.y > height - 36);
      if (landed.length) {
        next = next.filter((m) => m.y <= height - 36);
        s.lives -= landed.length;
        setLives(Math.max(0, s.lives));
        setMissed(landed[0].card);
      }
      if (s.lives <= 0) {
        meteorsRef.current = [];
        setMeteors([]);
        setRunning(false);
        setOver(true);
        const prevBest = loadBest(bestKey);
        if (prevBest === null || s.score > prevBest) {
          setBest(s.score);
          saveBest(bestKey, s.score);
        }
        return;
      }
      if (time - s.lastSpawn > spawnEvery || next.length === 0) {
        s.lastSpawn = time;
        const card = nextCard();
        next.push({ id: s.nextId++, card, x: 12 + Math.random() * 76, y: -10, answers: acceptedAnswers(card.correctTranslation) });
      }
      meteorsRef.current = next;
      setMeteors(next);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, nextCard, bestKey]);

  const submit = (value: string) => {
    const guess = normalizeAnswer(value);
    if (!guess) return false;
    const hit = meteorsRef.current.find((m) => m.answers.includes(guess));
    if (!hit) return false;
    meteorsRef.current = meteorsRef.current.filter((m) => m.id !== hit.id);
    setMeteors(meteorsRef.current);
    state.current.score += 1;
    setScore(state.current.score);
    setFlash(hit.id);
    window.setTimeout(() => setFlash(null), 250);
    setTyped('');
    return true;
  };

  if (!running && !over) {
    return (
      <div className="va-card p-8 text-center">
        <Rocket className="mx-auto h-12 w-12 text-orange-500" aria-hidden="true" />
        <h2 className="mt-3 text-2xl font-black text-slate-900 dark:text-slate-100">{t(uiLang, 'Meteor', 'Meteor')}</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-slate-600 dark:text-slate-300">
          {t(
            uiLang,
            'Words fall from the sky. Type their meaning before they land. You have 3 lives, and it gets faster.',
            'Kelimeler gökten düşer. Yere değmeden anlamlarını yaz. 3 canın var ve oyun gittikçe hızlanır.',
          )}
        </p>
        {best !== null && (
          <p className="mt-2 text-sm font-bold text-slate-500">
            {t(uiLang, `Best: ${best}`, `Rekor: ${best}`)}
          </p>
        )}
        <button
          type="button"
          onClick={start}
          className="va-btn-primary mt-6 px-8 py-3 text-sm uppercase tracking-wide cursor-pointer"
        >
          {t(uiLang, 'Start', 'Başla')}
        </button>
      </div>
    );
  }

  if (over) {
    return (
      <div className="va-card p-8 text-center">
        <Trophy className="mx-auto h-12 w-12 text-amber-500" aria-hidden="true" />
        <p className="mt-3 text-4xl font-black text-slate-900 tabular-nums dark:text-slate-100">{score}</p>
        <p className="mt-1 text-sm font-semibold text-slate-500">
          {best !== null && score >= best
            ? t(uiLang, 'New best score!', 'Yeni rekor!')
            : t(uiLang, `Best: ${best ?? 0}`, `Rekor: ${best ?? 0}`)}
        </p>
        {missed && (
          <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
            {t(uiLang, 'Last one:', 'Sonuncusu:')} <strong>{missed.promptWord}</strong> = {missed.correctTranslation}
          </p>
        )}
        <button
          type="button"
          onClick={start}
          className="va-btn-primary mt-6 inline-flex items-center gap-2 px-6 py-3 text-sm uppercase tracking-wide cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {t(uiLang, 'Play again', 'Tekrar oyna')}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm font-extrabold">
        <span className="flex items-center gap-1" aria-label={t(uiLang, `${lives} lives left`, `${lives} can kaldı`)}>
          {Array.from({ length: LIVES }, (_, i) => (
            <Heart
              key={i}
              className={`h-5 w-5 ${i < lives ? 'text-rose-500' : 'text-slate-300 dark:text-slate-700'}`}
              fill="currentColor"
              aria-hidden="true"
            />
          ))}
        </span>
        <span className="text-slate-700 tabular-nums dark:text-slate-200">
          {t(uiLang, 'Score', 'Puan')} {score}
        </span>
      </div>

      <div
        ref={arenaRef}
        className="relative h-[calc(100dvh-280px)] min-h-[300px] overflow-hidden rounded-2xl bg-gradient-to-b from-slate-900 via-indigo-950 to-violet-900"
      >
        {/* stars */}
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'radial-gradient(1px 1px at 20% 30%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 70% 20%, #fff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 40% 70%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 85% 60%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 10% 85%, #fff 50%, transparent 51%)',
          }}
          aria-hidden="true"
        />
        {meteors.map((m) => (
          <div
            key={m.id}
            className={`absolute -translate-x-1/2 rounded-full bg-gradient-to-b from-amber-300 to-orange-500 px-3 py-1.5 text-sm font-extrabold whitespace-nowrap text-slate-900 shadow-[0_-10px_22px_rgba(251,146,60,0.55)] transition-opacity ${
              flash === m.id ? 'opacity-0' : ''
            }`}
            style={{ left: `${m.x}%`, top: m.y }}
          >
            {m.card.promptWord}
          </div>
        ))}
        {/* ground */}
        <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-emerald-500/70 to-transparent" aria-hidden="true" />
        {missed && (
          <div className="absolute inset-x-3 top-3 rounded-lg bg-rose-500/90 px-3 py-1.5 text-center text-xs font-bold text-white">
            {missed.promptWord} = {missed.correctTranslation}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(typed);
        }}
      >
        <input
          ref={inputRef}
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            // Clear instantly when the typed text already matches a falling word
            submit(e.target.value);
          }}
          placeholder={t(uiLang, 'Type the meaning…', 'Anlamını yaz…')}
          aria-label={t(uiLang, 'Your answer', 'Cevabın')}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="va-input w-full px-4 py-3 text-lg font-bold"
        />
      </form>
    </div>
  );
}
