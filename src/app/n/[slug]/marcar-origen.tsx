"use client";

import { useEffect } from "react";
import { marcarOrigen } from "./acciones";

/** Marca el origen y cuenta la visita una sola vez por negocio y canal en cada sesión del navegador. */
export function MarcarOrigen({ slug }: { slug: string }) {
  useEffect(() => {
    const canal = new URLSearchParams(window.location.search).get("o");
    const clave = `salvori_visita:${slug}:${canal ?? "directo"}`;
    let contar = true;
    try {
      contar = !sessionStorage.getItem(clave);
      sessionStorage.setItem(clave, "1");
    } catch {
      // Navegación privada sin almacenamiento: se cuenta igual.
    }
    marcarOrigen(slug, canal, contar).catch(() => {});
  }, [slug]);
  return null;
}
