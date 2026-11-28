// Eigene Rigid-Body-Physik für flache Steine: konvexe Vielecke, Stoß über SAT mit Kantenabschnitt, Impulslöser mit Reibung,
// gespeicherte Impulse (Warmstart) und Schlaf. Reine Rechnung, kein DOM. Einheiten: Pixel und Sekunden, y zeigt nach unten.
// Aufbau nach dem bewährten Muster von Box2D (Lite), verallgemeinert auf beliebige konvexe Vielecke.

export const SLOP = 0.5;            // erlaubte Eindringtiefe in px, verhindert Zittern
export const BIAS = 0.2;            // Anteil der Eindringtiefe, der je Schritt korrigiert wird
export const MAX_BIAS_SPEED = 120;  // px/s, begrenzt das Herausdrücken
const SLEEP_V = 5, SLEEP_W = 0.1, SLEEP_T = 0.5, WAKE_SPEED = 25;
const GROUP_V = 8, GROUP_W = 0.45, GROUP_T = 0.7;   // der ganze Verbund ruht, wenn alle wachen Körper unter dieser Schwelle liegen

let nextId = 1;

/** Fläche, Schwerpunkt und Trägheit eines konvexen Vielecks (gegen den Uhrzeigersinn, mathematisch). */
export function massProps(verts, density = 1) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < verts.length; i++) {
    const p = verts[i], q = verts[(i + 1) % verts.length], cr = p.x * q.y - q.x * p.y;
    a += cr; cx += (p.x + q.x) * cr; cy += (p.y + q.y) * cr;
  }
  a *= 0.5; cx /= 6 * a; cy /= 6 * a;
  const c = verts.map((v) => ({ x: v.x - cx, y: v.y - cy }));
  let I = 0;
  for (let i = 0; i < c.length; i++) {
    const p = c[i], q = c[(i + 1) % c.length], cr = p.x * q.y - q.x * p.y;
    I += cr * (p.x * p.x + p.x * q.x + q.x * q.x + p.y * p.y + p.y * q.y + q.y * q.y);
  }
  return { area: a, centroid: { x: cx, y: cy }, verts: c, inertia: Math.abs(I / 12) * density, mass: Math.abs(a) * density };
}

/** Neuer Körper. verts gegen den Uhrzeigersinn, werden um den Schwerpunkt verschoben; (x, y) ist danach der Schwerpunkt. */
export function createBody({ verts, x = 0, y = 0, angle = 0, density = 1, isStatic = false, friction = 0.8, data = null }) {
  const m = massProps(verts, density);
  const b = {
    id: nextId++, verts: m.verts, x, y, angle, vx: 0, vy: 0, w: 0, isStatic, friction, data,
    mass: m.mass, inertia: m.inertia, invMass: isStatic ? 0 : 1 / m.mass, invInertia: isStatic ? 0 : 1 / m.inertia,
    radius: Math.max(...m.verts.map((v) => Math.hypot(v.x, v.y))), asleep: false, sleepTime: 0, wv: [], wn: [],
  };
  refresh(b);
  return b;
}

/** Weltkoordinaten und Kantennormalen (nach außen) neu berechnen. */
export function refresh(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle), n = b.verts.length;
  b.wv = b.verts.map((v) => ({ x: b.x + c * v.x - s * v.y, y: b.y + s * v.x + c * v.y }));
  b.wn = b.wv.map((p, i) => { const q = b.wv[(i + 1) % n], ex = q.x - p.x, ey = q.y - p.y, l = Math.hypot(ex, ey) || 1; return { x: ey / l, y: -ex / l }; });
}

function maxSeparation(A, B) {
  let best = -Infinity, edge = 0;
  for (let i = 0; i < A.wv.length; i++) {
    const n = A.wn[i], v = A.wv[i];
    let s = Infinity;
    for (const p of B.wv) { const d = n.x * (p.x - v.x) + n.y * (p.y - v.y); if (d < s) s = d; }
    if (s > best) { best = s; edge = i; }
  }
  return { sep: best, edge };
}

function clip(p0, p1, nx, ny, off) {   // behält Punkte mit dot(n, p) - off >= 0
  const out = [], d0 = nx * p0.x + ny * p0.y - off, d1 = nx * p1.x + ny * p1.y - off;
  if (d0 >= 0) out.push(p0);
  if (d1 >= 0) out.push(p1);
  if (d0 * d1 < 0) { const t = d0 / (d0 - d1); out.push({ x: p0.x + t * (p1.x - p0.x), y: p0.y + t * (p1.y - p0.y), cut: true }); }
  return out;
}

