// @vitest-environment node
// Historial de reactivaciones y edición por el admin
// (migración 20261212000000_reactivaciones_y_edicion_admin.sql) en PGlite local.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { crearBaseLocal, errorDe, type BaseLocal } from "./pglite";

let b: BaseLocal;
let dueno = "", admin = "", comprador = "", neg = "";

async function ofertaCerrada() {
  const { rows } = await b.db.query<{ id: string }>(
    `INSERT INTO public.ofertas (negocio_id, tipo, titulo, contenido, categoria, foto_url, precio_habitual, precio_final,
       cupos_total, cupos_disponibles, recogida_desde, recogida_hasta, estado, publicada_por)
     VALUES ($1, 'comercial', 'Combo ' || gen_random_uuid(), 'Pan y café', 'otro', $3, 10000, 6000, 4, 4,
       now() - interval '1 day 2 hours', now() - interval '1 day', 'cerrada', $2)
     RETURNING id`,
    [neg, dueno, `${neg}/a.jpg`],
  );
  return rows[0].id;
}

const reactivar = async (id: string) =>
  (await b.filas<{ reactivar_oferta: string }>(admin, `SELECT public.reactivar_oferta($1, '00:00'::time, '23:59'::time, 5)`, [id]))[0]
    .reactivar_oferta;

/** Cierra una oferta reactivada (simula que pasó el día) para poder reactivarla otra vez. */
const cerrar = (id: string) => b.db.query(`UPDATE public.ofertas SET estado = 'cerrada' WHERE id = $1`, [id]);

describe("reactivaciones y edición del admin (PGlite local)", { timeout: 60_000 }, () => {
  beforeAll(async () => {
    b = await crearBaseLocal();
    [dueno, admin, comprador] = await Promise.all([b.usuario("negocio"), b.usuario("admin"), b.usuario("comprador")]);
    neg = await b.negocio(dueno);
  }, 60_000);

  it("cada reactivación queda en el historial y todas apuntan a la oferta original", async () => {
    const original = await ofertaCerrada();
    const segunda = await reactivar(original);
    await cerrar(segunda);
    const tercera = await reactivar(segunda);

    const { rows: ofertas } = await b.db.query<{ id: string; oferta_origen_id: string | null }>(
      `SELECT id, oferta_origen_id FROM public.ofertas WHERE id = ANY($1)`,
      [[original, segunda, tercera]],
    );
    const origen = Object.fromEntries(ofertas.map((o) => [o.id, o.oferta_origen_id]));
    expect(origen).toEqual({ [original]: null, [segunda]: original, [tercera]: original });

    const historial = await b.filas<{ oferta_anterior_id: string; oferta_nueva_id: string; cupos: number }>(
      admin,
      `SELECT oferta_anterior_id, oferta_nueva_id, cupos FROM public.oferta_reactivaciones
       WHERE oferta_origen_id = $1 ORDER BY reactivada_en`,
      [original],
    );
    expect(historial).toEqual([
      { oferta_anterior_id: original, oferta_nueva_id: segunda, cupos: 5 },
      { oferta_anterior_id: segunda, oferta_nueva_id: tercera, cupos: 5 },
    ]);

    // El historial es solo para el equipo Salvori.
    expect(await b.filas(dueno, `SELECT * FROM public.oferta_reactivaciones WHERE oferta_origen_id = $1`, [original])).toEqual([]);
    expect(await b.filas(comprador, `SELECT * FROM public.oferta_reactivaciones`)).toEqual([]);
  });

  it("el admin edita título, descripción, foto y precios de cualquier oferta; nadie más", async () => {
    const id = await ofertaCerrada();
    const editar = (uid: string, titulo: string, foto: string, habitual: number, final: number) =>
      b.filas(uid, `SELECT id FROM public.editar_oferta_admin($1, $2, 'Dos panes y un café', $3, $4, $5)`, [id, titulo, foto, habitual, final]);

    expect(await errorDe(editar(dueno, "Combo nuevo", `${neg}/b.webp`, 12000, 8000))).toMatch(/equipo Salvori/);
    expect(await errorDe(editar(admin, "Combo nuevo", `otro/b.webp`, 12000, 8000))).toMatch(/no corresponde/);
    expect(await errorDe(editar(admin, "Combo nuevo", `${neg}/b.webp`, 8000, 8000))).toMatch(/menor que el habitual/);
    expect(await errorDe(editar(admin, "C", `${neg}/b.webp`, 12000, 8000))).toMatch(/título/);

    await editar(admin, "  Combo nuevo  ", `${neg}/b.webp`, 12000, 8000);
    const { rows } = await b.db.query(
      `SELECT titulo, contenido, foto_url, precio_habitual, precio_final, estado FROM public.ofertas WHERE id = $1`,
      [id],
    );
    expect(rows[0]).toEqual({
      titulo: "Combo nuevo",
      contenido: "Dos panes y un café",
      foto_url: `${neg}/b.webp`,
      precio_habitual: 12000,
      precio_final: 8000,
      estado: "cerrada",
    });

    // La siguiente reactivación sale con lo editado.
    const nueva = await reactivar(id);
    const { rows: copia } = await b.db.query(`SELECT titulo, precio_final FROM public.ofertas WHERE id = $1`, [nueva]);
    expect(copia[0]).toEqual({ titulo: "Combo nuevo", precio_final: 8000 });
  });
});

