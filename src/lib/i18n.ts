import type {
  CefrLevel,
  FrenchLevel,
  JapaneseLevel,
  LeagueTier,
  StudyDirection,
  UiLanguage,
} from '../types/vocab';

export const DIRECTION_LABELS: Record<StudyDirection, { en: string; tr: string; short: string }> = {
  'es-en': { en: 'Spanish → English', tr: 'İspanyolca → İngilizce', short: 'ES → EN' },
  'en-es': { en: 'English → Spanish', tr: 'İngilizce → İspanyolca', short: 'EN → ES' },
  'en-tr': { en: 'English → Turkish', tr: 'İngilizce → Türkçe', short: 'EN → TR' },
  'tr-en': { en: 'Turkish → English', tr: 'Türkçe → İngilizce', short: 'TR → EN' },
  'fr-en': { en: 'French → English', tr: 'Fransızca → İngilizce', short: 'FR → EN' },
  'en-fr': { en: 'English → French', tr: 'İngilizce → Fransızca', short: 'EN → FR' },
  'fr-tr': { en: 'French → Turkish', tr: 'Fransızca → Türkçe', short: 'FR → TR' },
  'tr-fr': { en: 'Turkish → French', tr: 'Türkçe → Fransızca', short: 'TR → FR' },
  'ja-en': { en: 'Japanese → English', tr: 'Japonca → İngilizce', short: 'JA → EN' },
  'en-ja': { en: 'English → Japanese', tr: 'İngilizce → Japonca', short: 'EN → JA' },
  'ja-tr': { en: 'Japanese → Turkish', tr: 'Japonca → Türkçe', short: 'JA → TR' },
  'tr-ja': { en: 'Turkish → Japanese', tr: 'Türkçe → Japonca', short: 'TR → JA' },
};

export const LEVEL_DESCRIPTIONS: Record<CefrLevel, { en: string; tr: string }> = {
  A0: { en: 'A0 · Starter Essentials (Custom)', tr: 'A0 · Başlangıç Temelleri (Özel)' },
  A1: { en: 'A1 · Breakthrough', tr: 'A1 · Temel Düzey' },
  A2: { en: 'A2 · Elementary', tr: 'A2 · Başlangıç Üstü' },
  B1: { en: 'B1 · Intermediate', tr: 'B1 · Orta Düzey' },
  B2: { en: 'B2 · Upper Intermediate', tr: 'B2 · Orta Üstü' },
  C1: { en: 'C1 · Advanced', tr: 'C1 · İleri Düzey' },
  C2: { en: 'C2 · Mastery', tr: 'C2 · Uzmanlık' },
  C3: { en: 'C3 · Scholarly & Rare (Custom)', tr: 'C3 · Akademik & Nadir (Özel)' },
};

export const FRENCH_LEVEL_DESCRIPTIONS: Record<FrenchLevel | 'Unassigned', { en: string; tr: string }> = {
  A0: { en: 'A0 · Pre-A1 Starter (Custom)', tr: 'A0 · A1 Öncesi Başlangıç (Özel)' },
  A1: { en: 'A1 · Breakthrough', tr: 'A1 · Temel Düzey' },
  A2: { en: 'A2 · Elementary', tr: 'A2 · Başlangıç Üstü' },
  B1: { en: 'B1 · Intermediate', tr: 'B1 · Orta Düzey' },
  B2: { en: 'B2 · Upper Intermediate', tr: 'B2 · Orta Üstü' },
  C1: { en: 'C1 · Advanced', tr: 'C1 · İleri Düzey' },
  C2: { en: 'C2 · Mastery', tr: 'C2 · Uzmanlık' },
  Unassigned: { en: 'Unassigned · No Level in CSV', tr: 'Atanmamış · CSV Düzeyi Yok' },
};

export const JAPANESE_LEVEL_DESCRIPTIONS: Record<JapaneseLevel | 'Unassigned', { en: string; tr: string }> = {
  Beginner: { en: 'Beginner · Pre-N5 Essentials (Custom)', tr: 'Başlangıç · N5 Öncesi Temeller (Özel)' },
  'JLPT N5': { en: 'JLPT N5 · Basic', tr: 'JLPT N5 · Temel' },
  'JLPT N4': { en: 'JLPT N4 · Elementary', tr: 'JLPT N4 · Başlangıç Üstü' },
  'JLPT N3': { en: 'JLPT N3 · Intermediate', tr: 'JLPT N3 · Orta Düzey' },
  'JLPT N2': { en: 'JLPT N2 · Pre-Advanced', tr: 'JLPT N2 · İleri Öncesi' },
  'JLPT N1': { en: 'JLPT N1 · Advanced / Mastery', tr: 'JLPT N1 · İleri / Uzmanlık' },
  Unassigned: { en: 'Unassigned · No JLPT Level in CSV', tr: 'Atanmamış · CSV JLPT Düzeyi Yok' },
};

export const LEAGUE_LABELS: Record<LeagueTier, { en: string; tr: string }> = {
  bronze: { en: 'Bronze League', tr: 'Bronz Lig' },
  silver: { en: 'Silver League', tr: 'Gümüş Lig' },
  gold: { en: 'Gold League', tr: 'Altın Lig' },
  diamond: { en: 'Diamond League', tr: 'Elmas Lig' },
};

export function t(lang: UiLanguage, en: string, tr: string): string {
  return lang === 'tr' ? tr : en;
}
