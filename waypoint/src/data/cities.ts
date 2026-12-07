export interface City { id: string; name: string; country: string; lat: number; lng: number; zoom: number }

// Stadtmitten, auf 2 Nachkommastellen gerundet, aus dem Gedächtnis, nicht gegen eine Karte geprüft.
const c = (id: string, name: string, country: string, lat: number, lng: number, zoom = 11): City => ({ id, name, country, lat, lng, zoom });

export const CITIES: City[] = [
  c('kyoto', 'Kyoto', 'Japan', 35.01, 135.77),
  c('tokio', 'Tokio', 'Japan', 35.68, 139.76, 10),
  c('osaka', 'Osaka', 'Japan', 34.69, 135.5),
  c('seoul', 'Seoul', 'Südkorea', 37.57, 126.98, 10),
  c('bangkok', 'Bangkok', 'Thailand', 13.76, 100.5, 10),
  c('singapur', 'Singapur', 'Singapur', 1.35, 103.82, 11),
  c('hanoi', 'Hanoi', 'Vietnam', 21.03, 105.85),
  c('lissabon', 'Lissabon', 'Portugal', 38.72, -9.14),
  c('porto', 'Porto', 'Portugal', 41.15, -8.61),
  c('barcelona', 'Barcelona', 'Spanien', 41.39, 2.17),
  c('madrid', 'Madrid', 'Spanien', 40.42, -3.7),
  c('rom', 'Rom', 'Italien', 41.9, 12.5),
  c('florenz', 'Florenz', 'Italien', 43.77, 11.26),
  c('venedig', 'Venedig', 'Italien', 45.44, 12.33),
  c('paris', 'Paris', 'Frankreich', 48.86, 2.35),
  c('amsterdam', 'Amsterdam', 'Niederlande', 52.37, 4.9),
  c('berlin', 'Berlin', 'Deutschland', 52.52, 13.4),
  c('muenchen', 'München', 'Deutschland', 48.14, 11.58),
  c('wien', 'Wien', 'Österreich', 48.21, 16.37),
  c('prag', 'Prag', 'Tschechien', 50.08, 14.44),
  c('budapest', 'Budapest', 'Ungarn', 47.5, 19.04),
  c('istanbul', 'Istanbul', 'Türkei', 41.01, 28.98, 10),
  c('athen', 'Athen', 'Griechenland', 37.98, 23.73),
  c('london', 'London', 'Vereinigtes Königreich', 51.51, -0.13, 10),
  c('new-york', 'New York', 'USA', 40.71, -74.01, 10),
  c('marrakesch', 'Marrakesch', 'Marokko', 31.63, -8.0),
];

function norm(s: string): string {
  return s.toLowerCase().replace(/ß/g, 'ss').replace(/ö/g, 'o').replace(/ä/g, 'a').replace(/ü/g, 'u')
    .normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export function findCities(query: string): City[] {
  const q = norm(query.trim());
  return CITIES.filter((x) => !q || norm(x.name).includes(q) || norm(x.country).includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
