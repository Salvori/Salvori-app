"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

// Escucha los cambios de las reservas del comprador y refresca la página.
// Realtime respeta RLS: solo llegan las reservas propias.
// Respaldo: si hay reservas en curso, refresca cada 20 s por si el socket se cae.
export function TiempoReal({ compradorId, hayEnCurso }: { compradorId: string; hayEnCurso: boolean }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let activo = true;
    // Nombre único: en desarrollo React monta dos veces y un canal recién cerrado no se puede reutilizar.
    const canal = supabase.channel(`reservas-${compradorId}-${crypto.randomUUID()}`);

    // «SUBSCRIBED» llega al unirse al canal, pero los cambios de Postgres empiezan a fluir con el
    // mensaje de sistema «Subscribed to PostgreSQL», un poco después. Se marca conectado con ese
    // mensaje (o a los 3 s del SUBSCRIBED si no llega) y se refresca para recoger lo que cambió antes.
    let espera: number | undefined;
    const listo = () => {
      if (!activo) return;
      window.clearTimeout(espera);
      router.refresh();
      document.documentElement.dataset.tiempoReal = "conectado";
    };

    (async () => {
      await supabase.realtime.setAuth(); // usa el token de la sesión (cookies), no el anónimo
      if (!activo) return;
      canal
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "reservas", filter: `comprador_id=eq.${compradorId}` },
          () => router.refresh(),
        )
        .on("system", {}, (aviso: { extension?: string; status?: string }) => {
          if (aviso?.extension === "postgres_changes" && aviso?.status === "ok") listo();
        })
        .subscribe((estado) => {
          if (!activo) return;
          if (estado === "SUBSCRIBED") {
            window.clearTimeout(espera);
            espera = window.setTimeout(listo, 3_000);
          } else {
            // Canal caído: al reconectarse vuelve a pasar por «listo» y refresca.
            delete document.documentElement.dataset.tiempoReal;
          }
        });
    })();

    const alVolver = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", alVolver);
    const respaldo = hayEnCurso ? window.setInterval(() => router.refresh(), 20_000) : undefined;

    return () => {
      activo = false;
      window.clearTimeout(espera);
      delete document.documentElement.dataset.tiempoReal;
      document.removeEventListener("visibilitychange", alVolver);
      if (respaldo) window.clearInterval(respaldo);
      supabase.removeChannel(canal);
    };
  }, [compradorId, hayEnCurso, router]);

  return null;
}
