import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecera } from "@/components/cabecera";
import { createClient } from "@/lib/supabase/server";
import { fechaBogota, instanteActual } from "@/lib/tiempo";
import { AvisosNegocio } from "./avisos";
import { contextoNegocio } from "./contexto";
import { NavegacionNegocio } from "./navegacion";
import { TarjetaReserva, type ReservaBandeja } from "./tarjeta-reserva";

export const metadata: Metadata = { title: "Reservas" };

const ORDEN: Record<string, number> = { solicitada: 0, confirmada: 1, lista: 2, entregada: 3, no_recogida: 4, rechazada: 5, cancelada: 6 };

async function Bandeja({ searchParams }: { searchParams: Promise<{ n?: string }> }) {
  const { n } = await searchParams;
  const { negocio, negocios } = await contextoNegocio(n);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reservas_negocio", { negocio_id: negocio.id });
  if (error) throw new Error("No pudimos cargar las reservas.");

  // Reservas de hoy (hora de Colombia), nuevas arriba.
  const ahora = instanteActual();
  const hoy = fechaBogota(ahora);
  const reservas = ((data ?? []) as ReservaBandeja[])
    .filter((r) => fechaBogota(r.solicitada_en) === hoy || ["solicitada", "confirmada", "lista"].includes(r.estado))
    .sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado] || b.solicitada_en.localeCompare(a.solicitada_en));
  const pendientes = reservas.filter((r) => r.estado === "solicitada").length;

  return (
    <>
      <NavegacionNegocio actual="/negocio" negocio={negocio} negocios={negocios} />
      <AvisosNegocio negocioId={negocio.id} pendientes={pendientes} />
      {reservas.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-muted-foreground shadow-card">
          Aún no hay reservas hoy. Cuando alguien reserve, te avisamos aquí.
        </p>
      ) : (
        <ul className="space-y-4">
          {reservas.map((r) => (
            <TarjetaReserva key={`${r.id}-${r.estado}`} r={r} ahora={ahora} negocioSlug={negocio.slug} />
          ))}
        </ul>
      )}
    </>
  );
}

export default function PanelNegocio(props: PageProps<"/negocio">) {
  return (
    <div className="flex min-h-screen flex-col">
      <Cabecera />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 pb-16">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
          <Bandeja searchParams={props.searchParams as Promise<{ n?: string }>} />
        </Suspense>
      </main>
    </div>
  );
}
