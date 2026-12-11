import { ENCABEZADOS_METRICAS, aCSV, desdePeriodo, filasMetricasCSV, periodoValido, type MetricaNegocio } from "@/lib/cifras";
import { rolesActuales } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fechaBogota } from "@/lib/tiempo";

// Cifras por negocio en CSV (solo admin; la función de la base también lo verifica).
export async function GET(request: Request) {
  const { roles } = await rolesActuales();
  if (!roles.includes("admin")) return new Response("No autorizado", { status: 403 });
  const periodo = periodoValido(new URL(request.url).searchParams.get("p"));
  const desde = desdePeriodo(periodo);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("metricas_negocios", desde ? { p_desde: desde } : {});
  if (error) return new Response("No pudimos generar el CSV.", { status: 500 });
  const csv = aCSV(ENCABEZADOS_METRICAS, filasMetricasCSV((data ?? []) as MetricaNegocio[]));
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="salvori-cifras-${periodo}-${fechaBogota()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
