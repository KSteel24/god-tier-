import {describe,it,expect} from 'vitest';
import {extractCandidates,parseJsonLd} from './adapters';
describe('extractCandidates',()=>{
 it('📍 und Ort:',()=>{const r=extractCandidates('Mein Tag in Kyoto 🍜\n📍Ippudo Ramen, Kyoto #ramen @foodie\nOrt: Fushimi Inari https://x.de/a');expect(r.map(c=>c.name)).toEqual(['Ippudo Ramen, Kyoto','Fushimi Inari']);expect(r[0]!.evidence).toContain('Ippudo')});
 it('Dubletten, Länge, Höchstzahl',()=>{expect(extractCandidates('📍Abc Café\n📍abc café').length).toBe(1);expect(extractCandidates('📍X').length).toBe(0);expect(extractCandidates(Array.from({length:12},(_,i)=>`📍Ort Nummer ${i}`).join('\n')).length).toBe(8)});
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
