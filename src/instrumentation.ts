// Sentry en el servidor (Node y edge). Sin NEXT_PUBLIC_SENTRY_DSN no se carga nada.
import { dsnSentry, opcionesSentry } from "@/lib/sentry";

export async function register() {
  if (!dsnSentry) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.init(opcionesSentry());
}

type CapturarError = typeof import("@sentry/nextjs").captureRequestError;

export async function onRequestError(...args: Parameters<CapturarError>) {
  if (!dsnSentry) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(...args);
}
