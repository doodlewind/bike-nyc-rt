// Puts .threert/package into an isolated ThreeRT library (THREERT_DATA) and opens it there.
//   node tools/stage.ts [--app /Applications/ThreeRT.app] [--seconds 40] [--shot name] [--drive '[[ms,{}]]']
import { createHash } from "node:crypto"; import { execFileSync } from "node:child_process";
import { existsSync, linkSync, copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"; import { join } from "node:path";
const root = join(import.meta.dirname, ".."), pkg = join(root, ".threert/package"), data = join(root, "stage/data"), support = join(data, "support");
const arg = (n: string, d = "") => { const i = process.argv.indexOf("--" + n); return i < 0 ? d : process.argv[i + 1] ?? ""; };
const repo = "local/bike-nyc-rt", raw = readFileSync(join(pkg, "files.json")), m = JSON.parse(raw.toString()), sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
mkdirSync(join(support, "Blobs"), { recursive: true }); mkdirSync(join(support, "packages"), { recursive: true });
let bytes = 0;
for (const [f, x] of Object.entries<any>(m.files)) { bytes += x.bytes; const to = join(support, "Blobs", x.sha256); if (!existsSync(to)) copyFileSync(join(pkg, f), to); }
writeFileSync(join(support, "packages", repo.replaceAll("/", "__") + ".files.json"), raw);
writeFileSync(join(support, "projects.json"), JSON.stringify([{ repo, name: m.name, summary: "Local stage", renderer: m.renderer, version: m.version, resolution: m.resolution, input: m.input, featured: false, bytes, package: "https://bike.invalid/pkg/", installedURL: "https://bike.invalid/pkg/files.json", installed: sha(raw) }]));
const app = arg("app", join(root, "../ThreeRT-bike/macos/build/ThreeRT.app")), seconds = Number(arg("seconds", "40")), state = join(root, "stage/state.json"), log = join(root, "stage/log.txt");
rmSync(state, { force: true }); rmSync(log, { force: true });
const env: Record<string, string> = { THREERT_DATA: data, THREERT_INSTALLED: "1", THREERT_NO_UPDATES: "1", THREERT_OPEN: "github.com/" + repo, THREERT_STATE: state, THREERT_DIAGNOSTIC: "1" };
if (arg("drive")) env.THREERT_DRIVE = arg("drive");
const exe = join(app, "Contents/MacOS/");
execFileSync("open", ["-n", ...(process.argv.includes("--back") ? ["-g"] : []), app, "--stdout", log, "--stderr", log, ...Object.entries(env).flatMap(([k, v]) => ["--env", k + "=" + v])]);
const end = Date.now() + seconds * 1000; let last = "", win = 0;
while (Date.now() < end) {
  await new Promise(r => setTimeout(r, 1000));
  try { const s = JSON.parse(readFileSync(state, "utf8")); const line = JSON.stringify({ screen: s.screen, presented: s.presented, drawn: s.drawn, failure: s.failure });
    win = Number(Object.values(s.windows ?? {})[0] ?? 0); if (line !== last) { last = line; } if (s.failure || s.notice) break; } catch {}
}
{ const s = existsSync(state) ? JSON.parse(readFileSync(state, "utf8")) : {}; console.log(JSON.stringify({ screen: s.screen, stage: s.stage, presented: s.presented, drawn: s.drawn, failure: s.failure, notice: s.notice, reasons: s.report?.reasons, windows: s.windows })); }
if (win) try { execFileSync("screencapture", ["-x", "-o", "-l" + win, join(root, "stage", arg("shot", "shot") + ".png")]); } catch (e) { console.log("no capture", String(e)); }
// Only the copy this script started: its environment names our data folder.
for (const line of execFileSync("ps", ["-axEww", "-o", "pid=,command="], { maxBuffer: 1 << 28 }).toString().split("\n")) if (line.includes(exe) && line.includes("THREERT_DATA=" + data)) { const pid = Number(line.trim().split(" ")[0]); if (pid !== process.pid && pid) try { process.kill(pid); } catch {} }
