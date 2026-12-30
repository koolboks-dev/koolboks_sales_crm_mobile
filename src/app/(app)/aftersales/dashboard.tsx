import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { LayoutDashboard } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useGetAfterSalesDashboardQuery, useGetAfterSalesDashboardViewsQuery, useGetAfterSalesOptionsQuery, type AfterSalesDashboard, type DashboardGroup, type DashboardView } from '@/store/services/aftersalesApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { addDays } from '@/utils/fieldActivity';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, EmptyState, ListRow, Segmented, Select, Stat } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { ChartCard, SmartChart, type ChartKind } from '@/components/features/dashboard/Charts';
import AttendanceWidget from '@/components/features/attendance/AttendanceWidget';
import { JobStatusBadge, jobLine, turnaround, when } from '@/components/features/aftersales/AfterSalesUi';

type Range = 'week' | 'month' | 'year' | 'all' | 'custom';
const START = '2020-01-01';
const rangeOf = (r: Range, today: string, custom: { from: string; to: string }) => {
	if (r === 'week') {
		const dow = new Date(`${today}T12:00:00Z`).getUTCDay() || 7;
		return { from: addDays(today, 1 - dow), to: today };
	}
	if (r === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
	if (r === 'year') return { from: `${today.slice(0, 4)}-01-01`, to: today };
	if (r === 'custom') return custom;
	return { from: undefined, to: undefined };
};
/** What a tile filters Service requests by: a status or view, or PAR. */
type TileFilter = { status?: string; par?: string };
const monthLabel = (ym: string) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
const dayLabel = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const n = (v: number) => v.toLocaleString('en-NG');
/** Task status colours on the charts: pending yellow, in progress blue, completed green. */
const TASK_COLORS = { pending: '#eab308', inProgress: '#3b82f6', completed: '#22c55e' };
type Spark = Record<string, number[]>;

/** A tile: a Stat that opens what's behind it. */
function Tile({ label, value, hint, warn, onPress, spark, half = true }: { label: string; value: string; hint?: string; warn?: boolean; onPress?: () => void; spark?: number[]; half?: boolean }) {
	return (
		<Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={{ flexBasis: half ? '48%' : '100%', flexGrow: 1 }}>
			<Stat label={label} value={value} hint={hint} tone={warn ? 'warn' : undefined} spark={spark && spark.length > 1 ? spark : undefined} />
		</Pressable>
	);
}
const Tiles = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{children}</View>;

/**
 * After Sales dashboard (web: app/aftersales/dashboard), like the Maintenance Sheet's DASHBOARD tab:
 * total, completed and incomplete jobs, the open queue, each RMC's and engineer's numbers, jobs by month
 * and day, why jobs are pending, and turnaround; with the engineer's, RMC's and admin's own dashboards.
 */
export default function AfterSalesDashboardScreen() {
	const { canAccess } = usePrivilege();
	const allowed = canAccess('afterSalesDashboard', 'view');
	const today = lagosToday();
	const [range, setRange] = useState<Range>('month');
	const [custom, setCustom] = useState({ from: `${today.slice(0, 7)}-01`, to: today });
	const [region, setRegion] = useState('');
	const [rmcId, setRmcId] = useState('');
	const [group, setGroup] = useState<'' | DashboardGroup>('');
	const [taskType, setTaskType] = useState('');
	const { from, to } = rangeOf(range, today, custom);
	const views = useGetAfterSalesDashboardViewsQuery(undefined, { skip: !allowed }).data?.data ?? [];
	const [pickedView, setPickedView] = useState<DashboardView | null>(null);
	const view: DashboardView | undefined = pickedView ?? views[0]?.view;
	const teamFilters = view === 'team' || view === 'rmc';
	const engineerFilters = view === 'engineer';
	const skipped = !allowed || !view;
	const { data, isLoading, isFetching, isError, error, refetch } = useGetAfterSalesDashboardQuery(
		{
			from,
			to,
			view,
			...(teamFilters ? { region: region || undefined, rmcId: rmcId || undefined, group: group || undefined } : {}),
			...(engineerFilters ? { region: region || undefined, group: group || undefined, taskType: taskType || undefined } : {}),
		},
		{ skip: skipped, pollingInterval: 120_000 },
	);
	useApiError(isError, error, "Couldn't load the After Sales dashboard.");
	const options = useGetAfterSalesOptionsQuery(undefined, { skip: !allowed }).data?.data;
	const d = data?.data;
	const t = d?.totals;
	const spark = useMemo<Spark>(() => {
		const days = d?.byDay ?? [];
		const months = d?.byMonth ?? [];
		const daily = days.some((x) => x.pending != null || x.inProgress != null);
		return {
			total: days.map((x) => x.total),
			completed: days.map((x) => x.completed),
			incomplete: days.map((x) => x.incomplete ?? Math.max(0, x.total - x.completed)),
			pending: daily ? days.map((x) => x.pending ?? 0) : months.map((x) => x.pending),
			inProgress: daily ? days.map((x) => x.inProgress ?? 0) : months.map((x) => x.inProgress),
			new: daily ? days.map((x) => x.new ?? 0) : months.map((x) => Math.max(0, x.incomplete - x.inProgress - x.pending)),
			unassigned: days.map((x) => x.unassigned ?? 0),
			assigned: days.map((x) => x.assigned ?? 0),
			activeVisits: days.map((x) => x.activeVisits ?? 0),
			awaitingReview: days.map((x) => x.awaitingReview ?? 0),
			overdue: days.map((x) => x.overdue ?? 0),
			rework: days.map((x) => x.rework ?? 0),
			confirmed: days.map((x) => x.confirmed ?? 0),
			parOpen: days.map((x) => x.parOpen ?? 0),
		};
	}, [d]);
	if (!allowed) return <AccessRestricted />;
	// A tile opens the service requests behind it, with the dashboard's dates, region, RMC and status group.
	const open = (filter: TileFilter = {}) => {
		if (!canAccess('jobs', 'view')) return router.push('/aftersales/my-jobs');
		const params: Record<string, string> = {};
		for (const [k, v] of Object.entries({ ...filter, from, to, ...(teamFilters ? { region, rmcId, group } : {}) })) if (v) params[k] = String(v);
		router.push({ pathname: '/aftersales/jobs', params } as unknown as Href);
	};
	const go = (path: string) => router.push(path as Href);
	const statusOptions = [
		{ value: '', label: 'All statuses' },
		{ value: 'open', label: 'Open' },
		{ value: 'new', label: 'New' },
		{ value: 'inProgress', label: 'In progress' },
		{ value: 'pending', label: 'Pending' },
		{ value: 'completed', label: 'Completed' },
	];
	return (
		<Page>
			<PageHeading
				title="Dashboard"
				subtitle={
					view === 'engineer'
						? 'Your jobs: what to accept, what is under way, and what you finished.'
						: view === 'rmc'
							? 'Your queue: jobs to assign, reports to review and jobs running late.'
							: view === 'admin'
								? 'Customer calls: visits to confirm, disputes and how often customers confirm.'
								: "After Sales service requests: what's done, what's waiting, and who's doing it."
				}
			/>
			<View style={{ gap: 14 }}>
				<Segmented
					label="Jobs logged"
					size="sm"
					value={range}
					onChange={setRange}
					options={[
						{ value: 'week', label: 'This week' },
						{ value: 'month', label: 'This month' },
						{ value: 'year', label: 'This year' },
						{ value: 'all', label: 'All' },
						{ value: 'custom', label: 'Dates' },
					]}
				/>
				{range === 'custom' ? (
					<View style={{ flexDirection: 'row', gap: 10 }}>
						<View style={{ flex: 1 }}>
							<DatePicker label="From" value={custom.from} min={START} max={custom.to} onChange={(v) => v && setCustom((c) => ({ ...c, from: v }))} />
						</View>
						<View style={{ flex: 1 }}>
							<DatePicker label="To" value={custom.to} min={custom.from} max={today} onChange={(v) => v && setCustom((c) => ({ ...c, to: v }))} />
						</View>
					</View>
				) : null}
				{/* Engineers and RMCs clock in for the day here too (as on My jobs). */}
				<AttendanceWidget />
				{views.length > 1 ? <Segmented label="Dashboard" size="sm" value={view ?? views[0].view} onChange={(v) => setPickedView(v)} options={views.map((v) => ({ value: v.view, label: v.name }))} /> : null}
				{teamFilters || engineerFilters ? (
					<View style={{ gap: 10 }}>
						{engineerFilters ? (
							<Select label="Task type" value={taskType} onChange={setTaskType} options={[{ value: '', label: 'Every task type' }, ...(options?.taskTypes ?? []).map((x) => ({ value: x, label: x }))]} />
						) : (
							<Select label="RMC" value={rmcId} onChange={setRmcId} options={[{ value: '', label: 'All RMCs' }, ...(options?.staff ?? []).map((s) => ({ value: s.id, label: s.name }))]} />
						)}
						<View style={{ flexDirection: 'row', gap: 10 }}>
							<View style={{ flex: 1 }}>
								<Select label="Status" value={group} onChange={(v) => setGroup(v as '' | DashboardGroup)} options={statusOptions} />
							</View>
							<View style={{ flex: 1 }}>
								<Select label="Region" value={region} onChange={setRegion} options={[{ value: '', label: 'All regions' }, ...(options?.regions ?? []).map((r) => ({ value: r, label: r }))]} />
							</View>
						</View>
					</View>
				) : null}
				{isError ? (
					<EmptyState icon={LayoutDashboard} title="The dashboard isn't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => !skipped && refetch()} />} />
				) : isLoading || !t || !d ? (
					<View style={{ gap: 10 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} style={{ height: i === 3 ? 220 : 90 }} />)}</View>
				) : view === 'engineer' ? (
					<EngineerDashboard d={d} spark={spark} />
				) : view === 'admin' ? (
					<AdminDashboard d={d} spark={spark} />
				) : view === 'rmc' ? (
					<RmcDashboard d={d} spark={spark} open={open} />
				) : (
					<View style={{ gap: 14, opacity: isFetching ? 0.7 : 1 }}>
						{t.total === 0 ? (
							<Text tone="secondary" size={13}>
								No service requests yet. Everything below fills in as service requests are logged and worked on.
							</Text>
						) : null}
						<Tiles>
							<Tile half={false} label="Total task" value={n(t.total)} onPress={() => open()} spark={spark.total} />
							<Tile label="Completed task" value={n(t.completed)} hint={`${t.completionRate}% of tasks`} onPress={() => open({ status: 'completed' })} spark={spark.completed} />
							<Tile label="Total incomplete task" value={n(t.incomplete)} warn={t.incomplete > 0} hint={t.par ? `${t.par} flagged PAR` : 'New, in progress or pending'} onPress={() => open({ status: 'open' })} spark={spark.incomplete} />
							<Tile label="Pending" value={n(t.pending)} warn={t.pending > 0} onPress={() => open({ status: 'pending' })} spark={spark.pending} />
							<Tile label="In progress" value={n(t.inProgress)} onPress={() => open({ status: 'in_progress' })} spark={spark.inProgress} />
							<Tile label="New task" value={n(t.new)} onPress={() => open({ status: 'new' })} spark={spark.new} />
						</Tiles>
						<Tiles>
							<Tile label="Unassigned" value={n(t.unassigned)} warn={t.unassigned > 0} hint="No engineer yet" onPress={() => open({ status: 'unassigned' })} spark={spark.unassigned} />
							<Tile label="Assigned" value={n(t.assigned)} hint="Not started yet" onPress={() => open({ status: 'assigned' })} spark={spark.assigned} />
							<Tile label="Active visits" value={n(t.activeVisits)} hint="Engineer checked in" onPress={() => open({ status: 'in_progress' })} spark={spark.activeVisits} />
							<Tile label="Awaiting review" value={n(t.awaitingReview)} warn={t.awaitingReview > 0} hint="Report sent to the RMC" onPress={() => open({ status: 'pending_review' })} spark={spark.awaitingReview} />
							<Tile label="Overdue" value={n(t.overdue)} warn={t.overdue > 0} hint={`Open over ${t.overdueDays} days`} onPress={() => open({ status: 'overdue' })} spark={spark.overdue} />
							<Tile label="Rework" value={n(t.rework)} warn={t.rework > 0} hint="Sent back to the engineer" onPress={() => open({ status: 'rework' })} spark={spark.rework} />
							<Tile label="Verification success" value={t.verificationRate != null ? `${t.verificationRate}%` : '—'} hint="Visits the customer confirmed" onPress={canAccess('visitChecks', 'view') ? () => go('/aftersales/visits') : undefined} spark={spark.confirmed} />
							{d.source !== 'maintenance_sheet' ? <Tile label="PAR follow-ups" value={n(t.parOpen)} warn={t.parOpen > 0} hint="Open jobs on PAR" onPress={() => open({ status: 'parOpen' })} spark={spark.parOpen} /> : null}
						</Tiles>
						<Card title="Task by RMC">
							<PeopleTable rows={d.byRmc} nameLabel="RMC" />
						</Card>
						<Charts d={d} />
						<Tiles>
							<Tile label="Average turnaround" value={turnaround(t.avgTurnaroundHours)} hint="Assigned to completed" spark={spark.completed} />
							<Tile label="Customer confirmed" value={n(t.confirmed)} spark={spark.confirmed} />
							<Tile label="Average rating" value={t.avgRating != null ? `${t.avgRating} / 5` : '—'} spark={spark.total} />
							<Tile label="PAR (unresolved or owing)" value={n(t.par)} warn={t.par > 0} onPress={() => open({ par: '1' })} spark={spark.parOpen} />
						</Tiles>
						<Card title="By engineer" aside={canAccess('jobs', 'view') ? <Button title="Service requests" size="sm" variant="ghost" onPress={() => go('/aftersales/jobs')} /> : undefined}>
							<PeopleTable rows={d.byEngineer} showTurnaround nameLabel="Engineer" />
						</Card>
						<RecentJobs d={d} />
					</View>
				)}
			</View>
		</Page>
	);
}

