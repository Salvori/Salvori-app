import { describe, expect, it } from "vitest";
import { formatCOP, formatFecha, formatHora, hora12, horaInput } from "@/lib/formato";

describe("formatCOP", () => {
  it("muestra pesos sin decimales y con punto de miles", () => {
    expect(formatCOP(12000)).toBe("$ 12.000");
  });
});

describe("formatHora", () => {
  it("muestra la hora de Colombia en 12 h", () => {
    // 22:30 UTC = 17:30 en Bogotá (UTC-5).
    expect(formatHora("2026-11-06T22:30:00Z")).toBe("5:30 pm");
    expect(formatHora("2026-11-06T20:00:00Z")).toBe("3 pm");
    expect(formatHora("2026-11-06T08:00:00Z")).toBe("3 am");
    expect(formatHora("2026-11-06T17:00:00Z")).toBe("12 pm");
    expect(formatHora("2026-11-06T05:00:00Z")).toBe("12 am");
  });
});

describe("horaInput y hora12", () => {
  it("los formularios siguen en 24 h y se convierten para mostrar", () => {
    expect(horaInput("2026-11-06T22:30:00Z")).toBe("17:30");
    expect(hora12("09:05")).toBe("9:05 am");
  });
});

describe("horarioLegible", () => {
  it("muestra el horario del negocio en 12 h", async () => {
    const { horarioLegible } = await import("@/lib/texto");
    expect(horarioLegible({ "Todos los días": "10:00-19:00" })).toBe("Todos los días: 10 am – 7 pm");
    expect(horarioLegible({ "lun-sab": "07:30 - 12:00", dom: "08:00-13:00" }, " · ")).toBe("lun-sab: 7:30 am – 12 pm · dom: 8 am – 1 pm");
    expect(horarioLegible(null)).toBe("");
  });
});

describe("formatFecha", () => {
  it("da el día y el mes cortos en hora de Colombia", () => {
    // 02:00 UTC del 13 dic = 9 pm del 12 dic en Bogotá.
    expect(formatFecha("2026-12-13T02:00:00Z")).toBe("12 dic");
  });
});
