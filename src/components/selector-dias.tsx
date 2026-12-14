"use client";

import { DIAS_SEMANA, ORDEN_SEMANA } from "@/lib/programacion";

/**
 * Fila de días de la semana (d l m m j v s), como las alarmas del celular.
 * Cada día es un círculo que se marca o desmarca; el de hoy lleva un punto debajo.
 * Usa casillas reales (ocultas) para que el lector de pantalla diga «Lunes, marcado».
 */
export function SelectorDias({
  valor,
  onCambio,
  hoy,
  nombre,
  leyenda,
}: {
  valor: number[];
  onCambio: (dias: number[]) => void;
  /** Día ISO de hoy, para marcarlo con un punto. */
  hoy?: number;
  /** Si se da, cada casilla marcada se envía con el formulario (name="dias"). */
  nombre?: string;
  leyenda: string;
}) {
  function alternar(n: number) {
    onCambio(valor.includes(n) ? valor.filter((d) => d !== n) : [...valor, n].sort((a, b) => a - b));
  }

  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{leyenda}</legend>
      <div className="flex justify-between gap-1" data-testid="selector-dias">
        {ORDEN_SEMANA.map((n) => {
          const dia = DIAS_SEMANA[n - 1];
          const marcado = valor.includes(n);
          const esHoy = hoy === n;
          return (
            <label key={n} title={esHoy ? `${dia.largo} (hoy)` : dia.largo} className="flex cursor-pointer flex-col items-center gap-1">
              <input
                type="checkbox"
                name={nombre}
                value={n}
                checked={marcado}
                onChange={() => alternar(n)}
                aria-label={esHoy ? `${dia.largo} (hoy)` : dia.largo}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className={`grid size-11 place-items-center rounded-full font-display text-lg font-bold transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 ${
                  marcado ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-secondary"
                }`}
              >
                {dia.letra}
              </span>
              <span aria-hidden className={`size-1.5 rounded-full ${esHoy ? "bg-accent" : "bg-transparent"}`} />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
