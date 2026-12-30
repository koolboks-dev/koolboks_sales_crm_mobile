import React, { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { RefreshCw } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useGetMyStaffQuery } from '@/store/services/customersApi';
import { useGetStaffListQuery } from '@/store/services/staffApi';
import { useGetPerformanceQuery } from '@/store/services/activitiesApi';
import { useCreateSessionMutation, useGetSessionsQuery, type CoachingSession } from '@/store/services/managerApi';
import { useGetPositionTargetsQuery } from '@/store/services/targetsApi';
import { orgErrorMessage, orgFieldErrors } from '@/store/services/orgApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { addDays, shortDay } from '@/utils/fieldActivity';
import { newClientRef } from '@/lib/sendQueue';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, ProgressBar, Segmented, Select, TextArea } from '@/components/ui/kit';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import PeriodStepper from '@/components/ui/PeriodStepper';
import { ActionsEditor, QualityAssessment, ScoreBadge, toActions, toScores, type ActionDraft, type ScoreDraft } from '@/components/features/manager/ManagerUi';

interface TelesalesPerson {
	id: string;
	name: string;
	position: 'TELESALES_LEAD' | 'TELESALES';
	isMe?: boolean;
}
interface KpiConfig {
	id: string;
	metricCode: string;
	title: string;
	frequency: 'Daily' | 'Weekly';
	helpText: string;
	defaultTarget: number;
	unit: string;
}
const KPIS: KpiConfig[] = [
	{ id: 'calls-listened', metricCode: 'CALLS_LISTENED_TO', title: 'Total Calls Listened To', frequency: 'Daily', helpText: 'Agent calls reviewed and evaluated daily.', defaultTarget: 10, unit: 'calls' },
	{ id: 'assessments-completed', metricCode: 'CALL_ASSESSMENTS_COMPLETED', title: 'Call Assessments Completed', frequency: 'Weekly', helpText: 'Individual agent call quality scoring completed per week.', defaultTarget: 5, unit: 'assessments' },
	{ id: 'coaching-sessions', metricCode: 'COACHING_SESSIONS_CONDUCTED', title: 'Coaching Sessions Conducted', frequency: 'Weekly', helpText: '1-on-1 coaching sessions and feedback discussions held.', defaultTarget: 3, unit: 'sessions' },
	{ id: 'calls-made', metricCode: 'CALLS_MADE_PERSONALLY', title: 'Calls Made Personally', frequency: 'Weekly', helpText: 'Outbound and inbound customer calls logged directly by the lead.', defaultTarget: 20, unit: 'calls' },
	{ id: 'qualified-leads', metricCode: 'QUALIFIED_LEADS_GENERATED', title: 'Qualified Leads Generated Personally', frequency: 'Weekly', helpText: 'High-intent sales prospects identified and captured.', defaultTarget: 5, unit: 'leads' },
];
const AGENT_KPIS: KpiConfig[] = [
	{ id: 'agent-calls-day', metricCode: 'CALLS', title: 'Calls Made', frequency: 'Daily', helpText: 'Calls logged on the day.', defaultTarget: 45, unit: 'calls' },
	{ id: 'agent-calls-week', metricCode: 'CALLS', title: 'Calls Made This Week', frequency: 'Weekly', helpText: 'Calls logged Monday to Sunday.', defaultTarget: 225, unit: 'calls' },
	{ id: 'agent-leads', metricCode: 'LEADS', title: 'New Leads', frequency: 'Weekly', helpText: 'Leads added, or marked as leads on call reports.', defaultTarget: 10, unit: 'leads' },
	{ id: 'agent-sales', metricCode: 'CONVERSIONS', title: 'Sales (Conversions)', frequency: 'Weekly', helpText: 'Customers moved to a won status.', defaultTarget: 3, unit: 'sales' },
];
const OUTCOMES = ['Interested', 'Follow-up', 'Converted', 'Callback', 'Not Interested', 'Invalid / Wrong No'];
const mondayOf = (d: string) => addDays(d, 1 - (new Date(`${d}T12:00:00Z`).getUTCDay() || 7));

