import React, { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import Svg, { Circle, G, Polyline, Text as SvgText } from 'react-native-svg';
import { Map as MapIcon, Navigation } from 'lucide-react-native';
import { useApiError } from '@/hooks/useApiError';
import { useGetBusinessUnitsQuery } from '@/store/services/orgApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { useGetTeamMapQuery, type MapPerson, type TeamMap as TeamMapData } from '@/store/services/managerApi';
import { useGetAfterSalesOptionsQuery, useGetAfterSalesTeamMapQuery } from '@/store/services/aftersalesApi';
import { useGetRepoOptionsQuery, useGetRepoTeamMapQuery } from '@/store/services/repossessionApi';
import { distanceMeters, formatDistance } from '@/utils/fieldActivity';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, Chip, EmptyState, Select, Tag } from '@/components/ui/kit';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import MapboxMap, { canShowMap, type MapPersonMarker } from '@/components/ui/MapboxMap';

// The web's app/sales/team-map (also After Sales and Repossession): where the
// team was on a day, each person's route through the day's stops, and the
// customers' saved locations, on the same Mapbox map as the web (OpenStreetMap
// when Mapbox can't load). Where the map can't run (the app's web build) the
// routes are drawn to scale instead; a place still opens in the phone's maps app.

const COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7', '#e34948'];
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });
const KIND: Record<string, string> = { clock_in: 'Clocked in', visit: 'Visit', call: 'Call', store: 'Store day', checkin: 'Team check-in', recruit: 'Recruit', job: 'Job visit', visit_end: 'Visit finished' };
const statusOf = (p: MapPerson, distance: number) => {
	if (!p.lastSeen) return 'No location on this day';
	const visits = p.stops - (p.clockedIn ? 1 : 0);
	if (visits === 0) return `Clocked in at ${hhmm(p.lastSeen.at)}, no visits yet`;
	return `${visits} stop${visits === 1 ? '' : 's'}${distance > 0 ? ` · about ${formatDistance(distance)}` : ''} · last seen ${hhmm(p.lastSeen.at)}`;
};
const openMaps = (lat: number, lng: number, label: string) => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}&query_place_id=${encodeURIComponent(label)}`);

type Route = { id: string; label: string; color: string; points: { lat: number; lng: number; title: string; flagged: boolean }[]; distance: number; flagged: number };

/** The routes and customer pins drawn to scale in their bounding box. */
function RouteDiagram({ routes, pins, height = 320 }: { routes: Route[]; pins: { id: string; lat: number; lng: number }[]; height?: number }) {
	const { colors } = useTheme();
	const [width, setWidth] = useState(0);
	const all = [...routes.flatMap((r) => r.points), ...pins];
	if (!all.length) return null;
	const lats = all.map((p) => p.lat);
	const lngs = all.map((p) => p.lng);
	const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
	const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
	const spanX = Math.max((maxLng - minLng) * k, 0.002);
	const spanY = Math.max(maxLat - minLat, 0.002);
	const pad = 22;
	const scale = width ? Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY) : 0;
	// Centre the drawing: the spare room splits evenly on both sides.
	const ox = pad + (width - pad * 2 - (maxLng - minLng) * k * scale) / 2;
	const oy = pad + (height - pad * 2 - (maxLat - minLat) * scale) / 2;
	const x = (lng: number) => ox + (lng - minLng) * k * scale;
	const y = (lat: number) => height - oy - (lat - minLat) * scale;
	return (
		<View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityRole="image" accessibilityLabel={`Routes of ${routes.length} people and ${pins.length} customers`} style={{ height, borderRadius: 10, backgroundColor: colors.background, overflow: 'hidden' }}>
			{width ? (
				<Svg width={width} height={height}>
					{pins.map((p) => (
						<Circle key={p.id} cx={x(p.lng)} cy={y(p.lat)} r={3} fill={colors.textTertiary} opacity={0.5} />
					))}
					{routes.map((r) => (
						<G key={r.id}>
							{r.points.length > 1 ? <Polyline points={r.points.map((p) => `${x(p.lng)},${y(p.lat)}`).join(' ')} fill="none" stroke={r.color} strokeWidth={2.5} strokeLinejoin="round" opacity={0.85} /> : null}
							{r.points.map((p, i) => (
								<G key={i}>
									<Circle cx={x(p.lng)} cy={y(p.lat)} r={9} fill={r.color} stroke={p.flagged ? colors.error : '#fff'} strokeWidth={p.flagged ? 3 : 1.5} />
									<SvgText x={x(p.lng)} y={y(p.lat) + 3.5} fontSize={9} fontWeight="700" fill="#fff" textAnchor="middle">
										{i + 1}
									</SvgText>
								</G>
							))}
						</G>
					))}
				</Svg>
			) : null}
		</View>
	);
}

export default function TeamMap({ department = 'SALES' }: { department?: 'SALES' | 'AFTER_SALES' | 'REPOSSESSION' }) {
	const { colors } = useTheme();
	const [today] = useState(lagosToday);
	const [date, setDate] = useState(today);
	const [businessUnitId, setBusinessUnitId] = useState('');
	const [pickedAgent, setAgentId] = useState('');
	const [showCustomers, setShowCustomers] = useState(true);
	const [region, setRegion] = useState('');
	const afterSales = department === 'AFTER_SALES';
	const repo = department === 'REPOSSESSION';
	const ownMap = afterSales || repo;
	const busData = useGetBusinessUnitsQuery(undefined, { skip: ownMap }).data;
	const bus = useMemo(() => (ownMap ? [] : (busData?.data ?? [])), [busData, ownMap]);
	const asRegions = useGetAfterSalesOptionsQuery(undefined, { skip: !afterSales }).data?.data.regions ?? [];
	const repoRegions = useGetRepoOptionsQuery(undefined, { skip: !repo }).data?.data.regions ?? [];
	const regions: [string, string][] = repo ? repoRegions.map((r) => [r.id, r.name]) : asRegions.map((r) => [r, r]);
	const salesMap = useGetTeamMapQuery({ date, businessUnitId: businessUnitId || undefined }, { skip: ownMap });
	const afterSalesMap = useGetAfterSalesTeamMapQuery({ date, region: region || undefined }, { skip: !afterSales });
	const repoMap = useGetRepoTeamMapQuery({ date, regionId: region || undefined }, { skip: !repo });
	const { data: raw, isLoading, isFetching, isError, error, refetch } = repo ? repoMap : afterSales ? afterSalesMap : salesMap;
	const data = raw as TeamMapData | undefined;
	useApiError(isError, error, "Couldn't load the map.");
	const people = useMemo(() => data?.people ?? [], [data]);
	// A person picked in another business unit isn't in this one.
	const agentId = pickedAgent && people.some((p) => p.id === pickedAgent) ? pickedAgent : '';
	const colorOf = useMemo(() => new Map(people.map((p, i) => [p.id, COLORS[i % COLORS.length]!])), [people]);
	const allRoutes = useMemo<Route[]>(
		() =>
			(data?.routes ?? []).map((r) => ({
				id: r.agent.id,
				label: r.agent.name,
				color: colorOf.get(r.agent.id) ?? COLORS[0]!,
				points: r.points.map((p) => ({ lat: p.lat, lng: p.lng, title: `${hhmm(p.at)} · ${KIND[p.kind] ?? p.kind}${p.customer ? ` at ${p.customer}` : ''}${p.geofence === 'outside' && p.distanceM ? ` · ${formatDistance(p.distanceM)} from the customer` : ''}`, flagged: p.geofence === 'outside' })),
				distance: r.points.slice(1).reduce((s, p, j) => s + distanceMeters(r.points[j]!, p), 0),
				flagged: r.points.filter((p) => p.geofence === 'outside').length,
			})),
		[data, colorOf],
	);
	const routeOf = useMemo(() => new Map(allRoutes.map((r) => [r.id, r])), [allRoutes]);
	const routes = useMemo(() => (agentId ? allRoutes.filter((r) => r.id === agentId) : allRoutes), [allRoutes, agentId]);
	const shownPeople = useMemo(() => (agentId ? people.filter((p) => p.id === agentId) : people), [people, agentId]);
	const customers = useMemo(() => (data?.customers ?? []).filter((c) => !agentId || c.assignedAgentId === agentId), [data, agentId]);
	const pins = useMemo(() => (showCustomers && !ownMap ? customers.map((c) => ({ id: c.id, lat: c.lat, lng: c.lng, title: [c.name, c.category, c.address].filter(Boolean).join(' · ') })) : []), [showCustomers, ownMap, customers]);
	// Everyone's latest position: an initials marker, as on the web.
	const markers = useMemo<MapPersonMarker[]>(
		() =>
			shownPeople
				.filter((p) => p.lastSeen)
				.map((p) => ({
					id: p.id,
					name: p.name,
					color: colorOf.get(p.id) ?? COLORS[0]!,
					lat: p.lastSeen!.lat,
					lng: p.lastSeen!.lng,
					detail: [[p.positionLabel, p.businessUnit?.name].filter(Boolean).join(' · '), `Last seen ${hhmm(p.lastSeen!.at)}: ${KIND[p.lastSeen!.kind] ?? p.lastSeen!.kind}${p.lastSeen!.customer ? ` at ${p.lastSeen!.customer}` : ''}`],
				})),
		[shownPeople, colorOf],
	);
	// Re-fit the map when the filters change and their data has arrived.
	const fitKey = `${date}|${businessUnitId}|${region}|${agentId}|${showCustomers}|${isFetching ? 'loading' : 'ready'}`;
	const located = shownPeople.filter((p) => p.lastSeen).length;
	const buName = bus.find((b) => b.id === businessUnitId)?.name;
	const who = agentId ? people.find((p) => p.id === agentId)?.name : buName ? buName : 'your team';
	const note = !data || isFetching ? null : located === 0 && pins.length === 0 ? `No one in ${who} has a location on this day, and there are no customers with a saved location to show.` : located === 0 ? `No one in ${who} has a location on this day. Showing ${pins.length} customer${pins.length === 1 ? '' : 's'}.` : null;
	const picked = agentId ? routeOf.get(agentId) : undefined;
	return (
		<Page>
			<PageHeading title="Team map" subtitle={afterSales ? 'Where the After Sales team was: clock-ins and job visits, and the route each engineer took.' : repo ? 'Where your officers were: clock-ins and case visits (start and finish), and the route each one took.' : 'Where your team was, the route each person took, and your customers.'} />
			<View style={{ gap: 12 }}>
				<DatePicker label="Day" value={date} max={today} quickPicks={[['Today', 0], ['Yesterday', -1], ['2 days ago', -2]]} onChange={(v) => v && setDate(v)} />
				{bus.length > 1 ? <Select label="Business unit" options={[{ value: '', label: 'All business units' }, ...bus.map((b) => ({ value: b.id, label: b.name }))]} value={businessUnitId} onChange={(v) => (setBusinessUnitId(v), setAgentId(''))} /> : null}
				<Select label="Person" options={[{ value: '', label: `Everyone (${people.length})` }, ...people.map((p) => ({ value: p.id, label: `${p.name}${p.lastSeen ? '' : ' (no location)'}` }))]} value={agentId} onChange={setAgentId} />
				{ownMap && regions.length > (repo ? 1 : 0) ? <Select label="Region" options={[{ value: '', label: 'All regions' }, ...regions.map(([value, label]) => ({ value, label }))]} value={region} onChange={(v) => (setRegion(v), setAgentId(''))} /> : null}
				{!ownMap ? (
					<View style={{ flexDirection: 'row' }}>
						<Chip on={showCustomers} onPress={() => setShowCustomers(!showCustomers)} label="Show customers" />
					</View>
				) : null}
				{isError ? (
					<EmptyState icon={MapIcon} title="The map isn't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
				) : isLoading || !data ? (
					<>
						<Skeleton style={{ height: 320 }} />
						<Skeleton style={{ height: 160 }} />
					</>
				) : (
					<>
						{canShowMap ? <MapboxMap routes={routes} pins={pins} people={markers} fitKey={fitKey} height={360} label="Team map" /> : <RouteDiagram routes={routes} pins={pins} />}
						{note ? (
							<Text accessibilityRole="alert" tone="secondary" size={13}>
								{note}
							</Text>
						) : null}
						<Text tone="tertiary" size={12}>
							{afterSales ? 'Numbered circles are stops in time order: the clock-in, then each job visit.' : repo ? "Numbered circles are stops in time order: the clock-in, then each visit's start and finish; a red ring means the visit started over 500 m from the customer." : "Numbered circles are stops in time order; a red ring means outside the customer's location. Grey dots are customers."} Pick a person for their stops.
						</Text>
						{picked ? (
							<Card title={`${picked.label}'s stops`} padded>
								{picked.points.map((p, i) => (
									<Pressable key={i} onPress={() => openMaps(p.lat, p.lng, picked.label)} accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
										<View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: picked.color, borderWidth: p.flagged ? 2 : 0, borderColor: colors.error, alignItems: 'center', justifyContent: 'center' }}>
											<Text size={10} weight="bold" style={{ color: '#fff' }}>
												{i + 1}
											</Text>
										</View>
										<Text size={13} style={{ flex: 1 }}>
											{p.title}
										</Text>
										<Navigation size={14} color={colors.brandOrangeText} />
									</Pressable>
								))}
							</Card>
						) : null}
						<Card title={`${who === 'your team' ? 'Team' : who} · ${located} of ${shownPeople.length} located`}>
							{people.length === 0 ? (
								<Text tone="tertiary" size={13} style={{ padding: 14 }}>
									{afterSales ? 'Nobody is in After Sales yet.' : repo ? 'No officers in your team yet.' : `No one is placed in ${buName ?? 'this team'} yet.`}
								</Text>
							) : (
								people.map((p, i) => {
									const r = routeOf.get(p.id);
									const on = agentId === p.id;
									return (
										<Pressable key={p.id} onPress={() => setAgentId(on ? '' : p.id)} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ flexDirection: 'row', gap: 10, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, backgroundColor: on ? colors.brandOrangeSoft : undefined }}>
											<View style={{ width: 12, height: 12, borderRadius: 6, marginTop: 4, backgroundColor: colorOf.get(p.id) }} />
											<View style={{ flex: 1, gap: 2 }}>
												<Text weight="medium" size={14}>
													{p.name}
												</Text>
												<Text tone="tertiary" size={12}>
													{[p.positionLabel, !businessUnitId ? p.businessUnit?.name : null].filter(Boolean).join(' · ')}
												</Text>
												<Text tone="secondary" size={12}>
													{statusOf(p, r?.distance ?? 0)}
												</Text>
												{r && r.flagged > 0 ? (
													<View style={{ flexDirection: 'row' }}>
														<Tag text={`${r.flagged} outside location`} tone="warn" />
													</View>
												) : null}
											</View>
											{p.lastSeen ? (
												<Pressable onPress={() => openMaps(p.lastSeen!.lat, p.lastSeen!.lng, p.name)} accessibilityRole="link" accessibilityLabel={`Open ${p.name}'s last location in maps`} hitSlop={8} style={{ padding: 4 }}>
													<Navigation size={18} color={colors.brandOrangeText} />
												</Pressable>
											) : null}
										</Pressable>
									);
								})
							)}
						</Card>
					</>
				)}
			</View>
		</Page>
	);
}
