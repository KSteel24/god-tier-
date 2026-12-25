'use strict';
// Einstellungen aus dem Spielstand lesen (ohne DOM)
(root => {
  const flag = (v, other) => typeof v === 'boolean' ? v : other;
  // frueher gab es nur einen Schalter fuer beides (mute)
  function options(old) { const o = old || {}, on = o.mute !== true; return { music: flag(o.music, on), sound: flag(o.sound, on), calm: o.calm === true }; }
  const api = { options };
  if (typeof module !== 'undefined') module.exports = api; else root.Options = api;
})(typeof window === 'undefined' ? globalThis : window);
