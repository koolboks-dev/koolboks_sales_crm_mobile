import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from '@/config';
import { File } from 'expo-file-system';
import { dropPhoto, photoKept } from './photoStore';
import { shrinkPhoto } from './shrinkPhoto';

// The web's send queue (utils/offline.ts): what an agent logs with no
// connection is kept on the phone and sent by itself later, with the time it
// was saved. The same rules: oldest first; no connection, a time-out or a
// server error → retried later (5 s doubling, at most 10 min); an expired
// session stops the run; any other refusal waits for the agent with the reason.
// A photo taken offline waits on the phone too (lib/photoStore): it's uploaded
// first when the signal is back, and its URL is kept on the item so a retry
// never uploads it twice.

export type QueuedKind = 'visit' | 'call' | 'store' | 'checkin' | 'recruit' | 'report' | 'lead' | 'prospect' | 'jobstep' | 'jobphoto' | 'jobaccept' | 'jobcall' | 'jobassign' | 'storemove' | 'repovisit' | 'repoevidence' | 'repofinish' | 'repoexpense';

export interface QueuedItem {
	/** The clientRef; also the queue id. */
	id: string;
	userId: string;
	kind: QueuedKind;
	/** API path, e.g. api/v1/activities */
	path: string;
	body: Record<string, unknown>;
	/** What the agent sees: "Visit: Mama Cass". */
	label: string;
	createdAt: string;
	attempts: number;
	nextAt: number;
	state: 'waiting' | 'attention';
	error?: string;
	/** Why the last try didn't go (no connection, timed out, the server's error): shown while it waits. */
	lastError?: string;
	/**
	 * A photo to upload before the item is sent: the file kept on the phone (`uri`) goes to `path`
	 * (field "photo"); the returned URL goes into body[into].url.
	 */
	upload?: { uri: string; name: string; type: string; path: string; into: string };
}

const KEY = 'kb-send-queue';
let queue: QueuedItem[] = [];
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const persist = () => AsyncStorage.setItem(KEY, JSON.stringify(queue)).catch(() => undefined);

export const loadQueue = async () => {
	if (loaded) return queue;
	try {
		const raw = await AsyncStorage.getItem(KEY);
		queue = raw ? (JSON.parse(raw) as QueuedItem[]) : [];
	} catch {
		queue = [];
	}
	loaded = true;
	emit();
	return queue;
};
export const getQueue = () => queue;
export const subscribeQueue = (l: () => void) => {
	listeners.add(l);
	return () => {
		listeners.delete(l);
	};
};
const save = (next: QueuedItem[]) => {
	queue = next;
	void persist();
	emit();
};

/** Keep a submit on the phone to send later. */
export const enqueue = (item: Omit<QueuedItem, 'attempts' | 'nextAt' | 'state' | 'createdAt'>) => {
	save([...queue.filter((i) => i.id !== item.id), { ...item, createdAt: new Date().toISOString(), attempts: 0, nextAt: 0, state: 'waiting' }]);
	return true;
};
export const removeQueued = (id: string) => {
	dropPhoto(queue.find((i) => i.id === id)?.upload?.uri);
	save(queue.filter((i) => i.id !== id));
};
const update = (id: string, change: (i: QueuedItem) => QueuedItem) => save(queue.map((i) => (i.id === id ? change(i) : i)));

/** How long a photo upload may take (it goes on in the background, so it gets longer than a screen's). */
const UPLOAD_TIMEOUT_MS = 3 * 60_000;
/** The same for sending the details. */
const SEND_TIMEOUT_MS = 60_000;
/** A kept photo bigger than this is made smaller before it's uploaded (photos kept before the app shrank them). */
const SHRINK_OVER_BYTES = 700 * 1024;

class TimedOut extends Error {}

/** fetch with a time limit. Throws TimedOut when it ran out, or the fetch's own error with no connection. */
const fetchWithin = async (url: string, init: RequestInit, ms: number) => {
	const ctrl = new AbortController();
	let timedOut = false;
	const t = setTimeout(() => {
		timedOut = true;
		ctrl.abort();
	}, ms);
	try {
		return await fetch(url, { ...init, signal: ctrl.signal });
	} catch (e) {
		throw timedOut ? new TimedOut() : e;
	} finally {
		clearTimeout(t);
	}
};

const sizeOf = (uri: string) => {
	try {
		return new File(uri).size ?? 0;
	} catch {
		return 0;
	}
};
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** Why a try didn't go, in words. */
const failureText = (status: number, e: unknown, what: string, message?: string) => {
	if (e instanceof TimedOut) return `${what} took too long (the signal is weak). It tries again by itself.`;
	if (status === 0) return "Couldn't reach the server (no internet). It tries again by itself.";
	return `${message || `The server had a problem (${status})`}. It tries again by itself.`;
};
export const retryQueued = (id: string) => save(queue.map((i) => (i.id === id ? { ...i, state: 'waiting', attempts: 0, nextAt: 0, error: undefined, lastError: undefined } : i)));

/** Delay before retry n (1-based): 5 s doubling, at most 10 minutes, ±20 %. */
export const backoffMs = (attempt: number) => Math.round(Math.min(10 * 60 * 1000, 5000 * 2 ** Math.max(0, attempt - 1)) * (0.8 + Math.random() * 0.4));

/** True when a request failed for lack of a connection, not because the server said no. */
export const isNetworkFailure = (error: unknown) => {
	const status = (error as { status?: unknown })?.status;
	return status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR';
};

