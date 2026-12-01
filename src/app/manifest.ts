import type { MetadataRoute } from "next";
import { COLOR_BOSQUE, COLOR_CREMA } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Salvori",
    short_name: "Salvori",
    description: "Combos y ofertas de comida con descuento en Popayán. Reserva desde el celular y recoge en el local.",
    lang: "es-CO",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: COLOR_CREMA,
    theme_color: COLOR_BOSQUE,
    categories: ["food", "shopping"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
