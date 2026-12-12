import { describe, expect, it } from "vitest";
import { mensajeAmigable } from "@/lib/errores";
import {
  agruparOfertasAdmin,
  CENTRO_POPAYAN,
  descuento,
  distanciaKm,
  formatDistancia,
  ordenarCercanas,
  textoVentana,
  unirVitrina,
} from "@/lib/ofertas";

describe("ofertas", () => {
  it("calcula distancias cortas en Popayán", () => {
    const km = distanciaKm(CENTRO_POPAYAN, { lat: 2.4448, lng: -76.6015 });
    expect(km).toBeGreaterThan(0.5);
    expect(km).toBeLessThan(0.7);
  });

  it("formatea la distancia en metros o km", () => {
    expect(formatDistancia(0.43)).toBe("450 m");
    expect(formatDistancia(2.34)).toBe("2,3 km");
  });

  it("redondea el descuento", () => {
    expect(descuento(12000, 18000)).toBe(33);
  });

  it("muestra la ventana en hora de Colombia", () => {
    expect(textoVentana("2026-11-06T22:00:00Z", "2026-11-07T00:00:00Z")).toBe("Recoge de 5 pm a 7 pm");
  });

  it("ordena por distancia y luego por la ventana que cierra antes", () => {
    const r = ordenarCercanas([
      { id: "c", km: 2, recogida_hasta: "2026-11-06T20:00:00Z" },
      { id: "b", km: 1, recogida_hasta: "2026-11-06T22:00:00Z" },
      { id: "a", km: 1, recogida_hasta: "2026-11-06T21:00:00Z" },
    ]);
    expect(r.map((o) => o.id)).toEqual(["a", "b", "c"]);
  });

  it("deja al final las que ya no se pueden reservar (vitrina), aunque estén más cerca", () => {
    const r = ordenarCercanas([
      { id: "vitrina-cerca", km: 0.2, recogida_hasta: "2026-11-05T20:00:00Z", vencida: true },
      { id: "lejos", km: 3, recogida_hasta: "2026-11-06T20:00:00Z", vencida: false },
      { id: "cerca", km: 1, recogida_hasta: "2026-11-06T20:00:00Z", vencida: false },
      { id: "vitrina-lejos", km: 5, recogida_hasta: "2026-11-05T20:00:00Z", vencida: true },
    ]);
    expect(r.map((o) => o.id)).toEqual(["cerca", "lejos", "vitrina-cerca", "vitrina-lejos"]);
  });

  it("arma la vitrina: una por negocio y título, sin repetir las vigentes", () => {
    const n1 = { id: "n1" };
    const n2 = { id: "n2" };
    const r = unirVitrina(
      [{ id: "hoy", titulo: "Combo pan", negocio: n1 }],
      [
        { id: "ayer-pan", titulo: "combo pan ", negocio: n1 }, // ya está vigente
        { id: "ayer-cafe", titulo: "Café", negocio: n1 },
        { id: "antier-cafe", titulo: "Café", negocio: n1 }, // repetida más vieja
        { id: "otro-cafe", titulo: "Café", negocio: n2 }, // mismo título, otro negocio
      ],
    );
    expect(r.map((o) => [o.id, o.vencida])).toEqual([
      ["hoy", false],
      ["ayer-cafe", true],
      ["otro-cafe", true],
    ]);
  });
});

describe("mensajeAmigable", () => {
  it("traduce los errores de las funciones", () => {
    expect(mensajeAmigable({ message: "No hay suficientes cupos disponibles." })).toMatch(/unidades/);
    expect(mensajeAmigable({ message: "La oferta está fuera del horario de recogida." })).toMatch(/horario/);
    expect(mensajeAmigable({ message: "otra cosa", code: "42501" })).toMatch(/permiso/);
    expect(mensajeAmigable(null)).toMatch(/Intenta de nuevo/);
  });
});

describe("agruparOfertasAdmin", () => {
  const fila = (id: string, titulo: string, origen: string | null = null) => ({ id, titulo, oferta_origen_id: origen });

  it("muestra cada combo una vez (la más reciente) y suma sus reactivaciones", () => {
    // De la más nueva a la más vieja: «Combo 1» reactivado dos veces (a → b → c) y editado de título en c.
    const filas = [
      fila("c", "Combo 1 grande", "a"),
      fila("x", "Hawaianos"),
      fila("b", "Combo 1", "a"),
      fila("y", " hawaianos "), // publicado otra vez a mano, sin reactivar
      fila("a", "Combo 1"),
    ];
    expect(agruparOfertasAdmin(filas, { a: 2 })).toEqual([
      { oferta: filas[0], reactivaciones: 2 },
      { oferta: filas[1], reactivaciones: 0 },
    ]);
  });

  it("sin reactivaciones deja cada oferta como está", () => {
    const filas = [fila("1", "Uno"), fila("2", "Dos")];
    expect(agruparOfertasAdmin(filas).map((g) => g.oferta.id)).toEqual(["1", "2"]);
  });
});
