import React, { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router, useLocalSearchParams, usePathname, type Href } from 'expo-router';
import { Check, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Plane, Trash, X } from 'lucide-react-native';
import { toastError, toastSuccess } from '@/lib/toast';
import { orgErrorMessage } from '@/store/services/orgApi';
import { useGetStaffListQuery } from '@/store/services/staffApi';
import {
	STATUS_LOOK,
	STEP_OPTIONS,
	useAddLeaveTypeMutation,
	useApplyForLeaveMutation,
	useCancelLeaveMutation,
	useDecideLeaveMutation,
	useGetAllLeaveQuery,
	useGetLeaveAccessQuery,
	useGetLeaveQuery,
	useGetLeaveTypesQuery,
	useGetMyLeaveQuery,
	useGetTeamLeaveQuery,
	useRecordLeaveMutation,
	useUpdateLeaveTypeMutation,
	type Balance,
	type LeaveRequest,
	type LeaveStatus,
	type LeaveType,
	type StepKind,
} from '@/store/services/leaveApi';
import { formatNaira } from '@/utils/fieldActivity';
import { addMonths, monthEnd, monthGrid, monthLabel, monthStart, niceDay, niceRange, roughWorkingDays, todayYmd } from './leaveUtils';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, Chip, EmptyState, Segmented, Select, TextArea } from '@/components/ui/kit';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's leave/LeavePage, LeaveParts, LeaveCalendar and LeaveSettings:
// My leave, Team leave (approvals), All leave (month calendar) and Leave types.
// ?tab= and ?id= work the same as on the web.

type Tab = 'mine' | 'team' | 'all' | 'settings';
const SWATCHES = ['#2563EB', '#16A34A', '#F57E16', '#DC2626', '#7C3AED', '#0D9488', '#DB2777', '#CA8A04', '#64748B'];

export function StatusPill({ status }: { status: LeaveStatus }) {
	const s = STATUS_LOOK[status];
	return (
		<Text size={11} weight="semibold" style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden', backgroundColor: s.bg, color: s.fg }}>
			{s.label}
		</Text>
	);
}
const TypeDot = ({ color, size = 10 }: { color: string; size?: number }) => <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;

