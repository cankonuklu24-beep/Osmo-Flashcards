/** Cards people type in themselves, one per line. */
export interface CustomCardInput {
  front: string;
  back: string;
}

/** Accepts "front - back", "front | back", "front = back" or tab-separated lines. */
export function parseCustomCards(raw: string): CustomCardInput[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(/\t|\s+\|\s+|\s+=\s+|\s+[-–—]\s+/);
      if (parts.length < 2) return null;
      const front = parts[0].trim();
      const back = parts.slice(1).join(' / ').trim();
      return front && back ? { front, back } : null;
    })
    .filter((c): c is CustomCardInput => c !== null)
    .slice(0, 500);
}
