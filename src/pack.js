// On the page and on every thread.
(function (g) {
  // A message carries a limited number of buffers: beyond that they travel as one and are parted on arrival.
  const MOST = 400;
  g.__join = value => {
    const seen = new Map(); let size = 0;
    const look = v => { const b = ArrayBuffer.isView(v) ? v.buffer : v instanceof ArrayBuffer ? v : null;
      if (b) { if (!seen.has(b)) { seen.set(b, size); size += (b.byteLength + 7) & ~7; } }
      else if (v && typeof v === "object") for (const k in v) look(v[k]); };
    look(value); if (seen.size <= MOST) return { value };
    const all = new Uint8Array(size); for (const [b, at] of seen) all.set(new Uint8Array(b), at);
    const swap = v => { if (ArrayBuffer.isView(v)) return { $k: Object.prototype.toString.call(v).slice(8, -1), a: seen.get(v.buffer), n: v.buffer.byteLength, o: v.byteOffset, l: v.length ?? v.byteLength };
      if (v instanceof ArrayBuffer) return { $k: "", a: seen.get(v), n: v.byteLength };
      if (Array.isArray(v)) return v.map(swap); if (v && typeof v === "object") { const o = {}; for (const k in v) o[k] = swap(v[k]); return o; } return v; };
    return { value: swap(value), all: all.buffer };
  };
  g.__weigh = value => {
    const seen = new Set(); let size = 4096;
    const look = v => { const b = ArrayBuffer.isView(v) ? v.buffer : v instanceof ArrayBuffer ? v : null;
      if (b) { if (!seen.has(b)) { seen.add(b); size += b.byteLength; } } else if (v && typeof v === "object") for (const k in v) look(v[k]); };
    look(value); return size;
  };
  g.__part = (value, all) => {
    if (!all) return value; const made = new Map(), of = (a, n) => { const key = a + ':' + n; let b = made.get(key); if (!b) made.set(key, b = all.slice(a, a + n)); return b; };
    const swap = v => { if (Array.isArray(v)) return v.map(swap); if (!v || typeof v !== "object" || ArrayBuffer.isView(v) || v instanceof ArrayBuffer) return v;
      if (v.$k !== undefined) return v.$k ? new g[v.$k](of(v.a, v.n), v.o, v.l) : of(v.a, v.n);
      const o = {}; for (const k in v) o[k] = swap(v[k]); return o; };
    return swap(value);
  };
})(globalThis);
