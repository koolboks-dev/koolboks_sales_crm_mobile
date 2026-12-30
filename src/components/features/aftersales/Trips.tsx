import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';
import * as Location from 'expo-location';
import Svg, { Circle, Polyline, Rect } from 'react-native-svg';
import { Home, MapPin, Navigation, Square } from 'lucide-react-native';
import type { Job } from '@/store/services/aftersalesApi';
import {
	HOME_FROM_STATUSES,
	TRIP_STATUSES,
	type HomePlace,
	type HomeTrip,
	type JobTrip,
	useArriveHomeMutation,
	useGetDayHomeStatusQuery,
	useGetHomeStatusQuery,
	useGetJobHomeTripsQuery,
	useGetJobTripsQuery,
	useSearchPlacesQuery,
	useStartDayHomeTripMutation,
	useStartHomeTripMutation,
	useStartTripMutation,
	useStopHomeTripMutation,
} from '@/store/services/aftersalesTripsApi';
import { newClientRef } from '@/lib/sendQueue';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { Card, SearchBox } from '@/components/ui/kit';
import Sheet from '@/components/ui/Sheet';
import Button from '@/components/ui/Button';
import Text from '@/components/ui/Text';
import MapboxMap, { canShowMap, type MapPersonMarker, type MapPin as MapDot, type MapRoute } from '@/components/ui/MapboxMap';
import { Pill, ago, distanceText, when } from './AfterSalesUi';
import { useTripWatch } from './tripWatch';
import { useLiveSocket } from '@/lib/liveSocket';

// The web's TripCard, GoingHomeCard and TripMap on the phone. The tracking itself is TripTracker
// (mounted once in the signed-in frame), which keeps going with the screen off.

/** One GPS fix (where they set off, or where they are for "I'm home"); null if none in time. */
export const gpsFix = async (ms = 15_000): Promise<Location.LocationObject | null> => {
	const perm = await Location.requestForegroundPermissionsAsync().catch(() => null);
	if (!perm || perm.status !== 'granted') return null;
	const timeout = new Promise<null>((r) => setTimeout(() => r(null), ms));
	const pos = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
	return (await Promise.race([pos, timeout])) ?? (await Location.getLastKnownPositionAsync({ maxAge: 60_000 }).catch(() => null));
};

const isStale = (t: JobTrip) => Boolean(t.live && t.last?.at && Date.now() - new Date(t.last.at).getTime() > 10 * 60_000);
const openMaps = (lat: number, lng: number) => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`);

const speedText = (s: number | null | undefined) => (s != null && s > 0.5 ? `${Math.round(s * 3.6)} km/h` : null);
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });

/**
 * The web's TripMap for one trip, on the Mapbox map: its trail from where they set off, a marker with
 * their initials where they are now (moving as new positions come in), and for a home trip the route
 * the float pays (grey) and the house. Where the map can't run, the trip is drawn to scale instead.
 */
export function TripSketch({ trip, height = 220 }: { trip: JobTrip | HomeTrip; height?: number }) {
	const map = useMemo(() => {
		const color = '#F57E16';
		const name = trip.engineer.name || 'Engineer';
		const duty = trip.kind === 'duty';
		const home = trip.kind === 'home' ? (trip as HomeTrip) : null;
		const routes: MapRoute[] = [];
		const people: MapPersonMarker[] = [];
		const pins: MapDot[] = [];
		const trail = (trip.points ?? []).map((p) => ({ lat: p.lat, lng: p.lng, title: p.at ? hhmm(p.at) : 'Position' }));
		// The route home the float pays (grey), under what they actually drove.
		if (home?.routeLine && home.routeLine.length > 1) routes.push({ id: `${trip.id}-route`, label: `${name} · route home (${home.routeKm} km, paid)`, color: '#9CA3AF', points: home.routeLine.map((p, n) => ({ ...p, title: n === 0 ? 'Finished the job' : 'Route home' })) });
		if (home) pins.push({ id: `home-${trip.id}`, lat: home.home.lat, lng: home.home.lng, title: `${name}'s home: ${home.home.address}`, kind: 'Home' });
		if (trail.length > 1)
			routes.push({
				id: trip.id,
				label: duty ? `${name} · on duty` : home ? `${name} · return trip` : `${name} · ${trip.jobNumber ?? ''}`,
				color,
				points: trail.length > 2 ? [{ ...trail[0]!, title: duty ? 'Clocked in' : home ? 'Finished the job' : 'Set off' }, ...trail.slice(1)] : trail,
			});
		const here = trip.last ?? trip.start;
		if (here)
			people.push({
				id: trip.id,
				name,
				color,
				lat: here.lat,
				lng: here.lng,
				detail: [
					duty ? `On duty since ${hhmm(trip.startedAt)}` : home ? `${trip.live ? 'Return trip' : 'Return trip done'} after ${trip.jobNumber ?? 'the job'} · ${distanceText(home.remainingM)} to go` : `${trip.live ? 'On the way to' : 'Went to'} ${trip.job?.contactName ?? trip.jobNumber ?? 'the job'}${trip.jobNumber ? ` (${trip.jobNumber})` : ''}`,
					home ? `Route home ${home.routeKm} km (on the float) · driven ${distanceText(trip.distanceM)}${home.offRoute ? ' · went off the route' : ''}` : `${distanceText(trip.distanceM)} ${duty ? 'today' : 'so far'}${speedText(trip.last?.speed) ? ` · ${speedText(trip.last?.speed)}` : ''}`,
					trip.live ? `Last seen ${ago(trip.last?.at)}` : home ? (home.paid ? 'Got home' : 'Stopped before getting home') : trip.endReason === 'arrived' ? 'Arrived (checked in)' : 'Trip ended',
				],
			});
		return { routes, people, pins };
	}, [trip]);
	if (canShowMap) {
		if (!map.people.length) {
			return (
				<View style={{ height: 120, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderStyle: 'dashed' }}>
					<Text tone="tertiary" size={13}>
						Waiting for the first position from the engineer’s phone…
					</Text>
				</View>
			);
		}
		return <MapboxMap routes={map.routes} pins={map.pins} people={map.people} fitKey={trip.id} height={height} label={trip.kind === 'home' ? 'Return trip' : 'Trip'} />;
	}
	return <TripDrawing trip={trip} height={height} />;
}

