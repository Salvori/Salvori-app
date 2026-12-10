import Image from "next/image";
import Link from "next/link";
import { Clock, Map as MapaIcono, MapPin, Star } from "lucide-react";
import { formatCOP } from "@/lib/formato";
import { etiquetaFormato } from "@/lib/esquema-oferta";
import { CATEGORIA_LABEL, textoDescuento, textoDisponibles, textoDistancia, urlFoto } from "@/lib/ofertas";
import { VentanaRecogida } from "@/components/ventana-recogida";
import { LogoNegocio } from "./logo-negocio";
import type { OfertaTarjeta } from "@/lib/catalogo";

export function TarjetaOferta({
  oferta,
  km,
  prioridad = false,
  sinDistancia = false,
  onVerMapa,
}: {
  oferta: OfertaTarjeta;
  km: number;
  prioridad?: boolean;
  /** En la ficha del negocio la distancia no aplica (todas son del mismo local). */
  sinDistancia?: boolean;
  /** En la portada: abre el mapa centrado en este negocio. */
  onVerMapa?: () => void;
}) {
  const vencida = oferta.vencida;
  const agotada = !vencida && (oferta.estado === "agotada" || oferta.cupos_disponibles <= 0);
  const foto = urlFoto(oferta.foto_url);

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl bg-card shadow-card" data-vencida={vencida || undefined}>
      <div className="relative aspect-[4/3] bg-muted">
        {foto && (
          <Image
            src={foto}
            alt={oferta.titulo}
            fill
            sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
            className={`object-cover object-center ${vencida ? "grayscale-[35%]" : ""}`}
            priority={prioridad}
          />
        )}
        {vencida && (
          <span className="absolute inset-x-0 bottom-0 bg-foreground/75 px-3 py-1.5 text-center text-sm font-bold text-background">
            Recogida terminada · vuelve pronto
          </span>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-primary px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-primary-foreground shadow-card">
          {etiquetaFormato(oferta.formato, oferta.lleva, oferta.paga)}
        </span>
        <span
          className="absolute right-3 top-3 rounded-full bg-accent px-3 py-1 font-display text-base font-extrabold text-accent-foreground shadow-card"
          aria-label={`Descuento de ${textoDescuento(oferta.precio_final, oferta.precio_habitual).slice(1)}`}
        >
          {textoDescuento(oferta.precio_final, oferta.precio_habitual)}
        </span>
      </div>
      {/* Alturas fijas para título y tamaño: así precio, datos y botones quedan alineados entre tarjetas. */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {CATEGORIA_LABEL[oferta.categoria] ?? oferta.categoria}
          </span>
          {oferta.calificacion ? (
            <span className="flex items-center gap-1 text-sm font-semibold">
              <Star className="size-4 fill-accent text-accent" aria-hidden />
              {oferta.calificacion.promedio.toFixed(1).replace(".", ",")}
              <span className="font-normal text-muted-foreground">({oferta.calificacion.total})</span>
            </span>
          ) : (
            <span className="text-xs font-semibold text-primary">Nuevo en Salvori</span>
          )}
        </div>
        <h3 className="mt-2 line-clamp-2 min-h-[3.25rem] font-display text-lg font-extrabold leading-snug tracking-tight text-primary" title={oferta.titulo}>
          {oferta.titulo}
        </h3>
        <p className="line-clamp-1 min-h-5 text-sm font-semibold text-foreground/75">{oferta.tamano ?? ""}</p>
        <Link href={`/n/${oferta.negocio.slug}`} className="mt-3 flex min-h-8 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary">
          <LogoNegocio nombre={oferta.negocio.nombre} logo={oferta.negocio.logo_url} tamano="sm" />
          {oferta.negocio.nombre}
        </Link>
        <div className="mt-auto flex items-baseline gap-2 pt-4">
          <span className="font-display text-[1.7rem] font-extrabold leading-none tracking-tight">{formatCOP(oferta.precio_final)}</span>
          <span className="text-sm text-muted-foreground line-through">{formatCOP(oferta.precio_habitual)}</span>
        </div>
        <p className="mt-1 text-sm font-semibold text-mandarina-texto">
          {vencida ? "Por ahora no se puede reservar" : agotada ? "Agotada" : textoDisponibles(oferta.cupos_disponibles, oferta.formato)}
        </p>
        <div className="mt-2 flex min-h-5 flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {!sinDistancia && (
            <span className="flex items-center gap-1">
              <MapPin className="size-4" aria-hidden />
              {textoDistancia(km)}
            </span>
          )}
          <span className="flex items-center gap-1">
            <Clock className="size-4" aria-hidden />
            <span>
              <VentanaRecogida desde={oferta.recogida_desde} hasta={oferta.recogida_hasta} />
            </span>
          </span>
        </div>
        {vencida ? (
          <Link
            href={`/oferta/${oferta.id}`}
            className="mt-5 rounded-full bg-muted py-3 text-center font-display font-bold text-muted-foreground transition-colors hover:bg-secondary"
          >
            Ver la oferta
          </Link>
        ) : agotada ? (
          <span className="mt-5 rounded-full bg-muted py-3 text-center font-display font-bold text-muted-foreground">
            Agotada
          </span>
        ) : (
          <Link
            href={`/oferta/${oferta.id}`}
            className="mt-5 rounded-full bg-primary py-3 text-center font-display font-bold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {oferta.formato === "promocion" ? "Reservar promoción" : "Reservar combo"}
          </Link>
        )}
        {onVerMapa && (
          <button
            type="button"
            onClick={onVerMapa}
            className="mx-auto mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-accent px-4 font-display text-sm font-bold text-accent-foreground transition-transform hover:-translate-y-0.5"
          >
            <MapaIcono className="size-4" aria-hidden /> Ver en el mapa
          </button>
        )}
      </div>
    </article>
  );
}
