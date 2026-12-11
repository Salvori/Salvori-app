// P5 · Seguridad contra staging: encabezados y CSP, límite de intentos en /entrar
// y «Eliminar mi cuenta» con un usuario temporal que la prueba crea y borra.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { USUARIOS, admin, cookiesDeSesion, crearOfertaTemporal, hayAdmin, hayStaging } from "./staging";

const huella = (t: string) => createHash("sha256").update(t.trim().toLowerCase()).digest("hex");

/** Junta los avisos de CSP de la consola para comprobar que no hay ninguno. */
function avisosCsp(page: Page) {
  const lista: string[] = [];
  page.on("console", (m) => {
    if (/Content[- ]Security[- ]Policy|violates the following/i.test(m.text())) lista.push(m.text());
  });
  return lista;
}

test.describe("encabezados de seguridad", () => {
  test("la portada responde con CSP y los demás encabezados, sin violaciones de CSP", async ({ page }) => {
    const csp = avisosCsp(page);
    const r = await page.goto("/");
    const h = r!.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["strict-transport-security"]).toContain("max-age=63072000");
    expect(h["permissions-policy"]).toContain("geolocation=(self)");
    await page.waitForLoadState("networkidle");
    expect(csp).toEqual([]);
  });
});

test.describe("CSP en las pantallas principales (staging)", () => {
  test.skip(!hayAdmin, "Necesita staging con los usuarios de prueba (también admin).");
  test.describe.configure({ timeout: 120_000 });

  let datos: Awaited<ReturnType<typeof crearOfertaTemporal>>;
  test.beforeAll(async () => {
    datos = await crearOfertaTemporal();
  });
  test.afterAll(async () => {
    await datos?.borrar();
  });

  async function recorrer(page: Page, rutas: string[]) {
    const csp = avisosCsp(page);
    for (const ruta of rutas) {
      await page.goto(ruta);
      await page.waitForLoadState("networkidle");
    }
    return csp;
  }

  test("visitante: portada con mapa y ficha de la oferta", async ({ page }) => {
    const csp = avisosCsp(page);
    await page.goto("/");
    await page.getByRole("button", { name: /Ver todos en el mapa/ }).first().click();
    // Teselas de OpenStreetMap cargadas = img-src las permite.
    await expect(page.locator("img.leaflet-tile-loaded").first()).toBeVisible({ timeout: 20_000 });
    await page.goto(`/oferta/${datos.ofertaId}`);
    await expect(page.getByRole("heading", { name: datos.titulo })).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(csp).toEqual([]);
  });

  for (const rol of ["comprador", "negocio", "admin"] as const) {
    test(`${rol}: sus pantallas cargan sin violaciones de CSP`, async ({ page, context, baseURL }) => {
      await context.addCookies(await cookiesDeSesion(USUARIOS[rol].email, USUARIOS[rol].password, new URL(baseURL!).hostname));
      const rutas = {
        comprador: [`/oferta/${datos.ofertaId}`, "/mis-reservas", "/perfil"],
        negocio: ["/negocio", "/negocio/publicar", "/negocio/ofertas"],
        admin: ["/admin", "/admin/reservas", "/admin/negocios"],
      }[rol];
      expect(await recorrer(page, rutas)).toEqual([]);
    });
  }
});