export default function LeavePage() {
	const pathname = usePathname();
	const params = useLocalSearchParams<{ tab?: string; id?: string }>();
	const access = useGetLeaveAccessQuery().data?.data;
	const tabs = useMemo(() => {
		const t: { value: Tab; label: string }[] = access?.self === false ? [] : [{ value: 'mine', label: 'My leave' }];
		if (access?.approver || access?.edit) t.push({ value: 'team', label: 'Team leave' });
		if (access?.view) t.push({ value: 'all', label: 'All leave' });
		if (access?.edit) t.push({ value: 'settings', label: 'Leave types' });
		return t;
	}, [access]);
	const asked = (params.tab as Tab) || 'mine';
	const tab: Tab = tabs.some((t) => t.value === asked) ? asked : (tabs[0]?.value ?? 'mine');
	const openId = params.id;
	const [applying, setApplying] = useState(false);
	const [recording, setRecording] = useState(false);
	const setParam = (key: 'tab' | 'id', value: string | null) => {
		const q = new URLSearchParams();
		const next = { tab: params.tab, id: params.id, [key]: value ?? undefined };
		if (next.tab) q.set('tab', next.tab);
		if (next.id) q.set('id', next.id);
		router.replace(`${pathname}${q.toString() ? `?${q}` : ''}` as Href);
	};
	const balances = useGetMyLeaveQuery(undefined, { skip: access?.self === false }).data?.data.balances ?? [];
	return (
		<Page>
			<PageHeading title="Leave" />
			<View style={{ gap: 14 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{access?.self !== false ? <Button title="Ask for leave" size="sm" onPress={() => setApplying(true)} /> : null}
					{access?.create ? <Button title="Record leave" size="sm" variant="outline" onPress={() => setRecording(true)} /> : null}
				</View>
				{tabs.length > 1 ? <Segmented<Tab> label="Leave" size="sm" value={tab} onChange={(id) => setParam('tab', id === 'mine' ? null : id)} options={tabs} /> : null}
				{tab === 'mine' ? <MyLeave onOpen={(id) => setParam('id', id)} /> : null}
				{tab === 'team' ? <TeamLeave onOpen={(id) => setParam('id', id)} /> : null}
				{tab === 'all' ? <LeaveCalendar onOpen={(id) => setParam('id', id)} /> : null}
				{tab === 'settings' ? <LeaveSettings /> : null}
			</View>
			{applying ? <ApplySheet onClose={() => setApplying(false)} balances={balances} /> : null}
			{recording ? <ApplySheet record onClose={() => setRecording(false)} /> : null}
			{openId ? <LeaveDetailsSheet id={openId} onClose={() => setParam('id', null)} canCancel={Boolean(access?.delete)} /> : null}
		</Page>
	);
}

function Section({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
	return (
		<View style={{ gap: 8 }}>
			<Text weight="semibold" size={15}>
				{title}
				{count != null ? <Text tone="tertiary" size={13}>{`  ${count}`}</Text> : null}
			</Text>
			{children}
		</View>
	);
}

function LeaveList({ rows, showPerson, onOpen, actions }: { rows: LeaveRequest[]; showPerson?: boolean; onOpen: (id: string) => void; actions?: (r: LeaveRequest) => React.ReactNode }) {
	const { colors } = useTheme();
	return (
		<Card>
			{rows.map((r, i) => {
				const waitingOn = r.status === 'pending' ? r.steps[r.currentStep] : null;
				const act = actions?.(r);
				return (
					<View key={r.id} style={{ padding: 12, gap: 6, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
						<Pressable onPress={() => onOpen(r.id)} accessibilityRole="button" style={{ gap: 3 }}>
							<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
								<TypeDot color={r.type.color} />
								<Text weight="medium" size={14} style={{ flex: 1 }}>
									{showPerson ? `${r.member.name} · ${r.type.name}` : r.type.name}
								</Text>
								<StatusPill status={r.status} />
							</View>
							<Text tone="tertiary" size={12}>
								{[niceRange(r.startDate, r.endDate), `${r.days} working day${r.days === 1 ? '' : 's'}`, showPerson ? [r.member.positionLabel, r.member.businessUnit || r.member.region].filter(Boolean).join(', ') : null, waitingOn ? `With ${waitingOn.approverName || waitingOn.label}` : null, r.recordedBy ? `Recorded by ${r.recordedBy.name}` : null].filter(Boolean).join(' · ')}
							</Text>
						</Pressable>
						{act ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{act}</View> : null}
					</View>
				);
			})}
		</Card>
	);
}

function Balances({ balances }: { balances: Balance[] }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
			{balances.map((b) => {
				const pct = b.allowed ? Math.min(100, ((b.used + b.pending) / b.allowed) * 100) : 0;
				return (
					<View key={b.type.id} style={{ flexGrow: 1, minWidth: 150, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 4 }}>
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
							<TypeDot color={b.type.color} size={8} />
							<Text tone="secondary" size={12}>
								{b.type.name}
							</Text>
						</View>
						<Text weight="semibold" size={18}>
							{b.left == null ? 'No limit' : `${b.left} left`}
						</Text>
						<Text tone="tertiary" size={11}>
							{b.allowed == null ? `${b.used} used in ${b.year}` : `${b.used} of ${b.allowed} used${b.pending ? `, ${b.pending} waiting` : ''}`}
						</Text>
						{b.allowed != null ? (
							<View style={{ height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' }}>
								<View style={{ width: `${pct}%`, height: '100%', backgroundColor: b.type.color }} />
							</View>
						) : null}
					</View>
				);
			})}
		</View>
	);
}

function MyLeave({ onOpen }: { onOpen: (id: string) => void }) {
	const { data, isLoading } = useGetMyLeaveQuery();
	const [today] = useState(todayYmd);
	if (isLoading) return <Skeleton style={{ height: 240 }} />;
	const requests = data?.data.requests ?? [];
	const upcoming = requests.filter((r) => r.endDate >= today && (r.status === 'pending' || r.status === 'approved'));
	const past = requests.filter((r) => !upcoming.includes(r));
	const mayCancel = (r: LeaveRequest) => r.status === 'pending' || (r.status === 'approved' && r.startDate > today);
	return (
		<View style={{ gap: 14 }}>
			<Balances balances={data?.data.balances ?? []} />
			<Section title="Coming up and waiting" count={upcoming.length}>
				{upcoming.length ? <LeaveList rows={upcoming} onOpen={onOpen} actions={(r) => (mayCancel(r) ? <CancelButton r={r} /> : null)} /> : <EmptyState icon={Plane} title="No leave coming up" message="Ask for leave and it goes to your approvers. You'll be told when it's decided." />}
			</Section>
			{past.length ? (
				<Section title="Earlier">
					<LeaveList rows={past} onOpen={onOpen} />
				</Section>
			) : null}
		</View>
	);
}

function TeamLeave({ onOpen }: { onOpen: (id: string) => void }) {
	const { data, isLoading } = useGetTeamLeaveQuery();
	if (isLoading) return <Skeleton style={{ height: 240 }} />;
	const waiting = data?.data.waiting ?? [];
	const decided = data?.data.decided ?? [];
	return (
		<View style={{ gap: 14 }}>
			<Section title="Waiting for your approval" count={waiting.length}>
				{waiting.length ? <LeaveList rows={waiting} showPerson onOpen={onOpen} actions={(r) => <DecideButtons r={r} />} /> : <EmptyState icon={Plane} title="Nothing to approve" message="Leave your team asks for shows here when it's your turn to approve it." />}
			</Section>
			{decided.length ? (
				<Section title="You decided">
					<LeaveList rows={decided} showPerson onOpen={onOpen} />
				</Section>
			) : null}
		</View>
	);
}

/** Ask for leave (yourself), or record leave for someone (an admin: approved straight away). */
function ApplySheet({ onClose, record = false, balances = [] }: { onClose: () => void; record?: boolean; balances?: Balance[] }) {
	const { colors } = useTheme();
	const types = useGetLeaveTypesQuery().data?.data ?? [];
	const staff = useGetStaffListQuery(undefined, { skip: !record }).data?.data ?? [];
	const [today] = useState(todayYmd);
	const [memberId, setMemberId] = useState('');
	const [typeId, setTypeId] = useState('');
	const [start, setStart] = useState('');
	const [end, setEnd] = useState('');
	const [reason, setReason] = useState('');
	const [, setErrors] = useState<Record<string, string>>({});
	const [apply, a] = useApplyForLeaveMutation();
	const [recordLeave, r] = useRecordLeaveMutation();
	const days = roughWorkingDays(start, end || start);
	const bal = balances.find((b) => b.type.id === typeId);
	const over = !record && bal?.left != null && days > bal.left;
	const submit = async () => {
		const e: Record<string, string> = {};
		if (record && !memberId) e.memberId = 'Pick the staff member';
		if (!typeId) e.typeId = 'Pick a leave type';
		if (!start) e.start = 'Pick the first day';
		if (end && start && end < start) e.end = "The last day can't be before the first";
		setErrors(e);
		if (Object.keys(e).length) return toastError(Object.values(e)[0]!);
		const body = { leaveTypeId: typeId, startDate: start, endDate: end || start, reason: reason.trim() || undefined };
		try {
			if (record) await recordLeave({ ...body, memberId }).unwrap();
			else await apply(body).unwrap();
			toastSuccess(record ? 'Leave recorded' : 'Leave request sent for approval');
			onClose();
		} catch (err) {
			toastError(orgErrorMessage(err, record ? "Couldn't record the leave" : "Couldn't send the request"));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={record ? 'Record leave' : 'Ask for leave'} maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				{record ? (
					<>
						<Text tone="secondary" size={13}>
							For leave already approved, e.g. by email. It goes on their record as approved, and they’re told.
						</Text>
						<Select label="Staff member *" placeholder="Pick someone" options={staff.filter((s) => s.isActive).map((s) => ({ value: s.id, label: s.name }))} value={memberId} onChange={setMemberId} />
					</>
				) : null}
				<Select
					label="Leave type *"
					placeholder="Pick a type"
					options={types.map((t) => {
						const b = balances.find((x) => x.type.id === t.id);
						return { value: t.id, label: !record && b?.left != null ? `${t.name} (${b.left} day${b.left === 1 ? '' : 's'} left)` : t.name };
					})}
					value={typeId}
					onChange={setTypeId}
				/>
				<DatePicker label="First day" required min={record ? undefined : today} value={start} onChange={(v) => setStart(v ?? '')} />
				<DatePicker label="Last day" min={start || undefined} value={end} placeholder="Same day" onChange={(v) => setEnd(v ?? '')} />
				{start ? (
					<Text size={13} style={{ color: over ? colors.error : colors.textSecondary }}>
						About {days} working day{days === 1 ? '' : 's'} (Sundays and days off don’t count).
						{over ? ` That's more than the ${bal!.left} you have left this year.` : ''}
					</Text>
				) : null}
				<TextArea label="Reason (optional)" value={reason} onChangeText={setReason} placeholder={record ? 'e.g. Approved by HR by email on 3 Nov' : 'Anything your approver should know'} />
				<Button title={record ? 'Record leave' : 'Send request'} loading={a.isLoading || r.isLoading} disabled={over} onPress={submit} />
			</View>
		</Sheet>
	);
}

function DecideSheet({ r, decision, onClose }: { r: LeaveRequest; decision: 'approve' | 'reject'; onClose: () => void }) {
	const [note, setNote] = useState('');
	const [err, setErr] = useState<string>();
	const [decide, { isLoading }] = useDecideLeaveMutation();
	const submit = async () => {
		if (decision === 'reject' && !note.trim()) return setErr('Say why it isn’t approved');
		try {
			await decide({ id: r.id, decision, note: note.trim() || undefined }).unwrap();
			toastSuccess(decision === 'approve' ? 'Approved' : 'Marked not approved');
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't save that"));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={decision === 'approve' ? `Approve ${r.member.name}'s leave` : `Don't approve ${r.member.name}'s leave`}>
			<View style={{ padding: 16, gap: 14 }}>
				<Text tone="secondary" size={13}>
					{r.type.name}, {niceRange(r.startDate, r.endDate)} ({r.days} working day{r.days === 1 ? '' : 's'}).{r.reason ? ` “${r.reason}”` : ''}
				</Text>
				<TextArea label={decision === 'approve' ? 'Note (optional)' : 'Reason *'} value={note} onChangeText={(v) => (setNote(v), setErr(undefined))} error={err} />
				<Button title={decision === 'approve' ? 'Approve' : "Don't approve"} variant={decision === 'approve' ? 'primary' : 'danger'} loading={isLoading} onPress={submit} />
			</View>
		</Sheet>
	);
}

function DecideButtons({ r }: { r: LeaveRequest }) {
	const [open, setOpen] = useState<'approve' | 'reject' | null>(null);
	return (
		<>
			<Button title="Don't approve" size="sm" variant="outline" onPress={() => setOpen('reject')} />
			<Button title="Approve" size="sm" onPress={() => setOpen('approve')} />
			{open ? <DecideSheet r={r} decision={open} onClose={() => setOpen(null)} /> : null}
		</>
	);
}

function CancelButton({ r, label = 'Cancel' }: { r: LeaveRequest; label?: string }) {
	const [cancel, { isLoading }] = useCancelLeaveMutation();
	const go = () =>
		Alert.alert('Cancel leave', `Cancel ${r.type.name.toLowerCase()} for ${niceRange(r.startDate, r.endDate)}?`, [
			{ text: 'Keep it', style: 'cancel' },
			{
				text: 'Cancel leave',
				style: 'destructive',
				onPress: () =>
					void cancel(r.id)
						.unwrap()
						.then(() => toastSuccess('Leave cancelled'))
						.catch((e: unknown) => toastError(orgErrorMessage(e, "Couldn't cancel it"))),
			},
		]);
	return <Button title={label} size="sm" variant="ghost" loading={isLoading} onPress={go} />;
}

function LeaveDetailsSheet({ id, onClose, canCancel }: { id: string; onClose: () => void; canCancel?: boolean }) {
	const { colors } = useTheme();
	const { data, isLoading, isError } = useGetLeaveQuery(id);
	const d = data?.data;
	const wb = d?.weekBefore;
	const stats = wb
		? [
				['Days clocked in', String(wb.daysClockedIn)],
				['Visits', String(wb.visits)],
				['Calls', String(wb.calls)],
				['New leads', String(wb.leads)],
				['Prospects', String(wb.prospects)],
				['Sales', formatNaira(wb.sales)],
				['Collected', `${formatNaira(wb.collected)}${wb.payments ? ` (${wb.payments})` : ''}`],
			]
		: [];
	return (
		<Sheet visible onClose={onClose} title={d ? `${d.member.name} · ${d.type.name}` : 'Leave'} maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				{isLoading ? (
					<Skeleton style={{ height: 200 }} />
				) : isError || !d ? (
					<EmptyState icon={Plane} title="This leave can’t be opened" message="It may have been removed, or it isn’t one you can see." />
				) : (
					<>
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
							<StatusPill status={d.status} />
							<Text tone="secondary" size={13}>
								{niceRange(d.startDate, d.endDate)} · {d.days} working day{d.days === 1 ? '' : 's'}
							</Text>
						</View>
						{(
							[
								['Position', d.member.positionLabel],
								['Business unit', d.member.businessUnit],
								['Region', d.member.region],
								['Line manager', d.person.manager],
								['Phone', d.person.phone],
								['Email', d.person.email],
								['Reason', d.reason],
							] as [string, string | null | undefined][]
						)
							.filter(([, v]) => v)
							.map(([k, v]) => (
								<View key={k}>
									<Text tone="tertiary" size={11}>
										{k}
									</Text>
									<Text size={13}>{v}</Text>
								</View>
							))}
						<Text weight="semibold" size={14}>
							Approval
						</Text>
						{d.steps.map((s, i) => (
							<View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
								<View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: s.decision === 'approved' ? '#166534' : s.decision === 'rejected' ? '#B91C1C' : s.current ? colors.brandOrange : colors.border }}>
									{s.decision === 'approved' ? <Check size={12} color="#fff" /> : s.decision === 'rejected' ? <X size={12} color="#fff" /> : <Text size={11} style={{ color: s.current ? '#fff' : colors.textSecondary }}>{i + 1}</Text>}
								</View>
								<Text size={13} style={{ flex: 1 }}>
									<Text weight="semibold" size={13}>
										{s.approverName || s.label}
									</Text>
									{s.approverName && s.kind !== 'person' ? ` (${s.label})` : ''}
									{s.decision ? ` · ${s.decision === 'approved' ? 'approved' : 'not approved'}${s.decidedAt ? ` ${niceDay(s.decidedAt.slice(0, 10))}` : ''}` : s.current ? ' · waiting' : ''}
									{s.note ? ` — “${s.note}”` : ''}
								</Text>
							</View>
						))}
						{wb ? (
							<>
								<Text weight="semibold" size={14}>
									The week before ({niceRange(wb.from, wb.to)})
								</Text>
								<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
									{stats.map(([k, v]) => (
										<View key={k} style={{ minWidth: 100, flexGrow: 1, padding: 8, borderRadius: 8, backgroundColor: colors.background }}>
											<Text tone="tertiary" size={11}>
												{k}
											</Text>
											<Text weight="semibold" size={14}>
												{v}
											</Text>
										</View>
									))}
								</View>
							</>
						) : null}
						{canCancel && (d.status === 'pending' || d.status === 'approved') ? <CancelButton r={d} label="Cancel this leave" /> : null}
					</>
				)}
			</View>
		</Sheet>
	);
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Everyone's leave for a month (approved, and waiting when asked). Tap a day for who is off. */
function LeaveCalendar({ onOpen }: { onOpen: (id: string) => void }) {
	const { colors } = useTheme();
	const [today] = useState(todayYmd);
	const [month, setMonth] = useState(() => monthStart(today));
	const [typeId, setTypeId] = useState('');
	const [withPending, setWithPending] = useState(true);
	const [day, setDay] = useState<string | null>(null);
	const weeks = useMemo(() => monthGrid(month), [month]);
	const from = weeks[0]![0]!;
	const to = weeks.at(-1)![6]!;
	const types = useGetLeaveTypesQuery().data?.data ?? [];
	const { data, isLoading, isFetching } = useGetAllLeaveQuery({ from, to, leaveTypeId: typeId || undefined, status: withPending ? undefined : 'approved' });
	const list = useMemo(() => data?.data ?? [], [data]);
	const on = (d: string) => list.filter((r) => r.startDate <= d && r.endDate >= d);
	const inMonth = (d: string) => d >= month && d <= monthEnd(month);
	const onLeaveToday = on(today).filter((r) => r.status === 'approved').length;
	const dayPeople = day ? on(day) : [];
	return (
		<View style={{ gap: 12 }}>
			<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
				<Pressable onPress={() => setMonth(addMonths(month, -1))} accessibilityRole="button" accessibilityLabel="Previous month" style={{ padding: 8 }}>
					<ChevronLeft size={20} color={colors.textPrimary} />
				</Pressable>
				<Text weight="semibold" size={15} style={{ flex: 1, textAlign: 'center' }}>
					{monthLabel(month)}
				</Text>
				<Pressable onPress={() => setMonth(addMonths(month, 1))} accessibilityRole="button" accessibilityLabel="Next month" style={{ padding: 8 }}>
					<ChevronRight size={20} color={colors.textPrimary} />
				</Pressable>
				<Button title="Today" size="sm" variant="ghost" onPress={() => setMonth(monthStart(today))} />
			</View>
			<Select label="Leave type" options={[{ value: '', label: 'All types' }, ...types.map((t) => ({ value: t.id, label: t.name }))]} value={typeId} onChange={setTypeId} />
			<View style={{ flexDirection: 'row' }}>
				<Chip on={withPending} onPress={() => setWithPending(!withPending)} label="Show leave waiting for approval" />
			</View>
			<Text tone="secondary" size={13}>
				{onLeaveToday ? `${onLeaveToday} ${onLeaveToday === 1 ? 'person is' : 'people are'} on leave today.` : 'Nobody is on leave today.'}
				{isFetching && !isLoading ? ' Updating…' : ''}
			</Text>
			{isLoading ? (
				<Skeleton style={{ height: 300 }} />
			) : (
				<View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, overflow: 'hidden' }}>
					<View style={{ flexDirection: 'row', backgroundColor: colors.background }}>
						{WEEKDAYS.map((w) => (
							<Text key={w} tone="tertiary" size={11} style={{ flex: 1, textAlign: 'center', paddingVertical: 6 }}>
								{w}
							</Text>
						))}
					</View>
					{weeks.map((week) => (
						<View key={week[0]} style={{ flexDirection: 'row' }}>
							{week.map((d) => {
								const people = on(d);
								const n = people.length;
								return (
									<Pressable key={d} disabled={!n} onPress={() => setDay(d)} accessibilityRole="button" accessibilityLabel={`${niceDay(d)}: ${n} on leave`} style={{ flex: 1, minHeight: 54, padding: 3, borderTopWidth: 1, borderLeftWidth: 1, borderColor: colors.border, opacity: inMonth(d) ? 1 : 0.4 }}>
										<Text size={11} weight={d === today ? 'bold' : 'regular'} style={{ color: d === today ? colors.brandOrange : colors.textSecondary }}>
											{Number(d.slice(8))}
										</Text>
										<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2, marginTop: 2 }}>
											{people.slice(0, 4).map((r) => (
												<View key={r.id} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: r.type.color, opacity: r.status === 'approved' ? 1 : 0.45 }} />
											))}
										</View>
										{n > 4 ? (
											<Text size={9} tone="tertiary">
												+{n - 4}
											</Text>
										) : null}
									</Pressable>
								);
							})}
						</View>
					))}
				</View>
			)}
			{!isLoading && list.length === 0 ? <EmptyState icon={Plane} title={`Nobody on leave in ${monthLabel(month)}`} message={withPending ? 'No approved leave, and nothing waiting for approval, this month.' : 'No approved leave this month. Tick “Show leave waiting for approval” to see requests too.'} /> : null}
			{day ? (
				<Sheet visible onClose={() => setDay(null)} title={`On leave ${niceDay(day)}`}>
					<View style={{ padding: 12 }}>
						<LeaveList rows={dayPeople} showPerson onOpen={(id) => (setDay(null), onOpen(id))} />
					</View>
				</Sheet>
			) : null}
		</View>
	);
}

type Step = { kind: StepKind; memberId?: string; memberName?: string };
const labelOf = (s: Step) => (s.kind === 'person' ? s.memberName || 'A named person' : (STEP_OPTIONS.find((o) => o.kind === s.kind)?.label ?? s.kind));

function LeaveSettings() {
	const { colors } = useTheme();
	const { data, isLoading } = useGetLeaveTypesQuery({ all: true });
	const [editing, setEditing] = useState<LeaveType | 'new' | null>(null);
	const types = data?.data ?? [];
	return (
		<View style={{ gap: 12 }}>
			<Text tone="secondary" size={13}>
				Each leave type has its days a year and who approves it, in order. With no approvers, leave goes to the leave admins (roles with Leave → Edit) and the super admins.
			</Text>
			<Button title="New leave type" size="sm" style={{ alignSelf: 'flex-start' }} onPress={() => setEditing('new')} />
			{isLoading ? (
				<Skeleton style={{ height: 160 }} />
			) : types.length === 0 ? (
				<EmptyState icon={Plane} title="No leave types yet" message="Add the kinds of leave people can ask for, with their days a year and who approves them." action={<Button title="New leave type" onPress={() => setEditing('new')} />} />
			) : (
				<Card>
					{types.map((t, i) => (
						<View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
							<View style={{ flex: 1, gap: 2 }}>
								<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
									<TypeDot color={t.color} />
									<Text weight="medium" size={14}>
										{t.name}
										{!t.isActive ? <Text tone="tertiary" size={12}> (off)</Text> : null}
									</Text>
								</View>
								<Text tone="tertiary" size={12}>
									{t.daysPerYear == null ? 'No limit' : `${t.daysPerYear} days a year`} · {t.approvalSteps.length ? t.approvalSteps.map((s) => s.label).join(' → ') : 'Leave admins approve'}
								</Text>
							</View>
							<Button title="Edit" size="sm" variant="outline" onPress={() => setEditing(t)} />
						</View>
					))}
				</Card>
			)}
			{editing ? <TypeEditor type={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
		</View>
	);
}

function TypeEditor({ type, onClose }: { type: LeaveType | null; onClose: () => void }) {
	const { colors } = useTheme();
	const staff = useGetStaffListQuery().data?.data ?? [];
	const [name, setName] = useState(type?.name ?? '');
	const [color, setColor] = useState(type?.color ?? '#2563EB');
	const [days, setDays] = useState(type?.daysPerYear == null ? '' : String(type.daysPerYear));
	const [active, setActive] = useState(type?.isActive ?? true);
	const [steps, setSteps] = useState<Step[]>((type?.approvalSteps ?? []).map((s) => ({ kind: s.kind, memberId: s.memberId ?? undefined, memberName: s.memberName ?? undefined })));
	const [error, setError] = useState<string>();
	const [add, a] = useAddLeaveTypeMutation();
	const [update, u] = useUpdateLeaveTypeMutation();
	const insert = (step: Step) => (steps.length >= 6 ? toastError('Up to 6 approvers') : setSteps([...steps, step]));
	const move = (i: number, d: -1 | 1) => {
		const next = [...steps];
		[next[i], next[i + d]] = [next[i + d]!, next[i]!];
		setSteps(next);
	};
	const save = async () => {
		if (!name.trim()) return setError('Name the leave type');
		const n = days.trim() === '' ? null : Number(days);
		if (n != null && (!(n >= 0) || n > 366)) return setError('Days a year: a number from 0 to 366, or blank for no limit');
		const body = { name: name.trim(), color, daysPerYear: n, isActive: active, approvalSteps: steps.map((s) => (s.kind === 'person' ? { kind: s.kind, memberId: s.memberId } : { kind: s.kind })) };
		try {
			if (type) await update({ id: type.id, ...body }).unwrap();
			else await add(body).unwrap();
			toastSuccess(type ? 'Leave type saved' : 'Leave type added');
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't save the leave type"));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={type ? `Edit ${type.name}` : 'New leave type'} maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<Input label="Name" required value={name} onChangeText={(v) => (setName(v), setError(undefined))} placeholder="e.g. Maternity leave" error={error} />
				<Input label="Days a year" keyboardType="numeric" value={days} onChangeText={setDays} placeholder="No limit" />
				<Text weight="medium" size={13}>
					Colour
				</Text>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
					{SWATCHES.map((c) => (
						<Pressable key={c} onPress={() => setColor(c)} accessibilityRole="radio" accessibilityState={{ selected: color.toLowerCase() === c.toLowerCase() }} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c, borderWidth: color.toLowerCase() === c.toLowerCase() ? 3 : 0, borderColor: colors.textPrimary }} />
					))}
				</View>
				{type ? (
					<View style={{ flexDirection: 'row' }}>
						<Chip on={active} onPress={() => setActive(!active)} label="People can ask for this leave" />
					</View>
				) : null}
				<Text weight="semibold" size={14}>
					Approval flow
				</Text>
				<Text tone="tertiary" size={12}>
					Add who approves, in order. Each role is worked out for the person asking (their own line manager, their BUH…); anyone who isn’t there is skipped.
				</Text>
				{steps.length === 0 ? (
					<Text tone="tertiary" size={13}>
						No approvers yet. With none, the leave admins approve.
					</Text>
				) : (
					steps.map((s, i) => (
						<View key={`${s.kind}-${s.memberId ?? ''}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border }}>
							<Text weight="semibold" size={13} style={{ width: 18 }}>
								{i + 1}
							</Text>
							<Text size={13} style={{ flex: 1 }}>
								{labelOf(s)}
							</Text>
							<Pressable disabled={i === 0} onPress={() => move(i, -1)} accessibilityRole="button" accessibilityLabel="Move up" hitSlop={6} style={{ opacity: i === 0 ? 0.3 : 1 }}>
								<ChevronUp size={18} color={colors.textSecondary} />
							</Pressable>
							<Pressable disabled={i === steps.length - 1} onPress={() => move(i, 1)} accessibilityRole="button" accessibilityLabel="Move down" hitSlop={6} style={{ opacity: i === steps.length - 1 ? 0.3 : 1 }}>
								<ChevronDown size={18} color={colors.textSecondary} />
							</Pressable>
							<Pressable onPress={() => setSteps(steps.filter((_, j) => j !== i))} accessibilityRole="button" accessibilityLabel={`Remove ${labelOf(s)}`} hitSlop={6}>
								<Trash size={16} color={colors.error} />
							</Pressable>
						</View>
					))
				)}
				<Text tone="tertiary" size={12}>
					Roles (tap to add at the end)
				</Text>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{STEP_OPTIONS.map((o) => (
						<Chip key={o.kind} on={false} label={`+ ${o.label}`} onPress={() => insert({ kind: o.kind })} />
					))}
				</View>
				<Select label="A named person" placeholder="Pick someone to add" options={staff.filter((s) => s.isActive).map((s) => ({ value: s.id, label: s.name }))} value="" onChange={(id) => insert({ kind: 'person', memberId: id, memberName: staff.find((s) => s.id === id)?.name })} />
				<Button title="Save" loading={a.isLoading || u.isLoading} onPress={save} />
			</View>
		</Sheet>
	);
}
