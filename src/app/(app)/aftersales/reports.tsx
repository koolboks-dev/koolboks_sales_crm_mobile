import React, { useState } from 'react';
import { View } from 'react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useAppSelector } from '@/store/store';
import { apiBaseUrl } from '@/utils/apiBase';
import { useGetAfterSalesDashboardQuery, useGetAfterSalesOptionsQuery, type AfterSalesReport } from '@/store/services/aftersalesApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { addDays } from '@/utils/fieldActivity';
import { shareDownload } from '@/lib/exportSheet';
import { toastError } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, EmptyState, Segmented, Select, Stat, StatGrid } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { turnaround } from '@/components/features/aftersales/AfterSalesUi';

type Range = 'today' | 'week' | 'month' | 'year' | 'custom';
const rangeOf = (r: Range, today: string, custom: { from: string; to: string }) => {
	if (r === 'today') return { from: today, to: today };
	if (r === 'week') {
		const dow = new Date(`${today}T12:00:00Z`).getUTCDay() || 7;
		return { from: addDays(today, 1 - dow), to: today };
	}
	if (r === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
	if (r === 'year') return { from: `${today.slice(0, 4)}-01-01`, to: today };
	return custom;
};
const REPORTS: { dataset: AfterSalesReport; title: string; about: string }[] = [
	{ dataset: 'visits', title: 'Visits in detail', about: 'One row a visit: the customer, check-in and check-out, time on site, diagnosis, repair and test, sign-off and feedback.' },
	{ dataset: 'jobs', title: 'Jobs', about: 'Every job logged in the period, with all the sheet columns and the field record.' },
	{ dataset: 'engineers', title: 'By engineer', about: 'Completed, in progress and pending per engineer, with turnaround.' },
	{ dataset: 'rmc', title: 'By RMC', about: 'The same per RMC.' },
	{ dataset: 'regions', title: 'By region', about: 'Jobs and completions per region.' },
	{ dataset: 'months', title: 'By month', about: 'Jobs logged and completed each month (annual record).' },
	{ dataset: 'reasons', title: 'Pending reasons', about: 'Why open jobs are waiting.' },
];

/** After Sales reports (web: app/aftersales/reports): jobs by day, week, month or year, by engineer and region; Excel / CSV to share. */
export default function AfterSalesReports() {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const canView = canAccess('afterSalesReports', 'view');
	const token = useAppSelector((s) => (s as { auth?: { token?: string | null } }).auth?.token);
	const today = lagosToday();
	const [range, setRange] = useState<Range>('week');
	const [custom, setCustom] = useState({ from: `${today.slice(0, 7)}-01`, to: today });
	const [region, setRegion] = useState('');
	const [busy, setBusy] = useState('');
	const { from, to } = rangeOf(range, today, custom);
	const { data, isLoading, isFetching, isError, error } = useGetAfterSalesDashboardQuery({ from, to, region: region || undefined }, { skip: !canView });
	useApiError(isError, error, "Couldn't load the report.");
	const regions = useGetAfterSalesOptionsQuery(undefined, { skip: !canView }).data?.data.regions ?? [];
	if (!canView) return <AccessRestricted />;
	const d = data?.data;
	const download = async (dataset: AfterSalesReport, format: 'xlsx' | 'csv') => {
		setBusy(`${dataset}-${format}`);
		try {
			const q = new URLSearchParams({ dataset, format, from, to, ...(region ? { region } : {}) }).toString();
			await shareDownload(`${apiBaseUrl()}/api/v1/aftersales/reports/export?${q}`, token, `aftersales-${dataset}-${from}-to-${to}.${format}`);
		} catch (e) {
			toastError(e instanceof Error ? e.message : "Couldn't create the report");
		} finally {
			setBusy('');
		}
	};
	const rollup = (rows: { name: string; total: number; completed: number; pending: number | null; extra?: string }[]) =>
		rows.length ? (
			rows.map((r, i) => (
				<View key={r.name} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: colors.border }}>
					<Text weight="medium" style={{ flex: 1 }}>
						{r.name}
					</Text>
					<Text tone="secondary" size={13}>
						{r.total} jobs · {r.completed} done{r.pending !== null ? ` · ${r.pending} pending` : ''}
						{r.extra ? ` · ${r.extra}` : ''}
					</Text>
				</View>
			))
		) : (
			<Text tone="secondary">Nothing in this period.</Text>
		);
	return (
		<Page>
			<PageHeading title="Reports" subtitle="After Sales jobs by day, week, month or year, by engineer, RMC and region." />
			<View style={{ gap: 12 }}>
				{regions.length ? <Select label="Region" value={region} onChange={setRegion} options={[{ value: '', label: 'All regions' }, ...regions.map((r) => ({ value: r, label: r }))]} /> : null}
				<Segmented
					label="Period"
					size="sm"
					value={range}
					onChange={setRange}
					options={[
						{ value: 'today', label: 'Today' },
						{ value: 'week', label: 'This week' },
						{ value: 'month', label: 'This month' },
						{ value: 'year', label: 'This year' },
						{ value: 'custom', label: 'Dates' },
					]}
				/>
				{range === 'custom' ? (
					<View style={{ flexDirection: 'row', gap: 10 }}>
						<View style={{ flex: 1 }}>
							<DatePicker label="From" value={custom.from} max={custom.to} onChange={(v) => v && setCustom((c) => ({ ...c, from: v }))} />
						</View>
						<View style={{ flex: 1 }}>
							<DatePicker label="To" value={custom.to} min={custom.from} max={today} onChange={(v) => v && setCustom((c) => ({ ...c, to: v }))} />
						</View>
					</View>
				) : null}
				{isError ? (
					<EmptyState title="The report isn't available" message="Check your connection and try again." />
				) : isLoading || !d ? (
					[0, 1].map((i) => <Skeleton key={i} style={{ height: 90 }} />)
				) : (
					<View style={{ gap: 12, opacity: isFetching ? 0.7 : 1 }}>
						<StatGrid>
							<Stat label="Jobs logged" value={d.totals.total.toLocaleString('en-NG')} />
							<Stat label="Completed" value={d.totals.completed.toLocaleString('en-NG')} hint={`${d.totals.completionRate}% completion`} />
							<Stat label="Still open" value={d.totals.incomplete.toLocaleString('en-NG')} hint={`${d.totals.pending} pending`} tone={d.totals.incomplete ? 'warn' : undefined} />
							<Stat label="Average turnaround" value={turnaround(d.totals.avgTurnaroundHours)} />
						</StatGrid>
						<Card title="Downloads">
							{REPORTS.map((r, i) => (
								<View key={r.dataset} style={{ paddingVertical: 10, gap: 8, borderTopWidth: i ? 1 : 0, borderColor: colors.border }}>
									<Text weight="semibold">{r.title}</Text>
									<Text tone="tertiary" size={13}>
										{r.about}
									</Text>
									<View style={{ flexDirection: 'row', gap: 10 }}>
										<Button title="Excel" variant="outline" size="sm" loading={busy === `${r.dataset}-xlsx`} onPress={() => download(r.dataset, 'xlsx')} style={{ flex: 1 }} />
										<Button title="CSV" variant="outline" size="sm" loading={busy === `${r.dataset}-csv`} onPress={() => download(r.dataset, 'csv')} style={{ flex: 1 }} />
									</View>
								</View>
							))}
						</Card>
						<Card title="By engineer">{rollup(d.byEngineer.map((e) => ({ name: e.name, total: e.total, completed: e.completed, pending: e.pending, extra: turnaround(e.avgTurnaroundHours) })))}</Card>
						<Card title="By region">{rollup(d.byRegion.map((r) => ({ name: r.label, total: r.count, completed: r.completed, pending: null })))}</Card>
					</View>
				)}
			</View>
		</Page>
	);
}