test.describe("límite de intentos con contraseña (staging)", () => {
  test.skip(!hayStaging || process.env.SALVORI_ENTRADA_CONTRASENA !== "1", "Necesita staging y SALVORI_ENTRADA_CONTRASENA=1.");
  const email = `t-limite-${randomUUID().slice(0, 8)}@salvori.test`;
  const inicio = new Date().toISOString();

  test.afterAll(async () => {
    // Borra solo lo que creó esta prueba: los fallos del correo inventado y los intentos por IP de esta corrida.
    await admin().from("intentos_entrada").delete().eq("clave", huella(email));
    await admin().from("intentos_entrada").delete().eq("tipo", "clave_ip").gte("creado_en", inicio);
  });

  test("tras 5 fallos con el mismo correo pide esperar 15 minutos, exista o no", async ({ page }) => {
    await page.goto("/entrar");
    await page.getByText("Entrar con contraseña (demo)").click();
    const alerta = page.locator("p[role=alert]");
    const formulario = page.locator("form", { has: page.getByLabel("Contraseña", { exact: true }) });
    // Espera la respuesta de la Server Action (el mensaje se repite, así que no basta con mirarlo).
    async function intentar(password: string) {
      await formulario.getByRole("textbox", { name: "Correo", exact: true }).fill(email);
      await formulario.getByLabel("Contraseña", { exact: true }).fill(password);
      await Promise.all([
        page.waitForResponse((r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/entrar"),
        formulario.getByRole("button", { name: "Entrar", exact: true }).click(),
      ]);
      await expect(formulario.getByRole("button", { name: "Entrar", exact: true })).toBeEnabled();
    }
    for (let i = 1; i <= 5; i++) {
      await intentar(`mala-${i}`);
      const esperado = i < 5 ? "Correo o contraseña incorrectos." : "Demasiados intentos. Intenta de nuevo en 15 minutos.";
      await expect(alerta).toHaveText(esperado, { timeout: 15_000 });
    }
    // Sigue bloqueado aunque la contraseña cambie.
    await intentar("otra");
    await expect(alerta).toHaveText(/Demasiados intentos\. Intenta de nuevo en 1[45] minutos\./);
  });
});

test.describe("eliminar mi cuenta (staging)", () => {
  test.skip(!hayStaging, "Necesita .env.local de staging.");
  test.describe.configure({ mode: "serial", timeout: 90_000 });

  const email = `t-baja-${randomUUID().slice(0, 8)}@salvori.test`;
  const password = randomBytes(18).toString("base64url");
  let uid = "";
  let reservaId = "";
  let datos: Awaited<ReturnType<typeof crearOfertaTemporal>>;

  test.beforeAll(async () => {
    const { data, error } = await admin().auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { nombre: "Baja E2E" },
    });
    if (error) throw error;
    uid = data.user.id;
    datos = await crearOfertaTemporal();
    const ahora = Date.now();
    const { data: r, error: e2 } = await admin()
      .from("reservas")
      .insert({
        oferta_id: datos.ofertaId,
        comprador_id: uid,
        cantidad: 1,
        precio_unitario: 6000,
        precio_habitual_unitario: 9000,
        observaciones: "Prueba de baja",
        origen: "e2e",
        recogida_desde: new Date(ahora - 30 * 60 * 1000).toISOString(),
        recogida_hasta: new Date(ahora + 3 * 60 * 60 * 1000).toISOString(),
      })
      .select("id")
      .single();
    if (e2) throw e2;
    reservaId = r.id;
  });

  test.afterAll(async () => {
    // Si la prueba falló a mitad de camino, el usuario temporal no queda vivo.
    if (uid) await admin().auth.admin.deleteUser(uid).catch(() => undefined);
    await datos?.borrar();
  });

  async function pedirBaja(page: Page) {
    await page.goto("/perfil");
    await page.getByText("Eliminar mi cuenta", { exact: true }).click();
    const boton = page.getByRole("button", { name: "Eliminar mi cuenta para siempre" });
    await expect(boton).toBeDisabled();
    await page.getByLabel("Escribe ELIMINAR para confirmar").fill("eliminar");
    await boton.click();
  }

  test("con una reserva en curso no deja eliminarla", async ({ page, context, baseURL }) => {
    await context.addCookies(await cookiesDeSesion(email, password, new URL(baseURL!).hostname));
    await pedirBaja(page);
    await expect(page.locator("p[role=alert]")).toContainText("Tienes reservas en curso");
    const { data } = await admin().auth.admin.getUserById(uid);
    expect(data.user?.id).toBe(uid);
  });

  test("sin reservas en curso la borra, cierra sesión y anonimiza la reserva", async ({ page, context, baseURL }) => {
    await admin().from("reservas").update({ estado: "cancelada", cancelada_en: new Date().toISOString() }).eq("id", reservaId);
    await context.addCookies(await cookiesDeSesion(email, password, new URL(baseURL!).hostname));
    await pedirBaja(page);

    await expect(page).toHaveURL((u) => u.pathname === "/", { timeout: 30_000 });
    await expect(page.getByText("Eliminamos tu cuenta.")).toBeVisible();

    const { data } = await admin().auth.admin.getUserById(uid);
    expect(data.user).toBeFalsy();
    const { data: r } = await admin().from("reservas").select("comprador_id, observaciones, estado").eq("id", reservaId).single();
    expect(r).toEqual({ comprador_id: null, observaciones: "", estado: "cancelada" });

    // Sin sesión: /perfil lleva a /entrar.
    await page.goto("/perfil");
    await expect(page).toHaveURL(/\/entrar/);
    uid = "";
  });
});
