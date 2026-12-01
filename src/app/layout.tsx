import type { Metadata, Viewport } from "next";
import { Manrope, Source_Sans_3 } from "next/font/google";
import { Suspense } from "react";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Medicion } from "@/components/medicion";
import { urlSitio } from "@/lib/seo";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const sourceSans = Source_Sans_3({
  variable: "--font-source-sans",
  subsets: ["latin"],
  weight: ["400", "600"],
});

const titulo = "Salvori — Ofertas de comida cerca de ti";
const descripcion =
  "Reserva ofertas de panaderías, cafés y restaurantes cerca de ti en Popayán y recógelas en el local.";

// Íconos: src/app/icon.svg, favicon.ico y apple-icon.png (convención de archivos de
// Next, generados con scripts/generar-iconos.mjs). Imagen social: opengraph-image.tsx.
export const metadata: Metadata = {
  metadataBase: new URL(urlSitio()),
  title: { default: titulo, template: "%s · Salvori" },
  description: descripcion,
  applicationName: "Salvori",
  keywords: [
    "Salvori",
    "ofertas de comida Popayán",
    "combos con descuento",
    "panaderías Popayán",
    "comida con descuento",
    "reservar y recoger",
  ],
  category: "food",
  // «./» se resuelve con la ruta de cada página: cada una es su propia canónica (sin parámetros).
  alternates: { canonical: "./" },
  openGraph: {
    title: titulo,
    description: descripcion,
    type: "website",
    locale: "es_CO",
    siteName: "Salvori",
    url: "./",
  },
  twitter: { card: "summary_large_image", title: titulo, description: descripcion },
  appleWebApp: { title: "Salvori", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#174C3C",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={`${manrope.variable} ${sourceSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        {/* GA4 y píxel de Meta solo con consentimiento; Vercel Analytics y Speed Insights no usan cookies. */}
        <Suspense>
          <Medicion />
          <Analytics />
          <SpeedInsights />
        </Suspense>
      </body>
    </html>
  );
}
