import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecera } from "@/components/cabecera";
import { correosMiembros } from "@/lib/avisos-negocio";
import { usuarioActual } from "@/lib/sesion";
import { clienteServicio } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { CanalesReservas } from "../canales-reservas";
import { contextoNegocio } from "../contexto";
import { MiLocal, type DatosLocal } from "../mi-local";
import { NavegacionNegocio } from "../navegacion";
import { TarjetaPlan } from "../tarjeta-plan";

export const metadata: Metadata = { title: "Configuración" };

/** A dónde llega el correo de cada reserva: los usuarios del negocio (ya verificado el acceso). */
async function correosDelNegocio(negocioId: string): Promise<string[]> {
  try {
    const db = clienteServicio();
    if (db) {
      const correos = await correosMiembros(db, negocioId);
      if (correos.length) return correos;
    }
  } catch {}
  const usuario = await usuarioActual();
  return usuario?.email ? [usuario.email] : [];
}

async function Configuracion({ searchParams }: { searchParams: Promise<{ n?: string }> }) {
  const { n } = await searchParams;
  const { negocio, negocios } = await contextoNegocio(n);
  const supabase = await createClient();
  const [{ data: local }, correos] = await Promise.all([
    supabase.from("negocios").select("id, nombre, slug, direccion, lat, lng, logo_url").eq("id", negocio.id).maybeSingle(),
    correosDelNegocio(negocio.id),
  ]);

  return (
    <>
      <NavegacionNegocio actual="/negocio/configuracion" negocio={negocio} negocios={negocios} />
      <div className="space-y-4">
        {local && <MiLocal local={local as DatosLocal} editar={`/negocio/configuracion/local?n=${negocio.slug}`} />}
        <CanalesReservas correos={correos} />
        <TarjetaPlan negocioId={negocio.id} />
      </div>
    </>
  );
}

export default function ConfiguracionNegocio(props: PageProps<"/negocio/configuracion">) {
  return (
    <div className="flex min-h-screen flex-col">
      <Cabecera />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 pb-16">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
          <Configuracion searchParams={props.searchParams as Promise<{ n?: string }>} />
        </Suspense>
      </main>
    </div>
  );
}
