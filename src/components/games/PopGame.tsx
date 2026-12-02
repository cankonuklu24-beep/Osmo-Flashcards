import { useCallback, useEffect, useRef, useState } from 'react';
import type { StudyCard, UiLanguage } from '../../types/vocab';
import { t } from '../../lib/i18n';
import { EndScreen, Floaters, StartScreen, bestKeyFor, loadBest, saveBest, shuffle, useFloaters } from './shared';

/**
 * BALLOON POP — balloons float up carrying meanings. Pop the one that matches the word
 * at the top. Right pops build a streak (×2 at 4, ×3 at 8); a wrong pop costs 2 seconds;
 * golden ⭐ balloons give +3 seconds. 45 seconds on the clock.
 *
 * Balloon positions are moved straight on the elements each frame (no re-render per frame),
 * so it stays smooth on phones.
 */

const POP_SECONDS = 45;
const BALLOON_W = 108;
const BALLOON_H = 128;
const COLORS = ['#F43F5E', '#3B82F6', '#22C55E', '#F59E0B', '#A855F7', '#06B6D4', '#F97316'];

interface Balloon {
  id: number;
  card: StudyCard | null; // null = golden bonus balloon
  x: number;
  y: number;
  speed: number;
  phase: number;
  color: string;
  popped: 'good' | 'bad' | null;
}

