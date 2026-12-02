import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { motion, useDragControls } from 'motion/react';
import {
  BicepsFlexed,
  Bone,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  GripVertical,
  Pencil,
  Play,
  Plus,
  Target,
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
import { usePrefs } from '../lib/prefs';
import { COURSE_POSTERS } from './CoursePosters';

export type CourseId = 'es' | 'ja' | 'kanji' | 'radicals' | 'fr' | 'en';

export interface CourseDef {
  id: CourseId;
  title: { en: string; tr: string };
  tagline: { en: string; tr: string };
  glyph: string;
  bg: string;
  ink: string;
  shape: string;
  direction: StudyDirection;
  art: (shape: string) => ReactNode;
  /** Courses that are really one big deck (Kanji, Radicals) open that deck */
  deckId?: string;
  /** What the course counts: words, kanji, radicals */
  unit?: { en: string; tr: string };
}

/**
 * Card background: a loose scatter of the language's own letters (¿ ñ for Spanish,
 * kana for Japanese …) instead of abstract shapes. Positions are fixed so it never jumps.
 */
const LETTER_SLOTS = [
  { x: 250, y: 92, size: 86, rotate: -10 },
  { x: 345, y: 70, size: 58, rotate: 12 },
  { x: 300, y: 190, size: 74, rotate: 8 },
  { x: 380, y: 160, size: 46, rotate: -14 },
  { x: 190, y: 228, size: 44, rotate: 16 },
  { x: 205, y: 40, size: 40, rotate: 6 },
  { x: 378, y: 245, size: 50, rotate: -6 },
];

function letterArt(chars: string[]) {
  return function LetterArt(shape: string) {
    return (
      <svg viewBox="0 0 400 260" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {chars.slice(0, LETTER_SLOTS.length).map((ch, i) => {
          const slot = LETTER_SLOTS[i];
          return (
            <text
              key={i}
              x={slot.x}
              y={slot.y}
              fontSize={slot.size}
              fontWeight={900}
              textAnchor="middle"
              transform={`rotate(${slot.rotate} ${slot.x} ${slot.y})`}
              style={{ fill: shape, fontFamily: COURSE_GLYPH_FONT }}
            >
              {ch}
            </text>
          );
        })}
      </svg>
    );
  };
}

/** Big chunky glyphs; CJK falls back to the system's Japanese/Korean fonts. */
export const COURSE_GLYPH_FONT =
  "'Nunito', 'Hiragino Sans', 'Noto Sans JP', 'Noto Sans KR', 'Apple SD Gothic Neo', system-ui, sans-serif";

// Course colours are CSS variables on each card, so every theme can restyle the cards.
export const COURSES: CourseDef[] = [
  {
    id: 'es',
    title: { en: 'Spanish', tr: 'İspanyolca' },
    tagline: { en: 'Vocabulary', tr: 'Kelime' },
    glyph: 'ñ',
    bg: '#FFC86B',
    ink: '#7A3A12',
    shape: '#F5AE45',
    direction: 'es-en',
    art: letterArt(['¿', 'á', '¡', 'é', 'ü', 'ó', 'll']),
  },
  {
    id: 'ja',
    title: { en: 'Japanese', tr: 'Japonca' },
    tagline: { en: 'Words', tr: 'Kelimeler' },
    glyph: '日',
    bg: '#FF9AA2',
    ink: '#7A1626',
    shape: '#F57F8A',
    direction: 'ja-en',
    art: letterArt(['あ', '語', 'カ', '本', 'ん', '字', 'ツ']),
  },
  {
    id: 'kanji',
    title: { en: 'Kanji', tr: 'Kanji' },
    tagline: { en: 'Japanese characters', tr: 'Japonca karakterler' },
    glyph: '字',
    bg: '#C9B6FF',
    ink: '#33186E',
    shape: '#B49CF5',
    direction: 'ja-en',
    art: letterArt(['山', '川', '木', '火', '水', '月', '人']),
    deckId: 'deck-official-ja-kanji',
    unit: { en: 'kanji', tr: 'kanji' },
  },
  {
    id: 'radicals',
    title: { en: 'Radicals', tr: 'Radikaller' },
    tagline: { en: 'The parts kanji are built from', tr: 'Kanjiyi oluşturan parçalar' },
    glyph: '氵',
    bg: '#86E3D2',
    ink: '#0B4A42',
    shape: '#62CFBC',
    direction: 'ja-en',
    art: letterArt(['亻', '扌', '艹', '辶', '宀', '忄', '口']),
    deckId: 'deck-official-ja-radicals',
    unit: { en: 'radicals', tr: 'radikal' },
  },
  {
    id: 'fr',
    title: { en: 'French', tr: 'Fransızca' },
    tagline: { en: 'Beginner to advanced', tr: 'Başlangıçtan ileriye' },
    glyph: 'é',
    bg: '#8FC5FF',
    ink: '#0E3A73',
    shape: '#6DAEF5',
    direction: 'fr-en',
    art: letterArt(['ç', 'è', 'œ', 'à', 'ê', 'ô', 'ï']),
  },
  {
    id: 'en',
    title: { en: 'English', tr: 'İngilizce' },
    tagline: { en: 'Vocabulary', tr: 'Kelime' },
    glyph: 'Aa',
    bg: '#A8E37E',
    ink: '#24520E',
    shape: '#8CD25E',
    direction: 'en-tr',
    art: letterArt(['W', 'th', 'Q', '&', 'k', 'y', 'sh']),
  },
];

export function courseIdForDirection(direction: StudyDirection): CourseId {
  const [a, b] = direction.split('-');
  for (const lang of [a, b]) {
    if (lang === 'es' || lang === 'ja' || lang === 'fr') return lang;
  }
  return 'en';
}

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
  if (id === 'ja' || id === 'kanji' || id === 'radicals') {
    if (e.language !== 'ja') return false;
    const kind = e.entry_kind ?? 'vocab';
    return id === 'ja' ? kind === 'vocab' : id === 'kanji' ? kind === 'kanji' : kind === 'radical';
  }
  return e.language === id;
}

