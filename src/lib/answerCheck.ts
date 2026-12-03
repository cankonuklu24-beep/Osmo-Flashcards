/**
 * Deterministic grading for typed answers — no AI calls.
 *
 * - Ignores case, extra spaces and punctuation.
 * - Accepts every listed meaning: "eat, consume; dine" → eat | consume | dine.
 * - Ignores optional bits: "(food)", leading articles ("el", "la", "le", "un"…) and English "to ".
 * - Missing accents (cancion vs canción) or one small typo count as a *near miss*:
 *   the answer is accepted, but the learner sees the right spelling and the card
 *   only gets the weaker "recognised" credit instead of full typed-recall credit.
 */

export type TypedVerdict = 'correct' | 'near' | 'wrong';

export interface TypedGrade {
  verdict: TypedVerdict;
  /** The accepted answer closest to what was typed (shown in feedback). */
  expected: string;
  /** Why a near miss was a near miss. */
  reason?: 'accent' | 'typo';
}

const LEADING_ARTICLES =
  /^(?:el|la|los|las|un|una|unos|unas|le|les|une|des|du|the|a|an|to|der|die|das|ein|eine|il|lo|gli|uno|o|os|as|um|uma)\s+/;

/** Lower-case, strip punctuation, collapse spaces. Keeps accents. */
export function cleanAnswer(text: string): string {
  return text
    .normalize('NFC')
    .replace(/İ/g, 'i')
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[.,!?¡¿;:"“”«»()[\]{}…\-–—_/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Removes accents and Turkish special letters so "canción" ≈ "cancion", "ağaç" ≈ "agac". */
export function foldAccents(text: string): string {
  return text
    .replace(/ı/g, 'i')
    .replace(/ß/g, 'ss')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

function stripArticle(text: string): string {
  // l'eau → eau
  const noElision = text.replace(/^l'\s*/, '');
  return noElision.replace(LEADING_ARTICLES, '').trim() || text;
}

/** Splits a card's answer text into every accepted variant. */
export function acceptedAnswers(answer: string, extra: string[] = []): string[] {
  const out = new Set<string>();
  const add = (raw: string) => {
    const c = cleanAnswer(raw);
    if (c) {
      out.add(c);
      out.add(stripArticle(c));
    }
  };
  for (const source of [answer, ...extra]) {
    if (!source) continue;
    const withoutParens = source.replace(/\([^)]*\)/g, ' ');
    for (const part of withoutParens.split(/[,;/|]/)) add(part);
    // "(food) eat" style: keep the parenthesised text too, in case the learner typed it
    if (withoutParens !== source) for (const part of source.split(/[,;/|]/)) add(part);
  }
  return Array.from(out).filter(Boolean);
}

export function levenshtein(a: string, b: string, max = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** How many typos a word of this length may have and still be a near miss. */
function typoAllowance(length: number): number {
  if (length < 5) return 0;
  if (length < 9) return 1;
  return 2;
}

/**
 * Grades a typed answer against the card's answer text.
 * `otherAnswers` are answers of *other* cards (e.g. the multiple-choice decoys):
 * a typo that lands exactly on one of those is a real mistake, not a near miss.
 */
export function gradeTypedAnswer(
  typed: string,
  answer: string,
  options: { extraAccepted?: string[]; otherAnswers?: string[] } = {},
): TypedGrade {
  const accepted = acceptedAnswers(answer, options.extraAccepted);
  const firstDisplay = answer.replace(/\([^)]*\)/g, '').split(/[,;/|]/)[0]?.trim() || answer;
  const input = cleanAnswer(typed);
  if (!input || accepted.length === 0) return { verdict: 'wrong', expected: firstDisplay };

  const inputVariants = Array.from(new Set([input, stripArticle(input)]));

  // 1. Exact (accents included)
  for (const v of inputVariants) {
    if (accepted.includes(v)) return { verdict: 'correct', expected: v };
  }

  // A typo that spells a different word the learner might be confusing is wrong, not near
  const others = new Set(
    (options.otherAnswers ?? []).flatMap((o) => acceptedAnswers(o)).map((o) => foldAccents(o)),
  );
  const acceptedFolded = new Set(accepted.map(foldAccents));
  for (const v of inputVariants) {
    const f = foldAccents(v);
    if (others.has(f) && !acceptedFolded.has(f)) return { verdict: 'wrong', expected: firstDisplay };
  }

  // 2. Same letters, only accents missing/wrong
  for (const v of inputVariants) {
    const f = foldAccents(v);
    const hit = accepted.find((a) => foldAccents(a) === f);
    if (hit) return { verdict: 'near', expected: hit, reason: 'accent' };
  }

  // 3. Small typo
  let best: { a: string; d: number } | null = null;
  for (const v of inputVariants) {
    const f = foldAccents(v);
    for (const a of accepted) {
      const fa = foldAccents(a);
      const allow = typoAllowance(fa.length);
      if (allow === 0) continue;
      const d = levenshtein(f, fa, allow);
      if (d <= allow && (!best || d < best.d)) best = { a, d };
    }
  }
  if (best) return { verdict: 'near', expected: best.a, reason: 'typo' };

  return { verdict: 'wrong', expected: firstDisplay };
}

/**
 * Whether a card's answer is reasonable to type on a normal keyboard:
 * Latin-script, short (≤ 3 words / 32 chars). Japanese/Chinese answers and long
 * definitions (anatomy, exam decks) stay multiple choice.
 */
export function isTypable(answer: string): boolean {
  const main = answer.replace(/\([^)]*\)/g, '').split(/[,;/|]/)[0]?.trim() ?? '';
  if (!main || main.length > 32) return false;
  if (main.split(/\s+/).length > 3) return false;
  // Latin letters (incl. accents), Turkish letters, apostrophes, spaces, hyphens only
  return /^[\p{Script=Latin}\s'’\-.]+$/u.test(main);
}

// ---------------------------------------------------------------------------
// Readings (reading courses): "ресторан" → "restoran", "し" → "shi"
// ---------------------------------------------------------------------------

/**
 * Romanisation has no single standard (chay / chai, shi / si, keopi / kopi), so readings of
 * whole words are compared loosely: accents, spaces and doubled letters are ignored and each
 * language's usual spelling variants count as the same thing.
 */
const READING_FOLDS: Record<string, Array<[string, string]>> = {
  ru: [['x', 'ks'], ['shch', 'sch'], ['kh', 'h'], ['ts', 'c'], ['tz', 'c'], ['j', 'y'], ['y', 'i'], ['ie', 'e']],
  el: [
    ['dh', 'd'], ['gh', 'g'], ['kh', 'h'], ['ch', 'h'], ['ph', 'f'], ['ks', 'x'], ['ou', 'u'], ['y', 'i'],
    ['ei', 'i'], ['oi', 'i'], ['ai', 'e'], ['nd', 'd'], ['nt', 'd'], ['mb', 'b'], ['mp', 'b'], ['ng', 'g'], ['gk', 'g'],
  ],
  ar: [['x', 'ks'], ['aa', 'a'], ['ee', 'i'], ['ii', 'i'], ['oo', 'u'], ['uu', 'u'], ['ou', 'u'], ['ei', 'ay'], ['ai', 'ay'], ['e', 'a'], ['o', 'u']],
  hi: [['x', 'ks'], ['aa', 'a'], ['ee', 'i'], ['ii', 'i'], ['oo', 'u'], ['uu', 'u'], ['chh', 'ch'], ['w', 'v']],
  ko: [
    ['eo', 'o'], ['eu', 'u'], ['ae', 'e'], ['oe', 'we'], ['ee', 'i'], ['oo', 'u'], ['sh', 's'], ['ch', 'j'],
    ['k', 'g'], ['t', 'd'], ['p', 'b'], ['l', 'r'],
  ],
  ja: [['sh', 's'], ['ch', 't'], ['ts', 't'], ['j', 'z'], ['f', 'h'], ['ou', 'o'], ['mb', 'nb'], ['mp', 'np']],
  zh: [['v', 'u']],
};

export function foldReading(text: string, lang: string | null): string {
  let t = foldAccents(text.normalize('NFC').toLowerCase()).replace(/[^a-z]/g, '');
  if (lang === null) return t;
  for (const [from, to] of READING_FOLDS[lang] ?? []) t = t.split(from).join(to);
  return t.replace(/(.)\1+/g, '$1');
}

/**
 * Grades a typed reading. `lang` is the language being read; pass null for single letters,
 * which are held to their exact romanisation (only accents and dots may be left out).
 */
export function gradeReadingAnswer(typed: string, answer: string, lang: string | null, extraAccepted: string[] = []): TypedGrade {
  const accepted = acceptedAnswers(answer, extraAccepted);
  const firstDisplay = answer.replace(/\([^)]*\)/g, '').split(/[,;/|]/)[0]?.trim() || answer;
  const input = foldReading(typed, lang);
  if (!input || accepted.length === 0) return { verdict: 'wrong', expected: firstDisplay };
  const folded = accepted.map((a) => foldReading(a, lang)).filter(Boolean);
  if (folded.includes(input)) return { verdict: 'correct', expected: firstDisplay };
  for (const f of folded) {
    const allow = typoAllowance(f.length);
    if (allow > 0 && levenshtein(input, f, allow) <= allow) return { verdict: 'near', expected: firstDisplay, reason: 'typo' };
  }
  return { verdict: 'wrong', expected: firstDisplay };
}