/** Each person's completed, in progress, pending and total, with a grand total (web: PeopleTable). */
function PeopleTable({ rows, showTurnaround, nameLabel }: { rows: { name: string; completed: number; inProgress: number; pending: number; new: number; total: number; avgTurnaroundHours?: number | null }[]; showTurnaround?: boolean; nameLabel: string }) {
	const { colors } = useTheme();
	if (!rows.length) return <EmptyState title="No tasks yet" message="Each person's completed, in progress and pending tasks show here." />;
	const sum = rows.reduce((a, r) => ({ completed: a.completed + r.completed, inProgress: a.inProgress + r.inProgress, pending: a.pending + r.pending, total: a.total + r.total }), { completed: 0, inProgress: 0, pending: 0, total: 0 });
	const cols = ['Completed', 'In progress', 'Pending', 'Total', ...(showTurnaround ? ['Turnaround'] : [])];
	const W = 84;
	const cell = (v: React.ReactNode, bold = false, color?: string) => (
		<Text size={13} weight={bold ? 'semibold' : 'regular'} style={{ width: W, textAlign: 'right', color }}>
			{v}
		</Text>
	);
	const row = (key: string, name: string, r: { completed: number; inProgress: number; pending: number; total: number; avgTurnaroundHours?: number | null }, total = false) => (
		<View key={key} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: total ? colors.background : undefined }}>
			<Text size={13} weight={total ? 'semibold' : 'regular'} numberOfLines={1} style={{ width: 150 }}>
				{name}
			</Text>
			{cell(r.completed, total)}
			{cell(r.inProgress, total)}
			{cell(r.pending, total, r.pending && !total ? colors.warning : undefined)}
			{cell(r.total, true)}
			{showTurnaround ? cell(total ? '' : turnaround(r.avgTurnaroundHours ?? null)) : null}
		</View>
	);
	return (
		<ScrollView horizontal showsHorizontalScrollIndicator={false}>
			<View>
				<View style={{ flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.background }}>
					<Text tone="tertiary" size={12} weight="semibold" style={{ width: 150 }}>
						{nameLabel}
					</Text>
					{cols.map((c) => (
						<Text key={c} tone="tertiary" size={12} weight="semibold" style={{ width: W, textAlign: 'right' }}>
							{c}
						</Text>
					))}
				</View>
				{rows.map((r) => row(r.name, r.name, r))}
				{row('__total', 'Grand total', sum, true)}
			</View>
		</ScrollView>
	);
}

