import React, { useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Package, Plus } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useGetFloatSettingsQuery, useUploadClaimDocumentMutation } from '@/store/services/floatApi';
import { useActOnPartsRequestMutation, useCreatePartsRequestMutation, useGetAsFloatAccessQuery, useGetAsFloatEngineersQuery, useGetPartsJobsQuery, useGetPartsRequestsQuery, type PartsRequest, type PartsStatus } from '@/store/services/aftersalesFloatApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { formatNaira } from '@/utils/fieldActivity';
import { monthLabel, monthRange, shiftMonth } from '@/utils/floatMath';
import { pickPhoto, takePhoto } from '@/lib/upload';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, ListRow, Segmented, Select, Stat, StatGrid, Tag, TextArea, type TagTone } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Input from '@/components/ui/Input';
import PeriodStepper from '@/components/ui/PeriodStepper';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import ImagePreview from '@/components/ui/ImagePreview';
import { DailyFloatApprovals, MyDailyFloat } from '@/components/features/float/DailyFloat';
import { day } from '@/components/features/aftersales/AfterSalesUi';

type Tab = 'engineers' | 'daily' | 'parts' | 'approvals';

/**
 * After Sales → Float (web: app/aftersales/float), the same as Sales' daily float: each engineer's
 * kilometres to their jobs ("On my way") and home after their last job, at After Sales' rate per km.
 * They claim the day; it's approved, reconciled and paid. Parts transport pays for carrying a part.
 */
export default function AfterSalesFloat() {
	const { isSuperAdmin } = usePrivilege();
	const access = useGetAsFloatAccessQuery().data?.data;
	const approver = Boolean(useGetFloatSettingsQuery('AFTER_SALES').data?.data.approver);
	const tabs = useMemo(
		() => [
			...(access?.canView || isSuperAdmin ? [{ value: 'engineers' as Tab, label: 'Engineers' }] : []),
			{ value: 'daily' as Tab, label: 'Daily float' },
			{ value: 'parts' as Tab, label: 'Parts' },
			...(access?.canView || access?.canEdit || approver || isSuperAdmin ? [{ value: 'approvals' as Tab, label: 'Approvals' }] : []),
		],
		[access?.canView, access?.canEdit, approver, isSuperAdmin],
	);
	// A link from a notification (?tab=parts&request=<id>) opens Parts transport, as on the web.
	const params = useLocalSearchParams<{ tab?: string }>();
	const [tab, setTab] = useState<Tab | null>(params.tab === 'parts' ? 'parts' : null);
	const active: Tab = tab && tabs.some((t) => t.value === tab) ? tab : tabs[0].value;
	return (
		<Page>
			<PageHeading title="Float" subtitle={`Your kilometres to jobs ("On my way") and home after your last job, at ${access ? formatNaira(access.ratePerKm) : 'the rate'} per km. Claim the day; it's approved, reconciled, then paid.`} />
			<View style={{ gap: 14 }}>
				{tabs.length > 1 ? <Segmented label="Float view" stretch size="sm" options={tabs} value={active} onChange={setTab} /> : null}
				{active === 'daily' ? (
					<MyDailyFloat department="AFTER_SALES" />
				) : active === 'approvals' ? (
					<DailyFloatApprovals isSuperAdmin={isSuperAdmin} department="AFTER_SALES" />
				) : active === 'parts' ? (
					<PartsTransport canSeeAll={Boolean(access?.canView || isSuperAdmin)} />
				) : (
					<Engineers />
				)}
			</View>
		</Page>
	);
}

/** Every engineer's kilometres and float in a month (the web's FloatPeopleBoard for After Sales). */
function Engineers() {
	const [month, setMonth] = useState(() => monthRange(lagosToday()));
	const { data, isLoading, isError, error } = useGetAsFloatEngineersQuery(month);
	useApiError(isError, error, "Couldn't load the engineers' float.");
	const d = data?.data;
	return (
		<View style={{ gap: 12 }}>
			<View style={{ alignItems: 'center' }}>
				<PeriodStepper label={monthLabel(month.from)} onPrev={() => setMonth(shiftMonth(month.from, -1))} onNext={() => setMonth(shiftMonth(month.from, 1))} />
			</View>
			{isLoading || !d ? (
				[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 70 }} />)
			) : (
				<>
					<StatGrid>
						<Stat label="Kilometres" value={d.totals.kilometers.toLocaleString('en-NG')} hint={`${d.totals.trips} trips`} />
						<Stat label="Float" value={formatNaira(d.totals.amount)} hint={`${formatNaira(d.ratePerKm)} per km`} />
						<Stat label="Waiting" value={formatNaira(d.totals.waiting)} />
						<Stat label="Paid" value={formatNaira(d.totals.paid)} />
					</StatGrid>
					{d.engineers.length ? (
						<Card title={`${d.totals.engineers} engineer${d.totals.engineers === 1 ? '' : 's'}`}>
							{d.engineers.map((e, i) => (
								<ListRow
									key={e.engineer.id}
									last={i === d.engineers.length - 1}
									title={e.engineer.name ?? 'Engineer'}
									subtitle={`${e.kilometers} km · ${e.trips} trips · ${e.days} days`}
									meta={<Text tone="tertiary" size={12}>{`Claimed ${formatNaira(e.claimed)} · approved ${formatNaira(e.approved)} · paid ${formatNaira(e.paid)}`}</Text>}
									right={<Text weight="semibold">{formatNaira(e.amount)}</Text>}
								/>
							))}
						</Card>
					) : (
						<EmptyState title="No trips this month" message="Engineers' kilometres show here once they use On my way or Going home." />
					)}
				</>
			)}
		</View>
	);
}