/** Send now; without a connection, keep it on the phone instead. Returns null when it was kept. */
export async function sendOrQueue<T>(send: () => Promise<T>, keep: () => boolean): Promise<T | null> {
	try {
		return await send();
	} catch (e) {
		if (isNetworkFailure(e) && keep()) return null;
		throw e;
	}
}

let running = false;

/** Send what is due for this person. Returns how many went. */
export const syncQueue = async ({ token, userId, force = false }: { token: string | null; userId: string; force?: boolean }) => {
	await loadQueue();
	if (running || !userId) return { sent: 0, stoppedForAuth: false, left: -1 };
	running = true;
	let sent = 0;
	let stoppedForAuth = false;
	try {
		const now = Date.now();
		const due = queue.filter((i) => i.userId === userId && i.state === 'waiting' && (force || i.nextAt <= now)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
		for (const due0 of due) {
			let item = due0;
			let status = 0;
			let body: { message?: string; errors?: { field?: string; message?: string }[] } | null = null;
			let sendFailure: unknown = null;
			// The photo first. Once uploaded, its URL is saved on the item (no second upload on a retry).
			if (item.upload) {
				const up = item.upload;
				if (!photoKept(up.uri)) {
					update(item.id, (i) => ({ ...i, state: 'attention', error: "The photo kept on this phone is gone (the app's data was cleared). Take it again, or remove this." }));
					continue;
				}
				let url: string | null = null;
				let upBody: { message?: string; data?: { url?: string } } | null = null;
				let failure: unknown = null;
				// A big photo (kept before the app made photos smaller) is shrunk first, as the web does.
				let sendUri = up.uri;
				let sendName = up.name;
				let sendType = up.type;
				const bytes = sizeOf(up.uri);
				if (bytes > SHRINK_OVER_BYTES) {
					const small = await shrinkPhoto(up.uri);
					if (small) {
						sendUri = small.uri;
						sendName = up.name.replace(/\.\w+$/, '') + '.jpg';
						sendType = 'image/jpeg';
					}
				}
				try {
					const form = new FormData();
					form.append('photo', { uri: sendUri, name: sendName, type: sendType } as unknown as Blob);
					const res = await fetchWithin(`${API_URL}/${up.path}`, { method: 'POST', headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: form }, UPLOAD_TIMEOUT_MS);
					status = res.status;
					upBody = await res.json().catch(() => null);
					url = res.ok ? (upBody?.data?.url ?? null) : null;
				} catch (e) {
					status = 0;
					failure = e;
				}
				if (sendUri !== up.uri) dropPhoto(sendUri);
				if (url) {
					const into = up.into;
					const done: QueuedItem = { ...item, upload: undefined, body: { ...item.body, [into]: { ...((item.body[into] as object) ?? {}), url } } };
					update(item.id, () => done);
					dropPhoto(up.uri);
					item = done;
				} else if (status === 401 || status === 419) {
					stoppedForAuth = true;
					break;
				} else if (status === 0 || status === 408 || status === 429 || status >= 500 || (status >= 200 && status < 300)) {
					const attempts = item.attempts + 1;
					const size = sizeOf(sendUri !== up.uri ? sendUri : up.uri) || bytes;
					const lastError = failureText(status, failure, `Uploading the photo${size ? ` (${mb(size)})` : ''}`, upBody?.message);
					update(item.id, (i) => ({ ...i, attempts, nextAt: Date.now() + backoffMs(attempts), lastError }));
					if (status === 0) break;
					continue;
				} else {
					const error = upBody?.message || `The photo wasn't accepted (${status}).`;
					update(item.id, (i) => ({ ...i, state: 'attention', error }));
					continue;
				}
			}
			try {
				const res = await fetchWithin(
					`${API_URL}/${item.path}`,
					{
						method: 'POST',
						headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
						body: JSON.stringify(item.body),
					},
					SEND_TIMEOUT_MS,
				);
				status = res.status;
				body = await res.json().catch(() => null);
			} catch (e) {
				status = 0;
				sendFailure = e;
			}
			const alreadySaved = status === 409 && (body?.errors?.some((e) => e.field === 'body.clientRef') || (item.kind === 'report' && /already has its report/i.test(body?.message ?? '')));
			if ((status >= 200 && status < 300) || alreadySaved) {
				save(queue.filter((i) => i.id !== item.id));
				sent += 1;
			} else if (status === 401 || status === 419) {
				stoppedForAuth = true;
				break;
			} else if (status === 0 || status === 408 || status === 429 || status >= 500) {
				const attempts = item.attempts + 1;
				const lastError = failureText(status, sendFailure, 'Sending it', body?.message);
				save(queue.map((i) => (i.id === item.id ? { ...i, attempts, nextAt: Date.now() + backoffMs(attempts), lastError } : i)));
				if (status === 0) break;
			} else {
				const error = body?.errors?.[0]?.message && body.message === 'Invalid request' ? body.errors[0].message : body?.message || `The server refused it (${status}).`;
				save(queue.map((i) => (i.id === item.id ? { ...i, state: 'attention', error } : i)));
			}
		}
	} finally {
		running = false;
	}
	return { sent, stoppedForAuth, left: queue.filter((i) => i.userId === userId).length };
};

/** A new client reference (makes a retried send safe). */
export const newClientRef = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
