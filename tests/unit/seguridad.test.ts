import { describe, expect, it } from "vitest";
import { esperaEnMinutos, LIMITES, mensajeEspera } from "@/lib/limites";
import { encabezadosSeguridad, politicaContenido } from "@/lib/seguridad-encabezados";
import { sinDatosPersonales } from "@/lib/sentry";

describe("límites de /entrar", () => {
  it("coinciden con lo acordado", () => {
    expect(LIMITES.enlace_correo).toEqual({ max: 3, ventanaSeg: 900 });
    expect(LIMITES.enlace_ip).toEqual({ max: 10, ventanaSeg: 3600 });
    expect(LIMITES.clave_correo).toEqual({ max: 5, ventanaSeg: 900, bloqueoSeg: 900 });
    expect(LIMITES.clave_ip).toEqual({ max: 20, ventanaSeg: 900 });
  });

  it("dice cuánto esperar, en minutos redondeados hacia arriba", () => {
    expect(esperaEnMinutos(661)).toBe(12);
    expect(esperaEnMinutos(5)).toBe(1);
    expect(mensajeEspera(12)).toBe("Demasiados intentos. Intenta de nuevo en 12 minutos.");
    expect(mensajeEspera(1)).toBe("Demasiados intentos. Intenta de nuevo en 1 minuto.");
  });
});

describe("encabezados de seguridad", () => {
  const mapa = (e: { key: string; value: string }[]) => Object.fromEntries(e.map((h) => [h.key, h.value]));

  it("trae HSTS de 2 años, nosniff, referrer, permisos y frame DENY", () => {
    const h = mapa(encabezadosSeguridad());
    expect(h["Strict-Transport-Security"]).toBe("max-age=63072000; includeSubDomains");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["Permissions-Policy"]).toContain("geolocation=(self)");
    expect(h["Permissions-Policy"]).toContain("camera=()");
    expect(h["Permissions-Policy"]).toContain("microphone=()");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
  });

  it("la CSP permite Supabase (incluido Realtime), mapas, GA4, Meta, Vercel y Sentry", () => {
    const csp = politicaContenido({ supabaseUrl: "https://ekdpnsrigbpdnbwioozv.supabase.co" });
    expect(csp).toContain("wss://ekdpnsrigbpdnbwioozv.supabase.co");
    expect(csp).toMatch(/img-src [^;]*https:\/\/\*\.tile\.openstreetmap\.org/);
    expect(csp).toMatch(/script-src [^;]*https:\/\/www\.googletagmanager\.com/);
    expect(csp).toMatch(/script-src [^;]*https:\/\/connect\.facebook\.net/);
    expect(csp).toMatch(/connect-src [^;]*https:\/\/\*\.ingest\.sentry\.io/);
    expect(csp).toMatch(/script-src [^;]*https:\/\/va\.vercel-scripts\.com/);
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toContain("vercel.live");
  });

  it("en desarrollo permite eval (recarga en caliente) y en previews la barra de Vercel", () => {
    expect(politicaContenido({ dev: true })).toContain("'unsafe-eval'");
    expect(politicaContenido({ dev: true })).not.toContain("upgrade-insecure-requests");
    expect(politicaContenido({ vercelEnv: "preview" })).toMatch(/frame-src https:\/\/vercel\.live/);
  });
});

describe("Sentry sin datos personales", () => {
  it("quita usuario, cookies e IP y tapa los correos", () => {
    const evento = sinDatosPersonales({
      message: "Falló el envío a ana.perez@correo.co",
      user: { id: "u1", email: "ana.perez@correo.co", ip_address: "1.2.3.4" },
      request: { url: "https://salvori.co/entrar?email=ana@x.co", cookies: { sb: "x" }, headers: { cookie: "a", "x-forwarded-for": "1.2.3.4", accept: "*/*" } },
    });
    expect(evento.message).toBe("Falló el envío a [correo]");
    expect(evento).not.toHaveProperty("user");
    expect(evento.request.url).toBe("https://salvori.co/entrar?email=[correo]");
    expect(evento.request).not.toHaveProperty("cookies");
    expect(evento.request.headers).toEqual({ accept: "*/*" });
  });
});
