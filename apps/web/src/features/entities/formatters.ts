const MONTHS_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

/**
 * Formatea una fecha ISO `YYYY-MM-DD` como `18 dic 2026` sin usar la zona horaria
 * local ni el reloj del sistema. Si la entrada no tiene el formato esperado, la
 * devuelve sin cambios.
 */
export function formatIsoDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match === null) return value;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) return value;
  const month = MONTHS_ES[monthIndex];
  if (month === undefined) return value;
  return `${day} ${month} ${year}`;
}

/** Número decimal con coma española y un número fijo de decimales. */
export function formatDecimal(value: number, digits = 2): string {
  return value.toFixed(digits).replace(".", ",");
}

/**
 * Peso individual con hasta 4 decimales significativos y mínimo 2 decimales:
 * `0.4 → 0,40`, `0.85 → 0,85`, `0.0995 → 0,0995`.
 */
export function formatWeight(value: number): string {
  const fixed = value.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  const [integerPart, fractionPart = ""] = fixed.split(".");
  const padded = fractionPart.padEnd(2, "0");
  return `${integerPart},${padded}`;
}

/** Entero con separador de miles español (punto): `5000 → 5.000`. */
export function formatInteger(value: number): string {
  return String(Math.trunc(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Acorta un hash o identificador largo para mostrarlo en UI. */
export function shortenHash(hash: string, visibleChars = 12): string {
  if (hash.length <= visibleChars) return hash;
  return `${hash.slice(0, visibleChars)}…`;
}

/** Rango de banda: `0`, `1–19`, etc. */
export function formatBandRange(min: number, max: number): string {
  if (min === max) return String(min);
  return `${min}–${max}`;
}
