import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { ChartColumn } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useGetBusinessUnitsQuery } from '@/store/services/orgApi';
import { useGetListItemsQuery } from '@/store/services/listsApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { useGetDashboardQuery, type Dashboard, type DashboardAgent } from '@/store/services/activitiesApi';
import { addDays, formatNaira, progressWidth, shortDay } from '@/utils/fieldActivity';
import { getString, setString } from '@/lib/storage';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, Segmented, Select, Stat, StatGrid, Tag } from '@/components/ui/kit';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import DatePicker from '@/components/ui/DatePicker';
import { ChartCard, ChartSkeleton, SERIES, SmartChart, type ChartKind } from '@/components/features/dashboard/Charts';
import AttendanceWidget from '@/components/features/attendance/AttendanceWidget';
import { OutTodayStrip } from '@/components/features/home/HomeWidgets';
import Skeleton from '@/components/ui/Skeleton';

type Range = 'today' | 'week' | 'month';

/** The period ending on `day`: that day, its week from Monday, or its month from the 1st. */
const rangeOf = (r: Range, day: string) => {
	if (r === 'today') return { from: day, to: day };
	if (r === 'week') {
		const dow = new Date(`${day}T12:00:00Z`).getUTCDay() || 7;
		return { from: addDays(day, 1 - dow), to: day };
	}
	return { from: `${day.slice(0, 7)}-01`, to: day };
};

const SETUP_DISMISSED_KEY = 'koolboks.dashboard.setupGuideDismissed';

type Measure = 'engagements' | 'visits' | 'calls' | 'leads' | 'prospects' | 'sales';
const MEASURES: { value: Measure; label: string }[] = [
	{ value: 'engagements', label: 'Customers engaged' },
	{ value: 'visits', label: 'Visits' },
	{ value: 'calls', label: 'Calls' },
	{ value: 'leads', label: 'New leads' },
	{ value: 'prospects', label: 'Prospects logged' },
	{ value: 'sales', label: 'Sales value' },
];
const CHECK_LABEL = { verified: 'Verified', outside: 'Outside location', no_gps: 'No GPS', pinned: 'Location saved' } as const;
const CHECK_COLOR = { verified: '#1baf7a', outside: '#eda100', no_gps: '#94a3b8', pinned: '#2a78d6' } as const;

