import { colIndex, colLabel, extent, key, type Book } from "./model";

/**
 * A small spreadsheet formula engine: cell and range references (also on
 * other sheets), arithmetic, comparison, text joining and the everyday
 * functions. Errors behave like Excel's (#DIV/0!, #VALUE!, #REF!, #NAME?, #N/A).
 */

export class FormulaError {
  readonly code: string;
  constructor(code: string) {
    this.code = code;
  }
  toString() {
    return this.code;
  }
}

export type Scalar = number | string | boolean | null | FormulaError;
export interface RangeValue {
  kind: "range";
  values: Scalar[][];
}
export type Value = Scalar | RangeValue;

const ERR = {
  div0: new FormulaError("#DIV/0!"),
  value: new FormulaError("#VALUE!"),
  ref: new FormulaError("#REF!"),
  name: new FormulaError("#NAME?"),
  na: new FormulaError("#N/A"),
  num: new FormulaError("#NUM!"),
  error: new FormulaError("#ERROR!"),
};

const isErr = (v: unknown): v is FormulaError => v instanceof FormulaError;
const isRange = (v: unknown): v is RangeValue => typeof v === "object" && v !== null && (v as RangeValue).kind === "range";

/* ------------------------------------------------------------- literals -- */

const NUMBER_RE = /^[-+]?(\d+(\.\d*)?|\.\d+)(e[-+]?\d+)?$/i;

/** What a typed (non-formula) entry means: a number, boolean, text or empty. */
export function literalValue(raw: string, asText = false): Scalar {
  if (raw === "") return null;
  if (asText) return raw;
  const t = raw.trim();
  if (NUMBER_RE.test(t)) return Number(t);
  if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) return Number(t.replace(/,/g, ""));
  if (/^[-+]?(\d+(\.\d*)?|\.\d+)%$/.test(t)) return Number(t.slice(0, -1)) / 100;
  const upper = t.toUpperCase();
  if (upper === "TRUE") return true;
  if (upper === "FALSE") return false;
  return raw;
}

export const isFormula = (raw: string) => raw.length > 1 && raw.startsWith("=");

/* ------------------------------------------------------------ tokenizer -- */

