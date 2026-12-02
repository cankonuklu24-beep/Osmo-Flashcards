import { useThemeCustomization } from '../context/ThemeContext';
import type { BackgroundPresetId, VisualThemeId } from '../lib/customization';

function resolveCanvasClass(theme: VisualThemeId, preset: BackgroundPresetId): string {
  if (preset !== 'theme-default' && preset !== 'custom-upload') {
    return `va-bg-${preset}`;
  }
  return `va-bg-default-${theme}`;
}

// Rising Frutiger Aero bubbles: fixed positions so the page never "jumps" between renders
const BUBBLES = Array.from({ length: 24 }, (_, i) => {
  const seed = (i * 37 + 11) % 100;
  return {
    left: (i * 41 + 7) % 100,
    size: 12 + ((i * 53) % 78),
    duration: 16 + ((i * 7) % 18),
    delay: -((i * 3.7) % 30),
    drift: (seed % 2 === 0 ? 1 : -1) * (10 + (seed % 30)),
  };
});

export function ThemeBackdrop() {
  const { settings, customBackgroundUrl } = useThemeCustomization();
  const isCustomActive = settings.backgroundPreset === 'custom-upload' && Boolean(customBackgroundUrl);
  const canvasClass = resolveCanvasClass(settings.visualTheme, settings.backgroundPreset);
  const showArt = !isCustomActive && settings.backgroundPreset === 'theme-default';
  const theme = settings.visualTheme;

  return (
    <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none">
      {isCustomActive && customBackgroundUrl ? (
        <>
          <img src={customBackgroundUrl} alt="" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-slate-50/28 dark:bg-slate-950/55" />
        </>
      ) : (
        <div className={`absolute inset-0 ${canvasClass}`} />
      )}

      {/* Liquid Glass: big drifting colour blobs behind frosted panels */}
      {theme === 'liquid-glass' && showArt && (
        <div className="absolute inset-0">
          <div className="va-liquid-orb va-liquid-orb-1" />
          <div className="va-liquid-orb va-liquid-orb-2" />
          <div className="osmo-glass-blob osmo-glass-blob-a" />
          <div className="osmo-glass-blob osmo-glass-blob-b" />
          <div className="osmo-glass-blob osmo-glass-blob-c" />
          <div className="va-liquid-sheen" />
        </div>
      )}

      {/* Frutiger Aero: sky, sun glare with turning rays, glossy hills and lots of rising bubbles */}
      {theme === 'frutiger-aero' && showArt && (
        <div className="absolute inset-0">
          <div className="osmo-aero-rays" />
          <div className="osmo-aero-sun" />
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
          {BUBBLES.map((b, i) => (
            <span
              key={i}
              className="osmo-bubble"
              style={{
                left: `${b.left}%`,
                width: b.size,
                height: b.size,
                animationDuration: `${b.duration}s`,
                animationDelay: `${b.delay}s`,
                ['--drift' as string]: `${b.drift}px`,
              }}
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

      {/* Classic: newspaper column rules */}
      {theme === 'classic' && showArt && <div className="osmo-news-columns absolute inset-0" />}

      {/* Minimal: Swiss grid lines and one red square */}
      {theme === 'minimal' && showArt && (
        <div className="absolute inset-0">
          <div className="osmo-swiss-grid absolute inset-0" />
          <div className="osmo-swiss-square" />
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
