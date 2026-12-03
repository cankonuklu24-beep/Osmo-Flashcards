/**
 * A tiny read-only SQLite reader: enough to pull rows out of an Anki collection
 * without shipping a 1 MB WebAssembly database engine. Reads ordinary rowid tables
 * (B-tree pages and overflow pages) and decodes records. No writing, no indexes, no SQL.
 */

export type SqlValue = null | number | string | Uint8Array;

export class SqliteFile {
  private view: DataView;
  private pageSize: number;
  private usable: number;
  private textDecoder: TextDecoder;

  constructor(private bytes: Uint8Array) {
    const magic = new TextDecoder().decode(bytes.subarray(0, 15));
    if (magic !== 'SQLite format 3') throw new Error('Not an SQLite database.');
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const ps = this.view.getUint16(16);
    this.pageSize = ps === 1 ? 65536 : ps;
    this.usable = this.pageSize - bytes[20];
    const enc = this.view.getUint32(56);
    this.textDecoder = new TextDecoder(enc === 2 ? 'utf-16le' : enc === 3 ? 'utf-16be' : 'utf-8');
  }

  private pageOffset(page: number): number {
    return (page - 1) * this.pageSize;
  }

  private varint(pos: number): [number, number] {
    // Returns [value, bytesRead]. Values above 2^53 lose precision, which is fine here.
    let value = 0;
    for (let i = 0; i < 8; i++) {
      const b = this.bytes[pos + i];
      value = value * 128 + (b & 0x7f);
      if ((b & 0x80) === 0) return [value, i + 1];
    }
    value = value * 256 + this.bytes[pos + 8];
    return [value, 9];
  }

  /** Reads a cell's whole payload, following overflow pages. */
  private payload(pos: number, size: number): Uint8Array {
    const U = this.usable;
    const X = U - 35;
    if (size <= X) return this.bytes.subarray(pos, pos + size);
    const M = Math.floor(((U - 12) * 32) / 255) - 23;
    const K = M + ((size - M) % (U - 4));
    const local = K <= X ? K : M;
    const out = new Uint8Array(size);
    out.set(this.bytes.subarray(pos, pos + local), 0);
    let written = local;
    let next = this.view.getUint32(pos + local);
    let guard = 0;
    while (next !== 0 && written < size && guard++ < 1_000_000) {
      const off = this.pageOffset(next);
      const chunk = Math.min(U - 4, size - written);
      out.set(this.bytes.subarray(off + 4, off + 4 + chunk), written);
      written += chunk;
      next = this.view.getUint32(off);
    }
    return out;
  }

  private decodeRecord(rec: Uint8Array): SqlValue[] {
    const dv = new DataView(rec.buffer, rec.byteOffset, rec.byteLength);
    const readVar = (p: number): [number, number] => {
      let v = 0;
      for (let i = 0; i < 8; i++) {
        const b = rec[p + i];
        v = v * 128 + (b & 0x7f);
        if ((b & 0x80) === 0) return [v, i + 1];
      }
      return [v * 256 + rec[p + 8], 9];
    };
    const [headerSize, n0] = readVar(0);
    const types: number[] = [];
    let p = n0;
    while (p < headerSize) {
      const [t, n] = readVar(p);
      types.push(t);
      p += n;
    }
    let body = headerSize;
    const values: SqlValue[] = [];
    for (const t of types) {
      switch (t) {
        case 0:
          values.push(null);
          break;
        case 1:
          values.push(dv.getInt8(body));
          body += 1;
          break;
        case 2:
          values.push(dv.getInt16(body));
          body += 2;
          break;
        case 3:
          values.push(((rec[body] << 16) | (rec[body + 1] << 8) | rec[body + 2]) << 8 >> 8);
          body += 3;
          break;
        case 4:
          values.push(dv.getInt32(body));
          body += 4;
          break;
        case 5:
          values.push(dv.getInt16(body) * 2 ** 32 + dv.getUint32(body + 2));
          body += 6;
          break;
        case 6:
          values.push(Number(dv.getBigInt64(body)));
          body += 8;
          break;
        case 7:
          values.push(dv.getFloat64(body));
          body += 8;
          break;
        case 8:
          values.push(0);
          break;
        case 9:
          values.push(1);
          break;
        default:
          if (t >= 12 && t % 2 === 0) {
            const len = (t - 12) / 2;
            values.push(rec.slice(body, body + len));
            body += len;
          } else if (t >= 13) {
            const len = (t - 13) / 2;
            values.push(this.textDecoder.decode(rec.subarray(body, body + len)));
            body += len;
          } else {
            values.push(null);
          }
      }
    }
    return values;
  }

