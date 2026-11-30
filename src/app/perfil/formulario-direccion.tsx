"use client";

import dynamic from "next/dynamic";
import { useActionState, useState, useTransition } from "react";
import { LocateFixed, MapPin, Search } from "lucide-react";
import { CENTRO_POPAYAN, distanciaKm, type Punto } from "@/lib/ofertas";

/** Igual que RADIO_POPAYAN_KM del servidor: fuera de este radio no se acepta el punto. */
const RADIO_POPAYAN_KM = 25;
import { buscarDireccion, guardarDireccion, type EstadoPerfil } from "./acciones";

const MapaDireccion = dynamic(() => import("@/components/mapa-direccion"), {
  ssr: false,
  loading: () => <div className="h-72 w-full animate-pulse rounded-2xl bg-muted" />,
});

const campo = "rounded-xl border bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function FormularioDireccion({
  inicial,
  siguiente,
}: {
  inicial: { direccion: string; lat: number; lng: number } | null;
  siguiente?: string;
}) {
  const [estado, accion, guardando] = useActionState<EstadoPerfil, FormData>(guardarDireccion, null);
  const [direccion, setDireccion] = useState(inicial?.direccion ?? "");
  const [punto, setPunto] = useState<Punto>(inicial ? { lat: inicial.lat, lng: inicial.lng } : CENTRO_POPAYAN);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [buscando, iniciarBusqueda] = useTransition();
  // El pin por defecto (centro de Popayán) no es la casa de nadie: hay que buscar, usar el GPS o moverlo antes de guardar.
  const [confirmado, setConfirmado] = useState(Boolean(inicial));
  const [ubicando, setUbicando] = useState(false);

  function mover(p: Punto) {
    setPunto(p);
    setConfirmado(true);
  }

  function usarMiUbicacion() {
    if (!navigator.geolocation) {
      setAviso({ tipo: "error", texto: "Tu navegador no permite usar la ubicación. Mueve el pin hasta tu casa." });
      return;
    }
    setUbicando(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUbicando(false);
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (distanciaKm(p, CENTRO_POPAYAN) > RADIO_POPAYAN_KM) {
          setAviso({ tipo: "error", texto: "Tu ubicación actual está fuera de Popayán. Mueve el pin hasta tu casa en Popayán." });
          return;
        }
        mover(p);
        setAviso({ tipo: "ok", texto: "Usamos tu ubicación actual. Si no estás en casa, mueve el pin hasta allá." });
      },
      () => {
        setUbicando(false);
        setAviso({ tipo: "error", texto: "No pudimos leer tu ubicación. Revisa el permiso del navegador o mueve el pin." });
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function buscar() {
    iniciarBusqueda(async () => {
      const r = await buscarDireccion(direccion);
      if ("punto" in r) {
        mover(r.punto);
        setAviso(
          r.precision === "exacta"
            ? { tipo: "ok", texto: "La ubicamos. Revisa que el pin quedó en tu casa; si no, arrástralo." }
            : { tipo: "error", texto: "Ubicamos la calle o la zona, no la casa exacta. Arrastra el pin hasta tu casa o usa tu ubicación actual." },
        );
      } else {
        setAviso({ tipo: "error", texto: r.error });
      }
    });
  }

  return (
    <form action={accion} className="flex flex-col gap-3">
      <input type="hidden" name="lat" value={punto.lat.toFixed(6)} />
      <input type="hidden" name="lng" value={punto.lng.toFixed(6)} />
      {siguiente && <input type="hidden" name="siguiente" value={siguiente} />}
      <label className="flex flex-col gap-1.5 font-semibold">
        Tu dirección en Popayán
        <input
          name="direccion"
          required
          maxLength={200}
          value={direccion}
          onChange={(e) => setDireccion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              buscar();
            }
          }}
          autoComplete="street-address"
          placeholder="Ej.: Calle 5 # 9-25, barrio Centro"
          className={campo}
        />
      </label>
      <button
        type="button"
        onClick={buscar}
        disabled={buscando || direccion.trim().length < 3}
        className="flex items-center justify-center gap-2 rounded-full border border-primary py-3 font-display font-bold text-primary disabled:opacity-50"
      >
        <Search className="size-4" aria-hidden /> {buscando ? "Buscando…" : "Ubicar en el mapa"}
      </button>
      <button
        type="button"
        onClick={usarMiUbicacion}
        disabled={ubicando}
        className="flex items-center justify-center gap-2 rounded-full bg-secondary py-3 font-display font-bold text-secondary-foreground disabled:opacity-50"
      >
        <LocateFixed className="size-4" aria-hidden /> {ubicando ? "Ubicando…" : "Usar mi ubicación actual"}
      </button>
      {aviso && (
        <p className={`text-sm font-semibold ${aviso.tipo === "ok" ? "text-primary" : "text-mandarina-texto"}`} role={aviso.tipo === "ok" ? "status" : "alert"}>
          {aviso.texto}
        </p>
      )}
      <MapaDireccion punto={punto} onMover={mover} />
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <MapPin className="size-4" aria-hidden /> Solo tú ves tu dirección. Los negocios nunca la ven.
      </p>
      {estado?.error && (
        <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive" role="alert">
          {estado.error}
        </p>
      )}
      {estado?.ok && (
        <p className="rounded-xl bg-secondary px-4 py-3 text-sm font-semibold text-secondary-foreground" role="status">
          {estado.ok}
        </p>
      )}
      {!confirmado && (
        <p className="text-sm text-muted-foreground">Para guardar, ubica tu casa: busca la dirección, usa tu ubicación actual o mueve el pin.</p>
      )}
      <button
        disabled={guardando || !confirmado}
        className="rounded-full bg-primary py-3 font-display text-lg font-bold text-primary-foreground disabled:opacity-50"
      >
        {guardando ? "Guardando…" : "Guardar dirección"}
      </button>
    </form>
  );
}
