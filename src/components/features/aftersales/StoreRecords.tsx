import React, { useMemo, useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowDownToLine, ArrowUpFromLine, MessageCircle, Plus, X } from 'lucide-react-native';
import { useGps } from '@/hooks/useGps';
import { OPEN_STATUSES, useGetJobsQuery, type JobPhoto } from '@/store/services/aftersalesApi';
import { useCheckStoreMovementMutation, useGetMyStoreMovementsQuery, useRecordStoreMovementMutation, useReplyStoreMovementMutation, type StoreCheck, type StoreItem, type StoreKind, type StoreMovement } from '@/store/services/aftersalesStoreApi';
import { isNetworkFailure, newClientRef } from '@/lib/sendQueue';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import type { PhonePhoto } from '@/lib/upload';
import { useTheme } from '@/theme/ThemeContext';
import { Card, Segmented, Select, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import PhotoPicker from '@/components/ui/PhotoPicker';
import Sheet from '@/components/ui/Sheet';
import Text from '@/components/ui/Text';
import PhotoGallery from '@/components/features/activity/PhotoGallery';
import { GpsStrip } from '@/components/features/activity/LogParts';
import { useJobPhoto } from './JobWork';
import { Pill, when } from './AfterSalesUi';

// The store room (web: StoreUi, StoreRecordModal, MyStoreRecords and the store page's cards): what
// engineers collect from or return to the store, each with a photo taken there, GPS and time.

const STATUS_COLOR: Record<StoreCheck, string> = { to_check: '#B85A0A', confirmed: '#15803d', queried: '#b45309' };
export const StoreStatusTag = ({ status, label }: { status: StoreCheck; label: string }) => <Pill text={label} color={STATUS_COLOR[status]} />;
export function KindTag({ kind }: { kind: StoreKind }) {
	const { colors } = useTheme();
	const Icon = kind === 'return' ? ArrowUpFromLine : ArrowDownToLine;
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
			<Icon size={14} color={colors.textSecondary} />
			<Text tone="secondary" size={12} weight="medium">
				{kind === 'return' ? 'Returned to store' : 'Collected from store'}
			</Text>
		</View>
	);
}
export const itemsLine = (m: Pick<StoreMovement, 'items'>) => m.items.map((i) => `${i.quantity} × ${i.name}${i.serialNo ? ` (${i.serialNo})` : ''}`).join(', ');
export const storePhotos = (m: StoreMovement) => m.photos.map((p, i) => ({ url: p.url, label: `${m.kind === 'return' ? 'Return' : 'Pickup'} photo ${i + 1}` }));

