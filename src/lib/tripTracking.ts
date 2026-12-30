import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { API_URL } from '@/config';
import { getToken } from './storage';

// An After Sales engineer's live location on the phone, for the web's TripTracker ("On my way" to a job)
// and HomeTripTracker (going home after a job). The web can only track with the screen on; the phone
// keeps going with the screen off or the app in the background: a location task (expo-task-manager)
// with Android's foreground-service notification. The same task carries the engineer's workday too
// (on duty, from clock-in until they clock out), so Live tracking still sees them with the app closed. Positions wait on the phone (AsyncStorage) and go to
// the API in batches, so a trip without signal still has its whole trail when the signal comes back.
//
// The task must be defined when this file loads (the app may be started in the background with nothing
// mounted): app/_layout.tsx imports it.

export const TRIP_TASK = 'koolboks-after-sales-trip';

/** A trip being tracked: to a job, or home after one (the home trip ends by itself near the house). */
export type Tracked =
	| { kind: 'job'; tripId: string; jobId: string; jobNumber: string | null }
	| { kind: 'home'; tripId: string; jobId: string | null; home: { lat: number; lng: number; address: string }; routeKm: number }
	// Field movement tracking (Repossession and the other field teams): "On my way" to a case, until the visit starts.
	| { kind: 'field'; tripId: string; jobId: null; label: string | null }
	// On duty: clocked in (tripId = the attendance record), until they clock out (the API answers 409).
	| { kind: 'duty'; tripId: string; jobId: null };

/** A position as the API takes it. */
interface Point {
	lat: number;
	lng: number;
	accuracy: number | null;
	speed: number | null;
	heading: number | null;
	at: string;
}

export type TrackingEvent =
	| { type: 'arrived'; trip: Tracked; routeKm: number }
	| { type: 'ended'; trip: Tracked }
	| { type: 'pending'; count: number };

const STATE_KEY = 'kb-trip-tracking';
const bufferKey = (t: Tracked) => `kb-trip-points:${t.kind}:${t.tripId}`;
const LAST_KEY = 'kb-trip-last';
/** Which settings the background task runs with: a trip's (every 20 m) or the workday's (lighter). */
const PROFILE_KEY = 'kb-trip-profile';
/** Where the old on-duty tracker kept unsent points (moved into this one's buffer). */
const legacyDutyKey = (id: string) => `attendance-duty:${id}`;

/** Keep a position when they moved this far (metres)… */
const MIN_MOVE_M = 20;
/** …or this long passed, so someone waiting still shows as live. */
const MIN_GAP_MS = 20_000;
/** On duty with no trip on: a point every 30 m or minute (as the web's DutyTracker), easier on the battery. */
const DUTY_MOVE_M = 30;
const DUTY_GAP_MS = 60_000;
/** Too rough to place them (a network fix): wait for GPS. */
const MAX_ACCURACY_M = 250;
/** Send at most this often (ms), or sooner once this many wait. */
const FLUSH_MS = 15_000;
const FLUSH_AT = 6;
/** Near home: send at once, so the trip ends when they get there. */
const NEAR_HOME_M = 300;

export const metres = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
	const rad = (d: number) => (d * Math.PI) / 180;
	const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
	return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
};

// --- Who's listening (the tracker's pill, the job page) while the app is open ---
const listeners = new Set<(e: TrackingEvent) => void>();
const emit = (e: TrackingEvent) => listeners.forEach((l) => l(e));
export const onTracking = (l: (e: TrackingEvent) => void) => {
	listeners.add(l);
	return () => {
		listeners.delete(l);
	};
};

// The session token, kept in memory while the app is open: on a locked iPhone the keychain can't be read.
let tokenInMemory: string | null = null;
export const rememberTripToken = (token: string | null) => {
	tokenInMemory = token;
};

const readJson = async <T>(key: string, fallback: T): Promise<T> => {
	try {
		const raw = await AsyncStorage.getItem(key);
		return raw ? (JSON.parse(raw) as T) : fallback;
	} catch {
		return fallback;
	}
};
const writeJson = async (key: string, value: unknown) => {
	try {
		if (value == null || (Array.isArray(value) && value.length === 0)) await AsyncStorage.removeItem(key);
		else await AsyncStorage.setItem(key, JSON.stringify(value));
	} catch {
		/* storage full: the points are lost, the trip goes on */
	}
};

export const trackedTrips = () => readJson<Tracked[]>(STATE_KEY, []);
export const pendingPoints = async () => {
	const trips = await trackedTrips();
	const lists = await Promise.all(trips.map((t) => readJson<Point[]>(bufferKey(t), [])));
	return lists.reduce((n, l) => n + l.length, 0);
};

