import React, { useMemo, useState } from 'react';
import { Switch, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Wallet } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { shareSheet } from '@/lib/exportSheet';
import { formatNaira, shortDay } from '@/utils/fieldActivity';
import { orgErrorMessage, orgFieldErrors } from '@/store/services/orgApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { useGetStaffListQuery, type PositionCode } from '@/store/services/staffApi';
import { useGetCustomersQuery } from '@/store/services/customersApi';
import { useUpdateAppSettingsMutation } from '@/store/services/fieldWorkApi';
import { useCreateCollectionMutation, useGetCollectionsQuery, useImportCollectionsMutation, useUpdateScoreSettingsMutation, useVoidCollectionMutation, type Collection, type CollectionImportResult, type Period, type ReceiptRef, type ScoreSettings } from '@/store/services/scorecardsApi';
import { useTheme } from '@/theme/ThemeContext';
import { Card, Chip, EmptyState, Pager, SearchBox, Segmented, Select, Tag } from '@/components/ui/kit';
import { ReceiptPicker } from '@/components/features/activity/LogParts';
import { ReceiptLinks } from '@/components/features/payments/CustomerPayments';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's scorecards/Collections and ScoreSettingsModal.

/** Payments received in the month, with record, import and void (Collections permission). */
export default function Collections({ period }: { period: Period }) {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const canCreate = canAccess('collections', 'create');
	const canVoid = canAccess('collections', 'edit');
	const [pageState, setPage] = useState({ key: '', page: 1 });
	const [includeVoided, setIncludeVoided] = useState(false);
	const key = `${period.from}|${includeVoided}`;
	const page = pageState.key === key ? pageState.page : 1;
	const [adding, setAdding] = useState(false);
	const [importing, setImporting] = useState(false);
	const [voiding, setVoiding] = useState<Collection | null>(null);
	const { data, isLoading, isError, error, refetch } = useGetCollectionsQuery({ from: period.from, to: period.to, page, limit: 25, includeVoided });
	useApiError(isError, error, "Couldn't load collections.");
	const rows = data?.data ?? [];
	return (
		<View style={{ gap: 12 }}>
			<Text tone="secondary" size={13}>
				{data ? `${formatNaira(data.totalAmount)} received ${shortDay(period.from)} – ${shortDay(period.to)}` : ' '}
			</Text>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
				<Chip on={includeVoided} onPress={() => setIncludeVoided(!includeVoided)} label="Show voided" />
				{canCreate ? (
					<>
						<Button title="Import" size="sm" variant="outline" onPress={() => setImporting(true)} />
						<Button title="Record payment" size="sm" onPress={() => setAdding(true)} />
					</>
				) : null}
			</View>
			{isError ? (
				<EmptyState icon={Wallet} title="Collections aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
			) : isLoading ? (
				<Skeleton style={{ height: 220 }} />
			) : rows.length === 0 ? (
				<EmptyState icon={Wallet} title="No payments recorded this month" message="Record payments as they come in, or import them from a sheet. Each one counts towards the collecting agent's score." action={canCreate ? <Button title="Record payment" onPress={() => setAdding(true)} /> : undefined} />
			) : (
				<Card>
					{rows.map((c, i) => (
						<View key={c.id} style={{ padding: 14, gap: 6, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, opacity: c.voided ? 0.55 : 1 }}>
							<Text weight="medium" size={14}>
								{formatNaira(c.amount)} · {c.agent.name}
							</Text>
							<Text tone="tertiary" size={12}>
								{[shortDay(c.paidOn), c.customer?.name, c.activity ? `after a ${c.activity.kind} on ${shortDay(c.activity.date)}` : null, c.reference, c.source === 'import' ? 'imported' : c.source === 'visit' ? 'with the visit or call' : c.source === 'customer' ? "from the customer's page" : null, !c.voided && !c.receipts?.length ? 'no receipt' : null].filter(Boolean).join(' · ')}
							</Text>
							{c.voided ? (
								<Text size={12} style={{ color: colors.error }}>
									Voided: {c.voided.reason}
								</Text>
							) : null}
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
								<ReceiptLinks payment={c} />
								{c.voided ? <Tag text="Voided" tone="error" /> : null}
								{canVoid && !c.voided ? <Button title="Void" size="sm" variant="ghost" onPress={() => setVoiding(c)} /> : null}
							</View>
						</View>
					))}
				</Card>
			)}
			<Pager page={page} pages={data?.pagination.totalPages ?? 1} onChange={(p) => setPage({ key, page: p })} />
			{adding ? <CollectionFormSheet onClose={() => setAdding(false)} /> : null}
			{importing ? <CollectionImportSheet onClose={() => setImporting(false)} /> : null}
			{voiding ? <VoidSheet collection={voiding} onClose={() => setVoiding(null)} /> : null}
		</View>
	);
}