/** The trip drawn to scale, where the map can't run: the trail, where it started and where they are now, the route home and the house. */
function TripDrawing({ trip, height }: { trip: JobTrip | HomeTrip; height: number }) {
	const { colors } = useTheme();
	const [width, setWidth] = useState(0);
	const home = trip.kind === 'home' ? (trip as HomeTrip) : null;
	const trail = (trip.points ?? []).map((p) => ({ lat: p.lat, lng: p.lng }));
	if (!trail.length && trip.start) trail.push(trip.start);
	if (trip.last) trail.push({ lat: trip.last.lat, lng: trip.last.lng });
	const route = home?.routeLine ?? [];
	const all = [...trail, ...route, ...(home ? [home.home] : [])];
	if (!all.length) return null;
	const lats = all.map((p) => p.lat);
	const lngs = all.map((p) => p.lng);
	const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
	const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
	const spanX = Math.max((maxLng - minLng) * k, 0.002);
	const spanY = Math.max(maxLat - minLat, 0.002);
	const pad = 18;
	const scale = width ? Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY) : 0;
	const ox = pad + (width - pad * 2 - (maxLng - minLng) * k * scale) / 2;
	const oy = pad + (height - pad * 2 - (maxLat - minLat) * scale) / 2;
	const x = (lng: number) => ox + (lng - minLng) * k * scale;
	const y = (lat: number) => height - oy - (lat - minLat) * scale;
	const line = (ps: { lat: number; lng: number }[]) => ps.map((p) => `${x(p.lng)},${y(p.lat)}`).join(' ');
	const now = trip.last ?? null;
	return (
		<View style={{ gap: 6 }}>
			<View
				onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
				accessibilityRole="image"
				accessibilityLabel={home ? `Route home to ${home.home.address}, and the trail driven` : 'The trail driven on this trip'}
				style={{ height, borderRadius: 10, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}
			>
				{width ? (
					<Svg width={width} height={height}>
						{route.length > 1 ? <Polyline points={line(route)} fill="none" stroke={colors.textTertiary} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" opacity={0.35} /> : null}
						{trail.length > 1 ? <Polyline points={line(trail)} fill="none" stroke={colors.brandOrange} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" /> : null}
						{trip.start ? <Circle cx={x(trip.start.lng)} cy={y(trip.start.lat)} r={6} fill={colors.surface} stroke={colors.textSecondary} strokeWidth={2} /> : null}
						{home ? <Rect x={x(home.home.lng) - 7} y={y(home.home.lat) - 7} width={14} height={14} rx={3} fill="#2563eb" stroke="#fff" strokeWidth={2} /> : null}
						{now ? <Circle cx={x(now.lng)} cy={y(now.lat)} r={7} fill={trip.live ? '#16A34A' : colors.textTertiary} stroke="#fff" strokeWidth={2} /> : null}
					</Svg>
				) : null}
			</View>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
				<Text tone="tertiary" size={11}>○ start</Text>
				<Text size={11} style={{ color: colors.brandOrange }}>— driven</Text>
				{home ? <Text tone="tertiary" size={11}>━ route home ({home.routeKm} km, paid)</Text> : null}
				{home ? <Text size={11} style={{ color: '#2563eb' }}>■ home</Text> : null}
				<Text size={11} style={{ color: '#16A34A' }}>● {trip.live ? 'now' : 'last position'}</Text>
				{now ? (
					<Text size={11} style={{ color: colors.brandOrangeText }} onPress={() => openMaps(now.lat, now.lng)} accessibilityRole="link">
						Open in maps
					</Text>
				) : null}
			</View>
		</View>
	);
}

const LiveTag = ({ stale, at }: { stale?: boolean; at?: string | null }) => <Pill text={stale ? `No signal · ${ago(at)}` : 'Live'} color={stale ? '#b45309' : '#16A34A'} />;

const END_TEXT: Record<string, string> = { work_started: 'Location off: the work started', arrived: 'Arrived: checked in', stopped: 'Stopped', replaced: 'Ended: went to another job first', timeout: 'Ended: no position for hours' };

/**
 * "On my way": before check-in. The engineer starts their trip when they leave for the customer; the
 * phone shares its live location through check-in, until the next step (diagnosis, or the task type's
 * next stage) turns it off. No stop button. The RMC and supervisors see the trip here.
 */
export function TripCard({ job, mine, canStart, oversees }: { job: Job; mine: boolean; canStart: boolean; oversees: boolean }) {
	// The engineer's own card: a slow refresh, as before.
	const trips = useGetJobTripsQuery(job.id, { skip: !mine && !oversees, pollingInterval: mine ? 30_000 : 0 });
	const list = trips.data ?? [];
	const live = list.find((t) => t.live) ?? null;
	// The RMC and supervisors follow the trip live on the socket (polls while it's down); the engineer's own card needs no socket.
	const watching = oversees && !mine;
	const socket = useLiveSocket(watching);
	useTripWatch(socket, job.id, trips.refetch, watching);
	const [start, starting] = useStartTripMutation();
	const [locating, setLocating] = useState(false);
	const revisit = ['pending', 'rework', 'awaiting_customer', 'awaiting_payment'].includes(job.status);
	const startable = canStart && mine && TRIP_STATUSES.includes(job.status) && (!job.checkedInAt || revisit);
	if (!live && !startable && !(oversees && list.length)) return null;

	const begin = async () => {
		setLocating(true);
		const pos = await gpsFix(12_000);
		setLocating(false);
		if (!pos) toastError("Couldn't get your location yet. The trip starts anyway: allow location for Koolboks OS.");
		try {
			await start({ jobId: job.id, lat: pos?.coords.latitude ?? null, lng: pos?.coords.longitude ?? null, accuracy: pos?.coords.accuracy != null ? Math.round(pos.coords.accuracy) : null, clientRef: newClientRef() }).unwrap();
			toastSuccess('Trip started: your RMC can follow you live until you start the work after check-in.');
		} catch (e) {
			toastError(apiErrorMessage(e, "Couldn't start the trip"));
		}
	};
	const shown = live ?? list[0] ?? null;
	const arrived = Boolean(live && job.checkedInAt && new Date(job.checkedInAt).getTime() >= new Date(live.startedAt).getTime());
	const who = mine ? 'You' : (live?.engineer.name ?? 'The engineer');
	return (
		<Card title={live ? 'On my way: live' : 'On my way'} aside={live ? <LiveTag stale={isStale(live)} at={live.last?.at} /> : undefined}>
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					{live
						? arrived
							? `${who} arrived and checked in ${when(job.checkedInAt)} after ${distanceText(live.distanceM)}; last position ${ago(live.last?.at)}.${mine ? ' Your location stays shared until you start the next step.' : ''}`
							: `${mine ? 'You are' : `${who} is`} on the way since ${when(live.startedAt)} · ${distanceText(live.distanceM)} so far · last position ${ago(live.last?.at)}.${mine ? ' It keeps sharing with the screen off; it goes off when you start the next step after check-in.' : ''}`
						: startable
							? 'Before you leave (home, the office, your last job), start your trip. Your phone shares its live location with your RMC through check-in, until you start the next step (diagnosis, or your task’s next phase).'
							: shown
								? `Last trip: ${when(shown.startedAt)} → ${shown.endedAt ? when(shown.endedAt) : '…'} · ${distanceText(shown.distanceM)} · ${END_TEXT[shown.endReason ?? ''] ?? 'Ended'}`
								: ''}
				</Text>
				{shown ? <TripSketch trip={shown} /> : null}
				{startable && !live ? <Button title={list.length ? 'Start my trip again' : 'Start my trip'} icon={<Navigation size={16} color="#fff" />} onPress={begin} loading={locating || starting.isLoading} /> : null}
			</View>
		</Card>
	);
}

/** What happened to a home trip, in a line. */
const homeSummary = (t: HomeTrip, you: boolean) => {
	const who = you ? 'You' : (t.engineer.name ?? 'The engineer');
	if (t.live) return `${who} ${you ? 'are' : 'is'} going home to ${t.home.address} · ${distanceText(t.remainingM)} to go · last position ${ago(t.last?.at)}.`;
	if (t.paid) return `${who} got home ${when(t.arrivedAt)}. ${t.routeKm} km (the route home${t.routeSource === 'road' ? ' by road' : ', straight line'}) is on the float; driven: ${distanceText(t.distanceM)}.`;
	return `${who} stopped before getting home (${when(t.endedAt)}): nothing was added to the float.`;
};

/**
 * Going home, on a finished job. The engineer taps Going home, searches for their house address (or
 * takes the one they saved) and sets off: the phone shares its live location until they get there.
 * The float adds the route from here to the house, worked out now; going off course adds nothing.
 */
export function GoingHomeCard({ job, mine, canStart, oversees }: { job: Job; mine: boolean; canStart: boolean; oversees: boolean }) {
	const finished = HOME_FROM_STATUSES.includes(job.status);
	const engineer = mine && canStart && finished;
	const status = useGetHomeStatusQuery(job.id, { skip: !engineer, pollingInterval: 30_000 });
	const trips = useGetJobHomeTripsQuery(job.id, { skip: !finished || (!mine && !oversees), pollingInterval: 30_000 });
	const [picking, setPicking] = useState(false);
	const [arrive, arriving] = useArriveHomeMutation();
	const [stop, stopping] = useStopHomeTripMutation();
	const [locating, setLocating] = useState(false);
	if (!finished) return null;
	const st = status.data;
	const list = trips.data ?? [];
	const own = st?.trip && st.trip.jobId === job.id ? st.trip : null;
	const shown = own ?? list[0] ?? null;
	const startable = Boolean(engineer && st?.can && !own?.live);
	if (!shown && !startable && !(engineer && st?.reason)) return null;

	const imHome = async () => {
		setLocating(true);
		const pos = await gpsFix();
		setLocating(false);
		try {
			const t = await arrive({ lat: pos?.coords.latitude ?? null, lng: pos?.coords.longitude ?? null }).unwrap();
			toastSuccess(`Welcome home. ${t.routeKm} km is on your float.`);
		} catch (e) {
			toastError(apiErrorMessage(e, "Couldn't end the trip"));
		}
	};
	const stopIt = () =>
		Alert.alert('Stop going home?', 'Your location goes off and nothing is added to your float for this trip.', [
			{ text: 'Keep going', style: 'cancel' },
			{
				text: 'Stop',
				style: 'destructive',
				onPress: async () => {
					try {
						await stop().unwrap();
						toastSuccess('Stopped. Nothing was added to your float.');
					} catch (e) {
						toastError(apiErrorMessage(e, "Couldn't stop"));
					}
				},
			},
		]);

	return (
		<Card title={shown?.live ? 'Going home: live' : 'Going home'} aside={shown?.live ? <LiveTag /> : undefined}>
			<View style={{ padding: 16, gap: 12 }}>
				{shown ? (
					<Text tone="secondary" size={13}>
						{homeSummary(shown, Boolean(own))}
						{shown.live ? ` The float adds ${shown.routeKm} km (the route home${shown.routeSource === 'road' ? ' by road' : ', straight line'}) once ${own ? 'you get' : 'they get'} home; going off course adds nothing.` : ''}
						{shown.live && shown.offRoute ? <Text size={13} style={{ color: '#b45309' }}>{` Off the route (${distanceText(shown.offRouteM)} away at most).`}</Text> : null}
					</Text>
				) : (
					<Text tone="secondary" size={13}>
						{startable ? 'Done for the day? Tap Going home and pick your house address. Your location is shared until you get there, and your float adds the route from here to your house (not the distance you drive).' : st?.reason}
					</Text>
				)}
				{shown ? <TripSketch trip={shown} height={own ? 220 : 260} /> : null}
				{engineer && own?.live ? (
					<View style={{ flexDirection: 'row', gap: 10 }}>
						<Button title="Stop" variant="outline" icon={<Square size={16} />} onPress={stopIt} loading={stopping.isLoading} style={{ flex: 1 }} />
						<Button title="I'm home" icon={<Home size={16} color="#fff" />} onPress={imHome} loading={locating || arriving.isLoading} style={{ flex: 1 }} />
					</View>
				) : startable ? (
					<Button title="Going home" icon={<Home size={16} color="#fff" />} onPress={() => setPicking(true)} />
				) : null}
			</View>
			{picking && st ? <PickHome jobId={job.id} saved={st.home} onClose={() => setPicking(false)} /> : null}
		</Card>
	);
}

const useDebounced = (v: string, ms = 350) => {
	const [d, setD] = useState(v);
	useEffect(() => {
		const t = setTimeout(() => setD(v), ms);
		return () => clearTimeout(t);
	}, [v, ms]);
	return d;
};

/**
 * Search for the house address (or take the saved one), then set off from where the phone is. From a
 * job's page (jobId), or from My jobs' Return trip: the job sent for review last today.
 */
function PickHome({ jobId, saved, onClose }: { jobId?: string; saved: { address: string; lat: number; lng: number } | null; onClose: () => void }) {
	const { colors } = useTheme();
	const [text, setText] = useState('');
	const q = useDebounced(text.trim());
	const [here, setHere] = useState<Location.LocationObject | null>(null);
	const [locating, setLocating] = useState(true);
	const savedPlace = saved ? { label: 'Saved home', address: saved.address, lat: saved.lat, lng: saved.lng } : null;
	const [picked, setPicked] = useState<HomePlace | null>(savedPlace);
	const [startFromJob, startingFromJob] = useStartHomeTripMutation();
	const [startForDay, startingForDay] = useStartDayHomeTripMutation();
	const starting = { isLoading: startingFromJob.isLoading || startingForDay.isLoading };
	useEffect(() => {
		let live = true;
		void gpsFix().then((p) => {
			if (!live) return;
			setHere(p);
			setLocating(false);
		});
		return () => {
			live = false;
		};
	}, []);
	const found = useSearchPlacesQuery({ q, ...(here ? { lat: here.coords.latitude, lng: here.coords.longitude } : {}) }, { skip: q.length < 3 });
	const places = found.data ?? [];

	const setOff = async () => {
		if (!picked) return;
		let pos = here;
		if (!pos) {
			setLocating(true);
			pos = await gpsFix();
			setLocating(false);
			setHere(pos);
		}
		if (!pos) return toastError("Can't get your location: allow location for Koolboks OS and move to open sky, then try again.");
		try {
			const body = {
				lat: pos.coords.latitude,
				lng: pos.coords.longitude,
				accuracy: pos.coords.accuracy != null ? Math.round(pos.coords.accuracy) : null,
				address: picked.address,
				homeLat: picked.lat,
				homeLng: picked.lng,
				clientRef: newClientRef(),
			};
			const t = await (jobId ? startFromJob({ jobId, ...body }) : startForDay(body)).unwrap();
			toastSuccess(`On your way home: ${t.routeKm} km goes on your float when you get there.`);
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e, "Couldn't start going home"));
		}
	};

	const option = (p: HomePlace, key: string) => {
		const on = picked?.address === p.address && picked.lat === p.lat;
		return (
			<Pressable
				key={key}
				onPress={() => setPicked(p)}
				accessibilityRole="radio"
				accessibilityState={{ checked: on }}
				style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', borderWidth: 1, borderRadius: 10, padding: 12, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : colors.surface }}
			>
				<MapPin size={16} color={colors.brandOrange} style={{ marginTop: 2 }} />
				<View style={{ flex: 1 }}>
					<Text weight="medium">{p.label}</Text>
					<Text tone="secondary" size={12}>
						{p.address}
					</Text>
				</View>
			</Pressable>
		);
	};

	return (
		<Sheet visible onClose={onClose} title="Going home" maxHeight="92%">
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					Search for your house address. Your location is shared until you get there (also with the screen off); your float adds the route from here to your house.
				</Text>
				<SearchBox value={text} onChangeText={setText} placeholder="Search your house address" />
				{savedPlace && !q ? option(savedPlace, 'saved') : null}
				{places.map((p, i) => option(p, `${p.lat},${p.lng},${i}`))}
				{q.length >= 3 && found.isFetching ? (
					<Text tone="tertiary" size={13}>
						Searching…
					</Text>
				) : q.length >= 3 && !places.length ? (
					<Text tone="tertiary" size={13}>
						No address found. Try the street and area, e.g. “12 Allen Avenue, Ikeja”.
					</Text>
				) : null}
				<Text size={12} style={{ color: here ? colors.textTertiary : colors.warning }}>
					{here ? `Setting off from where you are now (±${Math.round(here.coords.accuracy ?? 0)} m).` : locating ? 'Getting your location…' : "Can't get your location yet: allow location for Koolboks OS."}
				</Text>
				<View style={{ flexDirection: 'row', gap: 10 }}>
					<Button title="Cancel" variant="outline" onPress={onClose} style={{ flex: 1 }} />
					<Button title="Set off" onPress={setOff} disabled={!picked} loading={starting.isLoading || (locating && !here)} style={{ flex: 1 }} />
				</View>
			</View>
		</Sheet>
	);
}

