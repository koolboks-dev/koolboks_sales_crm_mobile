import React, { useState } from 'react';
import { View } from 'react-native';
import { Plus, Target } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import type { PerformanceMetric } from '@/store/services/activitiesApi';
import {
	useGetAsTargetsQuery,
	useGetMyAsProgressQuery,
	useGetTeamAsProgressQuery,
	useRemoveAsTargetMutation,
	useSetAsTargetMutation,
	type AsCell,
	type AsLine,
	type AsMetric,
	type AsPeriod,
	type AsTargetPeriod,
	type AsTargetsResponse,
} from '@/store/services/aftersalesTargetsApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, ListRow, Segmented, Select, Stat, StatGrid, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Input from '@/components/ui/Input';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import TargetProgress from '@/components/features/activity/TargetProgress';

type Tab = 'mine' | 'team' | 'targets';
const PERIODS: { value: AsPeriod; label: string }[] = [
	{ value: 'day', label: 'Today' },
	{ value: 'week', label: 'This week' },
	{ value: 'month', label: 'This month' },
];
const TARGET_PERIOD_LABEL: Record<AsTargetPeriod, string> = { daily: 'A day', weekly: 'A week', monthly: 'A month' };
const ANY_JOB = '__any__';
const shortDate = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const rangeText = (from: string, to: string) => (from === to ? shortDate(from) : `${shortDate(from)} to ${shortDate(to)}`);
const metricOf = (l: AsLine & AsCell) => ({ metric: l.key, label: l.label, unit: 'count', actual: l.actual, target: l.target?.value ?? null, targetSource: l.target?.lessLeave ? 'set, less leave' : 'set' }) as unknown as PerformanceMetric;

/**
 * Targets (web: app/aftersales/targets): jobs completed (all, or one task type), leads logged for Sales and
 * leads that became sales, per role with a per-person override. Everyone sees their own; After Sales
 * Targets: View adds the team and the targets, Edit sets them.
 */
export default function AfterSalesTargets() {
	const { canAccess } = usePrivilege();
	const canTeam = canAccess('afterSalesTargets', 'view');
	const [tab, setTab] = useState<Tab>('mine');
	return (
		<Page>
			<PageHeading title="Targets" subtitle="Your jobs and sales activity against your targets: jobs completed by task type, leads logged and leads that became sales." />
			<View style={{ gap: 12 }}>
				{canTeam ? (
					<Segmented
						label="Show"
						stretch
						value={tab}
						onChange={setTab}
						options={[
							{ value: 'mine', label: 'My targets' },
							{ value: 'team', label: 'Team' },
							{ value: 'targets', label: 'Set targets' },
						]}
					/>
				) : null}
				{tab === 'mine' || !canTeam ? <Mine /> : tab === 'team' ? <Team /> : <Targets />}
			</View>
		</Page>
	);
}

function Mine() {
	const [period, setPeriod] = useState<AsPeriod>('month');
	const q = useGetMyAsProgressQuery({ period });
	useApiError(q.isError, q.error, "Couldn't load your targets.");
	const d = q.data?.data;
	const withTarget = d?.lines.filter((l) => l.target) ?? [];
	const without = d?.lines.filter((l) => !l.target) ?? [];
	return (
		<View style={{ gap: 12 }}>
			<Segmented label="Period" size="sm" stretch value={period} onChange={setPeriod} options={PERIODS} />
			{q.isLoading || !d ? (
				<Skeleton style={{ height: 180 }} />
			) : (
				<>
					<Text tone="tertiary" size={12}>
						{rangeText(d.from, d.to)}
						{d.onLeave ? `: you're on approved leave ${d.period === 'day' ? 'that day' : 'for this whole period'}, so there's no target.` : d.leaveDays > 0 ? `: targets less ${d.leaveDays} day${d.leaveDays === 1 ? '' : 's'} on approved leave.` : ''}
					</Text>
					{withTarget.length ? (
						<Card padded>
							<View style={{ gap: 18 }}>
								{withTarget.map((l) => (
									<View key={l.key} style={{ gap: 4 }}>
										<TargetProgress m={metricOf(l)} />
										<Text tone="tertiary" size={12}>
											{l.target!.source === 'personal' ? 'Your own target' : "Your role's target"}
											{l.target!.lessLeave && l.target!.setValue != null ? ` of ${l.target!.setValue}, less leave` : ''}
										</Text>
									</View>
								))}
							</View>
						</Card>
					) : !d.onLeave ? (
						<EmptyState icon={Target} title="No targets for this period" message="Your manager sets targets for your role or for you; they show here with your progress." />
					) : null}
					{without.length ? (
						<StatGrid>
							{without.map((l) => (
								<Stat key={l.key} label={l.label} value={l.actual} />
							))}
						</StatGrid>
					) : null}
				</>
			)}
		</View>
	);
}

