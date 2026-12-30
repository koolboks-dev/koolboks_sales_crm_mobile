// The web's utils/google Drive calls that the phone uses: list Google Sheets, make one, export one
// as .xlsx, and each file's Google editor link. The access token comes from the CRM API
// (useGoogleToken), which keeps the person's Google connection.

export type GoogleKind = 'folder' | 'doc' | 'sheet' | 'slides' | 'form' | 'pdf' | 'image' | 'file';

export const MIME: Record<Exclude<GoogleKind, 'pdf' | 'image' | 'file'>, string> = {
	folder: 'application/vnd.google-apps.folder',
	doc: 'application/vnd.google-apps.document',
	sheet: 'application/vnd.google-apps.spreadsheet',
	slides: 'application/vnd.google-apps.presentation',
	form: 'application/vnd.google-apps.form',
};

export const kindOf = (mime: string): GoogleKind => {
	const hit = (Object.entries(MIME) as [GoogleKind, string][]).find(([, m]) => m === mime);
	if (hit) return hit[0];
	if (mime === 'application/pdf') return 'pdf';
	if (mime.startsWith('image/')) return 'image';
	return 'file';
};

export interface DriveFile {
	id: string;
	name: string;
	mimeType: string;
	kind: GoogleKind;
	modifiedTime: string;
	webViewLink: string | null;
	owner: string | null;
}

const FILE_FIELDS = 'id,name,mimeType,modifiedTime,webViewLink,owners(displayName)';
type RawFile = { id: string; name: string; mimeType: string; modifiedTime: string; webViewLink?: string; owners?: { displayName?: string }[] };
const toFile = (f: RawFile): DriveFile => ({ id: f.id, name: f.name, mimeType: f.mimeType, kind: kindOf(f.mimeType), modifiedTime: f.modifiedTime, webViewLink: f.webViewLink ?? null, owner: f.owners?.[0]?.displayName ?? null });

const drive = async (token: string, path: string, init: RequestInit = {}) => {
	const res = await fetch(`https://www.googleapis.com/drive/v3/${path}`, {
		...init,
		headers: { Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
	});
	const body = await res.json().catch(() => ({}));
	if (!res.ok) {
		const msg = (body as { error?: { message?: string } })?.error?.message || `Google Drive answered ${res.status}`;
		throw new Error(res.status === 403 && /has not been used|is disabled/i.test(msg) ? 'The Google Drive API is turned off for this Google Cloud project: enable it in Google Cloud Console → APIs & Services.' : msg);
	}
	return body;
};

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

/** The person's Google Sheets, newest first, optionally matching a name. */
export const listGoogleSheets = async (token: string, search?: string): Promise<DriveFile[]> => {
	const q = ['trashed = false', `mimeType = '${MIME.sheet}'`, ...(search ? [`name contains '${esc(search)}'`] : [])];
	const p = new URLSearchParams({ q: q.join(' and '), fields: `nextPageToken,files(${FILE_FIELDS})`, pageSize: '60', orderBy: 'modifiedTime desc', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' });
	const body = (await drive(token, `files?${p}`)) as { files?: RawFile[] };
	return (body.files ?? []).map(toFile);
};

/** A new Google Doc, Sheet, Slides deck, Form or folder. */
export const createGoogleFile = async (token: string, kind: keyof typeof MIME, name: string): Promise<DriveFile> =>
	toFile((await drive(token, `files?fields=${encodeURIComponent(FILE_FIELDS)}&supportsAllDrives=true`, { method: 'POST', body: JSON.stringify({ name, mimeType: MIME[kind] }) })) as RawFile);

/** A Drive file's bytes (a Google Sheet exported as .xlsx). */
export const downloadDriveFile = async (token: string, f: Pick<DriveFile, 'id' | 'mimeType'>): Promise<Uint8Array> => {
	const url =
		f.mimeType === MIME.sheet
			? `https://www.googleapis.com/drive/v3/files/${f.id}/export?mimeType=${encodeURIComponent('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}`
			: `https://www.googleapis.com/drive/v3/files/${f.id}?alt=media&supportsAllDrives=true`;
	const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
	if (!res.ok) throw new Error(`Google Drive answered ${res.status}`);
	return new Uint8Array(await res.arrayBuffer());
};

/** The Google editor for a file. */
export const editUrl = (f: Pick<DriveFile, 'id' | 'kind' | 'webViewLink'>) => {
	switch (f.kind) {
		case 'doc':
			return `https://docs.google.com/document/d/${f.id}/edit`;
		case 'sheet':
			return `https://docs.google.com/spreadsheets/d/${f.id}/edit`;
		case 'slides':
			return `https://docs.google.com/presentation/d/${f.id}/edit`;
		case 'form':
			return `https://docs.google.com/forms/d/${f.id}/edit`;
		default:
			return f.webViewLink ?? `https://drive.google.com/file/d/${f.id}/view`;
	}
};
