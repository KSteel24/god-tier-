function createLimiter({ max, windowMs, now = Date.now } = {}) {
  if (!Number.isInteger(max) || max < 1 || typeof windowMs !== "number" || !(windowMs > 0)) throw new RangeError("ungueltige Parameter");
  const hits = new Map();
  const prune = (key, t) => { const a = (hits.get(key) || []).filter((x) => x > t - windowMs); if (a.length) hits.set(key, a); else hits.delete(key); return a; };
  return {
    check(key) {
      const t = now(); const a = prune(key, t);
      if (a.length >= max) return { allowed: false, remaining: 0, retryAfterMs: a[0] + windowMs - t };
      a.push(t); hits.set(key, a);
      return { allowed: true, remaining: max - a.length, retryAfterMs: 0 };
    },
    size() { const t = now(); for (const k of [...hits.keys()]) prune(k, t); return hits.size; },
  };
}
module.exports = { createLimiter };
