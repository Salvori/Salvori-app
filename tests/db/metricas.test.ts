// @vitest-environment node
// Cierre de la cotización (migración 20261201120000_metricas_qr_disponibilidad.sql) en PGlite:
// visitas por canal, métricas por negocio solo para admin y chequeos de disponibilidad.
import { beforeAll, describe, expect, it } from "vitest";
import { crearBaseLocal, errorDe, type BaseLocal } from "./pglite";

let b: BaseLocal;
let dueno = "", comprador = "", admin = "";
let neg = "", slug = "";

beforeAll(async () => {
  b = await crearBaseLocal();
  dueno = await b.usuario("negocio");
  comprador = await b.usuario("comprador");
  admin = await b.usuario("admin");
  neg = await b.negocio(dueno);
  slug = (await b.db.query<{ slug: string }>(`SELECT slug FROM public.negocios WHERE id = $1`, [neg])).rows[0].slug;

  // Una reserva entregada que llegó por QR.
  const { rows } = await b.db.query<{ id: string }>(
    `INSERT INTO public.ofertas (negocio_id, tipo, titulo, contenido, categoria, foto_url, precio_habitual, precio_final,
       cupos_total, cupos_disponibles, recogida_desde, recogida_hasta, estado, publicada_por)
     VALUES ($1, 'comercial', 'Combo', 'Pan y café', 'otro', 'x/y.jpg', 10000, 6000, 10, 10,
       now() - interval '1 hour', now() + interval '2 hours', 'activa', $2) RETURNING id`,
    [neg, dueno],
  );
  const [r] = await b.filas<{ id: string }>(comprador, `SELECT * FROM public.solicitar_reserva($1, 2)`, [rows[0].id]);
  await b.db.query(`UPDATE public.reservas SET origen = $2 WHERE id = $1`, [r.id, `qr:${slug}`]);
  const [{ r: conf }] = await b.filas<{ r: { codigo: string } }>(dueno, `SELECT public.cambiar_estado_reserva($1, 'confirmada', '{}') AS r`, [r.id]);
  await b.filas(dueno, `SELECT public.cambiar_estado_reserva($1, 'entregada', $2)`, [r.id, JSON.stringify({ codigo: conf.codigo, metodo_pago: "efectivo" })]);
}, 60_000); // PGlite aplica todas las migraciones: tarda más con las otras suites en paralelo.

describe("visitas por canal", () => {
  it("cualquiera registra una visita; un canal raro queda como directo", async () => {
    await b.filas("anon", `SELECT public.registrar_visita_negocio($1, 'qr')`, [slug]);
    await b.filas("anon", `SELECT public.registrar_visita_negocio($1, 'hackeo')`, [slug]);
    await b.filas("anon", `SELECT public.registrar_visita_negocio('no-existe', 'qr')`);
    const { rows } = await b.db.query<{ canal: string }>(`SELECT canal FROM public.visitas_negocio WHERE negocio_id = $1 ORDER BY id`, [neg]);
    expect(rows.map((x) => x.canal)).toEqual(["qr", "directo"]);
  });

  it("el comprador no lee visitas ni escribe directo en la tabla", async () => {
    expect(await b.filas(comprador, `SELECT * FROM public.visitas_negocio`)).toHaveLength(0);
    expect(await errorDe(b.filas(comprador, `INSERT INTO public.visitas_negocio (negocio_id) VALUES ($1)`, [neg]))).toMatch(/permission denied/);
  });
});

describe("métricas por negocio", () => {
  it("solo el admin las ve", async () => {
    expect(await errorDe(b.filas(dueno, `SELECT * FROM public.metricas_negocios()`))).toMatch(/Solo el equipo Salvori/);
    expect(await errorDe(b.filas("anon", `SELECT * FROM public.metricas_negocios()`))).not.toBeNull();
  });

  it("cuenta reservas, entregas, ingresos, ahorro y el canal del kit", async () => {
    const filas = await b.filas<Record<string, string | number>>(admin, `SELECT * FROM public.metricas_negocios()`);
    const m = filas.find((f) => f.negocio_id === neg)!;
    expect(Number(m.reservas)).toBe(1);
    expect(Number(m.entregadas)).toBe(1);
    expect(Number(m.unidades_entregadas)).toBe(2);
    expect(Number(m.ingresos)).toBe(12000);
    expect(Number(m.ahorro_compradores)).toBe(8000);
    expect(Number(m.reservas_kit)).toBe(1);
    expect(Number(m.visitas_ficha)).toBe(2);
    expect(Number(m.visitas_kit)).toBe(1);
  });
});

describe("disponibilidad", () => {
  it("el admin ve el resumen; el negocio no", async () => {
    await b.db.query(`INSERT INTO public.chequeos_disponibilidad (ok, codigo, ms) VALUES (true, 200, 120), (true, 200, 80), (false, 503, 20000), (true, 200, 100)`);
    const [r] = await b.filas<{ chequeos: string; exitosos: string; porcentaje: string; ms_promedio: number }>(admin, `SELECT * FROM public.resumen_disponibilidad()`);
    expect(Number(r.chequeos)).toBe(4);
    expect(Number(r.porcentaje)).toBe(75);
    expect(r.ms_promedio).toBe(100);
    expect(await errorDe(b.filas(dueno, `SELECT * FROM public.resumen_disponibilidad()`))).toMatch(/Solo el equipo Salvori/);
    expect(await b.filas(dueno, `SELECT * FROM public.chequeos_disponibilidad`)).toHaveLength(0);
  });
});

describe("cifras del propio negocio (P7)", () => {
  it("el dueño ve las de su negocio en los últimos 7 días", async () => {
    const [c] = await b.filas<Record<string, string | null>>(dueno, `SELECT * FROM public.cifras_mi_negocio($1)`, [neg]);
    expect(Number(c.reservas)).toBe(1);
    expect(Number(c.entregadas)).toBe(1);
    expect(Number(c.no_recogidas)).toBe(0);
    expect(Number(c.ventas)).toBe(12000);
    expect(Number(c.visitas_ficha)).toBe(2);
    expect(c.calificacion_promedio).toBeNull();
  });

  it("otro negocio, el comprador y anon no las ven; el admin sí", async () => {
    const otro = await b.usuario("negocio");
    await b.negocio(otro);
    expect(await errorDe(b.filas(otro, `SELECT * FROM public.cifras_mi_negocio($1)`, [neg]))).toMatch(/Solo el equipo del negocio/);
    expect(await errorDe(b.filas(comprador, `SELECT * FROM public.cifras_mi_negocio($1)`, [neg]))).toMatch(/Solo el equipo del negocio/);
    expect(await errorDe(b.filas("anon", `SELECT * FROM public.cifras_mi_negocio($1)`, [neg]))).not.toBeNull();
    const [c] = await b.filas<{ reservas: string }>(admin, `SELECT * FROM public.cifras_mi_negocio($1)`, [neg]);
    expect(Number(c.reservas)).toBe(1);
  });

  it("no cuenta lo de hace más de 7 días", async () => {
    await b.db.query(`UPDATE public.reservas SET solicitada_en = now() - interval '8 days' WHERE oferta_id IN (SELECT id FROM public.ofertas WHERE negocio_id = $1)`, [neg]);
    const [c] = await b.filas<{ reservas: string; ventas: string }>(dueno, `SELECT * FROM public.cifras_mi_negocio($1)`, [neg]);
    expect(Number(c.reservas)).toBe(0);
    expect(Number(c.ventas)).toBe(0);
  });
});
