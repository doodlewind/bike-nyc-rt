import { gunzipSync } from "fflate";
const buffer = u => u.byteLength === u.buffer.byteLength ? u.buffer : u.slice().buffer;
const bytes = e => e instanceof ArrayBuffer ? new Uint8Array(e) : new Uint8Array(e.buffer, e.byteOffset, e.byteLength);
export const n = async e => buffer(gunzipSync(bytes(e)));
export const t = async e => { const b = bytes(e); return b[0] === 31 && b[1] === 139 ? buffer(gunzipSync(b)) : e; };
export const r = () => {};
