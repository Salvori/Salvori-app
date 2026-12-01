import { formatHora } from "@/lib/formato";

/** «Recoge de **3 pm** a **6 pm**»: horas en 12 h y en negrita, igual en todas las vistas. */
export function VentanaRecogida({ desde, hasta }: { desde: string; hasta: string }) {
  return (
    <>
      Recoge de <strong className="font-bold text-foreground">{formatHora(desde)}</strong> a{" "}
      <strong className="font-bold text-foreground">{formatHora(hasta)}</strong>
    </>
  );
}
