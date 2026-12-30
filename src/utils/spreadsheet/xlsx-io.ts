// The web's utils/spreadsheet/xlsx-io on the phone: .xlsx / .xls / .csv to a Book and back.
// The same reader (values, formulas, styles, sizes, frozen panes, pictures) and writer, except that
// pictures aren't written back into a saved .xlsx (that needs a browser canvas).

import { DOMParser, type Element as XmlElement, type Document as XmlDocument } from "@xmldom/xmldom";
import * as XLSX from "xlsx";
import JSZip from "jszip";
import { createEvaluator, isFormula, literalValue, type Scalar } from "./formula";
import { displayValue } from "./format";
import {
  DEFAULT_COL_WIDTH,
  DEFAULT_ROW_HEIGHT,
  IMAGE_ROW_HEIGHT,
  cellName,
  colLabel,
  emptySheet,
  extent,
  key,
  parseCellName,
  type Book,
  type BorderLine,
  type Borders,
  type Cell,
  type CellStyle,
  type NumberFormat,
  type Range,
  type Sheet,
} from "./model";

/* ================================================================ READ == */

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
  svg: "image/svg+xml",
};

const REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

function resolvePart(from: string, target: string): string {
  if (target.startsWith("/")) return target.slice(1);
  const parts = from.split("/").slice(0, -1);
  for (const seg of target.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg !== ".") parts.push(seg);
  }
  return parts.join("/");
}

const relsPathFor = (part: string) => {
  const i = part.lastIndexOf("/");
  return `${part.slice(0, i)}/_rels/${part.slice(i + 1)}.rels`;
};

const SAFE_LINK = /^(https?:\/\/|mailto:|tel:)/i;
type Element = XmlElement;
const xml = (s: string) => new DOMParser().parseFromString(s, "text/xml");
const tags = (el: Element | XmlDocument, name: string) => Array.from(el.getElementsByTagNameNS("*", name));
/** An element's child elements (xmldom has no .children). */
const kids = (el: Element) => Array.from(el.childNodes).filter((n): n is Element => n.nodeType === 1);
const attrR = (el: Element | undefined, name: string) => el?.getAttributeNS(REL_NS, name) ?? el?.getAttribute(`r:${name}`) ?? null;

async function readRels(zip: JSZip, part: string): Promise<Map<string, string>> {
  const s = await zip.file(relsPathFor(part))?.async("string");
  const map = new Map<string, string>();
  if (!s) return map;
  for (const rel of tags(xml(s), "Relationship")) {
    const id = rel.getAttribute("Id");
    const target = rel.getAttribute("Target");
    if (id && target && rel.getAttribute("TargetMode") !== "External") map.set(id, resolvePart(part, target));
  }
  return map;
}

function argbToHex(el: Element | undefined): string | undefined {
  const rgb = el?.getAttribute("rgb");
  if (!rgb || rgb.length < 6) return undefined;
  return `#${rgb.slice(-6).toLowerCase()}`;
}

