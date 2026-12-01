"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { OfertaTarjeta } from "@/lib/catalogo";
import { etiquetaFormato } from "@/lib/esquema-oferta";
import { formatCOP } from "@/lib/formato";
import { textoDescuento, textoDisponibles, textoDistancia, type Punto } from "@/lib/ofertas";
import { LogoNegocio } from "./logo-negocio";
import { pinComprador, pinNegocio } from "./pines";

type OfertaCercana = OfertaTarjeta & { km: number };

/** Abierto desde una tarjeta: centra en ese negocio. Si no, muestra el origen con todos los negocios a la vista. */
function Encuadre({ punto, enfoque, negocios }: { punto: Punto; enfoque: Punto | null; negocios: Punto[] }) {
  const mapa = useMap();
  const claveNegocios = negocios.map((n) => `${n.lat},${n.lng}`).join("|");
  useEffect(() => {
    if (enfoque) {
      mapa.setView([enfoque.lat, enfoque.lng], 16);
      return;
    }
    const puntos = [punto, ...negocios];
    if (puntos.length > 1) mapa.fitBounds(puntos.map((p) => [p.lat, p.lng] as [number, number]), { padding: [40, 40], maxZoom: 15 });
    else mapa.setView([punto.lat, punto.lng], 14);
    // claveNegocios resume la lista de negocios para no re-encuadrar en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapa, punto.lat, punto.lng, enfoque?.lat, enfoque?.lng, claveNegocios]);
  return null;
}

function AlTocar({ onElegir }: { onElegir: (p: Punto) => void }) {
  useMapEvents({ click: (e) => onElegir({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

// Un pin por negocio con ofertas activas y otro, distinto, para el comprador.
export default function MapaOfertas({
  ofertas,
  punto,
  enfoque = null,
  mostrarComprador = true,
  onElegir,
}: {
  ofertas: OfertaCercana[];
  punto: Punto;
  /** Negocio en el que centrar el mapa (abierto desde su tarjeta). */
  enfoque?: Punto | null;
  /** Sin dirección ni GPS no hay «tú estás aquí»: el punto sería el centro de Popayán. */
  mostrarComprador?: boolean;
  onElegir: (p: Punto) => void;
}) {
  const negocios = useMemo(() => {
    const grupos = new Map<string, { negocio: OfertaCercana["negocio"]; km: number; ofertas: OfertaCercana[] }>();
    for (const o of ofertas) {
      const g = grupos.get(o.negocio.id) ?? { negocio: o.negocio, km: o.km, ofertas: [] };
      g.ofertas.push(o);
      grupos.set(o.negocio.id, g);
    }
    return [...grupos.values()];
  }, [ofertas]);
  const iconoComprador = useMemo(() => pinComprador(), []);

  return (
    <MapContainer center={[punto.lat, punto.lng]} zoom={14} className="h-full min-h-[22rem] w-full overflow-hidden rounded-2xl" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {mostrarComprador && (
        <Marker position={[punto.lat, punto.lng]} icon={iconoComprador} title="Tú estás aquí" zIndexOffset={1000}>
          <Popup>Tú estás aquí</Popup>
        </Marker>
      )}
      {negocios.map((g) => (
        <Marker key={g.negocio.id} position={[g.negocio.lat, g.negocio.lng]} icon={pinNegocio(g.ofertas.length)} title={g.negocio.nombre}>
          <Popup minWidth={220}>
            <div className="font-sans">
              <div className="flex items-center gap-2">
                <LogoNegocio nombre={g.negocio.nombre} logo={g.negocio.logo_url} tamano="md" />
                <div>
                  <p className="font-display text-base font-extrabold text-primary">{g.negocio.nombre}</p>
                  {mostrarComprador && <p className="text-xs text-muted-foreground">{textoDistancia(g.km)}</p>}
                </div>
              </div>
              <ul className="mt-2 space-y-2">
                {g.ofertas.map((o) => (
                  <li key={o.id}>
                    <a href={`/oferta/${o.id}`} className="block rounded-lg bg-secondary px-2 py-1.5 !text-foreground no-underline">
                      <span className="block text-sm font-bold">{o.titulo}</span>
                      <span className="text-xs">
                        {etiquetaFormato(o.formato, o.lleva, o.paga)}
                        {o.tamano ? ` · ${o.tamano}` : ""} · {formatCOP(o.precio_final)} · {textoDescuento(o.precio_final, o.precio_habitual)} ·{" "}
                        {textoDisponibles(o.cupos_disponibles, o.formato).toLowerCase()}
                      </span>
                      <span className="mt-0.5 block text-xs font-bold text-primary">Ver oferta →</span>
                    </a>
                  </li>
                ))}
              </ul>
              <a href={`/n/${g.negocio.slug}`} className="mt-2 block text-xs font-bold !text-primary">
                Ver el negocio →
              </a>
            </div>
          </Popup>
        </Marker>
      ))}
      <AlTocar onElegir={onElegir} />
      <Encuadre punto={punto} enfoque={enfoque} negocios={negocios.map((g) => ({ lat: g.negocio.lat, lng: g.negocio.lng }))} />
    </MapContainer>
  );
}