/** Where and when, and the job it's for. */
export function StoreMeta({ m, showEngineer = true }: { m: StoreMovement; showEngineer?: boolean }) {
	return (
		<Text tone="tertiary" size={12}>
			{showEngineer ? `${m.engineer.name} · ` : ''}
			{when(m.createdAt)} ·{' '}
			{m.location ? (
				<Text tone="tertiary" size={12} style={{ textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(`https://www.google.com/maps?q=${m.location!.lat},${m.location!.lng}`)}>
					{m.location.lat.toFixed(4)}, {m.location.lng.toFixed(4)}
					{m.location.accuracyM != null ? ` (±${Math.round(m.location.accuracyM)} m)` : ''}
				</Text>
			) : (
				'no GPS'
			)}
			{m.job ? (
				<Text tone="tertiary" size={12} style={{ textDecorationLine: 'underline' }} onPress={() => router.push(`/aftersales/job/${m.job!.id}`)}>
					{` · ${m.job.jobNumber ?? 'Job'}${m.job.contactName ? ` · ${m.job.contactName}` : ''}`}
				</Text>
			) : null}
		</Text>
	);
}

/** One record on the store page, with Confirm and Query for whoever checks the store. */
export function StoreCard({ m, canCheck, highlight = false }: { m: StoreMovement; canCheck: boolean; highlight?: boolean }) {
	const { colors } = useTheme();
	const [querying, setQuerying] = useState(false);
	const [note, setNote] = useState('');
	const [check, { isLoading }] = useCheckStoreMovementMutation();
	const go = async (status: 'confirmed' | 'queried') => {
		if (status === 'queried' && !note.trim()) return toastError("Say what's wrong");
		try {
			await check({ id: m.id, status, note: note.trim() || undefined }).unwrap();
			toastSuccess(status === 'confirmed' ? 'Confirmed' : 'Query sent to the engineer');
			setQuerying(false);
			setNote('');
		} catch (e) {
			toastError(apiErrorMessage(e, "That couldn't be saved."));
		}
	};
	return (
		<View style={{ borderWidth: 1, borderRadius: 12, padding: 14, gap: 10, borderColor: highlight ? colors.brandOrange : colors.border, backgroundColor: colors.surface }}>
			<View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
				<View style={{ gap: 2 }}>
					<Text weight="semibold" size={15}>
						{m.engineer.name}
					</Text>
					<KindTag kind={m.kind} />
				</View>
				<StoreStatusTag status={m.status} label={m.statusLabel} />
			</View>
			{m.photos.length ? <PhotoGallery photos={storePhotos(m)} size={88} /> : null}
			<View style={{ gap: 2 }}>
				{m.items.map((i, k) => (
					<Text key={k} size={14}>
						<Text weight="semibold">{i.quantity} ×</Text> {i.name}
						{i.serialNo ? <Text tone="tertiary"> · S/N {i.serialNo}</Text> : null}
					</Text>
				))}
			</View>
			{m.note ? (
				<Text tone="secondary" size={13}>
					“{m.note}”
				</Text>
			) : null}
			<StoreMeta m={m} showEngineer={false} />
			{m.checkNote ? (
				<View style={{ backgroundColor: colors.background, borderRadius: 8, padding: 10, gap: 4 }}>
					<Text tone="secondary" size={13}>
						<Text weight="semibold">Query ({m.checkedBy?.name}):</Text> {m.checkNote}
					</Text>
					{m.reply ? (
						<Text tone="secondary" size={13}>
							<Text weight="semibold">
								{m.engineer.name} answered{m.repliedAt ? ` ${when(m.repliedAt)}` : ''}:
							</Text>{' '}
							{m.reply}
						</Text>
					) : null}
				</View>
			) : null}
			{m.status === 'confirmed' && m.checkedBy ? (
				<Text tone="tertiary" size={12}>
					Confirmed by {m.checkedBy.name} · {when(m.checkedAt)}
				</Text>
			) : null}
			{canCheck ? (
				<View style={{ flexDirection: 'row', gap: 10 }}>
					{m.status !== 'confirmed' ? <Button title="Confirm" size="sm" onPress={() => go('confirmed')} loading={isLoading && !querying} style={{ flex: 1 }} /> : null}
					{m.status !== 'queried' ? <Button title="Query" size="sm" variant="outline" onPress={() => setQuerying(true)} style={{ flex: 1 }} /> : null}
				</View>
			) : null}
			{querying ? (
				<Sheet visible onClose={() => setQuerying(false)} title="Query this record">
					<View style={{ padding: 16, gap: 12 }}>
						<Text tone="secondary" size={13}>
							{itemsLine(m)}
						</Text>
						<TextArea label="What's wrong?" rows={3} max={1000} value={note} onChangeText={setNote} placeholder="e.g. The photo shows one gas can, not two" />
						<Button title={`Send to ${m.engineer.name}`} onPress={() => go('queried')} loading={isLoading} />
					</View>
				</Sheet>
			) : null}
		</View>
	);
}

type Row = { name: string; quantity: string; serialNo: string };
const emptyRow = (): Row => ({ name: '', quantity: '1', serialNo: '' });

/** The engineer records what they collected from (or brought back to) the store room, with a photo taken there. */
export function StoreRecordSheet({ kind: startKind = 'pickup', jobId: startJob, onClose }: { kind?: StoreKind; jobId?: string; onClose: () => void }) {
	const { colors } = useTheme();
	const [kind, setKind] = useState<StoreKind>(startKind);
	const [jobId, setJobId] = useState(startJob ?? '');
	const [rows, setRows] = useState<Row[]>([emptyRow()]);
	const [files, setFiles] = useState<PhonePhoto[]>([]);
	const [note, setNote] = useState('');
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [busy, setBusy] = useState(false);
	const clientRef = useRef(newClientRef());
	const { gps, locate } = useGps(true);
	const photo = useJobPhoto();
	const [save] = useRecordStoreMovementMutation();
	const jobs = useGetJobsQuery({ mine: true, status: OPEN_STATUSES, sort: 'updated', limit: 100 });
	const myJobs = useMemo(() => jobs.data?.data ?? [], [jobs.data]);
	const setRow = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
	const items = (): StoreItem[] =>
		rows
			.filter((r) => r.name.trim())
			.map((r) => ({ name: r.name.trim(), quantity: Math.max(1, Math.min(10000, Number.parseInt(r.quantity, 10) || 1)), ...(r.serialNo.trim() ? { serialNo: r.serialNo.trim() } : {}) }));
	const submit = async () => {
		const e: Record<string, string> = {};
		if (!items().length) e.items = kind === 'return' ? 'Add what you are returning' : 'Add what you collected';
		if (!files.length) e.photo = 'Take a photo of the items';
		setErrors(e);
		if (Object.keys(e).length) return toastError(Object.values(e)[0]);
		setBusy(true);
		try {
			const uploaded: JobPhoto[] = [];
			for (const f of files) {
				const p = await photo(f, gps);
				if (p) uploaded.push(p);
			}
			const [first, ...rest] = uploaded;
			const where = gps.state === 'ok' ? { lat: gps.lat, lng: gps.lng, accuracy: gps.accuracy } : { lat: null, lng: null, accuracy: null };
			const r = await save({ kind, jobId: jobId || null, items: items(), ...where, note: note.trim() || undefined, clientRef: clientRef.current, photo: first, extraPhotos: rest }).unwrap();
			toastSuccess(r.data.replay ? 'Already sent earlier' : kind === 'return' ? 'Return recorded. The store will check it.' : 'Pickup recorded. The store will check it.');
			onClose();
		} catch (err) {
			// The photo has to go up with it, so this one needs a signal; sending again later won't make a second record.
			toastError(isNetworkFailure(err) ? 'No signal: the photo needs a connection. Keep this open and send again when you have a signal.' : apiErrorMessage(err, "This couldn't be saved. Try again."));
		} finally {
			setBusy(false);
		}
	};
	return (
		<Sheet visible onClose={onClose} title={kind === 'return' ? 'Return to the store' : 'Collect from the store'} maxHeight="94%">
			<View style={{ padding: 16, gap: 14 }}>
				<Segmented
					label="Pickup or return"
					size="sm"
					stretch
					value={kind}
					onChange={setKind}
					options={[
						{ value: 'pickup', label: 'Collecting' },
						{ value: 'return', label: 'Returning' },
					]}
				/>
				<GpsStrip gps={gps} onRetry={locate} note="Saved with the photo" />
				<Select label="For which job? (optional)" value={jobId} onChange={setJobId} options={[{ value: '', label: 'No job: stock for the day' }, ...myJobs.map((j) => ({ value: j.id, label: `${j.jobNumber} · ${j.contactName || 'No name'}` }))]} />
				<View style={{ gap: 8 }}>
					<Text weight="medium">
						{kind === 'return' ? 'What are you returning?' : 'What did you collect?'} <Text tone="error">*</Text>
					</Text>
					{rows.map((r, i) => (
						<View key={i} style={{ gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10 }}>
							<View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
								<View style={{ flex: 1 }}>
									<Input placeholder="Part or unit, e.g. Compressor" value={r.name} maxLength={160} onChangeText={(v) => setRow(i, { name: v })} />
								</View>
								<View style={{ width: 70 }}>
									<Input placeholder="Qty" keyboardType="number-pad" value={r.quantity} onChangeText={(v) => setRow(i, { quantity: v.replace(/\D/g, '').slice(0, 5) })} style={{ textAlign: 'center' }} />
								</View>
								<Pressable disabled={rows.length === 1} onPress={() => setRows((x) => x.filter((_, j) => j !== i))} accessibilityRole="button" accessibilityLabel={`Remove item ${i + 1}`} hitSlop={8} style={{ opacity: rows.length === 1 ? 0.3 : 1 }}>
									<X size={18} color={colors.textSecondary} />
								</Pressable>
							</View>
							<Input placeholder="Serial number (optional)" value={r.serialNo} maxLength={120} onChangeText={(v) => setRow(i, { serialNo: v })} />
						</View>
					))}
					{rows.length < 50 ? <Button title="Add another item" variant="ghost" size="sm" icon={<Plus size={16} color={colors.textPrimary} />} onPress={() => setRows((x) => [...x, emptyRow()])} /> : null}
					{errors.items ? (
						<Text tone="error" size={12}>
							{errors.items}
						</Text>
					) : null}
				</View>
				<PhotoPicker label="Photo of the items, taken here" files={files} onChange={setFiles} max={4} required error={errors.photo} />
				<TextArea label="Note (optional)" rows={2} max={1000} value={note} onChangeText={setNote} placeholder="Anything the store should know" />
				<Button title="Send to the store" onPress={submit} loading={busy} />
			</View>
		</Sheet>
	);
}

/** The engineer answers the store's query, with another photo if it helps. */
function ReplySheet({ m, onClose }: { m: StoreMovement; onClose: () => void }) {
	const { colors } = useTheme();
	const [text, setText] = useState('');
	const [files, setFiles] = useState<PhonePhoto[]>([]);
	const [busy, setBusy] = useState(false);
	const { gps } = useGps(true);
	const photo = useJobPhoto();
	const [reply] = useReplyStoreMovementMutation();
	const send = async () => {
		if (text.trim().length < 2) return toastError('Write your answer');
		setBusy(true);
		try {
			await reply({ id: m.id, reply: text.trim(), photo: files.length ? await photo(files[0], gps) : undefined }).unwrap();
			toastSuccess('Answer sent to the store');
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e, "Your answer couldn't be sent. Try again with a signal."));
		} finally {
			setBusy(false);
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Answer the store" maxHeight="90%">
			<View style={{ padding: 16, gap: 12 }}>
				<Text size={13} style={{ color: colors.warning }}>
					<Text weight="semibold" style={{ color: colors.warning }}>
						{m.checkedBy?.name ?? 'The store'}:
					</Text>{' '}
					{m.checkNote}
				</Text>
				<Text tone="secondary" size={13}>
					{itemsLine(m)}
				</Text>
				<TextArea label="Your answer" rows={3} max={1000} value={text} onChangeText={setText} />
				<PhotoPicker label="Another photo (optional)" files={files} onChange={setFiles} max={1} />
				<Button title="Send answer" onPress={send} loading={busy} />
			</View>
		</Sheet>
	);
}