/** The sheet's charts: task by month, reasons for pending (bar and share), assigned engineers, task by day, task type, region. */
function Charts({ d }: { d: AfterSalesDashboard }) {
	const [monthKind, setMonthKind] = useState<ChartKind>('bar');
	const [reasonBarKind, setReasonBarKind] = useState<ChartKind>('bar');
	const [reasonDonutKind, setReasonDonutKind] = useState<ChartKind>('donut');
	const [dayKind, setDayKind] = useState<ChartKind>('bar');
	const [engKind, setEngKind] = useState<ChartKind>('bar');
	const [typeKind, setTypeKind] = useState<ChartKind>('donut');
	const [regionKind, setRegionKind] = useState<ChartKind>('bar');
	const reasonLabels = d.pendingReasons.map((r) => r.label);
	const reasonValues = d.pendingReasons.map((r) => r.count);
	return (
		<View style={{ gap: 14 }}>
			<ChartCard title="Task by month" subtitle="Completed, in progress and pending, by the month logged" kinds={['bar', 'line', 'area']} kind={monthKind} onKind={setMonthKind}>
				<SmartChart
					kind={monthKind}
					height={260}
					labels={d.byMonth.map((m) => monthLabel(m.month))}
					series={[
						{ label: 'Completed', values: d.byMonth.map((m) => m.completed), color: TASK_COLORS.completed },
						{ label: 'In progress', values: d.byMonth.map((m) => m.inProgress), color: TASK_COLORS.inProgress },
						{ label: 'Pending', values: d.byMonth.map((m) => m.pending), color: TASK_COLORS.pending },
					]}
				/>
			</ChartCard>
			<ChartCard title="Reason for pending task" kinds={['bar', 'line']} kind={reasonBarKind} onKind={setReasonBarKind}>
				<SmartChart kind={reasonBarKind} height={260} labels={reasonLabels} series={[{ label: 'Tasks', values: reasonValues }]} horizontal={reasonBarKind === 'bar'} />
			</ChartCard>
			<ChartCard title="Reason for pending task (share)" kinds={['donut', 'pie']} kind={reasonDonutKind} onKind={setReasonDonutKind}>
				<SmartChart kind={reasonDonutKind} height={260} labels={reasonLabels} series={[{ label: 'Tasks', values: reasonValues }]} maxItems={8} />
			</ChartCard>
			<ChartCard title="Assigned engineers" subtitle="Open tasks each engineer has" kinds={['bar', 'donut']} kind={engKind} onKind={setEngKind}>
				<SmartChart kind={engKind} height={260} labels={d.assignedEngineers.map((e) => e.name)} series={[{ label: 'Open tasks', values: d.assignedEngineers.map((e) => e.open) }]} horizontal={engKind === 'bar'} maxItems={engKind === 'bar' ? 15 : 8} />
			</ChartCard>
			<ChartCard title="Task by day" subtitle="Tasks logged each day, and how many are completed" kinds={['bar', 'line', 'area']} kind={dayKind} onKind={setDayKind}>
				<SmartChart
					kind={dayKind}
					height={240}
					labels={d.byDay.map((x) => dayLabel(x.day))}
					series={[
						{ label: 'Grand total', values: d.byDay.map((x) => x.total) },
						{ label: 'Completed', values: d.byDay.map((x) => x.completed) },
					]}
				/>
			</ChartCard>
			<ChartCard title="By task type" kinds={['donut', 'pie', 'bar']} kind={typeKind} onKind={setTypeKind}>
				<SmartChart kind={typeKind} labels={d.byTaskType.map((r) => r.label)} series={[{ label: 'Tasks', values: d.byTaskType.map((r) => r.count) }]} horizontal={typeKind === 'bar'} maxItems={6} />
			</ChartCard>
			<ChartCard title="By region" kinds={['bar', 'donut']} kind={regionKind} onKind={setRegionKind}>
				<SmartChart
					kind={regionKind}
					labels={d.byRegion.map((r) => r.label)}
					series={
						regionKind === 'bar'
							? [
									{ label: 'Tasks', values: d.byRegion.map((r) => r.count) },
									{ label: 'Completed', values: d.byRegion.map((r) => r.completed) },
								]
							: [{ label: 'Tasks', values: d.byRegion.map((r) => r.count) }]
					}
				/>
			</ChartCard>
		</View>
	);
}

