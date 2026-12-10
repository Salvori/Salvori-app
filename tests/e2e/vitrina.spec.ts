import { expect, test } from "@playwright/test";
import { USUARIOS, admin, cookiesDeSesion, crearOfertaTemporal, hayAdmin } from "./staging";

// Una oferta cuya recogida ya pasó sigue en la portada sin poder reservarse,
// y el admin la reactiva desde la ficha del negocio.
test.describe("vitrina y reactivar (staging)", () => {
  test.skip(!hayAdmin, "Necesita .env.local de staging y los usuarios de prueba (incluido el admin).");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  let datos: Awaited<ReturnType<typeof crearOfertaTemporal>>;
  test.beforeAll(async () => {
    datos = await crearOfertaTemporal();
    const ayer = Date.now() - 24 * 60 * 60 * 1000;
    const { error } = await admin()
      .from("ofertas")
      .update({
        estado: "cerrada",
        recogida_desde: new Date(ayer - 2 * 60 * 60 * 1000).toISOString(),
        recogida_hasta: new Date(ayer).toISOString(),
      })
      .eq("id", datos.ofertaId);
    if (error) throw error;
  });
  test.afterAll(async () => {
    await datos?.borrar();
  });

  test("la oferta vencida se ve en la portada, pero no se puede reservar", async ({ page }) => {
    await page.goto("/");
    const tarjeta = page.locator("article", { hasText: datos.titulo });
    await expect(tarjeta).toBeVisible();
    await expect(tarjeta).toHaveAttribute("data-vencida", "true");
    await expect(tarjeta.getByText("Recogida terminada · vuelve pronto")).toBeVisible();
    await expect(tarjeta.getByRole("link", { name: /^Reservar/ })).toHaveCount(0);

    await tarjeta.getByRole("link", { name: "Ver la oferta" }).click();
    await expect(page.getByTestId("oferta-vencida")).toContainText("La recogida de esta oferta ya terminó");
    await expect(page.getByRole("button", { name: /^Reservar/ })).toHaveCount(0);

    // También en la ficha del negocio.
    await page.goto(`/n/${datos.titulo.replace("Combo E2E ", "")}`);
    await expect(page.getByText(/no tiene ofertas para reservar en este momento/)).toBeVisible();
    const enFicha = page.locator("article[data-vencida]", { hasText: datos.titulo });
    await expect(enFicha.getByText("Recogida terminada · vuelve pronto")).toBeVisible();
  });

  test("el admin la reactiva para hoy y vuelve a poder reservarse", async ({ page, context, baseURL }) => {
    await context.addCookies(await cookiesDeSesion(USUARIOS.admin.email, USUARIOS.admin.password, new URL(baseURL!).hostname));
    await page.goto(`/admin/negocios/${datos.negocioId}`);
    const fila = page.locator(`[data-oferta-admin="${datos.ofertaId}"]`);
    await expect(fila).toContainText("Recogida terminada · en la portada");
    await fila.getByRole("button", { name: "Reactivar" }).click();
    await fila.getByLabel("Recoger desde").fill("00:00");
    await fila.getByLabel("Hasta").fill("23:59");
    await fila.getByLabel("Cantidad").fill("5");
    await fila.getByRole("button", { name: "Publicar de nuevo" }).click();
    await expect(fila.getByRole("status")).toHaveText("Oferta reactivada: ya se puede reservar.", { timeout: 15_000 });

    const { data: nueva } = await admin()
      .from("ofertas")
      .select("id, estado, cupos_disponibles")
      .eq("negocio_id", datos.negocioId)
      .neq("id", datos.ofertaId)
      .single();
    expect(nueva).toMatchObject({ estado: "activa", cupos_disponibles: 5 });

    // En la portada queda una sola tarjeta de ese combo, y es la que se puede reservar.
    await page.goto("/");
    const tarjetas = page.locator("article", { hasText: datos.titulo });
    await expect(tarjetas).toHaveCount(1);
    await expect(tarjetas.getByRole("link", { name: "Reservar combo" })).toBeVisible();
  });
});
