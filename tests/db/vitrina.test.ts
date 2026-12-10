// @vitest-environment node
// Vitrina y reactivación (migración 20261210000000_vitrina_y_reactivar.sql) en PGlite local:
// las ofertas siguen a la vista después de la recogida sin poder reservarse,
// las retiradas no se ven, y solo el admin reactiva.
import { beforeAll, describe, expect, it } from "vitest";
import { crearBaseLocal, errorDe, type BaseLocal } from "./pglite";

let b: BaseLocal;
let dueno = "", admin = "", comprador = "", neg = "";

async function oferta(estado: string, horas: { desde: string; hasta: string }, extra = "") {
  const { rows } = await b.db.query<{ id: string }>(
    `INSERT INTO public.ofertas (negocio_id, tipo, titulo, contenido, categoria, foto_url, precio_habitual, precio_final,
       cupos_total, cupos_disponibles, recogida_desde, recogida_hasta, estado, publicada_por ${extra ? ", retirada_en" : ""})
     VALUES ($1, 'comercial', 'Combo ' || gen_random_uuid(), 'Pan y café', 'otro', 'x/y.jpg', 10000, 6000, 4, 4,
       now() + interval '${horas.desde}', now() + interval '${horas.hasta}', '${estado}', $2 ${extra ? `, ${extra}` : ""})
     RETURNING id`,
    [neg, dueno],
  );
  return rows[0].id;
}

const visibles = async (uid: string | "anon", ids: string[]) =>
  (await b.filas<{ id: string }>(uid, `SELECT id FROM public.ofertas WHERE id = ANY($1)`, [ids])).map((f) => f.id).sort();

describe("vitrina y reactivar (PGlite local)", { timeout: 60_000 }, () => {
  beforeAll(async () => {
    b = await crearBaseLocal();
    [dueno, admin, comprador] = await Promise.all([b.usuario("negocio"), b.usuario("admin"), b.usuario("comprador")]);
    neg = await b.negocio(dueno);
  }, 60_000);

  it("el público ve las vencidas y cerradas, pero no las retiradas ni los borradores", async () => {
    const vigente = await oferta("activa", { desde: "-1 hour", hasta: "2 hours" });
    const vencida = await oferta("activa", { desde: "-5 hours", hasta: "-1 hour" });
    const cerrada = await oferta("cerrada", { desde: "-2 days -2 hours", hasta: "-2 days" });
    const retirada = await oferta("cerrada", { desde: "-5 hours", hasta: "-1 hour" }, "now()");
    const borrador = await oferta("borrador", { desde: "1 hour", hasta: "3 hours" });
    const todas = [vigente, vencida, cerrada, retirada, borrador];

    expect(await visibles("anon", todas)).toEqual([vigente, vencida, cerrada].sort());
    expect(await visibles(comprador, todas)).toEqual([vigente, vencida, cerrada].sort());
    // El negocio sigue viendo todas las suyas (política de miembro).
    expect(await visibles(dueno, todas)).toEqual([...todas].sort());

    // Verla no es poder reservarla.
    const error = await errorDe(
      b.filas(comprador, `SELECT * FROM public.solicitar_reserva($1, 1, '', 'e2e')`, [cerrada]),
    );
    expect(error).not.toBeNull();
  });

  it("solo el admin reactiva; la copia sale hoy y la original deja la vitrina", async () => {
    const original = await oferta("cerrada", { desde: "-1 day -2 hours", hasta: "-1 day" });
    const llamar = (uid: string, desde: string, hasta: string, cupos = 6) =>
      b.filas<{ reactivar_oferta: string }>(uid, `SELECT public.reactivar_oferta($1, $2::time, $3::time, $4)`, [original, desde, hasta, cupos]);

    expect(await errorDe(llamar(dueno, "00:00", "23:59"))).toMatch(/equipo Salvori/);
    expect(await errorDe(llamar(admin, "15:00", "14:00"))).toMatch(/después de «Desde»/);
    expect(await errorDe(llamar(admin, "00:00", "23:59", 0))).toMatch(/entre 1 y 999/);

    const [{ reactivar_oferta: nueva }] = await llamar(admin, "00:00", "23:59");
    const { rows } = await b.db.query<{ id: string; estado: string; cupos_total: number; cupos_disponibles: number; hoy: boolean; retirada: boolean }>(
      `SELECT id, estado, cupos_total, cupos_disponibles,
              (recogida_hasta AT TIME ZONE 'America/Bogota')::date = (now() AT TIME ZONE 'America/Bogota')::date AS hoy,
              retirada_en IS NOT NULL AS retirada
       FROM public.ofertas WHERE id IN ($1, $2)`,
      [original, nueva],
    );
    const porId = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(porId[nueva]).toMatchObject({ estado: "activa", cupos_total: 6, cupos_disponibles: 6, hoy: true, retirada: false });
    expect(porId[original]).toMatchObject({ estado: "cerrada", retirada: true });

    // La nueva ya se puede reservar; una activa no se vuelve a reactivar.
    expect(await errorDe(b.filas(comprador, `SELECT * FROM public.solicitar_reserva($1, 1, '', 'e2e')`, [nueva]))).toBeNull();
    expect(
      await errorDe(b.filas(admin, `SELECT public.reactivar_oferta($1, '00:00'::time, '23:59'::time, 3)`, [nueva])),
    ).toMatch(/ya está activa/);
  });

  it("el admin puede quitar una oferta de la vitrina y volver a mostrarla", async () => {
    const id = await oferta("cerrada", { desde: "-5 hours", hasta: "-1 hour" });
    await b.filas(admin, `UPDATE public.ofertas SET retirada_en = now() WHERE id = $1`, [id]);
    expect(await visibles("anon", [id])).toEqual([]);
    await b.filas(admin, `UPDATE public.ofertas SET retirada_en = NULL WHERE id = $1`, [id]);
    expect(await visibles("anon", [id])).toEqual([id]);
  });
});
