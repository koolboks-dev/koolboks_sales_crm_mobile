import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { BarChart3, Download } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useAppSelector } from '@/store/store';
import { useGetBusinessUnitsQuery, useGetRegionsQuery } from '@/store/services/orgApi';
import { useGetPositionsQuery } from '@/store/services/staffApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { useGetRollupQuery, type DayPart, type ExportDataset, type ReportMetric, type RollupDayPart, type RollupGroup, type RollupLine, type RollupRow } from '@/store/services/reportsApi';
import { addDays, formatNaira, progressWidth, shortDay } from '@/utils/fieldActivity';
import { apiBaseUrl } from '@/utils/apiBase';
import { shareDownload } from '@/lib/exportSheet';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, ProgressBar, Segmented, Select } from '@/components/ui/kit';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';

// The web's app/sales/reports: target vs actual for any dates, grouped by
// person, business unit, region, position or manager, quality apart from
// quantity; and the BI team's Excel / CSV exports (shared from the phone).

type Range = 'today' | 'week' | 'month' | 'custom';

const presetOf = (r: Exclude<Range, 'custom'>, today: string) => {
	if (r === 'today') return { from: today, to: today };
	if (r === 'week') {
		const dow = new Date(`${today}T12:00:00Z`).getUTCDay() || 7;
		return { from: addDays(today, 1 - dow), to: today };
	}
	return { from: `${today.slice(0, 7)}-01`, to: today };
};

const GROUPS: { value: RollupGroup; label: string }[] = [
	{ value: 'agent', label: 'Person' },
	{ value: 'business_unit', label: 'Business unit' },
	{ value: 'region', label: 'Region' },
	{ value: 'position', label: 'Position' },
	{ value: 'manager', label: 'Manager' },
];

const METRICS: { metric: ReportMetric; label: string; money?: boolean }[] = [
	{ metric: 'ENGAGEMENTS', label: 'Customers engaged' },
	{ metric: 'CALLS', label: 'Calls' },
	{ metric: 'LEADS', label: 'New leads' },
	{ metric: 'PROSPECTS', label: 'Prospects logged' },
	{ metric: 'CONVERSIONS', label: 'Conversions' },
	{ metric: 'SALES_VALUE', label: 'Sales value', money: true },
];

const DATASETS: { value: ExportDataset; label: string; about: string }[] = [
	{ value: 'all', label: 'Everything (one workbook)', about: 'Every sheet below in one Excel file.' },
	{ value: 'performance', label: 'Performance by person', about: 'Each person: targets, actuals, % achieved and quality for the dates.' },
	{ value: 'activities', label: 'Activities', about: 'Every visit, call, store day and check-in, with GPS result and outcome.' },
	{ value: 'customers', label: 'Customers', about: 'Customers in your area with their category, status and assigned agent.' },
	{ value: 'coaching', label: 'Coaching sessions', about: 'Coaching sessions with each score.' },
	{ value: 'meetings', label: 'Team meetings', about: 'Team meetings, attendance and actions.' },
	{ value: 'staff', label: 'Staff', about: 'Everyone with their position, business unit, manager and employee code.' },
];

const DAY_PARTS: { part: DayPart; label: string }[] = [
	{ part: 'field', label: 'Field days' },
	{ part: 'store', label: 'Store days' },
];

const rate = (v: number | null) => (v == null ? '—' : `${v}%`);

