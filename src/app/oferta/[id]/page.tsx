import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Award, ChefHat, Clock, HeartHandshake, Mail, MapPin, MessageCircle, SprayCan, Star, Store } from "lucide-react";
import { Cabecera } from "@/components/cabecera";
import { MedirEvento } from "@/components/medir-evento";
import { LogoNegocio } from "@/components/logo-negocio";
import { etiquetaFormato } from "@/lib/esquema-oferta";
import { COOKIE_ORIGEN, origenValido } from "@/lib/origen";
import { formatCOP, formatHora } from "@/lib/formato";
import { CATEGORIA_LABEL, descuento, textoDisponibles, urlFoto } from "@/lib/ofertas";
import { VentanaRecogida } from "@/components/ventana-recogida";
import { usuarioActual } from "@/lib/sesion";
import { clientePublico } from "@/lib/supabase/publico";
import { instanteActual } from "@/lib/tiempo";
import { horarioLegible, telefonoWhatsApp } from "@/lib/texto";
import { datosOferta, jsonLd, urlSitio } from "@/lib/seo";
import { FormularioReserva } from "./formulario-reserva";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: PageProps<"/oferta/[id]">): Promise<Metadata> {
  const { id } = await params;
  const db = clientePublico();
  const { data: o } = db && UUID.test(id)
    ? await db
        .from("ofertas")
        .select("titulo, contenido, foto_url, precio_habitual, precio_final, negocio:negocios(nombre)")
        .eq("id", id)
        .maybeSingle()
    : { data: null };
  if (!o || !o.negocio) return { title: "Oferta" };
  const titulo = `${o.titulo} a ${formatCOP(o.precio_final)} en ${o.negocio.nombre}`;
  const descripcion = `${formatCOP(o.precio_final)} (antes ${formatCOP(o.precio_habitual)}, -${descuento(o.precio_final, o.precio_habitual)}%) en ${o.negocio.nombre}, Popayán. ${o.contenido}`.slice(0, 300);
  const foto = urlFoto(o.foto_url);
  return {
    title: titulo,
    description: descripcion,
    openGraph: {
      title: titulo,
      description: descripcion,
      type: "website",
      locale: "es_CO",
      siteName: "Salvori",
      url: `/oferta/${id}`,
      ...(foto ? { images: [{ url: foto, alt: o.titulo }] } : {}),
    },
    twitter: { card: "summary_large_image", title: titulo, description: descripcion, ...(foto ? { images: [foto] } : {}) },
  };
}

