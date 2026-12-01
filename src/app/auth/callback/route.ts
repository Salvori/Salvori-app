import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rutaSegura } from "@/lib/sesion";

// Vuelta del enlace mágico. Acepta token_hash (plantilla de Salvori, sirve en
// otro dispositivo) o code (flujo PKCE por defecto de Supabase).
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const siguiente = rutaSegura(url.searchParams.get("next"));
  const tokenHash = url.searchParams.get("token_hash");
  const tipo = (url.searchParams.get("type") ?? "email") as EmailOtpType;
  const code = url.searchParams.get("code");

  const supabase = await createClient();
  let ok = false;
  if (tokenHash) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: tipo })).error;
  } else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }

  if (!ok) {
    return NextResponse.redirect(new URL(`/entrar?error=enlace&next=${encodeURIComponent(siguiente)}`, url.origin));
  }

  // Guarda la autorización de datos si el usuario ya existía (los nuevos la traen en el registro).
  const almacen = await cookies();
  const guardada = almacen.get("salvori_autorizacion")?.value;
  const { data } = await supabase.auth.getUser();
  if (guardada && data.user && !data.user.user_metadata?.autorizacion_datos) {
    try {
      await supabase.auth.updateUser({ data: { autorizacion_datos: JSON.parse(guardada) } });
    } catch {}
  }
  almacen.delete("salvori_autorizacion");

  // Primera vez de un comprador: pedir la dirección (puede omitirla y seguir a donde iba).
  if (data.user) {
    const [{ data: roles }, { data: direccion, error }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", data.user.id),
      supabase.from("direcciones_comprador").select("user_id").eq("user_id", data.user.id).maybeSingle(),
    ]);
    const lista = (roles ?? []).map((r) => r.role);
    // Negocio y admin entran directo a su panel cuando el enlace iba al inicio (o a una vista de comprador).
    const destinoComprador = siguiente === "/" || siguiente.startsWith("/perfil") || siguiente.startsWith("/mis-reservas");
    if (destinoComprador && lista.includes("admin")) return NextResponse.redirect(new URL("/admin", url.origin));
    if (destinoComprador && lista.includes("negocio")) return NextResponse.redirect(new URL("/negocio", url.origin));
    const soloComprador = lista.every((r) => r === "comprador");
    if (soloComprador && !error && !direccion && !siguiente.startsWith("/perfil")) {
      return NextResponse.redirect(new URL(`/perfil?primera=1&next=${encodeURIComponent(siguiente)}`, url.origin));
    }
  }

  return NextResponse.redirect(new URL(siguiente, url.origin));
}
