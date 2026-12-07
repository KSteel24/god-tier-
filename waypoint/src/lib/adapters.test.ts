import {describe,it,expect} from 'vitest';
import {extractCandidates,parseJsonLd} from './adapters';
describe('extractCandidates',()=>{
 it('📍 und Ort:',()=>{const r=extractCandidates('Mein Tag in Kyoto 🍜\n📍Ippudo Ramen, Kyoto #ramen @foodie\nOrt: Fushimi Inari https://x.de/a');expect(r.map(c=>c.name)).toEqual(['Ippudo Ramen, Kyoto','Fushimi Inari']);expect(r[0]!.evidence).toContain('Ippudo')});
 it('Dubletten, Länge, Höchstzahl',()=>{expect(extractCandidates('📍Abc Café\n📍abc café').length).toBe(1);expect(extractCandidates('📍X').length).toBe(0);expect(extractCandidates(Array.from({length:25},(_,i)=>`📍Ort Nummer ${i}`).join('\n')).length).toBe(20)});
 it('📍 mitten in der Zeile, mehrere je Zeile',()=>{const r=extractCandidates('Best ramen 📍Ippudo Ramen #kyoto 📍Nishiki Markt');expect(r.map(c=>c.name)).toEqual(['Ippudo Ramen','Nishiki Markt']);expect(r[0]!.evidence).toContain('Best ramen')});
 it('leer',()=>{expect(extractCandidates('')).toEqual([])});
});
describe('parseJsonLd',()=>{
 it('Restaurant, Graph, Liste',()=>{
  const a='{"@type":"Restaurant","name":"Zum Hirsch","geo":{"latitude":48.14,"longitude":11.58},"address":{"streetAddress":"Gasse 1","addressLocality":"München"}}';
  const b='{"@graph":[{"@type":"WebPage","name":"Seite"},{"@type":["Museum"],"name":"Museum X"}]}';
  const c='[{"@type":"TouristAttraction","name":"Turm"}]';
  const r=parseJsonLd([a,b,c]);expect(r.map(p=>p.name)).toEqual(['Zum Hirsch','Museum X','Turm']);expect(r[0]).toMatchObject({lat:48.14,lng:11.58});expect(r[0]!.address).toContain('München')});
 it('kaputt wirft nicht',()=>{expect(parseJsonLd(['{kaputt','null','42'])).toEqual([])});
});

describe('extractCandidates: Aufzählungen',()=>{
 const names=(t:string)=>extractCandidates(t).map(c=>c.name);
 it('nummeriert und mit Strichen',()=>{expect(names('Top 3 Porto:\n1. Livraria Lello\n2) Ribeira\n- Ponte Dom Luís I')).toEqual(['Livraria Lello','Ribeira','Ponte Dom Luís I'])});
 it('Zahl-Emojis',()=>{expect(names('1️⃣ Lello\n2️⃣ Ribeira')).toEqual(['Lello','Ribeira'])});
 it('Beschreibung nach Gedankenstrich oder Doppelpunkt wird abgeschnitten',()=>{expect(names('1. Livraria Lello – schönste Buchhandlung\n2. Café Majestic: seit 1921')).toEqual(['Livraria Lello','Café Majestic'])});
 it('Aufrufe und Floskeln sind keine Orte',()=>{expect(names('- Link in Bio\n1. Folge mir für mehr\n- Speichern nicht vergessen\n2. Kommentar mit Code')).toEqual([])});
 it('Kleinschreibung, lange Sätze und reine Hashtags fallen weg',()=>{expect(names('- und noch mehr\n1. Das ist ein sehr langer Satz ohne Ort darin\n- #foodtok')).toEqual([])});
 it('gemischt mit 📍 in Zeilenreihenfolge, ohne Dubletten',()=>{expect(names('📍Ribeira\n1. Ribeira\n2. Lello')).toEqual(['Ribeira','Lello'])});
 it('Höchstzahl bleibt 20',()=>{expect(extractCandidates(Array.from({length:12},(_,i)=>`${i+1}. Ort Nummer${'abcdefghijkl'[i]}`).join('\n')).length).toBe(12)});
 it('Satz mit Zahl mitten im Text zählt nicht',()=>{expect(names('Ich war 3. Mal in Porto')).toEqual([])});
});

describe('Video-Beschreibungen mit vielen Spots',()=>{
 const names=(t:string)=>extractCandidates(t).map(c=>c.name);
 it('Zeilen mit Emoji am Anfang',()=>{expect(names('🍜 Ippudo Ramen\n☕ Arabica Higashiyama\n🌸 Philosophenweg\n🛍 Nishiki Market')).toEqual(['Ippudo Ramen','Arabica Higashiyama','Philosophenweg','Nishiki Market'])});
 it('Komma-Liste nach Doppelpunkt',()=>{expect(names('Die besten Spots in Kyoto: Fushimi Inari, Nishiki Market, Gion, Kinkaku-ji #travel')).toEqual(['Fushimi Inari','Nishiki Market','Gion','Kinkaku-ji'])});
 it('Emoji als Trenner in einer Zeile',()=>{expect(names('Kyoto 🍜 Ippudo Ramen ☕ Arabica Higashiyama 🌸 Philosophenweg')).toEqual(['Ippudo Ramen','Arabica Higashiyama','Philosophenweg'])});
 it('📌 zählt wie 📍',()=>{expect(names('📌 Kinkaku-ji')).toEqual(['Kinkaku-ji'])});
 it('Aufrufe und Hashtag-Zeilen sind keine Orte',()=>{expect(names('🔥 Folge mir für mehr\n💾 Speicher dir das\n✨ Teil 2 kommt')).toEqual([])});
 it('Fließtext ohne Liste liefert nichts',()=>{expect(names('Das war der schönste Tag meines Lebens, danke an alle, die dabei waren.')).toEqual([])});
 it('bis zu 20 Spots',()=>{expect(names(Array.from({length:25},(_,i)=>`${i+1}. Ort Nummer${String.fromCharCode(65+i)}`).join('\n'))).toHaveLength(20)});
 it('Listenzeile mit Hashtag am Ende zählt',()=>{expect(names('1. Fushimi Inari #kyoto #japan\n2. Gion @foodie')).toEqual(['Fushimi Inari','Gion'])});
});