export default function ReportsScreen() {
	const { canAccess, isAdmin, isSuperAdmin } = usePrivilege();
	const isManager = isAdmin || isSuperAdmin;
	const canExport = canAccess('reports', 'view');
	const [today] = useState(lagosToday);
	const [range, setRange] = useState<Range>('month');
	const [custom, setCustom] = useState(() => presetOf('month', today));
	const { from, to } = range === 'custom' ? custom : presetOf(range, today);
	const badRange = !from || !to || from > to;
	const [groupBy, setGroupBy] = useState<RollupGroup>('agent');
	const [regionId, setRegionId] = useState('');
	const [businessUnitId, setBusinessUnitId] = useState('');
	const [position, setPosition] = useState('');
	const regions = useGetRegionsQuery(undefined, { skip: !isManager }).data?.data ?? [];
	const busData = useGetBusinessUnitsQuery(undefined, { skip: !isManager }).data;
	const bus = useMemo(() => (busData?.data ?? []).filter((b) => !regionId || b.regionId === regionId), [busData, regionId]);
	const positions = (useGetPositionsQuery(undefined, { skip: !isManager }).data?.data ?? []).filter((p) => p.access !== 'super_admin');
	const { data, isLoading, isFetching, isError, error, refetch } = useGetRollupQuery({ from, to, groupBy, regionId: regionId || undefined, businessUnitId: businessUnitId || undefined, position: position || undefined }, { skip: badRange });
	useApiError(isError, error, "Couldn't load the report.");
	const rows = useMemo(() => data?.data ?? [], [data]);
	const totals = useMemo(() => totalOf(rows), [rows]);
	const hasDays = rows.some((r) => r.days);

	return (
		<Page>
			<PageHeading title="Reports" subtitle={badRange ? 'Pick the dates to report on.' : `Targets against what was done, ${from === to ? shortDay(from) : `${shortDay(from)} – ${shortDay(to)}`}.`} />
			<View style={{ gap: 14 }}>
				<Segmented
					label="Dates"
					size="sm"
					stretch
					value={range}
					onChange={(r) => {
						if (r === 'custom') setCustom({ from, to });
						setRange(r);
					}}
					options={[
						{ value: 'today', label: 'Today' },
						{ value: 'week', label: 'This week' },
						{ value: 'month', label: 'This month' },
						{ value: 'custom', label: 'Pick dates' },
					]}
				/>
				{range === 'custom' ? (
					<View style={{ flexDirection: 'row', gap: 12 }}>
						<View style={{ flex: 1 }}>
							<DatePicker label="From" value={custom.from} onChange={(v) => setCustom((c) => ({ ...c, from: v ?? '' }))} />
						</View>
						<View style={{ flex: 1 }}>
							<DatePicker label="To" value={custom.to} min={custom.from || undefined} onChange={(v) => setCustom((c) => ({ ...c, to: v ?? '' }))} />
						</View>
					</View>
				) : null}
				{canExport ? <ExportCard from={from} to={to} disabled={badRange} /> : null}
				<Card title="Target vs actual" padded>
					<View style={{ gap: 12 }}>
						{isManager ? (
							<>
								<Select label="Group by" options={GROUPS} value={groupBy} onChange={setGroupBy} />
								{regions.length > 1 ? <Select label="Region" options={[{ value: '', label: 'All regions' }, ...regions.map((r) => ({ value: r.id, label: r.name }))]} value={regionId} onChange={(v) => (setRegionId(v), setBusinessUnitId(''))} /> : null}
								{bus.length > 1 ? <Select label="Business unit" options={[{ value: '', label: 'All business units' }, ...bus.map((b) => ({ value: b.id, label: b.name }))]} value={businessUnitId} onChange={setBusinessUnitId} /> : null}
								<Select label="Position" options={[{ value: '', label: 'All positions' }, ...positions.map((p) => ({ value: p.code, label: p.label }))]} value={position} onChange={setPosition} />
							</>
						) : null}
						<Text tone="tertiary" size={12}>
							{data?.period ? `These dates are a whole ${data.period === 'daily' ? 'day' : data.period === 'weekly' ? 'week' : 'month'}, so ${data.period} targets are used where set.` : 'Targets for these dates are the daily target times working days (Monday to Saturday).'}
							{hasDays ? ' Merchandisers and Ambassadors: the field-day and store-day targets times the days on their schedule.' : ''}
						</Text>
					</View>
				</Card>
				{badRange ? (
					<EmptyState icon={BarChart3} title="Pick the dates" message="Choose a start date on or before the end date." />
				) : isError ? (
					<EmptyState icon={BarChart3} title="The report isn't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
				) : isLoading ? (
					[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 160 }} />)
				) : rows.length === 0 ? (
					<EmptyState icon={BarChart3} title="Nobody to report on" message={isManager ? 'People appear here once they have a position and a business unit in your area.' : 'Your report appears here once you have a position and a business unit.'} />
				) : (
					<View style={{ gap: 12, opacity: isFetching ? 0.7 : 1 }}>
						{rows.length > 1 ? <RowCard r={totals} groupBy={groupBy} hasDays={hasDays} total /> : null}
						{rows.map((r) => (
							<RowCard key={r.key} r={r} groupBy={groupBy} hasDays={hasDays} />
						))}
					</View>
				)}
			</View>
		</Page>
	);
}

