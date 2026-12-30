import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { toastError } from '@/lib/toast';

// The web's "Download Excel / CSV" buttons (finance/FinanceUi downloadSheet):
// on a phone the sheet is written as a CSV and handed to the share sheet
// (save to Files, send by WhatsApp or email, open in Sheets or Excel).

const cell = (v: unknown) => {
	const s = v == null ? '' : String(v);
	return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Write rows as a CSV and open the share sheet. False when sharing isn't possible. */
export async function shareSheet(name: string, header: string[], rows: unknown[][]) {
	try {
		const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\n');
		const safe = name.replace(/[^\w\- ]+/g, '').trim() || 'export';
		const file = new File(Paths.cache, `${safe}.csv`);
		if (file.exists) file.delete();
		file.create();
		file.write(csv);
		if (!(await Sharing.isAvailableAsync())) {
			toastError("This phone can't share files.");
			return false;
		}
		await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: name, UTI: 'public.comma-separated-values-text' });
		return true;
	} catch {
		toastError("Couldn't make the file. Try again.");
		return false;
	}
}

/**
 * A file the API builds (Excel / CSV exports that need the bearer token):
 * download it to the cache and open the share sheet. Throws with a readable
 * message when the API refuses.
 */
export async function shareDownload(url: string, token: string | null | undefined, name: string) {
	const file = new File(Paths.cache, name.replace(/[^\w.\- ]+/g, '') || 'export');
	let saved: File;
	try {
		saved = await File.downloadFileAsync(url, file, { headers: token ? { Authorization: `Bearer ${token}` } : {}, idempotent: true });
	} catch {
		// Ask again for the API's message (downloads don't carry it).
		const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} }).catch(() => null);
		const body = res ? await res.json().catch(() => null) : null;
		throw new Error(body?.message || body?.error || "Couldn't create the file.");
	}
	if (!(await Sharing.isAvailableAsync())) throw new Error("This phone can't share files.");
	const xlsx = name.endsWith('.xlsx');
	await Sharing.shareAsync(saved.uri, {
		mimeType: xlsx ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv',
		UTI: xlsx ? 'org.openxmlformats.spreadsheetml.sheet' : 'public.comma-separated-values-text',
		dialogTitle: name,
	});
	return name;
}