type Tok =
  | { t: "num"; v: number }
  | { t: "str"; v: string }
  | { t: "ref"; sheet?: string; v: string }
  | { t: "name"; v: string }
  | { t: "op"; v: string }
  | { t: "("; v: "(" }
  | { t: ")"; v: ")" }
  | { t: ","; v: "," }
  | { t: ":"; v: ":" };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"') {
      let s = "";
      i++;
      while (i < src.length) {
        if (src[i] === '"') {
          if (src[i + 1] === '"') {
            s += '"';
            i += 2;
            continue;
          }
          break;
        }
        s += src[i++];
      }
      if (src[i] !== '"') throw ERR.error;
      i++;
      out.push({ t: "str", v: s });
      continue;
    }
    if (ch === "'") {
      // 'Sheet name'!A1
      const end = src.indexOf("'!", i + 1);
      if (end === -1) throw ERR.error;
      const sheet = src.slice(i + 1, end).replace(/''/g, "'");
      i = end + 2;
      const m = /^\$?[A-Za-z]{1,3}\$?\d+|^\$?[A-Za-z]{1,3}(?=\s*:)/.exec(src.slice(i));
      if (!m) throw ERR.ref;
      out.push({ t: "ref", sheet, v: m[0] });
      i += m[0].length;
      continue;
    }
    const num = /^(\d+(\.\d*)?|\.\d+)(e[-+]?\d+)?/i.exec(src.slice(i));
    if (num && !/[A-Za-z_]/.test(src[i - 1] ?? "")) {
      out.push({ t: "num", v: Number(num[0]) });
      i += num[0].length;
      continue;
    }
    const word = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(src.slice(i));
    if (word || ch === "$") {
      const rest = src.slice(i);
      // Sheet1!A1
      const sheetRef = /^([A-Za-z_][A-Za-z0-9_.]*)!(\$?[A-Za-z]{1,3}\$?\d+|\$?[A-Za-z]{1,3}(?=\s*:))/.exec(rest);
      if (sheetRef) {
        out.push({ t: "ref", sheet: sheetRef[1], v: sheetRef[2] });
        i += sheetRef[0].length;
        continue;
      }
      const cell = /^\$?[A-Za-z]{1,3}\$?\d+(?![A-Za-z0-9_(])/.exec(rest);
      if (cell) {
        out.push({ t: "ref", v: cell[0] });
        i += cell[0].length;
        continue;
      }
      // Whole column, like A:A — only when followed by a colon or preceded by one.
      const col = /^\$?[A-Za-z]{1,3}(?=\s*:\s*\$?[A-Za-z]{1,3}(?![A-Za-z0-9_(]))/.exec(rest);
      const afterColon = out[out.length - 1]?.t === ":" ? /^\$?[A-Za-z]{1,3}(?![A-Za-z0-9_(])/.exec(rest) : null;
      if (col || afterColon) {
        const m = (col ?? afterColon)!;
        out.push({ t: "ref", v: m[0] });
        i += m[0].length;
        continue;
      }
      if (word) {
        out.push({ t: "name", v: word[0].toUpperCase() });
        i += word[0].length;
        continue;
      }
    }
    const two = src.slice(i, i + 2);
    if (two === "<=" || two === ">=" || two === "<>") {
      out.push({ t: "op", v: two });
      i += 2;
      continue;
    }
    if ("+-*/^&=<>%".includes(ch)) {
      out.push({ t: "op", v: ch });
      i++;
      continue;
    }
    if (ch === "(" || ch === ")" || ch === "," || ch === ":") {
      out.push({ t: ch, v: ch } as Tok);
      i++;
      continue;
    }
    if (ch === ";") {
      out.push({ t: ",", v: "," });
      i++;
      continue;
    }
    throw ERR.error;
  }
  return out;
}

/* --------------------------------------------------------------- parser -- */

type Node =
  | { k: "lit"; v: Scalar }
  | { k: "cell"; sheet?: string; r: number; c: number }
  | { k: "range"; sheet?: string; r1: number; c1: number; r2: number; c2: number; wholeCols?: boolean }
  | { k: "un"; op: string; a: Node }
  | { k: "pct"; a: Node }
  | { k: "bin"; op: string; a: Node; b: Node }
  | { k: "fn"; name: string; args: Node[] };

function parseRefParts(v: string): { r: number | null; c: number } {
  const m = /^\$?([A-Za-z]{1,3})(?:\$?(\d+))?$/.exec(v);
  if (!m) throw ERR.ref;
  return { c: colIndex(m[1]), r: m[2] ? Number(m[2]) - 1 : null };
}

function parse(src: string): Node {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const next = () => toks[p++];
  const isOp = (...ops: string[]) => {
    const t = peek();
    return t?.t === "op" && ops.includes(t.v);
  };

  function comparison(): Node {
    let a = concat();
    while (isOp("=", "<>", "<", ">", "<=", ">=")) {
      const op = next().v as string;
      a = { k: "bin", op, a, b: concat() };
    }
    return a;
  }
  function concat(): Node {
    let a = additive();
    while (isOp("&")) {
      next();
      a = { k: "bin", op: "&", a, b: additive() };
    }
    return a;
  }
  function additive(): Node {
    let a = multiplicative();
    while (isOp("+", "-")) {
      const op = next().v as string;
      a = { k: "bin", op, a, b: multiplicative() };
    }
    return a;
  }
  function multiplicative(): Node {
    let a = power();
    while (isOp("*", "/")) {
      const op = next().v as string;
      a = { k: "bin", op, a, b: power() };
    }
    return a;
  }
  function power(): Node {
    let a = unary();
    while (isOp("^")) {
      next();
      a = { k: "bin", op: "^", a, b: unary() };
    }
    return a;
  }
  function unary(): Node {
    if (isOp("-", "+")) {
      const op = next().v as string;
      return { k: "un", op, a: unary() };
    }
    return postfix();
  }
  function postfix(): Node {
    let a = primary();
    while (isOp("%")) {
      next();
      a = { k: "pct", a };
    }
    return a;
  }
  function primary(): Node {
    const t = next();
    if (!t) throw ERR.error;
    switch (t.t) {
      case "num":
        return { k: "lit", v: t.v };
      case "str":
        return { k: "lit", v: t.v };
      case "ref": {
        const a = parseRefParts(t.v);
        if (peek()?.t === ":") {
          next();
          const u = next();
          if (u?.t !== "ref") throw ERR.ref;
          const b = parseRefParts(u.v);
          if (a.r === null || b.r === null) {
            return { k: "range", sheet: t.sheet, r1: 0, r2: Number.MAX_SAFE_INTEGER, c1: Math.min(a.c, b.c), c2: Math.max(a.c, b.c), wholeCols: true };
          }
          return {
            k: "range",
            sheet: t.sheet,
            r1: Math.min(a.r, b.r),
            r2: Math.max(a.r, b.r),
            c1: Math.min(a.c, b.c),
            c2: Math.max(a.c, b.c),
          };
        }
        if (a.r === null) throw ERR.ref;
        return { k: "cell", sheet: t.sheet, r: a.r, c: a.c };
      }
      case "name": {
        if (peek()?.t === "(") {
          next();
          const args: Node[] = [];
          if (peek()?.t !== ")") {
            for (;;) {
              args.push(peek()?.t === "," || peek()?.t === ")" ? { k: "lit", v: null } : comparison());
              if (peek()?.t === ",") {
                next();
                continue;
              }
              break;
            }
          }
          if (next()?.t !== ")") throw ERR.error;
          return { k: "fn", name: t.v, args };
        }
        if (t.v === "TRUE") return { k: "lit", v: true };
        if (t.v === "FALSE") return { k: "lit", v: false };
        throw ERR.name;
      }
      case "(": {
        const e = comparison();
        if (next()?.t !== ")") throw ERR.error;
        return e;
      }
      default:
        throw ERR.error;
    }
  }

  const node = comparison();
  if (p !== toks.length) throw ERR.error;
  return node;
}

const parseCache = new Map<string, Node | FormulaError>();
function parsed(src: string): Node | FormulaError {
  let hit = parseCache.get(src);
  if (hit === undefined) {
    try {
      hit = parse(src);
    } catch (e) {
      hit = isErr(e) ? e : ERR.error;
    }
    if (parseCache.size > 5000) parseCache.clear();
    parseCache.set(src, hit);
  }
  return hit;
}

/* ------------------------------------------------------------ coercion -- */

function toNum(v: Scalar): number | FormulaError {
  if (isErr(v)) return v;
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || v === "") return 0;
  const lit = literalValue(v);
  return typeof lit === "number" ? lit : ERR.value;
}

