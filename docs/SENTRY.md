# Sentry (errores)

Salvori reporta errores a Sentry **solo si existe `NEXT_PUBLIC_SENTRY_DSN`**. Sin esa variable no se descarga el SDK en el navegador, el servidor no lo inicia y el build no cambia.

## Qué se envía y qué no

- Solo errores: sin trazas de rendimiento (`tracesSampleRate: 0`) ni grabación de sesiones.
- `sendDefaultPii: false`.
- Antes de enviar cada evento (`src/lib/sentry.ts`): se borra el usuario (id, correo e IP), las cookies y los encabezados `cookie`, `authorization`, `x-forwarded-for` y `x-real-ip`, y cualquier correo que aparezca en el mensaje, la URL o las migas se reemplaza por `[correo]`.
- Archivos: `src/instrumentation.ts` (servidor y edge), `src/instrumentation-client.ts` (navegador), `src/app/global-error.tsx` y `next.config.ts` (`withSentryConfig`, solo con DSN).

## Crear el proyecto (lo hace Dicson)

1. Entra a <https://sentry.io> con la cuenta del equipo Salvori (plan Developer, gratis) y crea una organización, por ejemplo `salvori`.
2. **Projects → Create project → Next.js**. Nombre: `salvori-web`. Equipo: el que venga por defecto.
3. Copia el **DSN** (Settings → Projects → salvori-web → Client Keys (DSN)). Tiene la forma `https://<clave>@o<número>.ingest.us.sentry.io/<proyecto>`. El DSN es público por diseño (va al navegador), pero igual guárdalo en `Credenciales.md`, sección «Salvori — MVP».
4. Recomendado en Sentry: **Settings → Security & Privacy → Data Scrubber** activado y **Prevent Storing of IP Addresses** marcado.

## Dónde poner las variables en Vercel

Vercel → proyecto `salvori-app` → **Settings → Environment Variables**:

| Variable | Valor | Entornos |
| --- | --- | --- |
| `NEXT_PUBLIC_SENTRY_DSN` | el DSN del paso 3 | Production y Preview |
| `SENTRY_ORG` | `salvori` (opcional) | Production y Preview |
| `SENTRY_PROJECT` | `salvori-web` (opcional) | Production y Preview |
| `SENTRY_AUTH_TOKEN` | token de organización con permiso de releases (opcional) | Production |

- Con solo el DSN ya llegan los errores, con las trazas minificadas.
- Con `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` y `SENTRY_PROJECT` el build sube los source maps y las trazas se ven con el código original. El token se crea en Sentry → **Settings → Auth Tokens → Create New Token** (organización). Es secreto: solo en Vercel y en `Credenciales.md`, nunca en el repo.
- Después de guardar las variables hay que **volver a desplegar** (Deployments → Redeploy), porque `NEXT_PUBLIC_*` se fija en el build.

## Probar que llega

En el preview, abre la consola del navegador y ejecuta:

```js
setTimeout(() => { throw new Error("Prueba Sentry Salvori") });
```

El error debe aparecer en Sentry → Issues en menos de un minuto, sin correo ni IP. La CSP ya permite `https://*.ingest.sentry.io` y `https://*.ingest.us.sentry.io`.
