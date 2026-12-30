import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Plus, UserPlus } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import type { PerformanceMetric } from '@/store/services/activitiesApi';
import {
	useGetAsLeadQuery,
	useGetLeadTargetsQuery,
	useGetMyLeadProgressQuery,
	useGetMyLeadsQuery,
	useGetTeamLeadProgressQuery,
	useRemoveLeadTargetMutation,
	useSetLeadTargetMutation,
	type AsLeadStatus,
	type LeadPeriod,
	type LeadProgress,
	type TargetPeriod,
} from '@/store/services/aftersalesLeadsApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, ListRow, Pager, SearchBox, Segmented, Select, Stat, StatGrid, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Input from '@/components/ui/Input';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import TargetProgress from '@/components/features/activity/TargetProgress';
import { LEAD_STATUS_LABEL, LeadCard } from '@/components/features/aftersales/LeadsUi';
import LogLeadSheet from '@/components/features/aftersales/LogLeadSheet';

const PAGE = 20;
type Tab = 'mine' | 'team' | 'targets';
const PERIODS: { value: LeadPeriod; label: string }[] = [
	{ value: 'day', label: 'Today' },
	{ value: 'week', label: 'This week' },
	{ value: 'month', label: 'This month' },
];
const TARGET_PERIOD_LABEL: Record<TargetPeriod, string> = { daily: 'A day', weekly: 'A week', monthly: 'A month' };
const shortDate = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Sales activity (web: app/aftersales/sales-activity): customers the team meets on jobs who might buy,
 * logged for Sales and tracked against a lead target. Sales Activity: View adds the team, Edit the targets.
 */
export default function SalesActivity() {
	const params = useLocalSearchParams<{ leadId?: string }>();
	const { canAccess } = usePrivilege();
	const canTeam = canAccess('salesActivity', 'view');
	const [tab, setTab] = useState<Tab>('mine');
	const [logging, setLogging] = useState(false);
	const [opened, setOpened] = useState(params.leadId ?? null);
	return (
		<Page>
			<PageHeading title="Sales activity" subtitle="Customers you meet on jobs who might buy: log them for Sales and track them against your lead target." />
			<View style={{ gap: 12 }}>
				<Button title="Log a lead" icon={<Plus size={16} color="#fff" />} onPress={() => setLogging(true)} />
				{canTeam ? (
					<Segmented
						label="Show"
						stretch
						value={tab}
						onChange={setTab}
						options={[
							{ value: 'mine', label: 'My leads' },
							{ value: 'team', label: 'Team' },
							{ value: 'targets', label: 'Targets' },
						]}
					/>
				) : null}
				{tab === 'mine' || !canTeam ? <MyLeads onLog={() => setLogging(true)} highlight={params.leadId} /> : tab === 'team' ? <Team /> : <Targets />}
			</View>
			{logging ? <LogLeadSheet onClose={() => setLogging(false)} /> : null}
			{opened ? <OpenedLead id={opened} onClose={() => setOpened(null)} /> : null}
		</Page>
	);
}

function ProgressCard({ p }: { p: LeadProgress }) {
	const metric = { metric: 'LEADS', label: 'Leads logged', unit: 'count', actual: p.logged, target: p.target?.value ?? null, targetSource: p.target?.lessLeave ? 'set, less leave' : 'set' } as unknown as PerformanceMetric;
	return (
		<Card padded>
			<View style={{ gap: 12 }}>
				<TargetProgress m={metric} />
				{p.onLeave ? (
					<Text tone="secondary" size={12}>
						You’re on approved leave {p.period === 'day' ? 'that day' : 'for this whole period'}, so there’s no target.
					</Text>
				) : p.target ? (
					<Text tone="tertiary" size={12}>
						{p.target.source === 'personal' ? 'Your own target' : "Your role's target"}
						{p.target.lessLeave && p.target.setValue != null ? ` of ${p.target.setValue}, less ${p.leaveDays} day${p.leaveDays === 1 ? '' : 's'} on approved leave` : ''}, {p.from === p.to ? shortDate(p.from) : `${shortDate(p.from)} to ${shortDate(p.to)}`}
					</Text>
				) : null}
				<StatGrid>
					<Stat label="Waiting for Sales" value={p.waiting} />
					<Stat label="Picked up" value={p.taken} />
					<Stat label="Became sales" value={p.converted} />
					<Stat label="Closed" value={p.lost} />
				</StatGrid>
			</View>
		</Card>
	);
}

