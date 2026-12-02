import { useThemeCustomization } from '../context/ThemeContext';
import type { BackgroundPresetId, VisualThemeId } from '../lib/customization';

function resolveCanvasClass(theme: VisualThemeId, preset: BackgroundPresetId): string {
  if (preset !== 'theme-default' && preset !== 'custom-upload') {
    return `va-bg-${preset}`;
  }
  return `va-bg-default-${theme}`;
}

export function ThemeBackdrop() {
  const { settings, customBackgroundUrl } = useThemeCustomization();
  const isCustomActive = settings.backgroundPreset === 'custom-upload' && Boolean(customBackgroundUrl);
  const canvasClass = resolveCanvasClass(settings.visualTheme, settings.backgroundPreset);
  const showArt = !isCustomActive && settings.backgroundPreset === 'theme-default';
  const theme = settings.visualTheme;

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

      {/* Frutiger Aero: the original look — flowing horizon waves + glossy bubbles */}
      {theme === 'frutiger-aero' && showArt && (
        <div className="absolute inset-0">
          <svg
            viewBox="0 0 1440 900"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full opacity-55 dark:opacity-35"
          >
            <defs>
              <linearGradient id="aeroWave1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
                <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#34d399" stopOpacity="0.28" />
              </linearGradient>
              <linearGradient id="aeroWave2" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#86efac" stopOpacity="0.25" />
              </linearGradient>
            </defs>
            <path
              d="M0,210 C320,90 620,330 980,220 C1190,155 1330,180 1440,250 L1440,0 L0,0 Z"
              fill="url(#aeroWave1)"
            />
            <path
              d="M0,740 C360,610 680,830 1080,690 C1260,625 1360,650 1440,700 L1440,900 L0,900 Z"
              fill="url(#aeroWave2)"
            />
          </svg>

          <div className="va-aero-bubble va-aero-bubble-1" />
          <div className="va-aero-bubble va-aero-bubble-2" />
          <div className="va-aero-bubble va-aero-bubble-3" />
          <div className="va-aero-bubble va-aero-bubble-4" />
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
