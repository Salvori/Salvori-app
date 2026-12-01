import { connection } from "next/server";
import { clientePublico } from "@/lib/supabase/publico";

/**
 * Chequeo de salud para el monitoreo de disponibilidad (GitHub Actions cada 15 min).
 * Responde 200 si la app y la base de datos responden; 503 si la base no contesta.
 * No expone datos: solo el resultado y el tiempo de la consulta.
 */
export async function GET() {
  await connection(); // siempre en vivo, nunca desde la caché
  const inicio = performance.now();
  const db = clientePublico();
  let ok = false;
  if (db) {
    const { error } = await db.from("negocios").select("id", { head: true, count: "estimated" }).limit(1);
    ok = !error;
  }
  const ms = Math.round(performance.now() - inicio);
  return Response.json(
    { ok, servicio: "salvori", base_de_datos: ok ? "ok" : "sin respuesta", ms },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
