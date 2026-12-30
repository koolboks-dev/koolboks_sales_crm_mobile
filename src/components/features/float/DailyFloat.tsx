// The daily float (kilometre claims) and its approvals, shared by Sales and After Sales (web:
// components/features/float/DailyFloatComponents.tsx): the same steps, each department its own rate and approvers.

import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { Paperclip, RefreshCw, Wallet } from 'lucide-react-native';
import { orgErrorMessage } from '@/store/services/orgApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import {
	useActionDailyFloatClaimMutation,
	useCalculateDailyFloatQuery,
	useGetDailyFloatClaimsQuery,
	useGetDailyFloatStatsQuery,
	useGetFloatSettingsQuery,
	useSubmitDailyFloatClaimMutation,
	useUpdateFloatSettingsMutation,
	useUploadClaimDocumentMutation,
	type DailyFloatClaim,
	type DailyFloatClaimStatus,
	type DailyFloatStep,
	type FloatDepartment,
} from '@/store/services/floatApi';
import { formatNaira, shortDay } from '@/utils/fieldActivity';
import { isOtherChoice } from '@/utils/otherChoice';
import { pickPhoto, takePhoto, type PhonePhoto } from '@/lib/upload';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import { Card, EmptyState, Select, Stat, StatGrid, TextArea } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import DatePicker from '@/components/ui/DatePicker';

const asFile = (p: PhonePhoto) => ({ uri: p.uri, name: p.name, type: p.type }) as unknown as File;
const pick = async (): Promise<PhonePhoto | null> => {
	const p = await takePhoto();
	if (p === 'denied') {
		toastError('Camera access unavailable or denied. Please grant camera permission.');
		return pickPhoto();
	}
	return p;
};

const NIGERIAN_BANKS = ['Access Bank', 'Zenith Bank', 'Guaranty Trust Bank (GTBank)', 'First Bank of Nigeria', 'United Bank for Africa (UBA)', 'Fidelity Bank', 'Stanbic IBTC Bank', 'First City Monument Bank (FCMB)', 'Sterling Bank', 'Union Bank', 'Polaris Bank', 'Wema Bank / ALAT', 'Ecobank Nigeria', 'Keystone Bank', 'Jaiz Bank', 'OPay', 'PalmPay', 'Kuda Microfinance Bank', 'Moniepoint MFB', 'Other Bank'].map((b) => ({ value: b, label: b }));
const STATUS: Record<DailyFloatClaimStatus, { label: string; color: string }> = {
	pending_buh: { label: 'Pending BUH', color: '#b45309' },
	pending_nsm: { label: 'Pending NSM', color: '#7e22ce' },
	pending_reconcile: { label: 'Pending Reconcile', color: '#1d4ed8' },
	approved_for_payment: { label: 'Ready for Payment', color: '#0f766e' },
	paid: { label: 'Paid', color: '#047857' },
	rejected: { label: 'Rejected', color: '#b91c1c' },
};

/** The button for the step the signed-in person may take (web: DailyFloatComponents STEP_LABEL). */
const STEP_LABEL: Record<DailyFloatStep, string> = { buh_approve: 'Approve', nsm_approve: 'Final approval', reconcile: 'Reconcile', pay: 'Mark paid' };

function StatusBadge({ status }: { status: DailyFloatClaimStatus }) {
	const c = STATUS[status] ?? { label: status, color: '#6b7280' };
	return (
		<View style={{ alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999, borderWidth: 1, borderColor: c.color }}>
			<Text weight="semibold" size={11} style={{ color: c.color, lineHeight: 15 }}>
				{c.label}
			</Text>
		</View>
	);
}

