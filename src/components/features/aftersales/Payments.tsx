import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Check, Pencil, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react-native';
import { useGetAfterSalesOptionsQuery } from '@/store/services/aftersalesApi';
import { useCreatePaymentMutation, useDeletePaymentMutation, useGetMyPaymentsQuery, useUpdatePaymentMutation, type DeskJob, type EngineerPayment, type PaymentFilters, type PaymentStatus } from '@/store/services/aftersalesPaymentsApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { SearchBox, Segmented, Select, Tag, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Input from '@/components/ui/Input';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { naira, when } from './AfterSalesUi';

// Engineer payments' shared pieces (web: PaymentUi, PaymentMoreFilters, the page's AmountModal and PaymentCard, MyPayments).

/** A headline figure (web: PaymentUi's Figure). */
export function Figure({ label, value, tone }: { label: string; value: string; tone?: 'paid' | 'unpaid' }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexBasis: '48%', flexGrow: 1, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 4 }}>
			<Text tone="tertiary" size={12}>
				{label}
			</Text>
			<Text size={20} weight="semibold" style={{ color: tone === 'paid' ? colors.success : tone === 'unpaid' ? colors.warning : colors.textPrimary }}>
				{value}
			</Text>
		</View>
	);
}

export const PaymentStatusTag = ({ status, label }: { status: PaymentStatus; label: string }) => <Tag text={label} tone={status === 'paid' ? 'success' : 'warn'} />;

/** The payment filters beyond status, engineer and RMC ('' = any). */
export interface PaymentMoreValues {
	from: string;
	to: string;
	paidFrom: string;
	paidTo: string;
	minAmount: string;
	maxAmount: string;
	joined: '' | 'yes' | 'no';
	taskType: string;
	region: string;
}
export const NO_PAYMENT_FILTERS: PaymentMoreValues = { from: '', to: '', paidFrom: '', paidTo: '', minAmount: '', maxAmount: '', joined: '', taskType: '', region: '' };
export const paymentFiltersOn = (f: PaymentMoreValues) => Object.values(f).some(Boolean);
export const paymentQuery = (f: PaymentMoreValues): Partial<PaymentFilters> => {
	const amount = (v: string) => {
		const n = Number(v.replace(/[,\s₦]/g, ''));
		return v.trim() && Number.isFinite(n) && n >= 0 ? n : undefined;
	};
	return {
		from: f.from || undefined,
		to: f.to || undefined,
		paidFrom: f.paidFrom || undefined,
		paidTo: f.paidTo || undefined,
		minAmount: amount(f.minAmount),
		maxAmount: amount(f.maxAmount),
		joined: f.joined || undefined,
		taskType: f.taskType || undefined,
		region: f.region || undefined,
	};
};

