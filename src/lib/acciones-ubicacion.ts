"use server";

import { rolesActuales } from "@/lib/roles";
import { esEnlaceGoogleMaps, resolverEnlaceMaps } from "@/lib/enlace-maps";

/** Convierte un enlace de Google Maps en coordenadas. Solo admin o negocio; solo sigue redirecciones de Google. */
export async function ubicarConEnlace(enlace: string): Promise<{ lat: number; lng: number } | { error: string }> {
  const { usuario, roles } = await rolesActuales();
  if (!usuario || !(roles.includes("admin") || roles.includes("negocio"))) return { error: "No tienes permiso para hacer esto." };
  if (!esEnlaceGoogleMaps(enlace)) return { error: "Pega un enlace de Google Maps (empieza por https://maps.app.goo.gl/ o https://www.google.com/maps/)." };
  try {
    const p = await resolverEnlaceMaps(enlace);
    return p ?? { error: "Ese enlace no trae la ubicación. En Google Maps abre el lugar, toca «Compartir» y copia ese enlace." };
  } catch {
    return { error: "No pudimos abrir el enlace. Intenta de nuevo o mueve el pin a mano." };
  }
}
