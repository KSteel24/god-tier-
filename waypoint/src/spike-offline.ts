import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {PMTiles, Protocol} from 'pmtiles';
import {MapMissingError, openMapSource, saveMap} from './map/mapStore';

/** Spike R3: Karte der Reise "demo-reise" aus dem IndexedDB-Blob, ohne Beschriftung. */
const TRIP = 'demo-reise';
const status = document.getElementById('status')!;
const protocol = new Protocol();
maplibregl.addProtocol('pmtiles', protocol.tile);

declare global { interface Window { __map?: maplibregl.Map } }

const style = (): maplibregl.StyleSpecification => ({
  version: 8,
  sources: { t: { type: 'vector', url: `pmtiles://${TRIP}`, attribution: '© OpenStreetMap-Mitwirkende' } },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#efebdc' } },
    { id: 'landuse', type: 'fill', source: 't', 'source-layer': 'landuse', paint: { 'fill-color': '#dfe6c8' } },
    { id: 'water', type: 'fill', source: 't', 'source-layer': 'water', paint: { 'fill-color': '#c9dde6' } },
    { id: 'buildings', type: 'fill', source: 't', 'source-layer': 'buildings', paint: { 'fill-color': '#d6d2c4' } },
    { id: 'roads', type: 'line', source: 't', 'source-layer': 'roads', paint: { 'line-color': '#ffffff', 'line-width': 1.4 } },
  ],
});

async function show(): Promise<void> {
  try {
    const p = new PMTiles(await openMapSource(TRIP));
    protocol.add(p);
    const h = await p.getHeader();
    const map = new maplibregl.Map({
      container: 'map', style: style(), center: [h.centerLon, h.centerLat], zoom: 12,
      canvasContextAttributes: { preserveDrawingBuffer: true },
    });
    window.__map = map;
    status.textContent = 'Karte bereit';
  } catch (e) {
    status.textContent = e instanceof MapMissingError ? 'Karte fehlt: bitte Ausschnitt importieren' : `Fehler: ${(e as Error).message}`;
  }
}

document.getElementById('f')!.addEventListener('change', async (ev) => {
  const file = (ev.target as HTMLInputElement).files?.[0];
  if (!file) return;
  await saveMap(TRIP, file);
  window.__map?.remove();
  await show();
});

void show();