function MyLeads({ onLog, highlight }: { onLog: () => void; highlight?: string }) {
	const [period, setPeriod] = useState<LeadPeriod>('month');
	const [status, setStatus] = useState<AsLeadStatus | 'all'>('all');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [page, setPage] = useState(1);
	useEffect(() => {
		const t = setTimeout(() => (setQuery(search.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [search]);
	const progress = useGetMyLeadProgressQuery({ period });
	const list = useGetMyLeadsQuery({ status: status === 'all' ? undefined : status, search: query || undefined, page, limit: PAGE });
	useApiError(progress.isError || list.isError, progress.error ?? list.error, "Couldn't load your leads.");
	const leads = list.data?.data ?? [];
	return (
		<View style={{ gap: 12 }}>
			<Segmented label="Period" size="sm" stretch value={period} onChange={setPeriod} options={PERIODS} />
			{progress.isLoading ? <Skeleton style={{ height: 160 }} /> : progress.data ? <ProgressCard p={progress.data.data} /> : null}
			<Segmented label="Status" size="sm" value={status} onChange={(v) => (setStatus(v), setPage(1))} options={[{ value: 'all', label: 'All' }, ...(Object.keys(LEAD_STATUS_LABEL) as AsLeadStatus[]).map((s) => ({ value: s, label: LEAD_STATUS_LABEL[s] }))]} />
			<SearchBox value={search} onChangeText={setSearch} placeholder="Search name, phone or interest" />
			{list.isLoading ? (
				<Skeleton style={{ height: 120 }} />
			) : leads.length === 0 ? (
				<EmptyState
					icon={UserPlus}
					title={status === 'all' && !query ? 'No leads yet' : 'No leads match'}
					message={status === 'all' && !query ? 'Met someone on a job who might buy? Log them for Sales; they count towards your lead target.' : 'Try another status or search.'}
					action={status === 'all' && !query ? <Button title="Log a lead" size="sm" onPress={onLog} /> : undefined}
				/>
			) : (
				<View style={{ gap: 10 }}>
					{leads.map((l) => (
						<LeadCard key={l.id} lead={l} highlight={l.id === highlight} />
					))}
				</View>
			)}
			{(list.data?.pagination.totalPages ?? 1) > 1 ? <Pager page={page} pages={list.data!.pagination.totalPages} onChange={setPage} /> : null}
		</View>
	);
}

function Team() {
	const { colors } = useTheme();
	const [period, setPeriod] = useState<LeadPeriod>('month');
	const [date, setDate] = useState(lagosToday());
	const team = useGetTeamLeadProgressQuery({ period, date });
	useApiError(team.isError, team.error, "Couldn't load the team's leads.");
	const d = team.data?.data;
	const fmt = (logged: number, target: number | null | undefined) => (target ? `${logged} of ${target}` : String(logged));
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
			{team.isLoading || !d ? (
				<Skeleton style={{ height: 180 }} />
			) : d.people.length === 0 ? (
				<EmptyState title="No one in After Sales yet" message="People in the After Sales department show here with their leads." />
			) : (
				<Card title={`Team: ${fmt(d.totals.logged, d.totals.target)} leads · ${d.totals.taken} picked up · ${d.totals.converted} sales · ${d.totals.lost} closed`}>
					{d.people.map((p, i) => {
						const hit = Boolean(p.target && p.logged >= p.target.value);
						return (
							<ListRow
								key={p.id}
								last={i === d.people.length - 1}
								title={p.name}
								subtitle={`${p.roleName ?? '—'}${p.onLeave ? ' · on leave' : p.leaveDays > 0 ? ` · less ${p.leaveDays} day${p.leaveDays === 1 ? '' : 's'} leave` : ''}`}
								meta={<Text tone="tertiary" size={12}>{`${p.taken} picked up · ${p.converted} sales · ${p.lost} closed`}</Text>}
								right={
									<Text weight={hit ? 'semibold' : undefined} style={{ color: hit ? colors.success : colors.textPrimary }}>
										{fmt(p.logged, p.target?.value)}
									</Text>
								}
							/>
						);
					})}
				</Card>
			)}
		</View>
	);
}

function Targets() {
	const { colors } = useTheme();
	const q = useGetLeadTargetsQuery();
	const [remove] = useRemoveLeadTargetMutation();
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
				Set a target for a role, and change it for one person where needed. A person’s own target wins over their role’s. Targets for jobs and every other activity are on{' '}
				<Text tone="orange" size={13} onPress={() => router.push('/aftersales/targets')}>
					Targets
				</Text>
				.
			</Text>
			{canEdit ? <Button title="Set a target" variant="outline" icon={<Plus size={16} color={colors.textPrimary} />} onPress={() => setSetting(true)} /> : null}
			{q.isLoading ? (
				<Skeleton style={{ height: 160 }} />
			) : rows.length === 0 ? (
				<EmptyState title="No lead targets yet" message="Give each After Sales role a number of leads a day, week or month." />
			) : (
				<Card>
					{rows.map((r, i) => (
						<ListRow
							key={r.id}
							last={i === rows.length - 1}
							title={`${r.roleName ?? r.staffName ?? '—'} (${r.roleId ? 'role' : 'person'})`}
							subtitle={`${TARGET_PERIOD_LABEL[r.period]} · ${r.value === 0 ? 'No target' : `${r.value} leads`}`}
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
			{setting && q.data ? <SetTargetSheet roles={q.data.roles} people={q.data.people} onClose={() => setSetting(false)} /> : null}
		</View>
	);
}

function SetTargetSheet({ roles, people, onClose }: { roles: { id: string; name: string }[]; people: { id: string; name: string }[]; onClose: () => void }) {
	const today = lagosToday();
	const [forWho, setForWho] = useState<'role' | 'person'>('role');
	const [who, setWho] = useState('');
	const [period, setPeriod] = useState<TargetPeriod>('monthly');
	const [value, setValue] = useState('');
	const [from, setFrom] = useState(today);
	const [note, setNote] = useState('');
	const [save, { isLoading }] = useSetLeadTargetMutation();
	const send = async () => {
		if (!who) return toastError(forWho === 'role' ? 'Pick a role' : 'Pick someone');
		const n = Number(value);
		if (value.trim() === '' || !Number.isInteger(n) || n < 0) return toastError('A whole number, 0 or more (0 = no target)');
		try {
			await save({ ...(forWho === 'role' ? { roleId: who } : { staffId: who }), period, value: n, effectiveFrom: from, note: note.trim() || undefined }).unwrap();
			toastSuccess(from > today ? `Target saved from ${shortDate(from)}` : 'Target saved');
			onClose();
		} catch (err) {
			toastError(apiErrorMessage(err, "Couldn't save the target."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Set a lead target" maxHeight="92%">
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
				<Select label={forWho === 'role' ? 'After Sales role *' : 'Person *'} value={who} onChange={setWho} options={(forWho === 'role' ? roles : people).map((x) => ({ value: x.id, label: x.name }))} />
				<Select label="Period" value={period} onChange={(v) => setPeriod(v as TargetPeriod)} options={(Object.keys(TARGET_PERIOD_LABEL) as TargetPeriod[]).map((p) => ({ value: p, label: TARGET_PERIOD_LABEL[p] }))} />
				<Input label="Leads (0 means no target)" required keyboardType="number-pad" value={value} onChangeText={setValue} />
				<DatePicker label="Starts (today or later)" value={from} min={today} onChange={(v) => setFrom(v || today)} />
				<TextArea label="Note (optional)" value={note} onChangeText={setNote} max={300} rows={2} />
				<Button title="Save target" onPress={send} loading={isLoading} />
			</View>
		</Sheet>
	);
}

function OpenedLead({ id, onClose }: { id: string; onClose: () => void }) {
	const q = useGetAsLeadQuery(id);
	return (
		<Sheet visible onClose={onClose} title={q.data?.data.customerName ?? 'Lead'}>
			<View style={{ padding: 16 }}>{q.isLoading ? <Skeleton style={{ height: 120 }} /> : q.data ? <LeadCard lead={q.data.data} /> : <Text tone="secondary">This lead isn’t available.</Text>}</View>
		</Sheet>
	);
}
