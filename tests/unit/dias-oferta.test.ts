import { describe, expect, it } from "vitest";
import { ventanaPlantilla } from "@/lib/esquema-oferta";
import { cadaDias, DIAS_SEMANA, diaIsoBogota, horaPublicacionSugerida, normalizarDias, ORDEN_SEMANA, resumenDias } from "@/lib/programacion";

const sinNbsp = (t: string) => t.replace(/\u00a0/g, " ");

describe("días de la oferta", () => {
  it("la fila va de domingo a sábado: d l m m j v s", () => {
    expect(ORDEN_SEMANA.map((n) => DIAS_SEMANA[n - 1].letra).join(" ")).toBe("d l m m j v s");
  });

  it("el día de hoy se calcula en hora de Colombia", () => {
    expect(diaIsoBogota("2026-12-14T15:00:00-05:00")).toBe(1); // lunes
    expect(diaIsoBogota("2026-12-14T02:00:00Z")).toBe(7); // aún domingo 9 pm en Popayán
  });

  it("normaliza los días del formulario", () => {
    expect(normalizarDias(["5", "1", "1", "9", "x", "7"])).toEqual([1, 5, 7]);
    expect(normalizarDias([])).toEqual([]);
  });

  it("publica a la hora de hoy, sin pasar del inicio de la recogida", () => {
    const tres = new Date("2026-12-14T15:00:00-05:00");
    expect(horaPublicacionSugerida("17:00", tres)).toBe("15:00");
    expect(horaPublicacionSugerida("14:00", tres)).toBe("14:00");
  });

  it("resume en una frase lo que va a pasar", () => {
    expect(resumenDias([1], 1, "15:00")).toBe("Se publica solo hoy.");
    expect(resumenDias([], 1, "15:00")).toBe("Elige al menos un día.");
    expect(sinNbsp(resumenDias([1, 3, 5], 1, "15:00"))).toBe("Se publica hoy y se repite sola los lun, mié y vie a las 3 pm.");
    expect(sinNbsp(resumenDias([6], 1, "17:30"))).toBe("Hoy no se publica. Sale sola los sáb a las 5:30 pm.");
    expect(cadaDias([1, 2, 3, 4, 5, 6, 7])).toBe("todos los días");
  });

  it("la plantilla de otro día acepta una ventana que ya pasó hoy", () => {
    const noche = new Date("2026-12-14T21:00:00-05:00");
    const v = ventanaPlantilla("17:00", "20:00", noche);
    expect(new Date(v.desde).toISOString()).toBe("2026-12-14T22:00:00.000Z");
    expect(new Date(v.hasta).getTime() - new Date(v.desde).getTime()).toBe(3 * 3600_000);
  });
});
