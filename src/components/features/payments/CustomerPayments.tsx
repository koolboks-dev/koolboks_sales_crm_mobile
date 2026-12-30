import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { FileText, Plus } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useCan } from '@/contexts/PrivilegeContext';
import { orgErrorMessage } from '@/store/services/orgApi';
import { resolveLink } from '@/store/services/salesResourcesApi';
import { useAddCustomerPaymentMutation, useAddReceiptsMutation, useGetCustomerPaymentsQuery, useLazyGetReceiptLinkQuery, type Collection, type ReceiptRef } from '@/store/services/scorecardsApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { formatNaira, shortDay } from '@/utils/fieldActivity';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import DatePicker from '@/components/ui/DatePicker';
import { ReceiptPicker } from '@/components/features/activity/LogParts';

// The web's components/features/payments: CustomerPayments, ReceiptLinks.

const HOW: Record<Collection['source'], string> = { visit: 'On a visit or call', customer: 'Recorded here', manual: 'Recorded in Collections', import: 'From a sheet' };

/** A payment's receipts; each opens through a short-lived private link. */
export function ReceiptLinks({ payment }: { payment: Pick<Collection, 'id' | 'receipts'> }) {
	const { colors } = useTheme();
	const [getLink] = useLazyGetReceiptLinkQuery();
	if (!payment.receipts?.length) return null;
	const open = async (index: number) => {
		try {
			const link = (await getLink({ id: payment.id, index }).unwrap()).data;
			await Linking.openURL(resolveLink(link));
		} catch {
			toastError("Couldn't open the receipt. Try again.");
		}
	};
	return (
		<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
			{payment.receipts.map((r) => (
				<Pressable key={r.index} onPress={() => void open(r.index)} accessibilityRole="button" accessibilityLabel={`Open ${r.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: colors.border }}>
					<FileText size={12} color={colors.textSecondary} />
					<Text size={11} numberOfLines={1} style={{ maxWidth: 120 }}>
						{r.name}
					</Text>
				</Pressable>
			))}
		</View>
	);
}

function RecordPayment({ customerId, onClose }: { customerId: string; onClose: () => void }) {
	const [amount, setAmount] = useState('');
	const [paidOn, setPaidOn] = useState(lagosToday());
	const [reference, setReference] = useState('');
	const [note, setNote] = useState('');
	const [receipts, setReceipts] = useState<ReceiptRef[]>([]);
	const [error, setError] = useState<string>();
	const [save, { isLoading }] = useAddCustomerPaymentMutation();
	const submit = async () => {
		const n = Number(amount.replace(/[₦,\s]/g, ''));
		if (!(n > 0)) return setError('Enter the amount paid, in naira');
		try {
			await save({ customerId, amount: n, paidOn, reference: reference.trim() || undefined, note: note.trim() || undefined, receipts }).unwrap();
			toastSuccess(`Payment of ${formatNaira(n)} recorded`);
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't record the payment"));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Record a payment">
			<View style={{ padding: 16, gap: 16 }}>
				<Input label="Amount paid (₦)" required keyboardType="numeric" value={amount} onChangeText={(v) => (setAmount(v), setError(undefined))} error={error} />
				<DatePicker label="Paid on" value={paidOn} max={lagosToday()} onChange={(v) => v && setPaidOn(v)} required />
				<Input label="Reference (optional)" value={reference} onChangeText={setReference} placeholder="Transaction or receipt number" />
				<Input label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. Second instalment" />
				<ReceiptPicker value={receipts} onChange={setReceipts} hint="A photo of the receipt or transfer. You can also add it later." />
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<Button title="Cancel" variant="outline" style={{ flex: 1 }} disabled={isLoading} onPress={onClose} />
					<Button title={isLoading ? 'Saving…' : 'Save payment'} style={{ flex: 1 }} loading={isLoading} onPress={submit} />
				</View>
			</View>
		</Sheet>
	);
}

function AddReceipt({ payment, onClose }: { payment: Collection; onClose: () => void }) {
	const [receipts, setReceipts] = useState<ReceiptRef[]>([]);
	const [save, { isLoading }] = useAddReceiptsMutation();
	const submit = async () => {
		if (!receipts.length) return toastError('Add the receipt first');
		try {
			await save({ id: payment.id, receipts }).unwrap();
			toastSuccess('Receipt added');
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't add the receipt"));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Receipt for ${formatNaira(payment.amount)}`}>
			<View style={{ padding: 16, gap: 16 }}>
				<ReceiptPicker value={receipts} onChange={setReceipts} />
				<Button title={isLoading ? 'Saving…' : 'Add receipt'} loading={isLoading} onPress={submit} />
			</View>
		</Sheet>
	);
}

/**
 * A customer's payments, each with its receipts, and the totals. Their agent,
 * or anyone with Collections → Create, records one; the payment's agent (or
 * Collections → Edit) adds a receipt that came later.
 */
export default function CustomerPayments({ customerId, assignedAgentId }: { customerId: string; assignedAgentId?: string | null }) {
	const { colors } = useTheme();
	const { user } = useAuth();
	const me = String(user?._id || user?.id || '');
	const can = useCan('collections');
	const mayRecord = can.create || (Boolean(assignedAgentId) && assignedAgentId === me);
	const { data, isLoading } = useGetCustomerPaymentsQuery(customerId);
	const [adding, setAdding] = useState(false);
	const [receiptFor, setReceiptFor] = useState<Collection | null>(null);
	const items = data?.data.items ?? [];
	const s = data?.data.summary;
	return (
		<View style={{ gap: 12 }}>
			{s && s.payments > 0 ? (
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
					{[
						['Total paid', formatNaira(s.totalPaid)],
						['Payments', String(s.payments)],
						['First payment', s.firstPaidOn ? shortDay(s.firstPaidOn) : '—'],
						['Latest payment', s.lastPaidOn ? shortDay(s.lastPaidOn) : '—'],
					].map(([k, v]) => (
						<View key={k} style={{ width: '50%' }}>
							<Text tone="tertiary" size={11}>
								{k}
							</Text>
							<Text weight="semibold" size={14}>
								{v}
							</Text>
						</View>
					))}
				</View>
			) : null}
			{isLoading ? (
				<Text tone="tertiary" size={13}>
					Loading…
				</Text>
			) : items.length === 0 ? (
				<Text tone="tertiary" size={13}>
					No payments recorded yet.
				</Text>
			) : (
				items.map((p) => (
					<View key={p.id} style={{ gap: 6, padding: 10, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border }}>
						<Text size={14}>
							<Text weight="bold" style={{ textDecorationLine: p.voided ? 'line-through' : 'none' }}>
								{formatNaira(p.amount)}
							</Text>{' '}
							· {shortDay(p.paidOn)}
							{p.reference ? ` · Ref ${p.reference}` : ''}
						</Text>
						<Text tone="secondary" size={12}>
							{[p.agent.name, HOW[p.source], p.createdByName && p.createdByName !== p.agent.name ? `by ${p.createdByName}` : null, p.note, p.voided ? `Voided: ${p.voided.reason}` : null, !p.voided && !p.receipts.length ? 'No receipt yet' : null].filter(Boolean).join(' · ')}
						</Text>
						<ReceiptLinks payment={p} />
						{!p.voided && p.receipts.length < 5 && (p.agent.id === me || can.edit) ? (
							<Pressable onPress={() => setReceiptFor(p)} accessibilityRole="button">
								<Text tone="orange" weight="medium" size={12}>
									{p.receipts.length ? 'Add receipt' : 'Attach receipt'}
								</Text>
							</Pressable>
						) : null}
					</View>
				))
			)}
			{mayRecord ? <Button title="Record a payment" variant="outline" icon={<Plus size={16} color={colors.textPrimary} />} onPress={() => setAdding(true)} /> : null}
			{adding ? <RecordPayment customerId={customerId} onClose={() => setAdding(false)} /> : null}
			{receiptFor ? <AddReceipt payment={receiptFor} onClose={() => setReceiptFor(null)} /> : null}
		</View>
	);
}
