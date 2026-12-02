import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Moon,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Volume2,
  Wand2,
} from 'lucide-react';
import type { ThemeMode, UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';
import {
  ACCENT_SWATCHES,
  BACKGROUND_PRESETS,
  FONT_OPTIONS,
  FONT_SAMPLE_SENTENCE,
  getThemeMeta,
  VISUAL_THEMES,
  type VisualThemeId,
} from '../lib/customization';
import { useThemeCustomization } from '../context/ThemeContext';
import { setPref, usePrefs } from '../lib/prefs';

interface SettingsViewProps {
  uiLang: UiLanguage;
  darkMode: ThemeMode;
  onChangeDarkMode: (mode: ThemeMode) => void;
  onBackToApp: () => void;
}

function ThemeMiniPreview({ themeId, accentColor }: { themeId: VisualThemeId; accentColor: string }) {
  if (themeId === 'osmo') {
    return (
      <div className="relative h-32 w-full overflow-hidden rounded-2xl border-2 border-[#E3E5E8] bg-white p-3">
        <div className="flex h-full flex-col justify-between rounded-xl border-2 border-b-4 border-[#E3E5E8] bg-white p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-extrabold text-[#2B2D31]" style={{ fontFamily: 'Nunito, sans-serif' }}>
              el libro
            </span>
            <span className="text-[10px] font-bold text-[#80848E]">book · A1</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-2.5 w-24 overflow-hidden rounded-full bg-[#E3E5E8]">
              <div className="h-full w-3/5 rounded-full" style={{ backgroundColor: accentColor }} />
            </div>
            <span
              className="rounded-lg px-2 py-0.5 text-[10px] font-extrabold uppercase text-white"
              style={{ backgroundColor: accentColor, boxShadow: '0 3px 0 rgba(0,0,0,0.22)' }}
            >
              Check
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'frutiger-aero') {
    return (
      <div
        className="relative h-32 w-full overflow-hidden rounded-xl border border-sky-300/80 p-3"
        style={{
          background:
            'radial-gradient(circle at 20% 15%, rgba(255,255,255,0.92) 0%, transparent 45%), linear-gradient(170deg, #38bdf8 0%, #bae6fd 52%, #86efac 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="absolute -right-3 -top-3 h-14 w-14 rounded-full border border-white/80"
          style={{
            background:
              'radial-gradient(circle at 30% 30%, rgba(255,255,255,0.95) 0%, rgba(186,230,253,0.35) 60%, rgba(14,165,233,0.2) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute bottom-2 left-3 h-6 w-6 rounded-full border border-white/70 bg-white/40"
        />

        <div
          className="relative z-10 flex h-full flex-col justify-between rounded-xl border border-white/85 p-2.5 shadow-md"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(224,247,255,0.82) 50%, rgba(196,239,255,0.88) 52%, rgba(235,253,255,0.94) 100%)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-sky-950">el mar · sea</span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white shadow-sm"
              style={{
                background: 'linear-gradient(180deg, #4ade80 0%, #16a34a 52%, #15803d 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.65)',
              }}
            >
              A1
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-2.5 w-20 rounded-full bg-sky-200/80 overflow-hidden">
              <div className="h-full w-3/4 rounded-full bg-sky-500" />
            </div>
            <span
              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
              style={{
                background: 'linear-gradient(180deg, #38bdf8 0%, #0284c7 55%, #0369a1 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.65)',
              }}
            >
              Aqua
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'neon') {
    return (
      <div
        className="relative h-32 w-full overflow-hidden rounded-xl border border-cyan-500/45 p-3"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(6,182,212,0.34) 0%, transparent 50%), radial-gradient(circle at 82% 80%, rgba(219,39,119,0.28) 0%, transparent 50%), linear-gradient(145deg, #050816 0%, #0d132b 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(6,182,212,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(6,182,212,0.35) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
        <div
          className="relative z-10 flex h-full flex-col justify-between rounded-lg border border-cyan-400/55 bg-[#090f24]/90 p-2.5"
          style={{
            boxShadow: '0 0 16px -3px rgba(6, 182, 212, 0.48)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-tight text-cyan-50">
              la señal · signal
            </span>
            <span
              className="rounded px-2 py-0.5 text-[10px] font-bold text-white"
              style={{
                backgroundColor: '#7c3aed',
                boxShadow: '0 0 10px rgba(124, 58, 237, 0.6)',
              }}
            >
              B2
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-2 w-24 rounded-full bg-slate-800 overflow-hidden border border-cyan-500/30">
              <div className="h-full w-4/5 rounded-full bg-cyan-400" />
            </div>
            <span className="rounded border border-pink-500/60 bg-pink-500/20 px-2 py-0.5 text-[10px] font-bold text-pink-200">
              Cyber
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'classic') {
    return (
      <div
        className="relative h-32 w-full overflow-hidden rounded-lg border border-[#d6cdbe] p-3"
        style={{
          background: 'linear-gradient(145deg, #f7f3eb 0%, #ede6d8 100%)',
        }}
      >
        <div className="relative flex h-full flex-col justify-between rounded-md border border-[#d6cdbe] bg-[#fffefb] p-2.5 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#ece6da] pb-1.5">
            <span className="text-[11px] font-bold text-[#292524]">el libro · book</span>
            <span className="rounded bg-[#1e40af] px-2 py-0.5 text-[10px] font-semibold text-white">
              A1
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="h-2 w-24 rounded-full bg-[#e7e0d2] overflow-hidden">
              <div className="h-full w-3/5 rounded-full bg-[#1e40af]" />
            </div>
            <span className="rounded border border-[#cbc1af] bg-[#f5f0e6] px-2 py-0.5 text-[10px] font-semibold text-[#292524]">
              Serif-clean
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'minimal') {
    return (
      <div className="relative h-32 w-full overflow-hidden rounded-md border border-zinc-200 bg-zinc-50 p-3">
        <div className="flex h-full flex-col justify-between rounded-md border border-zinc-200 bg-white p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-zinc-900">la luz · light</span>
            <span className="rounded bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-white">
              A1
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-1.5 w-24 rounded-sm bg-zinc-200 overflow-hidden">
              <div className="h-full w-2/3 bg-zinc-700" />
            </div>
            <span className="rounded border border-zinc-300 px-2 py-0.5 text-[10px] font-medium text-zinc-700">
              Clean
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'chalkboard') {
    return (
      <div
        className="relative h-32 w-full overflow-hidden rounded-md border-4 border-[#6b4a2b] p-3"
        style={{ backgroundColor: '#2c4a3a', fontFamily: "'Patrick Hand', sans-serif" }}
      >
        <div className="flex h-full flex-col justify-between rounded border-2 border-dashed border-[rgba(239,236,225,0.5)] p-2.5 text-[#efece1]">
          <div className="flex items-center justify-between">
            <span className="text-[15px]">el libro</span>
            <span className="text-[11px] opacity-75">book · A1</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-1.5 w-24 rounded-full bg-[rgba(239,236,225,0.2)]">
              <div className="h-full w-3/5 rounded-full" style={{ backgroundColor: accentColor }} />
            </div>
            <span className="rounded px-2 py-0.5 text-[11px] text-[#2c4a3a]" style={{ backgroundColor: accentColor }}>
              Check
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'risograph') {
    return (
      <div className="relative h-32 w-full overflow-hidden rounded-sm bg-[#f3eee3] p-3">
        <div
          className="flex h-full flex-col justify-between border-2 border-[#0078bf] bg-[#faf7f0] p-2.5 text-[#0078bf]"
          style={{ boxShadow: '4px 4px 0 #ff48b0' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-extrabold uppercase tracking-wide" style={{ textShadow: '1.5px 1.5px 0 rgba(255,72,176,0.55)' }}>
              el libro
            </span>
            <span className="text-[10px] font-bold">book · A1</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-1.5 w-24 bg-[#d9dcec]">
              <div className="h-full w-3/5" style={{ backgroundColor: accentColor }} />
            </div>
            <span
              className="border-2 border-[#0078bf] px-2 py-0.5 text-[10px] font-extrabold uppercase text-white"
              style={{ backgroundColor: accentColor, boxShadow: '2px 2px 0 #0078bf' }}
            >
              Check
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'retro') {
    return (
      <div
        className="relative h-32 w-full overflow-hidden p-3"
        style={{
          backgroundColor: '#d7d1c3',
          backgroundImage: 'radial-gradient(rgba(41,37,36,0.16) 1px, transparent 0)',
          backgroundSize: '5px 5px',
          borderTop: '2px solid #ffffff',
          borderLeft: '2px solid #ffffff',
          borderRight: '2px solid #78716c',
          borderBottom: '2px solid #78716c',
        }}
      >
        <div
          className="flex h-full flex-col justify-between bg-[#f3efe4] p-2.5 font-mono"
          style={{
            borderTop: '2px solid #ffffff',
            borderLeft: '2px solid #ffffff',
            borderRight: '2px solid #78716c',
            borderBottom: '2px solid #78716c',
            boxShadow: '2px 2px 0 rgba(28, 25, 23, 0.25)',
          }}
        >
          <div className="flex items-center justify-between bg-[#1e3a8a] px-2 py-0.5 text-white">
            <span className="text-[10px] font-bold">VOCAB.EXE</span>
            <span className="text-[10px] font-bold">[X]</span>
          </div>
          <div className="text-[11px] font-bold text-stone-900">el reloj · clock</div>
          <div className="flex items-center justify-between gap-2">
            <div className="h-2.5 w-20 bg-[#dcd6c8] p-0.5 border border-stone-500">
              <div className="h-full w-3/4 bg-[#b45309]" />
            </div>
            <span
              className="bg-[#b45309] px-2 py-0.5 text-[10px] font-bold text-white"
              style={{
                borderTop: '1px solid rgba(255,255,255,0.65)',
                borderLeft: '1px solid rgba(255,255,255,0.65)',
                borderRight: '1px solid rgba(0,0,0,0.45)',
                borderBottom: '1px solid rgba(0,0,0,0.45)',
              }}
            >
              OK
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Liquid Glass
  return (
    <div
      className="relative h-32 w-full overflow-hidden rounded-xl border border-white/60 p-3 dark:border-slate-700"
      style={{
        background:
          'radial-gradient(circle at 18% 20%, rgba(52,211,153,0.55) 0%, transparent 52%), radial-gradient(circle at 82% 80%, rgba(56,189,248,0.55) 0%, transparent 52%), linear-gradient(135deg, #ecfeff 0%, #f0fdf4 50%, #e0f2fe 100%)',
      }}
    >
      <div
        className="relative flex h-full flex-col justify-between rounded-xl border border-white/80 bg-white/55 p-2.5 backdrop-blur-lg"
        style={{
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.9), 0 8px 20px -6px rgba(15,23,42,0.16)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-900">el cristal · crystal</span>
          <span
            className="rounded-md px-2 py-0.5 text-[10px] font-semibold text-white"
            style={{ backgroundColor: accentColor }}
          >
            A2
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="h-2 w-24 rounded-full bg-white/70 overflow-hidden">
            <div className="h-full w-4/5 rounded-full" style={{ backgroundColor: accentColor }} />
          </div>
          <span
            className="rounded-md px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm"
            style={{ backgroundColor: accentColor }}
          >
            Prism
          </span>
        </div>
      </div>
    </div>
  );
}

export function SettingsView({
  uiLang,
  darkMode,
  onChangeDarkMode,
  onBackToApp,
}: SettingsViewProps) {
  const prefs = usePrefs();
  const {
    settings,
    colorMode,
    themeDefaultFont,
    isFontOverridden,
    customBackgroundUrl,
    customBackgroundMeta,
    systemReducedMotion,
    setColorMode,
    setVisualTheme,
    setFontFamily,
    restoreThemeDefaultFont,
    setAccentColor,
    setGlassOpacity,
    setBlurIntensity,
    setGlowIntensity,
    setBorderRadius,
    setAnimationsEnabled,
    setBackgroundPreset,
    uploadCustomBackground,
    removeCustomBackground,
    resetToDefaults,
  } = useThemeCustomization();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadStatus, setUploadStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [previewInputValue, setPreviewInputValue] = useState('el corazón');
  const [resetFeedback, setResetFeedback] = useState(false);

  const activeMode = colorMode ?? darkMode;
  const activeThemeMeta = getThemeMeta(settings.visualTheme);
  const selectedFontMeta =
    FONT_OPTIONS.find((f) => f.id === settings.fontFamily) ?? FONT_OPTIONS[0];
  const themeDefaultFontMeta =
    FONT_OPTIONS.find((f) => f.id === themeDefaultFont) ?? FONT_OPTIONS[0];

  const handleSetMode = (mode: ThemeMode) => {
    setColorMode(mode);
    onChangeDarkMode(mode);
  };

  const handleBackgroundFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadStatus(null);
    const res = await uploadCustomBackground(file);
    if (res.ok) {
      setUploadStatus({
        type: 'ok',
        msg: t(
          uiLang,
          `"${file.name}" is now your wallpaper.`,
          `"${file.name}" artık duvar kağıdın.`,
        ),
      });
    } else if ('error' in res && res.error === 'type') {
      setUploadStatus({
        type: 'err',
        msg: t(
          uiLang,
          'Unsupported image format. Please choose JPG, PNG, WebP, GIF, or AVIF.',
          'Desteklenmeyen resim biçimi. Lütfen JPG, PNG, WebP, GIF veya AVIF seçin.',
        ),
      });
    } else if ('error' in res && res.error === 'size') {
      setUploadStatus({
        type: 'err',
        msg: t(
          uiLang,
          'Image is too large. Maximum supported file size is 8 MB.',
          'Resim dosyası çok büyük. En fazla 8 MB yüklenebilir.',
        ),
      });
    } else {
      setUploadStatus({
        type: 'err',
        msg: t(
          uiLang,
          'Could not save the background image in browser storage.',
          'Arka plan resmi tarayıcı deposuna kaydedilemedi.',
        ),
      });
    }
  };

  const handleRemoveBackground = async () => {
    await removeCustomBackground();
    setUploadStatus({
      type: 'ok',
      msg: t(
        uiLang,
        'Wallpaper removed.',
        'Duvar kağıdı kaldırıldı.',
      ),
    });
  };

  const handleResetAll = async () => {
    await resetToDefaults();
    setUploadStatus(null);
    setResetFeedback(true);
    setTimeout(() => setResetFeedback(false), 2400);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Page Header & Quick Actions */}
      <section className="va-card p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={onBackToApp}
              className="va-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {t(uiLang, 'Back to Study', 'Çalışmaya Dön')}
            </button>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl text-balance">
              {t(uiLang, 'Settings & Appearance', 'Ayarlar ve Görünüm')}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t(
                uiLang,
                'Choose among six distinct themes with curated default fonts, or override typography, colors, surfaces, backgrounds, and motion locally.',
                'Özel varsayılan yazı tiplerine sahip altı farklı temadan birini seçin veya yazı tipini, renkleri, yüzeyleri ve arka planları özelleştirin.',
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Surface Polarity (Light / Dark) */}
            <div
              role="group"
              aria-label={t(uiLang, 'Color Mode', 'Renk Modu')}
              className="va-inset flex items-center gap-1 p-1"
            >
              <button
                type="button"
                onClick={() => handleSetMode('light')}
                aria-pressed={activeMode === 'light'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer va-radius-sm ${
                  activeMode === 'light'
                    ? 'va-btn-primary shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                {t(uiLang, 'Light', 'Açık')}
              </button>
              <button
                type="button"
                onClick={() => handleSetMode('dark')}
                aria-pressed={activeMode === 'dark'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer va-radius-sm ${
                  activeMode === 'dark'
                    ? 'va-btn-primary shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                {t(uiLang, 'Dark', 'Koyu')}
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleResetAll()}
              className="va-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {t(uiLang, 'Reset to Defaults', 'Varsayılanlara Sıfırla')}
            </button>
          </div>
        </div>

        {resetFeedback && (
          <p
            role="status"
            className="mt-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
          >
            {t(
              uiLang,
              'All themes, fonts, and visual settings were restored to defaults.',
              'Tüm tema, yazı tipi ve görsel ayarlar varsayılan değerlere döndürüldü.',
            )}
          </p>
        )}
      </section>

      {/* SECTION 1: THEMES */}
      <section aria-labelledby="settings-themes-heading" className="va-card p-6 space-y-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="settings-themes-heading"
              className="flex items-center gap-2 font-display text-xl font-bold"
            >
              <Sparkles className="h-5 w-5 va-accent-text" aria-hidden="true" />
              {t(uiLang, 'Themes', 'Temalar')}
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {t(
                uiLang,
                'Pick a look. Each one works in light and dark mode.',
                'Bir görünüm seç. Hepsi açık ve koyu modda çalışır.',
              )}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {VISUAL_THEMES.map((themeItem) => {
            const isSelected = settings.visualTheme === themeItem.id;
            const themeFontName =
              FONT_OPTIONS.find((f) => f.id === themeItem.defaultFont)?.name ?? themeItem.defaultFont;
            return (
              <button
                key={themeItem.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setVisualTheme(themeItem.id)}
                className={`group flex flex-col justify-between p-4 text-left transition-all cursor-pointer va-subcard ${
                  isSelected ? 'va-selected-ring' : ''
                }`}
              >
                <div className="space-y-3">
                  <ThemeMiniPreview themeId={themeItem.id} accentColor={settings.accentColor} />

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold">
                        {uiLang === 'tr' ? themeItem.nameTr : themeItem.nameEn}
                      </h3>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {uiLang === 'tr' ? themeItem.taglineTr : themeItem.taglineEn}
                      </div>
                    </div>

                    {isSelected && (
                      <span className="va-btn-primary inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold shrink-0">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        {t(uiLang, 'Selected', 'Seçili')}
                      </span>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {uiLang === 'tr' ? themeItem.descriptionTr : themeItem.descriptionEn}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-200/50 pt-2.5 text-[11px] dark:border-slate-700/50">
                  <span className="text-slate-500 dark:text-slate-400">
                    {t(uiLang, 'Default Font', 'Varsayılan Yazı Tipi')}
                  </span>
                  <span className="font-semibold va-accent-text">{themeFontName}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Course pictures + menu icons */}
      <section aria-labelledby="settings-extras-heading" className="va-card p-6 space-y-5">
        <h2 id="settings-extras-heading" className="font-display text-xl font-bold">
          {t(uiLang, 'Extras', 'Ekstralar')}
        </h2>
        {(
          [
            {
              key: 'courseArt' as const,
              label: t(uiLang, 'Course pictures', 'Kurs resimleri'),
              hint: t(uiLang, 'What the course cards on Learn show.', 'Öğren sayfasındaki kurs kartlarında ne görünsün.'),
              options: [
                { value: 'posters', label: t(uiLang, 'Posters', 'Posterler') },
                { value: 'letters', label: t(uiLang, 'Letters', 'Harfler') },
                { value: 'plain', label: t(uiLang, 'Plain', 'Sade') },
              ],
            },
            {
              key: 'navIcons' as const,
              label: t(uiLang, 'Menu icons', 'Menü simgeleri'),
              hint: t(uiLang, 'Match the theme, or one colour each.', 'Temaya uysun ya da her biri ayrı renk olsun.'),
              options: [
                { value: 'theme', label: t(uiLang, 'Match theme', 'Temaya uy') },
                { value: 'colour', label: t(uiLang, 'Colourful', 'Renkli') },
              ],
            },
          ]
        ).map((row) => (
          <div key={row.key} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-bold">{row.label}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{row.hint}</div>
            </div>
            <div className="va-inset inline-flex w-fit p-1" role="radiogroup" aria-label={row.label}>
              {row.options.map((opt) => {
                const active = prefs[row.key] === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setPref(row.key, opt.value as never)}
                    className={`px-3 py-1.5 text-xs font-bold va-radius-xs cursor-pointer ${
                      active ? 'va-accent-bg' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      {/* SECTION 2: TYPOGRAPHY & THEME PAIRING / MANUAL OVERRIDE */}
      <section aria-labelledby="settings-fonts-heading" className="va-card p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2
              id="settings-fonts-heading"
              className="flex items-center gap-2 font-display text-xl font-bold"
            >
              <Type className="h-5 w-5 va-accent-text" aria-hidden="true" />
              {t(uiLang, 'Font', 'Yazı tipi')}
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {t(
                uiLang,
                'Themes automatically apply their signature font unless you manually select another font below. All six fonts are bundled locally under SIL OFL 1.1.',
                'Siz aşağıdan farklı bir yazı tipi seçmedikçe her tema kendi özgün yazı tipini otomatik uygular. Altı yazı tipinin tümü SIL OFL 1.1 kapsamında yerel olarak paketlenmiştir.',
              )}
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
            SIL OFL 1.1 · Local WOFF2
          </span>
        </div>

        {/* Automatic vs Manual Font Override Status Bar */}
        <div className="va-inset flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold va-radius-xs ${
                  isFontOverridden
                    ? 'border border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    : 'va-accent-bg'
                }`}
              >
                <Wand2 className="h-3 w-3" aria-hidden="true" />
                {isFontOverridden
                  ? t(uiLang, 'Custom font', 'Özel yazı tipi')
                  : t(uiLang, 'Automatic Theme Default', 'Otomatik Tema Varsayılanı')}
              </span>
              <span className="text-xs font-semibold">
                {selectedFontMeta.name}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isFontOverridden
                ? t(
                    uiLang,
                    `Manual override active. Switching themes keeps ${selectedFontMeta.name} until you restore the theme default (${themeDefaultFontMeta.name}).`,
                    `Manuel seçim etkin. Tema değiştirseniz bile varsayılan (${themeDefaultFontMeta.name}) geri yüklenene kadar ${selectedFontMeta.name} korunur.`,
                  )
                : t(
                    uiLang,
                    `Automatically paired with ${uiLang === 'tr' ? activeThemeMeta.nameTr : activeThemeMeta.nameEn} (${themeDefaultFontMeta.name}).`,
                    `${uiLang === 'tr' ? activeThemeMeta.nameTr : activeThemeMeta.nameEn} teması ile otomatik eşleştirildi (${themeDefaultFontMeta.name}).`,
                  )}
            </p>
          </div>

          <button
            type="button"
            disabled={!isFontOverridden}
            onClick={restoreThemeDefaultFont}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold shrink-0 transition-all va-radius-sm ${
              isFontOverridden
                ? 'va-btn-primary cursor-pointer'
                : 'va-btn-secondary opacity-50 cursor-not-allowed'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {t(uiLang, 'Reset font', 'Yazı tipini sıfırla')}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FONT_OPTIONS.map((font) => {
            const isSelected = settings.fontFamily === font.id;
            const isThemeDefault = themeDefaultFont === font.id;
            const isManualChoice = isSelected && isFontOverridden;
            return (
              <button
                key={font.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setFontFamily(font.id)}
                className={`flex flex-col justify-between p-4 text-left transition-all cursor-pointer va-subcard ${
                  isSelected ? 'va-selected-ring' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="truncate text-base font-bold"
                        style={{ fontFamily: font.cssFamily }}
                      >
                        {font.name}
                      </span>
                      {font.isRetro && (
                        <span className="border border-amber-500/60 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-amber-800 dark:text-amber-300 va-radius-xs">
                          RETRO
                        </span>
                      )}
                    </div>

                    {isSelected && (
                      <span className="va-btn-primary inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold shrink-0">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        {t(uiLang, 'Selected', 'Seçili')}
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {uiLang === 'tr' ? font.descriptionTr : font.descriptionEn}
                  </p>

                  <div
                    className="va-inset mt-3 p-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100"
                    style={{ fontFamily: font.cssFamily }}
                  >
                    {FONT_SAMPLE_SENTENCE}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-1.5">
                    {isThemeDefault && (
                      <span className="font-semibold va-accent-text">
                        {t(uiLang, 'Theme Default', 'Tema Varsayılanı')}
                      </span>
                    )}
                    {isManualChoice && !isThemeDefault && (
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        {t(uiLang, 'Manual Override', 'Manuel Seçim')}
                      </span>
                    )}
                    {!isThemeDefault && !isManualChoice && <span>{font.license}</span>}
                  </div>
                  <span className="tabular-nums">{font.weightsLabel}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 3 & 4: THEME-ADAPTIVE APPEARANCE CONTROLS + STICKY LIVE PREVIEW */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Controls Column (7 cols) */}
        <section
          aria-labelledby="settings-appearance-heading"
          className="va-card p-6 space-y-6 lg:col-span-7"
        >
          <div>
            <h2
              id="settings-appearance-heading"
              className="flex items-center gap-2 font-display text-xl font-bold"
            >
              <Palette className="h-5 w-5 va-accent-text" aria-hidden="true" />
              {t(uiLang, 'Appearance & Customization', 'Görünüm ve Özelleştirme')}
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {t(
                uiLang,
                'Controls adapt to the active theme so translucent themes offer blur & glass sliders while Neon adjusts glow intensity and Minimal/Classic/Retro preserve clean native styling.',
                'Kontroller aktif temaya uyum sağlar: saydam temalar bulanıklık ve opaklık sunarken Neon parlaklık ayarı sağlar; Minimal, Klasik ve Retro özgün dokularını korur.',
              )}
            </p>
          </div>

          {/* A. Theme Colors */}
          <div className="space-y-3 border-t border-slate-200/60 pt-5 dark:border-slate-700/60">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="va-accent-picker" className="text-sm font-bold">
                {t(uiLang, 'Accent colour', 'Vurgu rengi')}
              </label>
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums uppercase">
                {settings.accentColor}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_SWATCHES.map((swatch) => {
                const active = settings.accentColor.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => setAccentColor(swatch.hex)}
                    title={uiLang === 'tr' ? swatch.nameTr : swatch.nameEn}
                    aria-label={`${t(uiLang, 'Select accent color', 'Vurgu rengi seç')}: ${uiLang === 'tr' ? swatch.nameTr : swatch.nameEn} (${swatch.hex})`}
                    aria-pressed={active}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
                      active
                        ? 'scale-110 border-slate-900 dark:border-white shadow-md'
                        : 'border-white/80 dark:border-slate-800 hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {active && <Check className="h-4 w-4 text-white drop-shadow" aria-hidden="true" />}
                  </button>
                );
              })}

              <label
                htmlFor="va-accent-picker"
                className="va-inset inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <input
                  id="va-accent-picker"
                  type="color"
                  value={settings.accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span>{t(uiLang, 'Custom Color', 'Özel Renk')}</span>
              </label>
            </div>
          </div>

          {/* B. Theme-Specific Surface Controls */}
          <div className="space-y-5 border-t border-slate-200/60 pt-5 dark:border-slate-700/60">
            {activeThemeMeta.supportsGlass && (
              <>
                <div>
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="va-opacity-slider" className="font-bold">
                      {t(uiLang, 'Transparency', 'Saydamlık')}
                    </label>
                    <span className="font-mono text-xs font-bold tabular-nums va-accent-text">
                      {settings.glassOpacity}%
                    </span>
                  </div>
                  <input
                    id="va-opacity-slider"
                    type="range"
                    min={25}
                    max={95}
                    step={1}
                    value={settings.glassOpacity}
                    onChange={(e) => setGlassOpacity(Number(e.target.value))}
                    className="va-range mt-2 w-full cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>25% ({t(uiLang, 'More translucent', 'Daha saydam')})</span>
                    <span>95% ({t(uiLang, 'More solid', 'Daha opak')})</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="va-blur-slider" className="font-bold">
                      {t(uiLang, 'Background blur', 'Arka plan bulanıklığı')}
                    </label>
                    <span className="font-mono text-xs font-bold tabular-nums va-accent-text">
                      {settings.blurIntensity} px
                    </span>
                  </div>
                  <input
                    id="va-blur-slider"
                    type="range"
                    min={0}
                    max={30}
                    step={1}
                    value={settings.blurIntensity}
                    onChange={(e) => setBlurIntensity(Number(e.target.value))}
                    className="va-range mt-2 w-full cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>0 px ({t(uiLang, 'Crisp', 'Net')})</span>
                    <span>30 px ({t(uiLang, 'Deep blur', 'Yoğun bulanıklık')})</span>
                  </div>
                </div>
              </>
            )}

            {activeThemeMeta.supportsGlow && (
              <div>
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="va-glow-slider" className="font-bold">
                    {t(uiLang, 'Glow', 'Parlaklık')}
                  </label>
                  <span className="font-mono text-xs font-bold tabular-nums va-accent-text">
                    {settings.glowIntensity}%
                  </span>
                </div>
                <input
                  id="va-glow-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={settings.glowIntensity}
                  onChange={(e) => setGlowIntensity(Number(e.target.value))}
                  className="va-range mt-2 w-full cursor-pointer"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>0% ({t(uiLang, 'Crisp wireframe', 'Net çizgisel')})</span>
                  <span>100% ({t(uiLang, 'Balanced cyber glow', 'Dengeli siber parlaklık')})</span>
                </div>
              </div>
            )}

            {activeThemeMeta.supportsRadiusControl && (
              <div>
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="va-radius-slider" className="font-bold">
                    {t(uiLang, 'Roundness', 'Yuvarlaklık')}
                  </label>
                  <span className="font-mono text-xs font-bold tabular-nums va-accent-text">
                    {settings.borderRadius} px
                  </span>
                </div>
                <input
                  id="va-radius-slider"
                  type="range"
                  min={0}
                  max={28}
                  step={1}
                  value={settings.borderRadius}
                  onChange={(e) => setBorderRadius(Number(e.target.value))}
                  className="va-range mt-2 w-full cursor-pointer"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>0 px ({t(uiLang, 'Sharp', 'Keskin')})</span>
                  <span>28 px ({t(uiLang, 'Rounded', 'Yuvarlak')})</span>
                </div>
              </div>
            )}

            {(!activeThemeMeta.supportsGlass || !activeThemeMeta.supportsRadiusControl) && (
              <div className="va-inset p-3.5 text-xs text-slate-600 dark:text-slate-300">
                {settings.visualTheme === 'retro'
                  ? t(
                      uiLang,
                      'Retro Workstation uses fixed 2px pixel corners and 3D beveled borders instead of glass blur or soft glow.',
                      'Retro teması, cam bulanıklığı veya yumuşak parıltı yerine sabit 2px piksel köşeler ve 3B kabartmalı kenarlıklar kullanır.',
                    )
                  : settings.visualTheme === 'minimal'
                    ? t(
                        uiLang,
                        'Minimal omits glass blur, drop shadows, and neon glow to preserve pure uncluttered geometry.',
                        'Minimal teması, sade ve dikkat dağıtmayan geometri için cam bulanıklığını, gölgeleri ve neon parlaklığını devre dışı bırakır.',
                      )
                    : settings.visualTheme === 'osmo'
                      ? t(
                          uiLang,
                          'Osmo uses solid chunky surfaces with thick outlines — no glass blur or glow.',
                          'Osmo teması kalın çizgili, düz ve tombul yüzeyler kullanır — cam bulanıklığı veya parıltı yok.',
                        )
                    : settings.visualTheme === 'classic'
                      ? t(
                          uiLang,
                          'Classic focuses on warm solid stationery surfaces with restrained borders rather than translucent glass blur.',
                          'Klasik tema, yarı saydam cam bulanıklığı yerine ölçülü kenarlıklara sahip sıcak kağıt yüzeylere odaklanır.',
                        )
                      : t(
                          uiLang,
                          'Neon renders crisp high-contrast panels tuned with controlled luminous borders.',
                          'Neon teması, kontrollü ışıklı kenarlıklarla yüksek kontrastlı net paneller sunar.',
                        )}
              </div>
            )}
          </div>

          {/* F. Animations */}
          <div className="border-t border-slate-200/60 pt-5 dark:border-slate-700/60">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold">
                  {t(uiLang, 'Animations', 'Animasyonlar')}
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {systemReducedMotion
                    ? t(
                        uiLang,
                        'Your browser or OS prefers reduced motion; transitions remain minimized automatically.',
                        'Tarayıcı veya işletim sisteminiz azaltılmış hareket tercih ediyor; geçişler otomatik en aza indirilir.',
                      )
                    : t(
                        uiLang,
                        'Smooth subtle transitions across cards, controls, and backdrop layers.',
                        'Kartlar, kontroller ve arka plan katmanları için akıcı ve ölçülü geçişler.',
                      )}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.animationsEnabled}
                aria-label={t(uiLang, 'Toggle interface animations', 'Arayüz animasyonlarını aç/kapat')}
                onClick={() => setAnimationsEnabled(!settings.animationsEnabled)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  settings.animationsEnabled
                    ? 'va-btn-primary border-transparent'
                    : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    settings.animationsEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* D. Background Customization */}
          <div className="space-y-4 border-t border-slate-200/60 pt-5 dark:border-slate-700/60">
            <div>
              <h3 className="text-sm font-bold">
                {t(uiLang, 'Background Customization', 'Arka Plan Özelleştirme')}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                {t(
                  uiLang,
                  'Pick a background, or upload your own picture.',
                  'Bir arka plan seç ya da kendi resmini yükle.',
                )}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {BACKGROUND_PRESETS.map((preset) => {
                const active = settings.backgroundPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBackgroundPreset(preset.id)}
                    className={`flex flex-col overflow-hidden p-2.5 text-left transition-all cursor-pointer va-subcard ${
                      active ? 'va-selected-ring' : ''
                    }`}
                  >
                    <div
                      className="h-14 w-full border border-white/50 va-radius-sm"
                      style={{ background: preset.previewCss }}
                    />
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-bold">
                        {uiLang === 'tr' ? preset.nameTr : preset.nameEn}
                      </span>
                      {active && (
                        <Check className="h-3.5 w-3.5 shrink-0 va-accent-text" aria-hidden="true" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Local Image Upload (IndexedDB) */}
            <div className="va-inset p-4 space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="text-xs font-bold">
                    {t(uiLang, 'Upload wallpaper', 'Duvar kağıdı yükle')}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {customBackgroundMeta
                      ? `${customBackgroundMeta.fileName} · ${(customBackgroundMeta.size / (1024 * 1024)).toFixed(2)} MB`
                      : t(
                          uiLang,
                          'Supports JPG, PNG, WebP, GIF, AVIF up to 8 MB.',
                          'En fazla 8 MB boyutunda JPG, PNG, WebP, GIF veya AVIF desteklenir.',
                        )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    id="va-bg-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/avif,.jpg,.jpeg,.png,.webp,.gif,.avif"
                    onChange={(e) => void handleBackgroundFileChange(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="va-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(uiLang, 'Upload Image', 'Resim Yükle')}
                  </button>

                  {customBackgroundUrl && (
                    <>
                      {settings.backgroundPreset !== 'custom-upload' && (
                        <button
                          type="button"
                          onClick={() => setBackgroundPreset('custom-upload')}
                          className="va-btn-secondary px-3 py-2 text-xs font-semibold cursor-pointer"
                        >
                          {t(uiLang, 'Use Uploaded', 'Yükleneni Kullan')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleRemoveBackground()}
                        className="inline-flex items-center gap-1.5 border border-rose-300 bg-rose-50/80 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300 va-radius-sm cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {t(uiLang, 'Remove Background', 'Arka Planı Kaldır')}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {uploadStatus && (
                <p
                  role={uploadStatus.type === 'err' ? 'alert' : 'status'}
                  className={`text-xs font-semibold ${
                    uploadStatus.type === 'ok'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {uploadStatus.msg}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* SECTION 5: LIVE PREVIEW (Sticky 5 cols) */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <div className="va-card p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold">
                  {t(uiLang, 'Live Preview', 'Canlı Önizleme')}
                </h2>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {uiLang === 'tr' ? activeThemeMeta.nameTr : activeThemeMeta.nameEn} ·{' '}
                  {activeMode === 'dark' ? t(uiLang, 'Dark', 'Koyu') : t(uiLang, 'Light', 'Açık')} ·{' '}
                  {selectedFontMeta.name}
                  {isFontOverridden ? ' (Override)' : ''}
                </p>
              </div>
              <span className="va-btn-primary px-2.5 py-1 text-[11px] font-semibold shrink-0">
                {t(uiLang, 'Live', 'Canlı')}
              </span>
            </div>

            {/* Sample Surface Panel */}
            <div className="va-inset p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                <span className="font-semibold">
                  {t(uiLang, 'Sample Surface Panel', 'Örnek Yüzey Paneli')}
                </span>
                <span className="font-mono tabular-nums">ES → EN · A1</span>
              </div>

              {/* Sample Vocabulary Card */}
              <div className="va-subcard p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {t(uiLang, 'Sample Vocabulary Card', 'Örnek Kelime Kartı')}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold va-accent-text">
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    noun · f
                  </span>
                </div>

                <div className="font-display text-2xl font-bold tracking-tight">
                  la estrella
                </div>
                <div className="text-sm text-slate-700 dark:text-slate-200">
                  {t(uiLang, 'Meaning:', 'Anlam:')} <strong>the star</strong>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {FONT_SAMPLE_SENTENCE}
                </div>
              </div>

              {/* Sample Input Field */}
              <div className="space-y-1.5">
                <label
                  htmlFor="va-preview-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {t(uiLang, 'Sample Input Field', 'Örnek Giriş Alanı')}
                </label>
                <input
                  id="va-preview-input"
                  type="text"
                  value={previewInputValue}
                  onChange={(e) => setPreviewInputValue(e.target.value)}
                  placeholder={t(uiLang, 'Type a Spanish word...', 'Bir İspanyolca kelime yazın...')}
                  className="va-input w-full px-3 py-2 text-sm"
                />
              </div>

              {/* Sample Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewInputValue((v) => (v === 'el corazón' ? 'la estrella' : 'el corazón'))
                  }
                  className="va-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  {t(uiLang, 'Sample Primary Button', 'Örnek Ana Düğme')}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewInputValue('¡Hola!')}
                  className="va-btn-secondary px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  {t(uiLang, 'Secondary Action', 'İkincil Eylem')}
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
