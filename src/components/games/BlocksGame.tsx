import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Bomb, Check, RefreshCw, Sparkles, X, Zap } from 'lucide-react';
import type { StudyCard, UiLanguage } from '../../types/vocab';
import { t } from '../../lib/i18n';
import { EndScreen, Floaters, StartScreen, bestKeyFor, loadBest, saveBest, shuffle, useFloaters } from './shared';

/**
 * WORD BLOCKS — a block puzzle on an 8×8 board. Drag pieces in; full rows or columns
 * clear. When your tray of 3 is used up, a quick Power Round asks 3 words:
 *   1st right → 💣 bomb (clears a 3×3), 2nd → 🔄 new pieces, 3rd → ⚡ line blast (row + column).
 * Get 2 or more right and the next tray is made of small, easy blocks.
 * The game ends when nothing fits and you have no power-ups left.
 */

const N = 8;
type Grid = (string | null)[][];
type Cell = [number, number];

interface Piece {
  id: number;
  cells: Cell[];
  w: number;
  h: number;
  color: string;
}

const COLORS = ['#F2552C', '#2F9BFF', '#22C55E', '#F5A400', '#8E5CF7', '#EC4899', '#14B8A6'];

const PATTERNS: string[][] = [
  ['#'],
  ['##'],
  ['#', '#'],
  ['###'],
  ['#', '#', '#'],
  ['##', '##'],
  ['#.', '##'],
  ['.#', '##'],
  ['##', '#.'],
  ['##', '.#'],
  ['####'],
  ['#', '#', '#', '#'],
  ['###', '.#.'],
  ['.#.', '###'],
  ['#.', '##', '#.'],
  ['.#', '##', '.#'],
  ['##.', '.##'],
  ['.##', '##.'],
  ['#.', '##', '.#'],
  ['.#', '##', '#.'],
  ['#####'],
  ['#', '#', '#', '#', '#'],
  ['###', '###', '###'],
  ['#..', '#..', '###'],
  ['..#', '..#', '###'],
  ['###', '#..', '#..'],
  ['###', '..#', '..#'],
];

const SHAPES = PATTERNS.map((rows) => {
  const cells: Cell[] = [];
  rows.forEach((row, r) => [...row].forEach((ch, c) => ch === '#' && cells.push([r, c])));
  return { cells, w: Math.max(...rows.map((r) => r.length)), h: rows.length };
});
const EASY = SHAPES.filter((s) => s.cells.length <= 3);

let pieceId = 1;
function randomPiece(easy: boolean): Piece {
  const pool = easy ? EASY : SHAPES;
  const s = pool[Math.floor(Math.random() * pool.length)];
  return { id: pieceId++, ...s, color: COLORS[Math.floor(Math.random() * COLORS.length)] };
}
function newTray(easy: boolean): (Piece | null)[] {
  return [randomPiece(easy), randomPiece(easy), randomPiece(easy)];
}

const emptyGrid = (): Grid => Array.from({ length: N }, () => Array<string | null>(N).fill(null));

function canPlace(grid: Grid, p: Piece, r: number, c: number) {
  return p.cells.every(([dr, dc]) => {
    const rr = r + dr;
    const cc = c + dc;
    return rr >= 0 && rr < N && cc >= 0 && cc < N && !grid[rr][cc];
  });
}
function fitsAnywhere(grid: Grid, p: Piece) {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (canPlace(grid, p, r, c)) return true;
  return false;
}

interface Powers {
  bomb: number;
  reroll: number;
  line: number;
}
type PowerKind = keyof Powers;

interface QuizQ {
  card: StudyCard;
  options: StudyCard[];
}
interface Quiz {
  qs: QuizQ[];
  idx: number;
  picked: string | null;
  results: boolean[];
}

const REWARD_ORDER: PowerKind[] = ['bomb', 'reroll', 'line'];
const POWER_ICON: Record<PowerKind, typeof Bomb> = { bomb: Bomb, reroll: RefreshCw, line: Zap };