/** Berührung zweier Körper. Gibt null oder { normal (von A nach B), points: [{ x, y, sep, id }] } zurück. */
export function collide(A, B) {
  const sa = maxSeparation(A, B);
  if (sa.sep > 0) return null;
  const sb = maxSeparation(B, A);
  if (sb.sep > 0) return null;
  const flip = sb.sep > sa.sep + 1e-4;
  const ref = flip ? B : A, inc = flip ? A : B, edge = flip ? sb.edge : sa.edge;
  const n = ref.wn[edge], nr = ref.wv.length, ni = inc.wv.length;
  let j = 0, minDot = Infinity;   // Kante des anderen Körpers, die am stärksten gegenläufig steht
  for (let i = 0; i < ni; i++) { const d = n.x * inc.wn[i].x + n.y * inc.wn[i].y; if (d < minDot) { minDot = d; j = i; } }
  const v1 = ref.wv[edge], v2 = ref.wv[(edge + 1) % nr];
  let tx = v2.x - v1.x, ty = v2.y - v1.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
  let pts = [inc.wv[j], inc.wv[(j + 1) % ni]];
  pts = clip(pts[0], pts[1], tx, ty, tx * v1.x + ty * v1.y);
  if (pts.length < 2) return null;
  pts = clip(pts[0], pts[1], -tx, -ty, -(tx * v2.x + ty * v2.y));
  if (pts.length < 2) return null;
  const points = [];
  pts.forEach((p, k) => {
    const sep = n.x * (p.x - v1.x) + n.y * (p.y - v1.y);
    if (sep <= 0) points.push({ x: p.x - n.x * sep * 0.5, y: p.y - n.y * sep * 0.5, sep, id: (flip ? 1000 : 0) + edge * 100 + j * 10 + k });
  });
  if (!points.length) return null;
  return { normal: flip ? { x: -n.x, y: -n.y } : { x: n.x, y: n.y }, points };
}

