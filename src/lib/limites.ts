// Límites de /entrar acordados con Dicson (P5). Sin dependencias de servidor para poder probarlos.
export type TipoIntento = "enlace_correo" | "enlace_ip" | "clave_correo" | "clave_ip";

export const LIMITES: Record<TipoIntento, { max: number; ventanaSeg: number; bloqueoSeg?: number }> = {
  // Enlace mágico: 3 envíos por correo cada 15 min y 10 por IP por hora.
  enlace_correo: { max: 3, ventanaSeg: 15 * 60 },
  enlace_ip: { max: 10, ventanaSeg: 60 * 60 },
  // Contraseña: 5 fallos con el mismo correo en 15 min bloquean ese correo 15 min; 20 intentos por IP cada 15 min.
  clave_correo: { max: 5, ventanaSeg: 15 * 60, bloqueoSeg: 15 * 60 },
  clave_ip: { max: 20, ventanaSeg: 15 * 60 },
};

export function esperaEnMinutos(segundos: number): number {
  return Math.max(1, Math.ceil(segundos / 60));
}

/** «Demasiados intentos. Intenta de nuevo en 12 minutos.» Nunca dice si el correo existe. */
export function mensajeEspera(minutos: number): string {
  return `Demasiados intentos. Intenta de nuevo en ${minutos} ${minutos === 1 ? "minuto" : "minutos"}.`;
}
