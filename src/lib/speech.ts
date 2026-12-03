import type { VocabLanguage } from '../types/vocab';

/**
 * Pronunciation via the browser's built-in Speech Synthesis (Web Speech API).
 * Zero cost, no API keys, works offline on most devices (iOS, Android, macOS, Windows, Chrome).
 */

const BCP47: Record<VocabLanguage, string> = {
  es: 'es-ES',
  en: 'en-US',
  tr: 'tr-TR',
  fr: 'fr-FR',
  ja: 'ja-JP',
  de: 'de-DE',
  it: 'it-IT',
  pt: 'pt-PT',
  ru: 'ru-RU',
  el: 'el-GR',
  ar: 'ar-SA',
  hi: 'hi-IN',
  ko: 'ko-KR',
  zh: 'zh-CN',
};

const AUTO_SPEAK_KEY = 'vocabarena_auto_pronounce_v1';

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function pickVoice(langTag: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const base = langTag.split('-')[0];
  return (
    voices.find((v) => v.lang === langTag && v.localService) ??
    voices.find((v) => v.lang === langTag) ??
    voices.find((v) => v.lang.replace('_', '-').startsWith(base))
  );
}

export function speak(text: string, language: VocabLanguage, rate = 0.9): void {
  if (!isSpeechSupported() || !text.trim()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  const tag = BCP47[language] ?? language;
  utter.lang = tag;
  utter.rate = rate;
  const voice = pickVoice(tag);
  if (voice) utter.voice = voice;
  synth.speak(utter);
}

// Voices load asynchronously in Chrome; warm them up once.
if (isSpeechSupported()) {
  window.speechSynthesis.getVoices();
}

export function loadAutoSpeak(): boolean {
  try {
    return localStorage.getItem(AUTO_SPEAK_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveAutoSpeak(on: boolean): void {
  try {
    localStorage.setItem(AUTO_SPEAK_KEY, on ? '1' : '0');
  } catch {
    // storage unavailable — preference is session-only
  }
}
