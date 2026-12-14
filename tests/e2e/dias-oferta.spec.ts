import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { USUARIOS, admin, cookiesDeSesion, crearOfertaTemporal, hayStaging, publicarEnTresPasos } from "./staging";

const NOMBRES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const ISO: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
const hoy = ISO[new Intl.DateTimeFormat("en-US", { timeZone: "America/Bogota", weekday: "short" }).format(new Date())];
const fechaHoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
const masDias = (n: number) => ((hoy - 1 + n) % 7) + 1;
const nombre = (n: number) => (n === hoy ? `${NOMBRES[n - 1]} (hoy)` : NOMBRES[n - 1]);

test.describe("días de la oferta al publicar", () => {
  test.skip(!hayStaging, "Necesita .env.local de staging y los usuarios de prueba.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  let datos: Awaited<ReturnType<typeof crearOfertaTemporal>>;
  let slug = "";
  test.beforeAll(async () => {
    datos = await crearOfertaTemporal();
    const { data } = await admin().from("negocios").select("slug").eq("id", datos.negocioId).single();
    slug = data!.slug;
  });
  test.afterAll(async () => {
    await datos?.borrar();
  });

  test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies(await cookiesDeSesion(USUARIOS.negocio.email, USUARIOS.negocio.password, new URL(baseURL!).hostname));
  });

  test("sale hoy y se repite sola mañana", async ({ page }) => {
    const titulo = `Combo días ${randomUUID().slice(0, 6)}`;
    const manana = masDias(1);
    await page.goto(`/negocio/publicar?n=${slug}`);
    await publicarEnTresPasos(page, titulo, {
      elegirDias: async (p) => {
        await expect(p.getByLabel(nombre(hoy), { exact: true })).toBeChecked();
        await expect(p.getByTestId("resumen-dias")).toHaveText("Se publica solo hoy.");
        await p.getByLabel(nombre(manana), { exact: true }).check({ force: true });
        await expect(p.getByTestId("resumen-dias")).toContainText("Se publica hoy y se repite sola");
      },
    });
    await expect(page.getByText("¡Oferta publicada!")).toContainText("Se repite sola", { timeout: 20_000 });

    const { data: oferta } = await admin().from("ofertas").select("id, estado").eq("titulo", titulo).single();
    expect(oferta!.estado).toBe("activa");
    const { data: plan } = await admin().from("oferta_programacion").select("dias_semana, activa, ultima_publicacion").eq("plantilla_oferta_id", oferta!.id).single();
    expect(plan).toMatchObject({ dias_semana: [hoy, manana].sort((a, b) => a - b), activa: true, ultima_publicacion: fechaHoy });
  });

  test("hoy no sale: queda programada para otro día", async ({ page }) => {
    const titulo = `Combo otro día ${randomUUID().slice(0, 6)}`;
    const otro = masDias(2);
    await page.goto(`/negocio/publicar?n=${slug}`);
    await publicarEnTresPasos(page, titulo, {
      boton: "Programar oferta",
      elegirDias: async (p) => {
        await p.getByLabel(nombre(hoy), { exact: true }).uncheck({ force: true });
        await expect(p.getByTestId("resumen-dias")).toHaveText("Elige al menos un día.");
        await expect(p.getByRole("button", { name: "Siguiente" })).toBeDisabled();
        await p.getByLabel(nombre(otro), { exact: true }).check({ force: true });
        await expect(p.getByTestId("resumen-dias")).toContainText("Hoy no se publica. Sale sola los");
      },
    });
    await expect(page.getByText("¡Oferta programada!")).toBeVisible({ timeout: 20_000 });

    const { data: oferta } = await admin().from("ofertas").select("id, estado").eq("titulo", titulo).single();
    expect(oferta!.estado).toBe("borrador");
    const { data: plan } = await admin().from("oferta_programacion").select("dias_semana, ultima_publicacion").eq("plantilla_oferta_id", oferta!.id).single();
    expect(plan).toMatchObject({ dias_semana: [otro], ultima_publicacion: null });
    await expect(page.locator(`[data-oferta="${oferta!.id}"]`)).toContainText("Plantilla programada");
    await expect(page.locator(`[data-programacion="${oferta!.id}"]`)).toContainText("Se publica");
  });
});
