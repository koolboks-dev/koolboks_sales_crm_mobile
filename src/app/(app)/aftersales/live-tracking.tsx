import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { type HomeTrip, type JobTrip, distanceText, useGetLiveTripsQuery, useGetOnDutyQuery } from '@/store/services/aftersalesTripsApi';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, EmptyState, Select } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import MapboxMap, { canShowMap, type MapPersonMarker, type MapPin, type MapRoute } from '@/components/ui/MapboxMap';
import { when } from '@/components/features/aftersales/AfterSalesUi';
import { type Activity, ACTIVITY, ACTIVITY_ORDER, activityAt, activityJob, activityNow } from '@/components/features/aftersales/tripActivity';
import { useDutyWatch, useTripWatch } from '@/components/features/aftersales/tripWatch';
import { useLiveSocket } from '@/lib/liveSocket';
/** A live engineer who hasn't sent a position for this long: phone off or no signal. */
const STALE_MS = 3 * 60_000;
const HOME_ROUTE = '#9CA3AF';

const ago = (at: string | null | undefined, now: number) => {
	if (!at) return 'no position yet';
	const min = Math.max(0, Math.round((now - new Date(at).getTime()) / 60000));
	if (min < 1) return 'just now';
	if (min < 60) return `${min} min ago`;
	return `${Math.floor(min / 60)} h ${min % 60} min ago`;
};
const isStale = (t: JobTrip, now: number) => t.live && (!t.last?.at || now - new Date(t.last.at).getTime() > STALE_MS);
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });
const speedText = (s: number | null | undefined) => (s != null && s > 0.5 ? `${Math.round(s * 3.6)} km/h` : null);

/**
 * The web's TripMap with byActivity, for the map: each engineer's trail coloured by what they were
 * doing (on the way to a job, at the job, return trip, on duty), a marker with their initials where
 * they are now, and on a return trip the route the float pays (grey) and the house.
 */
function mapData(trips: (JobTrip | HomeTrip)[], now: number) {
	const routes: MapRoute[] = [];
	const people: MapPersonMarker[] = [];
	const pins: MapPin[] = [];
	for (const t of trips) {
		const name = t.engineer.name || 'Engineer';
		const duty = t.kind === 'duty';
		const home = t.kind === 'home' ? (t as HomeTrip) : null;
		const trail = (t.points ?? []).map((p) => ({ lat: p.lat, lng: p.lng, title: p.at ? hhmm(p.at) : 'Position' }));
		if (home?.routeLine && home.routeLine.length > 1) {
			routes.push({ id: `${t.id}-route`, label: `${name} · route home (${home.routeKm} km, paid)`, color: HOME_ROUTE, points: home.routeLine.map((p, n) => ({ ...p, title: n === 0 ? 'Finished the job' : 'Route home' })) });
		}
		if (home) pins.push({ id: `home-${t.id}`, lat: home.home.lat, lng: home.home.lng, title: `${name}'s home: ${home.home.address}` });
		if (trail.length > 1) {
			// One line per stretch of the same activity; each starts where the last ended, so the trail stays joined.
			const kinds = (t.points ?? []).map((p) => activityAt(t, p.at));
			let from = 0;
			for (let n = 1; n <= trail.length; n++) {
				if (n < trail.length && kinds[n] === kinds[from]) continue;
				const kind: Activity = kinds[from];
				const stretch = trail.slice(Math.max(0, from - 1), n);
				if (stretch.length > 1) routes.push({ id: `${t.id}-${from}`, label: `${name} · ${ACTIVITY[kind].label.toLowerCase()}`, color: ACTIVITY[kind].color, lineOnly: true, points: stretch });
				from = n;
			}
			// Where the trail began, as its one stop.
			routes.push({ id: `${t.id}-start`, label: name, color: ACTIVITY[kinds[0]].color, points: [{ ...trail[0], title: duty ? 'Clocked in' : home ? 'Finished the job' : 'Set off' }] });
		}
		const here = t.last ?? t.start;
		if (!here) continue;
		people.push({
			id: t.id,
			name,
			color: ACTIVITY[activityNow(t)].color,
			lat: here.lat,
			lng: here.lng,
			detail: [
				duty
					? `On duty since ${hhmm(t.startedAt)}`
					: home
						? `Return trip after ${t.jobNumber ?? 'the job'} · ${distanceText(home.remainingM)} to go`
						: `On the way to ${t.job?.contactName ?? t.jobNumber ?? 'the job'}${t.jobNumber ? ` (${t.jobNumber})` : ''}`,
				home
					? `Route home ${home.routeKm} km (on the float) · driven ${distanceText(t.distanceM)}${home.offRoute ? ' · went off the route' : ''}`
					: `${distanceText(t.distanceM)} ${duty ? 'today' : 'so far'}${speedText(t.last?.speed) ? ` · ${speedText(t.last?.speed)}` : ''}`,
				`Last seen ${ago(t.last?.at, now)}`,
			],
		});
	}
	return { routes, people, pins };
}