/** Filter payments by the day set and paid, the amount, one job or joined, and the tasks' task type and region. */
export function PaymentMoreFilters({ value, onChange }: { value: PaymentMoreValues; onChange: (next: PaymentMoreValues) => void }) {
	const options = useGetAfterSalesOptionsQuery().data?.data;
	const set = (patch: Partial<PaymentMoreValues>) => onChange({ ...value, ...patch });
	const pair = (a: React.ReactNode, b: React.ReactNode) => (
		<View style={{ flexDirection: 'row', gap: 10 }}>
			<View style={{ flex: 1 }}>{a}</View>
			<View style={{ flex: 1 }}>{b}</View>
		</View>
	);
	return (
		<View style={{ gap: 12 }}>
			{pair(<DatePicker label="Date set, from" value={value.from} max={value.to || undefined} onChange={(v) => set({ from: v ?? '' })} />, <DatePicker label="to" value={value.to} min={value.from || undefined} onChange={(v) => set({ to: v ?? '' })} />)}
			{pair(<DatePicker label="Date paid, from" value={value.paidFrom} max={value.paidTo || undefined} onChange={(v) => set({ paidFrom: v ?? '' })} />, <DatePicker label="to" value={value.paidTo} min={value.paidFrom || undefined} onChange={(v) => set({ paidTo: v ?? '' })} />)}
			{pair(<Input label="Amount from (₦)" keyboardType="decimal-pad" placeholder="Any" value={value.minAmount} onChangeText={(v) => set({ minAmount: v })} />, <Input label="Amount to (₦)" keyboardType="decimal-pad" placeholder="Any" value={value.maxAmount} onChangeText={(v) => set({ maxAmount: v })} />)}
			<Select
				label="Jobs"
				value={value.joined}
				onChange={(v) => set({ joined: v as PaymentMoreValues['joined'] })}
				options={[
					{ value: '', label: 'One job or joined' },
					{ value: 'no', label: 'One job' },
					{ value: 'yes', label: 'Several jobs joined' },
				]}
			/>
			<Select label="Task type" value={value.taskType} onChange={(v) => set({ taskType: v })} options={[{ value: '', label: 'Every task type' }, ...(options?.taskTypes ?? []).map((t) => ({ value: t, label: t }))]} />
			<Select label="Region" value={value.region} onChange={(v) => set({ region: v })} options={[{ value: '', label: 'Every region' }, ...(options?.regions ?? []).map((r) => ({ value: r, label: r }))]} />
		</View>
	);
}

/** Set (or change) the amount for one job, or several of one engineer's jobs joined. */
export function AmountSheet({ jobs, payment, onClose, onSaved }: { jobs: DeskJob[]; payment?: EngineerPayment; onClose: () => void; onSaved?: () => void }) {
	const { colors } = useTheme();
	const [amount, setAmount] = useState(payment ? String(payment.amount) : '');
	const [note, setNote] = useState(payment?.note ?? '');
	const [create, creating] = useCreatePaymentMutation();
	const [update, updating] = useUpdatePaymentMutation();
	const engineer = payment?.engineer.name ?? jobs[0]?.engineer.name ?? 'the engineer';
	const lines = payment ? payment.jobs.map((j) => ({ id: j.id, jobNumber: j.jobNumber, contactName: j.contactName, statusLabel: j.statusLabel })) : jobs;
	const value = Number(amount.replace(/,/g, ''));
	const save = async () => {
		if (!(value > 0)) return toastError('Enter an amount above 0');
		try {
			if (payment) await update({ id: payment.id, amount: value, note: note.trim() || null }).unwrap();
			else await create({ jobIds: jobs.map((j) => j.id), amount: value, note: note.trim() || undefined }).unwrap();
			toastSuccess(payment ? 'Amount changed' : `${naira(value)} set for ${engineer}. They've been told.`);
			onSaved?.();
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e, "The amount couldn't be saved."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={payment ? 'Change the amount' : lines.length > 1 ? `Set one amount for ${lines.length} jobs` : 'Set the amount'}>
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					For <Text weight="semibold">{engineer}</Text>
					{lines.length > 1 ? ': one sum for these jobs together.' : '.'}
				</Text>
				<View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10 }}>
					{lines.map((j, i) => (
						<View key={j.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
							<Text size={13} style={{ flex: 1 }} numberOfLines={1}>
								<Text weight="semibold" size={13}>
									{j.jobNumber}
								</Text>{' '}
								{j.contactName ?? ''}
							</Text>
							<Text tone="tertiary" size={12}>
								{j.statusLabel}
							</Text>
						</View>
					))}
				</View>
				<Input label="Amount (₦)" required keyboardType="decimal-pad" value={amount} onChangeText={setAmount} placeholder="e.g. 15000" />
				<TextArea label="Note (optional)" rows={2} max={1000} value={note} onChangeText={setNote} placeholder="e.g. Two repairs in Ikeja, transport included" />
				<Button title={payment ? 'Save' : `Set ${value > 0 ? naira(value) : 'amount'}`} onPress={() => void save()} loading={creating.isLoading || updating.isLoading} />
			</View>
		</Sheet>
	);
}