function RowCard({ r, groupBy, total, hasDays }: { r: RollupRow; groupBy: RollupGroup; total?: boolean; hasDays?: boolean }) {
	const { colors } = useTheme();
	const people = `${r.agents} ${r.agents === 1 ? 'person' : 'people'}`;
	const onLeave = !total && r.leaveDays ? ` · ${r.leaveDays} ${r.leaveDays === 1 ? 'day' : 'days'} on leave (no target)` : '';
	const sub = (total ? people : groupBy === 'agent' ? [r.position, r.businessUnit, r.code].filter(Boolean).join(' · ') : `${people}${r.code && groupBy !== 'position' ? ` · ${r.code}` : ''}`) + onLeave;
	const cell = (label: string, body: React.ReactNode, key = label) => (
		<View key={key} style={{ width: '50%', paddingVertical: 8, paddingRight: 10, gap: 3 }}>
			<Text tone="tertiary" size={11}>
				{label}
			</Text>
			{body}
		</View>
	);
	return (
		<Card padded style={total ? { borderColor: colors.primary } : undefined}>
			<Text weight="semibold" size={15}>
				{total ? 'Total' : r.label}
			</Text>
			{sub ? (
				<Text tone="tertiary" size={12}>
					{sub}
				</Text>
			) : null}
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
				{METRICS.map((m) => cell(m.label, <Line line={r.quantity[m.metric]} money={m.money} />, m.metric))}
				{cell('Verified visits', <Text size={13}>{rate(r.quality.verifiedRate)}</Text>)}
				{cell('Calls answered', <Text size={13}>{rate(r.quality.connectRate)}</Text>)}
				{cell(
					'Coaching score',
					<Text size={13}>
						{r.quality.avgCoachingScore != null ? `${r.quality.avgCoachingScore} / 5` : '—'}
						{r.quality.coachingSessions > 0 ? <Text tone="tertiary" size={11}>{` · ${r.quality.coachingSessions} ${r.quality.coachingSessions === 1 ? 'session' : 'sessions'}`}</Text> : null}
					</Text>,
				)}
				{cell(
					'Overdue follow-ups',
					<Text size={13} style={{ color: r.quality.overdueFollowUps ? colors.error : undefined }}>
						{r.quality.overdueFollowUps}
					</Text>,
				)}
				{hasDays ? DAY_PARTS.map((d) => cell(d.label, <DayCell part={r.days?.[d.part]} />, d.part)) : null}
			</View>
		</Card>
	);
}

function DayCell({ part }: { part?: RollupDayPart | null }) {
	const { colors } = useTheme();
	if (!part) return <Text tone="tertiary">—</Text>;
	return (
		<View style={{ gap: 3 }}>
			<Line line={{ actual: part.engagements, target: part.target, variance: null, percent: part.percent }} />
			<Text size={11} style={{ color: part.scheduled && part.active < part.scheduled ? colors.error : colors.textTertiary }}>
				Logged {part.active} of {part.scheduled} {part.scheduled === 1 ? 'day' : 'days'}
			</Text>
		</View>
	);
}

function Line({ line, money }: { line: RollupLine; money?: boolean }) {
	const fmt = (n: number) => (money ? formatNaira(n) : n.toLocaleString('en-NG'));
	return (
		<View style={{ gap: 3 }}>
			<Text size={13} weight="medium">
				{fmt(line.actual)}
				{line.target != null ? <Text tone="tertiary" size={13}>{` / ${fmt(line.target)}`}</Text> : null}
			</Text>
			{line.target != null && line.matched != null && line.matched !== line.actual ? (
				<Text tone="tertiary" size={11}>
					{fmt(line.matched)} against target
				</Text>
			) : null}
			{line.percent != null ? (
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
					<View style={{ flex: 1, maxWidth: 80 }}>
						<ProgressBar pct={progressWidth(line.percent, 100)} />
					</View>
					<Text tone="tertiary" size={11}>
						{line.percent}%
					</Text>
				</View>
			) : null}
		</View>
	);
}

