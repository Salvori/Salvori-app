import type { MetadataRoute } from "next";
import { RUTAS_PRIVADAS, urlSitio } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const sitio = urlSitio();
  return {
    rules: { userAgent: "*", allow: "/", disallow: [...RUTAS_PRIVADAS] },
    sitemap: `${sitio}/sitemap.xml`,
    host: sitio,
  };
}
