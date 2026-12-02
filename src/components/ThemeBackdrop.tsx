import { useEffect } from 'react';
import { useThemeCustomization } from '../context/ThemeContext';
import type { BackgroundPresetId, VisualThemeId } from '../lib/customization';

function resolveCanvasClass(theme: VisualThemeId, preset: BackgroundPresetId): string {
  if (preset !== 'theme-default' && preset !== 'custom-upload') {
    return `va-bg-${preset}`;
  }
  return `va-bg-default-${theme}`;
}

// Frutiger Aero bubbles. Fixed numbers (no Math.random) so the page never "jumps" between renders.
// Everything in the background stays still: motion is kept for things you tap or drag.
// 1) Small bubbles sprinkled everywhere
const SPRINKLE = Array.from({ length: 34 }, (_, i) => ({
  left: (i * 41 + 7) % 100,
  top: (i * 29 + 13) % 100,
  size: 8 + ((i * 53) % 46),
}));
// 2) Big glass bubbles, some half off the edge (size in vmin)
const ORBS: { top?: string; bottom?: string; left?: string; right?: string; size: number; dur?: number; delay?: number }[] = [
  { top: '22%', right: '-9vmin', size: 46, dur: 9, delay: 0 },
  { top: '14%', right: '30vmin', size: 9, dur: 7, delay: -2 },
  { top: '8%', right: '22vmin', size: 5, dur: 6, delay: -4 },
  { bottom: '6%', left: '-8vmin', size: 36, dur: 10, delay: -3 },
  { bottom: '38%', left: '20vmin', size: 7, dur: 6.5, delay: -1 },
  { bottom: '30%', left: '28vmin', size: 4, dur: 5.5, delay: -3 },
  { top: '-7vmin', left: '44%', size: 22, dur: 8, delay: -5 },
  { top: '15vmin', left: '41%', size: 6, dur: 6, delay: -2 },
  { bottom: '-10vmin', right: '18%', size: 30, dur: 11, delay: -6 },
  { bottom: '22vmin', right: '30%', size: 8, dur: 7, delay: -4 },
  { top: '48%', left: '46%', size: 14, dur: 9, delay: -7 },
  { top: '34%', left: '30%', size: 10, dur: 8, delay: -1 },
  { top: '60%', right: '6%', size: 12, dur: 7.5, delay: -3 },
  { top: '4%', left: '24%', size: 8, dur: 6.8, delay: -5 },
  { bottom: '12%', left: '52%', size: 11, dur: 8.6, delay: -2 },
  { top: '70%', left: '36%', size: 5, dur: 5.8, delay: -4 },
];

/** Aero only: tapping anywhere lets a little puff of bubbles float up from your finger */
function useBubbleTaps(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const layer = document.createElement('div');
    layer.className = 'osmo-tap-layer';
    document.body.appendChild(layer);
    let n = 0;
    const onDown = (e: PointerEvent) => {
      for (let i = 0; i < 6; i += 1) {
        const b = document.createElement('span');
        const size = 8 + ((n * 7 + i * 11) % 20);
        b.className = 'osmo-orb osmo-tap-bubble';
        b.style.left = `${e.clientX - size / 2 + (i - 2.5) * 9}px`;
        b.style.top = `${e.clientY - size / 2}px`;
        b.style.width = `${size}px`;
        b.style.height = `${size}px`;
        b.style.setProperty('--dx', `${(i - 2.5) * 14 + ((n * 5) % 11) - 5}px`);
        b.style.animationDelay = `${i * 45}ms`;
        layer.appendChild(b);
        window.setTimeout(() => b.remove(), 1600);
      }
      n += 1;
    };
    window.addEventListener('pointerdown', onDown, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onDown);
      layer.remove();
    };
  }, [on]);
}

