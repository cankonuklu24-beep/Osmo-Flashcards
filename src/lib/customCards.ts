/** Cards people type in themselves, one per line. */
export interface CustomCardInput {
  front: string;
  back: string;
  /** Picture as a data URL (from the deck maker) or a web URL (community decks). */
  image?: string | null;
  /** Up to three wrong answers for multiple choice (AI deck maker, Anki import). */
  choices?: string[];
}

function cleanCell(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, ' / ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Turns a pasted list into cards. Understands:
 *  - Quizlet "Export" (term TAB definition, one card per line)
 *  - Anki "Notes in plain text" (tab-separated, HTML stripped, "#…" header lines skipped)
 *  - hand-typed "front - back", "front | back", "front = back" or "front : back"
 */
export function parseCustomCards(raw: string): CustomCardInput[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const parts = line.includes('\t') ? line.split('\t') : line.split(/\s+\|\s+|\s+=\s+|\s+[-–—]\s+|\s+:\s+/);
      if (parts.length < 2) return null;
      const front = cleanCell(parts[0]);
      const back = cleanCell(parts.slice(1).filter((p) => p.trim()).join(' / '));
      return front && back ? { front, back } : null;
    })
    .filter((c): c is CustomCardInput => c !== null)
    .slice(0, 1000);
}
