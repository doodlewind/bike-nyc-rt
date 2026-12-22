// Every file of the published package, as the client checks it: node tools/check-live.ts [folder-to-save-into]
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
const at = "https://threert.dev/bike-nyc/package/", save = process.argv[2];
const plan = Buffer.from(await (await fetch(at + "files.json")).arrayBuffer()), files = JSON.parse(plan.toString()).files, list = Object.keys(files); let bad = 0, bytes = 0;
const keep = (f: string, b: Buffer) => { if (save) { mkdirSync(dirname(join(save, f)), { recursive: true }); writeFileSync(join(save, f), b); } };
keep("files.json", plan);
await Promise.all(Array.from({ length: 12 }, async () => { for (let f; (f = list.pop()); ) {
  const r = await fetch(at + f, { redirect: "error" }), b = Buffer.from(await r.arrayBuffer()); bytes += b.length; keep(f, b);
  if (!r.ok || createHash("sha256").update(b).digest("hex") !== files[f].sha256) { bad++; console.log("BAD", r.status, f); }
} }));
console.log(Object.keys(files).length, "files", (bytes / 1e6).toFixed(1), "MB, bad:", bad); process.exit(bad ? 1 : 0);
