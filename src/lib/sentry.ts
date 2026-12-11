// Opciones comunes de Sentry (navegador, servidor y edge). Solo se usa si hay NEXT_PUBLIC_SENTRY_DSN.
// Sin datos personales: sendDefaultPii en false y se borran correos, IP y usuario de cada evento.
import type { ErrorEvent } from "@sentry/nextjs";

export const dsnSentry = process.env.NEXT_PUBLIC_SENTRY_DSN || "";

const CORREO = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

/** Reemplaza cualquier correo que aparezca en el evento (mensaje, excepción, URL, migas) por [correo]. */
export function sinDatosPersonales<T>(dato: T): T {
  if (dato == null) return dato;
  const limpio = JSON.parse(JSON.stringify(dato).replace(CORREO, "[correo]")) as T;
  const ev = limpio as { user?: unknown; request?: { cookies?: unknown; headers?: Record<string, unknown> } };
  if (typeof ev === "object") {
    delete ev.user; // ni id, ni correo, ni IP
    if (ev.request) {
      delete ev.request.cookies;
      if (ev.request.headers) {
        for (const h of ["cookie", "authorization", "x-forwarded-for", "x-real-ip"]) delete ev.request.headers[h];
      }
    }
  }
  return limpio;
}

export function opcionesSentry() {
  return {
    dsn: dsnSentry,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.VERCEL_ENV || process.env.NODE_ENV,
    sendDefaultPii: false,
    // Solo errores: sin trazas de rendimiento ni grabación de sesiones.
    tracesSampleRate: 0,
    beforeSend: (evento: ErrorEvent) => sinDatosPersonales(evento),
    beforeBreadcrumb: <B>(miga: B) => sinDatosPersonales(miga),
  };
}
