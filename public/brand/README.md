# Logo y favicon de Salvori

Esta carpeta guarda la marca. **No se dibuja ni se genera**: Dicson copia los archivos originales del prototipo de Lovable.

| Archivo en el prototipo | Va en este repositorio |
|---|---|
| `src/assets/logo-principal.png` | `public/brand/logo-principal.png` |
| `public/favicon.svg` | `public/favicon.svg` |

`logo-principal.png` ya está (1 dic 2026: original de Dicson, recortado a 720 px de ancho con fondo transparente) y lo usa `src/components/marca.tsx`. Falta `favicon.svg`.

`simbolo.png` (1 dic 2026) es el círculo con la S recortado de ese mismo logo, con la S en crema. Es la fuente de los íconos del sitio: `node scripts/generar-iconos.mjs`.
