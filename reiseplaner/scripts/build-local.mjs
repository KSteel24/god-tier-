// Baut die statische iPhone-Version (alles auf dem Gerät) nach dist-local/.
// Die Server-Teile (API-Routen, Proxy, serverseitiges Manifest) gehören nicht in einen statischen Export,
// deshalb wird in einem Arbeitsordner ohne sie gebaut. Die Quellen im Projekt bleiben unverändert.
import { cpSync, existsSync, mkdirSync, rmSync, symlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const work = join(root, ".local-build");
const out = join(root, "dist-local");

rmSync(work, { recursive: true, force: true });
mkdirSync(work);
const skip = new Set([join(root, "src/app/api"), join(root, "src/proxy.ts"), join(root, "src/app/manifest.ts")]);
cpSync(join(root, "src"), join(work, "src"), { recursive: true, filter: (p) => !skip.has(p) });
cpSync(join(root, "public"), join(work, "public"), { recursive: true });
for (const f of ["package.json", "tsconfig.json", "postcss.config.mjs", "next.config.ts"]) cpSync(join(root, f), join(work, f));
symlinkSync(join(root, "node_modules"), join(work, "node_modules"), "dir");

const r = spawnSync("npx", ["next", "build"], {
  cwd: work, stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_MODE: "local",
    // Optionaler Unterpfad, z. B. BASE_PATH=/god-tier- für GitHub Pages.
    NEXT_PUBLIC_BASE: process.env.BASE_PATH ?? "", NEXT_TELEMETRY_DISABLED: "1" },
});
if (r.status !== 0) process.exit(r.status ?? 1);
if (!existsSync(join(work, "out/index.html"))) { console.error("Export fehlt: out/index.html"); process.exit(1); }
rmSync(out, { recursive: true, force: true });
cpSync(join(work, "out"), out, { recursive: true });
rmSync(work, { recursive: true, force: true });
console.log("Fertig: dist-local/ (statisch, ohne Server)");
