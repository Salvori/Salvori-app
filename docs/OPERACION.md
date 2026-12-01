# Operación: cifras, QR, disponibilidad y respaldos

Responde a los entregables de la cotización COT-IL-2026-001 que dependen de la plataforma:
rubro 02 (QR con medición de escaneos), rubro 04 · Sprint 5 (métricas transaccionales), meta 01
(% de disponibilidad) y rubro 01 (respaldos).

## 1. Enlaces y QR por negocio (rubro 02)

En **/admin → Editar y usuarios** de cada negocio real está la sección «Enlaces y QR con medición»:

| Canal | Enlace | Uso |
|---|---|---|
| `qr` | `https://salvori.co/n/<slug>?o=qr` | Hablador y sticker del local |
| `volante` | `…?o=volante` | Volante impreso |
| `ig`, `fb`, `tiktok`, `wa` | `…?o=ig` (etc.) | Pauta y publicaciones por red |

- Los QR de `qr` y `volante` se descargan en PNG de 1024 px, en verde Bosque, listos para imprimir.
- Cada apertura de la ficha cuenta una vez por negocio y canal en cada sesión del navegador
  (tabla `visitas_negocio`, función `registrar_visita_negocio`). Solo cuentan negocios activos y reales.
- La persona queda con el origen `<canal>:<slug>` durante 7 días; si reserva, la reserva guarda ese
  origen. Volver a la ficha sin canal no borra el canal con el que llegó.
- **Importante:** los QR del kit revisión 03 apuntan a Instagram. Para medir escaneos hay que
  reemplazar el QR de los artes por el PNG de cada negocio antes de imprimir.

## 2. Cifras por negocio (rubro 04 · Sprint 5)

**/admin/cifras**, con periodo de 7 días, 30 días o todo el piloto:

- Totales de los negocios reales: reservas, entregadas (y % sobre confirmadas), vendido en el local,
  ahorro de los compradores, visitas por QR o volante y no recogidas.
- Por negocio: visitas a la ficha, vistas de ofertas, reservas, entregas, no recogidas, ingresos y
  calificación promedio.
- **Descargar cifras por negocio (CSV)**: separado por «;» y con tildes, para abrir en Excel.
- La función `metricas_negocios` solo responde al rol admin (se verifica en la base de datos).

## 3. Disponibilidad (meta 01: «% uptime»)

- `GET /api/salud` responde 200 si la app y la base de datos contestan, y 503 si la base no responde.
- El flujo **Disponibilidad** (`.github/workflows/disponibilidad.yml`) lo consulta cada 15 minutos
  y guarda el resultado en `chequeos_disponibilidad` con la service_role de staging.
- El resumen (% en línea, tiempo promedio, última falla) sale en /admin/cifras, y el detalle se
  descarga en CSV: es la evidencia del indicador.
- Los cron de GitHub solo corren desde `main` y pueden retrasarse unos minutos.
- Al pasar a `salvori-prod`, cambiar los secretos `STAGING_SUPABASE_*` que usa el flujo o crear unos de producción.

## 4. Respaldos de la base de datos (rubro 01)

El plan Free de Supabase no deja descargar respaldos. El flujo **Respaldo de la base de datos**
(`.github/workflows/respaldo.yml`) corre cada domingo a las 3 am de Colombia y a demanda
(Actions → Respaldo → Run workflow).

- Vuelca roles, esquema y datos con la CLI de Supabase, los comprime y los **cifra con AES-256**
  antes de subirlos como artefacto (90 días). El repositorio es público: sin la clave no se abren.
- No incluye las fotos del bucket `ofertas` (Storage).

### Configuración (una sola vez, la hace Dicson)

En GitHub → Settings → Secrets and variables → Actions → New repository secret:

1. `RESPALDO_DB_URL`: cadena de conexión de Supabase (Project Settings → Database →
   Connection string → **Session pooler**), con la contraseña de la base.
2. `RESPALDO_CLAVE`: una frase larga y aleatoria. Guardarla también en `Credenciales.md` del vault:
   sin ella el respaldo no se puede abrir.

### Restaurar

```bash
gpg --decrypt salvori-respaldo-AAAA-MM-DD.tar.gz.gpg > respaldo.tar.gz   # pide RESPALDO_CLAVE
tar -xzf respaldo.tar.gz
psql "<cadena de conexión del proyecto destino>" \
  --single-transaction --variable ON_ERROR_STOP=1 \
  --file respaldo/roles.sql --file respaldo/esquema.sql \
  --command 'SET session_replication_role = replica' --file respaldo/datos.sql
```

Restaurar siempre en un proyecto nuevo o vacío, nunca encima de producción.
