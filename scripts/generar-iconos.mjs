// Genera los íconos del sitio (pestaña, Apple, manifiesto) con sharp.
//   node scripts/generar-iconos.mjs
// Fuente, en este orden: public/favicon.svg (original del prototipo), public/brand/simbolo.png
// (el círculo con la S recortado del logo oficial, con la S en crema) o, si no hay ninguno,
// un monograma provisional. No se redibuja nada a mano: basta con volver a correr el script.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const BOSQUE = "#174C3C";
const CREMA = "#F8F5EA";
const MANDARINA = "#F57A35";

const PROVISIONAL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="${BOSQUE}"/>
  <path d="M338 168c-22-34-62-48-104-40-44 8-72 40-62 78 10 40 72 50 108 66 38 17 56 44 44 80-12 38-56 56-100 48-36-6-60-26-74-50"
        fill="none" stroke="${CREMA}" stroke-width="62" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="372" cy="122" r="30" fill="${MANDARINA}"/>
</svg>
`;

const rutaFavicon = join(raiz, "public", "favicon.svg");
const rutaSimbolo = join(raiz, "public", "brand", "simbolo.png");
const conSvg = existsSync(rutaFavicon);
const conSimbolo = !conSvg && existsSync(rutaSimbolo);
const svg = conSvg ? readFileSync(rutaFavicon) : conSimbolo ? null : Buffer.from(PROVISIONAL);
const fuente = svg ?? readFileSync(rutaSimbolo);
console.log(conSvg ? "Fuente: public/favicon.svg" : conSimbolo ? "Fuente: public/brand/simbolo.png" : "Fuente: monograma provisional");
// Con el símbolo circular, Apple y «maskable» van sobre Crema: sobre Bosque el círculo se perdería.
const FONDO_SOLIDO = conSimbolo ? CREMA : BOSQUE;

const png = (lado, fondo) =>
  sharp(fuente, svg ? { density: 384 } : {})
    .resize(lado, lado, { fit: "contain", background: fondo ?? { r: 0, g: 0, b: 0, alpha: 0 } })
    .flatten(fondo ? { background: fondo } : false)
    .png()
    .toBuffer();

/** ICO con un PNG embebido (válido en todos los navegadores actuales). */
function ico(datosPng, lado) {
  const cab = Buffer.alloc(22);
  cab.writeUInt16LE(0, 0);
  cab.writeUInt16LE(1, 2);
  cab.writeUInt16LE(1, 4);
  cab.writeUInt8(lado, 6);
  cab.writeUInt8(lado, 7);
  cab.writeUInt16LE(1, 10);
  cab.writeUInt16LE(32, 12);
  cab.writeUInt32LE(datosPng.length, 14);
  cab.writeUInt32LE(22, 18);
  return Buffer.concat([cab, datosPng]);
}

const app = join(raiz, "src", "app");
const iconos = join(raiz, "public", "icons");
mkdirSync(iconos, { recursive: true });

if (svg) {
  writeFileSync(join(app, "icon.svg"), svg);
  rmSync(join(app, "icon.png"), { force: true });
} else {
  writeFileSync(join(app, "icon.png"), await png(512));
  rmSync(join(app, "icon.svg"), { force: true });
}
writeFileSync(join(app, "favicon.ico"), ico(await png(32), 32));
// Apple no respeta transparencias: fondo sólido, con margen para que el círculo respire.
writeFileSync(
  join(app, "apple-icon.png"),
  await sharp({ create: { width: 180, height: 180, channels: 4, background: FONDO_SOLIDO } })
    .composite([{ input: await png(conSimbolo ? 150 : 180), gravity: "center" }])
    .flatten({ background: FONDO_SOLIDO })
    .png()
    .toBuffer(),
);
writeFileSync(join(iconos, "icon-192.png"), await png(192));
writeFileSync(join(iconos, "icon-512.png"), await png(512));
// «maskable»: el sistema recorta en círculo; el dibujo queda dentro de la zona segura (80 %).
const interior = await png(410);
writeFileSync(
  join(iconos, "icon-maskable-512.png"),
  await sharp({ create: { width: 512, height: 512, channels: 4, background: FONDO_SOLIDO } })
    .composite([{ input: interior, gravity: "center" }])
    .png()
    .toBuffer(),
);
console.log(`Listo: src/app/${svg ? "icon.svg" : "icon.png"}, favicon.ico, apple-icon.png y public/icons/*.png`);
