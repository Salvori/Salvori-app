/** Recorte de fotos en el navegador: rota, recorta y aplica brillo y contraste en un canvas. */

export type Area = { x: number; y: number; width: number; height: number };

/** Proporción con que se muestran las fotos de las ofertas (tarjeta y ficha en celular). */
export const PROPORCION_FOTO = 4 / 3;

/** Lado mayor máximo del recorte; después `browser-image-compression` lo deja en 1280. */
export const LADO_MAXIMO = 1600;

/** Tamaño de la caja que ocupa una imagen girada `grados` (múltiplos de 90 o cualquier ángulo). */
export function tamanoRotado(ancho: number, alto: number, grados: number) {
  const rad = (grados * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return { ancho: Math.round(ancho * cos + alto * sin), alto: Math.round(ancho * sin + alto * cos) };
}

/** Escala para que el lado mayor no pase de `maximo` (nunca agranda). */
export function escalaSalida(ancho: number, alto: number, maximo = LADO_MAXIMO): number {
  const mayor = Math.max(ancho, alto);
  return mayor > maximo ? maximo / mayor : 1;
}

/** Brillo y luego contraste, igual que el filtro CSS `brightness(b) contrast(c)`. */
export function ajustarCanal(valor: number, brillo: number, contraste: number): number {
  const v = (valor * brillo - 127.5) * contraste + 127.5;
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function cargarImagen(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo leer la imagen"));
    img.src = url;
  });
}

/** Devuelve el recorte como JPEG. `area` viene en píxeles de la imagen ya girada (react-easy-crop). */
export async function recortarFoto(
  url: string,
  area: Area,
  { rotacion = 0, brillo = 1, contraste = 1 }: { rotacion?: number; brillo?: number; contraste?: number } = {},
): Promise<Blob> {
  const img = await cargarImagen(url);
  const caja = tamanoRotado(img.naturalWidth, img.naturalHeight, rotacion);

  // 1. Imagen completa girada.
  const girada = document.createElement("canvas");
  girada.width = caja.ancho;
  girada.height = caja.alto;
  const g = girada.getContext("2d");
  if (!g) throw new Error("Canvas no disponible");
  g.translate(caja.ancho / 2, caja.alto / 2);
  g.rotate((rotacion * Math.PI) / 180);
  g.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

  // 2. Recorte, reducido si es muy grande.
  const escala = escalaSalida(area.width, area.height);
  const salida = document.createElement("canvas");
  salida.width = Math.max(1, Math.round(area.width * escala));
  salida.height = Math.max(1, Math.round(area.height * escala));
  const s = salida.getContext("2d");
  if (!s) throw new Error("Canvas no disponible");
  s.imageSmoothingQuality = "high";
  s.drawImage(girada, area.x, area.y, area.width, area.height, 0, 0, salida.width, salida.height);

  // 3. Brillo y contraste píxel a píxel (ctx.filter no existe en todos los Safari).
  if (brillo !== 1 || contraste !== 1) {
    const datos = s.getImageData(0, 0, salida.width, salida.height);
    const p = datos.data;
    for (let i = 0; i < p.length; i += 4) {
      p[i] = ajustarCanal(p[i], brillo, contraste);
      p[i + 1] = ajustarCanal(p[i + 1], brillo, contraste);
      p[i + 2] = ajustarCanal(p[i + 2], brillo, contraste);
    }
    s.putImageData(datos, 0, 0);
  }

  return new Promise((resolve, reject) =>
    salida.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo generar la foto"))), "image/jpeg", 0.92),
  );
}
