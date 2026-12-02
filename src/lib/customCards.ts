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

export type PasteSeparator = 'auto' | 'tab' | 'comma' | 'semicolon' | 'dash' | 'pipe' | 'equals' | 'colon' | 'lines';

export const PASTE_SEPARATORS: PasteSeparator[] = ['auto', 'tab', 'comma', 'semicolon', 'dash', 'pipe', 'equals', 'colon', 'lines'];

export interface ParsedPaste {
  cards: CustomCardInput[];
  /** The separator actually used (resolved from 'auto'). */
  separator: Exclude<PasteSeparator, 'auto'>;
  /** Lines that couldn't be turned into a card. */
  skipped: number;
  /** True when more cards were found than the limit. */
  truncated: boolean;
}

export const PASTE_LIMIT = 2000;

/** Splits text into records, keeping quoted fields (with commas, tabs or line breaks) together. */
function splitRecords(raw: string, sep: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  let atCellStart = true;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quoted) {
      if (ch === '"') {
        if (raw[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"' && atCellStart) {
      quoted = true;
      atCellStart = false;
      continue;
    }
    if (ch === sep) {
      row.push(cell);
      cell = '';
      atCellStart = true;
      continue;
    }
    if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && raw[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      atCellStart = true;
      continue;
    }
    if (atCellStart && (ch === ' ' || ch === '\t') && ch !== sep) continue;
    atCellStart = false;
    cell += ch;
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

const TEXT_SPLITTERS: Record<'dash' | 'pipe' | 'equals' | 'colon', RegExp> = {
  dash: /\s+[-–—]\s+/,
  pipe: /\s*\|\s*/,
  equals: /\s*=\s*/,
  colon: /\s*:\s+/,
};

function linesOf(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
}

function splitWith(raw: string, separator: Exclude<PasteSeparator, 'auto' | 'lines'>): string[][] {
  if (separator === 'tab' || separator === 'comma' || separator === 'semicolon') {
    const ch = separator === 'tab' ? '\t' : separator === 'comma' ? ',' : ';';
    const body = raw
      .split(/\r?\n/)
      .filter((l) => !l.trim().startsWith('#'))
      .join('\n');
    return splitRecords(body, ch).filter((r) => r.some((c) => c.trim()));
  }
  return linesOf(raw).map((l) => l.split(TEXT_SPLITTERS[separator]));
}

/** Share of lines that split into at least a front and a back. */
function coverage(rows: string[][]): number {
  if (rows.length === 0) return 0;
  return rows.filter((r) => r.filter((c) => c.trim()).length >= 2).length / rows.length;
}

/** Anki's "Notes in plain text" starts with lines like "#separator:tab". */
function ankiHeaderSeparator(raw: string): Exclude<PasteSeparator, 'auto'> | null {
  const m = /^#separator:(\w+)/im.exec(raw);
  if (!m) return null;
  const v = m[1].toLowerCase();
  if (v === 'tab') return 'tab';
  if (v === 'comma') return 'comma';
  if (v === 'semicolon') return 'semicolon';
  if (v === 'pipe') return 'pipe';
  if (v === 'colon') return 'colon';
  return null;
}

function detectSeparator(raw: string): Exclude<PasteSeparator, 'auto'> {
  const header = ankiHeaderSeparator(raw);
  if (header) return header;
  const lines = linesOf(raw);
  if (lines.length === 0) return 'tab';
  // One long line of "term,def;term,def;…" (Quizlet with semicolons between cards)
  if (lines.length === 1 && lines[0].includes(';') && lines[0].includes(',')) return 'semicolon';
  const order: Exclude<PasteSeparator, 'auto' | 'lines'>[] = ['tab', 'pipe', 'equals', 'dash', 'semicolon', 'colon', 'comma'];
  let best: Exclude<PasteSeparator, 'auto'> = 'lines';
  let bestScore = 0;
  for (const sep of order) {
    const score = coverage(splitWith(raw, sep));
    if (score >= 0.8) return sep;
    if (score > bestScore) {
      bestScore = score;
      best = sep;
    }
  }
  // Copied straight off a page: term and definition on alternating lines
  if (bestScore < 0.5 && lines.length >= 2 && lines.length % 2 === 0) return 'lines';
  return bestScore > 0 ? best : 'lines';
}

/**
 * Turns a pasted list into cards. Understands:
 *  - Quizlet "Export" (tab, comma or a custom separator between term and definition; new line or ";" between cards)
 *  - Anki "Notes in plain text" (reads the "#separator:" header, quoted fields, HTML stripped)
 *  - CSV / spreadsheet copies (quoted cells, commas and line breaks inside quotes)
 *  - hand-typed "front - back", "front | back", "front = back" or "front: back"
 *  - term and definition on alternating lines
 */
export function parsePastedCards(
  raw: string,
  opts: { separator?: PasteSeparator; swap?: boolean } = {},
): ParsedPaste {
  const text = raw.replace(/^﻿/, '');
  const separator = !opts.separator || opts.separator === 'auto' ? detectSeparator(text) : opts.separator;

  let rows: string[][];
  if (separator === 'lines') {
    const lines = linesOf(text);
    rows = [];
    for (let i = 0; i + 1 < lines.length; i += 2) rows.push([lines[i], lines[i + 1]]);
  } else if (separator === 'semicolon' && linesOf(text).length === 1 && text.includes(',')) {
    rows = text
      .split(';')
      .map((chunk) => chunk.trim())
      .filter(Boolean)
      .map((chunk) => {
        const at = chunk.indexOf(',');
        return at < 0 ? [chunk] : [chunk.slice(0, at), chunk.slice(at + 1)];
      });
  } else {
    rows = splitWith(text, separator);
  }

  // Drop a header row like "front,back" or "Term	Definition"
  const HEADER = /^(front|back|term|terms|definition|definitions|question|answer|word|meaning|translation|ön|arka|kelime|anlam)$/i;
  if (rows.length > 1) {
    const first = rows[0].map((c) => c.trim()).filter(Boolean);
    if (first.length >= 2 && first.slice(0, 2).every((c) => HEADER.test(c))) rows = rows.slice(1);
  }

  const seen = new Set<string>();
  const cards: CustomCardInput[] = [];
  let skipped = 0;
  for (const row of rows) {
    const cells = row.map(cleanCell).filter(Boolean);
    if (cells.length < 2) {
      skipped++;
      continue;
    }
    let front = cells[0];
    let back = cells.slice(1).join(' / ');
    if (opts.swap) [front, back] = [back, front];
    const key = `${front}\u0000${back}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cards.push({ front, back });
  }
  return { cards: cards.slice(0, PASTE_LIMIT), separator, skipped, truncated: cards.length > PASTE_LIMIT };
}

/** Kept for older callers: cards only, separator detected. */
export function parseCustomCards(raw: string): CustomCardInput[] {
  return parsePastedCards(raw).cards;
}
