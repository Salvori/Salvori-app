import type { Metadata } from "next";
import { Suspense } from "react";
import { Cabecera } from "@/components/cabecera";
import { createClient } from "@/lib/supabase/server";
import { horarioATexto } from "@/lib/texto";
import { contextoNegocio } from "../../contexto";
import { NavegacionNegocio } from "../../navegacion";
import { FormularioMiNegocio } from "./formulario-mi-negocio";

export const metadata: Metadata = { title: "Editar mi negocio" };

async function Editar({ searchParams }: { searchParams: Promise<{ n?: string }> }) {
  const { n } = await searchParams;
  const { negocio, negocios } = await contextoNegocio(n);
  const supabase = await createClient();
  const { data: d } = await supabase
    .from("negocios")
    .select("id, slug, nombre, categoria, descripcion, direccion, lat, lng, horario, telefono_whatsapp")
    .eq("id", negocio.id)
    .single();
  if (!d) throw new Error("No pudimos cargar tu negocio.");

  return (
    <>
      <NavegacionNegocio actual="/negocio/configuracion" negocio={negocio} negocios={negocios} />
      <h2 className="mb-4 font-display text-xl font-extrabold text-primary">Editar mi negocio</h2>
      <FormularioMiNegocio
        negocio={{
          id: d.id,
          slug: d.slug,
          nombre: d.nombre,
          categoria: d.categoria,
          descripcion: d.descripcion,
          direccion: d.direccion,
          lat: d.lat,
          lng: d.lng,
          horario: horarioATexto(d.horario),
          telefono: d.telefono_whatsapp ?? "",
        }}
      />
    </>
  );
}

export default function EditarMiNegocio(props: PageProps<"/negocio/configuracion/local">) {
  return (
    <div className="flex min-h-screen flex-col">
      <Cabecera />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 pb-16">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
          <Editar searchParams={props.searchParams as Promise<{ n?: string }>} />
        </Suspense>
      </main>
    </div>
  );
}