/** A lead's (or agent's) KPIs for a day and its week (web: telesales/TelesalesLeadKpis). */
function Kpis({ person }: { person: TelesalesPerson | null }) {
	const { colors } = useTheme();
	const isAgent = person?.position === 'TELESALES';
	const list = isAgent ? AGENT_KPIS : KPIS;
	const staffId = person && !person.isMe ? person.id : undefined;
	const today = lagosToday();
	const [date, setDate] = useState(today);
	const [filter, setFilter] = useState<'all' | 'daily' | 'weekly'>('all');
	const weekStart = mondayOf(date);
	const day = useGetPerformanceQuery({ period: 'day', date, staffId });
	const week = useGetPerformanceQuery({ period: 'week', date, staffId });
	const sessionsQ = useGetSessionsQuery({ kind: 'call_assessment', from: weekStart, to: addDays(weekStart, 6), limit: 100, ...(person ? (isAgent ? { subjectId: person.id } : { coachId: person.id }) : {}) });
	const targets = useGetPositionTargetsQuery(isAgent ? 'TELESALES' : 'TELESALES_LEAD').data?.data ?? [];
	const targetMap = new Map(targets.filter((t) => t.current?.value != null).map((t) => [`${t.metric}|${t.period}`, t.current!.value]));
	const sessions = sessionsQ.data?.data ?? [];
	const kpis = list.map((k) => {
		const daily = k.frequency === 'Daily';
		const perf = daily ? day.data : week.data;
		const target = targetMap.get(`${k.metricCode}|${daily ? 'daily' : 'weekly'}`) ?? k.defaultTarget;
		let actual = perf?.metrics.find((m) => m.metric === k.metricCode)?.actual ?? 0;
		if (!isAgent) {
			if (k.id === 'calls-listened') actual = Math.max(actual, daily ? sessions.filter((s) => s.date === date).length : sessions.length);
			else if (k.id === 'assessments-completed') actual = Math.max(actual, sessions.filter((s) => s.overallScore != null).length);
			else if (k.id === 'coaching-sessions') actual = Math.max(actual, sessions.length);
			else if (k.id === 'calls-made') actual = Math.max(actual, perf?.metrics.find((m) => m.metric === 'CALLS')?.actual ?? 0);
			else if (k.id === 'qualified-leads') actual = Math.max(actual, perf?.metrics.find((m) => m.metric === 'LEADS')?.actual ?? 0);
		}
		return { ...k, target, actual, pct: target > 0 ? Math.min(Math.round((actual / target) * 100), 200) : 0 };
	});
	const shown = filter === 'daily' ? kpis.filter((k) => k.frequency === 'Daily') : filter === 'weekly' ? kpis.filter((k) => k.frequency === 'Weekly') : kpis;
	const overall = kpis.length ? Math.round(kpis.reduce((n, k) => n + k.pct, 0) / kpis.length) : 0;
	return (
		<Card title={isAgent ? `${person?.name ?? 'Agent'}'s numbers` : 'Telesales Lead KPIs'} aside={<Pressable onPress={() => (void day.refetch(), void week.refetch(), void sessionsQ.refetch())} accessibilityLabel="Refresh KPI data" hitSlop={8}><RefreshCw size={16} color={colors.textTertiary} /></Pressable>} padded>
			<View style={{ gap: 14 }}>
				<View style={{ alignItems: 'center' }}>
					<PeriodStepper label={shortDay(date)} onPrev={() => setDate(addDays(date, -1))} onNext={() => setDate(addDays(date, 1))} canNext={date < today} />
				</View>
				<Text tone="tertiary" size={12} style={{ textAlign: 'center' }}>
					Week of {shortDay(weekStart)} – {shortDay(addDays(weekStart, 6))}
				</Text>
				<View style={{ padding: 12, gap: 6, borderRadius: RADIUS, backgroundColor: colors.background }}>
					<Text weight="semibold" size={13}>
						Overall: {overall}%
					</Text>
					<ProgressBar pct={overall} />
				</View>
				<Segmented label="Show" size="sm" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }]} />
				{shown.map((k) => (
					<View key={k.id} style={{ gap: 6 }}>
						<View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
							<Text weight="medium" size={14} style={{ flex: 1 }}>
								{k.title}{' '}
								<Text tone="tertiary" size={11}>
									({k.frequency})
								</Text>
							</Text>
							<Text weight="semibold" size={14}>
								{k.actual} / {k.target}
							</Text>
						</View>
						<ProgressBar pct={k.pct} />
						<Text tone="tertiary" size={12}>
							{k.helpText} {k.pct}% of {k.target} {k.unit}.
						</Text>
					</View>
				))}
			</View>
		</Card>
	);
}

