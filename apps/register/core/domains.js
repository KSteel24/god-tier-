// Bekannte Domains -> Fach. Treffer gilt für die Domain und alle Unterdomains.
const D = {
  video: ['youtube.com', 'youtu.be', 'vimeo.com', 'twitch.tv', 'dailymotion.com', 'netflix.com', 'arte.tv', 'ardmediathek.de', 'zdf.de', 'joyn.de', 'dazn.com', 'disneyplus.com', 'primevideo.com', 'imdb.com'],
  social: ['instagram.com', 'tiktok.com', 'facebook.com', 'fb.com', 'x.com', 'twitter.com', 'reddit.com', 'pinterest.com', 'pinterest.de', 'linkedin.com', 'threads.net', 'bsky.app', 'mastodon.social', 'snapchat.com', 'whatsapp.com', 'telegram.org', 't.me', 'discord.com', 'xing.com'],
  kaufen: ['amazon.com', 'amazon.de', 'amazon.co.uk', 'ebay.com', 'ebay.de', 'kleinanzeigen.de', 'otto.de', 'zalando.de', 'idealo.de', 'aliexpress.com', 'temu.com', 'etsy.com', 'mediamarkt.de', 'saturn.de', 'lidl.de', 'dm.de', 'rossmann.de', 'ikea.com', 'decathlon.de', 'vinted.de', 'cyberport.de', 'notebooksbilliger.de', 'geizhals.de', 'check24.de', 'billiger.de', 'shein.com', 'about-you.de', 'bergfreunde.de', 'galaxus.de'],
  code: ['github.com', 'gitlab.com', 'stackoverflow.com', 'stackexchange.com', 'npmjs.com', 'pypi.org', 'crates.io', 'developer.mozilla.org', 'mdn.io', 'dev.to', 'codepen.io', 'replit.com', 'huggingface.co', 'docker.com', 'kubernetes.io', 'cloudflare.com', 'vercel.com', 'netlify.com', 'w3schools.com', 'readthedocs.io', 'python.org', 'rust-lang.org', 'nodejs.org', 'openai.com', 'anthropic.com', 'claude.ai', 'claude.com', 'figma.com', 'heise.de', 'golem.de', 'netzpolitik.org'],
  lesen: ['wikipedia.org', 'medium.com', 'substack.com', 'spiegel.de', 'zeit.de', 'tagesschau.de', 'faz.net', 'sueddeutsche.de', 'bild.de', 'welt.de', 'n-tv.de', 'focus.de', 'stern.de', 'tagesspiegel.de', 'handelsblatt.com', 'nytimes.com', 'theguardian.com', 'bbc.com', 'bbc.co.uk', 'wsj.com', 'bloomberg.com', 'ft.com', 'reuters.com', 'dw.com', 'br.de', 'ndr.de', 'wdr.de', 'mdr.de', 'quarks.de', 'ted.com', 'goodreads.com', 'paulgraham.com', 'notion.so', 'notion.site', 'wiktionary.org', 'dict.cc', 'leo.org', 'linguee.de', 'deepl.com'],
  reisen: ['booking.com', 'airbnb.com', 'airbnb.de', 'tripadvisor.com', 'tripadvisor.de', 'skyscanner.de', 'skyscanner.net', 'kayak.de', 'bahn.de', 'flixbus.de', 'rome2rio.com', 'komoot.com', 'komoot.de', 'alltrails.com', 'maps.google.com', 'goo.gl', 'maps.app.goo.gl', 'lonelyplanet.com', 'hostelworld.com', 'ryanair.com', 'lufthansa.com', 'eurowings.com', 'easyjet.com', 'opodo.de', 'holidaycheck.de', 'urlaubspiraten.de', 'secretflying.com', 'camping.info', 'park4night.com', 'wanderportal.example'],
  kochen: ['chefkoch.de', 'lecker.de', 'essen-und-trinken.de', 'eatsmarter.de', 'kitchenstories.com', 'ruled.me', 'thespruceeats.com', 'allrecipes.com', 'bbcgoodfood.com', 'rezeptwelt.de', 'gutekueche.at', 'emmikochteinfach.de', 'springlane.de', 'mealime.com', 'tasty.co'],
  gesundheit: ['apotheken-umschau.de', 'gesundheitsinformation.de', 'netdoktor.de', 'onmeda.de', 'doccheck.com', 'mayoclinic.org', 'who.int', 'rki.de', 'fitbit.com', 'strava.com', 'komoot.com.fit', 'myfitnesspal.com', 'freeletics.com', 'tk.de', 'aok.de', 'barmer.de']
};
const MAP = new Map();
for (const [fach, list] of Object.entries(D)) for (const d of list) if (!MAP.has(d)) MAP.set(d, fach);

export function fachByDomain(domain) {
  let d = String(domain).toLowerCase();
  while (d) {
    if (MAP.has(d)) return MAP.get(d);
    const i = d.indexOf('.');
    if (i < 0) return null;
    d = d.slice(i + 1);
  }
  return null;
}