/** The chart cards: trend over time, mix by type, location checks, business units, positions, pipeline. */
function DashboardCharts({ data, range }: { data: Dashboard; range: Range }) {
	const { colors } = useTheme();
	const [trendKind, setTrendKind] = useState<ChartKind>('area');
	const [measures, setMeasures] = useState<Measure[]>(['engagements', 'calls']);
	const [catKind, setCatKind] = useState<ChartKind>('donut');
	const [checkKind, setCheckKind] = useState<ChartKind>('donut');
	const [buKind, setBuKind] = useState<ChartKind>('bar');
	const [buMeasure, setBuMeasure] = useState<'engagements' | 'sales'>('engagements');
	const [posKind, setPosKind] = useState<ChartKind>('bar');
	const [pipeKind, setPipeKind] = useState<ChartKind>('bar');
	const c = data.charts;
	const onlySales = measures.length === 1 && measures[0] === 'sales';
	const toggleMeasure = (m: Measure) =>
		setMeasures((cur) => {
			if (cur.includes(m)) return cur.length > 1 ? cur.filter((x) => x !== m) : cur;
			// Sales is in naira: it gets the chart to itself rather than a second scale.
			if (m === 'sales') return ['sales'];
			return [...cur.filter((x) => x !== 'sales'), m];
		});
	return (
		<View style={{ gap: 16 }}>
			<ChartCard
				title="Activity over time"
				subtitle={range === 'today' ? 'The last 7 days' : 'Each day in the period'}
				kinds={['area', 'line', 'bar']}
				kind={trendKind}
				onKind={setTrendKind}
				controls={
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityLabel="Measures">
						{MEASURES.map((m) => {
							const on = measures.includes(m.value);
							return (
								<Pressable key={m.value} onPress={() => toggleMeasure(m.value)} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ height: 32, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : colors.surface }}>
									<Text size={12}>{m.label}</Text>
								</Pressable>
							);
						})}
					</View>
				}
			>
				<SmartChart kind={trendKind} height={240} labels={c.days.map((d) => shortDay(d.date))} series={measures.map((m) => ({ label: MEASURES.find((x) => x.value === m)!.label, values: c.days.map((d) => d[m]) }))} format={onlySales ? formatNaira : undefined} />
			</ChartCard>

			<ChartCard title="Customers engaged by type" kinds={['donut', 'pie', 'bar']} kind={catKind} onKind={setCatKind}>
				<SmartChart kind={catKind} labels={c.byCategory.map((x) => x.name)} series={[{ label: 'Customers engaged', values: c.byCategory.map((x) => x.value) }]} horizontal={catKind === 'bar'} maxItems={6} />
			</ChartCard>

			<ChartCard title="Visit location checks" subtitle="Was the agent at the customer?" kinds={['donut', 'pie', 'bar']} kind={checkKind} onKind={setCheckKind}>
				<SmartChart kind={checkKind} labels={c.checkins.map((x) => CHECK_LABEL[x.status])} series={[{ label: 'Visits', values: c.checkins.map((x) => x.value) }]} sliceColors={c.checkins.map((x) => CHECK_COLOR[x.status])} horizontal={checkKind === 'bar'} />
			</ChartCard>

			<ChartCard
				title="By business unit"
				kinds={['bar', 'pie', 'donut']}
				kind={buKind}
				onKind={setBuKind}
				controls={
					<Segmented
						label="Measure"
						size="sm"
						value={buMeasure}
						onChange={setBuMeasure}
						options={[
							{ value: 'engagements', label: 'Engaged' },
							{ value: 'sales', label: 'Sales' },
						]}
					/>
				}
			>
				<SmartChart kind={buKind} labels={c.byBusinessUnit.map((x) => x.name)} series={[{ label: buMeasure === 'sales' ? 'Sales value' : 'Customers engaged', values: c.byBusinessUnit.map((x) => x[buMeasure]) }]} format={buMeasure === 'sales' ? formatNaira : undefined} horizontal={buKind === 'bar'} maxItems={buKind === 'bar' ? 8 : 6} />
			</ChartCard>

			<ChartCard title="By position" kinds={['bar', 'line']} kind={posKind} onKind={setPosKind}>
				<SmartChart
					kind={posKind}
					labels={c.byPosition.map((x) => x.label)}
					series={[
						{ label: 'Customers engaged', values: c.byPosition.map((x) => x.engagements) },
						{ label: 'Calls', values: c.byPosition.map((x) => x.calls) },
					]}
				/>
			</ChartCard>

			<ChartCard title="Pipeline" subtitle="Your team's customers by lead status, today" kinds={['bar', 'donut', 'pie']} kind={pipeKind} onKind={setPipeKind}>
				<SmartChart
					kind={pipeKind}
					labels={data.pipeline.map((p) => p.name)}
					series={[{ label: 'Customers', values: data.pipeline.map((p) => p.count) }]}
					sliceColors={pipeKind === 'bar' ? undefined : data.pipeline.map((p, i) => (p.stage === 'won' ? '#1baf7a' : p.stage === 'lost' ? '#94a3b8' : SERIES.light[[0, 3, 1, 4, 6][i % 5]!]!))}
					horizontal={pipeKind === 'bar'}
					maxItems={10}
				/>
			</ChartCard>
		</View>
	);
}

