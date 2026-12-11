"use server";

import { cookies } from "next/headers";
import { COOKIE_ORIGEN, DURACION_ORIGEN_S, canalValido, origenNuevo, origenValido } from "@/lib/origen";
import { clientePublico } from "@/lib/supabase/publico";

/**
 * Respaldo del proxy: si la ficha se abrió desde la caché del navegador, deja el origen igual.
 * Con `contar`, registra además la visita (con su canal) para las cifras del negocio.
 */
export async function marcarOrigen(slug: string, canalTexto?: string | null, contar = false): Promise<void> {
  const canal = canalValido(canalTexto);
  const almacen = await cookies();
  const valor = origenValido(origenNuevo(almacen.get(COOKIE_ORIGEN)?.value, slug, canal));
  if (valor === "directo") return;
  almacen.set(COOKIE_ORIGEN, valor, { maxAge: DURACION_ORIGEN_S, path: "/", sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  if (contar) {
    const db = clientePublico();
    await db?.rpc("registrar_visita_negocio", { p_slug: slug, p_canal: canal ?? "directo" });
  }
}