/** One amount: the engineer, the jobs it covers, and Mark paid / Change amount / Remove. */
export function PaymentCard({ p, list, highlight }: { p: EngineerPayment; list: { canEdit?: boolean; canCreate?: boolean; canDelete?: boolean; seeAll?: boolean }; highlight?: boolean }) {
	const { colors } = useTheme();
	const [update, updating] = useUpdatePaymentMutation();
	const [remove, removing] = useDeletePaymentMutation();
	const [editing, setEditing] = useState(false);
	const mark = async (status: PaymentStatus) => {
		try {
			await update({ id: p.id, status }).unwrap();
			toastSuccess(status === 'paid' ? `Marked paid. ${p.engineer.name} has been told.` : 'Marked not paid');
		} catch (e) {
			toastError(apiErrorMessage(e, "That couldn't be saved."));
		}
	};
	const drop = () =>
		Alert.alert(`Remove ${naira(p.amount)} for ${p.engineer.name}?`, `${p.jobs.map((j) => j.jobNumber).join(', ')} can get a new amount afterwards.`, [
			{ text: 'Keep', style: 'cancel' },
			{
				text: 'Remove',
				style: 'destructive',
				onPress: () =>
					void remove(p.id)
						.unwrap()
						.then(() => toastSuccess('Amount removed'))
						.catch((e: unknown) => toastError(apiErrorMessage(e, "That couldn't be removed."))),
			},
		]);
	return (
		<View style={{ padding: 14, gap: 10, borderRadius: 12, borderWidth: 1, borderColor: highlight ? colors.brandOrange : colors.border, backgroundColor: colors.surface }}>
			<View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
				<View style={{ flex: 1 }}>
					<Text weight="semibold" size={15}>
						{p.engineer.name}
					</Text>
					<Text tone="tertiary" size={12}>
						{list.seeAll && p.rmc ? `RMC ${p.rmc.name} · ` : ''}set by {p.createdBy.name}, {when(p.createdAt)}
					</Text>
				</View>
				<View style={{ alignItems: 'flex-end', gap: 4 }}>
					<Text size={18} weight="semibold">
						{naira(p.amount)}
					</Text>
					<PaymentStatusTag status={p.status} label={p.statusLabel} />
				</View>
			</View>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
				{p.jobs.map((j) => (
					<Text key={j.id} size={12} onPress={() => router.push(`/aftersales/job/${j.id}` as Href)} style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
						<Text size={12} weight="semibold" style={{ color: colors.brandOrangeText }}>
							{j.jobNumber}
						</Text>
						{j.contactName ? ` ${j.contactName}` : ''}
					</Text>
				))}
			</View>
			{p.note ? (
				<Text tone="secondary" size={13}>
					{p.note}
				</Text>
			) : null}
			{p.status === 'paid' && p.paidBy ? (
				<Text tone="tertiary" size={12}>
					Marked paid by {p.paidBy.name}, {when(p.paidAt)}
				</Text>
			) : null}
			{list.canEdit || list.canCreate || list.canDelete ? (
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{list.canEdit ? (
						p.status === 'unpaid' ? (
							<Button title="Mark paid" size="sm" icon={<Check size={14} color="#fff" />} loading={updating.isLoading} onPress={() => void mark('paid')} />
						) : (
							<Button title="Mark not paid" size="sm" variant="outline" icon={<RotateCcw size={14} color={colors.textPrimary} />} loading={updating.isLoading} onPress={() => void mark('unpaid')} />
						)
					) : null}
					{list.canEdit && p.status === 'unpaid' ? <Button title="Change amount" size="sm" variant="outline" icon={<Pencil size={14} color={colors.textPrimary} />} onPress={() => setEditing(true)} /> : null}
					{(list.canCreate || list.canDelete) && p.status === 'unpaid' ? <Button title="Remove" size="sm" variant="ghost" icon={<Trash2 size={14} color={colors.error} />} loading={removing.isLoading} onPress={drop} /> : null}
				</View>
			) : null}
			{editing ? <AmountSheet jobs={[]} payment={p} onClose={() => setEditing(false)} /> : null}
		</View>
	);
}

