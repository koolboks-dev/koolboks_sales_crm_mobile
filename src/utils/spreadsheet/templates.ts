import { emptySheet, key, type Book, type Cell, type CellStyle, type Sheet } from "./model";

/**
 * Starter spreadsheets for the "Start a new spreadsheet" band on the Sheets
 * home. Each one is a real workbook — headers, sample rows and working
 * formulas — that opens in the editor, not a picture of one.
 */
export interface SheetTemplate {
  id: string;
  name: string;
  /** File name the new spreadsheet is created with. */
  fileName: string;
  /** Accent used by the thumbnail. */
  accent: string;
  build: () => Book;
}

const HEADER: CellStyle = { bold: true, color: "#ffffff" };
const TITLE: CellStyle = { bold: true, fontSize: 18 };

/** Write a grid of raw values into a sheet, starting at (row, col). */
function put(sheet: Sheet, row: number, col: number, rows: string[][], style?: CellStyle) {
  rows.forEach((values, r) =>
    values.forEach((raw, c) => {
      if (raw === "") return;
      const cell: Cell = style ? { raw, style } : { raw };
      sheet.cells[key(row + r, col + c)] = cell;
    }),
  );
}

function styleRow(sheet: Sheet, row: number, fromCol: number, toCol: number, style: CellStyle) {
  for (let c = fromCol; c <= toCol; c += 1) {
    const k = key(row, c);
    sheet.cells[k] = { raw: sheet.cells[k]?.raw ?? "", style: { ...sheet.cells[k]?.style, ...style } };
  }
}

function todoList(): Book {
  const s = emptySheet("To-do list");
  put(s, 0, 0, [["To-do list"]], TITLE);
  put(s, 2, 0, [["Done", "Task", "Due date", "Priority", "Notes"]]);
  styleRow(s, 2, 0, 4, { ...HEADER, fill: "#0f9d58" });
  put(s, 3, 0, [
    ["FALSE", "Draft the project brief", "", "High", ""],
    ["FALSE", "Book the kickoff meeting", "", "Medium", ""],
    ["FALSE", "Share the timeline with the team", "", "Low", ""],
  ]);
  put(s, 8, 0, [["Open tasks", '=COUNTIF(A4:A100,"FALSE")']], { bold: true });
  s.colWidths = { 0: 70, 1: 260, 2: 110, 3: 90, 4: 220 };
  s.frozenRows = 3;
  return { sheets: [s] };
}

function monthlyBudget(): Book {
  const s = emptySheet("Monthly budget");
  put(s, 0, 0, [["Monthly budget"]], TITLE);
  put(s, 2, 0, [["Category", "Planned", "Actual", "Difference"]]);
  styleRow(s, 2, 0, 3, { ...HEADER, fill: "#e8710a" });
  const rows = [
    ["Rent", "1200", "1200"],
    ["Groceries", "400", "430"],
    ["Transport", "150", "120"],
    ["Utilities", "180", "175"],
    ["Savings", "500", "500"],
    ["Other", "200", "160"],
  ];
  rows.forEach(([cat, planned, actual], i) => {
    const r = 3 + i;
    put(s, r, 0, [[cat, planned, actual, `=B${r + 1}-C${r + 1}`]]);
  });
  const totalRow = 3 + rows.length;
  put(
    s,
    totalRow,
    0,
    [["Total", `=SUM(B4:B${totalRow})`, `=SUM(C4:C${totalRow})`, `=SUM(D4:D${totalRow})`]],
    { bold: true },
  );
  for (let r = 3; r <= totalRow; r += 1) {
    for (let c = 1; c <= 3; c += 1) {
      const k = key(r, c);
      s.cells[k] = { ...s.cells[k], style: { ...s.cells[k]?.style, format: "currency", decimals: 2, currency: "$" } };
    }
  }
  s.colWidths = { 0: 160, 1: 110, 2: 110, 3: 110 };
  s.frozenRows = 3;
  return { sheets: [s] };
}

function annualBudget(): Book {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const s = emptySheet("Annual budget");
  put(s, 0, 0, [["Annual budget"]], TITLE);
  put(s, 2, 0, [["", ...months, "Total"]]);
  styleRow(s, 2, 0, 13, { ...HEADER, fill: "#1a73e8" });
  const lines = ["Income", "Housing", "Food", "Transport", "Savings"];
  lines.forEach((label, i) => {
    const r = 3 + i;
    const values = months.map(() => "");
    put(s, r, 0, [[label, ...values, `=SUM(B${r + 1}:M${r + 1})`]]);
    s.cells[key(r, 0)] = { raw: label, style: { bold: true } };
  });
  s.colWidths = { 0: 130 };
  s.frozenRows = 3;
  s.frozenCols = 1;
  return { sheets: [s] };
}

function annualCalendar(): Book {
  const year = new Date().getFullYear();
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const book: Book = { sheets: [] };
  names.forEach((month, m) => {
    const s = emptySheet(month.slice(0, 3));
    put(s, 0, 0, [[`${month} ${year}`]], TITLE);
    put(s, 2, 0, [["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]]);
    styleRow(s, 2, 0, 6, { ...HEADER, fill: "#174ea6", align: "center" });
    // Monday-first offset of the 1st.
    const offset = (new Date(year, m, 1).getDay() + 6) % 7;
    const days = new Date(year, m + 1, 0).getDate();
    for (let d = 1; d <= days; d += 1) {
      const slot = offset + d - 1;
      s.cells[key(3 + Math.floor(slot / 7), slot % 7)] = { raw: String(d), style: { align: "center" } };
    }
    s.colWidths = { 0: 70, 1: 70, 2: 70, 3: 70, 4: 70, 5: 70, 6: 70 };
    book.sheets.push(s);
  });
  return book;
}

function invoice(): Book {
  const s = emptySheet("Invoice");
  put(s, 0, 0, [["Invoice"]], TITLE);
  put(s, 2, 0, [["Bill to:"], ["Invoice #:"], ["Date:"]], { bold: true });
  put(s, 6, 0, [["Description", "Qty", "Unit price", "Amount"]]);
  styleRow(s, 6, 0, 3, { ...HEADER, fill: "#5f6368" });
  const items = [
    ["Consulting", "10", "75"],
    ["Design work", "4", "90"],
  ];
  items.forEach(([desc, qty, price], i) => {
    const r = 7 + i;
    put(s, r, 0, [[desc, qty, price, `=B${r + 1}*C${r + 1}`]]);
  });
  const totalRow = 7 + items.length + 1;
  put(s, totalRow, 2, [["Total", `=SUM(D8:D${totalRow - 1})`]], { bold: true });
  s.colWidths = { 0: 240, 1: 70, 2: 110, 3: 110 };
  return { sheets: [s] };
}

export const SHEET_TEMPLATES: SheetTemplate[] = [
  { id: "todo", name: "To-do list", fileName: "To-do list.xlsx", accent: "#0f9d58", build: todoList },
  { id: "annual-budget", name: "Annual budget", fileName: "Annual budget.xlsx", accent: "#1a73e8", build: annualBudget },
  { id: "monthly-budget", name: "Monthly budget", fileName: "Monthly budget.xlsx", accent: "#e8710a", build: monthlyBudget },
  { id: "invoice", name: "Invoice", fileName: "Invoice.xlsx", accent: "#5f6368", build: invoice },
  { id: "annual-calendar", name: "Annual calendar", fileName: "Annual calendar.xlsx", accent: "#174ea6", build: annualCalendar },
];