export function ThemeBackdrop() {
  const { settings, customBackgroundUrl } = useThemeCustomization();
  const isCustomActive = settings.backgroundPreset === 'custom-upload' && Boolean(customBackgroundUrl);
  const canvasClass = resolveCanvasClass(settings.visualTheme, settings.backgroundPreset);
  const showArt = !isCustomActive && settings.backgroundPreset === 'theme-default';
  const theme = settings.visualTheme;
  useBubbleTaps(theme === 'frutiger-aero' && settings.animationsEnabled);

  return (
    <div aria-hidden="true" className="osmo-backdrop fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none">
      {isCustomActive && customBackgroundUrl ? (
        <>
          <img src={customBackgroundUrl} alt="" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-slate-50/28 dark:bg-slate-950/55" />
        </>
      ) : (
        <div className={`absolute inset-0 ${canvasClass}`} />
      )}

      {/* Liquid Glass: bold colour shapes for the glass panes to bend and frost */}
      {theme === 'liquid-glass' && showArt && (
        <div className="absolute inset-0">
          <div className="osmo-glass-blob osmo-glass-blob-a" />
          <div className="osmo-glass-blob osmo-glass-blob-b" />
          <div className="osmo-glass-blob osmo-glass-blob-c" />
          <div className="osmo-glass-shape osmo-glass-shape-1" />
          <div className="osmo-glass-shape osmo-glass-shape-2" />
          <div className="osmo-glass-shape osmo-glass-shape-3" />
          <div className="osmo-glass-ribbon" />
          <div className="osmo-glass-lines" />
        </div>
      )}

      {/* Frutiger Aero: bright sky, clouds, swirls, glossy hills and bubbles everywhere */}
      {theme === 'frutiger-aero' && showArt && (
        <div className="absolute inset-0">
          <div className="osmo-aero-rays" />
          <div className="osmo-aero-sun" />
          <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="osmo-aero-swirls absolute inset-0 h-full w-full">
            {/* floral swirls, like early-2000s wallpaper vines */}
            <g fill="none" stroke="currentColor" strokeLinecap="round">
              <path strokeWidth="6" d="M-20,600 C120,560 220,470 200,380 C185,318 118,312 106,358 C98,394 146,404 156,376" />
              <path strokeWidth="4" d="M60,560 C40,500 72,458 114,468 C146,476 146,510 122,514" />
              <path strokeWidth="4" d="M150,470 C210,470 250,520 236,566 C226,598 192,594 194,570" />
              <path strokeWidth="5" d="M1460,110 C1330,140 1250,230 1282,304 C1302,352 1366,344 1370,302 C1374,270 1338,262 1326,286" />
              <path strokeWidth="3.5" d="M1296,250 C1236,250 1200,300 1220,342 C1236,370 1272,362 1268,336" />
              <path strokeWidth="3.5" d="M1340,190 C1380,150 1440,160 1446,210" />
              <path strokeWidth="4" d="M1110,930 C1088,826 1156,764 1218,782 C1262,796 1256,850 1220,850 C1196,850 1190,824 1208,816" />
              <path strokeWidth="3.5" d="M380,940 C400,862 360,802 308,812 C270,820 274,866 306,866" />
            </g>
            <g fill="currentColor">
              <path d="M196,420 c22,-18 52,-14 66,6 c-24,16 -52,14 -66,-6 z" />
              <path d="M84,520 c-6,-26 10,-50 34,-54 c4,26 -10,48 -34,54 z" />
              <path d="M226,520 c26,-4 46,14 48,38 c-26,2 -44,-14 -48,-38 z" />
              <path d="M1290,330 c-20,18 -50,18 -64,-2 c22,-18 50,-16 64,2 z" />
              <path d="M1380,250 c18,-20 48,-22 64,-4 c-18,22 -48,22 -64,4 z" />
              <path d="M1150,800 c-4,-26 14,-48 40,-50 c2,26 -14,46 -40,50 z" />
              <path d="M330,830 c22,-14 50,-6 60,16 c-22,14 -50,6 -60,-16 z" />
            </g>
          </svg>
          <svg viewBox="0 0 1440 900" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            <defs>
              <linearGradient id="aeroHillBack" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#b8f28a" />
                <stop offset="100%" stopColor="#5cc94a" />
              </linearGradient>
              <linearGradient id="aeroHillFront" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#9be86b" />
                <stop offset="45%" stopColor="#4cbf3a" />
                <stop offset="100%" stopColor="#2f9a2a" />
              </linearGradient>
              <linearGradient id="aeroHillShine" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M0,760 C260,650 520,700 760,720 C1020,742 1240,640 1440,690 L1440,900 L0,900 Z" fill="url(#aeroHillBack)" className="osmo-aero-hill" />
            <path d="M0,820 C300,740 640,800 920,790 C1160,782 1320,730 1440,760 L1440,900 L0,900 Z" fill="url(#aeroHillFront)" className="osmo-aero-hill" />
            <path d="M0,822 C300,744 640,804 920,794 C1160,786 1320,734 1440,764 L1440,800 C1300,790 1160,812 920,822 C640,832 300,790 0,852 Z" fill="url(#aeroHillShine)" />
          </svg>
          <div className="osmo-aero-cloud" style={{ left: '30%', top: '6%', width: '22vw' }} />
          <div className="osmo-aero-cloud" style={{ right: '4%', top: '64%', width: '18vw' }} />
          <div className="osmo-aero-cloud" style={{ left: '8%', top: '70%', width: '14vw' }} />
          {ORBS.map((o, i) => (
            <span
              key={`o${i}`}
              className="osmo-orb"
              style={{
                top: o.top,
                bottom: o.bottom,
                left: o.left,
                right: o.right,
                width: `${o.size}vmin`,
                height: `${o.size}vmin`,
                fontSize: '2vmin',
              }}
            />
          ))}
          {SPRINKLE.map((b, i) => (
            <span
              key={`s${i}`}
              className="osmo-orb"
              style={{ left: `${b.left}%`, top: `${b.top}%`, width: b.size, height: b.size, fontSize: b.size > 30 ? 6 : 3 }}
            />
          ))}
        </div>
      )}

      {/* Neon: synthwave sunset over a moving perspective grid, plus scanlines */}
      {theme === 'neon' && showArt && (
        <div className="absolute inset-0">
          <div className="osmo-synth-sun" />
          <div className="osmo-synth-floor">
            <div className="osmo-synth-grid" />
          </div>
          <div className="osmo-scanlines" />
        </div>
      )}

      {/* Retro: desktop dither */}
      {theme === 'retro' && showArt && <div className="va-retro-dither absolute inset-0" />}

      {/* Chalkboard: chalk doodles, eraser smudges and a wooden chalk tray */}
      {theme === 'chalkboard' && showArt && (
        <div className="absolute inset-0">
          <div className="osmo-chalk-smudge" />
          <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full opacity-[0.13]">
            <g fill="none" stroke="#efece1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1210,120 l14,30 33,4 -24,22 7,32 -30,-16 -29,16 6,-32 -24,-22 33,-4 z" />
              <path d="M90,640 C150,600 210,690 280,630" />
              <path d="M262,612 l20,18 -26,8" />
              <path d="M1290,560 c-40,-20 -60,30 -20,40 c40,10 50,-50 0,-60 c-60,-10 -80,70 -10,85" />
              <path d="M180,150 c0,-25 40,-25 40,0 c0,-25 40,-25 40,0 c0,30 -40,45 -40,60 c0,-15 -40,-30 -40,-60 z" />
            </g>
            <g fill="#efece1" fontFamily="'Patrick Hand', sans-serif">
              <text x="1080" y="760" fontSize="44">E = mc²</text>
              <text x="380" y="210" fontSize="64">あ</text>
              <text x="980" y="300" fontSize="40">¿qué?</text>
              <text x="140" y="430" fontSize="38">a² + b² = c²</text>
            </g>
          </svg>
          <div className="osmo-chalk-tray">
            <span style={{ left: '12%', background: '#f6f3ea' }} />
            <span style={{ left: '15%', background: '#f4d35e', width: 46 }} />
            <span style={{ left: '78%', background: '#f7a8b8', width: 38 }} />
            <span className="osmo-eraser" style={{ left: '84%' }} />
          </div>
        </div>
      )}

      {/* Risograph: big overlapping ink shapes, printed slightly off-register */}
      {theme === 'risograph' && showArt && (
        <div className="absolute inset-0">
          <div className="osmo-riso-shape osmo-riso-pink" />
          <div className="osmo-riso-shape osmo-riso-blue" />
          <div className="osmo-riso-shape osmo-riso-halftone" />
        </div>
      )}
    </div>
  );
}
