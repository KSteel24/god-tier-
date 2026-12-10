const CTRL = /[\u0000-\u001f\u007f-\u009f]/;
function validate(list) {
  if (!Array.isArray(list)) throw new TypeError("Liste erwartet");
  const errors = []; const seen = new Set();
  list.forEach((e, index) => {
    if (e === null || typeof e !== "object" || Array.isArray(e)) { errors.push({ index, field: "item", code: "not_object" }); return; }
    for (const f of ["de", "es"]) {
      const v = e[f];
      if (typeof v !== "string" || v.trim() === "") { errors.push({ index, field: f, code: "empty" }); continue; }
      if (v.length > 60) errors.push({ index, field: f, code: "too_long" });
      if (CTRL.test(v)) errors.push({ index, field: f, code: "control_chars" });
    }
    if (e.example !== undefined) {
      if (typeof e.example !== "string") errors.push({ index, field: "example", code: "empty" });
      else { if (e.example.length > 200) errors.push({ index, field: "example", code: "too_long" }); if (CTRL.test(e.example)) errors.push({ index, field: "example", code: "control_chars" }); }
    }
    if (typeof e.de === "string" && typeof e.es === "string" && e.de.trim() && e.es.trim()) {
      const key = e.de.trim().toLowerCase() + "\0" + e.es.trim().toLowerCase();
      if (seen.has(key)) errors.push({ index, field: "de", code: "duplicate" }); else seen.add(key);
    }
  });
  errors.sort((a, b) => a.index - b.index || (a.field < b.field ? -1 : a.field > b.field ? 1 : 0));
  return { ok: errors.length === 0, errors };
}
module.exports = { validate };