/**
 * Live tracking (web: app/aftersales/live-tracking; the Live Tracking permission): every engineer on
 * duty (clock-in to clock-out) and every engineer on the way to a job or heading home, on one map.
 * Someone on a trip shows as the trip; everyone else clocked in shows where they are, with their trail
 * since clock-in. Tap one in the list to follow them alone. New positions arrive on the socket as the
 * phones send them (as on the web); while it's down, the screen fetches every 15 s.
 */
export default function LiveTracking() {
	const router = useRouter();
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const allowed = canAccess('liveTracking', 'view');
	// Only poll (when the socket is down) while this screen is the one showing.
	const [focused, setFocused] = useState(true);
	useFocusEffect(
		useCallback(() => {
			setFocused(true);
			return () => setFocused(false);
		}, []),
	);
	const opts = { skip: !allowed, refetchOnMountOrArgChange: true } as const;
	const live = useGetLiveTripsQuery(undefined, opts);
	useApiError(live.isError, live.error, "Couldn't load the live trips.");
	const duty = useGetOnDutyQuery(undefined, opts);
	useApiError(duty.isError, duty.error, "Couldn't load who's on duty.");
	// The engineers' new points arrive on the socket and go straight onto the map; a trip starting or
	// ending, or a clock-in or clock-out, fetches the list once.
	const socket = useLiveSocket(allowed);
	useTripWatch(socket, null, live.refetch, allowed && focused);
	useDutyWatch(socket, duty.refetch, allowed && focused);
	const [region, setRegion] = useState('');
	const [picked, setPicked] = useState<string | null>(null);
	// Re-render each 30 s so "last seen" stays true between updates.
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const t = setInterval(() => setNow(Date.now()), 30_000);
		return () => clearInterval(t);
	}, []);

	const all = useMemo(() => live.data ?? [], [live.data]);
	const regions = useMemo(() => [...new Set(all.map((t) => t.job?.region).filter(Boolean) as string[])].sort(), [all]);
	const trips = useMemo(() => {
		const onTrip = all.filter((t) => !region || t.job?.region === region);
		// On duty and not on a trip (the trip says more: where they're headed). Duty has no region: shown with every region.
		const tripEngineers = new Set(all.map((t) => t.engineer.id));
		const dutyOnly = region ? [] : (duty.data ?? []).filter((d) => !tripEngineers.has(d.engineer.id));
		return [...onTrip, ...dutyOnly];
	}, [all, duty.data, region]);
	const onTripCount = trips.filter((t) => t.kind !== 'duty').length;
	const focus = useMemo(() => (picked ? trips.filter((t) => t.id === picked) : trips), [trips, picked]);
	const map = useMemo(() => mapData(focus, now), [focus, now]);
	const onDutyCount = (duty.data ?? []).length;
	const colorOf = (t: JobTrip) => ACTIVITY[activityNow(t)].color;
	// "At the job · #1027" for someone on duty who's busy with a job (no trip on).
	const doingOf = (t: JobTrip) => {
		const a = activityNow(t);
		if (a === 'duty') return null;
		const job = activityJob(t);
		return `${ACTIVITY[a].label}${job ? ` · #${job}` : ''}`;
	};
	// Checked in on this trip: at the customer (still shared until the next step).
	const arrivedOf = (t: JobTrip) => Boolean(t.job?.checkedInAt && new Date(t.job.checkedInAt).getTime() >= new Date(t.startedAt).getTime());

	if (!allowed) return <AccessRestricted />;
	const loading = live.isLoading || duty.isLoading;
	return (
		<Page>
			<PageHeading title="Live tracking" subtitle="Engineers on duty: their location is live from clock-in until they clock out. Someone on the way to a job shows their trip there." />
			<View style={{ gap: 12 }}>
				{regions.length > 1 && <Select label="Region" value={region} onChange={(v) => (setRegion(v), setPicked(null))} options={[{ value: '', label: 'Every region' }, ...regions.map((r) => ({ value: r, label: r }))]} />}
				{loading ? (
					<Skeleton style={{ height: 380 }} />
				) : !trips.length ? (
					<EmptyState illustration="noResults" title="Nobody on duty right now" message="Engineers show here live from the moment they clock in until they clock out." />
				) : (
					<>
						<Card>
							{!canShowMap ? (
								<View style={{ padding: 16 }}>
									<Text size={13} style={{ color: colors.textSecondary }}>
										The map shows in the Koolboks OS app.
									</Text>
								</View>
							) : map.people.length ? (
								<MapboxMap routes={map.routes} pins={map.pins} people={map.people} fitKey={`${picked ?? 'all'}:${region}:${focus.length}`} height={380} label="Live tracking map" />
							) : (
								<View style={{ height: 160, alignItems: 'center', justifyContent: 'center', padding: 16 }}>
									<Text size={13} style={{ color: colors.textSecondary }}>
										Waiting for the first position from the engineer&apos;s phone…
									</Text>
								</View>
							)}
							{/* What each trail colour means. */}
							<View accessibilityLabel="Map colours" style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 1, borderColor: colors.border }}>
								{[...ACTIVITY_ORDER.map((k) => ({ key: k, label: ACTIVITY[k].label, color: ACTIVITY[k].color })), { key: 'route', label: 'Route home (paid)', color: HOME_ROUTE }].map((l) => (
									<View key={l.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
										<View style={{ width: 18, height: 4, borderRadius: 2, backgroundColor: l.color }} />
										<Text size={12} style={{ color: colors.textSecondary }}>
											{l.label}
										</Text>
									</View>
								))}
							</View>
						</Card>
						<Card title={`On duty (${onDutyCount})${onTripCount ? ` · on the way (${onTripCount})` : ''}`}>
							{picked && (
								<Pressable onPress={() => setPicked(null)} accessibilityRole="button" style={{ paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border }}>
									<Text size={13} weight="medium" style={{ color: colors.brandOrangeText }}>
										Show everyone
									</Text>
								</Pressable>
							)}
							{trips.map((t, i) => {
								const stale = isStale(t, now);
								const on = picked === t.id;
								const seen = stale ? `no signal, last seen ${ago(t.last?.at, now)}` : `seen ${ago(t.last?.at, now)}`;
								const doing = t.kind === 'duty' ? doingOf(t) : null;
								return (
									<View key={t.id} style={{ borderTopWidth: i === 0 && !picked ? 0 : 1, borderColor: colors.border, backgroundColor: on ? colors.background : undefined }}>
										<Pressable onPress={() => setPicked(on ? null : t.id)} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
											<View style={{ width: 12, height: 12, borderRadius: 6, marginTop: 4, backgroundColor: colorOf(t) }} />
											<View style={{ flex: 1, gap: 2 }}>
												<Text size={14} weight="semibold">
													{t.engineer.name ?? 'Engineer'}
												</Text>
												{t.kind === 'duty' ? (
													<Text size={12} style={{ color: colors.textSecondary }} numberOfLines={2}>
														On duty since {when(t.startedAt)}
														{t.clockInAddress ? ` · clocked in at ${t.clockInAddress}` : ''}
													</Text>
												) : (
													<Text size={12} style={{ color: colors.textSecondary }} numberOfLines={2}>
														{t.kind === 'home' ? `Return trip after ${t.jobNumber ?? 'the job'}` : `To ${t.job?.contactName ?? 'the customer'} · ${t.jobNumber}`}
														{t.job?.region ? ` · ${t.job.region}` : ''}
													</Text>
												)}
												{doing && (
													<Text size={12} weight="medium" style={{ color: colorOf(t) }}>
														{doing}
													</Text>
												)}
												<Text size={12} style={{ color: stale ? colors.warning : colors.textTertiary }}>
													{t.kind === 'duty'
														? `${distanceText(t.distanceM)} today · ${seen}`
														: `${t.kind === 'home' ? `Heading home since ${when(t.startedAt)}` : arrivedOf(t) ? `At the customer since ${when(t.job?.checkedInAt)}` : `On the way since ${when(t.startedAt)}`} · ${distanceText(t.distanceM)} · ${seen}`}
												</Text>
											</View>
										</Pressable>
										{t.kind !== 'duty' && t.jobId ? (
											<Pressable onPress={() => router.push(`/aftersales/job/${t.jobId}`)} accessibilityRole="link" style={{ paddingLeft: 40, paddingRight: 16, paddingBottom: 12 }}>
												<Text size={12} weight="medium" style={{ color: colors.brandOrangeText }}>
													Open the job
												</Text>
											</Pressable>
										) : null}
									</View>
								);
							})}
						</Card>
					</>
				)}
			</View>
		</Page>
	);
}
