import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import { encabezadosSeguridad } from "./src/lib/seguridad-encabezados";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Fotos de ofertas del bucket público de Supabase Storage.
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
  // Encabezados de seguridad y CSP en todas las rutas (P5, ver src/lib/seguridad-encabezados.ts).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: encabezadosSeguridad({
          dev: process.env.NODE_ENV === "development",
          vercelEnv: process.env.VERCEL_ENV,
          supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
        }),
      },
    ];
  },
  // Slugs corregidos: los enlaces viejos ya compartidos siguen funcionando.
  async redirects() {
    return [{ source: "/n/wffcafe", destination: "/n/waffcake", permanent: true }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Sentry solo con DSN: sin él la configuración queda igual y el build no lo toca.
// Los source maps se suben solo si además hay SENTRY_AUTH_TOKEN, SENTRY_ORG y SENTRY_PROJECT (ver docs/SENTRY.md).
export default process.env.NEXT_PUBLIC_SENTRY_DSN
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
      silent: !process.env.CI,
      telemetry: false,
    })
  : nextConfig;
