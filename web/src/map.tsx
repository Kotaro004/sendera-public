import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { tr } from './i18n';
import { escapeHtml } from './escapeHtml';
// Imágenes del marcador por defecto: al empaquetar con esbuild se
// copian a public/ y estas importaciones resuelven sus URLs, así el
// marcador se ve (sin esto Leaflet buscaría las imágenes en una ruta
// que no existe en el bundle).
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

L.Icon.Default.mergeOptions({ iconUrl: markerIcon, iconRetinaUrl: markerIcon2x, shadowUrl: markerShadow });

const TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
const ATTRIBUTION = '&copy; Esri &mdash; Source: Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Mapa del punto de inicio de una ruta (Leaflet + teselas Esri World Street Map, sin clave API). */
export function RouteMap({ latitude, longitude, title }: { latitude: number; longitude: number; title: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const map = L.map(el, { scrollWheelZoom: false }).setView([latitude, longitude], 13);
    // Esri World Street Map en vez de CARTO: CARTO exige clave de API
    // desde 2025/2026 y sus teselas llegan como un placeholder de
    // «API KEY REQUIRED». Antes de CARTO se usaba
    // tile.openstreetmap.org directo, pero OSM bloquea por IP algunas
    // salidas de centros de datos y el mapa salía roto para esos
    // visitantes. Esri no pide clave. OJO con el orden de la URL:
    // Esri usa {z}/{y}/{x}, al revés que OSM/CARTO ({z}/{x}/{y}).
    // Sin detectRetina: Esri sirve teselas de 256 px e ignora el
    // sufijo @2x (devuelve la misma tesela), así que pedir retina no
    // aporta nada.
    L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);
    // bindPopup interpreta el string como HTML: el título de la
    // ruta lo escribe un usuario, así que va escapado (sin esto,
    // un título con <img onerror> sería XSS almacenado).
    L.marker([latitude, longitude]).addTo(map).bindPopup(escapeHtml(title));
    return () => { map.remove(); };
  }, [latitude, longitude, title]);

  return <div ref={ref} className="route-map" role="img" aria-label={`${tr('Mapa del punto de inicio de ')}${title}: ${tr('latitud ')}${latitude}, ${tr('longitud ')}${longitude}`} />;
}