/** Where a "Latest changes" item opens: its row on the Maintenance sheet (or, for a job, the job). */
const taskHref = (j: { id: string; sheetRow?: number }) => (j.sheetRow ? '/aftersales/maintenance' : `/aftersales/job/${j.id}`);

function RecentJobs({ d, title = 'Latest changes' }: { d: AfterSalesDashboard; title?: string }) {
	return (
		<Card title={title}>
			{d.recent.length === 0 ? <EmptyState title="Nothing changed yet" message="Service requests show up here as they are logged and worked on." /> : null}
			{d.recent.map((j, i) => (
				<ListRow
					key={j.id}
					last={i === d.recent.length - 1}
					onPress={() => router.push(taskHref(j) as Href)}
					title={`${j.jobNumber} · ${j.contactName || 'No name'}`}
					subtitle={[jobLine(j), j.engineerName, `changed ${when(j.modifiedAt)}`].filter(Boolean).join(' · ')}
					right={<JobStatusBadge status={j.status} />}
				/>
			))}
		</Card>
	);
}

/** The field engineer's dashboard: their own jobs only. */
function EngineerDashboard({ d, spark }: { d: AfterSalesDashboard; spark: Spark }) {
	const t = d.totals;
	const mine = () => router.push('/aftersales/my-jobs');
	return (
		<View style={{ gap: 14 }}>
			<Tiles>
				<Tile label="To accept" value={n(t.assigned)} warn={t.assigned > 0} hint="Assigned to you" onPress={mine} spark={spark.assigned} />
				<Tile label="Under way" value={n(t.activeVisits)} hint="You checked in" onPress={mine} spark={spark.activeVisits} />
				<Tile label="Rework" value={n(t.rework)} warn={t.rework > 0} hint="Sent back by the RMC" onPress={mine} spark={spark.rework} />
				<Tile label="Waiting for review" value={n(t.awaitingReview)} hint="Report sent to the RMC" onPress={mine} spark={spark.awaitingReview} />
				<Tile label="Pending" value={n(t.pending)} warn={t.pending > 0} hint="Waiting on parts or the customer" onPress={mine} spark={spark.pending} />
				<Tile label="Completed" value={n(t.completed)} hint={`${t.completionRate}% of your jobs`} onPress={mine} spark={spark.completed} />
				<Tile label="Average rating" value={t.avgRating != null ? `${t.avgRating} / 5` : '—'} hint="From customers" spark={spark.total} />
				<Tile label="Average turnaround" value={turnaround(t.avgTurnaroundHours)} hint="Assigned to completed" spark={spark.completed} />
			</Tiles>
			<RecentJobs d={d} title="Your latest jobs" />
		</View>
	);
}

