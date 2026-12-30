import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { Wallet } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useCan, usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { orgErrorMessage, orgFieldErrors } from '@/store/services/orgApi';
import { useGetMyStaffQuery } from '@/store/services/customersApi';
import { useGetStaffListQuery } from '@/store/services/staffApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { LINE_MANAGER_POSITIONS } from '@/store/services/managerApi';
import {
	useCreateFloatAllocationMutation,
	useDeleteFloatAllocationMutation,
	useGetFloatAllocationsQuery,
	useGetFloatExpensesQuery,
	useGetFloatReportQuery,
	useGetMyFloatQuery,
	useLogFloatExpenseMutation,
	useUpdateFloatAllocationMutation,
	useUploadFloatReceiptMutation,
	useVoidFloatExpenseMutation,
	type FloatAllocation,
	type FloatExpense,
	type FloatGroupBy,
} from '@/store/services/floatApi';
import { formatNaira, shortDay } from '@/utils/fieldActivity';
import { monthLabel, monthRange, shiftMonth } from '@/utils/floatMath';
import { pickPhoto, takePhoto, type PhonePhoto } from '@/lib/upload';
import { newClientRef } from '@/lib/sendQueue';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, ProgressBar, Segmented, Select, Stat, StatGrid, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import DatePicker from '@/components/ui/DatePicker';
import PeriodStepper from '@/components/ui/PeriodStepper';
import { DailyFloatApprovals, MyDailyFloat } from '@/components/features/float/DailyFloat';

type Tab = 'daily' | 'approvals' | 'mine' | 'floats' | 'report';
const asFile = (p: PhonePhoto) => ({ uri: p.uri, name: p.name, type: p.type }) as unknown as File;
const pick = async (): Promise<PhonePhoto | null> => {
	const p = await takePhoto();
	if (p === 'denied') {
		toastError('Camera access unavailable or denied. Please grant camera permission.');
		return pickPhoto();
	}
	return p;
};

function Balance({ a }: { a: FloatAllocation }) {
	const { colors } = useTheme();
	const pct = a.amount > 0 ? (a.spent / a.amount) * 100 : 0;
	return (
		<View style={{ gap: 6 }}>
			<Text size={14}>
				<Text weight="bold" size={22} style={{ color: a.remaining < 0 ? colors.error : colors.textPrimary }}>
					{formatNaira(a.remaining)}
				</Text>{' '}
				left of {formatNaira(a.amount)}
			</Text>
			<ProgressBar pct={pct} color={a.overspent ? colors.error : colors.brandOrange} />
			<Text tone="tertiary" size={12}>
				{formatNaira(a.spent)} spent · {shortDay(a.periodStart)} to {shortDay(a.periodEnd)}
				{a.overspent ? ' · overspent' : ''}
			</Text>
		</View>
	);
}

function ExpenseRow({ e, myId, isSuperAdmin, onVoid, first }: { e: FloatExpense; myId?: string; isSuperAdmin: boolean; onVoid: (e: FloatExpense) => void; first: boolean }) {
	const { colors } = useTheme();
	const [upload, { isLoading }] = useUploadFloatReceiptMutation();
	const canReceipt = !e.voided && !e.receiptUrl && (e.staff.id === myId || e.loggedBy.id === myId);
	const canVoid = !e.voided && (e.loggedBy.id === myId || isSuperAdmin);
	const send = async () => {
		const p = await pick();
		if (!p) return;
		try {
			await upload({ id: e.id, file: asFile(p) }).unwrap();
			toastSuccess('Receipt added');
		} catch (err) {
			toastError(orgErrorMessage(err, "Couldn't upload the receipt."));
		}
	};
	return (
		<View style={{ padding: 12, gap: 4, borderTopWidth: first ? 0 : 1, borderTopColor: colors.border, opacity: e.voided ? 0.6 : 1 }}>
			<Text weight="medium" size={14} style={{ textDecorationLine: e.voided ? 'line-through' : 'none' }}>
				{formatNaira(e.amount)} · {e.description}
			</Text>
			<Text tone="tertiary" size={12}>
				{shortDay(e.date)}
				{e.loggedBy.id !== e.staff.id ? ` · logged by ${e.loggedBy.name}` : ''}
				{e.voided ? ` · voided: ${e.voidReason}` : ''}
			</Text>
			<View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
				{e.receiptUrl ? <Text tone="orange" size={13} onPress={() => void Linking.openURL(e.receiptUrl!)}>Receipt</Text> : canReceipt ? <Text tone="orange" size={13} onPress={isLoading ? undefined : () => void send()}>{isLoading ? 'Uploading…' : 'Add receipt'}</Text> : !e.voided ? <Tag text="No receipt" /> : null}
				{canVoid ? <Text tone="error" size={13} onPress={() => onVoid(e)}>Void</Text> : null}
			</View>
		</View>
	);
}