function Team() {
	const { colors } = useTheme();
	const [period, setPeriod] = useState<AsPeriod>('month');
	const [date, setDate] = useState(lagosToday());
	const q = useGetTeamAsProgressQuery({ period, date });
	useApiError(q.isError, q.error, "Couldn't load the team's progress.");
	const d = q.data?.data;
	const cell = (c: { actual: number; target: number | null | undefined }) => (c.target ? `${c.actual} of ${c.target}` : String(c.actual));
	return (
		<View style={{ gap: 12 }}>
			<Segmented
				label="Period"
				size="sm"
				stretch
				value={period}
				onChange={setPeriod}
				options={[
					{ value: 'day', label: 'Day' },
					{ value: 'week', label: 'Week' },
					{ value: 'month', label: 'Month' },
				]}
			/>
			<DatePicker label="Including" value={date} max={lagosToday()} onChange={(v) => setDate(v || lagosToday())} />
			{q.isLoading || !d ? (
				<Skeleton style={{ height: 180 }} />
			) : d.people.length === 0 ? (
				<EmptyState title="No one in After Sales yet" message="People in the After Sales department show here with their jobs and leads." />
			) : (
				<>
					<Text tone="tertiary" size={12}>
						{rangeText(d.from, d.to)}
					</Text>
					<Card padded title="Team">
						<View style={{ gap: 4 }}>
							{d.lines.map((l) => (
								<View key={l.key} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
									<Text tone="secondary" size={13}>
										{l.label}
									</Text>
									<Text weight="semibold" size={13}>
										{cell(d.totals[l.key])}
									</Text>
								</View>
							))}
						</View>
					</Card>
					<Card>
						{d.people.map((p, i) => (
							<View key={p.id} style={{ paddingVertical: 10, gap: 4, borderTopWidth: i ? 1 : 0, borderColor: colors.border }}>
								<Text weight="medium">
									{p.name}
									<Text tone="tertiary" size={12}>
										{p.roleName ? `  ${p.roleName}` : ''}
										{p.onLeave ? ' · on leave' : p.leaveDays > 0 ? ` · less ${p.leaveDays} day${p.leaveDays === 1 ? '' : 's'} leave` : ''}
									</Text>
								</Text>
								<View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2 }}>
									{d.lines.map((l) => {
										const c = p.cells[l.key];
										const hit = Boolean(c.target && c.actual >= c.target.value);
										return (
											<Text key={l.key} size={12} weight={hit ? 'semibold' : undefined} style={{ color: hit ? colors.success : colors.textSecondary }}>
												{l.label}: {cell({ actual: c.actual, target: c.target?.value })}
											</Text>
										);
									})}
								</View>
							</View>
						))}
					</Card>
				</>
			)}
		</View>
	);
}

function Targets() {
	const { colors } = useTheme();
	const q = useGetAsTargetsQuery();
	const [remove] = useRemoveAsTargetMutation();
	const [setting, setSetting] = useState(false);
	useApiError(q.isError, q.error, "Couldn't load the targets.");
	const rows = q.data?.data ?? [];
	const canEdit = q.data?.canEdit ?? false;
	const takeBack = async (id: string) => {
		try {
			await remove(id).unwrap();
			toastSuccess('Target taken back');
		} catch (e) {
			toastError(apiErrorMessage(e, "Couldn't take it back."));
		}
	};
	return (
		<View style={{ gap: 12 }}>
			<Text tone="secondary" size={13}>
				Set a target for a role, and change it for one person where needed. A person’s own target wins over their role’s. The people it’s for are told.
			</Text>
			{canEdit ? <Button title="Set a target" variant="outline" icon={<Plus size={16} color={colors.textPrimary} />} onPress={() => setSetting(true)} /> : null}
			{q.isLoading ? (
				<Skeleton style={{ height: 160 }} />
			) : rows.length === 0 ? (
				<EmptyState icon={Target} title="No targets yet" message="Give each After Sales role a number of jobs (by task type) or leads a day, week or month." />
			) : (
				<Card>
					{rows.map((r, i) => (
						<ListRow
							key={r.id}
							last={i === rows.length - 1}
							title={`${r.roleName ?? r.staffName ?? '—'} (${r.roleId ? 'role' : 'person'})`}
							subtitle={`${r.label} · ${TARGET_PERIOD_LABEL[r.period]} · ${r.value === 0 ? 'No target' : r.value}`}
							meta={
								<Text tone="tertiary" size={12}>
									From {shortDate(r.effectiveFrom)}
									{r.upcoming ? ' (upcoming)' : ''} · set by {r.setByName ?? '—'}
									{r.note ? ` · ${r.note}` : ''}
								</Text>
							}
							right={canEdit && r.upcoming ? <Button title="Take back" size="sm" variant="ghost" onPress={() => takeBack(r.id)} /> : undefined}
						/>
					))}
				</Card>
			)}
			{setting && q.data ? <SetTargetSheet choices={q.data} onClose={() => setSetting(false)} /> : null}
		</View>
	);
}

