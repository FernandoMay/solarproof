// Minimal Borsh encoding for Anchor instruction args (no external dep).

export class BorshWriter {
  private chunks: Uint8Array[] = [];
  private len = 0;

  u8(v: number) { return this.push(new Uint8Array([v & 0xff])); }
  bool(v: boolean) { return this.u8(v ? 1 : 0); }
  u16(v: number) { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v, true); return this.push(b); }
  u32(v: number) { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v, true); return this.push(b); }
  u64(v: bigint | number) { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(v), true); return this.push(b); }
  i64(v: bigint | number) { const b = new Uint8Array(8); new DataView(b.buffer).setBigInt64(0, BigInt(v), true); return this.push(b); }

  bytes(v: Uint8Array) { return this.push(v); }

  string(v: string) {
    const enc = new TextEncoder().encode(v);
    this.u32(enc.length);
    return this.push(enc);
  }

  /** Option<T>: 0x00 none, 0x01 + value some */
  optionU64(v: bigint | number | null | undefined) {
    if (v === null || v === undefined) return this.u8(0);
    this.u8(1); return this.u64(v);
  }
  optionI64(v: bigint | number | null | undefined) {
    if (v === null || v === undefined) return this.u8(0);
    this.u8(1); return this.i64(v);
  }

  private push(b: Uint8Array) { this.chunks.push(b); this.len += b.length; return this; }

  finish(): Uint8Array {
    const out = new Uint8Array(this.len);
    let off = 0;
    for (const c of this.chunks) { out.set(c, off); off += c.length; }
    return out;
  }
}