/** The RMC's dashboard: the queue, then the RMCs' numbers. */
function RmcDashboard({ d, spark, open }: { d: AfterSalesDashboard; spark: Spark; open: (f?: TileFilter) => void }) {
	const t = d.totals;
	return (
		<View style={{ gap: 14 }}>
			<Tiles>
				<Tile label="Unassigned" value={n(t.unassigned)} warn={t.unassigned > 0} hint="No engineer yet" onPress={() => open({ status: 'unassigned' })} spark={spark.unassigned} />
				<Tile label="Awaiting review" value={n(t.awaitingReview)} warn={t.awaitingReview > 0} hint="Reports to check" onPress={() => open({ status: 'pending_review' })} spark={spark.awaitingReview} />
				<Tile label="Overdue" value={n(t.overdue)} warn={t.overdue > 0} hint={`Open over ${t.overdueDays} days`} onPress={() => open({ status: 'overdue' })} spark={spark.overdue} />
				<Tile label="Rework" value={n(t.rework)} warn={t.rework > 0} hint="Back with the engineer" onPress={() => open({ status: 'rework' })} spark={spark.rework} />
				<Tile label="Assigned" value={n(t.assigned)} hint="Not started yet" onPress={() => open({ status: 'assigned' })} spark={spark.assigned} />
				<Tile label="Active visits" value={n(t.activeVisits)} hint="Engineer checked in" onPress={() => open({ status: 'in_progress' })} spark={spark.activeVisits} />
				<Tile label="Pending" value={n(t.pending)} warn={t.pending > 0} onPress={() => open({ status: 'pending' })} spark={spark.pending} />
				{d.source !== 'maintenance_sheet' ? <Tile label="PAR follow-ups" value={n(t.parOpen)} warn={t.parOpen > 0} hint="Open jobs on PAR" onPress={() => open({ status: 'parOpen' })} spark={spark.parOpen} /> : null}
			</Tiles>
			<Card title="Task by RMC">
				<PeopleTable rows={d.byRmc} nameLabel="RMC" />
			</Card>
			<RecentJobs d={d} />
		</View>
	);
}