const PARTS_STATUS: Record<PartsStatus, [string, TagTone | undefined]> = {
	pending_buh: ['With the line manager', 'warn'],
	pending_nsm: ['With the final approver', 'warn'],
	approved_for_payment: ['Ready for payment', 'ok'],
	paid: ['Paid', 'success'],
	rejected: ['Rejected', 'error'],
	cancelled: ['Cancelled', undefined],
};
const STEP_TEXT = { verify: 'Verify', approve: 'Approve', pay: 'Mark paid' } as const;

/** Parts transport (web: PartsTransport): an engineer asks to be paid for carrying a part to a job; it's verified, approved and paid. */
function PartsTransport({ canSeeAll }: { canSeeAll: boolean }) {
	const [scope, setScope] = useState<'mine' | 'for-me' | 'all'>('mine');
	const [asking, setAsking] = useState(false);
	const [acting, setActing] = useState<{ r: PartsRequest; action: 'verify' | 'approve' | 'reject' | 'pay' | 'cancel' } | null>(null);
	const [viewing, setViewing] = useState<number | null>(null);
	const { data, isLoading, isError, error } = useGetPartsRequestsQuery({ scope });
	useApiError(isError, error, "Couldn't load the parts requests.");
	const d = data?.data;
	// The requests' picture receipts, for Previous / Next in the preview.
	const receipts = (d?.requests ?? []).filter((r) => r.receiptUrl && !/\.pdf(\?|$)/i.test(r.receiptUrl)).map((r) => ({ url: r.receiptUrl!, label: `${r.part} · ${r.engineer.name ?? 'Engineer'}` }));
	return (
		<View style={{ gap: 12 }}>
			<Segmented label="Whose" size="sm" value={scope} onChange={setScope} options={[{ value: 'mine', label: 'Mine' }, { value: 'for-me', label: 'Waiting for me' }, ...(canSeeAll ? [{ value: 'all' as const, label: 'All' }] : [])]} />
			<Button title="Ask for parts transport" icon={<Plus size={16} color="#fff" />} onPress={() => setAsking(true)} />
			{d ? (
				<StatGrid>
					<Stat label="Requests" value={d.totals.count} />
					<Stat label="Waiting" value={d.totals.waiting} />
					<Stat label="To pay" value={formatNaira(d.totals.toPay)} />
					<Stat label="Paid" value={formatNaira(d.totals.paid)} />
				</StatGrid>
			) : null}
			{isLoading ? (
				[0, 1].map((i) => <Skeleton key={i} style={{ height: 80 }} />)
			) : d?.requests.length ? (
				<Card>
					{d.requests.map((r, i) => (
						<ListRow
							key={r.id}
							last={i === d.requests.length - 1}
							title={`${r.part} · ${formatNaira(r.amount)}`}
							subtitle={`${r.engineer.name ?? 'Engineer'} · ${r.job.number ?? ''} ${r.job.customer ?? ''} · from ${r.collectedFrom} · ${day(r.transportDate)}`}
							meta={
								<View style={{ gap: 4 }}>
									<Tag text={PARTS_STATUS[r.status][0]} tone={PARTS_STATUS[r.status][1]} />
									{r.rejected ? <Text tone="error" size={12}>{r.rejected.reason}</Text> : null}
									{r.receiptUrl ? (
										<Text size={12} tone="orange" onPress={() => (/\.pdf(\?|$)/i.test(r.receiptUrl!) ? void Linking.openURL(r.receiptUrl!) : setViewing(receipts.findIndex((x) => x.url === r.receiptUrl)))}>
											Receipt
										</Text>
									) : null}
								</View>
							}
							right={
								<View style={{ gap: 6 }}>
									{r.step ? <Button title={STEP_TEXT[r.step]} size="sm" onPress={() => setActing({ r, action: r.step! })} /> : null}
									{r.step && r.step !== 'pay' ? <Button title="Reject" size="sm" variant="outline" onPress={() => setActing({ r, action: 'reject' })} /> : null}
									{r.canCancel ? <Button title="Cancel" size="sm" variant="ghost" onPress={() => setActing({ r, action: 'cancel' })} /> : null}
								</View>
							}
						/>
					))}
				</Card>
			) : (
				<EmptyState icon={Package} title="No parts requests" message="Carried a part to a customer? Ask to be paid for it here." />
			)}
			{asking ? <AskParts onClose={() => setAsking(false)} /> : null}
			{acting ? <ActOnParts {...acting} onClose={() => setActing(null)} /> : null}
			<ImagePreview images={receipts} index={viewing} onClose={() => setViewing(null)} />
		</View>
	);
}

