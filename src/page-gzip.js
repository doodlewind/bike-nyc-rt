// The page's own streams inflate gzip natively; raw deflate they do not know.
import { inflateSync } from "fflate";
export const n = async (e, kind) => {
  if (kind === "deflate-raw") { const u = inflateSync(new Uint8Array(e)); return u.byteLength === u.buffer.byteLength ? u.buffer : u.slice().buffer; }
  return new Response(new Response(e).body.pipeThrough(new DecompressionStream(kind))).arrayBuffer();
};
export const t = async e => { const b = new Uint8Array(e, 0, 2); return b[0] === 31 && b[1] === 139 ? n(e, "gzip") : e; };
export const r = () => {};
