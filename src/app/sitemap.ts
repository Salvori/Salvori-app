import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { entradasSitemap, urlSitio } from "@/lib/seo";
import { clientePublico } from "@/lib/supabase/publico";

// Negocios y ofertas cambian a diario: se arma en cada petición.
// RLS del cliente anónimo ya deja fuera los negocios inactivos y los de prueba.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const sitio = urlSitio();
  const db = clientePublico();
  if (!db) return entradasSitemap(sitio, [], []);
  try {
    const [negocios, ofertas] = await Promise.all([
      db.from("negocios").select("slug").limit(1000),
      db
        .from("ofertas")
        .select("id")
        .eq("estado", "activa")
        .gte("recogida_hasta", new Date().toISOString())
        .limit(1000),
    ]);
    return entradasSitemap(sitio, negocios.data ?? [], ofertas.data ?? []);
  } catch {
    return entradasSitemap(sitio, [], []);
  }
}