function toStr(v: Scalar): string {
  if (v === null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") return formatGeneral(v);
  return String(v);
}

function toBool(v: Scalar): boolean | FormulaError {
  if (isErr(v)) return v;
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (v === null || v === "") return false;
  const u = v.toUpperCase();
  if (u === "TRUE") return true;
  if (u === "FALSE") return false;
  return ERR.value;
}

/** General number display: up to 10 significant digits, no float noise. */
export function formatGeneral(n: number): string {
  if (!Number.isFinite(n)) return "#NUM!";
  if (Number.isInteger(n) && Math.abs(n) < 1e15) return String(n);
  const s = Number(n.toPrecision(10));
  return Math.abs(s) >= 1e11 || (Math.abs(s) < 1e-9 && s !== 0) ? s.toExponential(5) : String(s);
}

/* ------------------------------------------------------------ evaluator -- */

export interface Evaluator {
  /** The computed value of a cell. */
  value(sheetIndex: number, r: number, c: number): Scalar;
}

/** Collects the scalar values of arguments, expanding ranges. */
function flat(vals: Value[]): Scalar[] {
  const out: Scalar[] = [];
  for (const v of vals) {
    if (isRange(v)) for (const row of v.values) out.push(...row);
    else out.push(v);
  }
  return out;
}

/** Numbers among the arguments: ranges skip text/blank (like Excel); direct args are coerced. */
function numbers(vals: Value[]): number[] | FormulaError {
  const out: number[] = [];
  for (const v of vals) {
    if (isRange(v)) {
      for (const row of v.values)
        for (const x of row) {
          if (isErr(x)) return x;
          if (typeof x === "number") out.push(x);
        }
    } else {
      if (v === null) continue;
      const n = toNum(v);
      if (isErr(n)) return n;
      out.push(n);
    }
  }
  return out;
}

function criteria(crit: Scalar): (v: Scalar) => boolean {
  if (typeof crit === "number" || typeof crit === "boolean") return (v) => v === crit;
  const s = toStr(crit);
  const m = /^(<=|>=|<>|<|>|=)?(.*)$/.exec(s)!;
  const op = m[1] ?? "=";
  const target = literalValue(m[2]);
  return (v) => {
    if (typeof target === "number") {
      const n = typeof v === "number" ? v : typeof v === "string" ? literalValue(v) : null;
      if (typeof n !== "number") return op === "<>";
      switch (op) {
        case "<":
          return n < target;
        case ">":
          return n > target;
        case "<=":
          return n <= target;
        case ">=":
          return n >= target;
        case "<>":
          return n !== target;
        default:
          return n === target;
      }
    }
    const a = toStr(v).toLowerCase();
    const b = toStr(target).toLowerCase();
    if (op === "<>") return a !== b;
    if (op === "=" && b.includes("*")) {
      const re = new RegExp(`^${b.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);
      return re.test(a);
    }
    return a === b;
  };
}

function roundTo(n: number, digits: number, mode: "round" | "up" | "down"): number {
  const f = 10 ** digits;
  const x = n * f;
  const r = mode === "round" ? Math.round(Math.abs(x) + 1e-9) * Math.sign(x) : mode === "up" ? Math.ceil(Math.abs(x) - 1e-9) * Math.sign(x) : Math.floor(Math.abs(x) + 1e-9) * Math.sign(x);
  return r / f;
}

const excelDate = (d: Date) => (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 86400000;

export const FUNCTION_NAMES = [
  "SUM", "AVERAGE", "COUNT", "COUNTA", "MAX", "MIN", "MEDIAN", "PRODUCT", "ROUND", "ROUNDUP", "ROUNDDOWN", "ABS", "SQRT", "POWER", "MOD", "INT",
  "IF", "IFERROR", "AND", "OR", "NOT", "SUMIF", "COUNTIF", "AVERAGEIF", "COUNTBLANK",
  "CONCAT", "CONCATENATE", "LEN", "UPPER", "LOWER", "PROPER", "TRIM", "LEFT", "RIGHT", "MID", "TEXT", "VALUE",
  "TODAY", "NOW", "ISBLANK", "ISNUMBER", "ISTEXT",
];

export function createEvaluator(book: Book): Evaluator {
  const memo = new Map<string, Scalar>();
  const busy = new Set<string>();

  function sheetIndexOf(name: string | undefined, current: number): number {
    if (name === undefined) return current;
    const i = book.sheets.findIndex((s) => s.name.toLowerCase() === name.toLowerCase());
    return i;
  }

  function cellValue(si: number, r: number, c: number): Scalar {
    const sheet = book.sheets[si];
    if (!sheet) return ERR.ref;
    const id = `${si}|${r}:${c}`;
    const hit = memo.get(id);
    if (hit !== undefined) return hit;
    const cell = sheet.cells[key(r, c)];
    if (!cell || cell.raw === "") return null;
    if (!isFormula(cell.raw)) {
      const v = literalValue(cell.raw, cell.style?.format === "text");
      memo.set(id, v);
      return v;
    }
    if (busy.has(id)) return ERR.ref; // circular reference
    busy.add(id);
    let v: Scalar;
    const node = parsed(cell.raw.slice(1));
    if (isErr(node)) v = node;
    else {
      try {
        const out = evalNode(node, si);
        v = isRange(out) ? (out.values[0]?.[0] ?? null) : out;
      } catch (e) {
        v = isErr(e) ? e : ERR.error;
      }
    }
    busy.delete(id);
    if (v === null) v = 0; // a formula pointing at a blank shows 0, like Excel
    memo.set(id, v);
    return v;
  }

  function rangeValue(si: number, n: Extract<Node, { k: "range" }>): RangeValue | FormulaError {
    const sheet = book.sheets[si];
    if (!sheet) return ERR.ref;
    let r2 = n.r2;
    if (n.wholeCols) r2 = Math.max(0, extent(sheet).rows);
    const values: Scalar[][] = [];
    for (let r = n.r1; r <= r2; r++) {
      const row: Scalar[] = [];
      for (let c = n.c1; c <= n.c2; c++) row.push(cellValue(si, r, c));
      values.push(row);
    }
    return { kind: "range", values };
  }

  function evalNode(n: Node, si: number): Value {
    switch (n.k) {
      case "lit":
        return n.v;
      case "cell": {
        const target = sheetIndexOf(n.sheet, si);
        if (target < 0) return ERR.ref;
        return cellValue(target, n.r, n.c);
      }
      case "range": {
        const target = sheetIndexOf(n.sheet, si);
        if (target < 0) return ERR.ref;
        return rangeValue(target, n);
      }
      case "un": {
        const v = scalar(evalNode(n.a, si));
        const x = toNum(v);
        if (isErr(x)) return x;
        return n.op === "-" ? -x : x;
      }
      case "pct": {
        const x = toNum(scalar(evalNode(n.a, si)));
        return isErr(x) ? x : x / 100;
      }
      case "bin":
        return binary(n.op, scalar(evalNode(n.a, si)), scalar(evalNode(n.b, si)));
      case "fn":
        return call(n.name, n.args, si);
    }
  }

  function scalar(v: Value): Scalar {
    if (isRange(v)) return v.values.length === 1 && v.values[0].length === 1 ? v.values[0][0] : ERR.value;
    return v;
  }

  function binary(op: string, a: Scalar, b: Scalar): Scalar {
    if (isErr(a)) return a;
    if (isErr(b)) return b;
    if (op === "&") return toStr(a) + toStr(b);
    if (["=", "<>", "<", ">", "<=", ">="].includes(op)) {
      let x: number | string | boolean = a ?? (typeof b === "number" ? 0 : "");
      let y: number | string | boolean = b ?? (typeof a === "number" ? 0 : "");
      if (typeof x === "string" && typeof y === "string") {
        x = x.toLowerCase();
        y = y.toLowerCase();
      } else if (typeof x !== typeof y) {
        // Excel orders numbers < text < booleans.
        const rank = (v: unknown) => (typeof v === "number" ? 0 : typeof v === "string" ? 1 : 2);
        x = rank(x);
        y = rank(y);
      }
      switch (op) {
        case "=":
          return x === y;
        case "<>":
          return x !== y;
        case "<":
          return x < y;
        case ">":
          return x > y;
        case "<=":
          return x <= y;
        default:
          return x >= y;
      }
    }
    const x = toNum(a);
    const y = toNum(b);
    if (isErr(x)) return x;
    if (isErr(y)) return y;
    switch (op) {
      case "+":
        return x + y;
      case "-":
        return x - y;
      case "*":
        return x * y;
      case "/":
        return y === 0 ? ERR.div0 : x / y;
      case "^": {
        const r = x ** y;
        return Number.isFinite(r) ? r : ERR.num;
      }
    }
    return ERR.error;
  }

  function call(name: string, argNodes: Node[], si: number): Value {
    const lazy = (i: number) => (argNodes[i] ? evalNode(argNodes[i], si) : null);
    const s = (i: number) => scalar(lazy(i));
    const all = () => argNodes.map((a) => evalNode(a, si));
    const num = (i: number, fallback?: number): number | FormulaError => {
      if (!argNodes[i]) return fallback ?? ERR.na;
      return toNum(s(i));
    };

    switch (name) {
      case "SUM": {
        const ns = numbers(all());
        return isErr(ns) ? ns : ns.reduce((a, b) => a + b, 0);
      }
      case "AVERAGE": {
        const ns = numbers(all());
        if (isErr(ns)) return ns;
        return ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : ERR.div0;
      }
      case "COUNT":
        return flat(all()).filter((v) => typeof v === "number").length;
      case "COUNTA":
        return flat(all()).filter((v) => v !== null && v !== "").length;
      case "COUNTBLANK":
        return flat(all()).filter((v) => v === null || v === "").length;
      case "MAX":
      case "MIN": {
        const ns = numbers(all());
        if (isErr(ns)) return ns;
        if (!ns.length) return 0;
        return name === "MAX" ? Math.max(...ns) : Math.min(...ns);
      }
      case "MEDIAN": {
        const ns = numbers(all());
        if (isErr(ns)) return ns;
        if (!ns.length) return ERR.num;
        const sorted = [...ns].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      }
      case "PRODUCT": {
        const ns = numbers(all());
        return isErr(ns) ? ns : ns.reduce((a, b) => a * b, 1);
      }
      case "ROUND":
      case "ROUNDUP":
      case "ROUNDDOWN": {
        const x = num(0);
        const d = num(1, 0);
        if (isErr(x)) return x;
        if (isErr(d)) return d;
        return roundTo(x, Math.trunc(d), name === "ROUND" ? "round" : name === "ROUNDUP" ? "up" : "down");
      }
      case "ABS": {
        const x = num(0);
        return isErr(x) ? x : Math.abs(x);
      }
      case "SQRT": {
        const x = num(0);
        if (isErr(x)) return x;
        return x < 0 ? ERR.num : Math.sqrt(x);
      }
      case "POWER": {
        const x = num(0);
        const y = num(1);
        if (isErr(x)) return x;
        if (isErr(y)) return y;
        return x ** y;
      }
      case "MOD": {
        const x = num(0);
        const y = num(1);
        if (isErr(x)) return x;
        if (isErr(y)) return y;
        if (y === 0) return ERR.div0;
        return x - y * Math.floor(x / y);
      }
      case "INT": {
        const x = num(0);
        return isErr(x) ? x : Math.floor(x);
      }
      case "IF": {
        const cond = toBool(s(0));
        if (isErr(cond)) return cond;
        return cond ? (argNodes[1] ? s(1) : true) : argNodes[2] ? s(2) : false;
      }
      case "IFERROR": {
        const v = s(0);
        return isErr(v) ? s(1) : v;
      }
      case "AND":
      case "OR": {
        const vals = flat(all()).filter((v) => v !== null && v !== "");
        const bs: boolean[] = [];
        for (const v of vals) {
          const b = toBool(v);
          if (isErr(b)) return b;
          bs.push(b);
        }
        if (!bs.length) return ERR.value;
        return name === "AND" ? bs.every(Boolean) : bs.some(Boolean);
      }
      case "NOT": {
        const b = toBool(s(0));
        return isErr(b) ? b : !b;
      }
      case "SUMIF":
      case "AVERAGEIF":
      case "COUNTIF": {
        const range = lazy(0);
        if (!isRange(range)) return ERR.value;
        const test = criteria(s(1));
        const sumRange = name !== "COUNTIF" && argNodes[2] ? lazy(2) : range;
        if (!isRange(sumRange)) return ERR.value;
        let count = 0;
        let total = 0;
        range.values.forEach((row, r) =>
          row.forEach((v, c) => {
            if (!test(v)) return;
            count++;
            const x = sumRange.values[r]?.[c];
            if (typeof x === "number") total += x;
          }),
        );
        if (name === "COUNTIF") return count;
        if (name === "SUMIF") return total;
        return count ? total / count : ERR.div0;
      }
      case "CONCAT":
      case "CONCATENATE": {
        const vals = flat(all());
        const e = vals.find(isErr);
        return e ?? vals.map(toStr).join("");
      }
      case "LEN": {
        const v = s(0);
        return isErr(v) ? v : toStr(v).length;
      }
      case "UPPER":
      case "LOWER":
      case "TRIM":
      case "PROPER": {
        const v = s(0);
        if (isErr(v)) return v;
        const t = toStr(v);
        if (name === "UPPER") return t.toUpperCase();
        if (name === "LOWER") return t.toLowerCase();
        if (name === "TRIM") return t.trim().replace(/\s+/g, " ");
        return t.toLowerCase().replace(/(^|[^a-z])([a-z])/g, (_, a, b) => a + b.toUpperCase());
      }
      case "LEFT":
      case "RIGHT": {
        const v = s(0);
        if (isErr(v)) return v;
        const n = num(1, 1);
        if (isErr(n)) return n;
        const t = toStr(v);
        return name === "LEFT" ? t.slice(0, n) : n <= 0 ? "" : t.slice(-n);
      }
      case "MID": {
        const v = s(0);
        if (isErr(v)) return v;
        const start = num(1);
        const len = num(2);
        if (isErr(start)) return start;
        if (isErr(len)) return len;
        return toStr(v).substr(start - 1, len);
      }
      case "TEXT": {
        const v = s(0);
        if (isErr(v)) return v;
        const fmt = toStr(s(1));
        const n = toNum(v);
        if (isErr(n)) return toStr(v);
        const decimals = (fmt.split(".")[1] ?? "").replace(/[^0#]/g, "").length;
        const out = n.toLocaleString("en-US", {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
          useGrouping: fmt.includes(","),
        });
        return fmt.includes("%") ? `${(n * 100).toFixed(decimals)}%` : out;
      }
      case "VALUE": {
        const v = s(0);
        return isErr(v) ? v : toNum(v);
      }
      case "TODAY":
        return excelDate(new Date());
      case "NOW": {
        const d = new Date();
        return excelDate(d) + (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400;
      }
      case "ISBLANK":
        return s(0) === null;
      case "ISNUMBER":
        return typeof s(0) === "number";
      case "ISTEXT":
        return typeof s(0) === "string";
      default:
        return ERR.name;
    }
  }

  return { value: cellValue };
}

/* -------------------------------------------- shifting references (edits) -- */

/**
 * Rewrites the cell references in a formula after rows or columns were
 * inserted (delta > 0) or deleted (delta < 0) at `at`. References into deleted
 * cells become #REF!. Only references to `sheetName` (or unqualified ones when
 * the formula lives on that sheet) move.
 */
export function shiftFormula(
  raw: string,
  axis: "row" | "col",
  at: number,
  delta: number,
  opts: { formulaSheet: string; editedSheet: string },
): string {
  if (!isFormula(raw)) return raw;
  const sameSheet = opts.formulaSheet.toLowerCase() === opts.editedSheet.toLowerCase();
  let out = "";
  let i = 0;
  const src = raw;
  const refRe = /^((?:'[^']+(?:''[^']*)*'|[A-Za-z_][A-Za-z0-9_.]*)!)?(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])/;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '"') {
      const end = src.indexOf('"', i + 1);
      const stop = end === -1 ? src.length : end + 1;
      out += src.slice(i, stop);
      i = stop;
      continue;
    }
    const prev = src[i - 1] ?? "";
    if (!/[A-Za-z0-9_.$']/.test(prev)) {
      const m = refRe.exec(src.slice(i));
      if (m) {
        const prefix = m[1] ?? "";
        const sheetName = prefix ? prefix.slice(0, -1).replace(/^'|'$/g, "").replace(/''/g, "'") : null;
        const applies = sheetName ? sheetName.toLowerCase() === opts.editedSheet.toLowerCase() : sameSheet;
        let col = colIndex(m[3]);
        let row = Number(m[5]) - 1;
        let broken = false;
        if (applies) {
          if (axis === "row") {
            if (delta < 0 && row >= at && row < at - delta) broken = true;
            else if (row >= at) row += delta;
          } else {
            if (delta < 0 && col >= at && col < at - delta) broken = true;
            else if (col >= at) col += delta;
          }
        }
        out += broken ? "#REF!" : `${prefix}${m[2]}${colLabel(col)}${m[4]}${row + 1}`;
        i += m[0].length;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return out;
}

/**
 * Moves a formula by (dr, dc) the way copy-paste does: relative references
 * shift, $-anchored parts stay. References pushed off the sheet become #REF!.
 */
export function offsetFormula(raw: string, dr: number, dc: number): string {
  if (!isFormula(raw) || (dr === 0 && dc === 0)) return raw;
  const refRe = /^((?:'[^']+(?:''[^']*)*'|[A-Za-z_][A-Za-z0-9_.]*)!)?(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])/;
  let out = "";
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '"') {
      const end = raw.indexOf('"', i + 1);
      const stop = end === -1 ? raw.length : end + 1;
      out += raw.slice(i, stop);
      i = stop;
      continue;
    }
    if (!/[A-Za-z0-9_.$']/.test(raw[i - 1] ?? "")) {
      const m = refRe.exec(raw.slice(i));
      if (m) {
        const col = m[2] ? colIndex(m[3]) : colIndex(m[3]) + dc;
        const row = m[4] ? Number(m[5]) - 1 : Number(m[5]) - 1 + dr;
        out += col < 0 || row < 0 ? "#REF!" : `${m[1] ?? ""}${m[2]}${colLabel(col)}${m[4]}${row + 1}`;
        i += m[0].length;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return out;
}
