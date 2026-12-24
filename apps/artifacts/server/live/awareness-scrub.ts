// Rewrites outgoing Hocuspocus awareness messages for viewers who may not see who is in a document. The wire format is
// lib0's (as used by y-protocols 1.0 and Hocuspocus 4): a var-string document address, a var-uint message type, then for
// awareness a var-uint8array holding [count, then per client: clientID, clock, JSON state as a var-string].

import { cleanGuestName } from "../../../../shared/artifacts.ts";

const AWARENESS_MESSAGE = 1;
const utf8 = new TextEncoder();
const utf8Decode = new TextDecoder();

class Reader {
  pos = 0;
  readonly buf: Uint8Array;
  constructor(buf: Uint8Array) {
    this.buf = buf;
  }
  uint(): number {
    let num = 0;
    let mult = 1;
    for (;;) {
      if (this.pos >= this.buf.length) throw new Error("truncated");
      const byte = this.buf[this.pos++];
      num += (byte & 0x7f) * mult;
      if (byte < 0x80) return num;
      mult *= 128;
      if (mult > 2 ** 53) throw new Error("varint too long");
    }
  }
  bytes(): Uint8Array {
    const len = this.uint();
    if (this.pos + len > this.buf.length) throw new Error("truncated");
    const out = this.buf.subarray(this.pos, this.pos + len);
    this.pos += len;
    return out;
  }
  string(): string {
    return utf8Decode.decode(this.bytes());
  }
}

class Writer {
  private readonly parts: number[] = [];
  uint(num: number): void {
    while (num > 0x7f) {
      this.parts.push(0x80 | (num % 128));
      num = Math.floor(num / 128);
    }
    this.parts.push(num);
  }
  bytes(data: Uint8Array): void {
    this.uint(data.length);
    for (const b of data) this.parts.push(b);
  }
  string(s: string): void {
    this.bytes(utf8.encode(s));
  }
  done(): Uint8Array {
    return Uint8Array.from(this.parts);
  }
}

/**
 * The same message with every peer reduced to "Someone" and their caret colour, with no name, avatar or stable id,
 * unless `mayName` allows names for its document. A guest keeps the name they picked (the live service sets `user` on
 * every state it relays, so `guest` cannot be claimed by a client), never an account's name. Messages that are not awareness pass through unchanged; an awareness
 * message that cannot be read is replaced by one with no peers rather than sent as it was.
 */
export function scrubAwareness(message: Uint8Array, mayName: (documentName: string) => boolean, colors: readonly string[]): Uint8Array {
  const r = new Reader(message);
  let address: string;
  try {
    address = r.string();
    if (r.uint() !== AWARENESS_MESSAGE) return message;
  } catch {
    return message;
  }
  if (mayName(address.split("\0")[0])) return message;
  const inner = new Writer();
  try {
    const u = new Reader(r.bytes());
    const count = u.uint();
    const rows: [number, number, string][] = [];
    for (let i = 0; i < count; i++) {
      const clientId = u.uint();
      const clock = u.uint();
      let state: unknown = null;
      try {
        state = JSON.parse(u.string());
      } catch {
        state = null;
      }
      if (state && typeof state === "object") {
        const user = (state as { user?: { color?: unknown; name?: unknown; guest?: unknown } }).user;
        const color = user?.color;
        const safe = typeof color === "string" && colors.includes(color) ? color : colors[clientId % colors.length];
        const guest = user?.guest === true ? cleanGuestName(user.name) : null;
        state = { ...(state as object), user: guest ? { id: `p${clientId}`, name: guest, color: safe, guest: true } : { id: `p${clientId}`, name: "Someone", color: safe } };
      }
      rows.push([clientId, clock, JSON.stringify(state)]);
    }
    inner.uint(rows.length);
    for (const [clientId, clock, json] of rows) {
      inner.uint(clientId);
      inner.uint(clock);
      inner.string(json);
    }
  } catch {
    inner.uint(0);
  }
  const out = new Writer();
  out.string(address);
  out.uint(AWARENESS_MESSAGE);
  out.bytes(inner.done());
  return out.done();
}
