// Encabezados de seguridad y Content-Security-Policy (P5). Los usa next.config.ts.
// Sin imports de Next: se prueban en tests/unit.

type Entorno = { dev?: boolean; vercelEnv?: string; supabaseUrl?: string };

/**
 * CSP con lo que el sitio usa hoy:
 * - Supabase: REST, Auth, Storage y Realtime (wss).
 * - GA4 (googletagmanager / google-analytics) y píxel de Meta (connect.facebook.net), cargados solo con consentimiento.
 * - Teselas de OpenStreetMap para Leaflet. Nominatim y Google Geocoding se llaman desde el servidor: no van aquí.
 * - Vercel Analytics y Speed Insights (mismo origen en Vercel; va.vercel-scripts.com en local) y la barra de comentarios en previews.
 * - Sentry (ingesta *.sentry.io), si se configura el DSN.
 *
 * script-src lleva 'unsafe-inline' porque Next inyecta scripts en línea para hidratar y, con
 * cacheComponents (prerender estático), no se puede usar un nonce por petición sin volver dinámico todo el sitio.
 */
export function politicaContenido({ dev = false, vercelEnv, supabaseUrl }: Entorno = {}): string {
  const supabase = supabaseUrl ? new URL(supabaseUrl).host : "*.supabase.co";
  const preview = vercelEnv === "preview";

  const directivas: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(dev ? ["'unsafe-eval'"] : []),
      "https://www.googletagmanager.com",
      "https://connect.facebook.net",
      "https://va.vercel-scripts.com",
      ...(preview ? ["https://vercel.live"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'", ...(preview ? ["https://vercel.live"] : [])],
    "img-src": [
      "'self'",
      "data:",
      "blob:",
      `https://${supabase}`,
      "https://*.tile.openstreetmap.org",
      "https://*.google-analytics.com",
      "https://*.googletagmanager.com",
      "https://www.facebook.com",
      ...(preview ? ["https://vercel.live", "https://vercel.com"] : []),
    ],
    "font-src": ["'self'", "data:", ...(preview ? ["https://vercel.live", "https://assets.vercel.com"] : [])],
    "connect-src": [
      "'self'",
      `https://${supabase}`,
      `wss://${supabase}`,
      "https://*.google-analytics.com",
      "https://*.analytics.google.com",
      "https://*.googletagmanager.com",
      "https://www.facebook.com",
      "https://connect.facebook.net",
      "https://va.vercel-scripts.com",
      "https://*.ingest.sentry.io",
      "https://*.ingest.us.sentry.io",
      ...(dev ? ["ws:", "wss:"] : []),
      ...(preview ? ["https://vercel.live", "wss://ws-us3.pusher.com"] : []),
    ],
    "frame-src": preview ? ["https://vercel.live"] : ["'none'"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "media-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };

  const texto = Object.entries(directivas).map(([k, v]) => `${k} ${v.join(" ")}`);
  if (!dev) texto.push("upgrade-insecure-requests");
  return texto.join("; ");
}

export function encabezadosSeguridad(entorno: Entorno = {}): { key: string; value: string }[] {
  return [
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Geolocalización solo en el propio sitio (ofertas cercanas); cámara y micrófono no (las fotos se suben como archivo).
    { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=(), payment=(), usb=()" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Content-Security-Policy", value: politicaContenido(entorno) },
  ];
}