function CollectionFormSheet({ onClose }: { onClose: () => void }) {
	const [today] = useState(lagosToday);
	const [agentId, setAgentId] = useState('');
	const [customerSearch, setCustomerSearch] = useState('');
	const [customerId, setCustomerId] = useState('');
	const [amount, setAmount] = useState('');
	const [paidOn, setPaidOn] = useState(today);
	const [reference, setReference] = useState('');
	const [note, setNote] = useState('');
	const [receipts, setReceipts] = useState<ReceiptRef[]>([]);
	const [errors, setErrors] = useState<Record<string, string>>({});
	const staff = useGetStaffListQuery({ limit: 100 }).data?.data;
	const people = useMemo(() => (staff ?? []).filter((s) => s.profile).map((s) => ({ value: s.id, label: `${s.name} · ${s.profile?.positionLabel ?? ''}` })), [staff]);
	const customers = useGetCustomersQuery({ search: customerSearch || undefined, limit: 50 }).data?.data ?? [];
	const [create, { isLoading }] = useCreateCollectionMutation();
	const save = async () => {
		const e: Record<string, string> = {};
		if (!agentId) e.agentId = 'Pick who collected it';
		if (!(Number(amount) > 0)) e.amount = 'Enter the amount received';
		if (!paidOn) e.paidOn = 'Pick the payment date';
		setErrors(e);
		if (Object.keys(e).length) return toastError(Object.values(e)[0]!);
		try {
			const r = await create({ agentId, customerId: customerId || undefined, amount: Number(amount), paidOn, reference: reference.trim() || undefined, note: note.trim() || undefined, receipts: receipts.length ? receipts : undefined }).unwrap();
			toastSuccess(r.data.activity ? `Recorded and linked to the ${r.data.activity.kind} on ${shortDay(r.data.activity.date)}` : 'Payment recorded');
			onClose();
		} catch (error) {
			const fe = orgFieldErrors(error);
			if (Object.keys(fe).length) setErrors(fe);
			toastError(orgErrorMessage(error));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Record payment" maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<Select label="Collected by *" placeholder="Pick a staff member" options={people} value={agentId} onChange={setAgentId} />
				{errors.agentId ? <Text tone="error" size={12}>{errors.agentId}</Text> : null}
				<SearchBox value={customerSearch} onChangeText={setCustomerSearch} placeholder="Find a customer by name or phone" />
				<Select label="Customer" placeholder="Optional" options={[{ value: '', label: 'No customer' }, ...customers.map((c) => ({ value: c.id, label: c.name }))]} value={customerId} onChange={setCustomerId} />
				<Input label="Amount (₦)" required keyboardType="numeric" value={amount} onChangeText={setAmount} error={errors.amount} />
				<DatePicker label="Paid on" required max={today} value={paidOn} onChange={(v) => setPaidOn(v ?? '')} />
				<Input label="Reference" value={reference} onChangeText={setReference} placeholder="Receipt or transfer ref" error={errors.reference} />
				<Input label="Note" value={note} onChangeText={setNote} error={errors.note} />
				<ReceiptPicker value={receipts} onChange={setReceipts} />
				<Text tone="tertiary" size={12}>
					With a customer, the payment is linked to the agent’s latest visit or call with them in the 90 days before it.
				</Text>
				<Button title="Record payment" loading={isLoading} onPress={save} />
			</View>
		</Sheet>
	);
}

const TEMPLATE_HEADER = ['Employee code', 'Agent email', 'Customer code', 'Customer phone', 'Amount', 'Paid on', 'Reference', 'Note'];
const TEMPLATE_ROW = ['REP001', '', '', '08031234567', '150000', '2026-10-13', 'RCPT-0001', 'First instalment'];

function CollectionImportSheet({ onClose }: { onClose: () => void }) {
	const { colors } = useTheme();
	const [file, setFile] = useState<{ uri: string; name: string; type: string } | null>(null);
	const [result, setResult] = useState<CollectionImportResult | null>(null);
	const [run, { isLoading }] = useImportCollectionsMutation();
	const pick = async () => {
		const r = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'] });
		if (r.canceled) return;
		const a = r.assets[0]!;
		const f = { uri: a.uri, name: a.name, type: a.mimeType ?? 'text/csv' };
		setFile(f);
		setResult(null);
		try {
			setResult(await run({ file: f as unknown as File, mode: 'preview' }).unwrap());
		} catch (error) {
			toastError(orgErrorMessage(error));
		}
	};
	const apply = async () => {
		if (!file) return;
		try {
			const r = await run({ file: file as unknown as File, mode: 'apply' }).unwrap();
			toastSuccess(`${r.summary.rows} payments imported (${formatNaira(r.summary.amount)})`);
			onClose();
		} catch (error) {
			toastError(orgErrorMessage(error));
		}
	};
	const bad = result?.rows.filter((r) => r.errors.length) ?? [];
	return (
		<Sheet visible onClose={onClose} title="Import payments">
			<View style={{ padding: 16, gap: 14 }}>
				<Text tone="secondary" size={13}>
					Columns: Employee code (or Agent email), Customer code or Customer phone (optional), Amount, Paid on (YYYY-MM-DD), Reference, Note. All rows go in together, or none.
				</Text>
				<Button title="Get the template" variant="ghost" size="sm" onPress={() => void shareSheet('collections-import-template', TEMPLATE_HEADER, [TEMPLATE_ROW])} />
				<Button title={file ? `Change file (${file.name})` : 'Pick a CSV or Excel file'} variant="outline" loading={isLoading && !result} onPress={() => void pick()} />
				{result ? (
					<Text size={13} style={{ color: bad.length ? colors.error : colors.success }}>
						{bad.length ? `${bad.length} of ${result.summary.rows} rows need fixing; nothing was saved.` : `${result.summary.rows} rows ready, ${formatNaira(result.summary.amount)} in total.`}
					</Text>
				) : null}
				{bad.map((r) => (
					<Text key={r.row} tone="secondary" size={12}>
						Row {r.row}: {r.errors.join('; ')}
					</Text>
				))}
				<Button title={result ? `Import ${result.summary.valid} payments` : 'Import'} loading={isLoading && !!result} disabled={!result || bad.length > 0} onPress={apply} />
			</View>
		</Sheet>
	);
}

function VoidSheet({ collection, onClose }: { collection: Collection; onClose: () => void }) {
	const [reason, setReason] = useState('');
	const [error, setError] = useState('');
	const [run, { isLoading }] = useVoidCollectionMutation();
	const submit = async () => {
		if (reason.trim().length < 3) {
			setError("Say why it's being voided");
			return toastError("Say why it's being voided");
		}
		try {
			await run({ id: collection.id, reason: reason.trim() }).unwrap();
			toastSuccess('Payment voided. It no longer counts towards scores.');
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Void payment">
			<View style={{ padding: 16, gap: 14 }}>
				<Text tone="secondary" size={13}>
					{formatNaira(collection.amount)} from {collection.agent.name} on {shortDay(collection.paidOn)}. It stays on record, marked voided.
				</Text>
				<Input label="Reason" required value={reason} onChangeText={setReason} error={error} placeholder="e.g. Entered twice" />
				<Button title="Void payment" variant="danger" loading={isLoading} onPress={submit} />
			</View>
		</Sheet>
	);
}

const WEIGHTS: { key: 'weightSales' | 'weightVisits' | 'weightNewAccounts' | 'weightCollections' | 'weightAttendance'; label: string }[] = [
	{ key: 'weightSales', label: 'Sales' },
	{ key: 'weightVisits', label: 'Visits' },
	{ key: 'weightNewAccounts', label: 'New productive accounts' },
	{ key: 'weightCollections', label: 'Collections' },
	{ key: 'weightAttendance', label: 'Attendance and punctuality' },
];
const toNum = (s: string) => (s.trim() === '' ? NaN : Number(s));

/** The scoring rules (Super Admin): web scorecards/ScoreSettingsModal. */
export function ScoreSettingsSheet({ settings, onClose }: { settings: ScoreSettings; onClose: () => void }) {
	const { colors } = useTheme();
	const [enabled, setEnabled] = useState(settings.scoringEnabled);
	const [weights, setWeights] = useState(() => Object.fromEntries(WEIGHTS.map((w) => [w.key, String(settings[w.key])])) as Record<(typeof WEIGHTS)[number]['key'], string>);
	const [cap, setCap] = useState(String(settings.achievementCapPercent));
	const [late, setLate] = useState(String(settings.lateDeductionPercent));
	const [missing, setMissing] = useState(settings.missingTargetRule);
	const [startDay, setStartDay] = useState(String(settings.periodStartDay));
	const [positions, setPositions] = useState<PositionCode[]>(settings.scoredPositions);
	const [deadline, setDeadline] = useState(settings.attendanceDeadline);
	const [grace, setGrace] = useState(String(settings.attendanceGraceMinutes));
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [save, { isLoading }] = useUpdateScoreSettingsMutation();
	const [saveApp, { isLoading: savingApp }] = useUpdateAppSettingsMutation();
	const total = WEIGHTS.reduce((s, w) => s + (toNum(weights[w.key]) || 0), 0);
	const submit = async () => {
		const e: Record<string, string> = {};
		for (const w of WEIGHTS) {
			const v = toNum(weights[w.key]);
			if (!(v >= 0 && v <= 100)) e[w.key] = 'Between 0 and 100';
		}
		if (Math.round(total * 100) / 100 !== 100) e.weightSales = `The weights add up to ${total}%. Make them add up to 100%.`;
		if (!(toNum(cap) >= 100 && toNum(cap) <= 500)) e.achievementCapPercent = 'Between 100% and 500%';
		if (!(toNum(late) >= 0 && toNum(late) <= 100)) e.lateDeductionPercent = 'Between 0% and 100%';
		if (!(Number.isInteger(toNum(startDay)) && toNum(startDay) >= 1 && toNum(startDay) <= 28)) e.periodStartDay = 'A day from 1 to 28';
		if (!positions.length) e.scoredPositions = 'Score at least one position';
		if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(deadline)) e.clockInTime = 'A time like 08:30';
		if (!(Number.isInteger(toNum(grace)) && toNum(grace) >= 0 && toNum(grace) <= 240)) e.clockInGraceMinutes = 'Between 0 and 240 minutes';
		setErrors(e);
		if (Object.keys(e).length) return toastError(Object.values(e)[0]!);
		try {
			await save({
				scoringEnabled: enabled,
				...(Object.fromEntries(WEIGHTS.map((w) => [w.key, toNum(weights[w.key])])) as Record<(typeof WEIGHTS)[number]['key'], number>),
				achievementCapPercent: toNum(cap),
				lateDeductionPercent: toNum(late),
				missingTargetRule: missing,
				periodStartDay: toNum(startDay),
				scoredPositions: positions,
			}).unwrap();
			if (deadline !== settings.attendanceDeadline || toNum(grace) !== settings.attendanceGraceMinutes) await saveApp({ clockInTime: deadline, clockInGraceMinutes: toNum(grace) }).unwrap();
			toastSuccess('Scoring rules saved. Scores are worked out again with them.');
			onClose();
		} catch (error) {
			const fe = orgFieldErrors(error);
			if (Object.keys(fe).length) setErrors(fe);
			toastError(orgErrorMessage(error));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Scoring rules" maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
					<View style={{ flex: 1 }}>
						<Text weight="medium" size={14}>
							Monthly score
						</Text>
						<Text tone="tertiary" size={12}>
							Off: target vs actual still shows, without the overall score.
						</Text>
					</View>
					<Switch value={enabled} onValueChange={setEnabled} accessibilityLabel="Monthly score" />
				</View>
				<Text weight="semibold" size={13}>
					Weights <Text size={13} style={{ color: total === 100 ? colors.success : colors.error }}>({total}% of 100%)</Text>
				</Text>
				{WEIGHTS.map((w) => (
					<Input key={w.key} label={`${w.label} (%)`} keyboardType="numeric" value={weights[w.key]} onChangeText={(v) => setWeights((s) => ({ ...s, [w.key]: v }))} error={errors[w.key]} />
				))}
				<Input label="Most a metric can count for (%)" keyboardType="numeric" value={cap} onChangeText={setCap} error={errors.achievementCapPercent} />
				<Text tone="tertiary" size={12} style={{ marginTop: -8 }}>
					100% caps each metric at its weight. Higher lets over-achievement count.
				</Text>
				<Input label="Credit lost for a late day (%)" keyboardType="numeric" value={late} onChangeText={setLate} error={errors.lateDeductionPercent} />
				<Text tone="tertiary" size={12} style={{ marginTop: -8 }}>
					0% until you set a rule. 50% means a late day earns half a day’s credit; a missed day always earns none.
				</Text>
				<Input label="Attendance deadline (HH:MM)" value={deadline} onChangeText={setDeadline} error={errors.clockInTime} placeholder="08:30" />
				<Input label="Grace (minutes)" keyboardType="numeric" value={grace} onChangeText={setGrace} error={errors.clockInGraceMinutes} />
				<Input label="Scoring month starts on day" keyboardType="numeric" value={startDay} onChangeText={setStartDay} error={errors.periodStartDay} />
				<Text tone="tertiary" size={12} style={{ marginTop: -8 }}>
					1 = the calendar month.
				</Text>
				<Segmented label="A metric with no target" value={missing} onChange={setMissing} options={[{ value: 'zero', label: 'Scores 0' }, { value: 'rescale', label: 'Left out, rest scaled' }]} />
				<Text weight="semibold" size={13}>
					Who gets a score
				</Text>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{settings.scorablePositions.map((p) => (
						<Chip key={p.code} label={p.label} on={positions.includes(p.code)} onPress={() => setPositions((s) => (s.includes(p.code) ? s.filter((x) => x !== p.code) : [...s, p.code]))} />
					))}
				</View>
				{errors.scoredPositions ? <Text tone="error" size={12}>{errors.scoredPositions}</Text> : null}
				<Button title="Save rules" loading={isLoading || savingApp} onPress={submit} />
			</View>
		</Sheet>
	);
}
