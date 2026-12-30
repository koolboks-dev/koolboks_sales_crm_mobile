import { useCallback, useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';

// The web's hooks/useGps.ts on the phone's GPS (expo-location): high accuracy,
// no cached fix; keeps listening up to 20 s for a better reading, stopping
// early at 20 m or better.

export type Gps = { state: 'locating' } | { state: 'ok'; lat: number; lng: number; accuracy: number } | { state: 'error'; message: string };

const GOOD_ENOUGH_M = 20;
const REFINE_MS = 20000;

export const useGps = (auto = true) => {
	const [gps, setGps] = useState<Gps>(auto ? { state: 'locating' } : { state: 'error', message: '' });
	const stop = useRef<() => void>(() => undefined);

	/** Once location is allowed (or not): listen for the best fix. Runs after the permission answer. */
	const watch = useCallback(async (perm: Location.LocationPermissionResponse | null) => {
		setGps({ state: 'locating' });
		if (!perm || perm.status !== 'granted') {
			setGps({ state: 'error', message: 'Location is blocked. Allow it for this app, then try again.' });
			return;
		}
		let best: number | null = null;
		let cancelled = false;
		let sub: Location.LocationSubscription | null = null;
		const timer = setTimeout(() => stop.current(), REFINE_MS);
		stop.current = () => {
			cancelled = true;
			sub?.remove();
			clearTimeout(timer);
			stop.current = () => undefined;
		};
		try {
			const s = await Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 }, (pos) => {
				const accuracy = Math.round(pos.coords.accuracy ?? 9999);
				if (best !== null && accuracy >= best) return;
				best = accuracy;
				setGps({ state: 'ok', lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy });
				if (accuracy <= GOOD_ENOUGH_M) stop.current();
			});
			if (cancelled) s.remove();
			else sub = s;
		} catch {
			if (best === null) setGps({ state: 'error', message: "Couldn't get your location. Move outside and try again." });
			stop.current();
		}
		// Nothing within the time allowed.
		setTimeout(() => {
			if (best === null) setGps((g) => (g.state === 'locating' ? { state: 'error', message: "Couldn't get your location. Move outside and try again." } : g));
		}, REFINE_MS + 100);
	}, []);

	/** Ask for the location again (the Refresh / Try again buttons). */
	const locate = useCallback(() => {
		stop.current();
		void Location.requestForegroundPermissionsAsync()
			.catch(() => null)
			.then(watch);
	}, [watch]);

	useEffect(() => () => stop.current(), []);
	useEffect(() => {
		if (!auto) return;
		void Location.requestForegroundPermissionsAsync()
			.catch(() => null)
			.then(watch);
	}, [auto, watch]);

	/** { lat, lng, accuracyM } for the API, or {} without a fix. */
	const point = gps.state === 'ok' ? { lat: Number(gps.lat.toFixed(6)), lng: Number(gps.lng.toFixed(6)), accuracyM: gps.accuracy } : {};
	return { gps, locate, point };
};