/**
 * My jobs' Return trip (web: GoingHomeCard ReturnHomeButton): shows once the engineer has sent a job
 * for review today. They pick their house address and set off; the float adds the route home when they
 * get there. While they're on the way: how far to go, I'm home and Stop.
 */
export function ReturnHomeButton() {
	const status = useGetDayHomeStatusQuery(undefined, { pollingInterval: 60_000, refetchOnMountOrArgChange: true });
	const [picking, setPicking] = useState(false);
	const [arrive, arriving] = useArriveHomeMutation();
	const [stop, stopping] = useStopHomeTripMutation();
	const [locating, setLocating] = useState(false);
	const st = status.data;
	const trip = st?.trip ?? null;
	const live = Boolean(trip?.live);
	if (!st || (!st.can && !live && !trip?.paid)) return null;

	const imHome = async () => {
		setLocating(true);
		const pos = await gpsFix();
		setLocating(false);
		try {
			const t = await arrive({ lat: pos?.coords.latitude ?? null, lng: pos?.coords.longitude ?? null }).unwrap();
			toastSuccess(`Welcome home. ${t.routeKm} km is on your float.`);
		} catch (e) {
			toastError(apiErrorMessage(e, "Couldn't end the trip"));
		}
	};
	const stopIt = () =>
		Alert.alert('Stop the trip home?', 'Your location goes off and nothing is added to your float for this trip.', [
			{ text: 'Keep going', style: 'cancel' },
			{
				text: 'Stop',
				style: 'destructive',
				onPress: async () => {
					try {
						await stop().unwrap();
						toastSuccess('Stopped. Nothing was added to your float.');
					} catch (e) {
						toastError(apiErrorMessage(e, "Couldn't stop"));
					}
				},
			},
		]);

	return (
		<Card title={live ? 'Return trip: live' : 'Return trip'} aside={live ? <LiveTag /> : undefined}>
			<View style={{ padding: 16, gap: 12 }}>
				{live && trip ? (
					<>
						<Text tone="secondary" size={13}>
							On your way home to {trip.home.address}: {distanceText(trip.remainingM)} to go. {trip.routeKm} km goes on your float when you get there.
						</Text>
						<View style={{ flexDirection: 'row', gap: 10 }}>
							<Button title="Stop" variant="outline" icon={<Square size={16} />} onPress={stopIt} loading={stopping.isLoading} style={{ flex: 1 }} />
							<Button title="I'm home" icon={<Home size={16} color="#fff" />} onPress={imHome} loading={locating || arriving.isLoading} style={{ flex: 1 }} />
						</View>
					</>
				) : trip?.paid ? (
					<Text tone="secondary" size={13}>
						You got home {when(trip.arrivedAt)}: {trip.routeKm} km is on your float.
					</Text>
				) : (
					<>
						<Text tone="secondary" size={13}>
							Done for the day? Pick your house address and set off: your float adds the route home{st.job ? ` from ${st.job.jobNumber}` : ''} once you get there.
						</Text>
						<Button title="Return trip" icon={<Home size={16} color="#fff" />} onPress={() => setPicking(true)} />
					</>
				)}
			</View>
			{picking ? <PickHome saved={st.home} onClose={() => setPicking(false)} /> : null}
		</Card>
	);
}
