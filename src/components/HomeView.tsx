import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bone,
  Check,
  Eye,
  EyeOff,
  Flame,
  Layers,
  Pencil,
  Play,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  DailyStat,
  RawVocabEntry,
  SrsStateRecord,
  StudyDirection,
  UiLanguage,
  UserProfile,
} from '../types/vocab';
import { t } from '../lib/i18n';
import { getStreakRequirement } from '../lib/xp';
import { dateKey } from '../services/vocabStore';

export type CourseId = 'es' | 'ja' | 'fr' | 'en';

interface CourseDef {
  id: CourseId;
  title: { en: string; tr: string };
  tagline: { en: string; tr: string };
  glyph: string;
  bg: string;
  ink: string;
  shape: string;
  direction: StudyDirection;
  art: (ink: string, shape: string) => ReactNode;
}

const SERIF = "'Georgia', 'Times New Roman', 'Noto Serif JP', 'Hiragino Mincho ProN', serif";

// Decorative backgrounds, one per course, matching the reference course-card visuals.
const COURSES: CourseDef[] = [
  {
    id: 'es',
    title: { en: 'Spanish', tr: 'İspanyolca' },
    tagline: { en: 'Vocabulary', tr: 'Kelime' },
    glyph: 'ñ',
    bg: '#E8C07E',
    ink: '#6E3622',
    shape: '#C9955A',
    direction: 'es-en',
    art: (_ink, shape) => (
      <svg viewBox="0 0 400 260" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <circle key={i} cx={120 + i * 42} cy={118} r={84} fill="none" stroke={shape} strokeWidth={2} opacity={0.7} />
        ))}
      </svg>
    ),
  },
  {
    id: 'ja',
    title: { en: 'Japanese', tr: 'Japonca' },
    tagline: { en: 'Vocabulary & kanji', tr: 'Kelime ve kanji' },
    glyph: '日',
    bg: '#E6B2AF',
    ink: '#7C2836',
    shape: '#D49893',
    direction: 'ja-en',
    art: (_ink, shape) => (
      <svg viewBox="0 0 400 260" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <circle cx={268} cy={92} r={86} fill={shape} opacity={0.75} />
        <polygon points="40,205 165,70 300,205" fill={shape} opacity={0.6} />
      </svg>
    ),
  },
  {
    id: 'fr',
    title: { en: 'French', tr: 'Fransızca' },
    tagline: { en: 'Beginner to advanced', tr: 'Başlangıçtan ileriye' },
    glyph: 'é',
    bg: '#C3D4E9',
    ink: '#23467C',
    shape: '#A5BAD7',
    direction: 'fr-en',
    art: (_ink, shape) => (
      <svg viewBox="0 0 400 260" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <polygon
            key={i}
            points={`${190 + i * 36},215 ${206 + i * 36},215 ${290 + i * 36},20 ${274 + i * 36},20`}
            fill={shape}
            opacity={0.85}
          />
        ))}
      </svg>
    ),
  },
  {
    id: 'en',
    title: { en: 'English', tr: 'İngilizce' },
    tagline: { en: 'Vocabulary', tr: 'Kelime' },
    glyph: 'Aa',
    bg: '#D3DFB2',
    ink: '#3D5A2E',
    shape: '#B7C796',
    direction: 'en-tr',
    art: (_ink, shape) => (
      <svg viewBox="0 0 400 260" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <circle cx={268} cy={110} r={86} fill={shape} opacity={0.7} />
        <rect x={232} y={48} width={84} height={136} fill={shape} opacity={0.75} />
      </svg>
    ),
  },
];

const HOME_LAYOUT_KEY = 'vocabarena_home_layout_v1';

interface HomeLayout {
  order: CourseId[];
  hidden: CourseId[];
}

