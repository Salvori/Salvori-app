// Cifras por negocio para /admin/cifras y su descarga en CSV (rubro 04 · Sprint 5 de la cotización).

export const PERIODOS = { "7": "Últimos 7 días", "30": "Últimos 30 días", todo: "Todo el piloto" } as const;
export type Periodo = keyof typeof PERIODOS;

export function periodoValido(v: string | null | undefined): Periodo {
  return v === "7" || v === "30" || v === "todo" ? v : "30";
}

/** Inicio del periodo en ISO (null = desde el principio). */
export function desdePeriodo(p: Periodo, ahora: Date = new Date()): string | null {
  if (p === "todo") return null;
  return new Date(ahora.getTime() - Number(p) * 24 * 60 * 60 * 1000).toISOString();
}

export type MetricaNegocio = {
  negocio_id: string;
  nombre: string;
  slug: string;
  es_prueba: boolean;
  activo: boolean;
  visitas_ficha: number;
  visitas_kit: number;
  vistas_ofertas: number;
  reservas: number;
  confirmadas: number;
  entregadas: number;
  no_recogidas: number;
  canceladas: number;
  rechazadas: number;
  unidades_entregadas: number;
  ingresos: number;
  ahorro_compradores: number;
  reservas_kit: number;
  calificacion_promedio: number | null;
  calificaciones: number;
};

export type Totales = Omit<MetricaNegocio, "negocio_id" | "nombre" | "slug" | "es_prueba" | "activo" | "calificacion_promedio"> & {
  negocios: number;
};

const SUMABLES = [
  "visitas_ficha", "visitas_kit", "vistas_ofertas", "reservas", "confirmadas", "entregadas", "no_recogidas",
  "canceladas", "rechazadas", "unidades_entregadas", "ingresos", "ahorro_compradores", "reservas_kit", "calificaciones",
] as const;

/** Totales de los negocios reales (los de prueba no cuentan). */
export function totales(filas: MetricaNegocio[]): Totales {
  const reales = filas.filter((f) => !f.es_prueba);
  const t = { negocios: reales.length } as Totales;
  for (const k of SUMABLES) t[k] = reales.reduce((s, f) => s + Number(f[k] ?? 0), 0);
  return t;
}

/** Porcentaje entero (o «—» si no hay base). */
export function porcentaje(parte: number, total: number): string {
  return total > 0 ? `${Math.round((100 * parte) / total)} %` : "—";
}

/** Celda CSV: comillas si hace falta y sin fórmulas (evita inyección al abrir en Excel). */
export function celdaCSV(v: unknown): string {
  let t = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** CSV con «;» (Excel en español) y BOM para que abra bien con tildes. */
export function aCSV(encabezados: string[], filas: unknown[][]): string {
  const lineas = [encabezados, ...filas].map((f) => f.map(celdaCSV).join(";"));
  return "﻿" + lineas.join("\r\n") + "\r\n";
}

export const ENCABEZADOS_METRICAS = [
  "Negocio", "Slug", "Tipo", "Visitas a la ficha", "Visitas por QR o volante", "Vistas de ofertas", "Reservas",
  "Confirmadas", "Entregadas", "No recogidas", "Canceladas", "Rechazadas", "Unidades entregadas", "Ingresos (COP)",
  "Ahorro de compradores (COP)", "Reservas por QR o volante", "Calificación promedio", "Calificaciones",
];

export function filasMetricasCSV(filas: MetricaNegocio[]): unknown[][] {
  return filas.map((f) => [
    f.nombre, f.slug, f.es_prueba ? "Prueba" : f.activo ? "Activo" : "Inactivo", f.visitas_ficha, f.visitas_kit,
    f.vistas_ofertas, f.reservas, f.confirmadas, f.entregadas, f.no_recogidas, f.canceladas, f.rechazadas,
    f.unidades_entregadas, f.ingresos, f.ahorro_compradores, f.reservas_kit,
    f.calificacion_promedio === null ? "" : String(f.calificacion_promedio).replace(".", ","), f.calificaciones,
  ]);
}

/** Fecha y hora de Colombia para el CSV (AAAA-MM-DD HH:MM). */
export function fechaHoraBogota(iso: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}
