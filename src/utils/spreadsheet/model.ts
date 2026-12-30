/**
 * The spreadsheet editor's data model. Plain JSON so it can be autosaved to
 * IndexedDB and undone by keeping whole snapshots (every edit makes a new
 * object; untouched parts are shared).
 */

export type HAlign = "left" | "center" | "right";
export type VAlign = "top" | "middle" | "bottom";
export type NumberFormat =
  | "auto"
  | "number"
  | "currency"
  /** Excel's Accounting: symbol on the left, negatives in brackets, zero as "-". With currency "" it's the Comma style. */
  | "accounting"
  | "percent"
  /** Short date, 26 Sep 2026. */
  | "date"
  /** Long date, Saturday, 26 September 2026. */
  | "longdate"
  | "time"
  | "fraction"
  | "scientific"
  | "text";

export type BorderLine = "thin" | "medium" | "thick" | "dashed" | "dotted" | "double";
export interface BorderSide {
  style: BorderLine;
  /** "#rrggbb"; black when left out. */
  color?: string;
}
export interface Borders {
  top?: BorderSide;
  right?: BorderSide;
  bottom?: BorderSide;
  left?: BorderSide;
}

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  /** Text colour, "#rrggbb". */
  color?: string;
  /** Fill colour, "#rrggbb". */
  fill?: string;
  fontSize?: number;
  /** Font family name, e.g. "Arial"; the default (Calibri) when left out. */
  fontFamily?: string;
  align?: HAlign;
  valign?: VAlign;
  wrap?: boolean;
  /** Indent steps from the aligned edge (Excel's Increase Indent), 1–15. */
  indent?: number;
  /** Text rotation in degrees: 45 / 90 counterclockwise, -45 / -90 clockwise. */
  rotate?: number;
  borders?: Borders;
  format?: NumberFormat;
  /** Decimal places for number / currency / percent. */
  decimals?: number;
  /** Currency symbol for the currency format. */
  currency?: string;
}

export interface Cell {
  /** What the user typed: a value, or a formula starting with "=". */
  raw: string;
  style?: CellStyle;
  /** A link (Insert → Link, Ctrl+K): https, mailto or tel. */
  link?: string;
}

export interface Sheet {
  id: string;
  name: string;
  /** Keyed "row:col", zero-based. */
  cells: Record<string, Cell>;
  colWidths: Record<number, number>;
  rowHeights: Record<number, number>;
  /** Pictures anchored to a cell, keyed like cells, as data URLs. */
  images: Record<string, string>;
  frozenRows: number;
  frozenCols: number;
  /** Merged areas; the top-left cell holds the value. */
  merges?: Range[];
  /** AutoFilter: the rows of `range` (below its header row) whose column value is in `hidden[col]` are hidden. */
  filter?: SheetFilter;
  /** Conditional formatting rules, applied in order. */
  conditional?: ConditionalRule[];
  /** Cell notes (Review → New Note), keyed like cells. */
  notes?: Record<string, string>;
  /** Print area (Page Layout); the used range when left out. */
  printArea?: Range;
  /** Rows and columns hidden with Hide (Ctrl+9 / Ctrl+0). */
  rowsHidden?: number[];
  colsHidden?: number[];
}

export interface SheetFilter {
  /** Header row first. */
  range: Range;
  /** Column index → the shown texts that are hidden. */
  hidden: Record<number, string[]>;
}

export type ConditionKind = "greater" | "less" | "between" | "equal" | "contains" | "duplicate" | "blank" | "notBlank";
export interface ConditionalRule {
  id: string;
  range: Range;
  kind: ConditionKind;
  /** The compared value(s), as typed. */
  value?: string;
  value2?: string;
  style: Pick<CellStyle, "fill" | "color" | "bold">;
}

export interface Book {
  sheets: Sheet[];
  /** The Google Sheet this workbook was last saved to (Data → Save to Google Sheets). */
  google?: { fileId: string; name: string; url?: string; syncedAt: string };
}

// Excel's defaults: 8.43 characters wide (64 px), 15 pt high (20 px).
export const DEFAULT_COL_WIDTH = 64;
export const DEFAULT_ROW_HEIGHT = 20;
export const IMAGE_ROW_HEIGHT = 96;
export const MIN_ROWS = 100;
export const MIN_COLS = 26;

export const key = (r: number, c: number) => `${r}:${c}`;

/** The merged area a cell is in, if any. */
export function mergeAt(sheet: Sheet, r: number, c: number): Range | undefined {
  return sheet.merges?.find((m) => r >= m.r1 && r <= m.r2 && c >= m.c1 && c <= m.c2);
}

export function parseKey(k: string): [number, number] {
  const i = k.indexOf(":");
  return [Number(k.slice(0, i)), Number(k.slice(i + 1))];
}

/** 0 → A, 25 → Z, 26 → AA. */
export function colLabel(index: number): string {
  let label = "";
  let n = index;
  do {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return label;
}

/** "AA" → 26. */
export function colIndex(label: string): number {
  let n = 0;
  for (const ch of label.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export const cellName = (r: number, c: number) => `${colLabel(c)}${r + 1}`;

/** "B12" → [11, 1]; null if it isn't a cell address. */
export function parseCellName(name: string): [number, number] | null {
  const m = /^\$?([A-Za-z]{1,3})\$?(\d+)$/.exec(name.trim());
  if (!m) return null;
  return [Number(m[2]) - 1, colIndex(m[1])];
}

export interface Range {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

export function normRange(a: { r: number; c: number }, b: { r: number; c: number }): Range {
  return { r1: Math.min(a.r, b.r), c1: Math.min(a.c, b.c), r2: Math.max(a.r, b.r), c2: Math.max(a.c, b.c) };
}

export function rangeName(r: Range): string {
  const a = cellName(r.r1, r.c1);
  return r.r1 === r.r2 && r.c1 === r.c2 ? a : `${a}:${cellName(r.r2, r.c2)}`;
}

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}

export function emptySheet(name: string): Sheet {
  return { id: newId(), name, cells: {}, colWidths: {}, rowHeights: {}, images: {}, frozenRows: 0, frozenCols: 0 };
}

export function emptyBook(): Book {
  return { sheets: [emptySheet("Sheet1")] };
}

/** Last used row / column (cells with content, a style, or a picture). -1 when empty. */
export function extent(sheet: Sheet): { rows: number; cols: number } {
  let rows = -1;
  let cols = -1;
  for (const k of Object.keys(sheet.cells)) {
    const [r, c] = parseKey(k);
    if (r > rows) rows = r;
    if (c > cols) cols = c;
  }
  for (const k of Object.keys(sheet.images)) {
    const [r, c] = parseKey(k);
    if (r > rows) rows = r;
    if (c > cols) cols = c;
  }
  return { rows, cols };
}

export function uniqueSheetName(book: Book, base: string): string {
  const names = new Set(book.sheets.map((s) => s.name.toLowerCase()));
  if (!names.has(base.toLowerCase())) return base;
  let i = 2;
  while (names.has(`${base} ${i}`.toLowerCase())) i++;
  return `${base} ${i}`;
}

export function rowHeight(sheet: Sheet, r: number): number {
  return sheet.rowHeights[r] ?? DEFAULT_ROW_HEIGHT;
}

export function colWidth(sheet: Sheet, c: number): number {
  return sheet.colWidths[c] ?? DEFAULT_COL_WIDTH;
}