/** The "Total" row: sums of quantity; quality weighted by people (web: totalOf). */
function totalOf(rows: RollupRow[]): RollupRow {
	const sum = (metric: ReportMetric): RollupLine => {
		const actual = rows.reduce((s, r) => s + r.quantity[metric].actual, 0);
		const withTarget = rows.filter((r) => r.quantity[metric].target != null);
		const target = withTarget.length ? withTarget.reduce((s, r) => s + (r.quantity[metric].target ?? 0), 0) : null;
		const matched = withTarget.reduce((s, r) => s + (r.quantity[metric].matched ?? r.quantity[metric].actual), 0);
		return {
			actual: Math.round(actual * 100) / 100,
			target,
			matched: target == null ? null : Math.round(matched * 100) / 100,
			variance: target == null ? null : Math.round((matched - target) * 100) / 100,
			percent: target ? Math.round((matched / target) * 1000) / 10 : null,
		};
	};
	const avg = (pick: (r: RollupRow) => number | null) => {
		const vals = rows.map((r) => [pick(r), r.agents] as const).filter(([v]) => v != null) as [number, number][];
		const n = vals.reduce((s, [, w]) => s + w, 0);
		return n ? Math.round((vals.reduce((s, [v, w]) => s + v * w, 0) / n) * 10) / 10 : null;
	};
	const sessions = rows.reduce((s, r) => s + r.quality.coachingSessions, 0);
	const withDays = rows.filter((r) => r.days);
	const dayTotal = (part: DayPart): RollupDayPart => {
		const ps = withDays.map((r) => r.days![part]);
		const scheduled = ps.reduce((s, p) => s + p.scheduled, 0);
		const active = ps.reduce((s, p) => s + p.active, 0);
		const engagements = ps.reduce((s, p) => s + p.engagements, 0);
		const targets = ps.filter((p) => p.target != null);
		const target = targets.length ? targets.reduce((s, p) => s + (p.target ?? 0), 0) : null;
		return { scheduled, active, engagements, target, compliance: scheduled ? Math.round((active / scheduled) * 1000) / 10 : null, percent: target ? Math.round((engagements / target) * 1000) / 10 : null };
	};
	return {
		key: 'total',
		label: 'Total',
		code: null,
		agents: rows.reduce((s, r) => s + r.agents, 0),
		quantity: Object.fromEntries(METRICS.map((m) => [m.metric, sum(m.metric)])) as Record<ReportMetric, RollupLine>,
		quality: {
			verifiedRate: avg((r) => r.quality.verifiedRate),
			connectRate: avg((r) => r.quality.connectRate),
			avgCoachingScore: sessions ? Math.round((rows.reduce((s, r) => s + (r.quality.avgCoachingScore ?? 0) * r.quality.coachingSessions, 0) / sessions) * 100) / 100 : null,
			coachingSessions: sessions,
			overdueFollowUps: rows.reduce((s, r) => s + r.quality.overdueFollowUps, 0),
		},
		days: withDays.length ? { field: dayTotal('field'), store: dayTotal('store') } : null,
	} as RollupRow;
}

function ExportCard({ from, to, disabled }: { from: string; to: string; disabled: boolean }) {
	const token = useAppSelector((s) => (s as { auth?: { token?: string | null } }).auth?.token);
	const [dataset, setDataset] = useState<ExportDataset>('all');
	const [format, setFormat] = useState<'xlsx' | 'csv'>('xlsx');
	const [busy, setBusy] = useState(false);
	const csvAllowed = dataset !== 'all';
	const chosen = DATASETS.find((d) => d.value === dataset);
	const download = () => {
		const fmt = csvAllowed ? format : 'xlsx';
		const q = new URLSearchParams({ dataset, format: fmt, from, to }).toString();
		setBusy(true);
		shareDownload(`${apiBaseUrl()}/api/v1/reports/export?${q}`, token, `koolboks-${dataset}-${from}-to-${to}.${fmt}`)
			.then((name) => toastSuccess(`Made ${name}`))
			.catch((e: unknown) => toastError(e instanceof Error ? e.message : "Couldn't create the file."))
			.finally(() => setBusy(false));
	};
	return (
		<Card title="Export for the BI team" padded>
			<View style={{ gap: 12 }}>
				<Select label="What to export" options={DATASETS.map(({ value, label }) => ({ value, label }))} value={dataset} onChange={setDataset} />
				<Text tone="tertiary" size={12}>
					{chosen?.about} Rows carry stable ids and codes so the BI dashboard can join them.
				</Text>
				<Segmented label="File type" value={csvAllowed ? format : 'xlsx'} onChange={setFormat} options={csvAllowed ? [{ value: 'xlsx', label: 'Excel' }, { value: 'csv', label: 'CSV' }] : [{ value: 'xlsx', label: 'Excel' }]} />
				<Button title="Download" icon={<Download size={16} color="#fff" />} loading={busy} disabled={disabled || busy} onPress={download} />
			</View>
		</Card>
	);
}
