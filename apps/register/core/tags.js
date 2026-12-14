const RULES = [
  ['kochen', /rezept|koch|backen|kuchen|recipe|cook|essen|dal\b|suppe/i],
  ['reisen', /reise|travel|hotel|flug|wander|interrail|urlaub|hostel|bahn|camping/i],
  ['code', /github|gitlab|stackoverflow|npm|rust|python|javascript|typescript|docker|sqlite|css|html|api|code|dev\b|git\b/i],
  ['video', /youtube|youtu\.be|vimeo|video|film|serie|trailer/i],
  ['lernen', /lern|kurs|tutorial|guide|anleitung|wiki|how-to|howto/i],
  ['kaufen', /shop|kaufen|preis|angebot|amazon|ebay|store|deal|vergleich/i],
  ['news', /news|nachricht|zeitung|spiegel|zeit\.de|tagesschau/i],
  ['gesundheit', /gesund|health|fitness|training|sport|ernaehrung|ernährung/i]
];
export function autoTags(url, title) {
  const hay = `${url} ${title || ''}`;
  const out = [];
  for (const [tag, re] of RULES) if (re.test(hay)) out.push(tag);
  return out.slice(0, 3);
}
