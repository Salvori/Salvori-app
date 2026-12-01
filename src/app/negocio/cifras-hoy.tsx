import "server-only";
import { formatCOP } from "@/lib/formato";
import { createClient } from "@/lib/supabase/server";
import { fechaBogota, instanteActual } from "@/lib/tiempo";

/** Por confirmar, entregadas hoy y ventas hoy (hora de Colombia), debajo del nombre del negocio. */
export async function CifrasHoy({ negocioId }: { negocioId: string }) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("reservas_negocio", { negocio_id: negocioId });
  const hoy = fechaBogota(instanteActual());
  const reservas = (data ?? []) as { estado: string; solicitada_en: string; entregada_en?: string | null; precio_unitario: number; cantidad: number }[];
  const pendientes = reservas.filter((r) => r.estado === "solicitada").length;
  const entregadas = reservas.filter((r) => r.estado === "entregada" && fechaBogota(r.entregada_en ?? r.solicitada_en) === hoy);
  const ventas = entregadas.reduce((s, r) => s + r.precio_unitario * r.cantidad, 0);

  return (
    <div className="mt-3 grid grid-cols-3 gap-2 text-center" data-testid="cifras-hoy">
      <div className="rounded-2xl bg-card p-3 shadow-card">
        <p className="font-display text-2xl font-extrabold text-mandarina-texto">{pendientes}</p>
        <p className="text-xs text-muted-foreground">por confirmar</p>
      </div>
      <div className="rounded-2xl bg-card p-3 shadow-card">
        <p className="font-display text-2xl font-extrabold text-primary">{entregadas.length}</p>
        <p className="text-xs text-muted-foreground">entregadas hoy</p>
      </div>
      <div className="rounded-2xl bg-card p-3 shadow-card">
        <p className="font-display text-lg font-extrabold text-primary">{formatCOP(ventas)}</p>
        <p className="text-xs text-muted-foreground">ventas hoy</p>
      </div>
    </div>
  );
}