interface Drag {
  idx: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  lift: number;
  cell: number;
  moved: boolean;
}

export function BlocksGame({ uiLang, deckId, cards }: { uiLang: UiLanguage; deckId: string; cards: StudyCard[] }) {
  const bestKey = bestKeyFor('blocks', deckId);
  const [best, setBest] = useState<number | null>(() => loadBest(bestKey));
  const [phase, setPhase] = useState<'ready' | 'play' | 'done'>('ready');
  const [grid, setGrid] = useState<Grid>(emptyGrid);
  const [tray, setTray] = useState<(Piece | null)[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [powers, setPowers] = useState<Powers>({ bomb: 1, reroll: 0, line: 0 });
  const [active, setActive] = useState<PowerKind | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [quizDone, setQuizDone] = useState<{ correct: number; gained: PowerKind[] } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [preview, setPreview] = useState<{ r: number; c: number; valid: boolean; idx: number } | null>(null);
  const [flash, setFlash] = useState<Set<string>>(new Set());
  const [missed, setMissed] = useState<StudyCard[]>([]);
  const [stuck, setStuck] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const floaters = useFloaters();

  const start = () => {
    setGrid(emptyGrid());
    setTray(newTray(false));
    setScore(0);
    setCombo(0);
    setPowers({ bomb: 1, reroll: 0, line: 0 });
    setActive(null);
    setQuiz(null);
    setQuizDone(null);
    setSelected(null);
    setMissed([]);
    setStuck(false);
    setPhase('play');
  };

  const finish = useCallback(
    (final: number) => {
      const prev = loadBest(bestKey);
      if (prev === null || final > prev) {
        saveBest(bestKey, final);
        setBest(final);
      }
      setPhase('done');
    },
    [bestKey],
  );

  // after every move: is anything still playable?
  useEffect(() => {
    if (phase !== 'play' || quiz || quizDone) return;
    const left = tray.filter((p): p is Piece => Boolean(p));
    if (left.length === 0) return;
    const canMove = left.some((p) => fitsAnywhere(grid, p));
    const hasPowers = powers.bomb + powers.line + powers.reroll > 0;
    setStuck(!canMove);
    if (!canMove && !hasPowers) {
      const id = window.setTimeout(() => finish(score), 700);
      return () => window.clearTimeout(id);
    }
  }, [grid, tray, powers, phase, quiz, quizDone, score, finish]);

  const cellCenter = (r: number, c: number) => {
    const el = boardRef.current;
    if (!el) return { x: 0, y: 0 };
    const size = el.clientWidth / N;
    return { x: (c + 0.5) * size, y: (r + 0.5) * size };
  };

  const clearLines = (g: Grid) => {
    const fullRows: number[] = [];
    const fullCols: number[] = [];
    for (let r = 0; r < N; r++) if (g[r].every(Boolean)) fullRows.push(r);
    for (let c = 0; c < N; c++) if (g.every((row) => row[c])) fullCols.push(c);
    const cleared = new Set<string>();
    fullRows.forEach((r) => {
      for (let c = 0; c < N; c++) cleared.add(`${r}-${c}`);
    });
    fullCols.forEach((c) => {
      for (let r = 0; r < N; r++) cleared.add(`${r}-${c}`);
    });
    const next = g.map((row, r) => row.map((v, c) => (cleared.has(`${r}-${c}`) ? null : v)));
    return { next, lines: fullRows.length + fullCols.length, cleared };
  };

  const showFlash = (cells: Set<string>) => {
    if (cells.size === 0) return;
    setFlash(cells);
    window.setTimeout(() => setFlash(new Set()), 320);
  };

  const startQuiz = () => {
    const picks = shuffle(cards).slice(0, 3);
    setQuiz({
      qs: picks.map((card) => ({
        card,
        options: shuffle([card, ...shuffle(cards.filter((c) => c.senseId !== card.senseId)).slice(0, 3)]),
      })),
      idx: 0,
      picked: null,
      results: [],
    });
  };

  const place = (idx: number, r: number, c: number) => {
    const p = tray[idx];
    if (!p || !canPlace(grid, p, r, c)) return false;
    const g = grid.map((row) => [...row]);
    p.cells.forEach(([dr, dc]) => (g[r + dr][c + dc] = p.color));
    const { next, lines, cleared } = clearLines(g);
    let gain = p.cells.length;
    const center = cellCenter(r + p.h / 2 - 0.5, c + p.w / 2 - 0.5);
    if (lines > 0) {
      const nextCombo = combo + 1;
      gain += lines * lines * 10 + (nextCombo - 1) * 10;
      setCombo(nextCombo);
      floaters.add(nextCombo > 1 ? `+${gain} 🔥${nextCombo}` : `+${gain}`, center.x, center.y, true);
      showFlash(cleared);
    } else {
      setCombo(0);
    }
    setGrid(next);
    setScore((s) => s + gain);
    const nextTray = tray.map((x, i) => (i === idx ? null : x));
    setTray(nextTray);
    setSelected(null);
    if (nextTray.every((x) => !x)) window.setTimeout(startQuiz, 350);
    return true;
  };

  const applyPower = (kind: PowerKind, r: number, c: number) => {
    const g = grid.map((row) => [...row]);
    const hit = new Set<string>();
    if (kind === 'bomb') {
      for (let rr = r - 1; rr <= r + 1; rr++)
        for (let cc = c - 1; cc <= c + 1; cc++)
          if (rr >= 0 && rr < N && cc >= 0 && cc < N) {
            if (g[rr][cc]) hit.add(`${rr}-${cc}`);
            g[rr][cc] = null;
          }
    } else if (kind === 'line') {
      for (let i = 0; i < N; i++) {
        if (g[r][i]) hit.add(`${r}-${i}`);
        if (g[i][c]) hit.add(`${i}-${c}`);
        g[r][i] = null;
        g[i][c] = null;
      }
    }
    setGrid(g);
    setScore((s) => s + hit.size * 2);
    showFlash(hit);
    const center = cellCenter(r, c);
    if (hit.size) floaters.add(`+${hit.size * 2}`, center.x, center.y, true);
    setPowers((p) => ({ ...p, [kind]: p[kind] - 1 }));
    setActive(null);
  };

  const reroll = () => {
    if (powers.reroll <= 0) return;
    setTray((tr) => tr.map((p) => (p ? randomPiece(true) : null)));
    setPowers((p) => ({ ...p, reroll: p.reroll - 1 }));
  };

  const tapCell = (r: number, c: number) => {
    if (quiz || quizDone) return;
    if (active === 'bomb' || active === 'line') {
      applyPower(active, r, c);
      return;
    }
    if (selected !== null) {
      const p = tray[selected];
      if (!p) return;
      place(selected, r - Math.floor((p.h - 1) / 2), c - Math.floor((p.w - 1) / 2));
    }
  };

  // --- dragging pieces from the tray ---
  const onPiecePointerDown = (e: ReactPointerEvent, idx: number) => {
    if (quiz || quizDone || !tray[idx]) return;
    e.preventDefault();
    const cell = (boardRef.current?.clientWidth ?? 320) / N;
    setActive(null);
    setDrag({ idx, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, lift: e.pointerType === 'touch' ? 90 : 0, cell, moved: false });
  };

  useEffect(() => {
    if (!drag) return;
    const piece = tray[drag.idx];
    const compute = (x: number, y: number) => {
      const el = boardRef.current;
      if (!el || !piece) return null;
      const rect = el.getBoundingClientRect();
      const cell = rect.width / N;
      const cx = x;
      const cy = y - drag.lift;
      const c = Math.round((cx - rect.left) / cell - piece.w / 2);
      const r = Math.round((cy - rect.top) / cell - piece.h / 2);
      const inside = cx > rect.left - cell && cx < rect.right + cell && cy > rect.top - cell && cy < rect.bottom + cell;
      if (!inside) return null;
      return { r, c, valid: canPlace(grid, piece, r, c), idx: drag.idx };
    };
    const move = (e: PointerEvent) => {
      setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY, moved: d.moved || Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 8 } : d));
      setPreview(compute(e.clientX, e.clientY));
    };
    const up = (e: PointerEvent) => {
      const pv = compute(e.clientX, e.clientY);
      const moved = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 8;
      if (moved && pv?.valid) place(drag.idx, pv.r, pv.c);
      else if (!moved) setSelected((s) => (s === drag.idx ? null : drag.idx));
      setDrag(null);
      setPreview(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag?.idx, drag?.startX, drag?.startY, grid, tray]);

  // hover preview for tap-to-place on desktop
  const hoverCell = (r: number, c: number) => {
    if (selected === null || drag) return;
    const p = tray[selected];
    if (!p) return;
    const rr = r - Math.floor((p.h - 1) / 2);
    const cc = c - Math.floor((p.w - 1) / 2);
    setPreview({ r: rr, c: cc, valid: canPlace(grid, p, rr, cc), idx: selected });
  };

  const previewCells = useMemo(() => {
    if (!preview) return new Set<string>();
    const p = tray[preview.idx];
    if (!p) return new Set<string>();
    return new Set(p.cells.map(([dr, dc]) => `${preview.r + dr}-${preview.c + dc}`));
  }, [preview, tray]);

  // --- power round ---
  const answerQuiz = (opt: StudyCard) => {
    if (!quiz || quiz.picked) return;
    const q = quiz.qs[quiz.idx];
    const ok = opt.senseId === q.card.senseId;
    if (!ok) setMissed((m) => (m.some((x) => x.senseId === q.card.senseId) ? m : [...m, q.card]));
    const results = [...quiz.results, ok];
    setQuiz({ ...quiz, picked: opt.senseId, results });
    window.setTimeout(() => {
      if (quiz.idx + 1 < quiz.qs.length) {
        setQuiz((qz) => (qz ? { ...qz, idx: qz.idx + 1, picked: null } : qz));
      } else {
        const gained = results.map((r, i) => (r ? REWARD_ORDER[i] : null)).filter((x): x is PowerKind => Boolean(x));
        const correct = results.filter(Boolean).length;
        setPowers((p) => {
          const n = { ...p };
          gained.forEach((k) => (n[k] += 1));
          return n;
        });
        setScore((s) => s + correct * 20);
        setQuiz(null);
        setQuizDone({ correct, gained });
      }
    }, 650);
  };

  const closeQuizSummary = () => {
    const easy = (quizDone?.correct ?? 0) >= 2;
    setTray(newTray(easy));
    setQuizDone(null);
  };

  if (phase === 'ready') {
    return (
      <StartScreen
        kind="blocks"
        uiLang={uiLang}
        rule={t(
          uiLang,
          'Fill rows and columns to clear them. After each tray, answer 3 words to win power-ups.',
          'Satır ve sütunları doldurup temizle. Her tepsiden sonra 3 kelime bil, güç kazan.',
        )}
        best={best}
        bestLabel={(v) => String(v)}
        onStart={start}
      />
    );
  }
  if (phase === 'done') {
    return (
      <EndScreen
        uiLang={uiLang}
        big={String(score)}
        isBest={best !== null && score >= best && score > 0}
        bestText={`🏆 ${best ?? 0}`}
        missed={missed}
        onAgain={start}
      />
    );
  }

  const dragPiece = drag ? tray[drag.idx] : null;
  const q = quiz ? quiz.qs[quiz.idx] : null;

  return (
    <div className="mx-auto max-w-md select-none space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-3xl font-black text-slate-900 tabular-nums dark:text-slate-100">{score}</span>
        {combo > 1 && <span className="osmo-pop rounded-full bg-orange-500 px-2.5 py-0.5 text-xs font-black text-white">🔥 ×{combo}</span>}
        <span className="text-sm font-extrabold text-amber-500">🏆 {Math.max(best ?? 0, score)}</span>
      </div>

      {/* board */}
      <div className="relative">
        <div
          ref={boardRef}
          className="grid aspect-square w-full gap-[3px] rounded-2xl bg-slate-800/90 p-[3px] shadow-inner dark:bg-slate-950"
          style={{ gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))`, touchAction: 'none' }}
          onPointerLeave={() => !drag && setPreview(null)}
        >
          {grid.map((row, r) =>
            row.map((color, c) => {
              const key = `${r}-${c}`;
              const inPreview = previewCells.has(key);
              const previewColor = preview && tray[preview.idx]?.color;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => tapCell(r, c)}
                  onPointerEnter={() => hoverCell(r, c)}
                  aria-label={`${r + 1}, ${c + 1}`}
                  className={`relative rounded-[5px] ${active ? 'cursor-crosshair' : 'cursor-pointer'} ${
                    color ? 'osmo-block' : 'bg-slate-700/60 dark:bg-slate-800'
                  }`}
                  style={
                    color
                      ? { backgroundColor: color }
                      : inPreview && preview
                        ? { backgroundColor: preview.valid ? previewColor ?? '#fff' : '#ef4444', opacity: 0.45 }
                        : undefined
                  }
                >
                  {flash.has(key) && <span className="osmo-cell-flash absolute inset-0 rounded-[5px] bg-white" />}
                </button>
              );
            }),
          )}
        </div>
        <Floaters items={floaters.items} />

        {/* power round */}
        {(quiz || quizDone) && (
          <div className="absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-slate-950/70 p-3 backdrop-blur-sm">
            <div className="osmo-card-in w-full rounded-3xl bg-white p-5 text-center shadow-2xl dark:bg-slate-900">
              {quiz && q ? (
                <>
                  <p className="flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest text-teal-600">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    {t(uiLang, 'Power round', 'Güç turu')}
                    <span className="flex gap-1">
                      {quiz.qs.map((_, i) => {
                        const Icon = POWER_ICON[REWARD_ORDER[i]];
                        const res = quiz.results[i];
                        return (
                          <span
                            key={i}
                            className={`flex h-6 w-6 items-center justify-center rounded-full ${
                              res === true ? 'bg-emerald-500 text-white' : res === false ? 'bg-rose-500 text-white' : i === quiz.idx ? 'bg-teal-100 text-teal-700' : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        );
                      })}
                    </span>
                  </p>
                  <p className="mt-3 text-3xl font-black text-slate-900 dark:text-slate-100">{q.card.promptWord}</p>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {q.options.map((o) => {
                      const isRight = o.senseId === q.card.senseId;
                      const show = quiz.picked !== null;
                      return (
                        <button
                          key={o.senseId}
                          type="button"
                          onClick={() => answerQuiz(o)}
                          className={`min-h-[52px] rounded-2xl border-2 border-b-4 px-2 py-2 text-sm font-extrabold transition-transform active:scale-95 cursor-pointer ${
                            show && isRight
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                              : show && quiz.picked === o.senseId
                                ? 'osmo-shake border-rose-500 bg-rose-50 text-rose-900'
                                : 'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                          }`}
                        >
                          <span className="line-clamp-2">{o.correctTranslation}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : quizDone ? (
                <>
                  <p className="text-4xl font-black text-slate-900 dark:text-slate-100">{quizDone.correct}/3</p>
                  <div className="mt-3 flex min-h-[48px] items-center justify-center gap-2">
                    {quizDone.gained.length === 0 ? (
                      <X className="h-8 w-8 text-slate-300" aria-hidden="true" />
                    ) : (
                      quizDone.gained.map((k, i) => {
                        const Icon = POWER_ICON[k];
                        return (
                          <span key={i} className="osmo-pop flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500 text-white shadow-lg">
                            <Icon className="h-6 w-6" aria-hidden="true" />
                          </span>
                        );
                      })
                    )}
                  </div>
                  {quizDone.correct >= 2 && (
                    <p className="mt-2 text-sm font-extrabold text-teal-600">{t(uiLang, 'Easy blocks next!', 'Sıradaki bloklar kolay!')}</p>
                  )}
                  <button
                    type="button"
                    onClick={closeQuizSummary}
                    className="va-btn-primary mt-4 inline-flex items-center gap-2 px-8 py-3 text-sm font-black uppercase cursor-pointer"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    {t(uiLang, 'Go', 'Devam')}
                  </button>
                </>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* power-ups */}
      <div className="flex items-center justify-center gap-2">
        {(['bomb', 'line', 'reroll'] as PowerKind[]).map((k) => {
          const Icon = POWER_ICON[k];
          const count = powers[k];
          const on = active === k;
          const label =
            k === 'bomb' ? t(uiLang, 'Bomb: clear 3×3', 'Bomba: 3×3 temizle') : k === 'line' ? t(uiLang, 'Line blast: clear a row and column', 'Çizgi: satır ve sütun temizle') : t(uiLang, 'New pieces', 'Yeni parçalar');
          return (
            <button
              key={k}
              type="button"
              disabled={count <= 0 || Boolean(quiz || quizDone)}
              onClick={() => (k === 'reroll' ? reroll() : setActive(on ? null : k))}
              aria-label={label}
              title={label}
              className={`relative flex h-12 w-12 items-center justify-center rounded-2xl border-b-4 text-white transition-transform active:scale-90 disabled:opacity-30 cursor-pointer ${
                on ? 'osmo-pop border-teal-800 bg-teal-600 ring-4 ring-teal-300' : 'border-slate-700 bg-slate-600'
              } ${stuck && count > 0 ? 'animate-bounce' : ''}`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {count > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-[11px] font-black text-slate-900">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* tray */}
      <div className="grid grid-cols-3 gap-2">
        {tray.map((p, idx) => (
          <div
            key={p?.id ?? `empty-${idx}`}
            onPointerDown={p ? (e) => onPiecePointerDown(e, idx) : undefined}
            className={`va-subcard flex h-28 select-none items-center justify-center ${p ? 'cursor-grab active:cursor-grabbing' : ''} ${
              selected === idx ? 'ring-4 ring-sky-400' : ''
            }`}
            style={p ? { touchAction: 'none' } : undefined}
          >
            {p && (
              <div
                className={`pointer-events-none grid gap-[2px] ${drag?.idx === idx ? 'opacity-25' : ''} ${
                  !fitsAnywhere(grid, p) ? 'opacity-40 grayscale' : ''
                }`}
                style={{ gridTemplateColumns: `repeat(${p.w}, 18px)`, gridTemplateRows: `repeat(${p.h}, 18px)`, touchAction: 'none' }}
              >
                {p.cells.map(([r, c]) => (
                  <span key={`${r}-${c}`} className="osmo-block rounded-[4px]" style={{ gridRow: r + 1, gridColumn: c + 1, backgroundColor: p.color }} />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* the piece following your finger */}
      {drag && dragPiece && drag.moved && (
        <div
          className="pointer-events-none fixed z-50 grid gap-[3px]"
          style={{
            left: drag.x - (dragPiece.w * drag.cell) / 2,
            top: drag.y - drag.lift - (dragPiece.h * drag.cell) / 2,
            gridTemplateColumns: `repeat(${dragPiece.w}, ${drag.cell - 3}px)`,
            gridTemplateRows: `repeat(${dragPiece.h}, ${drag.cell - 3}px)`,
          }}
        >
          {dragPiece.cells.map(([r, c]) => (
            <span key={`${r}-${c}`} className="osmo-block rounded-[5px] shadow-lg" style={{ gridRow: r + 1, gridColumn: c + 1, backgroundColor: dragPiece.color }} />
          ))}
        </div>
      )}
    </div>
  );
}
