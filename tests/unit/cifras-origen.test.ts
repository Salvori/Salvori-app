import { describe, expect, it } from "vitest";
import { aCSV, celdaCSV, desdePeriodo, fechaHoraBogota, periodoValido, porcentaje, totales, type MetricaNegocio } from "@/lib/cifras";
import { canalValido, enlaceConCanal, origenNuevo, origenValido } from "@/lib/origen";

describe("origen con canal", () => {
  it("acepta solo canales conocidos", () => {
    expect(canalValido("QR")).toBe("qr");
    expect(canalValido("volante")).toBe("volante");
    expect(canalValido("otro")).toBeNull();
    expect(canalValido(null)).toBeNull();
  });

  it("valida el origen guardado en la cookie", () => {
    expect(origenValido("qr:la-segunda")).toBe("qr:la-segunda");
    expect(origenValido("negocio:waffcake")).toBe("negocio:waffcake");
    expect(origenValido("spam:waffcake")).toBe("directo");
    expect(origenValido("qr:<script>")).toBe("directo");
  });

  it("el canal gana y volver sin canal no lo borra", () => {
    expect(origenNuevo(null, "waffcake", "qr")).toBe("qr:waffcake");
    expect(origenNuevo("qr:waffcake", "waffcake", null)).toBe("qr:waffcake");
    expect(origenNuevo("qr:waffcake", "la-segunda", null)).toBe("negocio:la-segunda");
    expect(origenNuevo("negocio:waffcake", "waffcake", "ig")).toBe("ig:waffcake");
  });

  it("arma el enlace con canal", () => {
    expect(enlaceConCanal("https://salvori.co/", "waffcake", "volante")).toBe("https://salvori.co/n/waffcake?o=volante");
  });
});

describe("cifras", () => {
  const base: MetricaNegocio = {
    negocio_id: "1", nombre: "A", slug: "a", es_prueba: false, activo: true, visitas_ficha: 10, visitas_kit: 4,
    vistas_ofertas: 8, reservas: 5, confirmadas: 4, entregadas: 3, no_recogidas: 1, canceladas: 1, rechazadas: 0,
    unidades_entregadas: 3, ingresos: 30000, ahorro_compradores: 12000, reservas_kit: 2, calificacion_promedio: 4.5, calificaciones: 2,
  };

  it("los totales no cuentan negocios de prueba", () => {
    const t = totales([base, { ...base, negocio_id: "2", es_prueba: true, reservas: 99 }]);
    expect(t.negocios).toBe(1);
    expect(t.reservas).toBe(5);
    expect(t.ingresos).toBe(30000);
  });

  it("periodos y porcentajes", () => {
    expect(periodoValido("7")).toBe("7");
    expect(periodoValido("x")).toBe("30");
    expect(desdePeriodo("todo")).toBeNull();
    expect(desdePeriodo("7", new Date("2026-12-08T00:00:00Z"))).toBe("2026-12-01T00:00:00.000Z");
    expect(porcentaje(3, 4)).toBe("75 %");
    expect(porcentaje(1, 0)).toBe("—");
  });

  it("CSV con BOM, «;» y sin fórmulas", () => {
    expect(celdaCSV("=1+1")).toBe("'=1+1");
    expect(celdaCSV('Café "La 2"; Centro')).toBe('"Café ""La 2""; Centro"');
    const csv = aCSV(["Negocio", "Ingresos"], [["Avena Plus", 10000]]);
    expect(csv.startsWith("﻿Negocio;Ingresos\r\n")).toBe(true);
    expect(csv).toContain("Avena Plus;10000");
  });

  it("fecha y hora de Colombia", () => {
    expect(fechaHoraBogota("2026-12-01T20:05:00Z")).toBe("2026-12-01 15:05");
  });
});
