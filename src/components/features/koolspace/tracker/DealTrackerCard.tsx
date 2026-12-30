import React, { useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { FileText, Image as ImageIcon, Trash2, Upload } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { orgErrorMessage } from '@/store/services/orgApi';
import { STATUS_LABEL, useGetTrackerForDealQuery, useLazyGetTrackerReceiptLinkQuery, useRemoveTrackerReceiptMutation, useUploadTrackerReceiptMutation, type TrackerPayment, type TrackerStatus } from '@/store/services/koolspaceTrackerApi';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { Card, Tag, type TagTone } from '@/components/ui/kit';
import Text from '@/components/ui/Text';
import ImagePreview, { type PreviewImage } from '@/components/ui/ImagePreview';

// The web's koolspace/tracker DealTrackerCard and TrackerUi Receipts: a KoolSpace deal's Payment
// Tracker (invoices, payments, what's owed and the next payment), and each payment's receipts.

export const money = (n: number | null | undefined) => (n == null ? '—' : `₦${Math.round(Number(n) || 0).toLocaleString('en-NG')}`);
export const day = (d: string | null | undefined) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const TONE: Record<TrackerStatus, TagTone | undefined> = { paid: 'ok', part_payment: 'warn', overdue: 'error', not_due: undefined };
const TINT: Record<TrackerStatus, string> = { paid: 'rgba(27,175,122,0.06)', part_payment: 'rgba(237,161,0,0.07)', overdue: 'rgba(227,73,72,0.07)', not_due: 'transparent' };

/** A payment's receipts: open one, add a photo or PDF, take one off. */
export function Receipts({ payment, canEdit, compact = false }: { payment: TrackerPayment; canEdit: boolean; compact?: boolean }) {
	const { colors } = useTheme();
	const [getLink] = useLazyGetTrackerReceiptLinkQuery();
	const [upload, uploading] = useUploadTrackerReceiptMutation();
	const [remove] = useRemoveTrackerReceiptMutation();
	const [opening, setOpening] = useState<number | null>(null);
	const [preview, setPreview] = useState<{ images: PreviewImage[]; at: number } | null>(null);
	/** A picture opens in the preview with the payment's other pictures (Previous / Next); a PDF in the phone's viewer. */
	const open = async (index: number) => {
		setOpening(index);
		try {
			const tapped = payment.receipts.find((r) => r.index === index);
			if (tapped?.contentType.startsWith('image/')) {
				const pictures = payment.receipts.filter((r) => r.contentType.startsWith('image/'));
				const links = await Promise.all(pictures.map((r) => getLink({ id: payment.id, index: r.index }, true).unwrap()));
				setPreview({ images: links.map((l, i) => ({ url: l.data.url, label: pictures[i]!.name })), at: pictures.findIndex((r) => r.index === index) });
				return;
			}
			const r = await getLink({ id: payment.id, index }).unwrap();
			await Linking.openURL(r.data.url);
		} catch (e) {
			toastError(orgErrorMessage(e, 'The receipt didn’t open. Try again.'));
		} finally {
			setOpening(null);
		}
	};
	const add = async () => {
		const r = await DocumentPicker.getDocumentAsync({ type: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], copyToCacheDirectory: true });
		const a = r.canceled ? null : r.assets[0];
		if (!a) return;
		try {
			await upload({ id: payment.id, file: { uri: a.uri, name: a.name, type: a.mimeType ?? (a.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg') } as unknown as File }).unwrap();
			toastSuccess('Receipt added');
		} catch (e) {
			toastError(orgErrorMessage(e, 'The receipt wasn’t added. Try again.'));
		}
	};
	const drop = (index: number, name: string) =>
		Alert.alert('Remove this receipt?', name, [
			{ text: 'Keep', style: 'cancel' },
			{
				text: 'Remove',
				style: 'destructive',
				onPress: () =>
					void remove({ id: payment.id, index })
						.unwrap()
						.then(() => toastSuccess('Receipt removed'))
						.catch((e: unknown) => toastError(orgErrorMessage(e, 'Try again.'))),
			},
		]);
	const pill = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1 };
	return (
		<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
			{payment.receipts.map((r) => {
				const Icon = r.contentType === 'application/pdf' ? FileText : ImageIcon;
				return (
					<View key={r.index} style={[pill, { borderColor: colors.border, backgroundColor: colors.background }]}>
						<Pressable onPress={() => void open(r.index)} onLongPress={canEdit ? () => drop(r.index, r.name) : undefined} disabled={opening === r.index} accessibilityRole="link" accessibilityLabel={`Open ${r.name}`} accessibilityHint={canEdit ? 'Long-press to remove it' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, opacity: opening === r.index ? 0.5 : 1 }}>
							<Icon size={13} color={colors.brandOrangeText} />
							<Text size={12} style={{ color: colors.brandOrangeText }}>
								{compact ? `Receipt ${r.index + 1}` : r.name.slice(0, 24)}
							</Text>
						</Pressable>
						{canEdit && !compact ? (
							<Pressable onPress={() => drop(r.index, r.name)} accessibilityLabel={`Remove ${r.name}`} hitSlop={6}>
								<Trash2 size={13} color={colors.textTertiary} />
							</Pressable>
						) : null}
					</View>
				);
			})}
			{canEdit ? (
				<Pressable onPress={() => void add()} disabled={uploading.isLoading} accessibilityRole="button" style={[pill, { borderStyle: 'dashed', borderColor: colors.brandOrange, opacity: uploading.isLoading ? 0.5 : 1 }]}>
					<Upload size={13} color={colors.brandOrangeText} />
					<Text size={12} style={{ color: colors.brandOrangeText }}>
						{uploading.isLoading ? 'Uploading…' : payment.receipts.length ? 'Add' : 'Upload receipt'}
					</Text>
				</Pressable>
			) : null}
			{!canEdit && !payment.receipts.length ? <Text tone="tertiary">—</Text> : null}
			<ImagePreview images={preview?.images ?? []} index={preview ? preview.at : null} onClose={() => setPreview(null)} />
		</View>
	);
}

/** A KoolSpace deal's Payment Tracker, for anyone who sees the deal; receipts only for the tracker's people. Only when the customer is linked to this deal. */
export default function DealTrackerCard({ dealId }: { dealId: string }) {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const can = canAccess('ksPaymentTracker', 'view');
	const t = useGetTrackerForDealQuery(dealId).data?.data;
	if (!t) return null;
	const c = t.customer;
	const facts: [string, string, string | undefined][] = [
		['Invoiced', money(c.invoiced), undefined],
		['Paid', money(c.received), '#15803d'],
		['Outstanding', money(c.outstanding), c.outstanding ? colors.error : undefined],
		['Next payment', c.nextPayment ? `${money(c.nextPayment.amount)} · ${day(c.nextPayment.dueDate)}` : 'All paid', c.nextPayment?.status === 'overdue' ? colors.error : undefined],
	];
	return (
		<Card title="Payment Tracker">
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: 14, rowGap: 10 }}>
				{facts.map(([k, v, color]) => (
					<View key={k} style={{ width: '50%' }}>
						<Text tone="tertiary" size={12}>
							{k}
						</Text>
						<Text weight="semibold" size={15} style={color ? { color } : undefined}>
							{v}
						</Text>
					</View>
				))}
			</View>
			{t.invoices.map((i) => (
				<View key={i.id} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: TINT[i.status] }}>
					<Text weight="semibold" size={13}>
						Invoice {i.invoiceNo ?? '—'}
					</Text>
					<Text tone="secondary" size={13}>
						{day(i.invoiceDate)}
					</Text>
					<Text size={13}>{money(i.amount)}</Text>
					<View style={{ marginLeft: 'auto' }}>
						<Tag text={STATUS_LABEL[i.status]} tone={TONE[i.status]} />
					</View>
				</View>
			))}
			{t.payments.slice(0, 6).map((p) => (
				<View key={p.id} style={{ gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
					<Text size={13}>
						<Text weight="semibold" size={13} style={{ color: '#15803d' }}>
							{money(p.amount)}
						</Text>
						<Text tone="secondary" size={13}>{` paid ${day(p.receivedOn)} · ${p.method ?? '—'}`}</Text>
					</Text>
					{can ? <Receipts payment={p} canEdit={canAccess('ksPaymentTracker', 'edit')} compact /> : null}
				</View>
			))}
		</Card>
	);
}