function AskParts({ onClose }: { onClose: () => void }) {
	const jobs = useGetPartsJobsQuery();
	const [create, creating] = useCreatePartsRequestMutation();
	const [upload, uploading] = useUploadClaimDocumentMutation();
	const [jobId, setJobId] = useState('');
	const [part, setPart] = useState('');
	const [collectedFrom, setCollectedFrom] = useState('');
	const [transportDate, setTransportDate] = useState(lagosToday());
	const [amount, setAmount] = useState('');
	const [note, setNote] = useState('');
	const [receipt, setReceipt] = useState<{ url: string; name: string } | null>(null);
	const attach = async (camera: boolean) => {
		const p = camera ? await takePhoto() : await pickPhoto();
		if (!p || p === 'denied') return p === 'denied' ? toastError('Allow the camera for Koolboks OS, or pick a photo instead.') : undefined;
		try {
			const r = await upload({ uri: p.uri, name: p.name, type: p.type } as unknown as File).unwrap();
			setReceipt({ url: r.data.url, name: p.name });
		} catch (e) {
			toastError(apiErrorMessage(e, "Couldn't upload the receipt"));
		}
	};
	const save = async () => {
		const n = Number(amount);
		if (!jobId) return toastError('Pick the job');
		if (!part.trim() || !collectedFrom.trim()) return toastError('Say which part and where you collected it');
		if (!(n > 0)) return toastError('Enter the amount');
		try {
			await create({ jobId, part: part.trim(), collectedFrom: collectedFrom.trim(), transportDate, amount: n, receiptUrl: receipt?.url, note: note.trim() || undefined }).unwrap();
			toastSuccess('Sent: your line manager verifies it first');
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Ask for parts transport" maxHeight="92%">
			<View style={{ padding: 16, gap: 12 }}>
				<Select label="Job *" value={jobId} onChange={setJobId} placeholder="Pick the job" options={(jobs.data?.data ?? []).map((j) => ({ value: j.id, label: `${j.number} · ${j.customer ?? 'Customer'}${j.address ? ` · ${j.address}` : ''}` }))} />
				<Input label="Part carried" required placeholder="e.g. Compressor" value={part} onChangeText={setPart} />
				<Input label="Collected from" required placeholder="e.g. Ikeja store" value={collectedFrom} onChangeText={setCollectedFrom} />
				<DatePicker label="Date carried" required value={transportDate} max={lagosToday()} onChange={(v) => v && setTransportDate(v)} />
				<Input label="Amount (₦)" required keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
				{receipt ? (
					<Text size={13}>
						Receipt: {receipt.name}{' '}
						<Text tone="error" size={13} onPress={() => setReceipt(null)}>
							Remove
						</Text>
					</Text>
				) : (
					<View style={{ flexDirection: 'row', gap: 10 }}>
						<Button title="Take a photo" variant="outline" size="sm" onPress={() => attach(true)} loading={uploading.isLoading} style={{ flex: 1 }} />
						<Button title="Pick a photo" variant="outline" size="sm" onPress={() => attach(false)} style={{ flex: 1 }} />
					</View>
				)}
				<TextArea label="Note (optional)" value={note} onChangeText={setNote} rows={2} />
				<Button title="Send" onPress={save} loading={creating.isLoading} />
			</View>
		</Sheet>
	);
}

function ActOnParts({ r, action, onClose }: { r: PartsRequest; action: 'verify' | 'approve' | 'reject' | 'pay' | 'cancel'; onClose: () => void }) {
	const [act, acting] = useActOnPartsRequestMutation();
	const [text, setText] = useState('');
	const go = async () => {
		if (action === 'reject' && !text.trim()) return toastError('Say why');
		if (action === 'pay' && !text.trim()) return toastError('Enter the payment reference');
		try {
			await act({ id: r.id, action, ...(action === 'pay' ? { reference: text.trim() } : { note: text.trim() || undefined }) }).unwrap();
			toastSuccess(action === 'reject' ? 'Rejected' : action === 'cancel' ? 'Cancelled' : action === 'pay' ? 'Marked paid' : 'Done');
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	const title = { verify: 'Verify', approve: 'Approve', reject: 'Reject', pay: 'Mark paid', cancel: 'Cancel' }[action];
	return (
		<Sheet visible onClose={onClose} title={`${title}: ${r.part}, ${formatNaira(r.amount)}`}>
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					{r.engineer.name} carried {r.part} from {r.collectedFrom} on {day(r.transportDate)} for {r.job.number} ({r.job.customer ?? 'customer'}).
				</Text>
				<TextArea label={action === 'pay' ? 'Payment reference *' : action === 'reject' ? 'Why? *' : 'Note (optional)'} value={text} onChangeText={setText} rows={2} />
				<Button title={title} variant={action === 'reject' || action === 'cancel' ? 'danger' : 'primary'} onPress={go} loading={acting.isLoading} />
			</View>
		</Sheet>
	);
}
