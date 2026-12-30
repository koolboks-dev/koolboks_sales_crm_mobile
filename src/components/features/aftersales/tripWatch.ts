import { useEffect, useEffectEvent } from 'react';
import type { Socket } from 'socket.io-client';
import { useAppDispatch } from '@/store/store';
import { aftersalesTripsApi, type JobTrip, type TripPoint } from '@/store/services/aftersalesTripsApi';

// The web's useTripWatch and useDutyWatch (components/features/aftersales/TripMap.tsx): the engineers'
// new positions arrive on the socket and go straight into the cached trails, so the map moves as soon
// as a phone sends a point. A trip starting or ending, or someone clocking in or out, fetches the list
// once. While the socket is down, the screen polls instead.

/** How often to fetch while the socket is down. */
const FALLBACK_MS = 15_000;

/** New points pushed for a trip (aftersales:trip:moved). */
interface TripMoved {
	tripId: string;
	jobId: string;
	points: TripPoint[];
	last: JobTrip['last'];
	distanceM: number;
	pointCount: number;
}

/** New points for an engineer on duty (aftersales:duty:moved), or they clocked out (ended). */
interface DutyMoved extends Partial<TripMoved> {
	tripId: string;
	ended?: boolean;
}

/** Add pushed points to a cached trip (oldest first, no duplicates, the live map's cap). */
const addTo = (t: JobTrip, m: TripMoved) => {
	const seen = new Set((t.points ?? []).map((p) => `${p.at}|${p.lat}|${p.lng}`));
	const fresh = m.points.filter((p) => !seen.has(`${p.at}|${p.lat}|${p.lng}`));
	t.points = [...(t.points ?? []), ...fresh].sort((a, b) => String(a.at).localeCompare(String(b.at))).slice(-1500);
	if (m.last) t.last = m.last;
	t.distanceM = m.distanceM;
	t.pointCount = m.pointCount;
};

/** Poll while the socket is down (and only while `active`: the screen is showing). */
const useFallbackPoll = (socket: Socket | null, active: boolean, refetch: () => void) => {
	const run = useEffectEvent(refetch);
	useEffect(() => {
		if (!active) return;
		const t = setInterval(() => {
			if (!socket?.connected) run();
		}, FALLBACK_MS);
		return () => clearInterval(t);
	}, [socket, active]);
};

/**
 * Follow live trips over the socket: `jobId` = that job's trip (the job page), none = every live trip
 * this person may see (Live tracking). Only the new points come down, straight into the cache.
 */
export const useTripWatch = (socket: Socket | null, jobId: string | null, refetch: () => void, active = true) => {
	const dispatch = useAppDispatch();
	const fetchAgain = useEffectEvent(refetch);
	useEffect(() => {
		if (!socket) return;
		const watch = () => socket.emit('aftersales:trips:watch', jobId ? { jobId } : {});
		const onMoved = (m: TripMoved) => {
			if (!m?.tripId || (jobId && m.jobId !== jobId)) return;
			let known = false;
			const patch = (list: JobTrip[] | undefined) => {
				const t = list?.find((x) => x.id === m.tripId);
				if (t) {
					known = true;
					addTo(t, m);
				}
			};
			if (jobId) dispatch(aftersalesTripsApi.util.updateQueryData('getJobTrips', jobId, (draft) => patch(draft)));
			else dispatch(aftersalesTripsApi.util.updateQueryData('getLiveTrips', undefined, (draft) => patch(draft)));
			// A trip this screen doesn't have yet (it started while the socket was away): fetch once.
			if (!known) fetchAgain();
		};
		const onChanged = (e: { jobId?: string }) => {
			if (!jobId || e?.jobId === jobId) fetchAgain();
		};
		// Back after a drop (or the app coming back): join again and catch up on what was missed.
		const onConnect = () => {
			watch();
			fetchAgain();
		};
		if (socket.connected) watch();
		socket.on('connect', onConnect);
		socket.on('aftersales:trip:moved', onMoved);
		socket.on('aftersales:trip:changed', onChanged);
		return () => {
			if (socket.connected) socket.emit('aftersales:trips:unwatch', jobId ? { jobId } : {});
			socket.off('connect', onConnect);
			socket.off('aftersales:trip:moved', onMoved);
			socket.off('aftersales:trip:changed', onChanged);
		};
	}, [socket, jobId, dispatch]);
	useFallbackPoll(socket, active, refetch);
};

/**
 * Follow the engineers on duty (clocked in) on Live tracking: their new points go straight onto the
 * cached trail; a clock-in or clock-out anywhere (attendance:changed) fetches the list once. The room
 * is joined with the trips' watch (useTripWatch with no jobId), so use both together.
 */
export const useDutyWatch = (socket: Socket | null, refetch: () => void, active = true) => {
	const dispatch = useAppDispatch();
	const fetchAgain = useEffectEvent(refetch);
	useEffect(() => {
		if (!socket) return;
		const onMoved = (m: DutyMoved) => {
			if (!m?.tripId) return;
			if (m.ended || !m.points) return fetchAgain();
			let known = false;
			dispatch(
				aftersalesTripsApi.util.updateQueryData('getOnDuty', undefined, (draft) => {
					const t = draft?.find((x) => x.id === m.tripId);
					if (t) {
						known = true;
						addTo(t, m as TripMoved);
					}
				}),
			);
			if (!known) fetchAgain();
		};
		const onAttendance = () => fetchAgain();
		socket.on('aftersales:duty:moved', onMoved);
		socket.on('attendance:changed', onAttendance);
		return () => {
			socket.off('aftersales:duty:moved', onMoved);
			socket.off('attendance:changed', onAttendance);
		};
	}, [socket, dispatch]);
	useFallbackPoll(socket, active, refetch);
};
