import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { clienteServicio } from "@/lib/supabase/admin";
import { esperaEnMinutos, LIMITES, type TipoIntento } from "@/lib/limites";

// Límite de intentos en /entrar, guardado en Postgres (tabla intentos_entrada, función
// intento_entrada). Se suma a los límites propios de Supabase Auth, no los reemplaza.
// Si falta la clave de servicio o la base falla, deja pasar (fail-open) y lo registra:
// Supabase Auth sigue limitando y no se bloquea a nadie por una caída nuestra.

export { mensajeEspera } from "@/lib/limites";

/** SHA-256 en hex del correo (en minúsculas) o de la IP: nunca se guarda en claro. */
export function huella(texto: string): string {
  return createHash("sha256").update(texto.trim().toLowerCase()).digest("hex");
}

/** IP del cliente. En Vercel, x-forwarded-for la pone la plataforma (primer valor). */
export async function ipCliente(): Promise<string> {
  const h = await headers();
  const xff = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return xff || h.get("x-real-ip")?.trim() || "desconocida";
}

export type ResultadoLimite = { permitido: true; intentos: number } | { permitido: false; esperaMin: number };

/**
 * Cuenta (y si `registrar`, suma) un intento de `tipo` para `dato` (correo o IP).
 * Devuelve si puede seguir y, si no, cuántos minutos esperar.
 */
export async function intentoEntrada(tipo: TipoIntento, dato: string, registrar = true): Promise<ResultadoLimite> {
  const db = clienteServicio();
  if (!db) return { permitido: true, intentos: 0 };
  const l = LIMITES[tipo];
  const { data, error } = await db.rpc("intento_entrada", {
    p_tipo: tipo,
    p_clave: huella(dato),
    p_max: l.max,
    p_ventana_seg: l.ventanaSeg,
    p_registrar: registrar,
    p_bloqueo_seg: l.bloqueoSeg ?? undefined,
  });
  const fila = data?.[0];
  if (error || !fila) {
    console.error("[limite-entrada] no se pudo contar el intento", error?.message);
    return { permitido: true, intentos: 0 };
  }
  return fila.permitido ? { permitido: true, intentos: fila.intentos } : { permitido: false, esperaMin: esperaEnMinutos(fila.espera_seg) };
}

/** Un acierto con contraseña limpia los fallos de ese correo. */
export async function limpiarFallosClave(email: string): Promise<void> {
  const db = clienteServicio();
  if (!db) return;
  const { error } = await db.rpc("limpiar_intentos_entrada", { p_tipo: "clave_correo", p_clave: huella(email) });
  if (error) console.error("[limite-entrada] no se pudieron limpiar los fallos", error.message);
}
