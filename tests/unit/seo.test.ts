import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import { datosOferta, datosPortada, entradasSitemap, jsonLd } from "@/lib/seo";

const SITIO = "https://salvori.co";

describe("robots", () => {
  it("bloquea las rutas privadas y apunta al sitemap", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://salvori.co/";
    const r = robots();
    const regla = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(regla.allow).toBe("/");
    for (const ruta of ["/admin", "/negocio", "/mis-reservas", "/perfil", "/api", "/entrar"]) expect(regla.disallow).toContain(ruta);
    expect(r.sitemap).toBe("https://salvori.co/sitemap.xml");
  });
});

describe("entradasSitemap", () => {
  it("incluye rutas fijas, negocios y ofertas", () => {
    const urls = entradasSitemap(SITIO, [{ slug: "historia-colonial" }], [{ id: "abc" }]).map((e) => e.url);
    expect(urls).toEqual([`${SITIO}/`, `${SITIO}/privacidad`, `${SITIO}/n/historia-colonial`, `${SITIO}/oferta/abc`]);
  });
});

describe("JSON-LD", () => {
  it("la portada lleva Organization, WebSite y FAQPage con las preguntas dadas", () => {
    const d = datosPortada(SITIO, [{ p: "¿Dónde?", r: "En Popayán." }]);
    expect(d["@graph"].map((n) => n["@type"])).toEqual(["Organization", "WebSite", "FAQPage"]);
    expect(JSON.stringify(d)).toContain("En Popayán.");
  });

  it("la oferta usa COP, disponibilidad y vigencia", () => {
    const d = datosOferta(SITIO, {
      id: "x",
      titulo: "Combo",
      contenido: "Pan y café",
      imagen: null,
      precioFinal: 8000,
      agotada: true,
      recogidaDesde: "2026-11-30T20:00:00Z",
      recogidaHasta: "2026-11-30T23:00:00Z",
      negocio: { nombre: "Café", slug: "cafe" },
    });
    expect(d.offers).toMatchObject({ price: 8000, priceCurrency: "COP", availability: "https://schema.org/SoldOut", validThrough: "2026-11-30T23:00:00Z" });
  });

  it("no deja cerrar la etiqueta script", () => {
    expect(jsonLd({ a: "</script>" })).not.toContain("</script>");
  });
});
