import {describe,it,expect} from 'vitest';
import {parseShared} from './importer';
describe('parseShared',()=>{
 it('liest @lat,lng',()=>{expect(parseShared('https://www.google.com/maps/place/Kiyomizu-dera/@34.9949,135.785,17z')).toMatchObject({source:'gmaps',lat:34.9949,lng:135.785,needsPlace:false,needsResolve:false})});
 it('liest !3d!4d',()=>{expect(parseShared('https://www.google.com/maps/place/X/data=!3d35.0050!4d135.7650')).toMatchObject({lat:35.005,lng:135.765})});
 it('liest q=lat,lng',()=>{expect(parseShared('https://maps.google.com/?q=35.0345,135.7185')).toMatchObject({lat:35.0345,lng:135.7185})});
 it('TikTok braucht Ort',()=>{const r=parseShared('https://www.tiktok.com/@u/video/123');expect(r).toMatchObject({source:'tiktok',needsPlace:true});expect(r.lat).toBeUndefined()});
 it('Instagram braucht Ort',()=>{expect(parseShared('https://www.instagram.com/reel/abc/')).toMatchObject({source:'instagram',needsPlace:true})});
 it('Kurzlink braucht Auflösung',()=>{expect(parseShared('https://maps.app.goo.gl/abc123')).toMatchObject({source:'gmaps',needsPlace:true,needsResolve:true})});
 it('Freitext mit Kategorie',()=>{expect(parseShared('Ramen Restaurant Shibuya')).toMatchObject({source:'text',category:'food',name:'Ramen Restaurant Shibuya',needsPlace:true})});
 it('leer',()=>{expect(parseShared('  ').source).toBe('empty')});
 it('mehrere URLs',()=>{const r=parseShared('Schau https://www.tiktok.com/@u/video/1 und https://maps.google.com/?q=35.0,135.7');expect(r.source).toBe('gmaps');expect(r.extraUrls).toEqual(['https://www.tiktok.com/@u/video/1'])});
 it('wirft nie',()=>{expect(()=>parseShared('http://[kaputt')).not.toThrow()});
});
