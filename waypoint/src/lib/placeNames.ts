// Ortsnamen aus freiem Text (Sprache, Bildschirmtext): grossgeschriebene Wortgruppen.
const MAX_NAMES = 25;
const MAX_WORDS = 4;
const CONNECTORS = new Set(['do', 'da', 'de', 'del', 'della', 'di', 'du', 'des', 'of', 'the', 'von', 'van', 'am', 'an', 'der', 'la', 'le', 'el', 'al', 'dos', 'das', 'y', 'e']);
const STOP = new Set(
  ('ich wir du er sie es ihr ihre das der die den dem ein eine und oder aber also dann heute morgen gestern ja nein ok ' +
    'i we you he she it they the a an and or but so then today tomorrow yesterday yes no ' +
    'montag dienstag mittwoch donnerstag freitag samstag sonntag monday tuesday wednesday thursday friday saturday sunday ' +
    'januar februar märz april mai juni juli august september oktober november dezember ' +
    'january february march may june july october december ' +
    'top best must see visit tipps tips tag day part guide vlog trip travel reise spots places follow like share link bio').split(' '),
);
// Satzende (. ! ? : ;), Zeilenumbruch, Wörter; Zahlen und andere Zeichen trennen Gruppen.
const TOKEN = /[.!?:;]+|\n+|[\p{L}\p{M}][\p{L}\p{M}'’-]*|[^\s\p{L}\p{M}]+/gu;

const isCap = (w: string): boolean => /^\p{Lu}/u.test(w);

export function placeNamesFromText(text: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  let group: string[] = [];
  let pendingConnector: string | null = null;
  let atStart = true;
  const flush = (): void => {
    if (group.length) {
      const name = group.join(' ');
      const key = name.toLowerCase();
      if (!seen.has(key) && out.length < MAX_NAMES) {
        seen.add(key);
        out.push(name);
      }
    }
    group = [];
    pendingConnector = null;
  };
  for (const m of text.match(TOKEN) ?? []) {
    if (!/^\p{L}/u.test(m)) {
      flush();
      // Nach Satzende zählt das nächste Wort nicht als Name; nach Zeilenumbruch schon (Bildschirmtext steht zeilenweise).
      if (/^[.!?:;]/.test(m)) atStart = true;
      else if (m.startsWith('\n')) atStart = false;
      continue;
    }
    const low = m.toLowerCase();
    if (isCap(m) && !atStart && !STOP.has(low) && group.length < MAX_WORDS) {
      if (pendingConnector) group.push(pendingConnector);
      pendingConnector = null;
      group.push(m);
    } else if (group.length && !pendingConnector && CONNECTORS.has(low) && !isCap(m) && group.length < MAX_WORDS - 1) {
      pendingConnector = m;
    } else {
      flush();
      if (isCap(m) && !atStart && !STOP.has(low)) group.push(m);
    }
    atStart = false;
  }
  flush();
  return out;
}