/** One person's line in the Team card (the web's phone layout of TeamTable). */
function TeamList({ agents, showTarget }: { agents: DashboardAgent[]; showTarget: boolean }) {
	const { colors } = useTheme();
	const sorted = [...agents].sort((a, b) => (b.target?.percent ?? -1) - (a.target?.percent ?? -1) || b.engagements - a.engagements);
	return (
		<View>
			{sorted.map((a, i) => {
				const hit = a.target ? a.target.actual >= a.target.value : false;
				return (
					<View key={a.id} style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 6, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
						<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
							<Text weight="medium" size={14} style={{ flex: 1 }} numberOfLines={1}>
								{a.name}
							</Text>
							{showTarget && a.dayOff ? (
								<Text tone="tertiary" size={12}>
									{a.onLeave ? 'On leave' : 'Day off'}
								</Text>
							) : showTarget && a.target ? (
								<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
									<Text tone="secondary" weight="medium" size={13}>
										{a.target.actual} of {a.target.value}
									</Text>
									<View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, borderWidth: 1, borderColor: hit ? colors.success : 'rgba(245,126,22,0.25)', backgroundColor: hit ? 'rgba(108,139,125,0.15)' : colors.brandOrangeSoft }}>
										<Text weight="bold" size={10} style={{ color: hit ? colors.success : colors.brandOrangeText }}>
											{a.target.value > 0 ? Math.round((a.target.actual / a.target.value) * 100) : 0}%
										</Text>
									</View>
								</View>
							) : null}
						</View>
						{showTarget && a.target && !a.dayOff ? (
							<View style={{ height: 6, borderRadius: 999, overflow: 'hidden', backgroundColor: colors.background }}>
								<View style={{ width: `${progressWidth(a.target.actual, a.target.value)}%`, height: '100%', borderRadius: 999, backgroundColor: hit ? colors.success : colors.brandOrange }} />
							</View>
						) : null}
						<Text tone="tertiary" size={12}>
							{a.positionLabel} · {a.engagements} engaged · {a.calls} calls · {a.leads} leads · {a.prospects} prospects{a.sales ? ` · ${formatNaira(a.sales)}` : ''}
						</Text>
						{a.outside > 0 || a.overdueFollowUps > 0 || (!a.reportedOnLastDay && !a.dayOff) ? (
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
								{a.outside > 0 ? <Tag text={`${a.outside} outside`} tone="warn" /> : null}
								{a.overdueFollowUps > 0 ? <Tag text={`${a.overdueFollowUps} overdue`} tone="error" /> : null}
								{!a.reportedOnLastDay && !a.dayOff ? <Tag text="No report" /> : null}
							</View>
						) : null}
					</View>
				);
			})}
		</View>
	);
}

const SETUP_STEPS = [
	{ title: 'Add regions and business units', body: 'The structure your team works in (for example Lagos → Ikeja).', href: '/sales/structure', action: 'Open Structure' },
	{ title: 'Add your team', body: 'Add staff one by one, or upload the sample sheet of test staff from Team Members.', href: '/sales/team-members', action: 'Open Team Members' },
	{ title: 'Set targets', body: 'Daily and weekly targets per position, e.g. 25 customer engagements a day for Field Reps.', href: '/sales/targets', action: 'Open Targets' },
	{ title: 'Add customers and visit lists', body: 'Upload customers, then put them on agents’ daily or weekly lists.', href: '/sales/customers', action: 'Open Customers' },
];

/**
 * The managers' dashboard (web: app/sales/dashboard): what the team did today,
 * this week or this month, against target, in the caller's scope.
 */
