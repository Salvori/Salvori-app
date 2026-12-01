"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Link2, Navigation } from "lucide-react";
import { ubicarConEnlace } from "@/lib/acciones-ubicacion";
import { CENTRO_POPAYAN, distanciaKm, type Punto } from "@/lib/ofertas";

const SelectorMapa = dynamic(() => import("@/components/selector-mapa"), {
  ssr: false,
  loading: () => <div className="h-72 w-full animate-pulse rounded-2xl bg-muted" />,
});

const campo = "rounded-xl border bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";
const etiqueta = "flex flex-col gap-1.5 font-semibold";

/**
 * Ubicación del local en el mapa (admin y panel del negocio): enlace de Google Maps, GPS,
 * tocar el mapa o escribir coordenadas. Envía los campos «lat» y «lng» del formulario.
 */
export function UbicacionNegocio({ inicial }: { inicial: Punto | null }) {
  const negocio = inicial;
  // Texto en los campos (se puede escribir «-76.» a medias); el mapa usa el número.
  const [coord, setCoord] = useState({ lat: String(negocio?.lat ?? CENTRO_POPAYAN.lat), lng: String(negocio?.lng ?? CENTRO_POPAYAN.lng) });
  const setPunto = (p: { lat: number; lng: number }) => setCoord({ lat: p.lat.toFixed(6), lng: p.lng.toFixed(6) });
  const punto = { lat: Number(coord.lat) || CENTRO_POPAYAN.lat, lng: Number(coord.lng) || CENTRO_POPAYAN.lng };
  const [gps, setGps] = useState<"nada" | "buscando" | "lista" | "denegada">("nada");

  function usarUbicacion() {
    if (!navigator.geolocation) return setGps("denegada");
    setGps("buscando");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPunto({ lat: p.coords.latitude, lng: p.coords.longitude });
        setGps("lista");
      },
      () => setGps("denegada"),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  const [enlace, setEnlace] = useState("");
  const [avisoEnlace, setAvisoEnlace] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [leyendoEnlace, setLeyendoEnlace] = useState(false);

  async function ubicarDesdeEnlace() {
    setLeyendoEnlace(true);
    setAvisoEnlace(null);
    const r = await ubicarConEnlace(enlace);
    setLeyendoEnlace(false);
    if ("error" in r) return setAvisoEnlace({ tipo: "error", texto: r.error });
    setPunto(r);
    const lejos = distanciaKm(r, CENTRO_POPAYAN) > 15;
    setAvisoEnlace(
      lejos
        ? { tipo: "error", texto: "Listo, pero ese punto queda fuera de Popayán. Revisa que sea el local correcto." }
        : { tipo: "ok", texto: "Ubicamos el local con el enlace. Revisa el pin y ajústalo si hace falta." },
    );
  }

  return (
    <fieldset className="flex flex-col gap-3">
    <legend className="mb-1.5 font-semibold">Ubicación en el mapa</legend>
    <div className="flex flex-col gap-2 rounded-2xl bg-secondary/60 p-3">
      <label htmlFor="enlace-maps" className="text-sm font-semibold">
          Pega el enlace de Google Maps del local
      </label>
      <div className="flex gap-2">
        <input
            id="enlace-maps"
            type="url"
            inputMode="url"
            value={enlace}
            onChange={(e) => setEnlace(e.target.value)}
            placeholder="https://maps.app.goo.gl/…"
            className={`${campo} min-w-0 flex-1`}
          />
        <button
            type="button"
            onClick={ubicarDesdeEnlace}
            disabled={leyendoEnlace || enlace.trim().length < 10}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 font-bold text-primary-foreground disabled:opacity-50"
          >
          <Link2 className="size-4" aria-hidden /> {leyendoEnlace ? "Ubicando…" : "Ubicar"}
        </button>
      </div>
      <p className="text-xs text-muted-foreground">En Google Maps: abre el negocio → Compartir → Copiar vínculo.</p>
        {avisoEnlace && (
        <p className={`text-sm font-semibold ${avisoEnlace.tipo === "ok" ? "text-primary" : "text-mandarina-texto"}`} role={avisoEnlace.tipo === "ok" ? "status" : "alert"}>
            {avisoEnlace.texto}
        </p>
        )}
    </div>
    <button type="button" onClick={usarUbicacion} className="flex items-center justify-center gap-2 rounded-full border border-primary px-4 py-3 font-bold text-primary">
      <Navigation className="size-4" aria-hidden /> {gps === "buscando" ? "Buscando…" : "Usar mi ubicación actual"}
    </button>
      {gps === "denegada" && (
      <p className="text-sm text-destructive" role="alert">
          No pudimos leer tu ubicación. Toca el mapa o escribe las coordenadas.
      </p>
      )}
    <SelectorMapa key={`${punto.lat},${punto.lng}`} valor={punto} onElegir={setPunto} />
    <div className="grid grid-cols-2 gap-3">
      <label className={etiqueta}>
          Latitud
        <input name="lat" required inputMode="decimal" value={coord.lat} onChange={(e) => setCoord((v) => ({ ...v, lat: e.target.value }))} className={campo} />
      </label>
      <label className={etiqueta}>
          Longitud
        <input name="lng" required inputMode="decimal" value={coord.lng} onChange={(e) => setCoord((v) => ({ ...v, lng: e.target.value }))} className={campo} />
      </label>
    </div>
    </fieldset>
  );
}
