import Image from "next/image";
import { VentanaRecogida } from "@/components/ventana-recogida";
import { formatCOP, horaInput } from "@/lib/formato";
import { urlFoto } from "@/lib/ofertas";
import { createClient } from "@/lib/supabase/server";
import { instanteActual } from "@/lib/tiempo";
import { cambiarVitrina } from "../../acciones";
import { ReactivarOferta } from "./reactivar-oferta";

/** Ofertas del negocio para el admin: reactivar las que ya cerraron y decidir si siguen en la vitrina. */
export async function OfertasNegocio({ negocioId }: { negocioId: string }) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("ofertas")
    .select("id, titulo, foto_url, precio_final, precio_habitual, cupos_total, cupos_disponibles, recogida_desde, recogida_hasta, estado, retirada_en")
    .eq("negocio_id", negocioId)
    .neq("estado", "borrador")
    .order("creado_en", { ascending: false })
    .limit(20);
  const ahora = instanteActual();
  const ofertas = data ?? [];

  return (
    <section className="mb-8 rounded-2xl bg-card p-5 shadow-card" aria-labelledby="titulo-ofertas-negocio">
      <h3 id="titulo-ofertas-negocio" className="font-display text-lg font-bold text-primary">
        Ofertas
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Las que ya pasaron la recogida siguen en la portada sin poder reservarse. Reactívalas para publicarlas hoy, o quítalas de la portada.
      </p>
      {ofertas.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Este negocio todavía no ha publicado ofertas.</p>
      ) : (
        <ul className="mt-3 divide-y">
          {ofertas.map((o) => {
            const abierta = new Date(o.recogida_hasta).getTime() > ahora;
            const reservable = o.estado === "activa" && abierta && o.cupos_disponibles > 0;
            const enVitrina = !o.retirada_en;
            const estado = reservable
              ? "Activa"
              : o.estado !== "cerrada" && abierta
                ? "Agotada"
                : enVitrina
                  ? "Recogida terminada · en la portada"
                  : "Retirada de la portada";
            const foto = urlFoto(o.foto_url);
            return (
              <li key={o.id} data-oferta-admin={o.id} className="flex gap-3 py-3">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-muted">
                  {foto && <Image src={foto} alt="" fill sizes="64px" className="object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display font-bold text-primary">{o.titulo}</p>
                  <p className="text-sm">
                    {formatCOP(o.precio_final)} <span className="text-muted-foreground line-through">{formatCOP(o.precio_habitual)}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{estado}</span> · {o.cupos_disponibles}/{o.cupos_total} ·{" "}
                    <VentanaRecogida desde={o.recogida_desde} hasta={o.recogida_hasta} />
                  </p>
                  {!reservable && (
                    <div className="flex flex-wrap items-start gap-x-4">
                      <ReactivarOferta
                        ofertaId={o.id}
                        negocioId={negocioId}
                        titulo={o.titulo}
                        desde={horaInput(o.recogida_desde)}
                        hasta={horaInput(o.recogida_hasta)}
                        cupos={o.cupos_total}
                      />
                      {!abierta && (
                        <form action={cambiarVitrina} className="mt-2">
                          <input type="hidden" name="ofertaId" value={o.id} />
                          <input type="hidden" name="negocioId" value={negocioId} />
                          <input type="hidden" name="mostrar" value={enVitrina ? "no" : "si"} />
                          <button className="py-2 text-sm font-semibold text-primary underline underline-offset-4">
                            {enVitrina ? "Quitar de la portada" : "Volver a mostrar en la portada"}
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
