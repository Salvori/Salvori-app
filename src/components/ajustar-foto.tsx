"use client";

import { useState } from "react";
import Cropper from "react-easy-crop";
import { ImagePlus, RotateCcw, RotateCw, Check } from "lucide-react";
import { PROPORCION_FOTO, recortarFoto, type Area } from "@/lib/recortar-foto";

const foco = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const deslizador = `h-10 w-full cursor-pointer accent-primary ${foco}`;

/**
 * Paso de ajuste antes de subir una foto: encuadre (arrastrar), zoom (deslizador o pellizco),
 * giro de 90°, brillo y contraste. Entrega el recorte como Blob JPEG con la proporción de las tarjetas.
 */
export function AjustarFoto({
  src,
  aspecto = PROPORCION_FOTO,
  onUsar,
  onElegirOtra,
  ocupado = false,
}: {
  /** URL (normalmente `URL.createObjectURL`) de la foto elegida. */
  src: string;
  aspecto?: number;
  onUsar: (recorte: Blob) => void | Promise<void>;
  onElegirOtra: () => void;
  ocupado?: boolean;
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotacion, setRotacion] = useState(0);
  const [brillo, setBrillo] = useState(1);
  const [contraste, setContraste] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function restablecer() {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotacion(0);
    setBrillo(1);
    setContraste(1);
  }

  async function usar() {
    if (!area) return;
    setError(null);
    setProcesando(true);
    try {
      const recorte = await recortarFoto(src, area, { rotacion, brillo, contraste });
      await onUsar(recorte);
    } catch {
      setError("No pudimos preparar la foto. Intenta de nuevo o elige otra.");
    } finally {
      setProcesando(false);
    }
  }

  const bloqueado = procesando || ocupado;

  return (
    <div role="group" aria-label="Ajustar la foto" className="flex flex-col gap-4">
      <div className="relative h-[min(80vw,24rem)] w-full overflow-hidden rounded-2xl bg-foreground">
        <Cropper
          image={src}
          crop={crop}
          zoom={zoom}
          rotation={rotacion}
          aspect={aspecto}
          minZoom={1}
          maxZoom={4}
          showGrid
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={(_, pixeles) => setArea(pixeles)}
          style={{ mediaStyle: { filter: `brightness(${brillo}) contrast(${contraste})` } }}
          mediaProps={{ alt: "Foto por ajustar" }}
          cropperProps={{ "aria-label": "Encuadre de la foto: arrastra para moverla o usa las flechas del teclado" }}
        />
      </div>
      <p className="-mt-2 text-sm text-muted-foreground">Arrastra para encuadrar. Pellizca o usa el control para acercar.</p>

      <label className="flex flex-col gap-1 text-sm font-semibold">
        Zoom
        <input
          type="range"
          min={1}
          max={4}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className={deslizador}
          aria-valuetext={`${Math.round(zoom * 100)} %`}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Brillo
          <input
            type="range"
            min={0.6}
            max={1.4}
            step={0.01}
            value={brillo}
            onChange={(e) => setBrillo(Number(e.target.value))}
            className={deslizador}
            aria-valuetext={`${Math.round(brillo * 100)} %`}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Contraste
          <input
            type="range"
            min={0.6}
            max={1.4}
            step={0.01}
            value={contraste}
            onChange={(e) => setContraste(Number(e.target.value))}
            className={deslizador}
            aria-valuetext={`${Math.round(contraste * 100)} %`}
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setRotacion((r) => (r + 90) % 360)}
          className={`flex min-h-11 items-center justify-center gap-2 rounded-full border bg-card px-4 font-bold ${foco}`}
        >
          <RotateCw className="size-4" aria-hidden /> Girar 90°
        </button>
        <button
          type="button"
          onClick={restablecer}
          className={`flex min-h-11 items-center justify-center gap-2 rounded-full border bg-card px-4 font-bold ${foco}`}
        >
          <RotateCcw className="size-4" aria-hidden /> Restablecer
        </button>
      </div>

      {error && (
        <p className="text-sm font-semibold text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-3 min-[360px]:flex-row-reverse">
        <button
          type="button"
          onClick={usar}
          disabled={!area || bloqueado}
          className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 font-display text-lg font-bold text-primary-foreground disabled:opacity-40 ${foco}`}
        >
          <Check className="size-5" aria-hidden /> {bloqueado ? "Subiendo…" : "Usar esta foto"}
        </button>
        <button
          type="button"
          onClick={onElegirOtra}
          disabled={bloqueado}
          className={`flex min-h-12 items-center justify-center gap-2 rounded-full border px-4 font-bold disabled:opacity-40 ${foco}`}
        >
          <ImagePlus className="size-4" aria-hidden /> Elegir otra
        </button>
      </div>
    </div>
  );
}
