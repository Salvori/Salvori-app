import type { NextRequest } from "next/server";
import { COOKIE_ORIGEN, DURACION_ORIGEN_S, canalValido, origenNuevo, slugDeRuta } from "@/lib/origen";
import { updateSession } from "@/lib/supabase/proxy";

// Next.js 16 llama «proxy» a lo que antes era middleware.
export async function proxy(request: NextRequest) {
  const response = await updateSession(request);
  // Quien llega por /n/<slug> queda con origen «negocio:<slug>» (o «<canal>:<slug>» si el enlace
  // trae ?o=qr, ?o=volante, ?o=ig…) hasta reservar (7 días).
  // Los enlaces precargados (prefetch) no cuentan como visita.
  const h = request.headers;
  const precarga = h.has("next-router-prefetch") || /prefetch/i.test(`${h.get("purpose") ?? ""} ${h.get("sec-purpose") ?? ""}`);
  const slug = precarga ? null : slugDeRuta(request.nextUrl.pathname);
  if (slug) {
    const canal = canalValido(request.nextUrl.searchParams.get("o"));
    const valor = origenNuevo(request.cookies.get(COOKIE_ORIGEN)?.value, slug, canal);
    response.cookies.set(COOKIE_ORIGEN, valor, {
      maxAge: DURACION_ORIGEN_S,
      path: "/",
      sameSite: "lax",
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
    });
  }
  return response;
}

export const config = {
  matcher: [
    // Todo menos estáticos e imágenes.
    "/((?!_next/static|_next/image|favicon.ico|favicon.svg|brand/|.*\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
};
