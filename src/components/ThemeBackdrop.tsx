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

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none"
    >
      {isCustomActive && customBackgroundUrl ? (
        <>
          <img
            src={customBackgroundUrl}
            alt=""
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-slate-50/28 dark:bg-slate-950/55" />
        </>
      ) : (
        <div className={`absolute inset-0 ${canvasClass}`} />
      )}

      {/* Liquid Glass: translucent prism orbs + subtle sheen */}
      {settings.visualTheme === 'liquid-glass' && !isCustomActive && (
        <div className="absolute inset-0">
          <div className="va-liquid-orb va-liquid-orb-1" />
          <div className="va-liquid-orb va-liquid-orb-2" />
          <div className="va-liquid-sheen" />
        </div>
      )}

      {/* Frutiger Aero: organic flowing horizon waves + glossy bubbles */}
      {settings.visualTheme === 'frutiger-aero' && !isCustomActive && (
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

      {/* Neon: subtle cyber architectural grid + glow radial bloom */}
      {settings.visualTheme === 'neon' && !isCustomActive && (
        <div className="absolute inset-0">
          <div className="va-neon-grid absolute inset-0" />
          <div className="va-neon-bloom absolute inset-0" />
        </div>
      )}

      {/* Classic: quiet stationery warm vignette */}
      {settings.visualTheme === 'classic' && !isCustomActive && (
        <div className="va-classic-vignette absolute inset-0" />
      )}

      {/* Minimal: intentionally pure flat canvas (no decorative overlays) */}

      {/* Retro: subtle classic workstation micro-dither matrix */}
      {settings.visualTheme === 'retro' && !isCustomActive && (
        <div className="va-retro-dither absolute inset-0" />
      )}
    </div>
  );
}
