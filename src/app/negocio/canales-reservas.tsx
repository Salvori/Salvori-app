import { Mail, MessageCircle, MonitorSmartphone } from "lucide-react";

/** Configuración: por dónde le llegan las reservas al negocio. */
export function CanalesReservas({ correos }: { correos: string[] }) {
  return (
    <section className="rounded-2xl bg-card p-5 shadow-card" aria-labelledby="titulo-canales">
      <h2 id="titulo-canales" className="font-display text-lg font-bold text-primary">
        Notificaciones de reservas
      </h2>
      <ul className="mt-3 space-y-2 text-sm">
        <li className="flex gap-2">
          <MonitorSmartphone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            Tono y aviso en la pestaña <strong>Reservas</strong>: déjala abierta y toca «Activar sonido y avisos del navegador».
          </span>
        </li>
        <li className="flex gap-2">
          <Mail className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            Correo a {correos.length ? <strong className="break-all">{correos.join(", ")}</strong> : "los usuarios del negocio"}.
          </span>
        </li>
        <li className="flex gap-2">
          <MessageCircle className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>WhatsApp cuando el cliente pulse el botón «Enviar mi pedido por WhatsApp».</span>
        </li>
      </ul>
    </section>
  );
}
