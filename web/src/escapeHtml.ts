/**
 * Escapa texto para insertarlo como HTML (ITV bloque 2). Leaflet
 * interpreta el contenido de bindPopup como HTML, así que un título
 * de ruta con `<img onerror=…>` se ejecutaría en el navegador de
 * quien abre el mapa si no se escapa antes.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