/**
 * My jobs → My payments (web: MyPayments): the amounts RMCs set for the engineer's jobs, what's paid and
 * what isn't, filtered by status, search and More filters. Only their own. Hidden until they have one.
 */
export function MyPayments({ focus = false }: { focus?: boolean }) {
	const { colors } = useTheme();
	const [all, setAll] = useState(false);
	const [status, setStatus] = useState<PaymentStatus | 'all'>('all');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [filtering, setFiltering] = useState(false);
	const [more, setMore] = useState<PaymentMoreValues>(NO_PAYMENT_FILTERS);
	useEffect(() => {
		const t = setTimeout(() => setQuery(search.trim()), 300);
		return () => clearTimeout(t);
	}, [search]);
	const filtersOn = Boolean(status !== 'all' || query || paymentFiltersOn(more));
	const mine = useGetMyPaymentsQuery({ status: status === 'all' ? undefined : status, search: query || undefined, ...paymentQuery(more), limit: all || filtersOn ? 200 : 5 }, { pollingInterval: 120_000 });
	const any = useGetMyPaymentsQuery({ limit: 1 });
	const rows = mine.data?.data ?? [];
	const totals = any.data?.totals;
	const shownTotal = mine.data?.totals.count ?? 0;
	if (!totals?.count) return null;
	return (
		<View accessibilityLabel="My payments" style={{ padding: 14, gap: 12, borderRadius: 12, borderWidth: 1, borderColor: focus ? colors.brandOrange : colors.border, backgroundColor: colors.surface }}>
			<View>
				<Text weight="semibold" size={16}>
					My payments
				</Text>
				<Text tone="secondary" size={13}>
					What your RMC set for your jobs.
				</Text>
			</View>
			<View style={{ flexDirection: 'row', gap: 10 }}>
				<Figure label={`Not paid (${totals.unpaidCount})`} value={naira(totals.unpaid)} tone="unpaid" />
				<Figure label={`Paid (${totals.paidCount})`} value={naira(totals.paid)} tone="paid" />
			</View>
			<SearchBox value={search} onChangeText={setSearch} placeholder="Job number, customer or RMC" />
			<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
				<Segmented
					label="Status"
					size="sm"
					value={status}
					onChange={setStatus}
					options={[
						{ value: 'all', label: 'All' },
						{ value: 'unpaid', label: 'Not paid' },
						{ value: 'paid', label: 'Paid' },
					]}
				/>
				<Button title={filtering ? 'Fewer filters' : 'More filters'} size="sm" variant="outline" icon={<SlidersHorizontal size={14} color={colors.textPrimary} />} onPress={() => setFiltering((x) => !x)} />
			</View>
			{filtering ? <PaymentMoreFilters value={more} onChange={setMore} /> : null}
			{filtersOn ? <Button title="Clear filters" size="sm" variant="ghost" onPress={() => (setStatus('all'), setSearch(''), setMore(NO_PAYMENT_FILTERS))} /> : null}
			{mine.isLoading ? (
				<Skeleton style={{ height: 100 }} />
			) : rows.length === 0 ? (
				<Text tone="tertiary" size={13}>
					Nothing matches these filters.
				</Text>
			) : (
				rows.map((p) => <PaymentCard key={p.id} p={p} list={{}} />)
			)}
			{!filtersOn && (all || shownTotal > rows.length) ? <Button title={all ? 'Show fewer' : `Show all ${shownTotal}`} size="sm" variant="outline" onPress={() => setAll((x) => !x)} /> : null}
		</View>
	);
}