/** Weekly call assessments: score an agent's call against the telesales checklist (web: telesales/TelesalesCallAssessment). */
function CallAssessment({ person }: { person: TelesalesPerson | null }) {
	const { colors } = useTheme();
	const today = lagosToday();
	const me = useGetMyStaffQuery().data?.data;
	const isAgent = person?.position === 'TELESALES';
	const canAssess = !isAgent && (person?.isMe || !person) && Boolean(me);
	const agents = (useGetStaffListQuery({ limit: 100 }).data?.data ?? []).filter((s) => s.profile?.position === 'TELESALES');
	const [create, { isLoading }] = useCreateSessionMutation();
	const [agentId, setAgentId] = useState('');
	const [callDate, setCallDate] = useState(today);
	const [duration, setDuration] = useState('');
	const [ref, setRef] = useState('');
	const [customerName, setCustomerName] = useState('');
	const [customerPhone, setCustomerPhone] = useState('');
	const [outcome, setOutcome] = useState('Follow-up');
	const [scores, setScores] = useState<ScoreDraft>({});
	const [summary, setSummary] = useState('');
	const [strengths, setStrengths] = useState('');
	const [gaps, setGaps] = useState('');
	const [followUpDate, setFollowUpDate] = useState('');
	const [actions, setActions] = useState<ActionDraft[]>([]);
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [openId, setOpenId] = useState<string | null>(null);
	const clientRef = useRef(newClientRef());
	const weekStart = mondayOf(today);
	const recent = useGetSessionsQuery({ kind: 'call_assessment', from: weekStart, to: addDays(weekStart, 6), limit: 50, ...(person ? (isAgent ? { subjectId: person.id } : { coachId: person.id }) : {}) });
	const agent = agents.find((a) => a.id === agentId);
	const reset = () => {
		setAgentId('');
		setDuration('');
		setRef('');
		setCustomerName('');
		setCustomerPhone('');
		setOutcome('Follow-up');
		setScores({});
		setSummary('');
		setStrengths('');
		setGaps('');
		setFollowUpDate('');
		setActions([]);
		setErrors({});
		clientRef.current = newClientRef();
	};
	const save = async () => {
		const e: Record<string, string> = {};
		if (!agentId) e.agentId = 'Select an agent to assess';
		const scored = toScores(scores);
		if (scored.length < 5) e.scores = 'Please score all 5 criteria from 1 to 5';
		if (!summary.trim() && !strengths.trim() && !gaps.trim()) e.summary = 'Provide feedback summary or coaching notes';
		setErrors(e);
		if (Object.keys(e).length) return toastError('Please complete all required fields and scores');
		const details = [customerName && `Customer: ${customerName}${customerPhone ? ` (${customerPhone})` : ''}`, duration && `Duration: ${duration}`, ref && `Recording: ${ref}`, `Outcome: ${outcome}`].filter(Boolean).join(' · ');
		try {
			await create({ subjectStaffId: agentId, kind: 'call_assessment', date: callDate, summary: [details, summary.trim()].filter(Boolean).join('\n\n') || undefined, strengths: strengths.trim() || undefined, gaps: gaps.trim() || undefined, followUpDate: followUpDate || undefined, scores: scored.length ? scored : undefined, actions: toActions(actions), clientRef: clientRef.current }).unwrap();
			toastSuccess(`Weekly call assessment for ${agent?.name || 'agent'} saved successfully`);
			reset();
			void recent.refetch();
		} catch (err) {
			setErrors(orgFieldErrors(err));
			toastError(orgErrorMessage(err) || "Couldn't save call assessment");
		}
	};
	const rows: CoachingSession[] = recent.data?.data ?? [];
	return (
		<View style={{ gap: 16 }}>
			{canAssess && me ? (
				<Card title="Telesales Call Assessment" padded>
					<View style={{ gap: 14 }}>
						<Select label="Telesales Agent *" options={agents.map((a) => ({ value: a.id, label: a.name }))} value={agentId} onChange={(v) => (setAgentId(v), setScores({}))} placeholder="Pick an agent" />
						{errors.agentId ? <Text tone="error" size={12}>{errors.agentId}</Text> : null}
						<DatePicker label="Call Date" value={callDate} max={today} onChange={(v) => v && setCallDate(v)} required />
						<Input label="Call Duration" value={duration} onChangeText={setDuration} placeholder="e.g. 4:32" />
						<Input label="Recording / Ref ID" value={ref} onChangeText={setRef} />
						<Select label="Call Outcome" options={OUTCOMES.map((o) => ({ value: o, label: o }))} value={outcome} onChange={setOutcome} />
						<Input label="Customer Name" value={customerName} onChangeText={setCustomerName} />
						<Input label="Customer Phone" keyboardType="phone-pad" value={customerPhone} onChangeText={setCustomerPhone} />
						<QualityAssessment position="TELESALES" positionLabel="Telesales Agent" scores={scores} onChange={setScores} />
						{errors.scores ? <Text tone="error" size={12}>{errors.scores}</Text> : null}
						<TextArea label="Call Summary & General Feedback" value={summary} onChangeText={setSummary} error={errors.summary} />
						<TextArea label="Strengths" value={strengths} onChangeText={setStrengths} rows={2} />
						<TextArea label="Gaps" value={gaps} onChangeText={setGaps} rows={2} />
						<Text weight="semibold" size={14}>
							Actions
						</Text>
						<ActionsEditor value={actions} onChange={setActions} owners={[{ value: me.id, label: `${me.name} (me)` }, ...(agent ? [{ value: agent.id, label: agent.name }] : [])]} today={today} />
						<DatePicker label="Follow up on" value={followUpDate} min={today} onChange={(v) => setFollowUpDate(v ?? '')} placeholder="No follow-up date" />
						<Button title="Save assessment" loading={isLoading} onPress={save} />
					</View>
				</Card>
			) : null}
			<Card title="This week's assessments">
				{rows.length === 0 ? (
					<Text tone="tertiary" size={13} style={{ padding: 16 }}>
						No call assessments this week yet.
					</Text>
				) : (
					rows.map((s, i) => (
						<Pressable key={s.id} onPress={() => setOpenId(openId === s.id ? null : s.id)} style={{ padding: 14, gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
							<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
								<Text weight="semibold" size={14} style={{ flex: 1 }}>
									{s.subject.name}
								</Text>
								<ScoreBadge score={s.overallScore} />
							</View>
							<Text tone="tertiary" size={12}>
								{shortDay(s.date)} · by {s.coach.name}
							</Text>
							{openId === s.id ? (
								<View style={{ gap: 4, marginTop: 6 }}>
									{s.summary ? <Text tone="secondary" size={13}>{s.summary}</Text> : null}
									{s.scores.map((sc) => (
										<Text key={sc.name} size={12}>
											{sc.name}: {sc.score}/5{sc.comment ? ` · ${sc.comment}` : ''}
										</Text>
									))}
									{s.strengths ? <Text size={12}>Strengths: {s.strengths}</Text> : null}
									{s.gaps ? <Text size={12}>Gaps: {s.gaps}</Text> : null}
								</View>
							) : null}
						</Pressable>
					))
				)}
			</Card>
		</View>
	);
}

/** Telesales (web: app/sales/telesales): lead KPIs and weekly agent call assessments. */
export default function TelesalesScreen() {
	const { isAdmin, isSuperAdmin } = usePrivilege();
	const canPick = isAdmin || isSuperAdmin;
	const me = useGetMyStaffQuery().data?.data;
	const myPosition = me?.profile?.position;
	const leads = useGetStaffListQuery({ position: 'TELESALES_LEAD', limit: 100 }, { skip: !canPick }).data;
	const agents = useGetStaffListQuery({ position: 'TELESALES', limit: 100 }, { skip: !canPick }).data;
	const people = useMemo<TelesalesPerson[]>(() => [...(leads?.data ?? []).map((s) => ({ id: s.id, name: s.name, position: 'TELESALES_LEAD' as const })), ...(agents?.data ?? []).map((s) => ({ id: s.id, name: s.name, position: 'TELESALES' as const }))], [leads, agents]);
	const [pickedId, setPickedId] = useState('');
	const [tab, setTab] = useState<'all' | 'kpis' | 'assessment'>('all');
	const mine: TelesalesPerson | null = me && (myPosition === 'TELESALES_LEAD' || myPosition === 'TELESALES') ? { id: me.id, name: me.name, position: myPosition, isMe: true } : null;
	const person = (pickedId && people.find((p) => p.id === pickedId)) || mine || (canPick ? (people[0] ?? null) : null);
	return (
		<Page>
			<PageHeading title="Telesales" subtitle="Telesales Lead KPI tracking and weekly agent call assessments." />
			<View style={{ gap: 16 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					<Button title="Coaching Hub" size="sm" variant="outline" onPress={() => router.push('/sales/coaching' as Href)} />
					<Button title="Targets Setup" size="sm" variant="outline" onPress={() => router.push('/sales/targets' as Href)} />
				</View>
				{canPick ? <Select label="Whose telesales" placeholder={people.length ? 'Pick a lead or agent' : 'No telesales leads or agents yet'} options={people.map((p) => ({ value: p.id, label: `${p.name} · ${p.position === 'TELESALES_LEAD' ? 'Telesales Lead' : 'Telesales Agent'}` }))} value={person?.id ?? ''} onChange={setPickedId} /> : null}
				<Segmented label="Section" value={tab} onChange={setTab} options={[{ value: 'all', label: 'Overview' }, { value: 'kpis', label: 'Lead KPIs' }, { value: 'assessment', label: 'Call Assessment' }]} />
				{tab !== 'assessment' ? <Kpis key={person?.id ?? 'me'} person={person} /> : null}
				{tab !== 'kpis' ? <CallAssessment person={person} /> : null}
			</View>
		</Page>
	);
}