function loadLayout(): HomeLayout {
  const fallback: HomeLayout = { order: COURSES.map((c) => c.id), hidden: [] };
  try {
    const raw = localStorage.getItem(HOME_LAYOUT_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<HomeLayout>;
    const known = new Set<CourseId>(fallback.order);
    const order = (parsed.order ?? []).filter((id): id is CourseId => known.has(id as CourseId));
    for (const id of fallback.order) if (!order.includes(id)) order.push(id);
    const hidden = (parsed.hidden ?? []).filter((id): id is CourseId => known.has(id as CourseId));
    return { order, hidden };
  } catch {
    return fallback;
  }
}

function saveLayout(layout: HomeLayout) {
  try {
    localStorage.setItem(HOME_LAYOUT_KEY, JSON.stringify(layout));
  } catch {
    // storage unavailable — layout stays for this session only
  }
}

function courseMatchesEntry(id: CourseId, e: RawVocabEntry): boolean {
  if (id === 'en') {
    return (e.language === 'en' && e.target_language === 'tr') || (e.language === 'tr' && e.target_language === 'en');
  }
  return e.language === id;
}

interface HomeViewProps {
  profile: UserProfile;
  uiLang: UiLanguage;
  entries: RawVocabEntry[];
  srsMap: Record<string, SrsStateRecord>;
  todayStat?: DailyStat;
  dailyStats: Record<string, DailyStat>;
  streak: number;
  loadingCourses: CourseId[];
  onStartCourse: (direction: StudyDirection) => void;
  onBrowseCourse: (id: CourseId) => void;
  onContinue: () => void;
  onOpenDecks: () => void;
  onOpenSocial: () => void;
  onOpenProgress: () => void;
}

export function HomeView({
  profile,
  uiLang,
  entries,
  srsMap,
  todayStat,
  dailyStats,
  streak,
  loadingCourses,
  onStartCourse,
  onBrowseCourse,
  onContinue,
  onOpenDecks,
  onOpenSocial,
  onOpenProgress,
}: HomeViewProps) {
  const [layout, setLayout] = useState<HomeLayout>(() => loadLayout());
  const [editing, setEditing] = useState(false);

  const updateLayout = (next: HomeLayout) => {
    setLayout(next);
    saveLayout(next);
  };

  const wordCounts = useMemo(() => {
    const counts: Record<CourseId, Set<string>> = { es: new Set(), ja: new Set(), fr: new Set(), en: new Set() };
    for (const e of entries) {
      for (const c of COURSES) {
        if (courseMatchesEntry(c.id, e)) counts[c.id].add(e.canonical_word.trim().toLowerCase());
      }
    }
    return {
      es: counts.es.size,
      ja: counts.ja.size,
      fr: counts.fr.size,
      en: counts.en.size,
    } as Record<CourseId, number>;
  }, [entries]);

  const learnedCounts = useMemo(() => {
    const result: Record<CourseId, number> = { es: 0, ja: 0, fr: 0, en: 0 };
    for (const key of Object.keys(srsMap)) {
      const dir = key.split(':')[0] ?? '';
      const [a, b] = dir.split('-');
      if (a === 'es' || b === 'es') result.es++;
      else if (a === 'ja' || b === 'ja') result.ja++;
      else if (a === 'fr' || b === 'fr') result.fr++;
      else if ((a === 'en' && b === 'tr') || (a === 'tr' && b === 'en')) result.en++;
    }
    return result;
  }, [srsMap]);

  const orderedCourses = layout.order
    .map((id) => COURSES.find((c) => c.id === id)!)
    .filter(Boolean)
    .filter((c) => editing || !layout.hidden.includes(c.id));

  const moveCourse = (id: CourseId, delta: -1 | 1) => {
    const order = [...layout.order];
    const idx = order.indexOf(id);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= order.length) return;
    [order[idx], order[target]] = [order[target], order[idx]];
    updateLayout({ ...layout, order });
  };

  const toggleHidden = (id: CourseId) => {
    const hidden = layout.hidden.includes(id)
      ? layout.hidden.filter((h) => h !== id)
      : [...layout.hidden, id];
    updateLayout({ ...layout, hidden });
  };

  const dailyThreshold = getStreakRequirement(profile.daily_goal);
  const uniqueToday = todayStat?.unique_words_studied ?? 0;
  const goalDoneToday = Boolean(todayStat?.goal_completed);

  const week = useMemo(() => {
    const locale = uiLang === 'tr' ? 'tr-TR' : 'en-US';
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const key = dateKey(d);
      const stat = dailyStats[key];
      return {
        key,
        label: d.toLocaleDateString(locale, { weekday: 'narrow' }),
        done: Boolean(stat?.goal_completed),
        studied: (stat?.unique_words_studied ?? 0) > 0,
        isToday: i === 6,
      };
    });
  }, [dailyStats, uiLang]);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {/* Greeting + daily streak tracker */}
      <section className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">{greeting(uiLang)}</p>
          <h1 className="font-display text-4xl text-slate-900 dark:text-slate-50">
            {profile.display_name}
          </h1>
        </div>
        <button
          type="button"
          onClick={onContinue}
          className="va-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold cursor-pointer md:justify-self-end"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          {uniqueToday > 0 ? t(uiLang, 'Keep going', 'Devam et') : t(uiLang, 'Start today’s words', 'Bugünün kelimelerine başla')}
        </button>

        <div className="va-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between md:col-span-2">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-11 w-11 items-center justify-center rounded-full ${
                goalDoneToday
                  ? 'bg-orange-100 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400'
                  : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
              }`}
            >
              <Flame className="h-5 w-5" aria-hidden="true" fill={goalDoneToday ? 'currentColor' : 'none'} />
            </span>
            <div>
              <p className="font-display text-xl text-slate-900 dark:text-slate-100 tabular-nums">
                {streak} {streak === 1 ? t(uiLang, 'day', 'gün') : t(uiLang, 'days', 'gün')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {goalDoneToday
                  ? t(uiLang, 'Done for today. Nice.', 'Bugünlük tamam. Güzel.')
                  : t(
                      uiLang,
                      `${Math.max(0, dailyThreshold - uniqueToday)} words left today`,
                      `Bugün ${Math.max(0, dailyThreshold - uniqueToday)} kelime kaldı`,
                    )}
              </p>
            </div>
          </div>

          <ol className="flex items-end gap-2 sm:gap-3" aria-label={t(uiLang, 'Last 7 days', 'Son 7 gün')}>
            {week.map((day) => (
              <li key={day.key} className="flex flex-col items-center gap-1">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border text-[11px] font-semibold ${
                    day.done
                      ? 'va-accent-bg border-transparent'
                      : day.studied
                        ? 'border-[var(--va-accent)] va-accent-text'
                        : 'border-slate-200 text-slate-300 dark:border-slate-700 dark:text-slate-600'
                  } ${day.isToday ? 'ring-2 ring-offset-2 ring-[var(--va-accent-soft)] ring-offset-transparent' : ''}`}
                  title={
                    day.done
                      ? t(uiLang, 'Goal reached', 'Hedefe ulaşıldı')
                      : day.studied
                        ? t(uiLang, 'Studied a little', 'Biraz çalışıldı')
                        : t(uiLang, 'No study', 'Çalışılmadı')
                  }
                >
                  {day.done ? <Check className="h-4 w-4" aria-hidden="true" /> : day.studied ? '•' : ''}
                </span>
                <span className={`text-[11px] ${day.isToday ? 'font-semibold text-slate-700 dark:text-slate-200' : 'text-slate-400'}`}>
                  {day.label}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Courses */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            {t(uiLang, 'Your courses', 'Kursların')}
          </h2>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-pressed={editing}
            className={`va-radius-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              editing ? 'va-btn-primary' : 'va-btn-secondary'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            {editing ? t(uiLang, 'Done', 'Bitti') : t(uiLang, 'Customize', 'Düzenle')}
          </button>
        </div>

        {orderedCourses.length === 0 && !editing && (
          <div className="va-card p-6 text-center text-sm text-slate-600 dark:text-slate-300">
            {t(uiLang, 'All courses are hidden. Tap Customize to show some.', 'Tüm kurslar gizli. Göstermek için Düzenle’ye dokun.')}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {orderedCourses.map((course, idx) => {
            const hidden = layout.hidden.includes(course.id);
            const loading = loadingCourses.includes(course.id);
            const count = wordCounts[course.id];
            const learned = learnedCounts[course.id];
            const subtitle =
              course.id === 'es' && count > 0
                ? `${count.toLocaleString(uiLang === 'tr' ? 'tr-TR' : 'en-US')} ${t(uiLang, 'words', 'kelime')}`
                : course.tagline[uiLang];

            return (
              <div
                key={course.id}
                className={`group relative overflow-hidden rounded-2xl transition-all duration-200 ${
                  hidden ? 'opacity-45' : ''
                } ${editing ? '' : 'hover:-translate-y-0.5 hover:shadow-xl'}`}
                style={{ backgroundColor: course.bg }}
              >
                <button
                  type="button"
                  disabled={editing || loading}
                  onClick={() => onStartCourse(course.direction)}
                  className="relative block aspect-[3/2] w-full text-left cursor-pointer disabled:cursor-default"
                  aria-label={t(uiLang, `Study ${course.title.en}`, `${course.title.tr} çalış`)}
                >
                  {course.art(course.ink, course.shape)}
                  <span
                    className="absolute left-[9%] top-[6%] select-none leading-none"
                    style={{
                      color: course.ink,
                      fontFamily: SERIF,
                      fontWeight: 700,
                      fontSize: course.glyph.length > 1 ? 'clamp(4rem, 13vw, 9rem)' : 'clamp(5rem, 16vw, 11rem)',
                      left: course.id === 'en' ? '12%' : undefined,
                      top: course.id === 'en' ? '14%' : undefined,
                    }}
                    aria-hidden="true"
                  >
                    {course.glyph}
                  </span>
                  <span className="absolute bottom-[7%] left-[5%] right-[5%] flex items-end justify-between gap-3">
                    <span>
                      <span className="block text-2xl font-bold" style={{ color: course.ink }}>
                        {course.title[uiLang]}
                      </span>
                      <span className="block text-base" style={{ color: course.ink, opacity: 0.85 }}>
                        {loading ? t(uiLang, 'Loading words…', 'Kelimeler yükleniyor…') : subtitle}
                      </span>
                    </span>
                    {learned > 0 && !editing && (
                      <span
                        className="rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums"
                        style={{ color: course.ink, backgroundColor: 'rgba(255,255,255,0.45)' }}
                      >
                        {learned.toLocaleString()} {t(uiLang, 'seen', 'görüldü')}
                      </span>
                    )}
                  </span>
                </button>

                {!editing && (
                  <button
                    type="button"
                    onClick={() => onBrowseCourse(course.id)}
                    className="absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-semibold opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                    style={{ color: course.ink, backgroundColor: 'rgba(255,255,255,0.55)' }}
                  >
                    {t(uiLang, 'Levels & decks', 'Seviyeler ve desteler')}
                  </button>
                )}

                {editing && (
                  <div className="absolute right-3 top-3 flex gap-1.5">
                    {[
                      {
                        label: t(uiLang, 'Move earlier', 'Öne al'),
                        icon: <ArrowLeft className="h-4 w-4" />,
                        onClick: () => moveCourse(course.id, -1),
                        disabled: idx === 0,
                      },
                      {
                        label: t(uiLang, 'Move later', 'Geri al'),
                        icon: <ArrowRight className="h-4 w-4" />,
                        onClick: () => moveCourse(course.id, 1),
                        disabled: idx === orderedCourses.length - 1,
                      },
                      {
                        label: hidden ? t(uiLang, 'Show', 'Göster') : t(uiLang, 'Hide', 'Gizle'),
                        icon: hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />,
                        onClick: () => toggleHidden(course.id),
                        disabled: false,
                      },
                    ].map((b) => (
                      <button
                        key={b.label}
                        type="button"
                        onClick={b.onClick}
                        disabled={b.disabled}
                        aria-label={b.label}
                        title={b.label}
                        className="flex h-8 w-8 items-center justify-center rounded-full disabled:opacity-30 cursor-pointer"
                        style={{ color: course.ink, backgroundColor: 'rgba(255,255,255,0.65)' }}
                      >
                        {b.icon}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Coming soon */}
          {!editing && (
            <>
              <ComingSoonCard
                uiLang={uiLang}
                bg="#D9CDE8"
                ink="#4B3470"
                title={t(uiLang, 'Bones & muscles', 'Kemikler ve kaslar')}
                subtitle={t(uiLang, 'Anatomy through images', 'Görsellerle anatomi')}
                icon={<Bone className="h-24 w-24" strokeWidth={1.5} />}
              />
              <ComingSoonCard
                uiLang={uiLang}
                bg="#E9DCC8"
                ink="#5B4630"
                title={t(uiLang, 'More languages', 'Daha fazla dil')}
                subtitle={t(
                  uiLang,
                  'Korean, Chinese, Arabic, Russian, Ancient Egyptian',
                  'Korece, Çince, Arapça, Rusça, Eski Mısırca',
                )}
                icon={
                  <span style={{ fontFamily: SERIF, fontWeight: 700 }} className="text-[6.5rem] leading-none">
                    한
                  </span>
                }
              />
            </>
          )}
        </div>
      </section>

      {/* Quick links */}
      <section className="grid gap-3 sm:grid-cols-3">
        {[
          {
            icon: <Layers className="h-5 w-5" aria-hidden="true" />,
            title: t(uiLang, 'Decks', 'Desteler'),
            text: t(uiLang, 'Build your own or download shared decks', 'Kendi desteni yap veya paylaşılanları indir'),
            onClick: onOpenDecks,
          },
          {
            icon: <Users className="h-5 w-5" aria-hidden="true" />,
            title: t(uiLang, 'Community', 'Topluluk'),
            text: t(uiLang, 'Friends, leagues and deck duels', 'Arkadaşlar, ligler ve deste düelloları'),
            onClick: onOpenSocial,
          },
          {
            icon: <BarChart3 className="h-5 w-5" aria-hidden="true" />,
            title: t(uiLang, 'Progress', 'İlerleme'),
            text: t(uiLang, 'Streaks, XP and achievements', 'Seriler, XP ve başarımlar'),
            onClick: onOpenProgress,
          },
        ].map((q) => (
          <button
            key={q.title}
            type="button"
            onClick={q.onClick}
            className="va-card flex items-start gap-3 p-4 text-left transition-colors hover:border-[var(--va-accent)] cursor-pointer"
          >
            <span className="va-accent-text mt-0.5">{q.icon}</span>
            <span>
              <span className="block text-sm font-bold text-slate-900 dark:text-slate-100">{q.title}</span>
              <span className="block text-xs text-slate-600 dark:text-slate-400">{q.text}</span>
            </span>
          </button>
        ))}
      </section>
    </div>
  );
}

function greeting(uiLang: UiLanguage): string {
  const h = new Date().getHours();
  if (h < 5) return t(uiLang, 'Up late', 'Geç saatler');
  if (h < 12) return t(uiLang, 'Good morning', 'Günaydın');
  if (h < 18) return t(uiLang, 'Good afternoon', 'İyi günler');
  return t(uiLang, 'Good evening', 'İyi akşamlar');
}

function ComingSoonCard({
  uiLang,
  bg,
  ink,
  title,
  subtitle,
  icon,
}: {
  uiLang: UiLanguage;
  bg: string;
  ink: string;
  title: string;
  subtitle: string;
  icon: ReactNode;
}) {
  return (
    <div
      className="relative aspect-[3/2] overflow-hidden rounded-2xl opacity-80"
      style={{ backgroundColor: bg }}
      aria-label={`${title} — ${t(uiLang, 'coming soon', 'yakında')}`}
    >
      <span className="absolute left-[9%] top-[10%]" style={{ color: ink }} aria-hidden="true">
        {icon}
      </span>
      <span
        className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
        style={{ color: ink, backgroundColor: 'rgba(255,255,255,0.5)' }}
      >
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        {t(uiLang, 'Soon', 'Yakında')}
      </span>
      <span className="absolute bottom-[7%] left-[5%]">
        <span className="block text-2xl font-bold" style={{ color: ink }}>
          {title}
        </span>
        <span className="block text-base" style={{ color: ink, opacity: 0.85 }}>
          {subtitle}
        </span>
      </span>
    </div>
  );
}
