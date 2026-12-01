import { aCSV, desdePeriodo, fechaHoraBogota, periodoValido } from "@/lib/cifras";
import { rolesActuales } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { fechaBogota } from "@/lib/tiempo";

// Detalle de los chequeos de disponibilidad en CSV: evidencia del indicador «% uptime».
export async function GET(request: Request) {
  const { roles } = await rolesActuales();
  if (!roles.includes("admin")) return new Response("No autorizado", { status: 403 });
  const periodo = periodoValido(new URL(request.url).searchParams.get("p"));
  const desde = desdePeriodo(periodo);
  const supabase = await createClient();
  let consulta = supabase.from("chequeos_disponibilidad").select("creado_en, ok, codigo, ms, detalle").order("creado_en").limit(20000);
  if (desde) consulta = consulta.gte("creado_en", desde);
  const { data, error } = await consulta;
  if (error) return new Response("No pudimos generar el CSV.", { status: 500 });
  const csv = aCSV(
    ["Fecha y hora (Colombia)", "Resultado", "Código HTTP", "Tiempo de respuesta (ms)", "Detalle"],
    (data ?? []).map((c) => [fechaHoraBogota(c.creado_en), c.ok ? "En línea" : "Falla", c.codigo ?? "", c.ms ?? "", c.detalle ?? ""]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="salvori-disponibilidad-${periodo}-${fechaBogota()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