function ExpenseSheet({ forStaff, onClose }: { forStaff?: { id: string; name: string }; onClose: () => void }) {
	const today = lagosToday();
	const [amount, setAmount] = useState('');
	const [description, setDescription] = useState('');
	const [date, setDate] = useState(today);
	const [receipt, setReceipt] = useState<PhonePhoto | null>(null);
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [clientRef] = useState(newClientRef);
	const [log, { isLoading }] = useLogFloatExpenseMutation();
	const [upload] = useUploadFloatReceiptMutation();
	const save = async () => {
		const n = Number(amount.replace(/[₦,\s]/g, ''));
		const e: Record<string, string> = {};
		if (!(n > 0)) e.amount = 'Enter an amount above zero';
		if (!description.trim()) e.description = 'Say what it was for';
		setErrors(e);
		if (Object.keys(e).length) return;
		try {
			const r = await log({ staffId: forStaff?.id, amount: n, date, description: description.trim(), clientRef }).unwrap();
			if (receipt) {
				try {
					await upload({ id: r.data.id, file: asFile(receipt) }).unwrap();
				} catch {
					toastError('The expense was saved, but the receipt didn’t upload. Add it from the list.');
				}
			}
			toastSuccess('Expense logged');
			onClose();
		} catch (err) {
			setErrors(orgFieldErrors(err));
			toastError(orgErrorMessage(err));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={forStaff ? `Log expense for ${forStaff.name}` : 'Log expense'}>
			<View style={{ padding: 16, gap: 14 }}>
				<Input label="Amount (₦)" required keyboardType="numeric" value={amount} onChangeText={setAmount} placeholder="e.g. 1,500" error={errors.amount} />
				<Input label="What for" required value={description} onChangeText={setDescription} placeholder="e.g. Okada to Alaba market" error={errors.description} />
				<DatePicker label="Date" value={date} max={today} onChange={(v) => v && setDate(v)} required />
				<Button title={receipt ? `Receipt: ${receipt.name}` : 'Add receipt (optional)'} variant="outline" onPress={async () => setReceipt(await pick())} />
				<Button title="Save expense" loading={isLoading} onPress={save} />
			</View>
		</Sheet>
	);
}

function VoidSheet({ expense, onClose }: { expense: FloatExpense; onClose: () => void }) {
	const [reason, setReason] = useState('');
	const [voidIt, { isLoading }] = useVoidFloatExpenseMutation();
	return (
		<Sheet visible onClose={onClose} title="Void expense">
			<View style={{ padding: 16, gap: 14 }}>
				<Text tone="secondary">
					{formatNaira(expense.amount)} · {expense.description}
				</Text>
				<Input label="Reason" required value={reason} onChangeText={setReason} placeholder="e.g. Logged twice" />
				<Button
					title="Void"
					variant="danger"
					loading={isLoading}
					onPress={async () => {
						if (!reason.trim()) return toastError('Give a reason');
						try {
							await voidIt({ id: expense.id, reason: reason.trim() }).unwrap();
							toastSuccess('Expense voided');
							onClose();
						} catch (e) {
							toastError(orgErrorMessage(e));
						}
					}}
				/>
			</View>
		</Sheet>
	);
}

function MyFloat() {
	const { user } = useAuth();
	const { isSuperAdmin } = usePrivilege();
	const { data, isLoading, isError, error } = useGetMyFloatQuery();
	useApiError(isError, error, "Couldn't load your float.");
	const [logging, setLogging] = useState(false);
	const [voiding, setVoiding] = useState<FloatExpense | null>(null);
	if (isLoading || !data) return <Skeleton style={{ height: 160 }} />;
	const { current, next, expenses } = data;
	return (
		<View style={{ gap: 16 }}>
			{current ? (
				<Card title="This period" aside={current.note ? <Tag text={current.note} /> : undefined} padded>
					<View style={{ gap: 12 }}>
						<Balance a={current} />
						<Button title="Log expense" onPress={() => setLogging(true)} />
					</View>
				</Card>
			) : (
				<EmptyState icon={Wallet} title="No float right now" message={next ? `Your next float of ${formatNaira(next.amount)} starts ${shortDay(next.periodStart)}.` : 'HQ hasn’t allocated you a float for today. Expenses can only be logged against one.'} />
			)}
			{current && next ? (
				<Text tone="tertiary" size={13}>
					Next float: {formatNaira(next.amount)} from {shortDay(next.periodStart)}.
				</Text>
			) : null}
			{current ? (
				<Card title="Expenses">
					{expenses.length === 0 ? (
						<Text tone="tertiary" size={13} style={{ padding: 16 }}>
							Nothing spent yet.
						</Text>
					) : (
						expenses.map((e, i) => <ExpenseRow key={e.id} e={e} first={i === 0} myId={user?._id} isSuperAdmin={isSuperAdmin} onVoid={setVoiding} />)
					)}
				</Card>
			) : null}
			{logging ? <ExpenseSheet onClose={() => setLogging(false)} /> : null}
			{voiding ? <VoidSheet expense={voiding} onClose={() => setVoiding(null)} /> : null}
		</View>
	);
}

function AllocationSheet({ allocation, month, canDelete, onClose }: { allocation?: FloatAllocation; month: { from: string; to: string }; canDelete: boolean; onClose: () => void }) {
	const staff = (useGetStaffListQuery({ limit: 100 }).data?.data ?? []).filter((s) => s.isActive && s.profile);
	const [staffId, setStaffId] = useState(allocation?.staff.id ?? '');
	const [amount, setAmount] = useState(allocation ? String(allocation.amount) : '');
	const [periodStart, setPeriodStart] = useState(allocation?.periodStart ?? month.from);
	const [periodEnd, setPeriodEnd] = useState(allocation?.periodEnd ?? month.to);
	const [note, setNote] = useState(allocation?.note ?? '');
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [create, c] = useCreateFloatAllocationMutation();
	const [update, u] = useUpdateFloatAllocationMutation();
	const [remove, r] = useDeleteFloatAllocationMutation();
	const save = async () => {
		const value = Number(amount.replace(/[₦,\s]/g, ''));
		const e: Record<string, string> = {};
		if (!allocation && !staffId) e.staffId = 'Pick who the float is for';
		if (!(value > 0)) e.amount = 'Enter an amount above zero';
		if (periodEnd < periodStart) e.periodEnd = 'The end comes before the start';
		setErrors(e);
		if (Object.keys(e).length) return;
		try {
			if (allocation) await update({ id: allocation.id, amount: value, periodStart, periodEnd, note: note.trim() || null }).unwrap();
			else await create({ staffId, amount: value, periodStart, periodEnd, ...(note.trim() ? { note: note.trim() } : {}) }).unwrap();
			toastSuccess(allocation ? 'Float updated' : 'Float allocated');
			onClose();
		} catch (err) {
			setErrors(orgFieldErrors(err));
			toastError(orgErrorMessage(err));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={allocation ? `Edit ${allocation.staff.name}'s float` : 'Allocate float'}>
			<View style={{ padding: 16, gap: 14 }}>
				{!allocation ? <Select label="Person" options={staff.map((s) => ({ value: s.id, label: `${s.name} · ${s.profile!.positionLabel}` }))} value={staffId} onChange={setStaffId} placeholder="Pick someone" /> : null}
				{errors.staffId ? <Text tone="error" size={12}>{errors.staffId}</Text> : null}
				<Input label="Amount (₦)" required keyboardType="numeric" value={amount} onChangeText={setAmount} placeholder="e.g. 20,000" error={errors.amount} />
				<DatePicker label="From" value={periodStart} onChange={(v) => v && setPeriodStart(v)} required />
				<DatePicker label="To" value={periodEnd} min={periodStart} onChange={(v) => v && setPeriodEnd(v)} required />
				{errors.periodEnd ? <Text tone="error" size={12}>{errors.periodEnd}</Text> : null}
				<Input label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. October transport" />
				<Button title={allocation ? 'Save' : 'Allocate'} loading={c.isLoading || u.isLoading} onPress={save} />
				{allocation && canDelete ? (
					confirmDelete ? (
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<Button title="Keep" variant="outline" style={{ flex: 1 }} onPress={() => setConfirmDelete(false)} />
							<Button
								title="Delete float"
								variant="danger"
								style={{ flex: 1 }}
								loading={r.isLoading}
								onPress={async () => {
									try {
										await remove(allocation.id).unwrap();
										toastSuccess('Float deleted');
										onClose();
									} catch (e) {
										toastError(orgErrorMessage(e));
									}
								}}
							/>
						</View>
					) : (
						<Button title="Delete" variant="ghost" onPress={() => setConfirmDelete(true)} />
					)
				) : null}
			</View>
		</Sheet>
	);
}

function AllocationExpenses({ allocationId }: { allocationId: string }) {
	const { user } = useAuth();
	const { isSuperAdmin } = usePrivilege();
	const { data, isLoading } = useGetFloatExpensesQuery({ allocationId, includeVoided: true });
	const [voiding, setVoiding] = useState<FloatExpense | null>(null);
	if (isLoading) return <Skeleton style={{ height: 48 }} />;
	return (
		<View>
			{(data?.data.length ?? 0) === 0 ? <Text tone="tertiary" size={13}>Nothing spent from this float yet.</Text> : data!.data.map((e, i) => <ExpenseRow key={e.id} e={e} first={i === 0} myId={user?._id} isSuperAdmin={isSuperAdmin} onVoid={setVoiding} />)}
			{voiding ? <VoidSheet expense={voiding} onClose={() => setVoiding(null)} /> : null}
		</View>
	);
}

function Floats({ month, canAllocate, canEdit, canDelete }: { month: { from: string; to: string }; canAllocate: boolean; canEdit: boolean; canDelete: boolean }) {
	const { colors } = useTheme();
	const { data, isLoading, isFetching, isError, error } = useGetFloatAllocationsQuery({ ...month, limit: 100 });
	const forbidden = (error as { status?: number })?.status === 403;
	useApiError(isError && !forbidden, error, "Couldn't load floats.");
	const [editing, setEditing] = useState<FloatAllocation | 'new' | null>(null);
	const [logFor, setLogFor] = useState<FloatAllocation | null>(null);
	const [open, setOpen] = useState<string | null>(null);
	return (
		<View style={{ gap: 12 }}>
			{canAllocate ? <Button title="Allocate float" onPress={() => setEditing('new')} /> : null}
			<Card style={{ opacity: isFetching ? 0.7 : 1 }}>
				{isLoading ? (
					<Skeleton style={{ height: 120, margin: 16 }} />
				) : (data?.data.length ?? 0) === 0 ? (
					<EmptyState icon={Wallet} title="No floats this month" message={canAllocate ? 'Allocate a float to give someone movement money for a period.' : 'HQ hasn’t allocated floats to your team for this month.'} />
				) : (
					data!.data.map((a, i) => (
						<View key={a.id} style={{ padding: 14, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
							<View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
								<View style={{ flex: 1 }}>
									<Text weight="semibold" size={14}>
										{a.staff.name}
									</Text>
									<Text tone="tertiary" size={12}>
										{[a.staff.positionLabel, a.businessUnit?.name ?? a.region?.name, `${shortDay(a.periodStart)} to ${shortDay(a.periodEnd)}`].filter(Boolean).join(' · ')}
									</Text>
								</View>
								<View style={{ alignItems: 'flex-end' }}>
									<Text weight="bold" size={14} style={{ color: a.remaining < 0 ? colors.error : colors.textPrimary }}>
										{formatNaira(a.remaining)} left
									</Text>
									<Text tone="tertiary" size={12}>
										{formatNaira(a.spent)} of {formatNaira(a.amount)}
									</Text>
								</View>
							</View>
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
								<Button title={open === a.id ? 'Hide' : `Expenses (${a.expenseCount})`} size="sm" variant="ghost" onPress={() => setOpen(open === a.id ? null : a.id)} />
								<Button title="Log expense" size="sm" variant="outline" onPress={() => setLogFor(a)} />
								{canEdit ? <Button title="Edit" size="sm" variant="outline" onPress={() => setEditing(a)} /> : null}
							</View>
							{open === a.id ? <AllocationExpenses allocationId={a.id} /> : null}
						</View>
					))
				)}
			</Card>
			{editing ? <AllocationSheet allocation={editing === 'new' ? undefined : editing} month={month} canDelete={canDelete} onClose={() => setEditing(null)} /> : null}
			{logFor ? <ExpenseSheet forStaff={{ id: logFor.staff.id, name: logFor.staff.name }} onClose={() => setLogFor(null)} /> : null}
		</View>
	);
}

const GROUPS: { value: FloatGroupBy; label: string }[] = [
	{ value: 'person', label: 'Person' },
	{ value: 'businessUnit', label: 'Business unit' },
	{ value: 'region', label: 'Region' },
];

function Report({ month }: { month: { from: string; to: string } }) {
	const { colors } = useTheme();
	const [groupBy, setGroupBy] = useState<FloatGroupBy>('person');
	const { data, isLoading, isFetching, isError, error } = useGetFloatReportQuery({ ...month, groupBy });
	const forbidden = (error as { status?: number })?.status === 403;
	useApiError(isError && !forbidden, error, "Couldn't load the float report.");
	if (isLoading || !data) return <Skeleton style={{ height: 200 }} />;
	const t = data.totals;
	return (
		<View style={{ gap: 14, opacity: isFetching ? 0.7 : 1 }}>
			<StatGrid>
				<Stat label="Allocated" value={formatNaira(t.allocated)} />
				<Stat label="Spent" value={formatNaira(t.spent)} />
				<Stat label="Remaining" value={formatNaira(t.remaining)} tone={t.remaining < 0 ? 'warn' : undefined} />
				<Stat label={`Per verified visit (${t.verifiedVisits})`} value={t.costPerVerifiedVisit == null ? '—' : formatNaira(t.costPerVerifiedVisit)} />
			</StatGrid>
			<Segmented label="Group by" options={GROUPS} value={groupBy} onChange={setGroupBy} size="sm" />
			<Card>
				{data.data.length === 0 ? (
					<Text tone="tertiary" size={13} style={{ padding: 16 }}>
						No floats in this month.
					</Text>
				) : (
					data.data.map((r, i) => (
						<View key={r.id ?? r.name} style={{ padding: 12, gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
							<Text weight="medium" size={14}>
								{r.name}
							</Text>
							<Text tone="tertiary" size={12}>
								{[r.detail, groupBy !== 'person' ? `${r.people} ${r.people === 1 ? 'person' : 'people'}` : null].filter(Boolean).join(' · ')}
							</Text>
							<Text tone="secondary" size={13}>
								Spent {formatNaira(r.spent)}
								{r.usedPct != null ? ` (${r.usedPct}%)` : ''} · Left {formatNaira(r.remaining)} · Visits {r.verifiedVisits}/{r.visits}
							</Text>
						</View>
					))
				)}
			</Card>
			<Text tone="tertiary" size={12}>
				Each float counts in full for the months it covers: its whole amount, everything spent from it, and the person&apos;s visits over its period. Only check-ins within the customer&apos;s radius count as verified.
			</Text>
		</View>
	);
}

/** Float (web: app/sales/float): daily km claims, approvals and payouts, budget float, allocations and report. */
export default function FloatScreen() {
	const { isAdmin, isSuperAdmin } = usePrivilege();
	const me = useGetMyStaffQuery(undefined, { skip: isSuperAdmin }).data?.data;
	const can = useCan('float');
	const manager = can.view && (isAdmin || isSuperAdmin || LINE_MANAGER_POSITIONS.includes(me?.profile?.position ?? ''));
	const hasOwn = !isSuperAdmin && Boolean(me?.profile);
	const tabs: { value: Tab; label: string }[] = [
		{ value: 'daily', label: 'Daily Float (KM Claim)' },
		...(manager ? [{ value: 'approvals' as Tab, label: 'Approvals & Payouts' }] : []),
		...(hasOwn ? [{ value: 'mine' as Tab, label: 'My Budget Float' }] : []),
		...(manager ? [{ value: 'floats' as Tab, label: 'Allocations' }, { value: 'report' as Tab, label: 'Report' }] : []),
	];
	const [tab, setTab] = useState<Tab | null>(null);
	const active = tab && tabs.some((t) => t.value === tab) ? tab : (tabs[0]?.value ?? 'daily');
	const [month, setMonth] = useState(() => monthRange(lagosToday()));
	return (
		<Page>
			<PageHeading title="Float" subtitle="Movement money for field tasks: automated kilometer calculations (₦/km), daily claims, and hierarchical approvals." />
			<View style={{ gap: 16 }}>
				{tabs.length > 1 ? <Segmented label="Float view" options={tabs} value={active} onChange={setTab} /> : null}
				{active === 'daily' ? (
					<MyDailyFloat />
				) : active === 'approvals' ? (
					<DailyFloatApprovals isSuperAdmin={isSuperAdmin} />
				) : active === 'mine' ? (
					<MyFloat />
				) : (
					<>
						<View style={{ alignItems: 'center' }}>
							<PeriodStepper label={monthLabel(month.from)} onPrev={() => setMonth(shiftMonth(month.from, -1))} onNext={() => setMonth(shiftMonth(month.from, 1))} />
						</View>
						{active === 'report' ? <Report month={month} /> : <Floats month={month} canAllocate={can.create} canEdit={can.edit} canDelete={can.delete} />}
					</>
				)}
			</View>
		</Page>
	);
}
