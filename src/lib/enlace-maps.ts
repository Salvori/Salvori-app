// Ubicar un negocio pegando su enlace de Google Maps (corto «maps.app.goo.gl/…» o largo).
// El punto exacto del lugar viene en «!3d<lat>!4d<lng>»; «@lat,lng» es solo el centro de la vista.

import type { Punto } from "@/lib/ofertas";

const HOSTS_GOOGLE = /^(maps\.app\.goo\.gl|goo\.gl|(www\.|maps\.)?google\.com(\.co)?)$/i;

export function esEnlaceGoogleMaps(texto: string): boolean {
  try {
    const u = new URL(texto.trim());
    return u.protocol === "https:" && HOSTS_GOOGLE.test(u.hostname);
  } catch {
    return false;
  }
}

function punto(lat: string, lng: string): Punto | null {
  const p = { lat: Number(lat), lng: Number(lng) };
  if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng) || Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180) return null;
  return p;
}

/** Saca las coordenadas de una URL larga de Google Maps. Prefiere el pin del lugar sobre el centro de la vista. */
export function coordenadasDeUrl(url: string): Punto | null {
  const texto = decodeURIComponent(url);
  const NUM = "(-?\\d{1,3}\\.\\d+)";
  const lugar = texto.match(new RegExp(`!3d${NUM}!4d${NUM}`));
  if (lugar) return punto(lugar[1], lugar[2]);
  const consulta = texto.match(new RegExp(`[?&](?:q|query|ll|destination)=${NUM},\\s*${NUM}`));
  if (consulta) return punto(consulta[1], consulta[2]);
  const vista = texto.match(new RegExp(`@${NUM},${NUM}`));
  if (vista) return punto(vista[1], vista[2]);
  return null;
}

/**
 * Sigue las redirecciones del enlace corto (máximo 5 saltos y solo dentro de Google)
 * y devuelve el punto del lugar.
 */
export async function resolverEnlaceMaps(texto: string): Promise<Punto | null> {
  if (!esEnlaceGoogleMaps(texto)) return null;
  let url = texto.trim();
  for (let salto = 0; salto < 5; salto++) {
    const directo = coordenadasDeUrl(url);
    if (directo) return directo;
    const r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000) });
    const siguiente = r.headers.get("location");
    if (!siguiente) return null;
    url = new URL(siguiente, url).toString();
    if (!esEnlaceGoogleMaps(url)) return null;
  }
  return coordenadasDeUrl(url);
}