  /** Every row of a rowid table, in rowid order. */
  *rows(rootPage: number): Generator<{ rowid: number; values: SqlValue[] }> {
    const stack = [rootPage];
    const seen = new Set<number>();
    while (stack.length) {
      const page = stack.pop()!;
      if (seen.has(page)) continue;
      seen.add(page);
      const base = this.pageOffset(page);
      const hdr = page === 1 ? base + 100 : base;
      const type = this.bytes[hdr];
      const cells = this.view.getUint16(hdr + 3);
      const headerLen = type === 0x05 ? 12 : 8;
      if (type === 0x05) {
        // Interior table page: children in order, right-most last. Push in reverse for in-order walk.
        const children: number[] = [];
        for (let i = 0; i < cells; i++) {
          const cellPtr = this.view.getUint16(hdr + headerLen + i * 2);
          children.push(this.view.getUint32(base + cellPtr));
        }
        children.push(this.view.getUint32(hdr + 8));
        for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
      } else if (type === 0x0d) {
        for (let i = 0; i < cells; i++) {
          const cellPtr = this.view.getUint16(hdr + headerLen + i * 2);
          let pos = base + cellPtr;
          const [size, n1] = this.varint(pos);
          pos += n1;
          const [rowid, n2] = this.varint(pos);
          pos += n2;
          yield { rowid, values: this.decodeRecord(this.payload(pos, size)) };
        }
      }
      // Index pages (0x02, 0x0a) are not needed
    }
  }

  /** name → { rootpage, columns } for every table in the file. */
  tables(): Map<string, { rootPage: number; columns: string[] }> {
    const out = new Map<string, { rootPage: number; columns: string[] }>();
    for (const { values } of this.rows(1)) {
      const [type, name, , rootPage, sql] = values;
      if (type !== 'table' || typeof name !== 'string' || typeof rootPage !== 'number') continue;
      out.set(name, { rootPage, columns: typeof sql === 'string' ? columnNames(sql) : [] });
    }
    return out;
  }

  /** Rows of a table as objects keyed by column name. */
  *select(table: string): Generator<Record<string, SqlValue>> {
    const t = this.tables().get(table);
    if (!t) return;
    for (const { rowid, values } of this.rows(t.rootPage)) {
      const row: Record<string, SqlValue> = {};
      t.columns.forEach((c, i) => {
        // INTEGER PRIMARY KEY columns are stored as NULL and live in the rowid
        row[c] = values[i] === null && i === 0 ? rowid : values[i] ?? null;
      });
      yield row;
    }
  }
}

/** Column names from a CREATE TABLE statement (good enough for Anki's schema). */
export function columnNames(sql: string): string[] {
  const start = sql.indexOf('(');
  const end = sql.lastIndexOf(')');
  if (start < 0 || end < 0) return [];
  const inner = sql.slice(start + 1, end);
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of inner) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  parts.push(cur);
  return parts
    .map((p) => p.trim())
    .filter((p) => p && !/^(primary|unique|check|foreign|constraint)\b/i.test(p))
    .map((p) => p.split(/\s+/)[0].replace(/^["`[]|["`\]]$/g, ''));
}
