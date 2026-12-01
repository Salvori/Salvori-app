"use client";

import Link from "next/link";
import { useActionState } from "react";
import { UbicacionNegocio } from "@/components/ubicacion-negocio";
import { CATEGORIA_ICONO, CATEGORIA_LABEL } from "@/lib/ofertas";
import { editarMiNegocio, type EstadoGestion } from "../../acciones";

const campo = "rounded-xl border bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";
const etiqueta = "flex flex-col gap-1.5 font-semibold";

export type MiNegocioEditable = {
  id: string;
  slug: string;
  nombre: string;
  categoria: string;
  descripcion: string;
  direccion: string;
  lat: number;
  lng: number;
  horario: string;
  telefono: string;
};

export function FormularioMiNegocio({ negocio }: { negocio: MiNegocioEditable }) {
  const [estado, accion, enviando] = useActionState<EstadoGestion, FormData>(editarMiNegocio, null);
  return (
    <form action={accion} className="flex flex-col gap-4">
      <input type="hidden" name="negocioId" value={negocio.id} />
      <label className={etiqueta}>
        Nombre del negocio
        <input name="nombre" required maxLength={80} defaultValue={negocio.nombre} className={campo} />
      </label>
      <label className={etiqueta}>
        Categoría
        <select name="categoria" defaultValue={negocio.categoria} className={campo}>
          {Object.entries(CATEGORIA_LABEL).map(([v, t]) => (
            <option key={v} value={v}>
              {CATEGORIA_ICONO[v]} {t}
            </option>
          ))}
        </select>
      </label>
      <label className={etiqueta}>
        Descripción corta
        <textarea name="descripcion" maxLength={300} rows={2} defaultValue={negocio.descripcion} placeholder="Qué venden y qué los hace especiales" className={campo} />
      </label>
      <label className={etiqueta}>
        Dirección
        <input name="direccion" required maxLength={160} defaultValue={negocio.direccion} placeholder="Ej.: Cra. 6 # 4-21, Centro" className={campo} />
      </label>
      <UbicacionNegocio inicial={{ lat: negocio.lat, lng: negocio.lng }} />
      <label className={etiqueta}>
        Horario de atención
        <textarea name="horario" rows={2} maxLength={500} defaultValue={negocio.horario} placeholder={"lun-sab: 7 am - 7 pm\ndom: 8 am - 1 pm"} className={campo} />
        <span className="text-sm font-normal text-muted-foreground">Una línea por tramo: días, dos puntos y horas con am o pm (ej.: lun-sab: 7 am - 7 pm).</span>
      </label>
      <label className={etiqueta}>
        WhatsApp del negocio
        <input name="telefono" inputMode="tel" maxLength={30} defaultValue={negocio.telefono} placeholder="300 123 4567" className={campo} />
      </label>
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
      <button disabled={enviando} className="rounded-full bg-primary py-3 font-display text-lg font-bold text-primary-foreground disabled:opacity-50">
        {enviando ? "Guardando…" : "Guardar cambios"}
      </button>
      <Link href={`/negocio/configuracion?n=${negocio.slug}`} className="text-center text-sm font-semibold text-primary underline underline-offset-4">
        Volver a configuración
      </Link>
    </form>
  );
}
