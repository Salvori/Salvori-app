import "server-only";
import { connection } from "next/server";
import { clientePublico } from "@/lib/supabase/publico";

export type OfertaTarjeta = {
  id: string;
  titulo: string;
  categoria: string;
  formato: string;
  tamano: string | null;
  lleva: number | null;
  paga: number | null;
  foto_url: string;
  precio_habitual: number;
  precio_final: number;
  cupos_disponibles: number;
  recogida_desde: string;
  recogida_hasta: string;
  estado: "activa" | "agotada" | "borrador" | "cerrada";
  /** Ya pasó la recogida: se muestra en la vitrina, pero no se puede reservar. */
  vencida: boolean;
  negocio: { id: string; nombre: string; slug: string; lat: number; lng: number; logo_url: string | null };
  calificacion: { promedio: number; total: number } | null;
};

const CAMPOS =
  "id, titulo, categoria, formato, tamano, lleva, paga, foto_url, precio_habitual, precio_final, cupos_disponibles, recogida_desde, recogida_hasta, estado, negocio:negocios(id, nombre, slug, lat, lng, logo_url)";

/** Misma oferta en días distintos (programadas, duplicadas): negocio + título. */
const claveVitrina = (o: { titulo: string; negocio: { id: string } | null }) => `${o.negocio?.id}|${o.titulo.trim().toLowerCase()}`;

/**
 * Ofertas para la portada: primero las vigentes (activas o agotadas con la recogida abierta) y
 * después la vitrina: las que ya pasaron la recogida y nadie retiró, la más reciente de cada una,
 * para que la portada siempre se vea llena. Esas no se pueden reservar. RLS ya filtra las de prueba.
 */
export async function ofertasPublicas(): Promise<OfertaTarjeta[] | null> {
  const db = clientePublico();
  if (!db) return null;
  await connection(); // cupos y ventanas cambian: siempre en el momento de la petición
  const ahora = new Date().toISOString();

  const [vigentes, pasadas] = await Promise.all([
    db.from("ofertas").select(CAMPOS).in("estado", ["activa", "agotada"]).gte("recogida_hasta", ahora).order("recogida_hasta").limit(200),
    db.from("ofertas").select(CAMPOS).lt("recogida_hasta", ahora).order("recogida_hasta", { ascending: false }).limit(300),
  ]);
  if (vigentes.error) throw new Error("No pudimos cargar las ofertas.");

  const activas = (vigentes.data ?? []).filter((o) => o.negocio).map((o) => ({ ...o, vencida: false }));
  const vistas = new Set(activas.map(claveVitrina));
  const vitrina = [];
  for (const o of pasadas.data ?? []) {
    if (!o.negocio || vistas.has(claveVitrina(o))) continue;
    vistas.add(claveVitrina(o));
    vitrina.push({ ...o, vencida: true });
  }
  const filas = [...activas, ...vitrina];
  const ids = [...new Set(filas.map((o) => o.negocio!.id))];
  const resumen = new Map<string, { promedio: number; total: number }>();
  if (ids.length) {
    const { data: cal } = await db.rpc("resumen_calificaciones", { negocio_ids: ids });
    for (const c of cal ?? []) resumen.set(c.negocio_id, { promedio: Number(c.promedio), total: c.total });
  }

  return filas.map((o) => ({
    ...o,
    negocio: o.negocio!,
    calificacion: resumen.get(o.negocio!.id) ?? null,
  }));
}

/** Logos de los negocios públicos, por nombre normalizado (para «Los primeros en Salvori»). */
export async function logosNegocios(clave: (nombre: string) => string): Promise<Record<string, string>> {
  const db = clientePublico();
  if (!db) return {};
  const { data } = await db.from("negocios").select("nombre, logo_url").not("logo_url", "is", null);
  return Object.fromEntries((data ?? []).filter((n) => n.logo_url).map((n) => [clave(n.nombre), n.logo_url as string]));
}
