import { hora12 } from "./formato";

// Programación de ofertas: días ISO (1 = lunes … 7 = domingo) y hora local de Colombia.
export const DIAS_SEMANA = [
  { n: 1, corto: "lun", letra: "l", largo: "Lunes" },
  { n: 2, corto: "mar", letra: "m", largo: "Martes" },
  { n: 3, corto: "mié", letra: "m", largo: "Miércoles" },
  { n: 4, corto: "jue", letra: "j", largo: "Jueves" },
  { n: 5, corto: "vie", letra: "v", largo: "Viernes" },
  { n: 6, corto: "sáb", letra: "s", largo: "Sábado" },
  { n: 7, corto: "dom", letra: "d", largo: "Domingo" },
] as const;

/** Orden en pantalla, como el calendario del celular en Colombia: d l m m j v s. */
export const ORDEN_SEMANA = [7, 1, 2, 3, 4, 5, 6] as const;

const diaCorto = new Intl.DateTimeFormat("en-US", { timeZone: "America/Bogota", weekday: "short" });
const ISO: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** Día ISO (1 = lunes … 7 = domingo) en hora de Colombia. */
export function diaIsoBogota(fecha: Date | string | number = Date.now()): number {
  return ISO[diaCorto.format(new Date(fecha))];
}

/** Días válidos, sin repetir y en orden ISO. */
export function normalizarDias(dias: unknown[]): number[] {
  return [...new Set(dias.map(Number))].filter((d) => Number.isInteger(d) && d >= 1 && d <= 7).sort((a, b) => a - b);
}

/**
 * Hora a la que se publica sola en los días elegidos: la misma hora a la que se publica
 * hoy, sin pasar del inicio de la recogida (así siempre cae antes de que termine).
 */
export function horaPublicacionSugerida(desde: string, ahora: Date | number = Date.now()): string {
  const min = Math.min(minutosBogota(ahora), minutosDeHora(desde));
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

export const HORA_24 = /^([01]\d|2[0-3]):[0-5]\d$/;

/** «lun, mié y vie», «todos los días». */
export function textoDias(dias: number[]): string {
  const orden = [...new Set(dias)].filter((d) => d >= 1 && d <= 7).sort((a, b) => a - b);
  if (orden.length === 7) return "todos los días";
  const nombres = orden.map((d) => DIAS_SEMANA[d - 1].corto);
  if (nombres.length <= 1) return nombres[0] ?? "";
  return `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}`;
}

const partesBogota = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/Bogota",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Minutos desde la medianoche, en hora de Colombia. */
export function minutosBogota(fecha: Date | string | number): number {
  const [h, m] = partesBogota.format(new Date(fecha)).split(":").map(Number);
  return h * 60 + m;
}

export function minutosDeHora(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

/** «11:00:00» (Postgres) → «11:00». */
export function horaCorta(hora: string): string {
  return hora.slice(0, 5);
}

/**
 * La tarea programada copia la plantilla con su misma hora local de recogida.
 * Si la hora de publicación cae después del fin de esa ventana, nunca publicaría.
 */
export function horaDentroDeVentana(horaPublicacion: string, recogidaDesde: string, recogidaHasta: string): boolean {
  const duracion = Math.round((new Date(recogidaHasta).getTime() - new Date(recogidaDesde).getTime()) / 60000);
  return minutosDeHora(horaPublicacion) < minutosBogota(recogidaDesde) + duracion;
}

/** «los lun, mié y vie», «todos los días». */
export function cadaDias(dias: number[]): string {
  return dias.length === 7 ? "todos los días" : `los ${textoDias(dias)}`;
}

/** Qué va a pasar con los días elegidos, en una frase. */
export function resumenDias(dias: number[], hoy: number, horaPublicacion: string): string {
  if (dias.length === 0) return "Elige al menos un día.";
  const otros = dias.filter((d) => d !== hoy);
  if (otros.length === 0) return "Se publica solo hoy.";
  const hora = hora12(horaPublicacion);
  if (otros.length === dias.length) return `Hoy no se publica. Sale sola ${cadaDias(dias)} a las ${hora}.`;
  return `Se publica hoy y se repite sola ${cadaDias(dias)} a las ${hora}.`;
}