/** A claim's route, bank details and approvals (web: ClaimDetailModal). */
function ClaimSheet({ claim, onClose, onAction }: { claim: DailyFloatClaim; onClose: () => void; onAction?: (c: DailyFloatClaim, t: 'approve' | 'reject' | 'pay') => void }) {
	const { colors } = useTheme();
	const steps = [
		['BUH', claim.approvals.buh],
		['NSM', claim.approvals.nsm],
		['Reconciled', claim.approvals.reconciliation],
	] as const;
	const open = !['paid', 'rejected'].includes(claim.status);
	return (
		<Sheet visible onClose={onClose} title={`${claim.staff.name} · ${shortDay(claim.claimDate)}`} maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<StatusBadge status={claim.status} />
				<StatGrid>
					<Stat label="Distance" value={`${claim.kilometers} km`} />
					<Stat label="Amount" value={formatNaira(claim.claimedAmount ?? claim.calculatedAmount)} hint={`${formatNaira(claim.ratePerKm)} per km`} />
				</StatGrid>
				<Text weight="semibold" size={14}>
					Route ({claim.visitCount} visit{claim.visitCount === 1 ? '' : 's'})
				</Text>
				{claim.locationsVisited.map((l, i) => (
					<View key={l.id ?? i} style={{ flexDirection: 'row', gap: 10 }}>
						<View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.brandOrangeSoft, alignItems: 'center', justifyContent: 'center' }}>
							<Text weight="bold" size={11} tone="orange">
								{i + 1}
							</Text>
						</View>
						<View style={{ flex: 1 }}>
							<Text size={13}>{l.title || l.type}</Text>
							<Text tone="tertiary" size={12}>
								{[l.address, l.time ? new Date(l.time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) : null, l.legDistanceKm ? `+${l.legDistanceKm} km` : null, l.hasGps === false ? 'no GPS' : null].filter(Boolean).join(' · ')}
							</Text>
						</View>
						{l.lat != null && l.lng != null ? (
							<Text tone="orange" size={12} onPress={() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`)}>
								Map
							</Text>
						) : null}
					</View>
				))}
				<View style={{ gap: 4, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
					<Text weight="semibold" size={14}>
						Bank details
					</Text>
					<Text tone="secondary" size={13}>
						{[claim.bankDetails.bankName, claim.bankDetails.accountNumber, claim.bankDetails.accountName].filter(Boolean).join(' · ') || '—'}
					</Text>
					{claim.receiptUrl ? <Text tone="orange" size={13} onPress={() => void Linking.openURL(claim.receiptUrl!)}>Open receipt</Text> : null}
					{claim.requisitionUrl ? <Text tone="orange" size={13} onPress={() => void Linking.openURL(claim.requisitionUrl!)}>Open requisition</Text> : null}
					{claim.notes ? <Text tone="secondary" size={13}>“{claim.notes}”</Text> : null}
				</View>
				<View style={{ gap: 4, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
					<Text weight="semibold" size={14}>
						Approvals
					</Text>
					{steps.map(([who, a]) => (
						<Text key={who} size={13} tone={a ? 'primary' : 'tertiary'}>
							{who}: {a ? `${a.name} · ${new Date(a.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}${a.notes ? ` · “${a.notes}”` : ''}` : 'Not yet'}
						</Text>
					))}
					{claim.approvals.payment ? (
						<Text size={13}>
							Paid {claim.approvals.payment.ref ? `· ref ${claim.approvals.payment.ref}` : ''} {claim.approvals.payment.at ? `· ${new Date(claim.approvals.payment.at).toLocaleDateString('en-GB')}` : ''}
						</Text>
					) : null}
					{claim.approvals.rejection ? <Text tone="error" size={13}>Rejected: {claim.approvals.rejection.reason}</Text> : null}
				</View>
				{onAction && open ? (
					<View style={{ flexDirection: 'row', gap: 8 }}>
						{claim.status === 'approved_for_payment' ? <Button title="Push Payment" style={{ flex: 1 }} onPress={() => onAction(claim, 'pay')} /> : <Button title="Approve" style={{ flex: 1 }} onPress={() => onAction(claim, 'approve')} />}
						<Button title="Reject" variant="outline" style={{ flex: 1 }} onPress={() => onAction(claim, 'reject')} />
					</View>
				) : null}
			</View>
		</Sheet>
	);
}

/** Approve, reject or record the payment of a claim (web: ActionClaimModal). */
function ActionSheet({ claim, actionType, onClose }: { claim: DailyFloatClaim; actionType: 'approve' | 'reject' | 'pay'; onClose: () => void }) {
	const [paymentRef, setPaymentRef] = useState('');
	const [rejectionReason, setRejectionReason] = useState('');
	const [notes, setNotes] = useState('');
	const [actionClaim, { isLoading }] = useActionDailyFloatClaimMutation();
	const submit = async () => {
		let action: DailyFloatStep | 'reject';
		if (actionType === 'reject') {
			if (!rejectionReason.trim()) return toastError('Please provide a reason for rejection');
			action = 'reject';
		} else if (actionType === 'pay') action = 'pay';
		else if (claim.myStep) action = claim.myStep;
		else return toastError('This claim is not waiting for you');
		try {
			await actionClaim({ id: claim.id, action, paymentRef: paymentRef.trim() || undefined, rejectionReason: rejectionReason.trim() || undefined, notes: notes.trim() || undefined }).unwrap();
			toastSuccess(actionType === 'reject' ? 'Claim rejected' : actionType === 'pay' ? 'Payment recorded' : 'Claim approved');
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't update the claim"));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={actionType === 'reject' ? 'Reject claim' : actionType === 'pay' ? 'Push payment' : 'Approve claim'}>
			<View style={{ padding: 16, gap: 14 }}>
				<Text tone="secondary">
					{claim.staff.name} · {shortDay(claim.claimDate)} · {claim.kilometers} km · {formatNaira(claim.claimedAmount ?? claim.calculatedAmount)}
				</Text>
				{actionType === 'reject' ? <TextArea label="Reason" value={rejectionReason} onChangeText={setRejectionReason} rows={2} /> : null}
				{actionType === 'pay' ? <Input label="Payment reference (optional)" value={paymentRef} onChangeText={setPaymentRef} placeholder="Transfer reference" /> : null}
				{actionType === 'approve' ? <TextArea label="Notes (optional)" value={notes} onChangeText={setNotes} rows={2} /> : null}
				<Button title={actionType === 'reject' ? 'Reject' : actionType === 'pay' ? 'Record payment' : 'Approve'} variant={actionType === 'reject' ? 'danger' : 'primary'} loading={isLoading} onPress={submit} />
			</View>
		</Sheet>
	);
}

/** Today's (or a day's) km and float from GPS, and the claim with bank details (web: MyDailyFloat). */
export function MyDailyFloat({ department = 'SALES' }: { department?: FloatDepartment }) {
	const { colors } = useTheme();
	const today = lagosToday();
	const [date, setDate] = useState(today);
	const [bank, setBank] = useState<{ accountNumber: string; accountName: string; bankName: string; otherBank: string } | null>(null);
	const [notes, setNotes] = useState('');
	const [docs, setDocs] = useState<Record<'receipt' | 'requisition', { url: string; name: string }>>({ receipt: { url: '', name: '' }, requisition: { url: '', name: '' } });
	const [viewing, setViewing] = useState<DailyFloatClaim | null>(null);
	const { data: calcRes, isLoading: calcLoading, refetch, isFetching } = useCalculateDailyFloatQuery({ date, department });
	const { data: claimsData, isLoading: claimsLoading } = useGetDailyFloatClaimsQuery({ date: undefined, limit: 10, mine: true, department });
	const [submitClaim, { isLoading: submitting }] = useSubmitDailyFloatClaimMutation();
	const [uploadDoc, { isLoading: uploading }] = useUploadClaimDocumentMutation();
	const calc = calcRes?.data;
	const past = useMemo(() => claimsData?.data || [], [claimsData]);
	// Bank details: from the last claim until typed.
	const last = past[0]?.bankDetails;
	const listed = NIGERIAN_BANKS.some((b) => b.value === last?.bankName);
	const b = bank ?? { accountNumber: last?.accountNumber ?? '', accountName: last?.accountName ?? '', bankName: last?.bankName ? (listed ? last.bankName : 'Other Bank') : 'Access Bank', otherBank: last?.bankName && !listed ? last.bankName : '' };
	const setB = (patch: Partial<typeof b>) => setBank({ ...b, ...patch });
	const bankIsOther = isOtherChoice(b.bankName);
	const attach = async (kind: 'receipt' | 'requisition') => {
		const p = await pick();
		if (!p) return;
		try {
			const r = await uploadDoc(asFile(p)).unwrap();
			setDocs((d) => ({ ...d, [kind]: { url: r.data.url, name: p.name } }));
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't upload the document."));
		}
	};
	const submit = async () => {
		if (!b.accountNumber.trim() || !b.accountName.trim() || !b.bankName) return toastError('Please enter your full bank disbursement details');
		if (bankIsOther && !b.otherBank.trim()) return toastError('Type the name of your bank');
		try {
			await submitClaim({ claimDate: date, kilometers: calc?.kilometers ?? 0, accountNumber: b.accountNumber.trim(), accountName: b.accountName.trim(), bankName: bankIsOther ? b.otherBank.trim() : b.bankName, receiptUrl: docs.receipt.url || undefined, requisitionUrl: docs.requisition.url || undefined, notes: notes.trim() || undefined, department }).unwrap();
			toastSuccess('Daily float claim submitted for BUH verification!');
			setNotes('');
			setDocs({ receipt: { url: '', name: '' }, requisition: { url: '', name: '' } });
		} catch (err) {
			toastError(orgErrorMessage(err, 'Failed to submit float claim'));
		}
	};
	return (
		<View style={{ gap: 16 }}>
			<Card title="Daily Kilometers & Float Calculator" padded>
				<View style={{ gap: 12 }}>
					<Text tone="tertiary" size={12}>
						Kilometers are automatically calculated from your GPS attendance check-in and customer visit reports.
					</Text>
					<View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
						<View style={{ flex: 1 }}>
							<DatePicker label="Claim date" value={date} max={today} onChange={(v) => v && setDate(v)} required quickPicks={[['Today', 0], ['Yesterday', -1]]} />
						</View>
						<Button title="Refresh" variant="outline" icon={<RefreshCw size={14} color={colors.textPrimary} />} loading={isFetching} onPress={() => void refetch()} />
					</View>
					{calcLoading ? (
						<Skeleton style={{ height: 96 }} />
					) : calc?.isTelesales ? (
						<Text tone="secondary" size={13}>
							Telesales agents operate remotely on phone outreach and are exempt from kilometer movement float.
						</Text>
					) : (
						<StatGrid>
							<Stat label="GPS Calculated Distance" value={`${calc?.kilometers ?? 0} km`} hint={`${calc?.locations.length ?? 0} locations recorded (${calc?.visitCount ?? 0} customer visits)`} />
							<Stat label="Company Float Rate" value={`${formatNaira(calc?.ratePerKm ?? 0)}/km`} />
							<Stat label="Entitled Float Amount" value={formatNaira(calc?.calculatedAmount ?? 0)} hint={`Based on ${calc?.kilometers ?? 0} km traveled`} />
						</StatGrid>
					)}
					{calc && calc.locations.length > 0 ? (
						<View style={{ gap: 6 }}>
							<Text weight="semibold" size={13}>
								Locations Traveled on {date}:
							</Text>
							{calc.locations.map((loc, i) => (
								<Text key={loc.id ?? i} tone="secondary" size={12}>
									{i + 1}. {loc.title || loc.type}
									{loc.address ? ` · ${loc.address}` : ''}
									{loc.legDistanceKm && loc.legDistanceKm > 0 ? ` · +${loc.legDistanceKm} km` : ''}
								</Text>
							))}
						</View>
					) : null}
				</View>
			</Card>
			{!calc?.isTelesales ? (
				<Card title="Submit Daily Float Claim" padded>
					<View style={{ gap: 14 }}>
						<Text tone="tertiary" size={12}>
							Your claim goes to your Business Unit Head for verification.
						</Text>
						<Select label="Bank Name" options={NIGERIAN_BANKS} value={b.bankName} onChange={(v) => setB({ bankName: v })} />
						{bankIsOther ? <Input label="Bank name" value={b.otherBank} onChangeText={(v) => setB({ otherBank: v })} placeholder="e.g. Providus Bank" /> : null}
						<Input label="Account Number" required keyboardType="number-pad" value={b.accountNumber} onChangeText={(v) => setB({ accountNumber: v })} placeholder="e.g. 0123456789" />
						<Input label="Account Name" required value={b.accountName} onChangeText={(v) => setB({ accountName: v })} placeholder="e.g. John Doe" />
						{(['receipt', 'requisition'] as const).map((k) => (
							<View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: RADIUS, borderWidth: 1, borderStyle: docs[k].url ? 'solid' : 'dashed', borderColor: colors.borderStrong }}>
								<Paperclip size={16} color={colors.textTertiary} />
								<Text size={13} style={{ flex: 1 }} numberOfLines={1}>
									{docs[k].url ? docs[k].name : k === 'receipt' ? 'Receipt (optional)' : 'Requisition document (optional)'}
								</Text>
								{docs[k].url ? (
									<Text tone="error" size={13} onPress={() => setDocs((d) => ({ ...d, [k]: { url: '', name: '' } }))}>
										Remove
									</Text>
								) : (
									<Text tone="orange" size={13} onPress={uploading ? undefined : () => void attach(k)}>
										{uploading ? 'Uploading…' : 'Attach'}
									</Text>
								)}
							</View>
						))}
						<TextArea label="Notes / Justification (optional)" value={notes} onChangeText={setNotes} rows={2} placeholder="Add any specific route notes or details for your BUH..." />
						<Text weight="semibold" size={14}>
							Claim Amount: {formatNaira(calc?.calculatedAmount ?? 0)}
						</Text>
						<Button title="Submit Float Claim" loading={submitting} onPress={submit} />
					</View>
				</Card>
			) : null}
			<Card title="My Recent Float Claims">
				{claimsLoading ? (
					<Skeleton style={{ height: 96, margin: 16 }} />
				) : past.length === 0 ? (
					<EmptyState icon={Wallet} title="No float claims submitted yet." message="Your travel distance and daily float claims will appear here once submitted." />
				) : (
					past.map((c, i) => (
						<Pressable key={c.id} onPress={() => setViewing(c)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
							<View style={{ flex: 1, gap: 4 }}>
								<Text weight="medium" size={14}>
									{shortDay(c.claimDate)} · {c.kilometers} km · {formatNaira(c.claimedAmount ?? c.calculatedAmount)}
								</Text>
								<StatusBadge status={c.status} />
							</View>
							<Text tone="orange" size={12}>
								Route & Trail
							</Text>
						</Pressable>
					))
				)}
			</Card>
			{viewing ? <ClaimSheet claim={viewing} onClose={() => setViewing(null)} /> : null}
		</View>
	);
}

/** Managers verify claims up the chain; HQ pushes the payment (web: DailyFloatApprovals). */
export function DailyFloatApprovals({ isSuperAdmin, department = 'SALES' }: { isSuperAdmin: boolean; department?: FloatDepartment }) {
	const { colors } = useTheme();
	const [statusFilter, setStatusFilter] = useState<DailyFloatClaimStatus | ''>('');
	const [editingRate, setEditingRate] = useState(false);
	const [rate, setRate] = useState('');
	const [selected, setSelected] = useState<DailyFloatClaim | null>(null);
	const [action, setAction] = useState<{ claim: DailyFloatClaim; type: 'approve' | 'reject' | 'pay' } | null>(null);
	const stats = useGetDailyFloatStatsQuery({ department }).data?.data;
	const currentRate = useGetFloatSettingsQuery(department).data?.data.ratePerKm ?? 5000;
	const [updateRate, { isLoading: savingRate }] = useUpdateFloatSettingsMutation();
	const { data: claimsRes, isLoading, refetch } = useGetDailyFloatClaimsQuery({ status: statusFilter || undefined, limit: 50, department });
	const claims = claimsRes?.data || [];
	const tiles: [DailyFloatClaimStatus, string, number | string | undefined][] = [
		['pending_buh', 'Pending BUH', stats?.pendingBuh],
		['pending_nsm', 'Pending NSM', stats?.pendingNsm],
		['pending_reconcile', 'Pending Reconcile', stats?.pendingReconcile],
		['approved_for_payment', 'Ready for Payment', stats?.readyForPayment],
		['paid', 'Paid this month', stats ? formatNaira(stats.paidThisMonthAmount) : undefined],
	];
	return (
		<View style={{ gap: 16 }}>
			<Card padded>
				<View style={{ gap: 8 }}>
					<Text weight="semibold" size={15}>
						Rate: {formatNaira(currentRate)} per km
					</Text>
					<Text tone="tertiary" size={12}>
						All field staff daily float claims are automatically calculated based on GPS distance traveled multiplied by this rate.
					</Text>
					{isSuperAdmin ? <Button title="Edit Rate per KM" size="sm" variant="outline" onPress={() => (setRate(String(currentRate)), setEditingRate(true))} /> : null}
				</View>
			</Card>
			<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
				{tiles.map(([s, label, n]) => {
					const on = statusFilter === s;
					return (
						<Pressable key={s} onPress={() => setStatusFilter(on ? '' : s)} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ minWidth: 104, padding: 10, borderRadius: RADIUS, borderWidth: 1, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : colors.surface }}>
							<Text weight="bold" size={18}>
								{n ?? '–'}
							</Text>
							<Text tone="secondary" size={12}>
								{label}
							</Text>
						</Pressable>
					);
				})}
			</ScrollView>
			<View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
				<View style={{ flex: 1 }}>
					<Select label="Status" options={[{ value: '', label: 'All Claim Statuses' }, ...Object.entries(STATUS).map(([value, c]) => ({ value, label: c.label }))]} value={statusFilter} onChange={(v) => setStatusFilter(v as DailyFloatClaimStatus | '')} />
				</View>
				<Button title="Refresh" variant="outline" onPress={() => void refetch()} />
			</View>
			<Card>
				{isLoading ? (
					<Skeleton style={{ height: 120, margin: 16 }} />
				) : claims.length === 0 ? (
					<EmptyState icon={Wallet} title="No float claims found" message="No claims matching the selected filter." />
				) : (
					claims.map((c, i) => (
						<View key={c.id} style={{ padding: 14, gap: 6, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
							<Text weight="semibold" size={14}>
								{c.staff.name}
							</Text>
							<Text tone="tertiary" size={12}>
								{[c.staff.positionLabel, c.businessUnit?.name || c.region?.name, shortDay(c.claimDate), `${c.kilometers} km`, formatNaira(c.claimedAmount ?? c.calculatedAmount)].filter(Boolean).join(' · ')}
							</Text>
							<StatusBadge status={c.status} />
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
								<Button title="Details" size="sm" variant="ghost" onPress={() => setSelected(c)} />
								{c.myStep ? <Button title={STEP_LABEL[c.myStep]} size="sm" onPress={() => setAction({ claim: c, type: c.myStep === 'pay' ? 'pay' : 'approve' })} /> : null}
							</View>
						</View>
					))
				)}
			</Card>
			<Sheet visible={editingRate} onClose={() => setEditingRate(false)} title="Rate per KM">
				<View style={{ padding: 16, gap: 14 }}>
					<Input label="Rate (₦ per km)" keyboardType="numeric" value={rate} onChangeText={setRate} />
					<Button
						title="Save rate"
						loading={savingRate}
						onPress={async () => {
							const n = Number(rate.replace(/[₦,\s]/g, ''));
							if (!(n > 0)) return toastError('Enter a rate above zero');
							try {
								await updateRate({ ratePerKm: n, department }).unwrap();
								toastSuccess('Rate updated');
								setEditingRate(false);
							} catch (e) {
								toastError(orgErrorMessage(e));
							}
						}}
					/>
				</View>
			</Sheet>
			{selected ? <ClaimSheet claim={selected} onClose={() => setSelected(null)} onAction={(c, t) => (setSelected(null), setAction({ claim: c, type: t }))} /> : null}
			{action ? <ActionSheet claim={action.claim} actionType={action.type} onClose={() => setAction(null)} /> : null}
		</View>
	);
}

