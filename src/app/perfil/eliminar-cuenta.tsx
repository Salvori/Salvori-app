"use client";

import { useActionState, useState } from "react";
import { eliminarMiCuenta, type EstadoPerfil } from "./acciones";

/** «Eliminar mi cuenta» con confirmación explícita: hay que escribir ELIMINAR. */
export function EliminarCuenta() {
  const [estado, accion, eliminando] = useActionState<EstadoPerfil, FormData>(eliminarMiCuenta, null);
  const [texto, setTexto] = useState("");
  const listo = texto.trim().toUpperCase() === "ELIMINAR";

  return (
    <details className="mt-6 rounded-2xl border border-destructive/30 bg-card p-5">
      <summary className="cursor-pointer font-display font-bold text-destructive">Eliminar mi cuenta</summary>
      <div className="mt-3 space-y-2 text-sm">
        <p>Se borran tu correo, tu nombre, tu dirección y tus avisos de combos. No se puede deshacer.</p>
        <p className="text-muted-foreground">
          Tus reservas pasadas quedan en las cifras de los negocios sin ningún dato tuyo. Si tienes reservas en curso,
          primero recógelas o cancélalas.
        </p>
      </div>
      <form action={accion} className="mt-4 flex flex-col gap-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Escribe ELIMINAR para confirmar
          <input
            name="confirmacion"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="rounded-xl border bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <button
          type="submit"
          disabled={!listo || eliminando}
          className="rounded-full bg-destructive py-3 font-display font-bold text-white disabled:opacity-50"
        >
          {eliminando ? "Eliminando…" : "Eliminar mi cuenta para siempre"}
        </button>
        {estado?.error && (
          <p className="text-sm font-semibold text-destructive" role="alert">
            {estado.error}
          </p>
        )}
      </form>
    </details>
  );
}
