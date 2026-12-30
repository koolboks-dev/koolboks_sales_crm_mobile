import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Download, Settings2 } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import {
	useGetEngineerPerformanceQuery,
	useGetMyPerformanceQuery,
	useGetPerformanceGoalsQuery,
	useGetTeamPerformanceQuery,
	useSavePerformanceGoalsMutation,
	type EngineerPerformance,
	type EngineerRow,
	type PerformanceGoals,
	type PerformanceMeasures,
	type PerformancePeriod,
	type TeamPerformance,
} from '@/store/services/aftersalesPerformanceApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { shareSheet } from '@/lib/exportSheet';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, Segmented, Select, Stat, StatGrid } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Input from '@/components/ui/Input';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';

const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const rangeLabel = (from: string, to: string) => (from === to ? dayLabel(from) : `${dayLabel(from)} – ${dayLabel(to)}`);
const percent = (v: number | null | undefined) => (v == null ? '—' : `${Math.round(v * 10) / 10}%`);
const below = (v: number | null | undefined, goal: number): 'warn' | undefined => (v != null && v < goal ? 'warn' : undefined);
const time12 = (hhmm: string) => {
	const [h, m] = hhmm.split(':').map(Number);
	return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The six measures, each against its goal. */
function MeasureStats({ m }: { m: PerformanceMeasures }) {
	const e = m.engagements;
	return (
		<StatGrid>
			<Stat label="Maintenance resolution" value={percent(m.maintenance.rate)} hint={`${m.maintenance.resolved} of ${m.maintenance.assigned} · goal ${m.maintenance.goal}%`} tone={below(m.maintenance.rate, m.maintenance.goal)} />
			<Stat label="Installation completion" value={percent(m.installation.rate)} hint={`${m.installation.completed} of ${m.installation.assigned} · goal ${m.installation.goal}%`} tone={below(m.installation.rate, m.installation.goal)} />
			<Stat
				label="Sales engagements"
				value={e.target.total ? `${e.done.hotel + e.done.restaurant + e.done.bar} / ${e.target.total}` : 'Waived'}
				hint={e.target.total ? `Hotels ${e.done.hotel}/${e.target.hotel} · Restaurants ${e.done.restaurant}/${e.target.restaurant} · Bars ${e.done.bar}/${e.target.bar}${e.waivedDays ? ` · ${plural(e.waivedDays, 'day')} waived` : ''}` : `No target: ${plural(e.waivedDays, 'day')} waived for jobs${e.leaveDays ? `, ${e.leaveDays} on leave` : ''}`}
				tone={e.achievement != null && e.achievement < 100 ? 'warn' : undefined}
			/>
			<Stat label="Customer satisfaction" value={percent(m.rating.pct)} hint={m.rating.count ? `${m.rating.average}/5 from ${plural(m.rating.count, 'customer')} · goal ${m.rating.goal}%` : `No ratings yet · goal ${m.rating.goal}%`} tone={below(m.rating.pct, m.rating.goal)} />
			<Stat label="Professional appearance" value={percent(m.appearance.pct)} hint={m.appearance.days ? `${m.appearance.average}/5 over ${plural(m.appearance.days, 'day')} · goal ${m.appearance.goal}%` : `Not rated yet · goal ${m.appearance.goal}%`} tone={below(m.appearance.pct, m.appearance.goal)} />
			<Stat label="Punctuality" value={percent(m.punctuality.pct)} hint={m.punctuality.days ? `${m.punctuality.late} late of ${plural(m.punctuality.days, 'clock-in')} · goal ${m.punctuality.goal}%` : `No clock-ins yet · goal ${m.punctuality.goal}%`} tone={below(m.punctuality.pct, m.punctuality.goal)} />
		</StatGrid>
	);
}

const MEASURE_HEAD = ['Maintenance resolution %', 'Maintenance resolved', 'Maintenance assigned', 'Installation completion %', 'Installations completed', 'Installations assigned', 'Engagements done', 'Engagement target', 'Hotels', 'Restaurants', 'Bars', 'Days waived', 'Customer satisfaction %', 'Average rating', 'Ratings', 'Appearance %', 'Days rated', 'Punctuality %', 'Late clock-ins', 'Clock-ins'];
const measureCells = (m: PerformanceMeasures) => [
	m.maintenance.rate, m.maintenance.resolved, m.maintenance.assigned,
	m.installation.rate, m.installation.completed, m.installation.assigned,
	m.engagements.done.hotel + m.engagements.done.restaurant + m.engagements.done.bar, m.engagements.target.total,
	`${m.engagements.done.hotel}/${m.engagements.target.hotel}`, `${m.engagements.done.restaurant}/${m.engagements.target.restaurant}`, `${m.engagements.done.bar}/${m.engagements.target.bar}`, m.engagements.waivedDays,
	m.rating.pct, m.rating.average, m.rating.count,
	m.appearance.pct, m.appearance.days,
	m.punctuality.pct, m.punctuality.late, m.punctuality.days,
];
const teamCsv = (t: TeamPerformance) => shareSheet(`engineer-performance-${t.from}-to-${t.to}`, ['Engineer', 'Role', ...MEASURE_HEAD], t.engineers.map((e) => [e.name, e.roleName, ...measureCells(e)]));
const engineerCsv = (e: EngineerPerformance) =>
	shareSheet(`${e.name.replace(/[^\w-]+/g, '-')}-performance-${e.from}-to-${e.to}`, ['Engineer', e.name], [
		['Period', `${e.from} to ${e.to}`],
		[],
		MEASURE_HEAD,
		measureCells(e),
		[],
		['Date', 'Jobs on hand', 'Sales target', 'Hotels', 'Restaurants', 'Bars', 'Other', 'Clock-in', 'Deadline', 'Late', 'Customer rating (of 5)', 'Ratings', 'Appearance (of 5)', 'Maintenance assigned', 'Maintenance resolved', 'Installations assigned', 'Installations completed'],
		...e.days.map((d) => [
			d.date, d.jobsOnHand, !d.workday ? 'Weekend' : d.onLeave ? 'On leave' : d.engagementWaived ? 'Waived (jobs)' : 'On',
			d.engagements.hotel, d.engagements.restaurant, d.engagements.bar, d.engagements.other,
			d.checkIn?.at ?? '', d.deadline, d.checkIn ? (d.checkIn.late ? 'Late' : 'On time') : '', d.rating?.average ?? '', d.rating?.count ?? '', d.appearance?.score ?? '',
			d.maintenance.assigned, d.maintenance.resolved, d.installation.assigned, d.installation.completed,
		]),
	]);

/** One engineer: the six measures and every day of the period. */
function EngineerReport({ data, onClose }: { data: EngineerPerformance; onClose?: () => void }) {
	const { colors } = useTheme();
	const today = data.days.find((d) => d.date === lagosToday());
	return (
		<View style={{ gap: 12 }}>
			<View style={{ gap: 2 }}>
				<Text weight="semibold" size={16}>
					{data.name}
				</Text>
				<Text tone="tertiary" size={13}>
					{[data.roleName, rangeLabel(data.from, data.to)].filter(Boolean).join(' · ')}
				</Text>
			</View>
			<View style={{ flexDirection: 'row', gap: 10 }}>
				<Button title="Download report" variant="outline" size="sm" icon={<Download size={16} color={colors.textPrimary} />} onPress={() => void engineerCsv(data)} style={{ flex: 1 }} />
				{onClose ? <Button title="Close" variant="ghost" size="sm" onPress={onClose} /> : null}
			</View>
			{today?.workday ? (
				<Card padded>
					<Text tone="secondary" size={13}>
						<Text weight="semibold">Today:</Text> {plural(today.jobsOnHand, 'job')} on hand · {today.onLeave ? 'on leave' : today.engagementWaived ? 'sales engagement target waived (jobs come first)' : 'sales engagement target on'} · resumption by {time12(today.deadline)}
						{today.checkIn ? ` · clocked in ${time12(today.checkIn.at)}${today.checkIn.late ? ' (late)' : ''}` : ' · not clocked in yet'}
					</Text>
				</Card>
			) : null}
			<MeasureStats m={data} />
			<Card title="Day by day">
				{data.days.map((d, i) => (
					<View key={d.date} style={{ paddingVertical: 10, gap: 3, borderTopWidth: i ? 1 : 0, borderColor: colors.border, opacity: d.workday ? 1 : 0.6 }}>
						<View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
							<Text weight="medium">{dayLabel(d.date)}</Text>
							<Text tone="secondary" size={12}>
								{!d.workday ? 'Weekend' : d.onLeave ? 'On leave' : d.engagementWaived ? 'Sales waived (jobs)' : 'Sales target on'} · {plural(d.jobsOnHand, 'job')}
							</Text>
						</View>
						<Text size={12} style={{ color: d.checkIn ? (d.checkIn.late ? colors.error : colors.success) : colors.textTertiary }}>
							{d.checkIn ? `In ${time12(d.checkIn.at)} ${d.checkIn.late ? `· late (by ${time12(d.deadline)})` : '· on time'}` : `Not in (by ${time12(d.deadline)})`}
						</Text>
						<Text tone="tertiary" size={12}>
							H/R/B {d.engagements.hotel}/{d.engagements.restaurant}/{d.engagements.bar}
							{d.engagements.other ? ` +${d.engagements.other} other` : ''} · rating {d.rating ? `${d.rating.average}/5 (${d.rating.count})` : '—'} · appearance {d.appearance ? `${d.appearance.score}/5` : '—'}
							{d.maintenance.assigned ? ` · maintenance ${d.maintenance.resolved} of ${d.maintenance.assigned}` : ''}
							{d.installation.assigned ? ` · installation ${d.installation.completed} of ${d.installation.assigned}` : ''}
						</Text>
					</View>
				))}
			</Card>
		</View>
	);
}

const GOAL_FIELDS: { key: keyof PerformanceGoals; label: string; kind: 'pct' | 'count' | 'time' }[] = [
	{ key: 'maintenanceRate', label: 'Maintenance resolution (%)', kind: 'pct' },
	{ key: 'installationRate', label: 'Installation completion (%)', kind: 'pct' },
	{ key: 'hotels', label: 'Hotels a week', kind: 'count' },
	{ key: 'restaurants', label: 'Restaurants a week', kind: 'count' },
	{ key: 'bars', label: 'Bars a week', kind: 'count' },
	{ key: 'waiverJobs', label: 'Jobs on hand that waive the day', kind: 'count' },
	{ key: 'ratingPct', label: 'Customer satisfaction (%)', kind: 'pct' },
	{ key: 'appearancePct', label: 'Professional appearance (%)', kind: 'pct' },
	{ key: 'punctualityPct', label: 'Punctuality (%)', kind: 'pct' },
	{ key: 'salesDeadline', label: 'Resumption on a sales day (HH:MM)', kind: 'time' },
	{ key: 'jobDayDeadline', label: 'Resumption with jobs (HH:MM)', kind: 'time' },
];

/** The team's goals, or one engineer's own (blank = the team's). */
function GoalsSheet({ engineers, onClose }: { engineers: EngineerRow[]; onClose: () => void }) {
	const { data } = useGetPerformanceGoalsQuery();
	const [save, { isLoading }] = useSavePerformanceGoalsMutation();
	const [who, setWho] = useState('');
	const [values, setValues] = useState<Record<string, string>>({});
	const g = data?.data;
	// The goals loaded, or another engineer picked: fill in what's saved for them.
	const [seeded, setSeeded] = useState<{ g: typeof g; who: typeof who } | null>(null);
	if (g && (seeded?.g !== g || seeded.who !== who)) {
		const base = who ? (g.engineers[who] ?? {}) : g.company;
		setSeeded({ g, who });
		setValues(Object.fromEntries(GOAL_FIELDS.map((f) => [f.key, base[f.key] != null ? String(base[f.key]) : ''])));
	}
	const submit = async () => {
		const goals: Partial<PerformanceGoals> = {};
		for (const f of GOAL_FIELDS) {
			const v = (values[f.key] ?? '').trim();
			if (!v) continue;
			if (f.kind === 'time') {
				if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) return toastError(`${f.label}: use a time like 09:00`);
				(goals as Record<string, unknown>)[f.key] = v;
			} else {
				const n = Number(v);
				if (!Number.isFinite(n) || n < 0 || (f.kind === 'pct' && n > 100)) return toastError(`${f.label}: enter a number${f.kind === 'pct' ? ' from 0 to 100' : ''}`);
				(goals as Record<string, unknown>)[f.key] = n;
			}
		}
		try {
			await save({ memberId: who || null, goals }).unwrap();
			toastSuccess(who ? 'Their goals are saved' : "The team's goals are saved");
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Performance goals" maxHeight="94%">
			<View style={{ padding: 16, gap: 12 }}>
				<Select label="Goals for" value={who} onChange={setWho} options={[{ value: '', label: 'The whole team' }, ...engineers.map((e) => ({ value: e.id, label: e.name }))]} />
				<Text tone="tertiary" size={12}>
					{who ? "Fill in only what's different for this engineer; blank uses the team's goal." : 'The sales target is per week; days with this many jobs on hand are waived automatically, and resumption moves to the later time.'}
				</Text>
				{GOAL_FIELDS.map((f) => (
					<Input key={f.key} label={f.label} keyboardType={f.kind === 'time' ? 'numbers-and-punctuation' : 'decimal-pad'} value={values[f.key] ?? ''} onChangeText={(v) => setValues((s) => ({ ...s, [f.key]: v }))} placeholder={who && g ? String(g.company[f.key]) : undefined} />
				))}
				<Button title="Save goals" onPress={submit} loading={isLoading} />
			</View>
		</Sheet>
	);
}

/** The team (Engineer Performance: view): the summary, every engineer, and one engineer's report. */
function TeamView({ period, date, canGoals }: { period: PerformancePeriod; date: string; canGoals: boolean }) {
	const { colors } = useTheme();
	const { data, isLoading, isError, error } = useGetTeamPerformanceQuery({ period, date });
	useApiError(isError, error, "Couldn't load the team's performance.");
	const [open, setOpen] = useState<string | null>(null);
	const [goals, setGoals] = useState(false);
	const one = useGetEngineerPerformanceQuery({ id: open ?? '', period, date }, { skip: !open });
	const t = data?.data;
	if (isError) return <EmptyState title="Performance isn't available" message="Check your connection and try again." />;
	if (isLoading || !t) return <Skeleton style={{ height: 260 }} />;
	const s = t.summary;
	const g = t.goals;
	const pctColor = (v: number | null, goal: number) => (v == null ? colors.textTertiary : v >= goal ? colors.success : colors.error);
	return (
		<View style={{ gap: 12 }}>
			<Text tone="tertiary" size={13}>
				{rangeLabel(t.from, t.to)} · {plural(s.engineers, 'engineer')}
			</Text>
			<View style={{ flexDirection: 'row', gap: 10 }}>
				{canGoals ? <Button title="Goals" variant="outline" size="sm" icon={<Settings2 size={16} color={colors.textPrimary} />} onPress={() => setGoals(true)} style={{ flex: 1 }} /> : null}
				<Button title="Team report" variant="outline" size="sm" icon={<Download size={16} color={colors.textPrimary} />} onPress={() => void teamCsv(t)} disabled={!t.engineers.length} style={{ flex: 1 }} />
			</View>
			<StatGrid>
				<Stat label="Maintenance resolution" value={percent(s.maintenanceRate)} hint={`Team · goal ${g.maintenanceRate}%`} tone={below(s.maintenanceRate, g.maintenanceRate)} />
				<Stat label="Installation completion" value={percent(s.installationRate)} hint={`Team · goal ${g.installationRate}%`} tone={below(s.installationRate, g.installationRate)} />
				<Stat label="Sales engagements" value={`${s.engagements.total} / ${s.engagements.target}`} hint={`${percent(s.engagementAchievement)} of the team's target`} tone={s.engagementAchievement != null && s.engagementAchievement < 100 ? 'warn' : undefined} />
				<Stat label="Customer satisfaction" value={percent(s.ratingPct)} hint={`Team · goal ${g.ratingPct}%`} tone={below(s.ratingPct, g.ratingPct)} />
				<Stat label="Professional appearance" value={percent(s.appearancePct)} hint={`Team · goal ${g.appearancePct}%`} tone={below(s.appearancePct, g.appearancePct)} />
				<Stat label="Punctuality" value={percent(s.punctualityPct)} hint={`${plural(s.lateCheckIns, 'late clock-in')} · goal ${g.punctualityPct}%`} tone={below(s.punctualityPct, g.punctualityPct)} />
			</StatGrid>
			<Card title="Engineers">
				{t.engineers.length === 0 ? (
					<EmptyState title="No Field Engineers yet" message="Engineers (by role, or anyone given jobs as the engineer) show up here." />
				) : (
					t.engineers.map((e, i) => {
						const done = e.engagements.done.hotel + e.engagements.done.restaurant + e.engagements.done.bar;
						const cell = (label: string, v: number | null, goal: number) => (
							<Text size={12} style={{ color: pctColor(v, goal) }}>
								{label} {percent(v)}
							</Text>
						);
						return (
							<Pressable key={e.id} onPress={() => setOpen(e.id === open ? null : e.id)} accessibilityRole="button" accessibilityState={{ expanded: e.id === open }} style={{ paddingVertical: 10, gap: 4, borderTopWidth: i ? 1 : 0, borderColor: colors.border, backgroundColor: e.id === open ? colors.brandOrangeSoft : undefined }}>
								<Text weight="medium">
									{e.name}
									<Text tone="tertiary" size={12}>
										{e.roleName ? `  ${e.roleName}` : ''}
									</Text>
								</Text>
								<View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2 }}>
									{cell('Maint.', e.maintenance.rate, e.maintenance.goal)}
									{cell('Install', e.installation.rate, e.installation.goal)}
									<Text size={12} style={{ color: e.engagements.target.total ? (done >= e.engagements.target.total ? colors.success : colors.error) : colors.textTertiary }}>
										Sales {e.engagements.target.total ? `${done}/${e.engagements.target.total}` : 'waived'}
									</Text>
									{cell('Rating', e.rating.pct, e.rating.goal)}
									{cell('Look', e.appearance.pct, e.appearance.goal)}
									{cell('On time', e.punctuality.pct, e.punctuality.goal)}
								</View>
								{e.today ? (
									<Text tone="secondary" size={12}>
										Today: {[plural(e.today.jobsOnHand, 'job'), e.today.engagementWaived ? 'sales waived' : null, e.today.checkIn ? `in ${time12(e.today.checkIn.at)}${e.today.checkIn.late ? ' (late)' : ''}` : 'not in'].filter(Boolean).join(' · ')}
									</Text>
								) : null}
							</Pressable>
						);
					})
				)}
			</Card>
			{open ? one.data?.data ? <EngineerReport data={one.data.data} onClose={() => setOpen(null)} /> : <Skeleton style={{ height: 260 }} /> : null}
			{goals ? <GoalsSheet engineers={t.engineers} onClose={() => setGoals(false)} /> : null}
		</View>
	);
}

