// Formatos de Colombia: COP sin decimales («$ 12.000»). Horas para leer en 12 h
// («3 pm», «7:30 am»). Los <input type="time"> usan «HH:mm» por dentro y el celular los muestra en su formato.
const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

export function formatCOP(valor: number): string {
  // Intl usa espacio duro entre «$» y la cifra; lo dejamos como espacio normal.
  return cop.format(valor).replace(/ /g, " ");
}

const hora = new Intl.DateTimeFormat("es-CO", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Bogota",
});

/** «HH:mm» en 24 h, hora de Colombia: valor de los campos <input type="time">. */
export function horaInput(fecha: Date | string): string {
  return hora.format(typeof fecha === "string" ? new Date(fecha) : fecha);
}

/** «15:00» → «3 pm»; «07:30» → «7:30 am». Espacio duro para que no se parta. */
export function hora12(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h)) return hhmm;
  const sufijo = h < 12 ? "am" : "pm";
  const h12 = h % 12 || 12;
  return `${m ? `${h12}:${String(m).padStart(2, "0")}` : h12} ${sufijo}`;
}

/** Hora para mostrar, en 12 h y hora de Colombia: «3 pm», «5:30 pm». */
export function formatHora(fecha: Date | string): string {
  return hora12(horaInput(fecha));
}

/** Fecha corta en hora de Colombia: «12 dic». */
export function formatFecha(fecha: Date | string): string {
  const partes = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "America/Bogota" }).formatToParts(new Date(fecha));
  const parte = (tipo: string) => partes.find((x) => x.type === tipo)?.value ?? "";
  return `${parte("day")} ${parte("month").replace(".", "")}`;
}