function courseVars(bg: string, ink: string, shape: string): CSSProperties {
  return { '--c-bg': bg, '--c-ink': ink, '--c-shape': shape } as CSSProperties;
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
  onStartCourse: (direction: StudyDirection, deckId?: string) => void;
  onBrowseCourse: (id: CourseId) => void;
  onContinue: () => void;
  onOpenDecks: () => void;
  onOpenSocial: () => void;
  onOpenProgress: () => void;
  onOpenAdd: () => void;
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
  onOpenProgress,
  onOpenAdd,
}: HomeViewProps) {
  const [layout, setLayout] = useState<HomeLayout>(() => loadLayout());
  const [editing, setEditing] = useState(false);
  const { courseArt } = usePrefs();

  const updateLayout = (next: HomeLayout) => {
    setLayout(next);
    saveLayout(next);
  };

  const wordCounts = useMemo(() => {
    const counts = Object.fromEntries(COURSES.map((c) => [c.id, new Set<string>()])) as Record<CourseId, Set<string>>;
    for (const e of entries) {
      for (const c of COURSES) {
        if (courseMatchesEntry(c.id, e)) counts[c.id].add(`${e.canonical_word.trim().toLowerCase()}|${e.hiragana ?? ''}`);
      }
    }
    return Object.fromEntries(COURSES.map((c) => [c.id, counts[c.id].size])) as Record<CourseId, number>;
  }, [entries]);

  const learnedCounts = useMemo(() => {
    const result = Object.fromEntries(COURSES.map((c) => [c.id, 0])) as Record<CourseId, number>;
    for (const key of Object.keys(srsMap)) {
      const dir = key.split(':')[0] ?? '';
      const [a, b] = dir.split('-');
      if (a === 'es' || b === 'es') result.es++;
      else if (a === 'ja' || b === 'ja') {
        if (key.includes('ja-kanji-')) result.kanji++;
        else if (key.includes('ja-radical-')) result.radicals++;
        else result.ja++;
      }
      else if (a === 'fr' || b === 'fr') result.fr++;
      else if ((a === 'en' && b === 'tr') || (a === 'tr' && b === 'en')) result.en++;
    }
    return result;
  }, [srsMap]);

  const orderedCourses = layout.order
    .map((id) => COURSES.find((c) => c.id === id)!)
    .filter(Boolean)
    .filter((c) => editing || !layout.hidden.includes(c.id));

  // Drag to reorder: while a card is dragged over another, it takes that card's place
  // and the rest slide aside (motion's layout animation). Saved when the drag ends.
  const dragOver = (draggedId: CourseId, overId: CourseId) => {
    if (draggedId === overId) return;
    setLayout((prev) => {
      const order = prev.order.filter((id) => id !== draggedId);
      order.splice(order.indexOf(overId) + (prev.order.indexOf(draggedId) < prev.order.indexOf(overId) ? 1 : 0), 0, draggedId);
      return { ...prev, order };
    });
  };
  const dragEnd = () => setLayout((prev) => (saveLayout(prev), prev));

  const toggleHidden = (id: CourseId) => {
    const hidden = layout.hidden.includes(id) ? layout.hidden.filter((h) => h !== id) : [...layout.hidden, id];
    updateLayout({ ...layout, hidden });
  };

  const dailyThreshold = getStreakRequirement(profile.daily_goal);
  const uniqueToday = todayStat?.unique_words_studied ?? 0;
  const goalDoneToday = Boolean(todayStat?.goal_completed);
  const dailyPct = Math.min(100, Math.round((uniqueToday / Math.max(1, dailyThreshold)) * 100));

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

  const sidePanel = (
    <div className="space-y-4">
      {/* Streak */}
      <button type="button" onClick={onOpenProgress} className="va-card block w-full p-4 text-left cursor-pointer">
        <div className="flex items-center gap-3">
          <Flame
            className={`h-9 w-9 ${goalDoneToday ? 'text-orange-500' : 'text-slate-300 dark:text-slate-600'}`}
            fill="currentColor"
            aria-hidden="true"
          />
          <div>
            <p className="text-2xl font-black leading-none text-slate-900 dark:text-slate-100 tabular-nums">
              {streak} {streak === 1 ? t(uiLang, 'day', 'gün') : t(uiLang, 'days', 'gün')}
            </p>
            <p className="mt-1 text-sm font-bold text-slate-500">
              {goalDoneToday
                ? t(uiLang, 'Streak safe for today!', 'Bugünlük serin güvende!')
                : streak > 0
                  ? t(uiLang, 'Study today to keep it going', 'Devam etmesi için bugün çalış')
                  : t(uiLang, 'Start a streak today', 'Bugün bir seri başlat')}
            </p>
          </div>
        </div>
        <ol className="mt-4 flex justify-between" aria-label={t(uiLang, 'Last 7 days', 'Son 7 gün')}>
          {week.map((day) => (
            <li key={day.key} className="flex flex-col items-center gap-1">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-black ${
                  day.done
                    ? 'border-orange-500 bg-orange-500 text-white'
                    : day.studied
                      ? 'border-orange-300 text-orange-500'
                      : 'border-slate-200 text-slate-300 dark:border-slate-700 dark:text-slate-600'
                }`}
              >
                {day.done ? <Check className="h-4 w-4" strokeWidth={3.5} aria-hidden="true" /> : day.studied ? '•' : ''}
              </span>
              <span className={`text-xs font-extrabold ${day.isToday ? 'text-orange-500' : 'text-slate-400'}`}>
                {day.label}
              </span>
            </li>
          ))}
        </ol>
      </button>

      {/* Daily goal */}
      <div className="va-card p-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base text-slate-900 dark:text-slate-100">
            <Target className="h-5 w-5 text-sky-500" aria-hidden="true" />
            {t(uiLang, 'Daily goal', 'Günlük hedef')}
          </h2>
          <span className="text-sm font-extrabold text-slate-500 tabular-nums">
            {Math.min(uniqueToday, dailyThreshold)}/{dailyThreshold}
          </span>
        </div>
        <div className="mt-3 h-4 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div
            className="h-full rounded-full bg-sky-500 transition-[width] duration-500"
            style={{ width: `${Math.max(dailyPct, 4)}%`, boxShadow: 'inset 0 -4px 0 rgba(0,0,0,0.12)' }}
          />
        </div>
        <button
          type="button"
          onClick={onContinue}
          className="va-btn-primary mt-4 inline-flex w-full items-center justify-center gap-2 px-4 py-3 text-sm uppercase tracking-wide cursor-pointer"
        >
          <Play className="h-4 w-4" fill="currentColor" aria-hidden="true" />
          {uniqueToday > 0 ? t(uiLang, 'Keep going', 'Devam et') : t(uiLang, 'Start learning', 'Öğrenmeye başla')}
        </button>
      </div>
    </div>
  );

  // Phone: one small card instead of the two big ones (the streak is already in the top bar)
  const phoneGoal = (
    <div className="va-card p-3 sm:hidden">
      <div className="flex items-center gap-3">
        <Target className="h-5 w-5 shrink-0 text-sky-500" aria-hidden="true" />
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div
            className="h-full rounded-full bg-sky-500 transition-[width] duration-500"
            style={{ width: `${Math.max(dailyPct, 4)}%` }}
          />
        </div>
        <span className="shrink-0 text-sm font-extrabold text-slate-500 tabular-nums">
          {Math.min(uniqueToday, dailyThreshold)}/{dailyThreshold}
        </span>
      </div>
      <button
        type="button"
        onClick={onContinue}
        className="va-btn-primary mt-3 inline-flex w-full items-center justify-center gap-2 px-4 py-3 text-sm uppercase tracking-wide cursor-pointer"
      >
        <Play className="h-4 w-4" fill="currentColor" aria-hidden="true" />
        {uniqueToday > 0 ? t(uiLang, 'Keep going', 'Devam et') : t(uiLang, 'Start learning', 'Öğrenmeye başla')}
      </button>
    </div>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-4 sm:space-y-6">
        {phoneGoal}
        <div className="hidden sm:block lg:hidden">{sidePanel}</div>

        <div className="flex items-end justify-between gap-3">
          <h1 className="text-lg text-slate-900 sm:text-2xl dark:text-slate-100">{t(uiLang, 'Your courses', 'Kursların')}</h1>
          <div className="flex items-center gap-2">
            {editing ? (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="va-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer va-radius-sm"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {t(uiLang, 'Done', 'Bitti')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  aria-label={t(uiLang, 'Reorder or hide courses', 'Kursları sırala veya gizle')}
                  title={t(uiLang, 'Reorder or hide courses', 'Kursları sırala veya gizle')}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onOpenAdd}
                  className="va-btn-primary inline-flex items-center gap-1 px-3.5 py-1.5 text-sm cursor-pointer va-radius-sm"
                >
                  <Plus className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                  {t(uiLang, 'Add', 'Ekle')}
                </button>
              </>
            )}
          </div>
        </div>

        {orderedCourses.length === 0 && !editing && (
          <div className="va-card p-6 text-center text-sm font-bold text-slate-500">
            {t(uiLang, 'All courses are hidden. Tap Edit to show some.', 'Tüm kurslar gizli. Göstermek için Düzenle’ye dokun.')}
          </div>
        )}

        {/* Phone: compact rows, like Anki's deck list */}
        {!editing && orderedCourses.length > 0 && (
          <ul className="va-card divide-y divide-slate-200/70 overflow-hidden p-0 sm:hidden dark:divide-slate-700/70">
            {orderedCourses.map((course) => {
              const count = wordCounts[course.id];
              const learned = learnedCounts[course.id];
              const loading = loadingCourses.includes(course.id);
              return (
                <li key={course.id} className="flex items-center">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => onStartCourse(course.direction, course.deckId)}
                    className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left cursor-pointer"
                  >
                    <span
                      className="osmo-course flex h-11 w-11 shrink-0 items-center justify-center text-xl"
                      style={{ ...courseVars(course.bg, course.ink, course.shape), fontFamily: COURSE_GLYPH_FONT, fontWeight: 900 }}
                      aria-hidden="true"
                    >
                      {course.glyph}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-extrabold text-slate-900 dark:text-slate-100">
                        {course.title[uiLang]}
                      </span>
                      <span className="block truncate text-xs font-semibold text-slate-500">
                        {loading
                          ? t(uiLang, 'Loading words…', 'Kelimeler yükleniyor…')
                          : count > 0
                            ? `${count.toLocaleString(uiLang === 'tr' ? 'tr-TR' : 'en-US')} ${course.unit ? course.unit[uiLang] : t(uiLang, 'words', 'kelime')}${
                                learned > 0 ? ` · ${learned.toLocaleString()} ${t(uiLang, 'seen', 'görüldü')}` : ''
                              }`
                            : course.tagline[uiLang]}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onBrowseCourse(course.id)}
                    aria-label={t(uiLang, `${course.title.en} levels & decks`, `${course.title.tr} seviyeler ve desteler`)}
                    className="flex h-full items-center px-3 py-4 text-slate-400 cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className={`${editing ? 'grid' : 'hidden sm:grid'} gap-4 sm:grid-cols-2`}>
          {orderedCourses.map((course, idx) => {
            const hidden = layout.hidden.includes(course.id);
            const loading = loadingCourses.includes(course.id);
            const count = wordCounts[course.id];
            const learned = learnedCounts[course.id];
            const poster = courseArt === 'posters' ? COURSE_POSTERS[course.id]() : null;
            const subtitle =
              count > 0
                ? `${count.toLocaleString(uiLang === 'tr' ? 'tr-TR' : 'en-US')} ${course.unit ? course.unit[uiLang] : t(uiLang, 'words', 'kelime')}`
                : course.tagline[uiLang];

            return (
              <CourseTile
                key={course.id}
                id={course.id}
                index={idx}
                editing={editing}
                hidden={hidden}
                style={courseVars(course.bg, course.ink, course.shape)}
                onDragOver={dragOver}
                onDragEnd={dragEnd}
                hideLabel={hidden ? t(uiLang, 'Show', 'Göster') : t(uiLang, 'Hide', 'Gizle')}
                dragLabel={t(uiLang, `Drag to move ${course.title.en}`, `${course.title.tr} taşımak için sürükle`)}
                onToggleHidden={() => toggleHidden(course.id)}
                browseLabel={t(uiLang, 'Levels & decks', 'Seviyeler ve desteler')}
                onBrowse={() => onBrowseCourse(course.id)}
              >
                <button
                    type="button"
                    disabled={editing || loading}
                    onClick={() => onStartCourse(course.direction, course.deckId)}
                    className="relative block aspect-[16/10] w-full text-left cursor-pointer disabled:cursor-default"
                    style={{ containerType: 'inline-size' }}
                    aria-label={t(uiLang, `Study ${course.title.en}`, `${course.title.tr} çalış`)}
                  >
                    {poster ? poster.art : courseArt === 'letters' ? course.art('var(--c-shape-eff)') : null}
                    <span
                      className={`absolute left-[7%] top-[5%] select-none leading-none ${poster ? 'hidden' : ''}`}
                      style={{
                        fontFamily: COURSE_GLYPH_FONT,
                        fontWeight: 900,
                        // sized to the card itself so the glyph never runs into the course name
                        fontSize: course.glyph.length > 1 ? '21cqw' : '27cqw',
                      }}
                      aria-hidden="true"
                    >
                      {course.glyph}
                    </span>
                    <span
                      className="absolute bottom-[7%] left-[6%] right-[5%] flex items-end justify-between gap-3"
                      style={poster ? { color: poster.textColor } : undefined}
                    >
                      <span>
                        <span className="block text-2xl font-black">{course.title[uiLang]}</span>
                        <span className="block text-sm font-bold opacity-80">
                          {loading ? t(uiLang, 'Loading words…', 'Kelimeler yükleniyor…') : subtitle}
                        </span>
                      </span>
                      {learned > 0 && !editing && (
                        <span className="rounded-full bg-white/60 px-2.5 py-1 text-xs font-extrabold tabular-nums dark:bg-black/30">
                          {learned.toLocaleString()} {t(uiLang, 'seen', 'görüldü')}
                        </span>
                      )}
                    </span>
                  </button>
              </CourseTile>
            );
          })}
        </div>

        {!editing && (
          <section>
            <h2 className="mb-2 text-base text-slate-900 sm:mb-3 sm:text-lg dark:text-slate-100">{t(uiLang, 'Coming soon', 'Yakında')}</h2>
            <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0">
              <ComingSoonCard
                bg="#C9B6FF"
                ink="#3B1F7A"
                shape="#B39DF5"
                title={t(uiLang, 'Skeletal anatomy', 'İskelet anatomisi')}
                subtitle={t(uiLang, 'Human · bones by picture', 'İnsan · resimlerle kemikler')}
                icon={<Bone className="h-9 w-9 sm:h-14 sm:w-14" strokeWidth={2.25} />}
              />
              <ComingSoonCard
                bg="#FFB3D1"
                ink="#7A1747"
                shape="#F59AC0"
                title={t(uiLang, 'Muscular anatomy', 'Kas anatomisi')}
                subtitle={t(uiLang, 'Human · muscles by picture', 'İnsan · resimlerle kaslar')}
                icon={<BicepsFlexed className="h-9 w-9 sm:h-14 sm:w-14" strokeWidth={2.25} />}
              />
              <ComingSoonCard
                bg="#E3D3B8"
                ink="#4F3A1C"
                shape="#D6C19F"
                title={t(uiLang, 'More languages', 'Daha fazla dil')}
                subtitle={t(uiLang, 'Korean, Chinese, Arabic, Russian, Ancient Egyptian', 'Korece, Çince, Arapça, Rusça, Eski Mısırca')}
                icon={
                  <span style={{ fontFamily: COURSE_GLYPH_FONT, fontWeight: 900 }} className="text-4xl leading-none sm:text-6xl">
                    한
                  </span>
                }
              />
            </div>
          </section>
        )}
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-8">{sidePanel}</div>
      </aside>
    </div>
  );
}

function ComingSoonCard({
  bg,
  ink,
  shape,
  title,
  subtitle,
  icon,
}: {
  bg: string;
  ink: string;
  shape: string;
  title: string;
  subtitle: string;
  icon: ReactNode;
}) {
  return (
    <div
      className="osmo-course relative w-44 shrink-0 snap-start overflow-hidden p-3 opacity-90 sm:w-auto sm:p-4"
      style={courseVars(bg, ink, shape)}
    >
      <span className="absolute right-3 top-3 rounded-full bg-white/60 px-2 py-0.5 text-[11px] font-black uppercase tracking-wide dark:bg-black/30">
        Soon
      </span>
      <span className="block" aria-hidden="true">
        {icon}
      </span>
      <span className="mt-2 block text-base font-black leading-tight sm:mt-3 sm:text-lg">{title}</span>
      <span className="mt-0.5 line-clamp-2 block text-xs font-bold opacity-80">{subtitle}</span>
    </div>
  );
}

function CourseTile({
  id,
  index,
  editing,
  hidden,
  style,
  children,
  onDragOver,
  onDragEnd,
  onToggleHidden,
  onBrowse,
  hideLabel,
  dragLabel,
  browseLabel,
}: {
  id: CourseId;
  index: number;
  editing: boolean;
  hidden: boolean;
  style: CSSProperties;
  children: ReactNode;
  onDragOver: (draggedId: CourseId, overId: CourseId) => void;
  onDragEnd: () => void;
  onToggleHidden: () => void;
  onBrowse: () => void;
  hideLabel: string;
  dragLabel: string;
  browseLabel: string;
}) {
  const controls = useDragControls();
  const [dragging, setDragging] = useState(false);

  return (
    <motion.div
      layout
      data-course-id={id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: hidden ? 0.45 : 1, y: 0 }}
      transition={{ layout: { type: 'spring', stiffness: 420, damping: 34 }, delay: index * 0.04 }}
      drag={editing}
      dragControls={controls}
      dragListener={false}
      dragSnapToOrigin
      dragElastic={0.12}
      whileDrag={{ scale: 1.04, zIndex: 20, rotate: 1.5 }}
      onDragStart={() => setDragging(true)}
      onDrag={(event) => {
        const e = event as PointerEvent;
        const under = document
          .elementsFromPoint(e.clientX, e.clientY)
          .map((el) => (el as HTMLElement).closest?.('[data-course-id]') as HTMLElement | null)
          .find((el) => el && el.dataset.courseId !== id);
        if (under?.dataset.courseId) onDragOver(id, under.dataset.courseId as CourseId);
      }}
      onDragEnd={() => {
        setDragging(false);
        onDragEnd();
      }}
      className="relative"
    >
      {/* Inner layer carries the look and the edit-mode wiggle, so it never fights motion's transforms */}
      <div
        className={`osmo-course group relative overflow-hidden ${editing && !dragging ? 'osmo-wiggle' : ''}`}
        style={{ ...style, animationDelay: `${(index % 3) * -0.13}s` }}
      >
      {children}

      {!editing && (
        <button
          type="button"
          onClick={onBrowse}
          className="absolute right-3 top-3 rounded-full bg-white/70 px-3 py-1 text-xs font-extrabold opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 dark:bg-black/40 cursor-pointer"
        >
          {browseLabel}
        </button>
      )}

      {editing && (
        <>
          <button
            type="button"
            onPointerDown={(e) => controls.start(e)}
            aria-label={dragLabel}
            title={dragLabel}
            className="absolute inset-0 z-10 flex cursor-grab items-center justify-center active:cursor-grabbing"
            style={{ touchAction: 'none' }}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/80 text-slate-700 shadow-md dark:bg-black/50 dark:text-slate-100">
              <GripVertical className="h-5 w-5" aria-hidden="true" />
            </span>
          </button>
          <button
            type="button"
            onClick={onToggleHidden}
            aria-label={hideLabel}
            title={hideLabel}
            className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/80 text-slate-700 shadow dark:bg-black/50 dark:text-slate-100 cursor-pointer"
          >
            {hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </button>
        </>
      )}
      </div>
    </motion.div>
  );
}
