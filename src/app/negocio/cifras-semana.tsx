import "server-only";
import { formatCOP } from "@/lib/formato";
import { createClient } from "@/lib/supabase/server";

/**
 * Cifras de los últimos 7 días del negocio activo (P7), plegadas debajo de las de hoy.
 * La función `cifras_mi_negocio` verifica en la base que quien pregunta sea del negocio (o admin).
 */
export async function CifrasSemana({ negocioId }: { negocioId: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cifras_mi_negocio", { p_negocio: negocioId, p_dias: 7 });
  const c = data?.[0];
  if (error || !c) return null;

  const promedio = c.calificacion_promedio === null ? "—" : String(c.calificacion_promedio).replace(".", ",");
  const cifras: { valor: string; texto: string }[] = [
    { valor: String(c.vistas_ofertas), texto: "vistas de ofertas" },
    { valor: String(c.reservas), texto: "reservas" },
    { valor: String(c.entregadas), texto: "entregadas" },
    { valor: String(c.no_recogidas), texto: "no recogidas" },
    { valor: formatCOP(Number(c.ventas)), texto: "ventas cobradas" },
    { valor: promedio, texto: c.calificaciones === 1 ? "calificación (1)" : `calificación (${c.calificaciones})` },
  ];

  return (
    <details className="mt-2 rounded-2xl bg-card px-4 py-2 shadow-card" data-testid="cifras-semana">
      <summary className="cursor-pointer py-1 text-sm font-semibold text-primary">Últimos 7 días</summary>
      <dl className="mt-2 grid grid-cols-3 gap-2 pb-2 text-center">
        {cifras.map((x) => (
          <div key={x.texto} className="flex flex-col-reverse rounded-xl bg-secondary p-2">
            <dt className="text-xs text-muted-foreground">{x.texto}</dt>
            <dd className="font-display text-lg font-extrabold text-primary">{x.valor}</dd>
          </div>
        ))}
      </dl>
      {Number(c.visitas_ficha) > 0 && (
        <p className="pb-2 text-xs text-muted-foreground">
          Tu página de negocio tuvo {c.visitas_ficha} {Number(c.visitas_ficha) === 1 ? "visita" : "visitas"}.
        </p>
      )}
    </details>
  );
}
