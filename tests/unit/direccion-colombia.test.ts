import { describe, expect, it } from "vitest";
import { consultasDireccion, variantesDireccion } from "@/lib/direccion-colombia";

describe("direcciones colombianas → búsquedas en Popayán", () => {
  it("normaliza abreviaturas, placa y quita ciudad, departamento y comuna", () => {
    const v = variantesDireccion("Cl. 5 Nte. #6a116, Comuna 1, Popayán, Cauca, La Estación Conjunto Residencial");
    expect(v).toEqual({
      completa: "Calle 5 Norte # 6A-116, La Estación Conjunto Residencial",
      via: "Calle 5 Norte",
      lugares: ["La Estación Conjunto Residencial"],
    });
  });

  it("no confunde palabras con tilde con abreviaturas («Estación» no es «Norte»)", () => {
    expect(variantesDireccion("Conjunto La Estación").completa).toBe("Conjunto La Estación");
  });

  it("prueba de lo más preciso a lo más general, sin repetir", () => {
    expect(consultasDireccion("Cra 9 # 18N-40")).toEqual(["Carrera 9 # 18N-40", "Carrera 9"]);
    expect(consultasDireccion("Calle 5 # 9-25, barrio Centro")).toEqual(["Calle 5 # 9-25, Barrio Centro", "Calle 5 # 9-25", "Calle 5", "Barrio Centro"]);
  });

  it("acepta «N°» como número de placa", () => {
    expect(variantesDireccion("Kr 6 N° 4-30").completa).toBe("Carrera 6 # 4-30");
  });
});