function MyView({ period, date }: { period: PerformancePeriod; date: string }) {
	const { data, isLoading, isError, error } = useGetMyPerformanceQuery({ period, date });
	useApiError(isError, error, "Couldn't load your performance.");
	if (isError) return <EmptyState title="Your performance isn't available" message="Check your connection and try again." />;
	if (isLoading || !data) return <Skeleton style={{ height: 260 }} />;
	return <EngineerReport data={data.data} />;
}

/**
 * Engineer performance (web: app/aftersales/performance): six measures per Field Engineer for a day,
 * week or month. Engineer Performance (View) sees the team; everyone else their own.
 */
export default function EngineerPerformancePage() {
	const { canAccess } = usePrivilege();
	const canTeam = canAccess('engineerPerformance', 'view');
	const canGoals = canAccess('engineerPerformance', 'edit');
	const [period, setPeriod] = useState<PerformancePeriod>('week');
	const [date, setDate] = useState(lagosToday());
	const [mine, setMine] = useState(false);
	const showTeam = canTeam && !mine;
	return (
		<Page>
			<PageHeading title="Engineer performance" subtitle={showTeam ? "Every Field Engineer's six measures against their goals, and each engineer's day-by-day report." : 'Your six measures against your goals, and how each day went.'} />
			<View style={{ gap: 12 }}>
				{canTeam ? (
					<Segmented
						label="Show"
						stretch
						value={mine ? 'mine' : 'team'}
						onChange={(v) => setMine(v === 'mine')}
						options={[
							{ value: 'team', label: 'Team' },
							{ value: 'mine', label: 'Mine' },
						]}
					/>
				) : null}
				<Segmented
					label="Period"
					stretch
					size="sm"
					value={period}
					onChange={setPeriod}
					options={[
						{ value: 'day', label: 'Day' },
						{ value: 'week', label: 'Week' },
						{ value: 'month', label: 'Month' },
					]}
				/>
				<DatePicker label="Day in the period" value={date} max={lagosToday()} onChange={(v) => setDate(v || lagosToday())} />
				{showTeam ? <TeamView period={period} date={date} canGoals={canGoals} /> : <MyView period={period} date={date} />}
			</View>
		</Page>
	);
}
