import { Directory, File, Paths } from 'expo-file-system';

// The web's photoStore (IndexedDB): photos taken with no signal, kept on the phone until they're
// uploaded. The camera's picture sits in the cache, which the phone may clear, so it's copied into
// the app's own documents folder, named by the queued item's id. The queue keeps only its address.

const folder = () => new Directory(Paths.document, 'kb-offline-photos');

const extOf = (name: string, type: string) => (/\.(\w{2,5})$/.exec(name)?.[1] ?? type.split('/')[1] ?? 'jpg').toLowerCase();

/** Keep a photo on the phone for a queued item. Its file:// address, or null when it couldn't be kept. */
export const keepPhoto = (id: string, photo: { uri: string; name: string; type: string }): string | null => {
	try {
		const dir = folder();
		if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
		const kept = new File(dir, `${id}.${extOf(photo.name, photo.type)}`);
		if (kept.exists) kept.delete();
		// copySync: copy() finishes later (a Promise), and the check below would run before it.
		new File(photo.uri).copySync(kept);
		return kept.exists ? kept.uri : null;
	} catch {
		return null;
	}
};

/** Is the kept photo still there (the app's data wasn't cleared)? */
export const photoKept = (uri: string) => {
	try {
		return new File(uri).exists;
	} catch {
		return false;
	}
};

/** Drop a kept photo (uploaded, or its item discarded). */
export const dropPhoto = (uri: string | null | undefined) => {
	if (!uri) return;
	try {
		const f = new File(uri);
		if (f.exists) f.delete();
	} catch {
		/* already gone */
	}
};