/** Background updates: on (Android's notification shows), or not possible on this phone / build. */
const backgroundRunning = async () => {
	try {
		return (await TaskManager.isAvailableAsync()) && (await Location.hasStartedLocationUpdatesAsync(TRIP_TASK));
	} catch {
		return false;
	}
};

export type TrackingMode = 'background' | 'foreground' | 'denied';

type Profile = 'trip' | 'duty';
/** Only the workday is tracked (no trip on): the lighter settings. */
export const profileOf = (trips: Tracked[]): Profile => (trips.some((t) => t.kind !== 'duty') ? 'trip' : 'duty');

/**
 * Track these trips (the live ones the API has for this engineer): background updates where allowed
 * ("Allow all the time" / "Always"), else only while the app is open (the tracker watches in the
 * foreground). An empty list stops tracking.
 */
export async function setTrackedTrips(trips: Tracked[]): Promise<TrackingMode> {
	const before = await trackedTrips();
	// Points of a trip no longer tracked: try once more, then let them go.
	const gone = before.filter((b) => !trips.some((t) => t.kind === b.kind && t.tripId === b.tripId));
	if (gone.length) {
		await flushTrips(true);
		await Promise.all(gone.map((g) => writeJson(bufferKey(g), null)));
	}
	// A workday the old on-duty tracker started: its unsent points join this buffer.
	for (const t of trips) {
		if (t.kind !== 'duty' || before.some((b) => b.kind === 'duty' && b.tripId === t.tripId)) continue;
		const old = await readJson<Point[]>(legacyDutyKey(t.tripId), []);
		if (old.length) await writeJson(bufferKey(t), [...old, ...(await readJson<Point[]>(bufferKey(t), []))].slice(-5000));
		await writeJson(legacyDutyKey(t.tripId), null);
	}
	await writeJson(STATE_KEY, trips);
	if (!trips.length) {
		await writeJson(LAST_KEY, null);
		await writeJson(PROFILE_KEY, null);
		if (await backgroundRunning()) await Location.stopLocationUpdatesAsync(TRIP_TASK).catch(() => undefined);
		return 'foreground';
	}
	const fg = await Location.requestForegroundPermissionsAsync().catch(() => null);
	if (!fg || fg.status !== 'granted') return 'denied';
	const profile = profileOf(trips);
	if (await backgroundRunning()) {
		// Running with the other settings (a trip started or ended mid-day): restart with these.
		if ((await readJson<Profile>(PROFILE_KEY, 'trip')) === profile) return 'background';
		await Location.stopLocationUpdatesAsync(TRIP_TASK).catch(() => undefined);
	}
	try {
		if (!(await TaskManager.isAvailableAsync())) return 'foreground';
		const bg = await Location.requestBackgroundPermissionsAsync();
		if (bg.status !== 'granted') return 'foreground';
		const home = trips.find((t) => t.kind === 'home');
		const field = trips.find((t) => t.kind === 'field');
		const duty = profile === 'duty';
		await Location.startLocationUpdatesAsync(TRIP_TASK, {
			accuracy: duty ? Location.Accuracy.High : Location.Accuracy.BestForNavigation,
			timeInterval: duty ? 30_000 : 10_000,
			distanceInterval: duty ? DUTY_MOVE_M : MIN_MOVE_M,
			activityType: duty ? Location.ActivityType.Other : Location.ActivityType.AutomotiveNavigation,
			pausesUpdatesAutomatically: false,
			showsBackgroundLocationIndicator: true,
			foregroundService: {
				notificationTitle: duty ? 'On duty: live location on' : home ? 'Going home: live location on' : 'On my way: live location on',
				notificationBody: duty
					? 'Your location is shared with your RMC until you clock out.'
					: home
						? `Tracking your route to ${home.home.address} for your float.`
						: field && !trips.some((t) => t.kind === 'job' || t.kind === 'home')
							? `Your Lead can follow your trip to ${field.label ?? 'the customer'} until you start the visit.`
							: 'Your RMC can follow your trip until you start the work.',
				notificationColor: '#F57E16',
				killServiceOnDestroy: false,
			},
		});
		await writeJson(PROFILE_KEY, profile);
		return 'background';
	} catch {
		// Expo Go, or the phone refused: track while the app is open.
		return 'foreground';
	}
}