export function PopGame({ uiLang, deckId, cards }: { uiLang: UiLanguage; deckId: string; cards: StudyCard[] }) {
  const bestKey = bestKeyFor('pop', deckId);
  const [best, setBest] = useState<number | null>(() => loadBest(bestKey));
  const [phase, setPhase] = useState<'ready' | 'play' | 'done'>('ready');
  const [target, setTarget] = useState<StudyCard | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [list, setList] = useState<Balloon[]>([]);
  const [missed, setMissed] = useState<StudyCard[]>([]);
  const [bonus, setBonus] = useState<string | null>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const balloonsRef = useRef<Balloon[]>([]);
  const elRefs = useRef(new Map<number, HTMLButtonElement>());
  const targetRef = useRef<StudyCard | null>(null);
  const deckRef = useRef<{ list: StudyCard[]; pos: number }>({ list: [], pos: 0 });
  const ids = useRef(1);
  const lastSpawn = useRef(0);
  const scoreRef = useRef(0);
  const floaters = useFloaters();

  const nextTarget = useCallback(() => {
    const d = deckRef.current;
    if (d.pos >= d.list.length) {
      d.list = shuffle(cards);
      d.pos = 0;
    }
    let card = d.list[d.pos++];
    if (card.senseId === targetRef.current?.senseId) card = d.list[d.pos++ % d.list.length] ?? card;
    targetRef.current = card;
    setTarget(card);
  }, [cards]);

  const spawn = useCallback(
    (forceCorrect: boolean) => {
      const field = fieldRef.current;
      if (!field) return;
      const w = field.clientWidth;
      const h = field.clientHeight;
      const lanes = Math.max(2, Math.floor(w / (BALLOON_W + 8)));
      const busy = new Set(
        balloonsRef.current.filter((b) => b.y > h - BALLOON_H * 1.4).map((b) => Math.round(b.x / (w / lanes))),
      );
      const free = Array.from({ length: lanes }, (_, i) => i).filter((i) => !busy.has(i));
      const lane = free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * lanes);
      const x = Math.min(w - BALLOON_W, lane * (w / lanes) + Math.random() * Math.max(0, w / lanes - BALLOON_W));
      const tgt = targetRef.current;
      const golden = !forceCorrect && Math.random() < 0.07 && !balloonsRef.current.some((b) => !b.card && !b.popped);
      let card: StudyCard | null = null;
      if (!golden) {
        card = forceCorrect && tgt ? tgt : cards[Math.floor(Math.random() * cards.length)];
        if (!forceCorrect && tgt && card.senseId === tgt.senseId) card = cards[(cards.indexOf(card) + 1) % cards.length];
      }
      const level = Math.min(6, Math.floor(scoreRef.current / 60));
      const b: Balloon = {
        id: ids.current++,
        card,
        x,
        y: h + 10,
        speed: 46 + level * 7 + Math.random() * 26,
        phase: Math.random() * Math.PI * 2,
        color: golden ? '#FACC15' : COLORS[Math.floor(Math.random() * COLORS.length)],
        popped: null,
      };
      balloonsRef.current = [...balloonsRef.current, b];
      setList(balloonsRef.current);
    },
    [cards],
  );

  const start = () => {
    deckRef.current = { list: shuffle(cards), pos: 0 };
    balloonsRef.current = [];
    elRefs.current.clear();
    setList([]);
    scoreRef.current = 0;
    setScore(0);
    setStreak(0);
    setMissed([]);
    targetRef.current = null;
    nextTarget();
    setEndsAt(Date.now() + POP_SECONDS * 1000);
    setNow(Date.now());
    setPhase('play');
  };

  // movement loop
  useEffect(() => {
    if (phase !== 'play') return;
    let raf = 0;
    let last = 0;
    const loop = (time: number) => {
      const dt = last ? Math.min(50, time - last) : 16;
      last = time;
      const field = fieldRef.current;
      const h = field?.clientHeight ?? 500;
      let changed = false;
      for (const b of balloonsRef.current) {
        if (b.popped) continue;
        b.y -= (b.speed * dt) / 1000;
        const el = elRefs.current.get(b.id);
        if (el) el.style.transform = `translate3d(${b.x + Math.sin(time / 700 + b.phase) * 10}px, ${b.y}px, 0)`;
      }
      const gone = balloonsRef.current.filter((b) => !b.popped && b.y < -BALLOON_H - 20);
      if (gone.length) {
        balloonsRef.current = balloonsRef.current.filter((b) => !gone.includes(b));
        changed = true;
      }
      const tgt = targetRef.current;
      const alive = balloonsRef.current.filter((b) => !b.popped);
      const hasCorrect = tgt && alive.some((b) => b.card?.senseId === tgt.senseId);
      const maxAlive = Math.max(4, Math.min(7, Math.floor((field?.clientWidth ?? 400) / 80)));
      if (changed) setList(balloonsRef.current);
      if (!hasCorrect) {
        spawn(true);
        lastSpawn.current = time;
      } else if (alive.length < maxAlive && time - lastSpawn.current > 650) {
        spawn(false);
        lastSpawn.current = time;
      }
      void h;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, spawn]);

  // clock
  useEffect(() => {
    if (phase !== 'play') return;
    const id = window.setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= endsAt) {
        const final = scoreRef.current;
        const prev = loadBest(bestKey);
        if (prev === null || final > prev) {
          saveBest(bestKey, final);
          setBest(final);
        }
        setPhase('done');
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, endsAt, bestKey]);

  const pop = (b: Balloon) => {
    if (b.popped || phase !== 'play') return;
    const tgt = targetRef.current;
    const px = b.x + BALLOON_W / 2;
    const py = Math.max(20, b.y + 20);
    let good: boolean;
    if (!b.card) {
      good = true;
      setEndsAt((e) => e + 3000);
      setBonus('+3s');
      window.setTimeout(() => setBonus(null), 700);
      floaters.add('⭐ +3s', px, py, true);
    } else if (tgt && b.card.senseId === tgt.senseId) {
      good = true;
      const nextStreak = streak + 1;
      const mult = nextStreak >= 8 ? 3 : nextStreak >= 4 ? 2 : 1;
      scoreRef.current += 10 * mult;
      setScore(scoreRef.current);
      setStreak(nextStreak);
      floaters.add(mult > 1 ? `+${10 * mult} ×${mult}` : '+10', px, py, true);
      nextTarget();
    } else {
      good = false;
      setStreak(0);
      setEndsAt((e) => e - 2000);
      if (tgt) setMissed((m) => (m.some((x) => x.senseId === tgt.senseId) ? m : [...m, tgt]));
      floaters.add('-2s', px, py, false);
    }
    b.popped = good ? 'good' : 'bad';
    setList([...balloonsRef.current]);
    window.setTimeout(() => {
      balloonsRef.current = balloonsRef.current.filter((x) => x.id !== b.id);
      elRefs.current.delete(b.id);
      setList(balloonsRef.current);
    }, 260);
  };

  if (phase === 'ready') {
    return (
      <StartScreen
        kind="pop"
        uiLang={uiLang}
        rule={t(uiLang, 'Pop the balloon with the right meaning. ⭐ = extra time.', 'Doğru anlamın balonunu patlat. ⭐ = ek süre.')}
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

  const left = Math.max(0, endsAt - now);
  const pct = Math.min(100, (left / (POP_SECONDS * 1000)) * 100);
  const mult = streak >= 8 ? 3 : streak >= 4 ? 2 : 1;

  return (
    <div className="select-none space-y-3">
      <div className="flex items-center gap-3">
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div className={`h-full rounded-full ${left < 10000 ? 'bg-rose-500' : 'bg-pink-500'}`} style={{ width: `${pct}%` }} />
        </div>
        <span className={`w-12 text-right text-sm font-black tabular-nums ${bonus ? 'osmo-pop text-amber-500' : 'text-slate-500'}`}>
          {bonus ?? `${Math.ceil(left / 1000)}s`}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <div className="va-card flex min-w-0 flex-1 items-center justify-center px-4 py-3">
          <span key={target?.senseId} className="osmo-card-in truncate text-2xl font-black text-slate-900 sm:text-3xl dark:text-slate-100">
            {target?.promptWord}
          </span>
        </div>
        <div className="text-right">
          <p className="text-2xl font-black text-slate-900 tabular-nums dark:text-slate-100">{score}</p>
          {mult > 1 && <p className="text-xs font-black text-pink-500">×{mult}</p>}
        </div>
      </div>

      <div
        ref={fieldRef}
        className="relative h-[calc(100dvh-290px)] min-h-[340px] overflow-hidden rounded-3xl bg-gradient-to-b from-sky-300 via-sky-200 to-amber-100 dark:from-indigo-950 dark:via-slate-900 dark:to-slate-800"
        style={{ touchAction: 'manipulation' }}
      >
        {/* a couple of soft clouds */}
        <span className="absolute left-[8%] top-[12%] h-8 w-24 rounded-full bg-white/70 blur-[1px] dark:bg-white/10" aria-hidden="true" />
        <span className="absolute right-[10%] top-[30%] h-6 w-20 rounded-full bg-white/60 blur-[1px] dark:bg-white/10" aria-hidden="true" />
        {list.map((b) => (
          <button
            key={b.id}
            ref={(el) => {
              if (el) {
                elRefs.current.set(b.id, el);
                el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0)`;
              }
            }}
            type="button"
            onPointerDown={() => pop(b)}
            className="absolute left-0 top-0 flex flex-col items-center will-change-transform cursor-pointer"
            style={{ width: BALLOON_W, height: BALLOON_H }}
            aria-label={b.card ? b.card.correctTranslation : t(uiLang, 'Bonus balloon', 'Bonus balon')}
          >
            <span
              className={`relative flex h-[96px] w-[92px] items-center justify-center rounded-[50%_50%_48%_48%/56%_56%_44%_44%] px-2 text-center text-[13px] font-black leading-tight text-white shadow-[inset_-8px_-10px_0_rgba(0,0,0,0.12)] ${
                b.popped === 'good' ? 'osmo-balloon-pop' : b.popped === 'bad' ? 'osmo-balloon-bad' : ''
              }`}
              style={{ backgroundColor: b.popped === 'bad' ? '#64748b' : b.color, textShadow: '0 1px 2px rgba(0,0,0,0.35)' }}
            >
              <span className="absolute left-[18%] top-[14%] h-5 w-3 rotate-[25deg] rounded-full bg-white/50" aria-hidden="true" />
              <span className="line-clamp-3 break-words">{b.card ? b.card.correctTranslation : '⭐'}</span>
            </span>
            {!b.popped && (
              <>
                <span className="-mt-[2px] h-0 w-0 border-x-[6px] border-b-[8px] border-x-transparent" style={{ borderBottomColor: b.color }} aria-hidden="true" />
                <span className="h-6 w-px bg-slate-500/60" aria-hidden="true" />
              </>
            )}
          </button>
        ))}
        <Floaters items={floaters.items} />
      </div>
    </div>
  );
}
