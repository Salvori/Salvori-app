"use client";

import { useActionState, useState } from "react";
import { Trash2 } from "lucide-react";
import { eliminarNegocio, type EstadoAdmin } from "../../acciones";

/** Zona de cuidado: borrar el negocio exige escribir su nombre. Si ya tuvo reservas, la base de datos lo impide. */
export function EliminarNegocio({ negocioId, nombre }: { negocioId: string; nombre: string }) {
  const [estado, accion, enviando] = useActionState<EstadoAdmin, FormData>(eliminarNegocio, null);
  const [confirmacion, setConfirmacion] = useState("");
  const coincide = confirmacion.trim().toLowerCase() === nombre.trim().toLowerCase();

  return (
    <section className="mb-8 rounded-2xl border-2 border-destructive/30 bg-card p-5" aria-labelledby="titulo-eliminar">
      <h3 id="titulo-eliminar" className="font-display text-lg font-bold text-destructive">
        Eliminar negocio
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Borra el negocio, sus ofertas y sus usuarios vinculados. No se puede deshacer. Si ya tiene reservas o pagos, no se elimina:
        desmarca «Activo» para ocultarlo.
      </p>
      <form action={accion} className="mt-3 flex flex-col gap-3">
        <input type="hidden" name="negocioId" value={negocioId} />
        <input type="hidden" name="nombre" value={nombre} />
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Escribe «{nombre}» para confirmar
          <input
            name="confirmacion"
            value={confirmacion}
            onChange={(e) => setConfirmacion(e.target.value)}
            autoComplete="off"
            className="rounded-xl border bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        {estado?.error && (
          <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive" role="alert">
            {estado.error}
          </p>
        )}
        <button
          disabled={!coincide || enviando}
          className="flex items-center justify-center gap-2 rounded-full bg-destructive py-3 font-display font-bold text-white disabled:opacity-40"
        >
          <Trash2 className="size-4" aria-hidden /> {enviando ? "Eliminando…" : "Eliminar negocio"}
        </button>
      </form>
    </section>
  );
}
