import { expect, test } from "@playwright/test";
import { USUARIOS, admin, cookiesDeSesion, crearOfertaTemporal, hayAdmin } from "./staging";

// Una oferta cuya recogida ya pasó sigue en la portada sin poder reservarse,
// y el admin la reactiva (sin repetir el combo en su lista) y la edita desde la ficha del negocio.
test.describe("vitrina y reactivar (staging)", () => {
  test.skip(!hayAdmin, "Necesita .env.local de staging y los usuarios de prueba (incluido el admin).");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  let datos: Awaited<ReturnType<typeof crearOfertaTemporal>>;
  let nuevaId = "";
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

    // La lista muestra el combo una sola vez: la copia de hoy, activa, con su conteo.
    const combo = page.locator("[data-oferta-admin]", { hasText: datos.titulo });
    await expect(combo).toContainText("Reactivada 1 vez", { timeout: 15_000 });
    await expect(combo).toHaveCount(1);
    await expect(combo).toContainText("Activa");

    const { data: nueva } = await admin()
      .from("ofertas")
      .select("id, estado, cupos_disponibles")
      .eq("negocio_id", datos.negocioId)
      .neq("id", datos.ofertaId)
      .single();
    expect(nueva).toMatchObject({ estado: "activa", cupos_disponibles: 5 });
    nuevaId = nueva!.id;

    // En la portada queda una sola tarjeta de ese combo, y es la que se puede reservar.
    await page.goto("/");
    const tarjetas = page.locator("article", { hasText: datos.titulo });
    await expect(tarjetas).toHaveCount(1);
    await expect(tarjetas.getByRole("link", { name: "Reservar combo" })).toBeVisible();
  });

  test("reactivada otra vez, sigue saliendo una vez y la métrica cuenta 2", async ({ page, context, baseURL }) => {
    // Pasó el día: la copia de hoy queda cerrada.
    const ayer = Date.now() - 24 * 60 * 60 * 1000;
    const { error } = await admin()
      .from("ofertas")
      .update({ estado: "cerrada", recogida_desde: new Date(ayer - 7_200_000).toISOString(), recogida_hasta: new Date(ayer).toISOString() })
      .eq("id", nuevaId);
    expect(error).toBeNull();

    await context.addCookies(await cookiesDeSesion(USUARIOS.admin.email, USUARIOS.admin.password, new URL(baseURL!).hostname));
    await page.goto(`/admin/negocios/${datos.negocioId}`);
    const combo = page.locator("[data-oferta-admin]", { hasText: datos.titulo });
    await expect(combo).toHaveCount(1);
    await combo.getByRole("button", { name: "Reactivar" }).click();
    await combo.getByLabel("Recoger desde").fill("00:00");
    await combo.getByLabel("Hasta").fill("23:59");
    await combo.getByRole("button", { name: "Publicar de nuevo" }).click();
    await expect(combo).toContainText("Reactivada 2 veces", { timeout: 15_000 });
    await expect(page.locator("[data-oferta-admin]", { hasText: datos.titulo })).toHaveCount(1);

    // Apartado aparte en Cifras: una fila por combo con sus 2 reactivaciones.
    await page.goto("/admin/cifras?p=todo");
    const fila = page.locator("[data-reactivacion]", { hasText: datos.titulo });
    await expect(fila).toHaveCount(1);
    await expect(fila.getByRole("cell").nth(1)).toHaveText("2");
  });

  test("el admin edita nombre, foto y precio de la oferta", async ({ page, context, baseURL }) => {
    await context.addCookies(await cookiesDeSesion(USUARIOS.admin.email, USUARIOS.admin.password, new URL(baseURL!).hostname));
    await page.goto(`/admin/negocios/${datos.negocioId}`);
    const combo = page.locator("[data-oferta-admin]", { hasText: datos.titulo });
    const id = await combo.getAttribute("data-oferta-admin");
    await combo.getByRole("button", { name: "Editar" }).click();
    const formulario = page.getByRole("form", { name: `Editar ${datos.titulo}` });

    const lienzo = await context.newPage();
    await lienzo.setContent('<div style="width:600px;height:450px;background:linear-gradient(135deg,#174C3C,#F8F5EA)"></div>');
    const imagen = await lienzo.screenshot({ type: "png" });
    await lienzo.close();
    await expect(async () => {
      await formulario.getByTestId("foto-admin").setInputFiles({ name: "nueva.png", mimeType: "image/png", buffer: imagen });
      await expect(formulario.getByRole("button", { name: "Usar esta foto" })).toBeEnabled({ timeout: 10_000 });
    }).toPass({ timeout: 45_000 });
    await formulario.getByRole("button", { name: "Usar esta foto" }).click();
    await expect(formulario.getByAltText("Foto actual de la oferta")).toBeVisible({ timeout: 20_000 });

    const titulo = `${datos.titulo} editado`;
    await formulario.getByLabel("Nombre de la oferta").fill(titulo);
    await formulario.getByLabel("Precio Salvori").fill("7000");
    await formulario.getByLabel("Valor real").fill("15000");
    await formulario.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Cambios guardados." })).toBeVisible({ timeout: 15_000 });

    const { data } = await admin().from("ofertas").select("titulo, precio_final, precio_habitual, foto_url").eq("id", id!).single();
    expect(data).toMatchObject({ titulo, precio_final: 7000, precio_habitual: 15000 });
    expect(data!.foto_url.startsWith(`${datos.negocioId}/`) && data!.foto_url.endsWith(".webp")).toBe(true);
    await expect(page.locator("[data-oferta-admin]", { hasText: titulo })).toHaveCount(1);
  });
});
