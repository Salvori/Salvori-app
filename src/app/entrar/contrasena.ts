"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { intentoEntrada, ipCliente, limpiarFallosClave, mensajeEspera } from "@/lib/limite-entrada";
import { LIMITES } from "@/lib/limites";
import { rutaSegura } from "@/lib/sesion";

// Entrada con contraseña SOLO para demos y pruebas (usuarios de staging).
// Se activa con SALVORI_ENTRADA_CONTRASENA=1; en producción no se configura.
export type EstadoContrasena = { error: string } | null;

const esquema = z.object({
  email: z.string().trim().toLowerCase().email("Escribe un correo válido."),
  password: z.string().min(1, "Escribe la contraseña."),
  siguiente: z.string().optional(),
});

export async function entrarConContrasena(_p: EstadoContrasena, form: FormData): Promise<EstadoContrasena> {
  if (process.env.SALVORI_ENTRADA_CONTRASENA !== "1") return { error: "No disponible." };
  const datos = esquema.safeParse({
    email: form.get("email"),
    password: form.get("password"),
    siguiente: form.get("siguiente") ?? undefined,
  });
  if (!datos.success) return { error: datos.error.issues[0]?.message ?? "Revisa los datos." };

  // Límite propio: 20 intentos por IP cada 15 min, y 5 fallos con el mismo correo lo bloquean 15 min.
  const porIp = await intentoEntrada("clave_ip", await ipCliente());
  if (!porIp.permitido) return { error: mensajeEspera(porIp.esperaMin) };
  const porCorreo = await intentoEntrada("clave_correo", datos.data.email, false);
  if (!porCorreo.permitido) return { error: mensajeEspera(porCorreo.esperaMin) };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: datos.data.email, password: datos.data.password });
  if (error) {
    const fallo = await intentoEntrada("clave_correo", datos.data.email);
    // Al 5.º fallo ya avisa del bloqueo (mismo mensaje exista o no el correo).
    if (!fallo.permitido) return { error: mensajeEspera(fallo.esperaMin) };
    if (fallo.intentos >= LIMITES.clave_correo.max) return { error: mensajeEspera(LIMITES.clave_correo.bloqueoSeg! / 60) };
    return { error: "Correo o contraseña incorrectos." };
  }
  await limpiarFallosClave(datos.data.email);
  const siguiente = rutaSegura(datos.data.siguiente);
  // Igual que el enlace: negocio y admin van a su panel si iban al inicio.
  if (siguiente === "/") {
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
    const lista = (roles ?? []).map((r) => r.role);
    if (lista.includes("admin")) redirect("/admin");
    if (lista.includes("negocio")) redirect("/negocio");
  }
  redirect(siguiente);
}
