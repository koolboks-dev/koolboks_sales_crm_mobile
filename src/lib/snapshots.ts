import AsyncStorage from '@react-native-async-storage/async-storage';

// The web's snapshots (utils/offline.ts): the last good copy of what someone needs in the field (My
// jobs, each job, the choices…) is kept on the phone, and answers the screen when there's no signal.
// The API layer (store/services/baseApi.ts) saves each good answer and falls back to it offline.
// Signing out clears them (lib/storage clearSession).

/** GET paths worth keeping for offline use (relative to the API base), as on the web. */
export const SNAPSHOT_PATHS = [
	/^api\/v1\/activities\/home(\?|$)/,
	/^api\/v1\/activities\/dsa-checkins(\?|$)/,
	/^api\/v1\/customers(\?|$)/,
	/^api\/v1\/customers\/[0-9a-f-]{36}$/,
	/^api\/v1\/lists\/[a-z-]+(\?|$)/,
	/^api\/v1\/staff\/positions$/,
	// After Sales engineers in the field: their jobs, each job, and the choices.
	/^api\/v1\/aftersales\/jobs\?(.*&)?mine=true/,
	/^api\/v1\/aftersales\/jobs\/[0-9a-f-]{36}$/,
	/^api\/v1\/aftersales\/options$/,
	// An RMC giving a job to one of their region's engineers.
	/^api\/v1\/aftersales\/jobs\/[0-9a-f-]{36}\/rmc-engineers$/,
	/^api\/v1\/departments\/me$/,
	/^api\/v1\/sales-resources(\?|$)/,
	/^api\/v1\/sales-resources\/categories(\?|$)/,
	// Repossession officers in the field: their assignments, each case, the rules and their profile.
	/^api\/v1\/repossession\/me$/,
	/^api\/v1\/repossession\/options$/,
	/^api\/v1\/repossession\/my\/assignments(\?|$)/,
	/^api\/v1\/repossession\/cases\/[0-9a-f-]{36}$/,
];
const PREFIX = 'kb-snap:';
const MAX_SNAPSHOTS = 60;

/** "api/v1/…" whatever the endpoint wrote ("/api/v1/…" too). */
export const normalPath = (path: string) => path.replace(/^\/+/, '');
export const isSnapshotPath = (path: string) => SNAPSHOT_PATHS.some((re) => re.test(normalPath(path)));

interface Snapshot {
	savedAt: number;
	data: unknown;
}

const keyOf = (userId: string, path: string) => `${PREFIX}${userId}:${normalPath(path)}`;
const read = async (key: string): Promise<Snapshot | null> => {
	try {
		const raw = await AsyncStorage.getItem(key);
		return raw ? (JSON.parse(raw) as Snapshot) : null;
	} catch {
		return null;
	}
};
const write = async (key: string, snap: Snapshot) => {
	try {
		await AsyncStorage.setItem(key, JSON.stringify(snap));
		return true;
	} catch {
		return false;
	}
};
const keysOf = async (userId: string) => {
	try {
		return (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(`${PREFIX}${userId}:`));
	} catch {
		return [];
	}
};

/** Keep the answer for this path (the newest MAX_SNAPSHOTS per person stay). */
export const saveSnapshot = async (userId: string, path: string, data: unknown, now = Date.now()) => {
	if (!(await write(keyOf(userId, path), { savedAt: now, data }))) return;
	const keys = await keysOf(userId);
	if (keys.length <= MAX_SNAPSHOTS) return;
	const dated = await Promise.all(keys.map(async (key) => ({ key, savedAt: (await read(key))?.savedAt ?? 0 })));
	dated.sort((a, b) => b.savedAt - a.savedAt);
	await AsyncStorage.multiRemove(dated.slice(MAX_SNAPSHOTS).map((d) => d.key)).catch(() => undefined);
};

type JobLike = { id: string };
const JOB_BY_ID = /^api\/v1\/aftersales\/jobs\/([0-9a-f-]{36})$/;
const JOB_LISTS = (userId: string) => `${PREFIX}${userId}:api/v1/aftersales/jobs?`;

/**
 * The saved copy for a GET path, or null. A job never opened with signal is answered from the saved
 * My jobs lists that hold it, so every job on My jobs opens offline.
 */
export const loadSnapshot = async (userId: string, path: string): Promise<Snapshot | null> => {
	const exact = await read(keyOf(userId, path));
	if (exact) return exact;
	const byId = JOB_BY_ID.exec(normalPath(path));
	if (!byId) return null;
	for (const key of (await keysOf(userId)).filter((k) => k.startsWith(JOB_LISTS(userId)))) {
		const list = await read(key);
		const job = ((list?.data as { data?: JobLike[] } | undefined)?.data ?? []).find((j) => j.id === byId[1]);
		if (job && list) return { savedAt: list.savedAt, data: { data: job } };
	}
	return null;
};

/** Change a job in every saved copy that holds it (the job, and the lists): a step done offline shows there. */
export const patchJobSnapshots = async <T extends JobLike>(userId: string, jobId: string, patch: (job: T) => T) => {
	const one = await read(keyOf(userId, `api/v1/aftersales/jobs/${jobId}`));
	const doc = one?.data as { data?: T } | undefined;
	if (one && doc?.data) await write(keyOf(userId, `api/v1/aftersales/jobs/${jobId}`), { ...one, data: { ...doc, data: patch(doc.data) } });
	for (const key of (await keysOf(userId)).filter((k) => k.startsWith(JOB_LISTS(userId)))) {
		const list = await read(key);
		const page = list?.data as { data?: T[] } | undefined;
		if (list && page?.data?.some((j) => j.id === jobId)) await write(key, { ...list, data: { ...page, data: page.data.map((j) => (j.id === jobId ? patch(j) : j)) } });
	}
};