describe("reconstrucción de reactivaciones anteriores (PGlite local)", { timeout: 60_000 }, () => {
  it("enlaza las copias que un admin creó al retirar la original, aunque no haya sesión", async () => {
    const base = await crearBaseLocal();
    const [jefe, equipo] = await Promise.all([base.usuario("negocio"), base.usuario("admin")]);
    const n = await base.negocio(jefe);
    const insertar = (titulo: string, autor: string, creado: string, retirada: string | null) =>
      base.db.query<{ id: string }>(
        `INSERT INTO public.ofertas (negocio_id, tipo, titulo, contenido, categoria, foto_url, precio_habitual, precio_final,
           cupos_total, cupos_disponibles, recogida_desde, recogida_hasta, estado, publicada_por, creado_en, retirada_en)
         VALUES ($1, 'comercial', $2, 'Pan', 'otro', 'x/a.jpg', 10000, 6000, 3, 3, now() - interval '3 hours',
           now() - interval '2 hours', 'cerrada', $3, $4::timestamptz, $5::timestamptz) RETURNING id`,
        [n, titulo, autor, creado, retirada],
      );
    const a = (await insertar("Combo A", jefe, "2026-12-01T10:00:00Z", "2026-12-02T10:00:00Z")).rows[0].id;
    const b2 = (await insertar("combo a ", equipo, "2026-12-02T10:00:00.2Z", "2026-12-03T10:00:00Z")).rows[0].id;
    const c = (await insertar("Combo A", equipo, "2026-12-03T10:00:01Z", null)).rows[0].id;
    // Publicada a mano por el negocio el mismo día: no es una reactivación.
    await insertar("Combo A", jefe, "2026-12-04T10:00:00Z", null);

    const sql = readFileSync("supabase/migrations/20261212010000_reconstruir_reactivaciones.sql", "utf8");
    await base.db.exec(sql);
    await base.db.exec(sql); // segunda vez: no duplica

    const { rows } = await base.db.query<{ oferta_origen_id: string; oferta_nueva_id: string }>(
      `SELECT oferta_origen_id, oferta_nueva_id FROM public.oferta_reactivaciones ORDER BY reactivada_en`,
    );
    expect(rows).toEqual([
      { oferta_origen_id: a, oferta_nueva_id: b2 },
      { oferta_origen_id: a, oferta_nueva_id: c },
    ]);
    const { rows: enlaces } = await base.db.query<{ id: string; oferta_origen_id: string | null }>(
      `SELECT id, oferta_origen_id FROM public.ofertas WHERE id = ANY($1)`,
      [[a, b2, c]],
    );
    expect(Object.fromEntries(enlaces.map((e) => [e.id, e.oferta_origen_id]))).toEqual({ [a]: null, [b2]: a, [c]: a });
  });
});