/** My jobs → Store room: Collect / Return, anything the store queried (to answer), and the latest records. */
export function MyStoreRecords({ answer }: { answer?: string }) {
	const { colors } = useTheme();
	const [recording, setRecording] = useState<StoreKind | null>(null);
	const [answering, setAnswering] = useState<StoreMovement | null>(null);
	const [closed, setClosed] = useState<string | null>(null);
	const queried = useGetMyStoreMovementsQuery({ status: 'queried', limit: 20 }, { pollingInterval: 120_000 });
	const recent = useGetMyStoreMovementsQuery({ limit: 5 });
	const open = queried.data?.data ?? [];
	const latest = (recent.data?.data ?? []).filter((m) => m.status !== 'queried');
	const wanted = answer && answer !== closed ? open.find((m) => m.id === answer) : undefined;
	return (
		<Card padded title="Store room">
			<View style={{ gap: 12 }}>
				<Text tone="tertiary" size={12}>
					Take a photo of every part or unit you collect or bring back.
				</Text>
				<View style={{ flexDirection: 'row', gap: 10 }}>
					<Button title="Collect" size="sm" icon={<ArrowDownToLine size={16} color="#fff" />} onPress={() => setRecording('pickup')} style={{ flex: 1 }} />
					<Button title="Return" size="sm" variant="outline" icon={<ArrowUpFromLine size={16} color={colors.textPrimary} />} onPress={() => setRecording('return')} style={{ flex: 1 }} />
				</View>
				{open.map((m) => (
					<View key={m.id} style={{ borderWidth: 1, borderColor: colors.warning, borderRadius: 10, padding: 12, gap: 6 }}>
						<View style={{ flexDirection: 'row', gap: 6 }}>
							<MessageCircle size={16} color={colors.warning} />
							<Text size={13} style={{ color: colors.warning, flex: 1 }}>
								<Text weight="semibold" style={{ color: colors.warning }}>
									The store queried this:
								</Text>{' '}
								{m.checkNote}
							</Text>
						</View>
						<Text size={13}>{itemsLine(m)}</Text>
						<StoreMeta m={m} showEngineer={false} />
						<Button title="Answer" size="sm" onPress={() => setAnswering(m)} />
					</View>
				))}
				{latest.map((m) => (
					<View key={m.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
						{m.photos.length ? <PhotoGallery photos={storePhotos(m).slice(0, 1)} size={52} /> : null}
						<View style={{ flex: 1, gap: 3 }}>
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
								<KindTag kind={m.kind} />
								<StoreStatusTag status={m.status} label={m.statusLabel} />
							</View>
							<Text size={13} numberOfLines={1}>
								{itemsLine(m)}
							</Text>
							<StoreMeta m={m} showEngineer={false} />
						</View>
					</View>
				))}
			</View>
			{recording ? <StoreRecordSheet kind={recording} onClose={() => setRecording(null)} /> : null}
			{answering || wanted ? <ReplySheet m={(answering ?? wanted)!} onClose={() => (setAnswering(null), setClosed(answer ?? null))} /> : null}
		</Card>
	);
}
