import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { PERIODOS, desdePeriodo, periodoValido, porcentaje, totales, type MetricaNegocio } from "@/lib/cifras";
import { formatCOP, formatFecha } from "@/lib/formato";
import { createClient } from "@/lib/supabase/server";
import { instanteActual } from "@/lib/tiempo";
import { requerirAdmin } from "../contexto";
import { NavegacionAdmin } from "../navegacion";

export const metadata: Metadata = { title: "Cifras" };

function Dato({ valor, texto }: { valor: string | number; texto: string }) {
  return (
    <div className="rounded-2xl bg-card p-3 shadow-card">
      <p className="font-display text-2xl font-extrabold text-primary">{valor}</p>
      <p className="text-xs text-muted-foreground">{texto}</p>
    </div>
  );
}

export default async function Cifras(props: PageProps<"/admin/cifras">) {
  await requerirAdmin();
  const { p } = (await props.searchParams) as { p?: string };
  const periodo = periodoValido(p);
  const desde = desdePeriodo(periodo, new Date(instanteActual()));
  const supabase = await createClient();
  let consultaReactivaciones = supabase
    .from("oferta_reactivaciones")
    .select("oferta_origen_id, reactivada_en, negocio:negocios(nombre), oferta:ofertas!oferta_reactivaciones_oferta_origen_id_fkey(titulo)")
    .order("reactivada_en", { ascending: false })
    .limit(5000);
  if (desde) consultaReactivaciones = consultaReactivaciones.gte("reactivada_en", desde);
  const [{ data, error }, { data: disp }, { data: reactivadas }] = await Promise.all([
    supabase.rpc("metricas_negocios", desde ? { p_desde: desde } : {}),
    supabase.rpc("resumen_disponibilidad", desde ? { p_desde: desde } : {}),
    consultaReactivaciones,
  ]);
  if (error) throw new Error("No pudimos cargar las cifras.");
  const filas = (data ?? []) as MetricaNegocio[];
  const t = totales(filas);
  const d = disp?.[0];
  // Una fila por oferta original: cuántas veces se reactivó en el periodo y cuándo fue la última.
  const reactivaciones = new Map<string, { negocio: string; titulo: string; veces: number; ultima: string }>();
  for (const r of reactivadas ?? []) {
    const fila = reactivaciones.get(r.oferta_origen_id);
    if (fila) fila.veces += 1;
    else reactivaciones.set(r.oferta_origen_id, { negocio: r.negocio?.nombre ?? "—", titulo: r.oferta?.titulo ?? "—", veces: 1, ultima: r.reactivada_en });
  }

  return (
    <>
      <NavegacionAdmin actual="/admin/cifras" />
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Periodo">
        {(Object.keys(PERIODOS) as (keyof typeof PERIODOS)[]).map((k) => (
          <Link
            key={k}
            href={`/admin/cifras?p=${k}`}
            aria-current={k === periodo ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-bold ${k === periodo ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
          >
            {PERIODOS[k]}
          </Link>
        ))}
      </nav>

      <h2 className="mb-2 font-display text-lg font-bold text-primary">Negocios reales ({t.negocios})</h2>
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Dato valor={t.reservas} texto="reservas" />
        <Dato valor={t.entregadas} texto={`entregadas (${porcentaje(t.entregadas, t.confirmadas)} de las confirmadas)`} />
        <Dato valor={formatCOP(t.ingresos)} texto="vendido en el local" />
        <Dato valor={formatCOP(t.ahorro_compradores)} texto="ahorro de los compradores" />
        <Dato valor={t.visitas_kit} texto={`visitas por QR o volante (${t.reservas_kit} reservas)`} />
        <Dato valor={t.no_recogidas} texto="no recogidas" />
      </div>
      <a
        href={`/admin/cifras/csv?p=${periodo}`}
        className="mb-6 flex items-center justify-center gap-2 rounded-full bg-accent py-3 font-display font-extrabold text-accent-foreground"
      >
        <Download className="size-5" aria-hidden /> Descargar cifras por negocio (CSV)
      </a>

      <section className="mb-6 rounded-2xl bg-card p-4 shadow-card" aria-labelledby="titulo-disponibilidad">
        <h2 id="titulo-disponibilidad" className="font-display text-lg font-bold text-primary">
          Disponibilidad de salvori.co
        </h2>
        {!d || Number(d.chequeos) === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">Todavía no hay chequeos en este periodo.</p>
        ) : (
          <>
            <p className="mt-1">
              <span className="font-display text-2xl font-extrabold text-primary">{String(d.porcentaje).replace(".", ",")} %</span>{" "}
              <span className="text-sm text-muted-foreground">
                en línea · {d.chequeos} chequeos cada 15 min · respuesta promedio {d.ms_promedio ?? "—"} ms
              </span>
            </p>
            <p className="text-sm text-muted-foreground">
              {d.ultima_falla ? `Última falla: ${new Date(d.ultima_falla).toLocaleString("es-CO", { timeZone: "America/Bogota" })}` : "Sin fallas en el periodo."}
            </p>
          </>
        )}
        <a href={`/admin/cifras/disponibilidad?p=${periodo}`} className="mt-2 inline-block text-sm font-semibold text-primary underline underline-offset-4">
          Descargar el detalle de chequeos (CSV)
        </a>
      </section>

      <section className="mb-6 rounded-2xl bg-card p-4 shadow-card" aria-labelledby="titulo-reactivaciones">
        <h2 id="titulo-reactivaciones" className="font-display text-lg font-bold text-primary">
          Reactivaciones
        </h2>
        {reactivaciones.size === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">No se reactivaron ofertas en este periodo.</p>
        ) : (
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-1 font-semibold">Oferta</th>
                <th className="py-1 text-right font-semibold">Veces</th>
                <th className="py-1 text-right font-semibold">Última</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[...reactivaciones.entries()].map(([id, r]) => (
                <tr key={id} data-reactivacion={id}>
                  <td className="py-2">
                    <span className="font-semibold">{r.titulo}</span>
                    <span className="block text-xs text-muted-foreground">{r.negocio}</span>
                  </td>
                  <td className="py-2 text-right font-display font-bold text-primary">{r.veces}</td>
                  <td className="py-2 text-right text-muted-foreground">{formatFecha(r.ultima)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <h2 className="mb-2 font-display text-lg font-bold text-primary">Por negocio</h2>
      {filas.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-muted-foreground shadow-card">Todavía no hay negocios.</p>
      ) : (
        <ul className="space-y-3">
          {filas.map((f) => (
            <li key={f.negocio_id} className={`rounded-2xl bg-card p-4 shadow-card ${f.es_prueba ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="font-display text-lg font-bold text-primary">{f.nombre}</p>
                {f.es_prueba && <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold text-muted-foreground">Prueba</span>}
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted-foreground">Visitas a la ficha</dt>
                <dd className="text-right font-semibold">{f.visitas_ficha} ({f.visitas_kit} por QR o volante)</dd>
                <dt className="text-muted-foreground">Vistas de ofertas</dt>
                <dd className="text-right font-semibold">{f.vistas_ofertas}</dd>
                <dt className="text-muted-foreground">Reservas</dt>
                <dd className="text-right font-semibold">{f.reservas}</dd>
                <dt className="text-muted-foreground">Entregadas</dt>
                <dd className="text-right font-semibold">{f.entregadas} · {porcentaje(f.entregadas, f.confirmadas)}</dd>
                <dt className="text-muted-foreground">No recogidas</dt>
                <dd className="text-right font-semibold">{f.no_recogidas}</dd>
                <dt className="text-muted-foreground">Ingresos</dt>
                <dd className="text-right font-semibold">{formatCOP(Number(f.ingresos))}</dd>
                <dt className="text-muted-foreground">Calificación</dt>
                <dd className="text-right font-semibold">
                  {f.calificacion_promedio === null ? "—" : `${String(f.calificacion_promedio).replace(".", ",")} ★ (${f.calificaciones})`}
                </dd>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
