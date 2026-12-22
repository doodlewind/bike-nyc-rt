// One native thread that plays host to several of the game's workers.
// Each gets a scope of its own; messages carry the scope's id.
(function (g) {
  const scopes = new Map(), scripts = new Map();
  if (!g.TextDecoder) g.TextDecoder = class { decode(v) {
    if (!v) return "";
    const b = v instanceof ArrayBuffer ? new Uint8Array(v) : new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
    let out = "", part = [];
    for (let i = 0; i < b.length;) {
      let c = b[i++];
      if (c >= 0xf0) c = (c & 7) << 18 | (b[i++] & 63) << 12 | (b[i++] & 63) << 6 | b[i++] & 63;
      else if (c >= 0xe0) c = (c & 15) << 12 | (b[i++] & 63) << 6 | b[i++] & 63;
      else if (c >= 0xc0) c = (c & 31) << 6 | b[i++] & 63;
      if (c > 0xffff) { c -= 0x10000; part.push(0xd800 + (c >> 10), 0xdc00 + (c & 1023)); } else part.push(c);
      if (part.length > 8000) { out += String.fromCharCode.apply(null, part); part = []; }
    }
    return out + String.fromCharCode.apply(null, part);
  } };
  g.navigator ||= { hardwareConcurrency: 8, userAgent: "ThreeRT", maxTouchPoints: 0 };
  g.atob ||= text => {
    const at = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", of = new Uint8Array(128); for (let i = 0; i < 64; i++) of[at.charCodeAt(i)] = i;
    text = String(text).replace(/[\s=]/g, ""); const parts = []; let part = [], n = 0, bits = 0;
    for (let i = 0; i < text.length; i++) { n = n << 6 | of[text.charCodeAt(i)]; bits += 6; if (bits >= 8) { bits -= 8; part.push(n >> bits & 255); if (part.length > 8000) { parts.push(String.fromCharCode.apply(null, part)); part = []; } } }
    return parts.join("") + String.fromCharCode.apply(null, part);
  };
  g.EventTarget ||= class EventTarget {
    #on = new Map();
    addEventListener(t, f, o) { let l = this.#on.get(t); if (!l) this.#on.set(t, l = new Map()); l.set(f, !!(o && o.once)); }
    removeEventListener(t, f) { this.#on.get(t)?.delete(f); }
    dispatchEvent(e) { for (const [f, once] of [...this.#on.get(e.type) ?? []]) { if (once) this.removeEventListener(e.type, f); typeof f === "function" ? f.call(this, e) : f.handleEvent(e); } return true; }
  };
  // Only used to let the thread hear its next message.
  g.MessageChannel ||= class MessageChannel { constructor() { const a = this.port1 = { onmessage: null }, b = this.port2 = { onmessage: null }, to = p => data => { g.setTimeout(() => p.onmessage && p.onmessage({ data }), 0); }; a.postMessage = to(b); b.postMessage = to(a); } };
  g.Event ||= class Event { constructor(type, o) { this.type = type; Object.assign(this, o); } };
  // The part of a 2D canvas the game's workers use: cut out a piece of a picture, scale it, read it.
  g.OffscreenCanvas = class OffscreenCanvas {
    constructor(w, h) { this.width = w; this.height = h; }
    getContext(kind) {
      if (kind !== "2d") return null;
      const canvas = this; let flip = false, data = null, w = 0;
      return {
        canvas, setTransform(a, b, c, d) { flip = d < 0; },
        drawImage(p, sx, sy, sw, sh, dx, dy, dw, dh) {
          if (dx || dy || dw !== canvas.width || dh !== canvas.height) throw Error("only whole canvases are drawn");
          w = dw; data = new Uint8ClampedArray(dw * dh * 4);
          const from = p.data, W = p.width, H = p.height, kx = sw / dw, ky = sh / dh;
          if (kx === 1 && ky === 1 && sx === Math.floor(sx) && sy === Math.floor(sy)) {
            for (let y = 0; y < dh; y++) data.set(from.subarray(((sy + y) * W + sx) * 4, ((sy + y) * W + sx + dw) * 4), (flip ? dh - 1 - y : y) * dw * 4);
            return;
          }
          // Columns' shares: an average over what a pixel covers, or a line between two when enlarging.
          const axis = (n, k, s, size, most) => Array.from({ length: n }, (_, i) => {
            const mid = s + (i + .5) * k, r = Math.max(k / 2, .5), a = mid - r, b = mid + r, at = [], by = []; let sum = 0;
            for (let j = Math.floor(a); j < b; j++) { const c = Math.min(b, j + 1) - Math.max(a, j); if (c > 1e-6) { at.push(Math.max(s, Math.min(most - 1, j)) | 0); by.push(c); sum += c; } }
            return { at, by: by.map(x => x / sum) };
          });
          const X = axis(dw, kx, sx, W, Math.min(W, sx + sw)), Y = axis(dh, ky, sy, H, Math.min(H, sy + sh)), row = new Float32Array(dw * 4);
          const lines = new Map();
          const line = y => { let l = lines.get(y); if (l) return l; if (lines.size > 8 + 2 * ky) lines.clear();
            l = new Float32Array(dw * 4);
            for (let x = 0, o = 0; x < dw; x++, o += 4) { const { at, by } = X[x]; for (let i = 0; i < at.length; i++) { const f = (y * W + at[i]) * 4, b = by[i]; l[o] += from[f] * b; l[o + 1] += from[f + 1] * b; l[o + 2] += from[f + 2] * b; l[o + 3] += from[f + 3] * b; } }
            lines.set(y, l); return l; };
          for (let y = 0; y < dh; y++) {
            row.fill(0); const { at, by } = Y[y];
            for (let i = 0; i < at.length; i++) { const l = line(at[i]), b = by[i]; for (let x = 0; x < row.length; x++) row[x] += l[x] * b; }
            data.set(row, (flip ? dh - 1 - y : y) * dw * 4);
          }
        },
        getImageData(x, y, a, b) { return { data: data.slice(), width: a, height: b }; },
      };
    }
  };
  const raw = g.postMessage, asked = new Map(); let asks = 0;
  g.__ask = what => new Promise((yes, no) => { asked.set(++asks, { yes, no }); raw({ ask: asks, what }); });
  let took = 0;
  g.onmessage = ({ data: m }) => {
    // Told in handfuls; a thread's last few are told when it has nothing else to do.
    if (++took >= 16) { raw({ took }); took = 0; } else if (took === 1) g.setTimeout(() => { if (took) { raw({ took }); took = 0; } }, 1);
    try {
      if (m.answer) {
        const a = asked.get(m.answer); asked.delete(m.answer);
        if (m.error !== undefined) a.no(Error(m.error)); else a.yes(m.value);
      } else if (m.start) {
        const self = Object.create(g);
        for (const k of ["self", "name", "onmessage", "addEventListener", "removeEventListener", "close", "postMessage"]) Object.defineProperty(self, k, { value: null, writable: true, configurable: true });
        self.self = self; self.name = m.name || "";
        const heard = new Set();
        self.addEventListener = (t, f) => { if (t === "message") heard.add(f); };
        self.removeEventListener = (t, f) => heard.delete(f);
        self.close = () => scopes.delete(m.id);
        self.postMessage = data => { if (scopes.has(m.id)) { const { value, all } = g.__join(data); raw({ id: m.id, data: value, all }); } };
        scopes.set(m.id, { self, heard });
        // A script comes once to a thread, as ASCII bytes.
        if (m.code) scripts.set(m.start, (0, eval)("(" + new g.TextDecoder().decode(m.code) + ")"));
        const run = scripts.get(m.start);
        if (!run) throw Error("no worker " + m.start);
        run(self, self.postMessage, self.addEventListener, self.name);
      } else if (m.end) scopes.delete(m.id);
      else {
        const s = scopes.get(m.id); if (!s) return;
        let stopped = false; const stop = () => { stopped = true; };
        const event = { type: "message", data: g.__part(m.data, m.all), target: s.self, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation: stop };
        // The game's listeners come before its onmessage and may keep a message for themselves.
        for (const f of [...s.heard]) { f(event); if (stopped) return; }
        const back = s.self.onmessage && s.self.onmessage(event);
        if (back && back.catch) back.catch(e => raw({ id: m.id, error: String(e && e.message || e) + "\n" + (e && e.stack || "") }));
      }
    } catch (e) { raw({ id: m.id, error: String(e && e.message || e) + "\n" + (e && e.stack || "") }); }
  };
})(globalThis);
