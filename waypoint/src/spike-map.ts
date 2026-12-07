import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {Protocol} from 'pmtiles';
import {createDetailGate} from './map/detailGate';
import {regionForTrip} from './map/region';
import {createConfirm, domConfirmView} from './app/confirmSheet';

/** Spike R3: Stufe 1 ist die eingebaute Weltkarte (nichts geht nach außen), Stufe 2 lädt erst nach Bestätigung. */
const DETAIL_HOST = 'tiles.openfreemap.org';
const DETAIL_STYLE = `https://${DETAIL_HOST}/styles/liberty`;
const KYOTO_STOPS = [
  { lat: 35.0345, lng: 135.7185 },
  { lat: 35.005, lng: 135.765 },
  { lat: 34.9949, lng: 135.785 },
];

declare global { interface Window { __map?: maplibregl.Map } }

const protocol = new Protocol();
maplibregl.addProtocol('pmtiles', protocol.tile);

const world: maplibregl.StyleSpecification = {
  version: 8,
  sources: { world: { type: 'vector', url: `pmtiles://${new URL('/world-z4.pmtiles', location.href).href}`, attribution: '© OpenStreetMap-Mitwirkende' } },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#cfe0e8' } },
    { id: 'earth', type: 'fill', source: 'world', 'source-layer': 'earth', paint: { 'fill-color': '#efebdc' } },
    { id: 'water', type: 'fill', source: 'world', 'source-layer': 'water', paint: { 'fill-color': '#cfe0e8' } },
    { id: 'borders', type: 'line', source: 'world', 'source-layer': 'boundaries', paint: { 'line-color': '#9a968a', 'line-width': 0.8 } },
  ],
};

// Fremdhosts bekommen weder Cookies noch Referrer.
const transformRequest: maplibregl.RequestTransformFunction = (url) =>
  new URL(url, location.href).host === location.host ? { url } : { url, credentials: 'same-origin', referrerPolicy: 'no-referrer' };

const map = new maplibregl.Map({ container: 'map', style: world, center: [20, 25], zoom: 1.2, transformRequest,
  canvasContextAttributes: { preserveDrawingBuffer: true } }); // nur im Spike, damit der Test Pixel lesen kann
window.__map = map;

const status = document.getElementById('status')!;
const askConfirm = createConfirm(domConfirmView(document));
const gate = createDetailGate(() =>
  askConfirm({ title: 'KARTENDETAILS', text: `Es werden jetzt Kartenkacheln von ${DETAIL_HOST} geladen.\nDer Anbieter sieht das Gebiet und Ihre IP-Adresse.\n\nVPN an?` }));

document.getElementById('trip')!.addEventListener('click', async () => {
  if ((await gate.request()) !== 'detail') { status.textContent = 'Weltkarte'; return; }
  const b = regionForTrip(KYOTO_STOPS, 5);
  map.setStyle(DETAIL_STYLE);
  map.fitBounds([[b.west, b.south], [b.east, b.north]], { duration: 0 });
  status.textContent = 'Details geladen';
});
