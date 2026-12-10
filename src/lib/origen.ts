// Origen de la visita. Quien llega por la ficha pública /n/<slug> queda con «negocio:<slug>»;
// si llega por un enlace con canal (/n/<slug>?o=qr) queda con «<canal>:<slug>», para medir el kit
// físico (QR y volantes) y la pauta por red. El proxy lo guarda en una cookie 7 días; la ficha de
// la oferta y la reserva lo leen.
export const COOKIE_ORIGEN = "salvori_origen";
export const DURACION_ORIGEN_S = 7 * 24 * 60 * 60;

/** Canales con enlace propio. «qr» es el hablador y el sticker del local; «volante», el impreso. */
export const CANALES = ["qr", "volante", "ig", "fb", "wa", "tiktok"] as const;
export type Canal = (typeof CANALES)[number];

export const CANAL_LABEL: Record<Canal, string> = {
  qr: "QR del local (hablador y sticker)",
  volante: "Volante impreso",
  ig: "Instagram",
  fb: "Facebook",
  wa: "WhatsApp",
  tiktok: "TikTok",
};

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ORIGEN = new RegExp(`^(negocio|${CANALES.join("|")}):(.+)$`);

/** Slug de /n/<slug> (o null si la ruta no es la ficha de un negocio). */
export function slugDeRuta(pathname: string): string | null {
  const m = /^\/n\/([^/]+)\/?$/.exec(pathname);
  if (!m) return null;
  const slug = decodeURIComponent(m[1]).toLowerCase();
  return SLUG.test(slug) && slug.length <= 60 ? slug : null;
}

/** Canal del parámetro `?o=` (o null si no es uno conocido). */
export function canalValido(valor: string | null | undefined): Canal | null {
  const v = valor?.trim().toLowerCase();
  return v && (CANALES as readonly string[]).includes(v) ? (v as Canal) : null;
}

/** Valor válido de la cookie o «directo». */
export function origenValido(valor: string | null | undefined): string {
  if (!valor) return "directo";
  const m = ORIGEN.exec(valor);
  return m && SLUG.test(m[2]) && m[2].length <= 60 ? valor : "directo";
}

/**
 * Origen que debe quedar al abrir /n/<slug>. Un canal explícito gana; sin canal, se conserva el
 * canal que ya traía la persona para ese mismo negocio (volver a la ficha no borra que llegó por QR).
 */
export function origenNuevo(previo: string | null | undefined, slug: string, canal: Canal | null): string {
  if (canal) return `${canal}:${slug}`;
  const actual = origenValido(previo);
  const m = ORIGEN.exec(actual);
  if (m && m[1] !== "negocio" && m[2] === slug) return actual;
  return `negocio:${slug}`;
}

/** Enlace con canal para imprimir o pautar. */
export function enlaceConCanal(sitio: string, slug: string, canal: Canal): string {
  return `${sitio.replace(/\/$/, "")}/n/${slug}?o=${canal}`;
}
