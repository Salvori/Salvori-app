// SEO y GEO (motores generativos): URL canónica, rutas privadas y datos
// estructurados schema.org. Funciones puras para poder probarlas.

export const NOMBRE_SITIO = "Salvori";
export const LEMA = "Lo bueno se aprovecha.";
export const COLOR_BOSQUE = "#174C3C";
export const COLOR_CREMA = "#F8F5EA";

/** URL pública del sitio sin «/» final (NEXT_PUBLIC_SITE_URL; en local, localhost). */
export function urlSitio(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** Rutas que no deben rastrearse ni indexarse. */
export const RUTAS_PRIVADAS = ["/admin", "/negocio", "/mis-reservas", "/perfil", "/api", "/entrar", "/auth", "/baja"] as const;

/** Serializa JSON-LD sin permitir cerrar la etiqueta <script>. */
export function jsonLd(datos: unknown): string {
  return JSON.stringify(datos).replace(/</g, "\\u003c");
}

export const INSTAGRAM_SALVORI = "https://www.instagram.com/salvorioficial/";

export function datosPortada(sitio: string, preguntas: ReadonlyArray<{ p: string; r: string }>) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${sitio}/#organizacion`,
        name: NOMBRE_SITIO,
        url: `${sitio}/`,
        logo: `${sitio}/icons/icon-512.png`,
        slogan: LEMA,
        // Perfiles oficiales: ayudan a buscadores y asistentes de IA a asociar la marca (confirmado por Dicson, 30 nov 2026).
        sameAs: [INSTAGRAM_SALVORI],
        areaServed: { "@type": "City", name: "Popayán", containedInPlace: { "@type": "Country", name: "Colombia" } },
      },
      {
        "@type": "WebSite",
        "@id": `${sitio}/#sitio`,
        name: NOMBRE_SITIO,
        url: `${sitio}/`,
        inLanguage: "es-CO",
        publisher: { "@id": `${sitio}/#organizacion` },
      },
      {
        "@type": "FAQPage",
        "@id": `${sitio}/#preguntas`,
        inLanguage: "es-CO",
        mainEntity: preguntas.map(({ p, r }) => ({
          "@type": "Question",
          name: p,
          acceptedAnswer: { "@type": "Answer", text: r },
        })),
      },
    ],
  };
}

const TIPO_NEGOCIO: Record<string, string> = {
  panaderia_pasteleria: "Bakery",
  cafe: "CafeOrCoffeeShop",
  comida_rapida: "FastFoodRestaurant",
  postres: "Bakery",
};

export type NegocioLd = {
  nombre: string;
  slug: string;
  categoria: string;
  descripcion: string | null;
  direccion: string | null;
  lat: number | null;
  lng: number | null;
  imagen: string | null;
  calificacion: { promedio: number; total: number } | null;
};

export function datosNegocio(sitio: string, n: NegocioLd) {
  const url = `${sitio}/n/${n.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": TIPO_NEGOCIO[n.categoria] ?? "Restaurant",
    "@id": `${url}#negocio`,
    name: n.nombre,
    url,
    ...(n.descripcion ? { description: n.descripcion } : {}),
    ...(n.imagen ? { image: n.imagen } : {}),
    address: {
      "@type": "PostalAddress",
      ...(n.direccion ? { streetAddress: n.direccion } : {}),
      addressLocality: "Popayán",
      addressRegion: "Cauca",
      addressCountry: "CO",
    },
    ...(n.lat !== null && n.lng !== null && (n.lat !== 0 || n.lng !== 0)
      ? { geo: { "@type": "GeoCoordinates", latitude: n.lat, longitude: n.lng } }
      : {}),
    ...(n.calificacion && n.calificacion.total > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(n.calificacion.promedio.toFixed(1)),
            ratingCount: n.calificacion.total,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  };
}

export type OfertaLd = {
  id: string;
  titulo: string;
  contenido: string;
  imagen: string | null;
  precioFinal: number;
  agotada: boolean;
  recogidaDesde: string;
  recogidaHasta: string;
  negocio: { nombre: string; slug: string };
};

export function datosOferta(sitio: string, o: OfertaLd) {
  const url = `${sitio}/oferta/${o.id}`;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#producto`,
    name: o.titulo,
    description: o.contenido,
    ...(o.imagen ? { image: o.imagen } : {}),
    brand: { "@type": "Brand", name: o.negocio.nombre },
    offers: {
      "@type": "Offer",
      url,
      price: o.precioFinal,
      priceCurrency: "COP",
      availability: o.agotada ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
      availabilityStarts: o.recogidaDesde,
      validThrough: o.recogidaHasta,
      seller: { "@type": "LocalBusiness", name: o.negocio.nombre, url: `${sitio}/n/${o.negocio.slug}` },
    },
  };
}

export type EntradaSitemap = {
  url: string;
  lastModified?: Date;
  changeFrequency?: "hourly" | "daily" | "monthly" | "yearly";
  priority?: number;
};

/** Rutas fijas más las fichas públicas de negocios y ofertas vigentes. */
export function entradasSitemap(
  sitio: string,
  negocios: ReadonlyArray<{ slug: string }>,
  ofertas: ReadonlyArray<{ id: string }>,
): EntradaSitemap[] {
  return [
    { url: `${sitio}/`, changeFrequency: "hourly", priority: 1 },
    { url: `${sitio}/privacidad`, changeFrequency: "yearly", priority: 0.2 },
    ...negocios.map((n) => ({ url: `${sitio}/n/${n.slug}`, changeFrequency: "daily" as const, priority: 0.7 })),
    ...ofertas.map((o) => ({ url: `${sitio}/oferta/${o.id}`, changeFrequency: "hourly" as const, priority: 0.6 })),
  ];
}