function SetTargetSheet({ choices, onClose }: { choices: AsTargetsResponse; onClose: () => void }) {
	const today = lagosToday();
	const [forWho, setForWho] = useState<'role' | 'person'>('role');
	const [who, setWho] = useState('');
	const [metric, setMetric] = useState<AsMetric>('jobs_completed');
	const [taskType, setTaskType] = useState(ANY_JOB);
	const [period, setPeriod] = useState<AsTargetPeriod>('monthly');
	const [value, setValue] = useState('');
	const [from, setFrom] = useState(today);
	const [note, setNote] = useState('');
	const [error, setError] = useState<Record<string, string>>({});
	const [save, { isLoading }] = useSetAsTargetMutation();
	const byTaskType = choices.metrics.find((m) => m.id === metric)?.byTaskType ?? false;
	const send = async () => {
		const e: Record<string, string> = {};
		if (!who) e.who = forWho === 'role' ? 'Pick a role' : 'Pick someone';
		const n = Number(value);
		if (value.trim() === '' || !Number.isInteger(n) || n < 0) e.value = 'A whole number, 0 or more (0 = no target)';
		setError(e);
		if (Object.keys(e).length) return toastError(Object.values(e)[0]);
		try {
			await save({ ...(forWho === 'role' ? { roleId: who } : { staffId: who }), metric, taskType: byTaskType && taskType !== ANY_JOB ? taskType : undefined, period, value: n, effectiveFrom: from, note: note.trim() || undefined }).unwrap();
			toastSuccess(from > today ? `Target saved from ${shortDate(from)}` : 'Target saved');
			onClose();
		} catch (err) {
			toastError(apiErrorMessage(err, "Couldn't save the target."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Set a target" maxHeight="94%">
			<View style={{ padding: 16, gap: 12 }}>
				<Segmented
					label="For"
					stretch
					value={forWho}
					onChange={(v) => (setForWho(v), setWho(''))}
					options={[
						{ value: 'role', label: 'A role' },
						{ value: 'person', label: 'One person' },
					]}
				/>
				<Select label={forWho === 'role' ? 'After Sales role *' : 'Person *'} value={who} onChange={setWho} options={(forWho === 'role' ? choices.roles : choices.people).map((x) => ({ value: x.id, label: x.name }))} />
				{error.who ? (
					<Text tone="error" size={12}>
						{error.who}
					</Text>
				) : null}
				<Select label="Counts" value={metric} onChange={(v) => setMetric(v as AsMetric)} options={choices.metrics.map((m) => ({ value: m.id, label: m.label }))} />
				{byTaskType ? <Select label="Task type" value={taskType} onChange={setTaskType} options={[{ value: ANY_JOB, label: 'Any job' }, ...choices.taskTypes.map((t) => ({ value: t, label: t }))]} /> : null}
				{metric === 'jobs_completed' ? (
					<Text tone="tertiary" size={12}>
						Counts jobs finished (completed or closed) where the person was the engineer or the RMC.
					</Text>
				) : null}
				<Select label="Period" value={period} onChange={(v) => setPeriod(v as AsTargetPeriod)} options={(Object.keys(TARGET_PERIOD_LABEL) as AsTargetPeriod[]).map((p) => ({ value: p, label: TARGET_PERIOD_LABEL[p] }))} />
				<Input label="Target (0 means no target)" required keyboardType="number-pad" value={value} onChangeText={setValue} error={error.value} />
				<DatePicker label="Starts (today or later)" value={from} min={today} onChange={(v) => setFrom(v || today)} />
				<TextArea label="Note (optional)" value={note} onChangeText={setNote} max={300} rows={2} />
				<Button title="Save target" onPress={send} loading={isLoading} />
			</View>
		</Sheet>
	);
}
