import "server-only";
import { consultasDireccion } from "@/lib/direccion-colombia";
import { CENTRO_POPAYAN, distanciaKm, type Punto } from "@/lib/ofertas";

// Geocodificación solo dentro de Popayán.
// 1. Google Geocoding (si hay GOOGLE_MAPS_API_KEY): el más preciso con direcciones colombianas.
// 2. Nominatim (OpenStreetMap), gratis y sin clave, con su política de uso: máximo 1 petición por segundo,
//    User-Agent que identifique la app y resultados en caché. https://operations.osmfoundation.org/policies/nominatim/
//    OSM casi no tiene placas en Popayán: se prueban variantes (dirección → vía → conjunto o barrio).
const URL_NOMINATIM = "https://nominatim.openstreetmap.org/search";
const URL_GOOGLE = "https://maps.googleapis.com/maps/api/geocode/json";
// Popayán y alrededores (oeste, norte, este, sur).
const CAJA_POPAYAN = "-76.68,2.52,-76.53,2.38";
/** Radio aceptado para una dirección guardada a mano (pin movido en el mapa). */
export const RADIO_POPAYAN_KM = 25;
/** Radio para aceptar un resultado del geocodificador: más estricto, para no caer en otro municipio. */
const RADIO_RESULTADO_KM = 12;

/** exacta: ubicó la placa o el lugar; aproximada: solo la calle o la zona, hay que ajustar el pin. */
export type Precision = "exacta" | "aproximada";
export type ResultadoGeocodificacion =
  | { punto: Punto; etiqueta: string; precision: Precision }
  | { error: "sin-resultado" | "no-disponible" };

function agenteUsuario(): string {
  const sitio = process.env.NEXT_PUBLIC_SITE_URL || "https://salvori.co";
  return `Salvori/0.1 (ofertas de comida en Popayan; ${sitio})`;
}

// Una petición a Nominatim a la vez y al menos 1,1 s entre ellas (por instancia del servidor).
let cola: Promise<void> = Promise.resolve();
let ultima = 0;
function esperarTurno(): Promise<void> {
  const turno = cola.then(async () => {
    const espera = ultima + 1100 - Date.now();
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
    ultima = Date.now();
  });
  cola = turno.catch(() => {});
  return turno;
}

const cache = new Map<string, ResultadoGeocodificacion>();

export function dentroDePopayan(p: Punto): boolean {
  return distanciaKm(p, CENTRO_POPAYAN) <= RADIO_POPAYAN_KM;
}
const cercaDePopayan = (p: Punto) => distanciaKm(p, CENTRO_POPAYAN) <= RADIO_RESULTADO_KM;

type GoogleRespuesta = {
  status: string;
  results: Array<{ formatted_address: string; types: string[]; geometry: { location: { lat: number; lng: number }; location_type: string } }>;
};

async function conGoogle(texto: string, clave: string): Promise<ResultadoGeocodificacion> {
  const parametros = new URLSearchParams({
    address: `${texto}, Popayán, Cauca, Colombia`,
    components: "country:CO|administrative_area:Cauca",
    bounds: "2.38,-76.68|2.52,-76.53",
    region: "co",
    language: "es",
    key: clave,
  });
  const r = await fetch(`${URL_GOOGLE}?${parametros}`, { signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (!r.ok) return { error: "no-disponible" };
  const j = (await r.json()) as GoogleRespuesta;
  if (j.status === "ZERO_RESULTS") return { error: "sin-resultado" };
  if (j.status !== "OK") return { error: "no-disponible" };
  const util = j.results.find((x) => {
    const p = { lat: x.geometry.location.lat, lng: x.geometry.location.lng };
    // La ciudad entera no sirve como ubicación.
    return cercaDePopayan(p) && !x.types.includes("locality") && !x.types.includes("administrative_area_level_2");
  });
  if (!util) return { error: "sin-resultado" };
  const exacta = ["ROOFTOP", "RANGE_INTERPOLATED"].includes(util.geometry.location_type) || util.types.includes("premise");
  return {
    punto: { lat: util.geometry.location.lat, lng: util.geometry.location.lng },
    etiqueta: util.formatted_address,
    precision: exacta ? "exacta" : "aproximada",
  };
}

async function conNominatim(consulta: string): Promise<{ punto: Punto; etiqueta: string } | "sin-resultado" | "no-disponible"> {
  const parametros = new URLSearchParams({
    q: `${consulta}, Popayán, Cauca, Colombia`,
    format: "jsonv2",
    limit: "3",
    countrycodes: "co",
    viewbox: CAJA_POPAYAN,
    bounded: "1",
    "accept-language": "es",
  });
  await esperarTurno();
  const respuesta = await fetch(`${URL_NOMINATIM}?${parametros}`, {
    headers: { "User-Agent": agenteUsuario(), Accept: "application/json" },
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });
  if (!respuesta.ok) return "no-disponible";
  const lista = (await respuesta.json()) as Array<{ lat: string; lon: string; display_name: string; addresstype?: string }>;
  const util = lista.find((x) => x.addresstype !== "city" && cercaDePopayan({ lat: Number(x.lat), lng: Number(x.lon) }));
  return util ? { punto: { lat: Number(util.lat), lng: Number(util.lon) }, etiqueta: util.display_name } : "sin-resultado";
}

/** Dirección escrita por el comprador → punto en Popayán. Nunca lanza. */
export async function geocodificar(direccion: string): Promise<ResultadoGeocodificacion> {
  const texto = direccion.trim().replace(/\s+/g, " ");
  if (process.env.SALVORI_GEOCODIFICADOR === "desactivado") return { error: "no-disponible" };
  const clave = texto.toLowerCase();
  const guardado = cache.get(clave);
  if (guardado) return guardado;

  let resultado: ResultadoGeocodificacion = { error: "sin-resultado" };
  try {
    const consultas = consultasDireccion(texto);
    const claveGoogle = process.env.GOOGLE_MAPS_API_KEY;
    if (claveGoogle) {
      resultado = await conGoogle(consultas[0] ?? texto, claveGoogle);
    }
    if (!("punto" in resultado)) {
      let caido = false;
      for (const [i, consulta] of consultas.entries()) {
        const r = await conNominatim(consulta);
        if (r === "no-disponible") caido = true;
        if (typeof r === "object") {
          // Solo la primera variante (dirección completa) cuenta como exacta.
          resultado = { ...r, precision: i === 0 ? "exacta" : "aproximada" };
          break;
        }
      }
      if (!("punto" in resultado) && caido) resultado = { error: "no-disponible" };
    }
  } catch {
    return { error: "no-disponible" };
  }
  if ("punto" in resultado || resultado.error === "sin-resultado") {
    if (cache.size > 300) cache.delete(cache.keys().next().value!);
    cache.set(clave, resultado);
  }
  return resultado;
}
