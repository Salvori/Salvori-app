import { describe, expect, it } from "vitest";
import { ajustarCanal, escalaSalida, tamanoRotado } from "@/lib/recortar-foto";

describe("recortar-foto", () => {
  it("al girar 90° intercambia ancho y alto", () => {
    expect(tamanoRotado(400, 300, 90)).toEqual({ ancho: 300, alto: 400 });
    expect(tamanoRotado(400, 300, 180)).toEqual({ ancho: 400, alto: 300 });
  });

  it("reduce el recorte grande y no agranda el pequeño", () => {
    expect(escalaSalida(3200, 2400)).toBe(0.5);
    expect(escalaSalida(800, 600)).toBe(1);
  });

  it("brillo y contraste neutros no cambian el píxel y los extremos se recortan a 0–255", () => {
    expect(ajustarCanal(100, 1, 1)).toBe(100);
    expect(ajustarCanal(250, 1.4, 1.4)).toBe(255);
    expect(ajustarCanal(5, 0.6, 1.4)).toBe(0);
  });
});
