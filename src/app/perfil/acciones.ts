"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dentroDePopayan, geocodificar } from "@/lib/geocodificar";
import type { Punto } from "@/lib/ofertas";
import { rutaSegura, usuarioActual } from "@/lib/sesion";
import { clienteServicio } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type ResultadoBusqueda = { punto: Punto; etiqueta: string; precision: "exacta" | "aproximada" } | { error: string };

const textoDireccion = z.string().trim().min(3, "Escribe tu dirección.").max(200, "La dirección es muy larga.");

/** Busca la dirección en Nominatim desde el servidor (nunca desde el navegador). */
export async function buscarDireccion(direccion: string): Promise<ResultadoBusqueda> {
  if (!(await usuarioActual())) return { error: "Entra con tu correo para continuar." };
  const d = textoDireccion.safeParse(direccion);
  if (!d.success) return { error: d.error.issues[0]?.message ?? "Revisa la dirección." };
  const r = await geocodificar(d.data);
  if ("punto" in r) return r;
  return {
    error:
      r.error === "sin-resultado"
        ? "No encontramos esa dirección en Popayán. Usa tu ubicación actual o mueve el pin hasta tu casa."
        : "No pudimos buscar la dirección ahora. Usa tu ubicación actual o mueve el pin hasta tu casa.",
  };
}

export type EstadoPerfil = { ok?: string; error?: string } | null;

const esquemaDireccion = z.object({
  direccion: textoDireccion,
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  siguiente: z.string().optional(),
});

export async function guardarDireccion(_p: EstadoPerfil, form: FormData): Promise<EstadoPerfil> {
  const usuario = await usuarioActual();
  if (!usuario) redirect("/entrar?next=/perfil");
  const d = esquemaDireccion.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: d.error.issues[0]?.message ?? "Revisa la dirección." };
  if (!dentroDePopayan({ lat: d.data.lat, lng: d.data.lng })) return { error: "El pin quedó fuera de Popayán. Muévelo hasta tu casa." };

  const supabase = await createClient();
  const { error } = await supabase.from("direcciones_comprador").upsert(
    { user_id: usuario.id, direccion: d.data.direccion, lat: d.data.lat, lng: d.data.lng, actualizado_en: new Date().toISOString() },
    { onConflict: "user_id" },
  );
  if (error) return { error: "No pudimos guardar tu dirección. Intenta de nuevo." };

  revalidatePath("/");
  revalidatePath("/perfil");
  if (d.data.siguiente) redirect(rutaSegura(d.data.siguiente));
  return { ok: "Dirección guardada. Las distancias se calculan desde aquí." };
}

const esquemaNombre = z.object({ nombre: z.string().trim().min(2, "Escribe tu nombre.").max(60) });

/** Nombre que ve el negocio en su bandeja y que sale en el ticket. */
export async function guardarNombre(_p: EstadoPerfil, form: FormData): Promise<EstadoPerfil> {
  if (!(await usuarioActual())) redirect("/entrar?next=/perfil");
  const d = esquemaNombre.safeParse({ nombre: form.get("nombre") });
  if (!d.success) return { error: d.error.issues[0]?.message ?? "Revisa tu nombre." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ data: { nombre: d.data.nombre } });
  if (error) return { error: "No pudimos guardar tu nombre. Intenta de nuevo." };
  revalidatePath("/perfil");
  revalidatePath("/mis-reservas");
  return { ok: "Nombre guardado." };
}

export async function borrarDireccion() {
  const usuario = await usuarioActual();
  if (!usuario) return;
  const supabase = await createClient();
  await supabase.from("direcciones_comprador").delete().eq("user_id", usuario.id);
  revalidatePath("/");
  revalidatePath("/perfil");
}

const MENSAJES_BAJA: Record<string, string> = {
  equipo: "Las cuentas de negocio y del equipo Salvori no se eliminan desde aquí. Escríbele al equipo Salvori y lo hacemos por ti.",
  reservas_en_curso:
    "Tienes reservas en curso. Cuando las recojas o se cancelen podrás eliminar tu cuenta (desde Mis reservas puedes cancelar las que siguen solicitadas).",
};

/**
 * Elimina la cuenta del comprador (Ley 1581 de 2012). Con la service_role y solo en el servidor:
 * verificar_baja_cuenta decide si se puede, y al borrar el usuario un trigger anonimiza sus
 * reservas y calificaciones (el negocio conserva sus cifras sin saber de quién eran).
 */
export async function eliminarMiCuenta(_p: EstadoPerfil, form: FormData): Promise<EstadoPerfil> {
  const usuario = await usuarioActual();
  if (!usuario) redirect("/entrar?next=/perfil");
  if (String(form.get("confirmacion") ?? "").trim().toUpperCase() !== "ELIMINAR") {
    return { error: "Escribe ELIMINAR para confirmar." };
  }
  const servicio = clienteServicio();
  if (!servicio) return { error: "No pudimos eliminar tu cuenta ahora. Intenta más tarde o escríbele al equipo Salvori." };

  const { data: veredicto, error: e1 } = await servicio.rpc("verificar_baja_cuenta", { p_uid: usuario.id });
  if (e1 || !veredicto) return { error: "No pudimos eliminar tu cuenta. Intenta de nuevo." };
  if (veredicto !== "ok") return { error: MENSAJES_BAJA[veredicto] ?? "No pudimos eliminar tu cuenta. Intenta de nuevo." };

  const { error: e2 } = await servicio.auth.admin.deleteUser(usuario.id);
  if (e2) {
    console.error("[eliminarMiCuenta] no se pudo borrar el usuario", e2.message);
    return { error: "No pudimos eliminar tu cuenta. Intenta de nuevo." };
  }
  // El usuario ya no existe: cerrar sesión borra las cookies aunque el servidor ya no tenga la sesión.
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  revalidatePath("/", "layout");
  redirect("/?cuenta=eliminada");
}
