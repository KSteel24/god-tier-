const crypto = require("crypto");
function swVersion(files) {
  if (files === null || typeof files !== "object" || Array.isArray(files)) throw new TypeError("files muss ein Objekt sein");
  const norm = Object.keys(files).map((k) => [k.replace(/\\/g, "/"), files[k]]).filter(([k]) => !k.endsWith(".map")).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const h = crypto.createHash("sha256");
  for (const [k, v] of norm) { h.update(Buffer.from(k)); h.update("\0"); h.update(Buffer.isBuffer(v) ? v : Buffer.from(String(v))); h.update("\0"); }
  return h.digest("hex").slice(0, 8);
}
module.exports = { swVersion };
