/** Checking answers people type in (the "write" questions in a lesson). */

export type TypedVerdict = 'exact' | 'accents' | 'typo' | 'wrong';

const ARTICLES: Record<string, string[]> = {
  es: ['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas'],
  fr: ['le', 'la', 'les', 'un', 'une', 'des', "l'", 'l’'],
  en: ['the', 'a', 'an', 'to'],
};

function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Lowercase, no punctuation, no leading article, single spaces. Accents kept. */
export function normalizeTyped(raw: string, lang: string): string {
  let s = raw
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[.,!?¡¿;:"“”«»…]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  for (const art of ARTICLES[lang] ?? []) {
    if (art.endsWith("'") || art.endsWith('’')) {
      if (s.startsWith(art)) {
        s = s.slice(art.length).trim();
        break;
      }
    } else if (s.startsWith(`${art} `)) {
      s = s.slice(art.length + 1).trim();
      break;
    }
  }
  return s;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** The different answers a card's text allows: "comer; to eat / to dine" → ["comer", …]. */
export function acceptedAnswers(expected: string): string[] {
  const parts = expected
    .split(/\s*[;/]\s*|\s*,\s+|\s+or\s+|\s+o\s+|\s+ou\s+/i)
    .map((p) => p.trim())
    .filter(Boolean);
  return Array.from(new Set([expected.trim(), ...parts]));
}

/**
 * Grades a typed answer. Accent slips and one small typo still count as right
 * (the right spelling is shown), like Quizlet's "almost".
 */
export function gradeTyped(input: string, expected: string, lang: string): { verdict: TypedVerdict; best: string } {
  const typed = normalizeTyped(input, lang);
  const answers = acceptedAnswers(expected);
  if (!typed) return { verdict: 'wrong', best: answers[0] };

  let typo: string | null = null;
  for (const ans of answers) {
    const want = normalizeTyped(ans, lang);
    if (!want) continue;
    if (typed === want) return { verdict: 'exact', best: ans };
    if (stripAccents(typed) === stripAccents(want)) return { verdict: 'accents', best: ans };
    const plainTyped = stripAccents(typed);
    const plainWant = stripAccents(want);
    const allowed = plainWant.length >= 9 ? 2 : plainWant.length >= 4 ? 1 : 0;
    if (!typo && allowed > 0 && levenshtein(plainTyped, plainWant) <= allowed) typo = ans;
  }
  if (typo) return { verdict: 'typo', best: typo };
  return { verdict: 'wrong', best: answers[0] };
}

/** Special letters shown under the answer box, so nobody needs a Spanish or French keyboard. */
export const ACCENT_KEYS: Record<string, string[]> = {
  es: ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡'],
  fr: ['é', 'è', 'ê', 'à', 'â', 'ç', 'ô', 'î', 'ï', 'ù', 'û', 'ë', 'œ'],
};
