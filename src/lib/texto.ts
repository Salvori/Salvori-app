import { hora12 } from "./formato";

/** «Panadería El Morro» → «panaderia-el-morro» (formato que exige negocios.slug). */
export function slugify(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

/** Horario como texto editable, en 12 h: una línea por tramo, «lun-sab: 11:30 am - 3 pm». */
export function horarioATexto(horario: unknown): string {
  if (!horario || typeof horario !== "object" || Array.isArray(horario)) return "";
  return Object.entries(horario as Record<string, unknown>)
    .map(([dias, horas]) => {
      const texto = String(horas)
        .replace(/\b(\d{1,2}):(\d{2})\b/g, (_, h: string, m: string) => hora12(`${h}:${m}`).replace(/ /g, " "))
        .replace(/\s*-\s*/g, " - ");
      return `${dias}: ${texto}`;
    })
    .join("\n");
}

const HORA_ESCRITA = /(\d{1,2})(?::(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)?/gi;

/**
 * «7 am - 7 pm», «7:30 a. m. - 3 p. m.» o «07:00-19:00» → «07:00-19:00» (así se guarda).
 * Si no reconoce exactamente dos horas, deja el texto tal cual.
 */
export function horasA24(texto: string): string {
  const horas = [...texto.matchAll(HORA_ESCRITA)];
  if (horas.length !== 2) return texto.trim();
  const convertidas = horas.map(([, h, m, sufijo]) => {
    let hora = Number(h);
    const minutos = Number(m ?? 0);
    const pm = sufijo ? /^p/i.test(sufijo) : null;
    if (pm === true && hora < 12) hora += 12;
    if (pm === false && hora === 12) hora = 0;
    if (hora > 23 || minutos > 59) return null;
    return `${String(hora).padStart(2, "0")}:${String(minutos).padStart(2, "0")}`;
  });
  return convertidas.every(Boolean) ? convertidas.join("-") : texto.trim();
}

/**
 * Horario para leer, en 12 h: «lun-sab: 07:00-19:00» → «lun-sab: 7 am – 7 pm».
 * Se guarda en 24 h («07:00-19:00»); los formularios lo editan en 12 h con horarioATexto.
 */
export function horarioLegible(horario: unknown, separador = "\n"): string {
  if (!horario || typeof horario !== "object" || Array.isArray(horario)) return "";
  return Object.entries(horario as Record<string, unknown>)
    .map(([dias, horas]) => {
      const legible = String(horas)
        .replace(/\b(\d{1,2}):(\d{2})\b/g, (_, h: string, m: string) => hora12(`${h}:${m}`))
        .replace(/\s*-\s*/g, " – ");
      return `${dias}: ${legible}`;
    })
    .join(separador);
}

export function textoAHorario(texto: string): Record<string, string> {
  const horario: Record<string, string> = {};
  for (const linea of texto.split(/\r?\n/)) {
    const corte = linea.indexOf(":");
    if (corte < 1) continue;
    const dias = linea.slice(0, corte).trim();
    const horas = linea.slice(corte + 1).trim();
    if (dias && horas) horario[dias] = horasA24(horas);
  }
  return horario;
}

/** Celular colombiano o número con indicativo → solo dígitos con 57 al inicio. Null si no es válido. */
export function telefonoWhatsApp(telefono: string | null | undefined): string | null {
  const digitos = (telefono ?? "").replace(/\D/g, "");
  if (/^3\d{9}$/.test(digitos)) return `57${digitos}`;
  if (digitos.length >= 11 && digitos.length <= 15) return digitos;
  return null;
}

/** Enlace wa.me con el texto ya escrito. Null si el negocio no tiene WhatsApp válido. */
export function enlaceWhatsApp(telefono: string | null | undefined, texto: string): string | null {
  const numero = telefonoWhatsApp(telefono);
  return numero ? `https://wa.me/${numero}?text=${encodeURIComponent(texto)}` : null;
}

export type DatosPedidoWhatsApp = {
  titulo: string;
  cantidad: number;
  comprador: string;
  /** Ventana de recogida ya en texto, p. ej. «Recoge hoy de 17:00 a 19:00». */
  ventana: string;
  codigo: string | null;
};

/** Mensaje que el comprador envía al negocio desde su WhatsApp (solo su nombre, nada más de él). */
export function mensajePedidoWhatsApp(d: DatosPedidoWhatsApp): string {
  return [
    "Hola, te escribo desde Salvori. Acabo de reservar:",
    `${d.cantidad} × ${d.titulo}`,
    `A nombre de: ${d.comprador}`,
    d.ventana,
    `Código: ${d.codigo ?? "pendiente de confirmar"}`,
    d.codigo ? "¡Nos vemos en el local!" : "¿Me la confirmas en Salvori, por favor?",
  ].join("\n");
}