async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection();
  const db = clientePublico();
  if (!db || !UUID.test(id)) notFound();

  const { data: o } = await db
    .from("ofertas")
    .select(
      "id, tipo, formato, tamano, lleva, paga, titulo, contenido, categoria, foto_url, precio_habitual, precio_final, cupos_disponibles, recogida_desde, recogida_hasta, tiempo_preparacion_min, elaborado_en, estado, negocio:negocios(id, nombre, slug, logo_url, direccion, horario, telefono_whatsapp)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!o || !o.negocio) notFound();

  const origen = origenValido((await cookies()).get(COOKIE_ORIGEN)?.value);
  const [usuario, calificaciones, resumen] = await Promise.all([
    usuarioActual(),
    db.rpc("calificaciones_negocio", { negocio_id: o.negocio.id }).then((r) => r.data ?? []),
    // Promedio público: calificaciones + cada «No pude cumplir» como un 1 (P4 · 10).
    db.rpc("resumen_calificaciones", { negocio_ids: [o.negocio.id] }).then((r) => r.data?.[0] ?? null),
    db.rpc("registrar_vista", { oferta_id: o.id, origen }).then(() => null),
  ]);

  const foto = urlFoto(o.foto_url);
  const vencida = o.estado === "cerrada" || o.estado === "borrador" || new Date(o.recogida_hasta).getTime() <= instanteActual();
  const agotada = !vencida && (o.estado === "agotada" || o.cupos_disponibles <= 0);
  const promedio = resumen ? Number(resumen.promedio) : null;
  const horario = horarioLegible(o.negocio.horario, " · ") || null;

  return (
    <article className="text-[1.3125rem]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(
            datosOferta(urlSitio(), {
              id: o.id,
              titulo: o.titulo,
              contenido: o.contenido,
              imagen: foto,
              precioFinal: o.precio_final,
              agotada: agotada || vencida,
              recogidaDesde: o.recogida_desde,
              recogidaHasta: o.recogida_hasta,
              negocio: { nombre: o.negocio.nombre, slug: o.negocio.slug },
            }),
          ),
        }}
      />
      <MedirEvento
        clave={`vista:${o.id}`}
        evento="view_item"
        datos={{
          negocio_slug: o.negocio.slug,
          oferta_id: o.id,
          origen,
          categoria: o.categoria,
          titulo: o.titulo,
          valor: o.precio_final,
        }}
      />
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted md:aspect-[16/9]">
        {foto && <Image src={foto} alt={o.titulo} fill priority sizes="(min-width: 768px) 720px, 100vw" className="object-cover" />}
        <span className="absolute left-3 top-3 rounded-full bg-primary px-3 py-1 text-base font-bold uppercase tracking-wide text-primary-foreground">
          {etiquetaFormato(o.formato, o.lleva, o.paga)}
        </span>
        <span className="absolute right-3 top-3 rounded-full bg-accent px-3 py-1 font-display font-extrabold text-accent-foreground">
          -{descuento(o.precio_final, o.precio_habitual)}%
        </span>
      </div>

      <p className="mt-5 text-base font-semibold uppercase tracking-wide text-muted-foreground">
        {CATEGORIA_LABEL[o.categoria] ?? o.categoria}
      </p>
      <h1 className="mt-1 font-display text-[2.125rem] font-extrabold leading-tight text-primary">{o.titulo}</h1>
      {o.tamano && <p className="mt-1 font-semibold text-foreground/80">Tamaño: {o.tamano}</p>}
      <p className="mt-3 flex flex-wrap items-center gap-2 text-muted-foreground">
        <Link href={`/n/${o.negocio.slug}`} className="flex items-center gap-2 font-semibold text-foreground hover:text-primary">
          <LogoNegocio nombre={o.negocio.nombre} logo={o.negocio.logo_url} tamano="md" />
          {o.negocio.nombre}
        </Link>
        {promedio !== null ? (
          <span className="ml-2 flex items-center gap-1 font-semibold text-foreground">
            <Star className="size-5 fill-accent text-accent" aria-hidden />
            {promedio.toFixed(1).replace(".", ",")}
            <span className="font-normal text-muted-foreground">({resumen?.total})</span>
          </span>
        ) : (
          <span className="ml-2 text-base font-semibold text-primary">Nuevo en Salvori</span>
        )}
      </p>

      <div className="mt-4 flex items-baseline gap-3">
        <span className="font-display text-[2.125rem] font-extrabold">{formatCOP(o.precio_final)}</span>
        <span className="text-muted-foreground line-through">{formatCOP(o.precio_habitual)}</span>
      </div>
      <p className="mt-1 font-semibold text-mandarina-texto">{agotada ? "Agotada" : textoDisponibles(o.cupos_disponibles, o.formato)}</p>

      <section className="mt-5 rounded-2xl bg-card p-5 shadow-card">
        <h2 className="font-display text-[1.375rem] font-bold text-primary">Qué recibes</h2>
        <p className="mt-1 whitespace-pre-line">{o.contenido}</p>
        {o.formato === "lleva_paga" && o.lleva && o.paga && (
          <p className="mt-2 rounded-xl bg-secondary px-3 py-2 text-lg font-semibold text-secondary-foreground">
            Cada paquete trae {o.lleva} unidades y pagas {o.paga}: {formatCOP(Math.round(o.precio_final / o.paga))} por unidad.
          </p>
        )}
        <ul className="mt-4 space-y-2 text-lg text-muted-foreground">
          <li className="flex items-center gap-2">
            <Clock className="size-5 shrink-0" aria-hidden />
            <span>
              <VentanaRecogida desde={o.recogida_desde} hasta={o.recogida_hasta} />
            </span>
          </li>
          {o.tipo === "lote" && o.elaborado_en ? (
            <li className="flex items-center gap-2">
              <ChefHat className="size-5 shrink-0" aria-hidden />
              <span>
                Elaborado hoy a las <strong className="font-bold text-foreground">{formatHora(o.elaborado_en)}</strong>
              </span>
            </li>
          ) : o.tiempo_preparacion_min ? (
            <li className="flex items-center gap-2">
              <ChefHat className="size-5 shrink-0" aria-hidden />
              Listo en {o.tiempo_preparacion_min} min después de confirmar
            </li>
          ) : null}
          {o.negocio.direccion && (
            <li className="flex items-center gap-2">
              <MapPin className="size-5 shrink-0" aria-hidden />
              {o.negocio.direccion}
            </li>
          )}
          {horario && (
            <li className="flex items-center gap-2">
              <Store className="size-5 shrink-0" aria-hidden />
              Horario: {horario}
            </li>
          )}
          <li>
            <Link href={`/n/${o.negocio.slug}`} className="inline-block py-2 font-semibold text-primary underline underline-offset-4">
              Ver más de {o.negocio.nombre}
            </Link>
          </li>
        </ul>
      </section>

      <section className="mt-5 rounded-2xl bg-card p-5 shadow-card">
        {vencida ? (
          <div className="text-center" data-testid="oferta-vencida">
            <p className="font-display font-bold text-primary">La recogida de esta oferta ya terminó.</p>
            <p className="mt-1 text-lg text-muted-foreground">
              {o.negocio.nombre} la publica de nuevo pronto.{" "}
              <Link href={`/n/${o.negocio.slug}`} className="font-semibold text-primary underline underline-offset-4">
                Mira sus ofertas de hoy
              </Link>
              .
            </p>
          </div>
        ) : agotada ? (
          <p className="text-center font-display font-bold text-muted-foreground">Esta oferta se agotó.</p>
        ) : (
          <FormularioReserva
            ofertaId={o.id}
            precioFinal={o.precio_final}
            precioHabitual={o.precio_habitual}
            cupos={o.cupos_disponibles}
            porPaquetes={o.formato === "lleva_paga"}
            conSesion={Boolean(usuario)}
          />
        )}
        {!agotada && !vencida && (
          <ul className="mt-4 space-y-1.5 border-t pt-4 text-lg text-muted-foreground" aria-label="Cómo te avisamos">
            {telefonoWhatsApp(o.negocio.telefono_whatsapp) && (
              <li className="flex items-center gap-2">
                <MessageCircle className="size-5 shrink-0 text-primary" aria-hidden />
                Reserva aquí y avísale al negocio por WhatsApp.
              </li>
            )}
            <li className="flex items-center gap-2">
              <Mail className="size-5 shrink-0 text-primary" aria-hidden />
              Te avisamos por correo cuando el negocio confirme.
            </li>
          </ul>
        )}
      </section>

      {calificaciones.length > 0 && (
        <section className="mt-5">
          <h2 className="font-display text-[1.375rem] font-bold text-primary">Lo que dicen los compradores</h2>
          <ul className="mt-3 space-y-3">
            {calificaciones.slice(0, 5).map((c, i) => (
              <li key={i} className="rounded-2xl bg-card p-4 text-lg shadow-card">
                <ul className="grid grid-cols-3 gap-2" aria-label="Calificación de 1 a 5">
                  {[
                    { Icono: Award, nombre: "Calidad", valor: c.calidad },
                    { Icono: SprayCan, nombre: "Aseo", valor: c.aseo },
                    { Icono: HeartHandshake, nombre: "Atención", valor: c.atencion },
                  ].map(({ Icono, nombre, valor }) => (
                    <li key={nombre} className="flex flex-col items-center gap-1 rounded-xl bg-secondary/60 px-2 py-2.5 text-center">
                      <Icono className="size-5 text-primary" aria-hidden />
                      <span className="text-base font-semibold text-muted-foreground">{nombre}</span>
                      <span className="flex items-center gap-1 font-display text-[1.75rem] font-extrabold leading-none text-primary">
                        {valor}
                        <Star className="size-5 fill-accent text-accent" aria-hidden />
                      </span>
                    </li>
                  ))}
                </ul>
                {c.comentario && <p className="mt-1 text-muted-foreground">{c.comentario}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

export default function PaginaOferta(props: PageProps<"/oferta/[id]">) {
  return (
    <div className="flex min-h-screen flex-col">
      <Cabecera />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-2">
        <Suspense fallback={<div className="aspect-[4/3] animate-pulse rounded-2xl bg-muted" />}>
          <Ficha params={props.params} />
        </Suspense>
      </main>
    </div>
  );
}