/** The After Sales admin's dashboard: the customer calls. */
function AdminDashboard({ d, spark }: { d: AfterSalesDashboard; spark: Spark }) {
	const v = d.verification ?? { toCheck: 0, confirmed: 0, notConfirmed: 0, unreachable: 0, disputed: 0 };
	const t = d.totals;
	const go = (check: string) => () => router.push({ pathname: '/aftersales/visits', params: { check } } as unknown as Href);
	return (
		<View style={{ gap: 14 }}>
			<Tiles>
				<Tile label="Visits to call" value={n(v.toCheck)} warn={v.toCheck > 0} hint="Not confirmed with the customer yet" onPress={go('to_check')} spark={spark.total} />
				<Tile label="Confirmed" value={n(v.confirmed)} onPress={go('confirmed')} spark={spark.confirmed} />
				<Tile label="Not confirmed" value={n(v.notConfirmed)} warn={v.notConfirmed > 0} onPress={go('not_confirmed')} spark={spark.incomplete} />
				<Tile label="Couldn't reach" value={n(v.unreachable)} hint="Call again" onPress={go('unreachable')} spark={spark.pending} />
				<Tile label="Disputed" value={n(v.disputed)} warn={v.disputed > 0} onPress={go('disputed')} spark={spark.rework} />
				<Tile label="Verification success" value={t.verificationRate != null ? `${t.verificationRate}%` : '—'} hint="Visits the customer confirmed" spark={spark.confirmed} />
			</Tiles>
			<Card title="By engineer">
				<PeopleTable rows={d.byEngineer} showTurnaround nameLabel="Engineer" />
			</Card>
			<RecentJobs d={d} />
		</View>
	);
}
