"use client";

import { useEffect, useState } from "react";

/** Aviso tras eliminar la cuenta (/?cuenta=eliminada). Lee la URL en el navegador para no volver dinámica la portada. */
export function AvisoCuentaEliminada() {
  const [ver, setVer] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("cuenta") !== "eliminada") return;
    setVer(true); // eslint-disable-line react-hooks/set-state-in-effect -- la URL solo existe en el navegador
    url.searchParams.delete("cuenta");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, []);
  if (!ver) return null;
  return (
    <div className="mx-auto mt-2 w-full max-w-5xl px-5" role="status">
      <div className="flex items-start justify-between gap-3 rounded-2xl bg-secondary px-4 py-3 text-secondary-foreground">
        <p>
          <strong>Eliminamos tu cuenta.</strong> Borramos tus datos personales. Gracias por aprovechar lo bueno con nosotros.
        </p>
        <button type="button" onClick={() => setVer(false)} className="text-sm font-semibold underline underline-offset-4">
          Cerrar
        </button>
      </div>
    </div>
  );
}
