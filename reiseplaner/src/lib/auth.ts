import { createHash, timingSafeEqual } from "node:crypto";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Zeitkonstanter Vergleich über SHA-256-Digests (gleiche Länge, kein Längenleck). */
export function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(digest(a), digest(b));
}

/** `Authorization: Bearer <Token>`; ein leeres Server-Token ist nie gültig. */
export function checkBearer(header: string | null, token: string): boolean {
  if (!header || !token) return false;
  const m = /^Bearer (.+)$/i.exec(header.trim());
  return m !== null && safeEqual(m[1], token);
}

/** `Authorization: Basic base64(user:pass)`; der Benutzername wird ignoriert. */
export function checkBasic(header: string | null, password: string): boolean {
  if (!header || !password) return false;
  const m = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(header.trim());
  if (!m) return false;
  let decoded: string;
  try {
    decoded = Buffer.from(m[1], "base64").toString("utf8");
  } catch {
    return false;
  }
  const i = decoded.indexOf(":");
  return i >= 0 && safeEqual(decoded.slice(i + 1), password);
}