/** Welt mit Körpern. Schritte fest in dt Sekunden, damit alles wiederholbar ist. */
export function createWorld({ gravity = 1500, iterations = 14, linearDamping = 0.35, angularDamping = 0.9 } = {}) {
  const bodies = [], arbiters = new Map();
  const listeners = { impact: [] };
  let time = 0, calmTime = 0;

  const key = (a, b) => (a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`);
  const inv = (b) => (b.asleep ? 0 : b.invMass);
  const invI = (b) => (b.asleep ? 0 : b.invInertia);

  function wake(b) { if (!b.isStatic) { b.asleep = false; b.sleepTime = 0; } }

  function step(dt) {
    time += dt;
    const next = new Map(), list = [];
    // 1. Berührungen suchen und gespeicherte Impulse übernehmen
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i], b = bodies[j];
      if (a.isStatic && b.isStatic) continue;
      if (a.asleep && b.asleep) continue;
      if (a.asleep && b.isStatic) continue;
      if (b.asleep && a.isStatic) continue;
      const dx = a.x - b.x, dy = a.y - b.y, rr = a.radius + b.radius;
      if (dx * dx + dy * dy > rr * rr) continue;
      const m = collide(a, b);
      if (!m) continue;
      const k = key(a, b), old = arbiters.get(k);
      // trifft ein bewegter Körper einen schlafenden, wacht dieser auf
      const speedOf = (o) => Math.hypot(o.vx, o.vy) + Math.abs(o.w) * o.radius;
      if (a.asleep && !b.asleep && speedOf(b) > WAKE_SPEED) wake(a);
      if (b.asleep && !a.asleep && speedOf(a) > WAKE_SPEED) wake(b);
      const arb = { a, b, normal: m.normal, contacts: m.points.map((p) => {
        const prev = old?.contacts.find((c) => c.id === p.id);
        return { ...p, pn: prev ? prev.pn : 0, pt: prev ? prev.pt : 0, isNew: !old };
      }), friction: Math.sqrt(a.friction * b.friction), isNew: !old };
      next.set(k, arb); list.push(arb);
    }
    arbiters.clear(); for (const [k, v] of next) arbiters.set(k, v);

    // 2. Kräfte
    for (const b of bodies) {
      if (b.isStatic || b.asleep) continue;
      b.vy += gravity * dt;
      b.vx /= 1 + dt * linearDamping; b.vy /= 1 + dt * linearDamping; b.w /= 1 + dt * angularDamping;
    }

    // 3. Vorbereitung und Warmstart
    const invDt = 1 / dt;
    for (const arb of list) {
      const { a, b, normal: n } = arb, tx = -n.y, ty = n.x;
      for (const c of arb.contacts) {
        c.rax = c.x - a.x; c.ray = c.y - a.y; c.rbx = c.x - b.x; c.rby = c.y - b.y;
        const rnA = c.rax * n.y - c.ray * n.x, rnB = c.rbx * n.y - c.rby * n.x, rtA = c.rax * ty - c.ray * tx, rtB = c.rbx * ty - c.rby * tx;
        const kn = inv(a) + inv(b) + invI(a) * rnA * rnA + invI(b) * rnB * rnB, kt = inv(a) + inv(b) + invI(a) * rtA * rtA + invI(b) * rtB * rtB;
        c.massN = kn > 0 ? 1 / kn : 0; c.massT = kt > 0 ? 1 / kt : 0;
        c.bias = Math.min(MAX_BIAS_SPEED, BIAS * invDt * Math.max(0, -c.sep - SLOP));
        const dvx = (b.vx - b.w * c.rby) - (a.vx - a.w * c.ray), dvy = (b.vy + b.w * c.rbx) - (a.vy + a.w * c.rax);
        c.approach = -(dvx * n.x + dvy * n.y);
        const px = c.pn * n.x + c.pt * tx, py = c.pn * n.y + c.pt * ty;   // Warmstart
        a.vx -= inv(a) * px; a.vy -= inv(a) * py; a.w -= invI(a) * (c.rax * py - c.ray * px);
        b.vx += inv(b) * px; b.vy += inv(b) * py; b.w += invI(b) * (c.rbx * py - c.rby * px);
      }
    }

    // 4. Iterationen: erst Reibung, dann Druck
    for (let it = 0; it < iterations; it++) for (const arb of list) {
      const { a, b, normal: n } = arb, tx = -n.y, ty = n.x;
      for (const c of arb.contacts) {
        let dvx = (b.vx - b.w * c.rby) - (a.vx - a.w * c.ray), dvy = (b.vy + b.w * c.rbx) - (a.vy + a.w * c.rax);
        const vt = dvx * tx + dvy * ty;
        let dpt = c.massT * -vt;
        const maxPt = arb.friction * c.pn, old = c.pt;
        c.pt = Math.max(-maxPt, Math.min(maxPt, old + dpt)); dpt = c.pt - old;
        let px = dpt * tx, py = dpt * ty;
        a.vx -= inv(a) * px; a.vy -= inv(a) * py; a.w -= invI(a) * (c.rax * py - c.ray * px);
        b.vx += inv(b) * px; b.vy += inv(b) * py; b.w += invI(b) * (c.rbx * py - c.rby * px);
        dvx = (b.vx - b.w * c.rby) - (a.vx - a.w * c.ray); dvy = (b.vy + b.w * c.rbx) - (a.vy + a.w * c.rax);
        const vn = dvx * n.x + dvy * n.y;
        let dpn = c.massN * (-vn + c.bias);
        const oldN = c.pn; c.pn = Math.max(oldN + dpn, 0); dpn = c.pn - oldN;
        px = dpn * n.x; py = dpn * n.y;
        a.vx -= inv(a) * px; a.vy -= inv(a) * py; a.w -= invI(a) * (c.rax * py - c.ray * px);
        b.vx += inv(b) * px; b.vy += inv(b) * py; b.w += invI(b) * (c.rbx * py - c.rby * px);
      }
    }

    // 5. Aufprall melden (nur beim ersten Kontakt)
    for (const arb of list) if (arb.isNew) {
      const hit = arb.contacts.reduce((m, c) => (c.approach > m.approach ? c : m), arb.contacts[0]);
      if (hit.approach > 30) for (const f of listeners.impact) f({ a: arb.a, b: arb.b, x: hit.x, y: hit.y, speed: hit.approach, impulse: arb.contacts.reduce((s, c) => s + c.pn, 0) });
    }

    // 6. Bewegen
    for (const b of bodies) {
      if (b.isStatic || b.asleep) continue;
      b.x += b.vx * dt; b.y += b.vy * dt; b.angle += b.w * dt;
      refresh(b);
      if (b.vx * b.vx + b.vy * b.vy < SLEEP_V * SLEEP_V && Math.abs(b.w) < SLEEP_W) { b.sleepTime += dt; if (b.sleepTime > SLEEP_T) { b.asleep = true; b.vx = b.vy = b.w = 0; } } else b.sleepTime = 0;
    }
    // Ruhe im Verbund: schaukelt ein ganzer Turm nur noch ganz leise, schläft er gemeinsam ein (sonst hielte sich das Zittern ewig)
    const awake = bodies.filter((b) => !b.isStatic && !b.asleep);
    if (awake.length && awake.every((b) => b.vx * b.vx + b.vy * b.vy < GROUP_V * GROUP_V && Math.abs(b.w) < GROUP_W)) {
      calmTime += dt;
      if (calmTime > GROUP_T) { for (const b of awake) { b.asleep = true; b.vx = b.vy = b.w = 0; } calmTime = 0; }
    } else calmTime = 0;
  }

  return {
    bodies, arbiters, get time() { return time; },
    add(b) { bodies.push(b); return b; },
    remove(b) { const i = bodies.indexOf(b); if (i >= 0) bodies.splice(i, 1); for (const k of [...arbiters.keys()]) if (k.split(':').includes(String(b.id))) arbiters.delete(k); },
    step, wake,
    on(ev, f) { listeners[ev].push(f); },
    /** Läuft ohne Bild, bis alles schläft oder die Zeit abläuft. Gibt die Sekunden zurück. */
    settle(dt = 1 / 120, maxSeconds = 20) {
      let t = 0;
      while (t < maxSeconds && bodies.some((b) => !b.isStatic && !b.asleep)) { step(dt); t += dt; }
      return t;
    },
  };
}
