import { FormulaError, formatGeneral, type Scalar } from "./formula";
import type { CellStyle } from "./model";

/** Excel serial date (days since 1899-12-30) → Date. */
export function serialToDate(serial: number): Date {
  const ms = Math.round((serial - 25569) * 86400000);
  const d = new Date(ms);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes());
}

const grouped = (v: number, dec: number) => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });

/** The closest fraction with a one-digit denominator (Excel's "# ?/?"), e.g. 1.25 → "1 1/4". */
export function toFraction(v: number): string {
  const sign = v < 0 ? "-" : "";
  const a = Math.abs(v);
  const whole = Math.floor(a);
  const frac = a - whole;
  let best = { n: 0, d: 1, err: frac };
  for (let d = 2; d <= 9; d++) {
    const n = Math.round(frac * d);
    const err = Math.abs(frac - n / d);
    if (err < best.err - 1e-12) best = { n, d, err };
  }
  if (best.n === 0) return `${sign}${whole}`;
  if (best.n === best.d) return `${sign}${whole + 1}`;
  return `${sign}${whole ? `${whole} ` : ""}${best.n}/${best.d}`;
}

/** Excel's scientific notation: 12345 → "1.23E+04". */
export function toScientific(v: number, dec = 2): string {
  const [m, e] = v.toExponential(dec).toUpperCase().split("E");
  const n = Number(e);
  return `${m}E${n < 0 ? "-" : "+"}${String(Math.abs(n)).padStart(2, "0")}`;
}

/** A serial's time of day, "2:05:09 PM". */
export function toTime(v: number): string {
  const secs = Math.round((((v % 1) + 1) % 1) * 86400) % 86400;
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const sec = secs % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** How a computed value is shown in its cell, given the cell's format. */
export function displayValue(v: Scalar, style?: CellStyle): string {
  if (v === null) return "";
  if (v instanceof FormulaError) return v.code;
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "string") return v;
  const fmt = style?.format ?? "auto";
  const dec = style?.decimals;
  switch (fmt) {
    case "number":
      return v.toLocaleString("en-US", { minimumFractionDigits: dec ?? 2, maximumFractionDigits: dec ?? 2 });
    case "currency": {
      const sym = style?.currency ?? "₦";
      const s = grouped(v, dec ?? 2);
      return v < 0 ? `-${sym}${s}` : `${sym}${s}`;
    }
    case "accounting": {
      const sym = style?.currency ?? "₦";
      const lead = sym ? `${sym} ` : "";
      if (Math.abs(v) < 0.5 * 10 ** -(dec ?? 2)) return `${lead}-`;
      const s = grouped(v, dec ?? 2);
      return v < 0 ? `${lead}(${s})` : `${lead}${s}`;
    }
    case "percent":
      return `${(v * 100).toFixed(dec ?? 2)}%`;
    case "date":
      return serialToDate(v).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    case "longdate":
      return serialToDate(v).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    case "time":
      return toTime(v);
    case "fraction":
      return toFraction(v);
    case "scientific":
      return toScientific(v, dec ?? 2);
    default:
      if (dec !== undefined) return v.toFixed(dec);
      return formatGeneral(v);
  }
}

/** Whether a value lines up on the right by default (numbers), like Excel. */
export const isNumeric = (v: Scalar) => typeof v === "number";
