"use client";

import { useActionState, useState } from "react";
import { RotateCcw } from "lucide-react";
import { reactivarOferta, type EstadoAdmin } from "../../acciones";

const campo = "w-full rounded-xl border bg-background px-3 py-2.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Botón «Reactivar» que abre los datos de hoy: horario de recogida y cantidad (con los de la última vez). */
export function ReactivarOferta({
  ofertaId,
  negocioId,
  titulo,
  desde,
  hasta,
  cupos,
}: {
  ofertaId: string;
  negocioId: string;
  titulo: string;
  desde: string;
  hasta: string;
  cupos: number;
}) {
  const [estado, accion, enviando] = useActionState<EstadoAdmin, FormData>(reactivarOferta, null);
  const [abierto, setAbierto] = useState(false);

  if (estado?.ok) {
    return (
      <p className="mt-2 rounded-xl bg-secondary px-3 py-2 text-sm font-semibold text-secondary-foreground" role="status">
        {estado.ok}
      </p>
    );
  }
  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
      >
        <RotateCcw className="size-4" aria-hidden /> Reactivar
      </button>
    );
  }
  return (
    <form action={accion} className="mt-3 flex flex-col gap-3 rounded-xl bg-secondary/50 p-3" aria-label={`Reactivar ${titulo}`}>
      <input type="hidden" name="ofertaId" value={ofertaId} />
      <input type="hidden" name="negocioId" value={negocioId} />
      <p className="text-sm font-semibold">Se publica hoy con la misma foto, contenido y precios.</p>
      <div className="grid grid-cols-3 gap-2">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Recoger desde
          <input type="time" name="desde" required defaultValue={desde} className={campo} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Hasta
          <input type="time" name="hasta" required defaultValue={hasta} className={campo} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Cantidad
          <input type="number" name="cupos" required min={1} max={999} defaultValue={cupos} inputMode="numeric" className={campo} />
        </label>
      </div>
      {estado?.error && (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive" role="alert">
          {estado.error}
        </p>
      )}
      <div className="flex items-center gap-4">
        <button disabled={enviando} className="rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50">
          {enviando ? "Reactivando…" : "Publicar de nuevo"}
        </button>
        <button type="button" onClick={() => setAbierto(false)} className="text-sm font-semibold text-muted-foreground underline underline-offset-4">
          Cancelar
        </button>
      </div>
    </form>
  );
}
