import { MapPin, Pencil, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { MapaNegocioDinamico } from "@/components/mapa-negocio-dinamico";
import { SubirLogo } from "@/components/subir-logo";
import { faltanCoordenadas } from "@/lib/ofertas";

export type DatosLocal = {
  id: string;
  nombre: string;
  slug: string;
  direccion: string;
  lat: number;
  lng: number;
  logo_url: string | null;
};

// Marca y ubicación del negocio en su panel: así lo ve el comprador.
export function MiLocal({ local, editar }: { local: DatosLocal; editar: string }) {
  const sinCoordenadas = faltanCoordenadas(local);
  return (
    <section className="rounded-2xl bg-card p-5 shadow-card" aria-labelledby="titulo-mi-local">
      <div className="flex items-center justify-between gap-3">
        <h2 id="titulo-mi-local" className="font-display text-lg font-bold text-primary">
          Tu local en Salvori
        </h2>
        <Link href={editar} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground">
          <Pencil className="size-4" aria-hidden /> Editar mi negocio
        </Link>
      </div>
      <div className="mt-3">
        <SubirLogo negocioId={local.id} nombre={local.nombre} logo={local.logo_url} />
      </div>
      <p className="mt-4 flex items-start gap-2 text-sm">
        <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        {local.direccion || <span className="text-muted-foreground">Sin dirección registrada.</span>}
      </p>
      {sinCoordenadas ? (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-accent/20 px-3 py-2 text-sm text-mandarina-texto" role="alert" data-testid="aviso-coordenadas">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Falta ubicar tu local en el mapa: los compradores no ven bien la distancia. Toca «Editar mi negocio» para ubicarlo.
        </p>
      ) : (
        <div className="mt-3">
          <MapaNegocioDinamico lat={local.lat} lng={local.lng} nombre={local.nombre} direccion={local.direccion} />
        </div>
      )}
      <Link href={`/n/${local.slug}`} className="mt-1 inline-block py-2 text-sm font-semibold text-primary underline underline-offset-4">
        Ver mi ficha pública
      </Link>
    </section>
  );
}
