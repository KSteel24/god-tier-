import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, statSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(mkdtempSync(path.join(tmpdir(), "nota-worker-")), "worker.mjs");
execFileSync("python3", ["-B", path.join(ROOT, "deploy/build-worker.py"), out], { stdio: "pipe" });
const worker = (await import(pathToFileURL(out).href)).default;
const get = (p, init) => worker.fetch(new Request("https://nota.example" + p, init));

const SHIPPED = ["index.html", "boot.js", "style.css", "app.js", "store.js", "cover-svg.js", "haptics.js", "sw.js",
  "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "maskable-512.png", "apple-touch-icon.png",
  "core/notes.js", "core/library.js", "core/cover.js", "core/ablage.js", "core/gesture.js", "core/remind.js",
  ...readdirSync(path.join(ROOT, "splash")).map((f) => "splash/" + f)];

test("jede ausgelieferte Datei kommt byteidentisch an, mit passendem Typ", async () => {
  for (const f of SHIPPED) {
    const r = await get("/" + f);
    assert.equal(r.status, 200, f);
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), readFileSync(path.join(ROOT, f)), f);
  }
  assert.match((await get("/app.js")).headers.get("content-type"), /^text\/javascript/);
  assert.match((await get("/manifest.webmanifest")).headers.get("content-type"), /^application\/manifest\+json/);
  assert.equal((await get("/icon-192.png")).headers.get("content-type"), "image/png");
});

test("Wurzel liefert index.html", async () => {
  const r = await get("/");
  assert.equal(r.status, 200);
  assert.match(await r.text(), /<title>Nota<\/title>/);
});

test("Entwicklungsdateien werden nie ausgeliefert", async () => {
  for (const p of ["/tests/e2e.mjs", "/deploy/build-worker.py", "/tools/make-icons.py", "/package.json", "/README.md", "/_headers"]) {
    assert.equal((await get(p)).status, 404, p);
  }
});

test("Sicherheits-Header auf jeder Antwort, auch bei 404 und 405", async () => {
  for (const r of [await get("/"), await get("/nope"), await get("/", { method: "POST" })]) {
    const csp = r.headers.get("content-security-policy");
    assert.match(csp, /default-src 'none'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|https?:/);
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.equal(r.headers.get("referrer-policy"), "no-referrer");
    assert.match(r.headers.get("strict-transport-security"), /max-age=\d+/);
    assert.match(r.headers.get("permissions-policy"), /camera=\(\)/);
  }
  assert.equal((await get("/", { method: "POST" })).status, 405);
});

test("alles mit no-cache, damit der Vorab-Cache des Service Workers nie Versionen mischt", async () => {
  for (const f of ["sw.js", "index.html", "app.js", "style.css", "core/notes.js", "icon-192.png"]) {
    assert.equal((await get("/" + f)).headers.get("cache-control"), "no-cache", f);
  }
});

test("Pfad-Tricks (.., kodiert, Doppel-Slash) liefern nichts Fremdes", async () => {
  for (const p of ["/../package.json", "/%2e%2e/package.json", "//index.html/../../etc/hosts", "/core/../package.json"]) {
    const r = await get(p);
    assert.ok([404, 200].includes(r.status), p);
    if (r.status === 200) assert.match(await r.text(), /<title>Nota<\/title>|^\s*\/\//, p);
  }
});

test("HEAD liefert Header ohne Körper", async () => {
  const r = await get("/", { method: "HEAD" });
  assert.equal(r.status, 200);
  assert.equal((await r.text()).length, 0);
});

test("Worker enthält genau die ausgelieferten Dateien", () => {
  const src = readFileSync(out, "utf8");
  const keys = [...src.matchAll(/"(\/[^"]+)": \{/g)].map((m) => m[1].slice(1)).sort();
  assert.deepEqual(keys, [...SHIPPED].sort());
  assert.ok(statSync(out).size < 900_000, "Worker-Datei bleibt klein genug für den Free-Plan");
  assert.ok(readdirSync(ROOT).includes("deploy"));
});

test("Bau in den App-Ordner nimmt die Ausgabedatei nicht selbst mit", () => {
  const self = path.join(ROOT, "worker.js");
  try {
    const build = () => execFileSync("python3", ["-B", path.join(ROOT, "deploy/build-worker.py"), self], { stdio: "pipe" });
    build();
    build(); // zweiter Bau: die Ausgabedatei liegt nun im Ordner
    const keys = [...readFileSync(self, "utf8").matchAll(/"(\/[^"]+)": \{/g)].map((m) => m[1].slice(1)).sort();
    assert.deepEqual(keys, [...SHIPPED].sort());
  } finally {
    rmSync(self, { force: true });
  }
});
