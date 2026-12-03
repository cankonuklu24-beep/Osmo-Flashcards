/**
 * Keeps the built-in courses fit for any classroom or family phone.
 *
 * The big word lists were built from film subtitles, so swear words, slurs and sexual slang
 * rank high ("merde" as an A1 word). Here those cards are left out, and crude extra senses are
 * trimmed from otherwise ordinary words ("gallo = rooster, cock" becomes "rooster").
 * Decks people make or import themselves are never touched.
 */
import type { RawVocabEntry } from '../types/vocab';

// Letter-aware word edges: plain \b would find "tit" inside "appétit"
const STRONG =
  /(?<![\p{L}\p{N}])(?:fuck\p{L}*|shit\p{L}*|bitch\p{L}*|whore\p{L}*|slut\p{L}*|cunt\p{L}*|cocks?|cocksucker\p{L}*|dicks?|dickhead\p{L}*|pussy|pussies|asshole\p{L}*|arse|arses|arsehole\p{L}*|wank\p{L}*|piss\p{L}*|tits?|titty|titties|boobs?|horny|nigg\p{L}*|fags?|faggot\p{L}*|bugger\p{L}*|twat\p{L}*|bollocks|turd\p{L}*|poof|jerk off)(?![\p{L}\p{N}])/iu;
const CRUDE_LABEL = /\([^)]*\b(vulgar|offensive|derogatory)\b[^)]*\)/i;
const QUICK = new RegExp(`${STRONG.source}|retard`, 'iu');
/** Harmless words that only look rude: birds, taps and the like. */
const INNOCENT = /\b(bird|peacock|pheasant|stopcock|weathercock|cock's crow)\b/i;

/** Splits on a separator, but not inside brackets: "a; b (c; d)" → ["a", "b (c; d)"]. */
function splitTop(text: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === sep && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

/**
 * The meaning with crude senses removed, or null when the word itself is crude
 * (its main meaning is a swear word, a slur or sexual slang).
 */
export function cleanMeaning(text: string): string | null {
  if (!QUICK.test(text)) return text;
  const segments = splitTop(text, ';');
  const kept: string[] = [];
  let firstLostSomething = false;
  let crudeSenseElsewhere = false;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const tokens = splitTop(seg, ',').map((t) => t.replace(/\bto retard\b/gi, 'to delay').replace(/\bretarded\b/gi, 'delayed'));
    const isCrude = (t: string) => !INNOCENT.test(t) && (STRONG.test(t) || /^(a |an |the )?retard$/i.test(t));
    // A swear word marked "(vulgar)" makes the whole sense crude: "arse, ass (vulgar)"
    if (tokens.some(isCrude) && CRUDE_LABEL.test(seg)) {
      if (i === 0) return null;
      crudeSenseElsewhere = true;
      continue;
    }
    const clean = tokens.filter((t) => !isCrude(t));
    if (i === 0 && clean.length < tokens.length) firstLostSomething = true;
    const unique = Array.from(new Set(clean));
    if (unique.length === 0) {
      if (i === 0) return null;
      crudeSenseElsewhere = true;
      continue;
    }
    kept.push(unique.join(', '));
  }
  // "dirty, slutty; …; slut (vulgar)": the word is an insult, not a word for "dirty"
  if (firstLostSomething && crudeSenseElsewhere) return null;
  return kept.join('; ');
}

/**
 * Entries of the built-in lists that are simply mistakes (a verb form filed as a word, a
 * fragment, a wrong article). Hidden rather than deleted, so every other word keeps its id.
 */
const MISTAKES = new Set([
  'fr:circa',
  'fr:parce',
  'fr:agit',
  "fr:l'oublie (f)",
  'fr:le tiré / la tirée',
  'fr:le folle',
  'fr:grosse',
  'fr:foutre',
]);

/** Applies cleanMeaning to a built-in course: crude cards go, trimmed meanings are swapped in. */
export function cleanCourseEntries(entries: RawVocabEntry[]): RawVocabEntry[] {
  let changed = false;
  const out: RawVocabEntry[] = [];
  for (const e of entries) {
    if (MISTAKES.has(`${e.language}:${e.canonical_word}`)) {
      changed = true;
      continue;
    }
    const t = e.translation_text;
    if (!t || !QUICK.test(t)) {
      // English headwords (the English–Turkish course) are checked on the word itself
      if (e.language === 'en' && STRONG.test(e.canonical_word)) {
        changed = true;
        continue;
      }
      out.push(e);
      continue;
    }
    const cleaned = cleanMeaning(t);
    if (cleaned === null) {
      changed = true;
      continue;
    }
    if (cleaned !== t) {
      changed = true;
      out.push({ ...e, translation_text: cleaned });
    } else out.push(e);
  }
  return changed ? out : entries;
}
