// Stands in for the game's picture module inside workers: the page decodes, a worker holds the pixels.
export const r = bytes => globalThis.__ask({ decode: bytes });
export const n = async (bytes, turned = false) => Object.assign(await globalThis.__ask({ decode: bytes, turned }), { close() {} });
export const t = () => {};
