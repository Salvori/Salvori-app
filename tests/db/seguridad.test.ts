// @vitest-environment node
// P5 · Seguridad (migración 20261210100000_seguridad_entrada_y_baja.sql) en PGlite local:
// límite de intentos en /entrar y anonimización al eliminar la cuenta.
import { createHash, randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { crearBaseLocal, errorDe, type BaseLocal } from "./pglite";

let b: BaseLocal;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");

type Intento = { permitido: boolean; espera_seg: number; intentos: number };

/** Llama como service_role (lo que hace la Server Action con la clave de servicio). */
async function comoServicio<T>(sql: string, params: unknown[] = []) {
  await b.db.exec(`SET ROLE service_role`);
  try {
    return (await b.db.query<T>(sql, params)).rows;
  } finally {
    await b.db.exec(`RESET ROLE`);
  }
}

const intento = async (tipo: string, clave: string, max: number, ventana: number, registrar = true, bloqueo: number | null = null) =>
  (
    await comoServicio<Intento>(`SELECT * FROM public.intento_entrada($1, $2, $3, $4, $5, $6)`, [
      tipo,
      clave,
      max,
      ventana,
      registrar,
      bloqueo,
    ])
  )[0];

describe("seguridad: intentos de entrada y baja de cuenta (PGlite local)", { timeout: 60_000 }, () => {
  beforeAll(async () => {
    b = await crearBaseLocal();
  }, 60_000);

  it("la tabla no se puede leer ni escribir con anon o authenticated, ni llamar la función", async () => {
    const comprador = await b.usuario("comprador");
    for (const uid of ["anon", comprador] as const) {
      expect(await errorDe(b.filas(uid, `SELECT * FROM public.intentos_entrada`))).toMatch(/permission denied/);
      expect(
        await errorDe(b.filas(uid, `INSERT INTO public.intentos_entrada (tipo, clave) VALUES ('enlace_ip', $1)`, [hash("x")])),
      ).toMatch(/permission denied/);
      expect(
        await errorDe(b.filas(uid, `SELECT * FROM public.intento_entrada('enlace_ip', $1, 3, 900)`, [hash("x")])),
      ).toMatch(/permission denied/);
      expect(await errorDe(b.filas(uid, `SELECT public.verificar_baja_cuenta($1)`, [comprador]))).toMatch(/permission denied/);
    }
    const { rows } = await b.db.query<{ relrowsecurity: boolean }>(
      `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.intentos_entrada'::regclass`,
    );
    expect(rows[0].relrowsecurity).toBe(true);
  });

  it("solo acepta claves SHA-256, nunca el correo en claro", async () => {
    expect(await errorDe(intento("enlace_correo", "ana@correo.co", 3, 900))).toMatch(/check/i);
  });

  it("enlace mágico: 3 por correo y el 4.º espera hasta que salga el más viejo", async () => {
    const clave = hash(`enlace-${randomUUID()}`);
    for (let i = 1; i <= 3; i++) {
      const r = await intento("enlace_correo", clave, 3, 900);
      expect(r).toMatchObject({ permitido: true, intentos: i });
    }
    const cuarto = await intento("enlace_correo", clave, 3, 900);
    expect(cuarto.permitido).toBe(false);
    expect(cuarto.espera_seg).toBeGreaterThan(890);
    expect(cuarto.espera_seg).toBeLessThanOrEqual(900);
    // Un intento rechazado no cuenta.
    const { rows } = await b.db.query<{ n: number }>(`SELECT count(*)::int AS n FROM public.intentos_entrada WHERE clave = $1`, [clave]);
    expect(rows[0].n).toBe(3);

    // Si el más viejo ya salió de la ventana, vuelve a haber cupo.
    await b.db.query(
      `UPDATE public.intentos_entrada SET creado_en = now() - interval '16 minutes'
        WHERE id = (SELECT min(id) FROM public.intentos_entrada WHERE clave = $1)`,
      [clave],
    );
    expect((await intento("enlace_correo", clave, 3, 900)).permitido).toBe(true);
  });

  it("contraseña: 5 fallos bloquean el correo 15 min desde el último y un acierto los limpia", async () => {
    const clave = hash(`clave-${randomUUID()}`);
    // Consulta sin registrar antes de intentar: no suma.
    expect(await intento("clave_correo", clave, 5, 900, false, 900)).toMatchObject({ permitido: true, intentos: 0 });
    for (let i = 1; i <= 5; i++) await intento("clave_correo", clave, 5, 900, true, 900);
    // El primer fallo fue hace 10 min: el bloqueo sigue contando desde el último.
    await b.db.query(
      `UPDATE public.intentos_entrada SET creado_en = now() - interval '10 minutes'
        WHERE id = (SELECT min(id) FROM public.intentos_entrada WHERE clave = $1)`,
      [clave],
    );
    const bloqueado = await intento("clave_correo", clave, 5, 900, false, 900);
    expect(bloqueado.permitido).toBe(false);
    expect(bloqueado.espera_seg).toBeGreaterThan(890);

    await comoServicio(`SELECT public.limpiar_intentos_entrada('clave_correo', $1)`, [clave]);
    expect(await intento("clave_correo", clave, 5, 900, false, 900)).toMatchObject({ permitido: true, intentos: 0 });
  });

  it("los tipos y las claves se cuentan por separado", async () => {
    const ip = hash(`ip-${randomUUID()}`);
    expect((await intento("enlace_ip", ip, 1, 3600)).permitido).toBe(true);
    expect((await intento("enlace_ip", ip, 1, 3600)).permitido).toBe(false);
    expect((await intento("clave_ip", ip, 1, 900)).permitido).toBe(true);
    expect((await intento("enlace_ip", hash(`otra-${randomUUID()}`), 1, 3600)).permitido).toBe(true);
  });

  describe("baja de cuenta", () => {
    let dueno = "", neg = "", oferta = "";

    beforeAll(async () => {
      dueno = await b.usuario("negocio");
      neg = await b.negocio(dueno);
      const { rows } = await b.db.query<{ id: string }>(
        `INSERT INTO public.ofertas (negocio_id, tipo, titulo, contenido, categoria, foto_url, precio_habitual, precio_final,
           cupos_total, cupos_disponibles, recogida_desde, recogida_hasta, estado, publicada_por)
         VALUES ($1, 'comercial', 'Combo baja', 'Pan y café', 'otro', 'x/y.jpg', 10000, 6000, 20, 20,
           now() - interval '1 hour', now() + interval '2 hours', 'activa', $2) RETURNING id`,
        [neg, dueno],
      );
      oferta = rows[0].id;
    });

    async function reserva(comprador: string, estado: string) {
      const cerrada = ["confirmada", "lista", "entregada", "no_recogida"].includes(estado);
      const { rows } = await b.db.query<{ id: string }>(
        `INSERT INTO public.reservas (oferta_id, comprador_id, cantidad, precio_unitario, precio_habitual_unitario, estado,
           observaciones, codigo, confirmada_en, metodo_pago, entregada_en, recogida_desde, recogida_hasta)
         VALUES ($1, $2, 1, 6000, 10000, $3, 'Sin cebolla, soy Ana 300 000 0000',
           $4, $5, $6, $7, now() - interval '1 hour', now() + interval '2 hours') RETURNING id`,
        [
          oferta,
          comprador,
          estado,
          cerrada ? randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase() : null,
          cerrada ? new Date().toISOString() : null,
          estado === "entregada" ? "efectivo" : null,
          estado === "entregada" ? new Date().toISOString() : null,
        ],
      );
      return rows[0].id;
    }

    const verificar = async (uid: string) =>
      (await comoServicio<{ v: string }>(`SELECT public.verificar_baja_cuenta($1) AS v`, [uid]))[0].v;

    it("negocio y admin no se dan de baja desde /perfil", async () => {
      expect(await verificar(dueno)).toBe("equipo");
      expect(await verificar(await b.usuario("admin"))).toBe("equipo");
    });

    it("con reservas en curso no se puede; con solo cerradas sí", async () => {
      const comprador = await b.usuario("comprador");
      expect(await verificar(comprador)).toBe("ok");
      for (const estado of ["solicitada", "confirmada", "lista"]) {
        const id = await reserva(comprador, estado);
        expect(await verificar(comprador)).toBe("reservas_en_curso");
        await b.db.query(`DELETE FROM public.reservas WHERE id = $1`, [id]);
      }
      await reserva(comprador, "entregada");
      await reserva(comprador, "no_recogida");
      expect(await verificar(comprador)).toBe("ok");
    });

    it("al borrar el usuario, sus reservas y calificaciones quedan anónimas y el negocio conserva las cifras", async () => {
      const comprador = await b.usuario("comprador");
      const otro = await b.usuario("comprador");
      const entregada = await reserva(comprador, "entregada");
      const ajena = await reserva(otro, "entregada");
      await b.db.query(
        `INSERT INTO public.calificaciones (reserva_id, negocio_id, comprador_id, calidad, aseo, atencion, comentario)
         VALUES ($1, $2, $3, 5, 4, 5, 'Muy rico')`,
        [entregada, neg, comprador],
      );
      await b.db.query(`INSERT INTO public.direcciones_comprador (user_id, direccion, lat, lng) VALUES ($1, 'Cra 1', 2.44, -76.6)`, [
        comprador,
      ]);

      await b.db.query(`DELETE FROM auth.users WHERE id = $1`, [comprador]);

      const { rows: r } = await b.db.query<{ comprador_id: string | null; observaciones: string; estado: string }>(
        `SELECT comprador_id, observaciones, estado FROM public.reservas WHERE id = $1`,
        [entregada],
      );
      expect(r[0]).toEqual({ comprador_id: null, observaciones: "", estado: "entregada" });
      const { rows: c } = await b.db.query<{ comprador_id: string | null; calidad: number }>(
        `SELECT comprador_id, calidad FROM public.calificaciones WHERE reserva_id = $1`,
        [entregada],
      );
      expect(c[0]).toEqual({ comprador_id: null, calidad: 5 });

      // Lo demás cae en cascada; la reserva de otro comprador no se toca.
      const { rows: resto } = await b.db.query<{ roles: number; dirs: number; ajena: string }>(
        `SELECT (SELECT count(*)::int FROM public.user_roles WHERE user_id = $1) AS roles,
                (SELECT count(*)::int FROM public.direcciones_comprador WHERE user_id = $1) AS dirs,
                (SELECT comprador_id::text FROM public.reservas WHERE id = $2) AS ajena`,
        [comprador, ajena],
      );
      expect(resto[0]).toEqual({ roles: 0, dirs: 0, ajena: otro });

      // Nadie más ve la reserva anónima como propia.
      expect(await b.filas(otro, `SELECT id FROM public.reservas WHERE id = $1`, [entregada])).toEqual([]);
    });

    it("la calificación sigue validándose al crearla", async () => {
      const comprador = await b.usuario("comprador");
      const pendiente = await reserva(comprador, "confirmada");
      expect(
        await errorDe(
          b.db.query(
            `INSERT INTO public.calificaciones (reserva_id, negocio_id, comprador_id, calidad, aseo, atencion) VALUES ($1, $2, $3, 5, 5, 5)`,
            [pendiente, neg, comprador],
          ),
        ),
      ).toMatch(/Solo puedes calificar/);
    });
  });
});
