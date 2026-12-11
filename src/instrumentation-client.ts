// Sentry en el navegador. Sin NEXT_PUBLIC_SENTRY_DSN no se descarga el SDK (import dinámico).
import { dsnSentry, opcionesSentry } from "@/lib/sentry";

let sentry: typeof import("@sentry/nextjs") | undefined;

if (dsnSentry) {
  void import("@sentry/nextjs").then((S) => {
    S.init(opcionesSentry());
    sentry = S;
  });
}

export function onRouterTransitionStart(href: string, navigationType: string) {
  sentry?.captureRouterTransitionStart(href, navigationType);
}
