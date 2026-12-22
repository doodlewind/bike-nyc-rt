// Bundles the mirrored game with this adapter into a ThreeRT package: .threert/package
//   node tools/build.ts [--query "?ride=1"] [--dev]
import { build } from "../../ThreeRT-bike/node_modules/esbuild/lib/main.js";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const root = join(import.meta.dirname, ".."), code = join(root, "mirror/code"), out = join(root, ".threert/package");
const arg = (n: string) => { const i = process.argv.indexOf("--" + n); return i < 0 ? "" : process.argv[i + 1] ?? ""; };
const dev = process.argv.includes("--dev"), query = arg("query");
const page = readFileSync(join(root, "mirror/index.html"), "utf8");
const inline = [...page.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const files = inline.find(s => s.startsWith("globalThis.__fwFiles"))!;
const { edits } = await import("../src/edits.ts") as { edits: Record<string, [string, string][]> };
const common = { bundle: true, write: false, platform: "browser", target: "es2022", minify: !dev, logLevel: "error" } as const;

// Every worker as a function of its scope.
const names = readdirSync(code).filter(f => /worker-[\w-]{8}\.js$/.test(f) && !f.startsWith("core-opener"));
const hub = ["pack.js", "hub.js"].map(f => readFileSync(join(root, "src", f), "utf8")).join("\n");
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, "workers"), { recursive: true });
const repo = join(root, "../ThreeRT-bike");
const swap: Record<string, string> = { "places-C5NVotS2.js": "src/worker-pictures.js", "places-iCjTkDTu.js": "src/worker-gzip.js" };
const stand = { name: "stand-ins", setup(b: any) { b.onResolve({ filter: /places-(C5NVotS2|iCjTkDTu)\.js$/ }, (a: any) => ({ path: join(root, swap[a.path.split("/").pop()]) }));
  b.onLoad({ filter: /map-tops-worker/ }, (a: any) => { const s = readFileSync(a.path, "utf8"), was = "new Response(new Response(e).body.pipeThrough(new DecompressionStream(`gzip`)))";
    if (!s.includes(was)) throw Error("map-tops-worker changed"); return { contents: 'import{n as __gunzip}from"./places-iCjTkDTu.js";' + s.replace(was, "{arrayBuffer:()=>__gunzip(e)}") }; }); } };
// A bare `onmessage=` would replace the thread's own, which every worker on it shares.
const own = (s: string) => s.replace(/\.catch\(async (\w+)=>\{for\(let/, ".catch(async $1=>{console.error(\"worker: \"+$1+$1?.stack);for(let").replace(/,onmessage=(?=[\w(])/g, ",self.onmessage=");
await Promise.all(names.map(async f => {
  const r = await build({ ...common, entryPoints: [join(code, f)], format: "iife", nodePaths: [join(repo, "node_modules")], plugins: [stand], define: { "import.meta": '{"url":"https://bike.local/code/"}' } });
  writeFileSync(join(out, "workers", f), `function(self,postMessage,addEventListener,name){var WorkerGlobalScope=function(){};${own(r.outputFiles[0].text)}}`);
}));
const main = await build({
  ...common, entryPoints: [join(root, "src/main.ts")], format: "esm",
  define: { "import.meta": '{"url":"https://bike.local/code/"}' },
  nodePaths: [join(repo, "node_modules")],
  plugins: [{ name: "edits", setup(b) {
    b.onResolve({ filter: /places-iCjTkDTu\.js$/ }, () => ({ path: join(root, "src/page-gzip.js") }));
    // Exact edits of the published script; one that no longer fits stops the build.
    b.onLoad({ filter: /mirror\/code\/.*\.js$/ }, a => {
      const f = a.path.split("/").pop()!, list = edits[f]; if (!list) return;
      let s = readFileSync(a.path, "utf8");
      for (const [was, is] of list) { if (s.split(was).length !== 2) throw Error(f + ": " + s.split(was).length + " places for " + was.slice(0, 60)); s = s.replace(was, () => is); }
      return { contents: s };
    });
  } }, { name: "virtual", setup(b) {
    b.onResolve({ filter: /^virtual:/ }, a => ({ path: a.path, namespace: "v" }));
    b.onLoad({ filter: /.*/, namespace: "v" }, a => ({ contents: a.path === "virtual:hub" ? "export default " + JSON.stringify(hub)
      : files + (query ? `\ntry{Object.defineProperty(location,"search",{value:${JSON.stringify(query)},configurable:true})}catch(e){location.search=${JSON.stringify(query)}}` : "") }));
  } }],
});
writeFileSync(join(out, "game.js"), main.outputFiles[0].text);
// The page's markup and styles, without the drawn opening (a WebGL canvas in a worker).
const html = page.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<link rel="modulepreload"[^>]*>/g, "")
  .replace(/<div id="cover"[\s\S]*?<\/div>\s*<div id="loading"/, '<div id="cover" role="status"><span></span></div>\n<div id="loading"');
writeFileSync(join(out, "index.html"), html);
cpSync(join(root, "mirror/files"), join(out, "files"), { recursive: true });

const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex"), list: Record<string, { bytes: number; sha256: string }> = {};
for (const f of ["game.js", "index.html", ...["files", "workers"].flatMap(d => readdirSync(join(out, d)).map(f => d + "/" + f))]) { const b = readFileSync(join(out, f)); list[f] = { bytes: b.length, sha256: sha(b) }; }
const m = JSON.parse(readFileSync(join(root, "threert.json"), "utf8")), js = readFileSync(join(out, "game.js"), "utf8");
writeFileSync(join(out, "files.json"), JSON.stringify({ format: 1, name: m.name, id: m.id, version: m.version, build: m.build, renderer: m.renderer, entry: "game.js", html: "index.html",
  resolution: m.resolution, input: m.input, ...(m.hybrid && { hybrid: m.hybrid }), modules: { "game.js": { sha256: list["game.js"].sha256, length: js.length, edits: [] } }, files: list }, null, 1));
console.log("game.js", (js.length / 1e6).toFixed(1), "M chars, html", html.length, "files", Object.keys(list).length);