export function formatFromCode(id: number, code: string | undefined): Pick<CellStyle, "format" | "decimals" | "currency"> {
  const builtin: Record<number, Pick<CellStyle, "format" | "decimals" | "currency">> = {
    1: { format: "number", decimals: 0 },
    2: { format: "number", decimals: 2 },
    3: { format: "number", decimals: 0 },
    4: { format: "number", decimals: 2 },
    9: { format: "percent", decimals: 0 },
    10: { format: "percent", decimals: 2 },
    11: { format: "scientific", decimals: 2 },
    12: { format: "fraction" },
    13: { format: "fraction" },
    41: { format: "accounting", decimals: 0, currency: "" },
    43: { format: "accounting", decimals: 2, currency: "" },
    49: { format: "text" },
  };
  if (builtin[id]) return builtin[id];
  if ((id >= 18 && id <= 21) || (id >= 45 && id <= 47)) return { format: "time" };
  if (id >= 14 && id <= 22) return { format: "date" };
  if (!code) return {};
  if (code === "@") return { format: "text" };
  const plain = code.replace(/"[^"]*"/g, "");
  const decimals = (/\.(0+)/.exec(code)?.[1] ?? "").length;
  if (/E\+/i.test(plain)) return { format: "scientific", decimals };
  if (/\?\/\?/.test(plain)) return { format: "fraction" };
  if (code.includes("%")) return { format: "percent", decimals };
  if (/\*\s/.test(code) && /[0#]/.test(code)) {
    const sym = /"([^"0#-]+)"/.exec(code)?.[1] ?? /\[\$([^\]-]+)/.exec(code)?.[1] ?? /[$₦€£¥]/.exec(plain)?.[0] ?? "";
    return { format: "accounting", decimals, currency: sym.trim() };
  }
  const cur = /[$₦€£¥]|"([^"0#]+)"/.exec(code.replace(/\[\$([^\]-]+)[^\]]*\]/, "$1"));
  if (cur && /[0#]/.test(code)) return { format: "currency", decimals, currency: cur[1] ?? cur[0] };
  if (/dddd|mmmm/i.test(plain)) return { format: "longdate" };
  if (/[dy]/i.test(plain) && /[dmy]{2,}/i.test(plain)) return { format: "date" };
  if (/h/i.test(plain) && /:/.test(plain)) return { format: "time" };
  if (/[0#]/.test(code)) return { format: "number", decimals };
  return {};
}

// Excel border styles → the editor's (the rarer ones map to the nearest).
const BORDER_FROM_XLSX: Record<string, BorderLine> = {
  thin: "thin",
  hair: "thin",
  medium: "medium",
  thick: "thick",
  dashed: "dashed",
  mediumDashed: "dashed",
  dashDot: "dashed",
  mediumDashDot: "dashed",
  dashDotDot: "dashed",
  mediumDashDotDot: "dashed",
  slantDashDot: "dashed",
  dotted: "dotted",
  double: "double",
};

interface SheetExtras {
  styles: Record<string, CellStyle>;
  frozenRows: number;
  frozenCols: number;
  images: Record<string, string>;
}

/** Styles, frozen panes and pictures — the parts SheetJS's free build doesn't read. */
async function readExtras(bytes: Uint8Array): Promise<Map<string, SheetExtras>> {
  const result = new Map<string, SheetExtras>();
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return result; // not a zip (CSV / old .xls)
  const zip = await JSZip.loadAsync(bytes);
  const wbXml = await zip.file("xl/workbook.xml")?.async("string");
  if (!wbXml) return result;
  const wbRels = await readRels(zip, "xl/workbook.xml");

  // ---- styles.xml → one CellStyle per xf index
  const xfStyles: CellStyle[] = [];
  const stylesXml = await zip.file("xl/styles.xml")?.async("string");
  if (stylesXml) {
    const doc = xml(stylesXml);
    const numFmts = new Map<number, string>();
    for (const nf of tags(doc, "numFmt")) numFmts.set(Number(nf.getAttribute("numFmtId")), nf.getAttribute("formatCode") ?? "");
    const fontsEl = tags(doc, "fonts")[0];
    const fonts = fontsEl ? kids(fontsEl).filter((e) => e.localName === "font") : [];
    const defaultSize = Number(tags(fonts[0] ?? doc, "sz")[0]?.getAttribute("val") ?? 11);
    const defaultFont = tags(fonts[0] ?? doc, "name")[0]?.getAttribute("val") ?? "Calibri";
    const bordersEl = tags(doc, "borders")[0];
    const borders = bordersEl ? kids(bordersEl).filter((e) => e.localName === "border") : [];
    const fillsEl = tags(doc, "fills")[0];
    const fills = fillsEl ? kids(fillsEl).filter((e) => e.localName === "fill") : [];
    const cellXfs = tags(doc, "cellXfs")[0];
    const xfs = cellXfs ? kids(cellXfs).filter((e) => e.localName === "xf") : [];
    for (const xf of xfs) {
      const st: CellStyle = {};
      const font = fonts[Number(xf.getAttribute("fontId") ?? 0)];
      if (font) {
        const has = (n: string) => {
          const el = tags(font, n)[0];
          return !!el && el.getAttribute("val") !== "0" && el.getAttribute("val") !== "false" && el.getAttribute("val") !== "none";
        };
        if (has("b")) st.bold = true;
        if (has("i")) st.italic = true;
        if (has("u")) st.underline = true;
        if (has("strike")) st.strike = true;
        const color = argbToHex(tags(font, "color")[0]);
        if (color && color !== "#000000") st.color = color;
        const sz = Number(tags(font, "sz")[0]?.getAttribute("val") ?? defaultSize);
        if (sz && sz !== defaultSize) st.fontSize = Math.round(sz);
        const family = tags(font, "name")[0]?.getAttribute("val");
        if (family && family !== defaultFont && family !== "Calibri") st.fontFamily = family;
      }
      const border = borders[Number(xf.getAttribute("borderId") ?? 0)];
      if (border) {
        const b: Borders = {};
        for (const side of ["top", "right", "bottom", "left"] as const) {
          const el = kids(border).find((e) => e.localName === side);
          const line = el ? BORDER_FROM_XLSX[el.getAttribute("style") ?? ""] : undefined;
          if (!line) continue;
          const color = argbToHex(tags(el!, "color")[0]);
          b[side] = color && color !== "#000000" ? { style: line, color } : { style: line };
        }
        if (Object.keys(b).length) st.borders = b;
      }
      const fill = fills[Number(xf.getAttribute("fillId") ?? 0)];
      const pattern = fill ? tags(fill, "patternFill")[0] : undefined;
      if (pattern?.getAttribute("patternType") === "solid") {
        const bg = argbToHex(tags(pattern, "fgColor")[0]);
        if (bg) st.fill = bg;
      }
      const align = tags(xf, "alignment")[0];
      if (align) {
        const h = align.getAttribute("horizontal");
        if (h === "left" || h === "center" || h === "right") st.align = h;
        const v = align.getAttribute("vertical");
        if (v === "top" || v === "bottom") st.valign = v;
        else if (v === "center") st.valign = "middle";
        if (align.getAttribute("wrapText") === "1" || align.getAttribute("wrapText") === "true") st.wrap = true;
        const indent = Number(align.getAttribute("indent") ?? 0);
        if (indent > 0) st.indent = Math.min(15, Math.round(indent));
        const rot = Number(align.getAttribute("textRotation") ?? 0);
        if (rot > 0 && rot <= 90) st.rotate = rot;
        else if (rot > 90 && rot <= 180) st.rotate = 90 - rot;
      }
      const numFmtId = Number(xf.getAttribute("numFmtId") ?? 0);
      Object.assign(st, formatFromCode(numFmtId, numFmts.get(numFmtId)));
      xfStyles.push(st);
    }
  }

  const mediaCache = new Map<string, Promise<string | null>>();
  const media = (path: string) => {
    let p = mediaCache.get(path);
    if (!p) {
      const mime = MIME_BY_EXT[path.split(".").pop()?.toLowerCase() ?? ""];
      p = mime ? (zip.file(path)?.async("base64").then((b) => `data:${mime};base64,${b}`) ?? Promise.resolve(null)) : Promise.resolve(null);
      mediaCache.set(path, p);
    }
    return p;
  };

  for (const sheetEl of tags(xml(wbXml), "sheet")) {
    const name = sheetEl.getAttribute("name") ?? "";
    const part = wbRels.get(attrR(sheetEl, "id") ?? "");
    if (!part) continue;
    const sheetXml = await zip.file(part)?.async("string");
    if (!sheetXml) continue;
    const extras: SheetExtras = { styles: {}, frozenRows: 0, frozenCols: 0, images: {} };

    // Cell styles: scan <c r=".." s=".."> without building a DOM of a big sheet.
    const cRe = /<c\b([^>]*?)\/?>/g;
    let m: RegExpExecArray | null;
    while ((m = cRe.exec(sheetXml))) {
      const attrs = m[1];
      const s = /\bs="(\d+)"/.exec(attrs)?.[1];
      const r = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1];
      if (!s || !r || s === "0") continue;
      const st = xfStyles[Number(s)];
      const pos = parseCellName(r);
      if (st && pos && Object.keys(st).length) extras.styles[key(pos[0], pos[1])] = st;
    }

    const pane = /<pane\b([^>]*)\/?>/.exec(sheetXml)?.[1];
    if (pane && /state="frozen"/.test(pane)) {
      extras.frozenCols = Math.round(Number(/xSplit="([\d.]+)"/.exec(pane)?.[1] ?? 0));
      extras.frozenRows = Math.round(Number(/ySplit="([\d.]+)"/.exec(pane)?.[1] ?? 0));
    }

    const drawingEl = tags(xml(sheetXml), "drawing")[0];
    if (drawingEl) {
      const sheetRels = await readRels(zip, part);
      const drawingPart = sheetRels.get(attrR(drawingEl, "id") ?? "");
      const drawingXml = drawingPart ? await zip.file(drawingPart)?.async("string") : undefined;
      if (drawingPart && drawingXml) {
        const drawingRels = await readRels(zip, drawingPart);
        const doc = xml(drawingXml);
        for (const anchor of [...tags(doc, "oneCellAnchor"), ...tags(doc, "twoCellAnchor")]) {
          const from = tags(anchor, "from")[0];
          if (!from) continue;
          const row = Number(tags(from, "row")[0]?.textContent ?? NaN);
          const col = Number(tags(from, "col")[0]?.textContent ?? NaN);
          const target = drawingRels.get(attrR(tags(anchor, "blip")[0], "embed") ?? "");
          if (!Number.isFinite(row) || !Number.isFinite(col) || !target) continue;
          const src = await media(target);
          if (src && !extras.images[key(row, col)]) extras.images[key(row, col)] = src;
        }
      }
    }
    result.set(name, extras);
  }
  return result;
}

/**
 * Column widths that are just a program's default: Excel's (64 px) and
 * Google Sheets' (100 px). They open at the editor's default instead of
 * being kept, so a sheet from Google isn't wider than a new one.
 */
export const isDefaultWidth = (px: number) => Math.abs(px - DEFAULT_COL_WIDTH) <= 2 || Math.abs(px - 100) <= 2;

function rawFromCell(cell: XLSX.CellObject): string {
  if (cell.f) return `=${cell.f}`;
  switch (cell.t) {
    case "n":
      return String(cell.v);
    case "b":
      return cell.v ? "TRUE" : "FALSE";
    case "e":
      return cell.w ?? "#ERROR!";
    case "d":
      return cell.v instanceof Date ? String((cell.v.getTime() - Date.UTC(1899, 11, 30)) / 86400000) : String(cell.v);
    default:
      return cell.v === undefined || cell.v === null ? "" : String(cell.v);
  }
}

/** Opens an .xlsx / .xls / .csv file as an editable book. */
export async function readBook(bytes: Uint8Array): Promise<Book> {
  const wb = XLSX.read(bytes, { type: "array", cellFormula: true, cellNF: true, cellDates: false, dense: false });
  const extras = await readExtras(bytes).catch(() => new Map<string, SheetExtras>());

  const sheets: Sheet[] = wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    const sheet = emptySheet(name);
    const ex = extras.get(name);
    const cells: Record<string, Cell> = {};
    for (const addr of Object.keys(ws)) {
      if (addr.startsWith("!")) continue;
      const pos = XLSX.utils.decode_cell(addr);
      const c = ws[addr] as XLSX.CellObject;
      const raw = rawFromCell(c);
      const style = ex?.styles[key(pos.r, pos.c)];
      let st = style;
      // No styles.xml info (CSV, .xls): fall back to SheetJS's number format.
      if (!st && c.t === "n" && c.z && typeof c.z === "string" && c.z !== "General") {
        const f = formatFromCode(-1, c.z);
        if (f.format) st = f;
      }
      if (raw === "" && !st) continue;
      const target = c.l?.Target;
      cells[key(pos.r, pos.c)] = { raw, ...(st ? { style: st } : {}), ...(target && SAFE_LINK.test(target) ? { link: target } : {}) };
    }
    // Styled empty cells (fills, borders) that SheetJS skipped.
    if (ex) for (const [k, st] of Object.entries(ex.styles)) if (!cells[k] && (st.fill || st.borders)) cells[k] = { raw: "", style: st };

    const colWidths: Record<number, number> = {};
    const colsHidden: number[] = [];
    const rowsHidden: number[] = [];
    (ws["!cols"] ?? []).forEach((col, i) => {
      if (col?.hidden) colsHidden.push(i);
      if (!col || col.hidden) return;
      const px = col.wpx ?? (col.wch !== undefined ? Math.round(col.wch * 7 + 5) : undefined);
      if (px && !isDefaultWidth(px)) colWidths[i] = Math.max(24, Math.round(px));
    });
    const merges: Range[] = (ws["!merges"] ?? []).map((m) => ({ r1: m.s.r, c1: m.s.c, r2: m.e.r, c2: m.e.c }));
    const rowHeights: Record<number, number> = {};
    (ws["!rows"] ?? []).forEach((row, i) => {
      if (!row) return;
      if (row.hidden) rowsHidden.push(i);
      const px = row.hpx ?? (row.hpt !== undefined ? Math.round((row.hpt * 4) / 3) : undefined);
      if (px && Math.abs(px - DEFAULT_ROW_HEIGHT) > 2) rowHeights[i] = Math.max(16, Math.round(px));
    });
    const images = ex?.images ?? {};
    for (const k of Object.keys(images)) {
      const r = Number(k.split(":")[0]);
      if ((rowHeights[r] ?? DEFAULT_ROW_HEIGHT) < 48) rowHeights[r] = IMAGE_ROW_HEIGHT;
      const c = Number(k.split(":")[1]);
      if ((colWidths[c] ?? DEFAULT_COL_WIDTH) < 160) colWidths[c] = 200;
    }
    return { ...sheet, cells, colWidths, rowHeights, images, frozenRows: ex?.frozenRows ?? 0, frozenCols: ex?.frozenCols ?? 0, ...(merges.length ? { merges } : {}), ...(rowsHidden.length ? { rowsHidden } : {}), ...(colsHidden.length ? { colsHidden } : {}) };
  });

  return { sheets: sheets.length ? sheets : [emptySheet("Sheet1")] };
}

/* =============================================================== WRITE == */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const argb = (hex: string) => `FF${hex.replace("#", "").toUpperCase().padStart(6, "0")}`;

export function numFmtCode(st: CellStyle): string | null {
  const d = st.decimals;
  const zeros = (n: number) => (n > 0 ? `.${"0".repeat(n)}` : "");
  switch (st.format as NumberFormat | undefined) {
    case "number":
      return `#,##0${zeros(d ?? 2)}`;
    case "currency":
      return `"${st.currency ?? "₦"}"#,##0${zeros(d ?? 2)}`;
    case "accounting": {
      const sym = st.currency ?? "₦";
      const q = sym ? `"${sym}"` : "";
      const n = `#,##0${zeros(d ?? 2)}`;
      return `_-${q}* ${n}_-;-${q}* ${n}_-;_-${q}* "-"??_-;_-@_-`;
    }
    case "longdate":
      return "dddd, d mmmm yyyy";
    case "time":
      return "h:mm:ss AM/PM";
    case "fraction":
      return "# ?/?";
    case "scientific":
      return `0${zeros(d ?? 2)}E+00`;
    case "percent":
      return `0${zeros(d ?? 2)}%`;
    case "date":
      return "dd mmm yyyy";
    case "text":
      return "@";
    default:
      return d !== undefined ? `0${zeros(d)}` : null;
  }
}

/** Builds styles.xml for the styles used, and returns each style's xf index. */
function buildStyles(styles: CellStyle[]): { xml: string; indexOf: (st: CellStyle | undefined) => number } {
  const fonts: string[] = ['<font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/></font>'];
  const fills: string[] = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  const borders: string[] = ["<border><left/><right/><top/><bottom/><diagonal/></border>"];
  const borderIdx = new Map<string, number>();
  const numFmts: string[] = [];
  const xfs: string[] = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  const fontIdx = new Map<string, number>();
  const fillIdx = new Map<string, number>();
  const fmtIdx = new Map<string, number>();
  const xfIdx = new Map<string, number>();

  const indexOf = (st: CellStyle | undefined): number => {
    if (!st || Object.keys(st).length === 0) return 0;
    const sig = JSON.stringify(st, Object.keys(st).sort());
    const hit = xfIdx.get(sig);
    if (hit !== undefined) return hit;

    const fontXml = `<font>${st.bold ? "<b/>" : ""}${st.italic ? "<i/>" : ""}${st.strike ? "<strike/>" : ""}${st.underline ? "<u/>" : ""}<sz val="${st.fontSize ?? 11}"/>${st.color ? `<color rgb="${argb(st.color)}"/>` : '<color theme="1"/>'}<name val="${esc(st.fontFamily ?? "Calibri")}"/><family val="2"/></font>`;
    let fontId = fontIdx.get(fontXml);
    if (fontId === undefined) {
      fontId = fontXml === fonts[0] ? 0 : fonts.push(fontXml) - 1;
      fontIdx.set(fontXml, fontId);
    }
    let fillId = 0;
    if (st.fill) {
      const fillXml = `<fill><patternFill patternType="solid"><fgColor rgb="${argb(st.fill)}"/><bgColor indexed="64"/></patternFill></fill>`;
      fillId = fillIdx.get(fillXml) ?? fills.push(fillXml) - 1;
      fillIdx.set(fillXml, fillId);
    }
    let numFmtId = 0;
    const code = numFmtCode(st);
    if (code === "@") numFmtId = 49;
    else if (code) {
      numFmtId = fmtIdx.get(code) ?? 164 + numFmts.length;
      if (!fmtIdx.has(code)) {
        fmtIdx.set(code, numFmtId);
        numFmts.push(`<numFmt numFmtId="${numFmtId}" formatCode="${esc(code)}"/>`);
      }
    }
    let borderId = 0;
    if (st.borders && Object.values(st.borders).some(Boolean)) {
      const side = (name: "left" | "right" | "top" | "bottom") => {
        const b = st.borders?.[name];
        return b ? `<${name} style="${b.style}"><color rgb="${argb(b.color ?? "#000000")}"/></${name}>` : `<${name}/>`;
      };
      const borderXml = `<border>${side("left")}${side("right")}${side("top")}${side("bottom")}<diagonal/></border>`;
      borderId = borderIdx.get(borderXml) ?? borders.push(borderXml) - 1;
      borderIdx.set(borderXml, borderId);
    }
    const h = st.align;
    const v = st.valign === "middle" ? "center" : st.valign;
    const rot = st.rotate ? (st.rotate > 0 ? Math.min(90, st.rotate) : 90 + Math.min(90, -st.rotate)) : 0;
    const indent = st.indent && (h === "left" || h === "right" || !h) ? st.indent : 0;
    const alignment =
      h || v || st.wrap || rot || indent
        ? `<alignment${h ? ` horizontal="${h}"` : indent ? ' horizontal="left"' : ""}${v ? ` vertical="${v}"` : ""}${st.wrap ? ' wrapText="1"' : ""}${indent ? ` indent="${indent}"` : ""}${rot ? ` textRotation="${rot}"` : ""}/>`
        : "";
    const xf = `<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0"${numFmtId ? ' applyNumberFormat="1"' : ""}${fontId ? ' applyFont="1"' : ""}${fillId ? ' applyFill="1"' : ""}${borderId ? ' applyBorder="1"' : ""}${alignment ? ' applyAlignment="1">' + alignment + "</xf>" : "/>"}`;
    const idx = xfs.push(xf) - 1;
    xfIdx.set(sig, idx);
    return idx;
  };

  for (const st of styles) indexOf(st);

  const out =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    (numFmts.length ? `<numFmts count="${numFmts.length}">${numFmts.join("")}</numFmts>` : "") +
    `<fonts count="${fonts.length}">${fonts.join("")}</fonts>` +
    `<fills count="${fills.length}">${fills.join("")}</fills>` +
    `<borders count="${borders.length}">${borders.join("")}</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`;
  return { xml: out, indexOf };
}

function scalarCell(v: Scalar, raw: string, style?: CellStyle): XLSX.CellObject {
  if (isFormula(raw)) {
    const f = raw.slice(1);
    if (typeof v === "number") return { t: "n", v, f };
    if (typeof v === "boolean") return { t: "b", v, f };
    if (v && typeof v === "object") return { t: "e", v: 0x2a, f, w: String(v) } as XLSX.CellObject;
    return { t: "s", v: v === null ? "" : String(v), f };
  }
  const lit = literalValue(raw, style?.format === "text");
  if (typeof lit === "number") return { t: "n", v: lit };
  if (typeof lit === "boolean") return { t: "b", v: lit };
  return { t: "s", v: raw };
}

/** Saves the book as .xlsx, with formulas, formatting, column/row sizes and frozen panes. */
export async function writeXlsx(book: Book): Promise<Uint8Array> {
  const ev = createEvaluator(book);
  const wb = XLSX.utils.book_new();
  const allStyles: CellStyle[] = [];
  book.sheets.forEach((sheet) => Object.values(sheet.cells).forEach((c) => c.style && allStyles.push(c.style)));
  const styles = buildStyles(allStyles);
  const styleMaps: Map<string, number>[] = [];

  book.sheets.forEach((sheet, si) => {
    const ws: XLSX.WorkSheet = {};
    const styleMap = new Map<string, number>();
    const ext = extent(sheet);
    for (const [k, cell] of Object.entries(sheet.cells)) {
      const [r, c] = k.split(":").map(Number);
      const addr = cellName(r, c);
      ws[addr] = scalarCell(ev.value(si, r, c), cell.raw, cell.style);
      if (cell.link) (ws[addr] as XLSX.CellObject).l = { Target: cell.link };
      const s = styles.indexOf(cell.style);
      if (s) styleMap.set(addr, s);
    }
    ws["!ref"] = ext.rows < 0 ? "A1" : `A1:${colLabel(Math.max(0, ext.cols))}${Math.max(0, ext.rows) + 1}`;
    const hiddenC = new Set(sheet.colsHidden ?? []);
    const maxCol = Math.max(ext.cols, ...Object.keys(sheet.colWidths).map(Number), ...hiddenC, 0);
    ws["!cols"] = Array.from({ length: maxCol + 1 }, (_, c) => ({ wpx: sheet.colWidths[c] ?? DEFAULT_COL_WIDTH, ...(hiddenC.has(c) ? { hidden: true } : {}) }));
    if (sheet.merges?.length) ws["!merges"] = sheet.merges.map((m) => ({ s: { r: m.r1, c: m.c1 }, e: { r: m.r2, c: m.c2 } }));
    const rows: XLSX.RowInfo[] = [];
    for (const [r, h] of Object.entries(sheet.rowHeights)) rows[Number(r)] = { hpt: Math.round(h * 0.75 * 100) / 100 };
    for (const r of sheet.rowsHidden ?? []) rows[r] = { ...rows[r], hidden: true };
    ws["!rows"] = rows;
    styleMaps.push(styleMap);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31) || `Sheet${si + 1}`);
  });

  const base = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  const zip = await JSZip.loadAsync(base);
  zip.file("xl/styles.xml", styles.xml, { createFolders: false });

  for (const [si, sheet] of book.sheets.entries()) {
    const path = `xl/worksheets/sheet${si + 1}.xml`;
    let sx = await zip.file(path)?.async("string");
    if (!sx) continue;
    const map = styleMaps[si];
    sx = sx.replace(/<c\b([^>]*?)(\/?)>/g, (_m, attrs: string, close: string) => {
      const cleaned = attrs.replace(/\s+s="\d+"/, "");
      const r = /\br="([A-Z]+\d+)"/.exec(cleaned)?.[1];
      const s = r ? map.get(r) : undefined;
      return `<c${cleaned}${s ? ` s="${s}"` : ""}${close}>`;
    });
    if (sheet.frozenRows || sheet.frozenCols) {
      const pane = `<pane${sheet.frozenCols ? ` xSplit="${sheet.frozenCols}"` : ""}${sheet.frozenRows ? ` ySplit="${sheet.frozenRows}"` : ""} topLeftCell="${cellName(sheet.frozenRows, sheet.frozenCols)}" activePane="${sheet.frozenRows && sheet.frozenCols ? "bottomRight" : sheet.frozenRows ? "bottomLeft" : "topRight"}" state="frozen"/>`;
      const views = `<sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews>`;
      if (/<sheetViews>[\s\S]*?<\/sheetViews>/.test(sx)) sx = sx.replace(/<sheetViews>[\s\S]*?<\/sheetViews>/, views);
      else sx = sx.replace(/(<sheetFormatPr|<cols>|<sheetData)/, `${views}$1`);
    }
    zip.file(path, sx, { createFolders: false });
  }
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

/** The current sheet as CSV, using what each cell shows. */
export function writeCsv(book: Book, sheetIndex: number): string {
  const sheet = book.sheets[sheetIndex];
  const ev = createEvaluator(book);
  const ext = extent(sheet);
  const lines: string[] = [];
  for (let r = 0; r <= ext.rows; r++) {
    const row: string[] = [];
    for (let c = 0; c <= ext.cols; c++) {
      const cell = sheet.cells[key(r, c)];
      const text = cell ? displayValue(ev.value(sheetIndex, r, c), cell.style) : "";
      row.push(/[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);
    }
    lines.push(row.join(","));
  }
  return "﻿" + lines.join("\r\n");
}
