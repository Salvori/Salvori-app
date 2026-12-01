import QRCode from "qrcode";
import { CANAL_LABEL, CANALES, enlaceConCanal, type Canal } from "@/lib/origen";
import { COLOR_BOSQUE, urlSitio } from "@/lib/seo";

/** Canales impresos: llevan código QR descargable para el kit del local. */
const IMPRESOS: Canal[] = ["qr", "volante"];

/**
 * Enlaces con canal y QR del negocio. Cada visita que llega por ellos queda contada en
 * /admin/cifras (visitas del kit) y la reserva conserva el canal como origen.
 */
export async function EnlacesQR({ slug, nombre }: { slug: string; nombre: string }) {
  const sitio = urlSitio();
  const qrs = await Promise.all(
    IMPRESOS.map(async (canal) => {
      const url = enlaceConCanal(sitio, slug, canal);
      const png = await QRCode.toDataURL(url, { width: 1024, margin: 2, errorCorrectionLevel: "M", color: { dark: COLOR_BOSQUE, light: "#FFFFFF" } });
      return { canal, url, png };
    }),
  );

  return (
    <section className="mb-8 rounded-2xl bg-card p-5 shadow-card" aria-labelledby="titulo-enlaces">
      <h3 id="titulo-enlaces" className="font-display text-lg font-bold text-primary">
        Enlaces y QR con medición
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Usa estos enlaces en el kit del local y en la pauta. Cada visita queda contada por canal en Cifras, y la reserva
        guarda el canal por el que llegó la persona.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {qrs.map((q) => (
          <figure key={q.canal} className="rounded-2xl bg-background p-3 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- data URL generado en el servidor */}
            <img src={q.png} alt={`Código QR de ${nombre}: ${CANAL_LABEL[q.canal]}`} width={180} height={180} className="mx-auto h-auto w-full max-w-[180px]" />
            <figcaption className="mt-2 text-sm font-semibold">{CANAL_LABEL[q.canal]}</figcaption>
            <a
              href={q.png}
              download={`qr-${slug}-${q.canal}.png`}
              className="mt-2 inline-block rounded-full bg-accent px-4 py-2 text-sm font-bold text-accent-foreground"
            >
              Descargar PNG
            </a>
          </figure>
        ))}
      </div>

      <ul className="mt-4 space-y-2 text-sm">
        {CANALES.map((canal) => (
          <li key={canal}>
            <span className="font-semibold">{CANAL_LABEL[canal]}:</span>{" "}
            <code className="break-all rounded bg-muted px-1.5 py-0.5">{enlaceConCanal(sitio, slug, canal)}</code>
          </li>
        ))}
      </ul>
    </section>
  );
}