/** New positions from the phone (the background task, or the tracker's foreground watch). */
export async function addLocations(locations: Location.LocationObject[]) {
	const trips = await trackedTrips();
	if (!trips.length) {
		if (await backgroundRunning()) await Location.stopLocationUpdatesAsync(TRIP_TASK).catch(() => undefined);
		return;
	}
	let kept = await readJson<{ lat: number; lng: number; t: number } | null>(LAST_KEY, null);
	const duty = profileOf(trips) === 'duty';
	const minMove = duty ? DUTY_MOVE_M : MIN_MOVE_M;
	const minGap = duty ? DUTY_GAP_MS : MIN_GAP_MS;
	const fresh: Point[] = [];
	for (const loc of locations) {
		const accuracy = loc.coords.accuracy ?? 9999;
		if (accuracy > MAX_ACCURACY_M) continue;
		const p = { lat: loc.coords.latitude, lng: loc.coords.longitude, t: loc.timestamp || Date.now() };
		if (kept && metres(kept, p) < Math.max(minMove, accuracy / 2) && p.t - kept.t < minGap) continue;
		kept = p;
		fresh.push({
			lat: p.lat,
			lng: p.lng,
			accuracy: Math.round(accuracy),
			speed: loc.coords.speed != null && loc.coords.speed >= 0 ? loc.coords.speed : null,
			heading: loc.coords.heading != null && loc.coords.heading >= 0 ? loc.coords.heading : null,
			at: new Date(p.t).toISOString(),
		});
	}
	if (!fresh.length) return;
	await writeJson(LAST_KEY, kept);
	let total = 0;
	for (const t of trips) {
		const list = [...(await readJson<Point[]>(bufferKey(t), [])), ...fresh].slice(-5000);
		await writeJson(bufferKey(t), list);
		total += list.length;
	}
	emit({ type: 'pending', count: total });
	const nearHome = trips.some((t) => t.kind === 'home' && metres(t.home, fresh[fresh.length - 1]) <= NEAR_HOME_M);
	await flushTrips(nearHome || total >= FLUSH_AT);
}

let sending = false;
let lastSend = 0;

/** Send what's waiting (at most every 15 s unless now). A trip the API ended stops being tracked. */
export async function flushTrips(now = false) {
	if (sending || (!now && Date.now() - lastSend < FLUSH_MS)) return;
	sending = true;
	lastSend = Date.now();
	try {
		const token = tokenInMemory ?? (await getToken());
		if (!token) return;
		let trips = await trackedTrips();
		for (const t of trips) {
			const key = bufferKey(t);
			const waiting = await readJson<Point[]>(key, []);
			if (!waiting.length) continue;
			const batch = waiting.slice(0, 500);
			const path = t.kind === 'duty' ? 'api/v1/attendance/location' : t.kind === 'home' ? 'api/v1/aftersales/home-trip/points' : t.kind === 'field' ? `api/v1/field-trips/${t.tripId}/points` : `api/v1/aftersales/jobs/${t.jobId}/trip/points`;
			let status = 0;
			let body: { arrived?: boolean; data?: { routeKm?: number } } | null = null;
			try {
				const res = await fetch(`${API_URL}/${path}`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
					body: JSON.stringify({ points: batch }),
				});
				status = res.status;
				body = await res.json().catch(() => null);
			} catch {
				status = 0;
			}
			if ((status >= 200 && status < 300) || status === 400) {
				// Sent (or positions the server can't take: dropped rather than retried forever).
				await writeJson(key, (await readJson<Point[]>(key, [])).slice(batch.length));
				if (t.kind === 'home' && body?.arrived) {
					trips = trips.filter((x) => x !== t);
					await writeJson(key, null);
					emit({ type: 'arrived', trip: t, routeKm: body.data?.routeKm ?? t.routeKm });
				}
			} else if (status === 409 || (t.kind === 'field' && status === 404)) {
				// The trip ended elsewhere (the work started, they're home, the job moved on), or they clocked out.
				trips = trips.filter((x) => x !== t);
				await writeJson(key, null);
				emit({ type: 'ended', trip: t });
			} else if (status === 401 || status === 0) break;
		}
		await writeJson(STATE_KEY, trips);
		if (!trips.length) {
			await writeJson(LAST_KEY, null);
			await writeJson(PROFILE_KEY, null);
			if (await backgroundRunning()) await Location.stopLocationUpdatesAsync(TRIP_TASK).catch(() => undefined);
		}
		emit({ type: 'pending', count: await pendingPoints() });
	} finally {
		sending = false;
	}
}

// Defined at load, before anything mounts (the background task can start the app on its own).
if (!TaskManager.isTaskDefined(TRIP_TASK)) {
	TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TRIP_TASK, async ({ data, error }) => {
		if (error || !data?.locations?.length) return;
		await addLocations(data.locations);
	});
}
