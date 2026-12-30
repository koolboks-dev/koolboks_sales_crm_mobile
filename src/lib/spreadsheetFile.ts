import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

// Picking an Excel / CSV file on the phone and handing a made one to the share sheet
// (the web's file input and download link for spreadsheets).

export const SPREADSHEET_NAME = /\.(xlsx|xlsm|xls|csv)$/i;
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Ask for a spreadsheet file; null when they cancel. Throws when it isn't one. */
export async function pickSpreadsheet(): Promise<{ name: string; bytes: Uint8Array; uri: string; mimeType: string } | null> {
	const r = await DocumentPicker.getDocumentAsync({ type: [XLSX_MIME, 'application/vnd.ms-excel', 'text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel.sheet.macroEnabled.12', '*/*'], copyToCacheDirectory: true, multiple: false });
	const a = r.canceled ? null : r.assets[0];
	if (!a) return null;
	if (!SPREADSHEET_NAME.test(a.name)) throw new Error('Pick an Excel (.xlsx, .xls) or CSV file.');
	const bytes = await new File(a.uri).bytes();
	return { name: a.name, bytes, uri: a.uri, mimeType: a.mimeType ?? (/\.csv$/i.test(a.name) ? 'text/csv' : XLSX_MIME) };
}

/** Save the bytes (or text) as a file and open the share sheet. */
export async function shareFile(name: string, data: Uint8Array | string) {
	const safe = name.replace(/[^\w.\- ]+/g, '').trim() || 'spreadsheet.xlsx';
	const file = new File(Paths.cache, safe);
	if (file.exists) file.delete();
	file.create();
	file.write(data);
	if (!(await Sharing.isAvailableAsync())) throw new Error("This phone can't share files.");
	const csv = /\.csv$/i.test(safe);
	await Sharing.shareAsync(file.uri, { mimeType: csv ? 'text/csv' : XLSX_MIME, UTI: csv ? 'public.comma-separated-values-text' : 'org.openxmlformats.spreadsheetml.sheet', dialogTitle: safe });
}

/** "Book.xls" / "Book.csv" → "Book.xlsx". */
export const xlsxName = (name: string) => (/\.xlsx$/i.test(name) ? name : `${name.replace(/\.(xls|xlsm|csv)$/i, '')}.xlsx`);
