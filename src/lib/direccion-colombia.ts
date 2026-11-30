// Direcciones colombianas («Cl. 5 Nte. #6a116, Comuna 1, …, La Estación Conjunto Residencial») → textos de búsqueda.
// Reglas puras (sin red) para poder probarlas. El geocodificador prueba las variantes en orden, de la más precisa
// a la más general, siempre dentro de Popayán.

// Palabra completa también con tildes: `\b` de JavaScript no reconoce «ó» como letra.
const palabra = (alternativas: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternativas})\\.?(?![\\p{L}])`, "giu");

const ABREVIATURAS: Array<[RegExp, string]> = [
  [palabra("cl|cll|calle"), "Calle"],
  [palabra("cra|cr|kra|kr|carrera"), "Carrera"],
  [palabra("av|avda|avenida"), "Avenida"],
  [palabra("tv|trans|transv|transversal"), "Transversal"],
  [palabra("dg|diag|diagonal"), "Diagonal"],
  [palabra("nte|norte"), "Norte"],
  [palabra("br|barrio"), "Barrio"],
];

/** Partes que no ayudan a ubicar dentro de la ciudad (ya se busca solo en Popayán). */
const RUIDO = /^(popay[aá]n|cauca|colombia|comuna\s*\d+)$/i;
/** Una parte que es vía con número: «Calle 5 Norte # 6A-116». */
const VIA = /^(Calle|Carrera|Avenida|Transversal|Diagonal)\b/i;

function normalizarVia(texto: string): string {
  let t = texto;
  for (const [patron, reemplazo] of ABREVIATURAS) t = t.replace(patron, reemplazo);
  return t
    .replace(/(?<![\p{L}])(?:n[°º]|no\.)\s*(?=\d)/giu, "# ")
    .replace(/#\s*(\d+)\s*([a-z])?\s*-?\s*(\d+)?/i, (_m, a: string, letra = "", b?: string) =>
      // «#6a116» → «# 6A-116»: el número de placa más común en Colombia es «cruce-placa».
      `# ${a}${letra.toUpperCase()}${b ? `-${b}` : ""}`,
    )
    .replace(/\s+/g, " ")
    .trim();
}

export type VariantesDireccion = {
  /** Dirección completa normalizada, sin las partes de ruido. */
  completa: string;
  /** Solo la vía principal sin placa: «Calle 5 Norte». */
  via: string | null;
  /** Nombres de lugar (conjunto, edificio, barrio) que acompañan la dirección. */
  lugares: string[];
};

export function variantesDireccion(entrada: string): VariantesDireccion {
  const partes = entrada
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p && !RUIDO.test(p));
  const normalizadas = partes.map(normalizarVia);
  const indiceVia = normalizadas.findIndex((p) => VIA.test(p));
  const viaCompleta = indiceVia >= 0 ? normalizadas[indiceVia] : null;
  const via = viaCompleta ? viaCompleta.split("#")[0].trim() || null : null;
  const lugares = normalizadas.filter((_, i) => i !== indiceVia);
  const completa = [viaCompleta, ...lugares].filter(Boolean).join(", ") || entrada.trim();
  return { completa, via: via && via !== viaCompleta ? via : null, lugares };
}

/** Textos a buscar, en orden y sin repetir: dirección completa → vía con placa → vía sola → cada lugar. */
export function consultasDireccion(entrada: string): string[] {
  const v = variantesDireccion(entrada);
  const viaConPlaca = v.completa.split(",")[0];
  const lista = [v.completa, viaConPlaca, v.via, ...v.lugares].filter((t): t is string => Boolean(t && t.length >= 3));
  return [...new Set(lista)].slice(0, 4);
}
