// What the game asks of a browser and ThreeRT's page does not have.
import hub from "virtual:hub";
import "./pack.js";
const g = globalThis as any;
const THREADS = 6, IN_FLIGHT = 64;

// ---- Workers: many of the game's, on a few native threads
const NativeWorker = g.Worker;
const jobs = new Map<number, any>();
type Thread = { worker: any; load: number; has: Set<string>; out: number[]; later: [any, number][]; send(m: any): void };
const threads: Thread[] = [];
let flying = 0;
const room = (t: Thread, size: number) => t.out.length < IN_FLIGHT && (!flying || flying + size < 80e6);
const give = (t: Thread, m: any, size: number) => { t.worker.postMessage(m); t.out.push(size); flying += size; };
const codes = new Map<string, Promise<ArrayBuffer>>();
const codeOf = (job: string) => { let c = codes.get(job); if (!c) codes.set(job, c = fetch("./workers/" + job + ".js").then(r => { if (!r.ok) throw Error("no worker " + job); return r.arrayBuffer(); })); return c; };
let ids = 0, hubURL = "";
function thread() {
  if (threads.length < THREADS) {
    hubURL ||= URL.createObjectURL(new Blob([hub], { type: "text/javascript" }));
    // Native threads take 256 messages each and 128 MB between them: the rest wait here, copied as a browser would.
    const worker = new NativeWorker(hubURL), t: Thread = { worker, load: 0, has: new Set<string>(), out: [], later: [],
      send(m) { const size = g.__weigh(m); if (!t.later.length && room(t, size)) give(t, m, size); else t.later.push([structuredClone(m), size]); } };
    worker.onmessage = ({ data }: any) => {
      if (data.took) { for (const size of t.out.splice(0, data.took)) flying -= size; for (const o of threads) while (o.later.length && room(o, o.later[0][1])) { const [m, size] = o.later.shift()!; give(o, m, size); } return; }
      if (!data.ask) return jobs.get(data.id)?.hear(data);
      answer(data.what).then(value => t.send({ answer: data.ask, value }), e => t.send({ answer: data.ask, error: String(e) }));
    };
    worker.onerror = (e: any) => { console.error("worker thread: " + e.message); };
    threads.push(t); return t;
  }
  return threads.reduce((a, b) => b.load < a.load ? b : a);
}
class GameWorker extends EventTarget {
  onmessage: any = null; onerror: any = null; id = ++ids; at: any; job: string; early: any[] | null = [];
  constructor(url: string, how: any = {}) {
    super();
    this.job = String(url).split("/").pop()!.replace(/\.js.*$/, "");
    if (/^blob:/.test(url)) return;                         // the frame-gap watcher of ?prof
    if (/^core-opener-worker/.test(this.job)) { this.at = "page"; if (/^~/.test(how.name ?? "")) setTimeout(() => this.say("\0here")); return; }
    if (/^far-plain/.test(this.job)) { this.here(how.name ?? ""); return; }
    this.at = thread(); this.at.load++; jobs.set(this.id, this);
    const { at, job } = this;
    codeOf(job).then(code => {
      if (this.at !== at) return;
      at.send({ id: this.id, start: job, name: how.name ?? "", ...(!at.has.has(job) && { code }) });
      at.has.add(job);
      for (const data of this.early!) at.send(this.pack(data));
      this.early = null;
    }).catch(e => this.hear({ error: String(e) }));
  }
  // Draws with a real canvas, once, while the city loads: on the page.
  scope: any = null;
  here(name: string) {
    this.at = "here";
    codeOf(this.job).then(code => {
      if (!this.at) return;
      // Own properties: a plain assignment would reach the window's setters, which all scopes share.
      const self: any = Object.create(g), own = (k: string, value: any) => Object.defineProperty(self, k, { value, writable: true, configurable: true });
      own("self", self); own("name", name); own("onmessage", null); own("location", undefined);
      own("postMessage", (data: any) => setTimeout(() => this.at && this.say(data)));
      this.scope = self;
      (0, eval)("(" + new TextDecoder().decode(code) + ")")(self, self.postMessage, () => {}, name);
      for (const data of this.early!) this.tell(data);
      this.early = null;
    }).catch(e => this.hear({ error: String(e) + e?.stack }));
  }
  pack(data: any) { const { value, all } = g.__join(data); return { id: this.id, data: value, all }; }
  tell(data: any) {
    setTimeout(async () => { try { if (this.at) await this.scope.onmessage?.({ data }); } catch (e: any) { this.hear({ error: e + "\n" + e?.stack }); } });
  }
  say(data: any) { const e: any = new MessageEvent("message", { data }); this.onmessage?.(e); this.dispatchEvent(e); }
  hear(m: any) {
    if (m.error === undefined) return this.say(g.__part(m.data, m.all));
    console.error("worker " + this.job + ": " + m.error);
    const e: any = new ErrorEvent("error", { message: m.error }); this.onerror?.(e);
  }
  postMessage(data: any) {
    if (this.at === "page") open(data).then(m => this.at && this.say(m));
    else if (this.early) this.early.push(data);
    else if (this.at === "here") this.tell(data);
    else this.at?.send(this.pack(data));
  }
  terminate() {
    if (this.at && typeof this.at !== "string") { this.at.load--; this.at.send({ id: this.id, end: 1 }); jobs.delete(this.id); }
    this.at = null;
  }
}
g.Worker = GameWorker;

// ---- Pictures: decoded by the system, on the page.
const how = (turned: boolean) => ({ imageOrientation: turned ? "flipY" : "none", premultiplyAlpha: "none", colorSpaceConversion: "none" }) as any;
const decode = (bytes: any, turned: boolean) => createImageBitmap(new Blob([bytes], { type: "image/avif" }), how(turned));
async function answer({ decode: bytes, turned }: any) {
  const picture = await decode(bytes, turned), { width, height } = picture;
  const c = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })!;
  c.globalCompositeOperation = "copy"; c.drawImage(picture, 0, 0); picture.close();
  return { data: c.getImageData(0, 0, width, height).data, width, height };
}
async function open({ id, bytes, turned }: any) {
  try { return { id, picture: await decode(bytes, turned) }; } catch (e) { return { id, error: String(e) }; }
}

// ---- Sound: the game's only shaper is the soft limit after its compressor; the signal passes as it is.
const audio = g.AudioContext?.prototype;
if (audio && !audio.createWaveShaper) audio.createWaveShaper = function () { return Object.assign(this.createGain(), { curve: null, oversample: "none" }); };

console.log("bike: page " + JSON.stringify({ w: innerWidth, h: innerHeight, ratio: devicePixelRatio, gpu: !!navigator.gpu,
  gz: typeof DecompressionStream, off: typeof OffscreenCanvas, clone: typeof structuredClone, font: typeof g.FontFace, audio: typeof g.AudioContext }));