export default function DashboardScreen() {
	const { colors } = useTheme();
	const { canAccess, userPrivileges } = usePrivilege();
	const isManager = canAccess('dashboard', 'view');
	const today = lagosToday();
	const [range, setRange] = useState<Range>('today');
	const [businessUnitId, setBusinessUnitId] = useState('');
	const [productLineId, setProductLineId] = useState('');
	const [day, setDay] = useState(today);
	const isToday = day === today;
	const { from, to } = rangeOf(range, day);
	const { data, isLoading, isFetching, isError, error, refetch } = useGetDashboardQuery({ from, to, businessUnitId: businessUnitId || undefined, productLineId: productLineId || undefined }, { skip: !isManager });
	useApiError(isError, error, "Couldn't load the dashboard.");
	const busData = useGetBusinessUnitsQuery(undefined, { skip: !isManager }).data;
	const bus = useMemo(() => busData?.data ?? [], [busData]);
	const channel = data?.channel ?? null;
	const ownChannel = Boolean(channel?.own);
	const lines = (useGetListItemsQuery({ list: 'product-lines' }, { skip: !isManager || ownChannel }).data?.data ?? []).filter((l) => l.isActive);

	// Without the Dashboard privilege: My day.
	useEffect(() => {
		if (userPrivileges && !isManager) router.replace('/sales/home' as Href);
	}, [userPrivileges, isManager]);

	const t = data?.totals;
	const teamTarget = useMemo(() => {
		const withTarget = (data?.agents ?? []).filter((a) => a.target && a.target.metric === 'ENGAGEMENTS' && a.target.value > 0);
		return withTarget.length ? { value: withTarget.reduce((n, a) => n + a.target!.value, 0), actual: withTarget.reduce((n, a) => n + a.target!.actual, 0) } : null;
	}, [data?.agents]);
	const versus = range === 'today' ? 'the day before' : range === 'week' ? 'the week before' : 'the month before';

	// No agents yet: the setup guide opens once; closing it folds it into a banner that reopens it.
	const noTeam = !!t && t.agents === 0;
	const [setupOpen, setSetupOpen] = useState(false);
	const [setupDismissed, setSetupDismissed] = useState<boolean | null>(null);
	useEffect(() => {
		void getString(SETUP_DISMISSED_KEY).then((v) => setSetupDismissed(v === '1'));
	}, []);
	const showSetup = noTeam && (setupOpen || setupDismissed === false);
	const closeSetup = () => {
		setSetupOpen(false);
		setSetupDismissed(true);
		void setString(SETUP_DISMISSED_KEY, '1');
	};
	const rangeLabel = isToday ? (range === 'today' ? 'today' : range === 'week' ? 'this week' : 'this month') : range === 'today' ? 'on that day' : range === 'week' ? 'that week' : 'that month';

	return (
		<Page>
			<PageHeading
				title={ownChannel && channel ? `${channel.name} channel` : 'Dashboard'}
				subtitle={data ? `${channel ? `${channel.name} across the country` : 'Your team'} ${rangeLabel}${from !== to ? ` (${shortDay(from)} – ${shortDay(to)})` : ` (${shortDay(to)})`}.` : 'Your team at a glance.'}
			/>

			<View style={{ gap: 12, marginBottom: 20 }}>
				{!ownChannel && lines.length > 1 ? <Select label="Product line" options={[{ value: '', label: 'All product lines' }, ...lines.map((l) => ({ value: l.id, label: l.name }))]} value={productLineId} onChange={setProductLineId} /> : null}
				<View style={{ flexDirection: 'row', gap: 12 }}>
					{bus.length > 1 ? <Select style={{ flex: 1 }} label="Business unit" options={[{ value: '', label: 'All business units' }, ...bus.map((b) => ({ value: b.id, label: b.name }))]} value={businessUnitId} onChange={setBusinessUnitId} /> : null}
					<View style={{ flex: 1 }}>
						<DatePicker
							label="Date"
							value={day}
							max={today}
							onChange={(v) => v && setDay(v)}
							required
							quickPicks={[
								['Today', 0],
								['Yesterday', -1],
								['A week ago', -7],
							]}
						/>
					</View>
				</View>
				<View style={{ gap: 6 }}>
					<Text weight="medium" size={13} tone="secondary">
						Show numbers for
					</Text>
					<Segmented
						label="Show numbers for"
						value={range}
						onChange={setRange}
						stretch
						options={
							isToday
								? [
										{ value: 'today', label: 'Today' },
										{ value: 'week', label: 'This week' },
										{ value: 'month', label: 'This month' },
									]
								: [
										{ value: 'today', label: 'Day' },
										{ value: 'week', label: 'Week' },
										{ value: 'month', label: 'Month' },
									]
						}
					/>
				</View>
			</View>

			{isError ? (
				<EmptyState icon={ChartColumn} title="The dashboard isn't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
			) : isLoading || !data || !t ? (
				<View style={{ gap: 12 }}>
					<StatGrid>
						{Array.from({ length: 6 }, (_, i) => (
							<Skeleton key={i} style={{ height: 96, borderRadius: RADIUS }} />
						))}
					</StatGrid>
					<ChartSkeleton />
				</View>
			) : (
				<View style={{ gap: 20, opacity: isFetching ? 0.7 : 1 }}>
					{noTeam ? (
						<Pressable onPress={() => setSetupOpen(true)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.brandOrange, backgroundColor: colors.brandOrangeSoft }}>
							<View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brandOrange, alignItems: 'center', justifyContent: 'center' }}>
								<Text weight="semibold" size={16} style={{ color: '#FFFFFF' }}>
									!
								</Text>
							</View>
							<View style={{ flex: 1 }}>
								<Text weight="semibold" size={14}>
									Set up your sales team
								</Text>
								<Text tone="secondary" size={13}>
									Four steps to get agents logging visits and calls. Tap to see them.
								</Text>
							</View>
							<Text tone="orange" weight="semibold" size={13}>
								Open →
							</Text>
						</Pressable>
					) : null}
					<AttendanceWidget />
					<OutTodayStrip />
					<StatGrid>
						<Stat label="Customers engaged" value={t.engagements.toLocaleString('en-NG')} now={t.engagements} before={data.previous?.engagements} versus={versus} target={range === 'today' ? teamTarget : null} spark={data.charts?.days.map((d) => d.engagements)} hint={`${t.visits} visit${t.visits === 1 ? '' : 's'}, ${t.connected} call${t.connected === 1 ? '' : 's'} answered`} />
						<Stat label="Visits verified" value={`${t.verified} of ${t.visits}`} spark={data.charts?.days.map((d) => d.visits)} hint={t.outside ? `${t.outside} outside the customer's location` : 'None flagged'} tone={t.outside ? 'warn' : undefined} />
						<Stat label="Calls" value={t.calls.toLocaleString('en-NG')} now={t.calls} before={data.previous?.calls} versus={versus} spark={data.charts?.days.map((d) => d.calls)} hint={`${t.connected} got through`} />
						<Stat label="New leads" value={t.leads.toLocaleString('en-NG')} spark={data.charts?.days.map((d) => d.leads)} hint="Customers added or marked as leads" />
						<Stat label="Prospects logged" value={t.prospects.toLocaleString('en-NG')} spark={data.charts?.days.map((d) => d.prospects)} hint="Prospect forms the team submitted" />
						<Stat label="Sales (conversions)" value={t.conversions.toLocaleString('en-NG')} />
						<Stat label="Sales value" value={formatNaira(t.sales)} now={t.sales} before={data.previous?.sales} versus={versus} spark={data.charts?.days.map((d) => d.sales)} />
						<Stat label={range === 'today' && isToday ? 'Agents who reported today' : `Reported on ${shortDay(to)}`} value={`${t.agentsReported} of ${t.agents}`} tone={t.agentsReported < t.agents ? 'warn' : undefined} />
						<Stat label="Overdue follow-ups" value={t.overdueFollowUps} tone={t.overdueFollowUps ? 'warn' : undefined} />
					</StatGrid>

					{data.charts ? <DashboardCharts data={data} range={range} /> : null}

					<Card
						title="Team"
						aside={
							canAccess('fieldActivity', 'view') ? (
								<Pressable onPress={() => router.push('/sales/activity' as Href)} accessibilityRole="link">
									<Text tone="orange" weight="medium" size={13}>
										Field activity
									</Text>
								</Pressable>
							) : undefined
						}
					>
						<TeamList agents={data.agents} showTarget={range === 'today'} />
					</Card>

					<Card title={range === 'today' && isToday ? 'No report yet today' : `No report on ${shortDay(to)}`} aside={<Tag text={String(data.noReport.length)} tone={data.noReport.length ? 'warn' : 'ok'} />}>
						{data.noReport.length === 0 ? (
							<Text tone="secondary" style={{ padding: 16 }}>
								Everyone has logged something.
							</Text>
						) : (
							<>
								{data.noReport.slice(0, 12).map((a, i) => (
									<View key={a.id} style={{ paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
										<Text weight="medium" size={13}>
											{a.name}
										</Text>
										<Text tone="tertiary" size={13}>
											{[a.positionLabel, a.businessUnit, a.lastActiveOn ? `last active ${shortDay(a.lastActiveOn)}` : 'nothing logged yet'].filter(Boolean).join(' · ')}
										</Text>
									</View>
								))}
								{data.noReport.length > 12 ? (
									<Text tone="tertiary" size={13} style={{ paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
										and {data.noReport.length - 12} more
									</Text>
								) : null}
							</>
						)}
					</Card>
				</View>
			)}

			<Sheet visible={showSetup} onClose={closeSetup} title="Set up your sales team">
				<View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
					<Text tone="secondary" style={{ paddingVertical: 12 }}>
						The dashboard fills up once agents are placed in your team and start logging visits and calls. Four steps get you there:
					</Text>
					{SETUP_STEPS.map((s, i) => (
						<View key={s.href} style={{ gap: 10, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.border }}>
							<View style={{ flexDirection: 'row', gap: 12 }}>
								<View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.brandOrangeSoft, alignItems: 'center', justifyContent: 'center' }}>
									<Text weight="semibold" size={13} tone="orange">
										{i + 1}
									</Text>
								</View>
								<View style={{ flex: 1 }}>
									<Text weight="semibold" size={14}>
										{s.title}
									</Text>
									<Text tone="tertiary" size={13}>
										{s.body}
									</Text>
								</View>
							</View>
							<Button
								title={s.action}
								variant="outline"
								onPress={() => {
									closeSetup();
									router.push(s.href as Href);
								}}
							/>
						</View>
					))}
					<Button title="Cancel" variant="outline" onPress={closeSetup} />
				</View>
			</Sheet>
		</Page>
	);
}
