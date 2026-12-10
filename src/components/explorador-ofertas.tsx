"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Hand, Map as MapaIcono, Navigation, X } from "lucide-react";
import { TarjetaOferta } from "@/components/tarjeta-oferta";
import type { OfertaTarjeta } from "@/lib/catalogo";
import { CENTRO_POPAYAN, distanciaKm, ordenarCercanas, type Punto } from "@/lib/ofertas";

const MapaOfertas = dynamic(() => import("@/components/mapa-ofertas"), {
  ssr: false,
  loading: () => <div className="h-full min-h-[24rem] w-full animate-pulse rounded-2xl bg-muted" />,
});

/** Origen de las distancias: la dirección guardada, el GPS o un punto tocado en el mapa. Sin origen no se muestran. */
type Origen = "ninguno" | "direccion" | "gps" | "manual";
type Direccion = { direccion: string; lat: number; lng: number };
const CLAVE = "salvori-ubicacion";

function leerGuardada(): { punto: Punto; origen: Origen } | null {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
    if (v && typeof v.lat === "number" && typeof v.lng === "number") {
      return { punto: { lat: v.lat, lng: v.lng }, origen: v.estado === "gps" ? "gps" : "manual" };
    }
  } catch {}
  return null;
}

export function ExploradorOfertas({
  ofertas,
  direccion = null,
  pedirDireccion = false,
}: {
  ofertas: OfertaTarjeta[];
  /** Dirección guardada del comprador: origen de las distancias si existe. */
  direccion?: Direccion | null;
  /** Hay sesión pero aún no guardó su dirección. */
  pedirDireccion?: boolean;
}) {
  const desdeDireccion = direccion ? { lat: direccion.lat, lng: direccion.lng } : null;
  const [punto, setPunto] = useState<Punto>(desdeDireccion ?? CENTRO_POPAYAN);
  const [origen, setOrigen] = useState<Origen>(desdeDireccion ? "direccion" : "ninguno");
  const [mapa, setMapa] = useState<{ abierto: boolean; enfoque: Punto | null }>({ abierto: false, enfoque: null });
  const [buscando, setBuscando] = useState(false);
  const [avisoGps, setAvisoGps] = useState<string | null>(null);

  // La portada conserva su estado entre navegaciones: si cambia la dirección guardada, vuelve a tomarla como origen.
  const dLat = direccion?.lat;
  const dLng = direccion?.lng;
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (dLat !== undefined && dLng !== undefined) {
      setPunto({ lat: dLat, lng: dLng });
      setOrigen("direccion");
    } else {
      const g = leerGuardada();
      if (g) {
        setPunto(g.punto);
        setOrigen(g.origen);
      }
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [dLat, dLng]);

  useEffect(() => {
    if (origen !== "gps" && origen !== "manual") return;
    try {
      localStorage.setItem(CLAVE, JSON.stringify({ ...punto, estado: origen }));
    } catch {}
  }, [punto, origen]);

  const usarUbicacion = () => {
    if (!navigator.geolocation) return setAvisoGps("Tu navegador no permite usar la ubicación. Toca el mapa para elegir desde dónde buscar.");
    setBuscando(true);
    setAvisoGps(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setBuscando(false);
        setPunto({ lat: p.coords.latitude, lng: p.coords.longitude });
        setOrigen("gps");
      },
      () => {
        setBuscando(false);
        setAvisoGps("No pudimos acceder a tu ubicación. Toca el mapa para elegir desde dónde buscar.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const conDistancia = origen !== "ninguno";
  // Todas las ofertas de Popayán, de la más cercana a la más lejana (sin origen, desde el centro).
  const lista = useMemo(() => ordenarCercanas(ofertas.map((o) => ({ ...o, km: distanciaKm(punto, o.negocio) }))), [ofertas, punto]);

  const reservables = useMemo(() => lista.filter((o) => !o.vencida), [lista]);

  const abrirMapa = useCallback((enfoque: Punto | null) => setMapa({ abierto: true, enfoque }), []);
  const cerrarMapa = () => setMapa({ abierto: false, enfoque: null });

  useEffect(() => {
    if (!mapa.abierto) return;
    const alEscape = (e: KeyboardEvent) => e.key === "Escape" && setMapa({ abierto: false, enfoque: null });
    document.addEventListener("keydown", alEscape);
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", alEscape);
      document.body.style.overflow = anterior;
    };
  }, [mapa.abierto]);

  return (
    <>
      <section className="bg-primary py-12" aria-labelledby="titulo-ofertas">
        <div className="mx-auto max-w-5xl px-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="titulo-ofertas" className="font-display text-3xl font-extrabold tracking-tight text-primary-foreground md:text-4xl">
                Combos de hoy
              </h2>
              <p className="mt-1 text-primary-foreground/80">
                {reservables.length === 0
                  ? lista.length === 0
                    ? "Por ahora no hay combos publicados. Vuelve pronto."
                    : "Por ahora no hay combos para reservar. Mira lo que publican nuestros negocios y vuelve pronto."
                  : `${reservables.length} ${reservables.length === 1 ? "combo disponible" : "combos disponibles"} en Popayán${
                      origen === "direccion" ? ", ordenados desde tu dirección" : conDistancia ? ", ordenados desde tu ubicación" : ""
                    }.`}
              </p>
            </div>
            {reservables.length > 0 && (
              <button
                type="button"
                onClick={() => abrirMapa(null)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary-foreground px-5 font-display font-bold text-primary shadow-card transition-transform hover:-translate-y-0.5"
              >
                <MapaIcono className="size-4" aria-hidden /> Ver todos en el mapa
              </button>
            )}
          </div>
          {pedirDireccion && (
            <p className="mt-4 rounded-2xl bg-primary-foreground/10 px-4 py-3 text-sm text-primary-foreground">
              <Link href="/perfil?next=/" className="font-semibold underline underline-offset-4">
                Guarda tu dirección
              </Link>{" "}
              para ver qué tan cerca de tu casa está cada combo.
            </p>
          )}
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lista.map((o, i) => (
              <TarjetaOferta
                key={o.id}
                oferta={o}
                km={o.km}
                prioridad={i === 0}
                sinDistancia={!conDistancia}
                onVerMapa={o.vencida ? undefined : () => abrirMapa({ lat: o.negocio.lat, lng: o.negocio.lng })}
              />
            ))}
          </div>
        </div>
      </section>

      {mapa.abierto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-mapa"
          className="fixed inset-0 z-[1000] flex flex-col bg-background/95 p-3 backdrop-blur-sm md:p-6"
        >
          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 id="titulo-mapa" className="font-display text-2xl font-extrabold text-primary">
                Combos en el mapa
              </h2>
              <button
                type="button"
                onClick={cerrarMapa}
                className="inline-flex size-11 items-center justify-center rounded-full bg-secondary text-secondary-foreground"
                aria-label="Cerrar el mapa"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <p className="flex items-start gap-2 rounded-2xl bg-accent px-4 py-3 font-display text-base font-bold text-accent-foreground shadow-card">
              <Hand className="mt-0.5 size-5 shrink-0" aria-hidden />
              Toca un pin para ver sus combos, o toca el mapa para buscar desde otro punto.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={usarUbicacion}
                disabled={buscando}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 font-display font-bold text-primary-foreground disabled:opacity-60"
              >
                <Navigation className="size-4" aria-hidden />
                {buscando ? "Buscando…" : "Usar mi ubicación"}
              </button>
              {avisoGps && (
                <p className="text-sm font-semibold text-mandarina-texto" role="alert">
                  {avisoGps}
                </p>
              )}
            </div>
            <div className="min-h-[22rem] flex-1">
              <MapaOfertas
                ofertas={reservables}
                punto={punto}
                enfoque={mapa.enfoque}
                mostrarComprador={conDistancia}
                onElegir={(p) => {
                  setPunto(p);
                  setOrigen("manual");
                }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
