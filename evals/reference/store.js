function openStore(storage, migrations) {
  let version = 0; let data = {};
  const raw = storage.getItem("store");
  if (raw !== null && raw !== undefined) {
    let p;
    try { p = JSON.parse(raw); } catch (e) { const err = new Error("Speicher beschaedigt"); err.code = "CORRUPT"; throw err; }
    if (!p || typeof p !== "object" || !Number.isInteger(p.version) || p.version < 0) { const err = new Error("Speicher beschaedigt"); err.code = "CORRUPT"; throw err; }
    if (p.version > migrations.length) { const err = new Error("Speicher zu neu"); err.code = "TOO_NEW"; throw err; }
    version = p.version; data = p.data;
  }
  let cur = data;
  for (let i = version; i < migrations.length; i++) cur = migrations[i](cur);
  if (version < migrations.length || raw === null || raw === undefined) storage.setItem("store", JSON.stringify({ version: migrations.length, data: cur }));
  data = cur;
  return { get: () => data, set(d) { storage.setItem("store", JSON.stringify({ version: migrations.length, data: d })); data = d; } };
}
module.exports = { openStore };
