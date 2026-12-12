"use client";

import imageCompression from "browser-image-compression";
import { useActionState, useId, useRef, useState } from "react";
import { Camera, Pencil } from "lucide-react";
import { AjustarFoto } from "@/components/ajustar-foto";
import { createClient } from "@/lib/supabase/client";
import { formatCOP } from "@/lib/formato";
import { descuento } from "@/lib/ofertas";
import { editarOfertaAdmin, type EstadoAdmin } from "../../acciones";

const campo = "w-full rounded-xl border bg-background px-3 py-2.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";

export type DatosEdicion = {
  ofertaId: string;
  negocioId: string;
  titulo: string;
  contenido: string;
  foto: { ruta: string; vista: string };
  precioHabitual: number;
  precioFinal: number;
};

/** Botón «Editar» del admin: título, descripción, foto y precios de una oferta (vigente o ya cerrada). */
export function EditarOferta({ datos }: { datos: DatosEdicion }) {
  const [estado, accion, enviando] = useActionState<EstadoAdmin, FormData>(editarOfertaAdmin, null);
  // Estado de la acción cuando se abrió el formulario (undefined = cerrado). Si llega un «ok»
  // nuevo, el formulario se cierra solo y queda el aviso junto al botón.
  const [abiertoCon, setAbiertoCon] = useState<EstadoAdmin | undefined>(undefined);
  const abierto = abiertoCon !== undefined && !(estado?.ok && estado !== abiertoCon);
  const setAbierto = (si: boolean) => setAbiertoCon(si ? estado : undefined);
  const [foto, setFoto] = useState(datos.foto);
  const [porAjustar, setPorAjustar] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const [habitual, setHabitual] = useState(String(datos.precioHabitual));
  const [final, setFinal] = useState(String(datos.precioFinal));
  const entrada = useRef<HTMLInputElement>(null);
  const idEntrada = useId();

  if (!abierto) {
    return (
      <>
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-primary px-4 py-2 text-sm font-bold text-primary"
        >
          <Pencil className="size-4" aria-hidden /> Editar
        </button>
        {estado?.ok && abiertoCon !== estado && (
          <p className="mt-2 rounded-xl bg-secondary px-3 py-2 text-sm font-semibold text-secondary-foreground" role="status">
            {estado.ok}
          </p>
        )}
      </>
    );
  }

  function elegirFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;
    setErrorFoto(null);
    if (porAjustar) URL.revokeObjectURL(porAjustar);
    setPorAjustar(URL.createObjectURL(archivo));
  }

  async function subirRecorte(recorte: Blob) {
    setErrorFoto(null);
    setSubiendo(true);
    try {
      const comprimida = await imageCompression(new File([recorte], "foto.jpg", { type: recorte.type || "image/jpeg" }), {
        maxSizeMB: 0.4,
        maxWidthOrHeight: 1280,
        fileType: "image/webp",
        useWebWorker: true,
      });
      const ruta = `${datos.negocioId}/${crypto.randomUUID()}.webp`;
      const { error } = await createClient().storage.from("ofertas").upload(ruta, comprimida, { contentType: "image/webp", upsert: false });
      if (error) throw error;
      setFoto({ ruta, vista: URL.createObjectURL(comprimida) });
      if (porAjustar) URL.revokeObjectURL(porAjustar);
      setPorAjustar(null);
    } catch {
      setErrorFoto("No pudimos subir la foto. Intenta con otra o revisa tu conexión.");
    } finally {
      setSubiendo(false);
    }
  }

  const h = Number(habitual);
  const f = Number(final);
  const pct = h > 0 && f > 0 && f < h ? descuento(f, h) : null;

  return (
    <form
      action={accion}
      className="mt-3 flex flex-col gap-3 rounded-xl bg-secondary/50 p-3"
      aria-label={`Editar ${datos.titulo}`}
    >
      <input type="hidden" name="ofertaId" value={datos.ofertaId} />
      <input type="hidden" name="negocioId" value={datos.negocioId} />
      <input type="hidden" name="foto" value={foto.ruta} />

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Foto</span>
        {porAjustar ? (
          <AjustarFoto
            src={porAjustar}
            onUsar={subirRecorte}
            onElegirOtra={() => {
              URL.revokeObjectURL(porAjustar);
              setPorAjustar(null);
              entrada.current?.click();
            }}
            ocupado={subiendo}
          />
        ) : (
          <div className="flex items-center gap-3">
            <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:) o del bucket */}
              <img src={foto.vista} alt="Foto actual de la oferta" className="absolute inset-0 size-full object-cover" />
            </div>
            <label htmlFor={idEntrada} className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-primary underline underline-offset-4">
              <Camera className="size-4" aria-hidden /> Cambiar foto
            </label>
          </div>
        )}
        <input ref={entrada} id={idEntrada} type="file" accept="image/*" className="sr-only" onChange={elegirFoto} data-testid="foto-admin" />
        {errorFoto && <p className="text-sm font-semibold text-destructive">{errorFoto}</p>}
      </div>

      <label className="flex flex-col gap-1 text-sm font-semibold">
        Nombre de la oferta
        <input name="titulo" required minLength={3} maxLength={80} defaultValue={datos.titulo} className={campo} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Qué recibe el comprador
        <textarea name="contenido" required minLength={5} maxLength={500} rows={3} defaultValue={datos.contenido} className={campo} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Precio Salvori
          <input
            name="precioFinal"
            type="number"
            required
            min={100}
            step={100}
            inputMode="numeric"
            value={final}
            onChange={(e) => setFinal(e.target.value)}
            className={campo}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Valor real
          <input
            name="precioHabitual"
            type="number"
            required
            min={500}
            step={100}
            inputMode="numeric"
            value={habitual}
            onChange={(e) => setHabitual(e.target.value)}
            className={campo}
          />
        </label>
      </div>
      <p className="text-sm text-muted-foreground">
        {pct !== null ? (
          <>
            {formatCOP(f)} en vez de {formatCOP(h)} · <strong className="text-accent">−{pct} %</strong>. Las reservas ya hechas conservan su precio.
          </>
        ) : (
          "El precio Salvori debe ser menor que el valor real."
        )}
      </p>

      {estado?.error && (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive" role="alert">
          {estado.error}
        </p>
      )}
      <div className="flex items-center gap-4">
        <button
          disabled={enviando || subiendo || porAjustar !== null || pct === null}
          className="rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
        >
          {enviando ? "Guardando…" : "Guardar cambios"}
        </button>
        <button type="button" onClick={() => setAbierto(false)} className="text-sm font-semibold text-muted-foreground underline underline-offset-4">
          Cancelar
        </button>
      </div>
    </form>
  );
}
