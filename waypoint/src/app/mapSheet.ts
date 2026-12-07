import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Protocol } from 'pmtiles';
import { createDetailGate } from '../map/detailGate';
import { regionForTrip, type LatLng } from '../map/region';
import { createConfirm, domConfirmView } from './confirmSheet';
import { T } from './texts';

const askConfirm = createConfirm(domConfirmView(document));

const DETAIL_HOST = 'tiles.openfreemap.org';
const DETAIL_STYLE = `https://${DETAIL_HOST}/styles/liberty`;
let protocolAdded = false;

const world = (): maplibregl.StyleSpecification => ({
  version: 8,
  sources: { world: { type: 'vector', url: `pmtiles://${new URL('/world-z4.pmtiles', location.href).href}` } },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#cfe0e8' } },
    { id: 'earth', type: 'fill', source: 'world', 'source-layer': 'earth', paint: { 'fill-color': '#efebdc' } },
    { id: 'water', type: 'fill', source: 'world', 'source-layer': 'water', paint: { 'fill-color': '#cfe0e8' } },
    { id: 'borders', type: 'line', source: 'world', 'source-layer': 'boundaries', paint: { 'line-color': '#9a968a', 'line-width': 0.8 } },
  ],
});

// Fremdhosts bekommen weder Cookies noch Referrer.
const transformRequest: maplibregl.RequestTransformFunction = (url) =>
  new URL(url, location.href).host === location.host ? { url } : { url, credentials: 'same-origin', referrerPolicy: 'no-referrer' };

/** Stufe 1 ist die eingebaute Weltkarte. Stufe 2 lädt erst nach Bestätigung. */
export function openMapSheet(container: HTMLElement, stops: LatLng[], center: [number, number]): void {
  if (!protocolAdded) { maplibregl.addProtocol('pmtiles', new Protocol().tile); protocolAdded = true; }
  const el = document.createElement('div');
  el.className = 'sheet';
  el.innerHTML = `<div class="bar"><span data-status></span><button data-ask>${T.mapLoadDetails}</button><button data-close>${T.mapClose}</button></div><div id="map" style="position:relative"><div class="attr">${T.attribution}</div></div>`;
  container.appendChild(el);
  const status = el.querySelector<HTMLElement>('[data-status]')!;
  status.textContent = T.mapWorld;
  const map = new maplibregl.Map({ container: el.querySelector<HTMLElement>('#map')!, style: world(), center, zoom: 4, transformRequest, attributionControl: false });
  map.on('error', (e) => { if (String(e.error?.message ?? '').includes('world')) status.textContent = T.mapMissing; });
  const gate = createDetailGate(() => askConfirm({ title: 'KARTENDETAILS', text: T.mapConfirm(DETAIL_HOST) }));
  const ask = async () => {
    if ((await gate.request()) !== 'detail') return;
    map.setStyle(DETAIL_STYLE);
    if (stops.length) { const b = regionForTrip(stops, 5); map.fitBounds([[b.west, b.south], [b.east, b.north]], { duration: 0 }); }
    else map.jumpTo({ center, zoom: 11 });
    status.textContent = T.mapDetail;
    el.querySelector<HTMLButtonElement>('[data-ask]')!.hidden = true;
  };
  el.querySelector('[data-ask]')!.addEventListener('click', ask);
  el.querySelector('[data-close]')!.addEventListener('click', () => { map.remove(); el.remove(); });
  void ask();
}
