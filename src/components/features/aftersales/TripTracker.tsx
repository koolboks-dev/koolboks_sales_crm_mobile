import React, { useEffect, useMemo, useState } from 'react';
import { AppState, Linking, Pressable, View } from 'react-native';
import * as Location from 'expo-location';
import { router, type Href } from 'expo-router';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useAppDispatch, useAppSelector } from '@/store/store';
import { baseApi } from '@/store/services/baseApi';
import { useGetMyHomeTripQuery, useGetMyTripQuery } from '@/store/services/aftersalesTripsApi';
import { useGetMyFieldTripQuery } from '@/store/services/fieldTripsApi';
import { useGetTodayAttendanceQuery } from '@/store/services/attendanceApi';
import { addLocations, flushTrips, metres, onTracking, profileOf, rememberTripToken, setTrackedTrips, type Tracked, type TrackingMode } from '@/lib/tripTracking';
import { toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Text from '@/components/ui/Text';
import { TAB_BAR_SPACE } from '@/components/shell/TabBar';
import { distanceText } from './AfterSalesUi';

/**
 * The engineer's live location while a trip is on (the web's TripTracker and HomeTripTracker): their
 * trip to a job ("On my way", until the work starts) and going home after a job (until they get
 * there), and the engineer's workday (the web's DutyTracker: on duty from clock-in until they clock
 * out, for Live tracking and the Team map). Tracking runs in the background where the phone allows it
 * ("Allow all the time"), so it goes on with the screen off or the app closed; otherwise while the app
 * is open. A pill over the tab bar says a trip is on (on duty alone: only when it can't track with the
 * app closed). Mounted once in the signed-in frame.
 */
export default function TripTracker() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const { canAccess } = usePrivilege();
	const token = useAppSelector((s) => s.auth.token);
	const engineer = canAccess('myJobs', 'edit');
	const poll = { skip: !engineer, pollingInterval: 120_000, refetchOnFocus: true, refetchOnReconnect: true } as const;
	const jobTrip = useGetMyTripQuery(undefined, poll);
	const homeTrip = useGetMyHomeTripQuery(undefined, poll);
	// Field movement tracking (any department: Repossession's "On my way" to a case), for anyone signed in.
	const fieldTrip = useGetMyFieldTripQuery(undefined, { skip: !token, pollingInterval: 120_000, refetchOnFocus: true, refetchOnReconnect: true });
	// On duty: clocked in today and not clocked out (an engineer's workday is shared live).
	const today = useGetTodayAttendanceQuery(undefined, { skip: !engineer, pollingInterval: 300_000, refetchOnFocus: true, refetchOnReconnect: true });
	const day = today.data?.data;
	const checkin = day?.checkin;
	const dutyId = engineer && day?.hasCheckedIn && !day.isClockedOut && checkin && !checkin.clockOutTime ? checkin.id : null;
	const todayRefetch = today.refetch;
	const [mode, setMode] = useState<TrackingMode>('foreground');
	const [pending, setPending] = useState(0);

	useEffect(() => rememberTripToken(token ?? null), [token]);

	const job = jobTrip.data?.live ? jobTrip.data : null;
	const home = homeTrip.data?.live ? homeTrip.data : null;
	const field = fieldTrip.data?.data?.live ? fieldTrip.data.data : null;
	const fieldRefetch = fieldTrip.refetch;
	const tracked = useMemo<Tracked[]>(
		() => [
			...(job?.jobId ? [{ kind: 'job' as const, tripId: job.id, jobId: job.jobId, jobNumber: job.jobNumber }] : []),
			...(home ? [{ kind: 'home' as const, tripId: home.id, jobId: home.jobId, home: home.home, routeKm: home.routeKm }] : []),
			...(field ? [{ kind: 'field' as const, tripId: field.id, jobId: null, label: field.subject.label }] : []),
			...(dutyId ? [{ kind: 'duty' as const, tripId: dutyId, jobId: null }] : []),
		],
		// Only a different trip restarts tracking (not each refetch).
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[job?.id, home?.id, field?.id, dutyId],
	);
	const trips = tracked.filter((t) => t.kind !== 'duty');
	// Wait for every answer before stopping anything (a slow answer isn't "no trip").
	const fieldKnown = Boolean(token) && !fieldTrip.isLoading && !fieldTrip.isError;
	const known = (engineer && !jobTrip.isLoading && !homeTrip.isLoading && !today.isLoading && !jobTrip.isError && !homeTrip.isError && !today.isError) || (!engineer && fieldKnown);

	useEffect(() => {
		if (!known) return;
		let live = true;
		void setTrackedTrips(tracked).then((m) => live && setMode(m));
		return () => {
			live = false;
		};
	}, [known, tracked]);

	// Signed out, or not an engineer: nothing goes on in the background.
	useEffect(() => {
		if (!token) void setTrackedTrips([]);
	}, [token]);

	// Only while the app is open (no background permission, Expo Go): watch here.
	const watching = tracked.length > 0 && mode === 'foreground';
	// On duty alone: a lighter watch (a point every 30 m or so) than a trip's.
	const dutyOnly = profileOf(tracked) === 'duty';
	useEffect(() => {
		if (!watching) return;
		let sub: Location.LocationSubscription | null = null;
		let cancelled = false;
		const options = dutyOnly ? { accuracy: Location.Accuracy.High, timeInterval: 15_000, distanceInterval: 15 } : { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 5_000, distanceInterval: 10 };
		void Location.watchPositionAsync(options, (loc) => void addLocations([loc]))
			.then((s) => (cancelled ? s.remove() : (sub = s)))
			.catch(() => setMode('denied'));
		return () => {
			cancelled = true;
			sub?.remove();
		};
	}, [watching, dutyOnly]);

	// Send what waited: every 15 s while open, and when the app comes back.
	useEffect(() => {
		if (!tracked.length) return;
		const timer = setInterval(() => void flushTrips(), 15_000);
		const sub = AppState.addEventListener('change', (s) => s === 'active' && void flushTrips(true));
		return () => {
			clearInterval(timer);
			sub.remove();
		};
	}, [tracked.length]);

	// The API ended a trip (got home, the work started): say so and refresh what shows it.
	useEffect(
		() =>
			onTracking((e) => {
				if (e.type === 'pending') return setPending(e.count);
				if (e.type === 'arrived') toastSuccess(`Welcome home. ${e.routeKm} km is on your float.`);
				if (e.trip.kind === 'field') return void fieldRefetch();
				// Clocked out (here, on the web, or at the end of the day).
				if (e.trip.kind === 'duty') return void todayRefetch();
				dispatch(baseApi.util.invalidateTags([{ type: 'AfterSales', id: 'TRIP-MINE' }, { type: 'AfterSales', id: 'HOME-TRIP-MINE' }, { type: 'AfterSales', id: 'TRIPS-LIVE' }, ...(e.trip.jobId ? [{ type: 'AfterSales' as const, id: e.trip.jobId }, { type: 'AfterSales' as const, id: `HOME-${e.trip.jobId}` }, { type: 'AfterSales' as const, id: `TRIPS-${e.trip.jobId}` }] : [])]));
			}),
		[dispatch, fieldRefetch, todayRefetch],
	);

	if (!tracked.length) return null;
	const bad = mode === 'denied';
	// On duty, no trip: quiet while it tracks with the app closed; otherwise say what's wrong.
	if (!trips.length) {
		if (mode === 'background') return null;
		return (
			<View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: TAB_BAR_SPACE + 8, alignItems: 'center', paddingHorizontal: 16 }}>
				<Pressable
					onPress={() => void Linking.openSettings()}
					accessibilityRole="button"
					accessibilityLiveRegion="polite"
					style={{ flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 460, borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.surface, borderColor: bad ? colors.error : colors.border, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4 }}
				>
					<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: bad ? colors.error : colors.warning }} />
					<Text size={13} numberOfLines={2} style={{ flexShrink: 1 }}>
						{bad ? "Location is blocked: allow it, you're on duty and your location is shared until you clock out" : 'On duty: your location is shared only while the app is open. Allow location "all the time" to share it with the app closed'}
					</Text>
				</Pressable>
			</View>
		);
	}
	const t = home ?? job;
	const left = home?.last ? metres(home.last, home.home) : null;
	const text = bad
		? 'Location is blocked: allow it for Koolboks OS so your trip counts'
		: home
			? `Going home · ${left != null ? `${distanceText(left)} to go · ` : ''}${home.routeKm} km on your float when you arrive`
			: job
				? `Live location on · on the way to ${job.jobNumber ?? 'the job'}`
				: `Live location on · on the way to ${field?.subject.label ?? 'the customer'} (until you start the visit)`;
	return (
		<View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: TAB_BAR_SPACE + 8, alignItems: 'center', paddingHorizontal: 16 }}>
			<Pressable
				onPress={() => (bad ? void Linking.openSettings() : t?.jobId ? router.push(`/aftersales/job/${t.jobId}` as Href) : undefined)}
				accessibilityRole="button"
				accessibilityLiveRegion="polite"
				style={{ flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 460, borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.surface, borderColor: bad ? colors.error : colors.border, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4 }}
			>
				<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: bad ? colors.error : '#16A34A' }} />
				<Text size={13} numberOfLines={2} style={{ flexShrink: 1 }}>
					{text}
					{mode === 'foreground' && !bad ? ' · keep the app open (allow location "all the time" to track with it closed)' : ''}
					{pending > 6 ? ` · ${pending} points waiting for internet` : ''}
				</Text>
			</Pressable>
		</View>
	);
}
