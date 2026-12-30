import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { useApiError } from '@/hooks/useApiError';
import {
	CONDITION_LABEL,
	useGetComponentIssuesQuery,
	useGetStockCatalogueQuery,
	useGetStockIncomingQuery,
	useGetStockJobsQuery,
	useGetStockPeopleQuery,
	useGetStockShelfQuery,
	useGiveComponentMutation,
	useReceiveStockMutation,
	useRequestStockMutation,
	useSendFaultyMutation,
	useUploadStockPhotoMutation,
	type ReturnCondition,
	type StockTransfer,
} from '@/store/services/aftersalesStockApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { formatNaira } from '@/utils/fieldActivity';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import type { PhonePhoto } from '@/lib/upload';
import { useTheme } from '@/theme/ThemeContext';
import { Card, EmptyState, InfoRow, ListRow, SearchBox, Select, Stat, StatGrid, Tag, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Input from '@/components/ui/Input';
import PhotoPicker from '@/components/ui/PhotoPicker';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import ImagePreview from '@/components/ui/ImagePreview';

// The store room's stock (web: AfterSalesStock), kept on Inventory's own stock: what After Sales holds,
// what's coming from Inventory (receive it, saying what actually arrived), asking Inventory for more,
// giving a component to a customer (and the spoilt part brought back), and sending the faulty back.

const n = (v: number) => v.toLocaleString('en-NG');
const STATUS: Record<string, { text: string; tone?: 'ok' | 'success' | 'warn' | 'error' }> = {
	REQUESTED: { text: 'Asked, waiting for Inventory', tone: 'warn' },
	'IN TRANSIT': { text: 'On its way', tone: 'ok' },
	RECEIVED: { text: 'Received', tone: 'success' },
};
type Line = { item: string; quantity: string };
const cleanLines = (lines: Line[]) => lines.filter((l) => l.item && Number(l.quantity) > 0).map((l) => ({ item: l.item, quantity: Number(l.quantity) }));

function LineRows({ lines, setLines, options, max }: { lines: Line[]; setLines: (l: Line[]) => void; options: { value: string; label: string }[]; max?: (item: string) => number | undefined }) {
	const { colors } = useTheme();
	return (
		<View style={{ gap: 10 }}>
			{lines.map((l, i) => (
				<View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
					<View style={{ flex: 1 }}>
						<Select label={i === 0 ? 'Item' : undefined} value={l.item} options={options} placeholder="Pick an item" onChange={(v) => setLines(lines.map((x, j) => (j === i ? { ...x, item: v } : x)))} />
					</View>
					<View style={{ width: 90 }}>
						<Input
							label={i === 0 ? 'Quantity' : undefined}
							keyboardType="number-pad"
							value={l.quantity}
							onChangeText={(v) => setLines(lines.map((x, j) => (j === i ? { ...x, quantity: v.replace(/\D/g, '') } : x)))}
							error={max && l.item && Number(l.quantity) > (max(l.item) ?? Infinity) ? `Up to ${max(l.item)}` : undefined}
						/>
					</View>
				</View>
			))}
			<Button title="Add another item" variant="ghost" size="sm" icon={<Plus size={16} color={colors.textPrimary} />} onPress={() => setLines([...lines, { item: '', quantity: '1' }])} />
		</View>
	);
}

function RequestSheet({ onClose }: { onClose: () => void }) {
	const cat = useGetStockCatalogueQuery();
	const [lines, setLines] = useState<Line[]>([{ item: '', quantity: '1' }]);
	const [reason, setReason] = useState('');
	const [ask, { isLoading }] = useRequestStockMutation();
	const go = async () => {
		const l = cleanLines(lines);
		if (!l.length) return toastError('Add at least one item');
		try {
			const r = await ask({ lines: l, reason: reason.trim() || undefined }).unwrap();
			toastSuccess(`Asked Inventory (${r.data.number ?? 'transfer'})`);
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e, "That couldn't be sent."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Ask Inventory for components" maxHeight="90%">
			<View style={{ padding: 16, gap: 14 }}>
				<Text tone="secondary" size={13}>
					Inventory gets a transfer order to send. Nothing leaves their stock until they send it, and it lands here when you receive it.
				</Text>
				<LineRows lines={lines} setLines={setLines} options={(cat.data?.data ?? []).map((c) => ({ value: c.item, label: `${c.item} · Inventory has ${n(c.available)}` }))} />
				<TextArea label="Reason (optional)" value={reason} onChangeText={setReason} placeholder="e.g. Approved by Mr. Ola for December jobs" rows={2} />
				<Button title="Send to Inventory" onPress={go} loading={isLoading} />
			</View>
		</Sheet>
	);
}

function ReceiveSheet({ t, onClose }: { t: StockTransfer; onClose: () => void }) {
	const [got, setGot] = useState<Record<string, string>>(() => Object.fromEntries(t.lines.map((l) => [l.item, String(l.quantity)])));
	const [note, setNote] = useState('');
	const [receive, { isLoading }] = useReceiveStockMutation();
	const short = t.lines.some((l) => Number(got[l.item]) < l.quantity);
	const go = async () => {
		if (t.lines.some((l) => got[l.item] === '' || !(Number(got[l.item]) >= 0 && Number(got[l.item]) <= l.quantity))) return toastError('Each received quantity is between 0 and what was sent');
		if (short && !note.trim()) return toastError("Say what's missing or wrong");
		try {
			await receive({ id: t.id, lines: t.lines.map((l) => ({ item: l.item, received: Number(got[l.item]) })), note: note.trim() || undefined }).unwrap();
			toastSuccess(short ? 'Received. Inventory has been told it arrived short.' : 'Received into the After Sales store');
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e, "That couldn't be saved."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Receive ${t.number ?? 'transfer'}`} maxHeight="90%">
			<View style={{ padding: 16, gap: 14 }}>
				<Text tone="secondary" size={13}>
					Count what arrived. If it’s less than Inventory sent, change the number: Inventory is told about the shortfall.
				</Text>
				{t.lines.map((l) => (
					<View key={l.item} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
						<View style={{ flex: 1, paddingBottom: 10 }}>
							<Text size={14}>{l.item}</Text>
							<Text tone="tertiary" size={12}>
								Sent: {n(l.quantity)}
							</Text>
						</View>
						<View style={{ width: 100 }}>
							<Input label="Arrived" keyboardType="number-pad" value={got[l.item] ?? ''} onChangeText={(v) => setGot({ ...got, [l.item]: v.replace(/\D/g, '') })} />
						</View>
					</View>
				))}
				<TextArea label={short ? "What's missing or wrong *" : 'Note (optional)'} value={note} onChangeText={setNote} rows={2} />
				<Button title="Receive" onPress={go} loading={isLoading} />
			</View>
		</Sheet>
	);
}

function GiveSheet({ onClose }: { onClose: () => void }) {
	const shelf = useGetStockShelfQuery();
	const people = useGetStockPeopleQuery();
	const [jobSearch, setJobSearch] = useState('');
	const [jobQuery, setJobQuery] = useState('');
	useEffect(() => {
		const t = setTimeout(() => setJobQuery(jobSearch.trim()), 300);
		return () => clearTimeout(t);
	}, [jobSearch]);
	const jobs = useGetStockJobsQuery(jobQuery);
	const [f, setF] = useState({ item: '', serialNo: '', quantity: '1', jobId: '', customerName: '', customerPhone: '', engineerId: '', issuedOn: lagosToday(), amount: '', note: '' });
	const [ret, setRet] = useState({ on: true, item: '', serialNo: '', condition: 'faulty' as ReturnCondition });
	const [photos, setPhotos] = useState<PhonePhoto[]>([]);
	const [give, { isLoading }] = useGiveComponentMutation();
	const [upload, { isLoading: uploading }] = useUploadStockPhotoMutation();
	const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
	const inStore = (shelf.data?.data ?? []).filter((s) => s.inStore > 0);
	const jobList = jobs.data?.data ?? [];
	const job = jobList.find((j) => j.id === f.jobId);
	// The spoilt part is usually the same as the new one.
	if (f.item && !ret.item) setRet((r) => ({ ...r, item: f.item }));
	const go = async () => {
		if (!f.item) return toastError('Pick the component');
		if (!f.jobId && !f.customerName.trim()) return toastError("Pick the job, or give the customer's name");
		try {
			const photoUrl = ret.on && photos[0] ? (await upload({ uri: photos[0].uri, name: photos[0].name, type: photos[0].type } as unknown as File).unwrap()).data.url : undefined;
			await give({
				item: f.item,
				serialNo: f.serialNo.trim() || undefined,
				quantity: Number(f.quantity) || 1,
				jobId: f.jobId || undefined,
				customerName: f.customerName.trim() || undefined,
				customerPhone: f.customerPhone.trim() || undefined,
				engineerId: f.engineerId || undefined,
				issuedOn: f.issuedOn,
				returned: ret.on && ret.item ? { item: ret.item, serialNo: ret.serialNo.trim() || undefined, condition: ret.condition, photoUrl } : undefined,
				amountReceived: f.amount ? Number(f.amount) : undefined,
				note: f.note.trim() || undefined,
			}).unwrap();
			toastSuccess(ret.on && ret.item ? 'Recorded. The spoilt part is in your faulty stock.' : 'Recorded');
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e, "That couldn't be saved."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Give a component to a customer" maxHeight="94%">
			<View style={{ padding: 16, gap: 14 }}>
				<Select label="Component *" value={f.item} onChange={set('item')} placeholder={inStore.length ? 'Pick a component' : 'Nothing in the store yet'} options={inStore.map((s) => ({ value: s.item, label: `${s.item} · ${n(s.inStore)} in store` }))} />
				<Input label="Quantity" keyboardType="number-pad" value={f.quantity} onChangeText={(v) => set('quantity')(v.replace(/\D/g, ''))} />
				<Input label="Serial number (optional)" value={f.serialNo} onChangeText={set('serialNo')} />
				<SearchBox value={jobSearch} onChangeText={setJobSearch} placeholder="Find the job: number, customer or phone" />
				<Select
					label="Job (optional)"
					value={f.jobId}
					options={[{ value: '', label: 'No job' }, ...jobList.map((j) => ({ value: j.id, label: `${j.jobNumber} · ${j.contactName ?? 'Customer'}` }))]}
					onChange={(id) => {
						const j = jobList.find((x) => x.id === id);
						setF((x) => ({ ...x, jobId: id, engineerId: x.engineerId || j?.engineerId || '' }));
					}}
				/>
				<Input label="Customer" required={!f.jobId} value={f.customerName} onChangeText={set('customerName')} placeholder={job?.contactName ?? "Customer's name"} />
				<Input label="Customer phone (optional)" keyboardType="phone-pad" value={f.customerPhone} onChangeText={set('customerPhone')} placeholder={job?.customerPhone ?? ''} />
				<Select label="Engineer who gave it" value={f.engineerId} onChange={set('engineerId')} placeholder="Pick the engineer" options={(people.data?.data ?? []).map((p) => ({ value: p.id, label: p.name }))} />
				<DatePicker label="Date given" value={f.issuedOn} max={lagosToday()} onChange={(v) => v && set('issuedOn')(v)} />
				<Card padded title="Received from the customer">
					<View style={{ gap: 12 }}>
						<Select
							label="Spoilt part brought back"
							value={ret.on ? 'yes' : 'no'}
							onChange={(v) => setRet((r) => ({ ...r, on: v === 'yes' }))}
							options={[
								{ value: 'yes', label: 'Yes, the old part came back' },
								{ value: 'no', label: 'Nothing came back' },
							]}
						/>
						{ret.on ? (
							<>
								<Input label="Part" value={ret.item} onChangeText={(v) => setRet((r) => ({ ...r, item: v }))} />
								<Input label="Its serial number (optional)" value={ret.serialNo} onChangeText={(v) => setRet((r) => ({ ...r, serialNo: v }))} />
								<Select label="Condition" value={ret.condition} onChange={(v) => setRet((r) => ({ ...r, condition: v as ReturnCondition }))} options={(Object.keys(CONDITION_LABEL) as ReturnCondition[]).map((c) => ({ value: c, label: CONDITION_LABEL[c] }))} />
								<PhotoPicker label="Photo of the part (optional)" files={photos} onChange={setPhotos} max={1} />
							</>
						) : null}
						<Input label="Money received (₦, optional)" keyboardType="decimal-pad" value={f.amount} onChangeText={set('amount')} />
					</View>
				</Card>
				<TextArea label="Note (optional)" value={f.note} onChangeText={set('note')} rows={2} />
				<Button title="Record" onPress={go} loading={isLoading || uploading} />
			</View>
		</Sheet>
	);
}

function SendFaultySheet({ onClose }: { onClose: () => void }) {
	const shelf = useGetStockShelfQuery();
	const faulty = (shelf.data?.data ?? []).filter((s) => s.faulty > 0);
	const [lines, setLines] = useState<Line[]>(() => faulty.map((s) => ({ item: s.item, quantity: String(s.faulty) })));
	const [note, setNote] = useState('');
	const [send, { isLoading }] = useSendFaultyMutation();
	const go = async () => {
		const l = cleanLines(lines);
		if (!l.length) return toastError('Add at least one item');
		try {
			const r = await send({ lines: l, note: note.trim() || undefined }).unwrap();
			toastSuccess(`Sent to Inventory (${r.data.number ?? 'transfer'})`);
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e, "That couldn't be sent."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Send faulty parts to Inventory" maxHeight="90%">
			<View style={{ padding: 16, gap: 14 }}>
				<Text tone="secondary" size={13}>
					Inventory receives them, then repairs each back into stock or scraps it.
				</Text>
				<LineRows lines={lines} setLines={setLines} options={faulty.map((s) => ({ value: s.item, label: `${s.item} · ${n(s.faulty)} faulty` }))} max={(item) => faulty.find((s) => s.item === item)?.faulty} />
				<TextArea label="Note (optional)" value={note} onChangeText={setNote} rows={2} />
				<Button title="Send" onPress={go} loading={isLoading} />
			</View>
		</Sheet>
	);
}

type Open = null | 'request' | 'give' | 'faulty' | StockTransfer;

export default function AfterSalesStock({ canEdit }: { canEdit: boolean }) {
	const { colors } = useTheme();
	const shelf = useGetStockShelfQuery();
	const incoming = useGetStockIncomingQuery();
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const issues = useGetComponentIssuesQuery({ search: query || undefined });
	const [open, setOpen] = useState<Open>(null);
	const [viewing, setViewing] = useState<number | null>(null);
	useApiError(shelf.isError, shelf.error, "Couldn't load the stock.");
	useEffect(() => {
		const t = setTimeout(() => setQuery(search.trim()), 300);
		return () => clearTimeout(t);
	}, [search]);
	const rows = useMemo(() => shelf.data?.data ?? [], [shelf.data]);
	const totals = useMemo(() => ({ inStore: rows.reduce((a, s) => a + s.inStore, 0), faulty: rows.reduce((a, s) => a + s.faulty, 0) }), [rows]);
	const waiting = (incoming.data?.data ?? []).filter((t) => t.status !== 'RECEIVED');
	const given = issues.data?.data ?? [];
	const partPhotos = given.filter((g) => g.returned?.photoUrl).map((g) => ({ url: g.returned!.photoUrl!, label: `${g.returned!.item}${g.returned!.serialNo ? ` · S/N ${g.returned!.serialNo}` : ''}` }));
	const kinds = rows.filter((s) => s.inStore > 0).length;
	return (
		<View style={{ gap: 14 }}>
			{canEdit ? (
				<View style={{ gap: 8 }}>
					<Button title="Give to a customer" icon={<Plus size={16} color="#fff" />} onPress={() => setOpen('give')} />
					<View style={{ flexDirection: 'row', gap: 8 }}>
						<Button title="Ask Inventory" variant="outline" size="sm" onPress={() => setOpen('request')} style={{ flex: 1 }} />
						<Button title="Send faulty back" variant="outline" size="sm" onPress={() => setOpen('faulty')} disabled={!totals.faulty} style={{ flex: 1 }} />
					</View>
				</View>
			) : null}
			<StatGrid>
				<Stat label="In the store" value={n(totals.inStore)} hint={`${kinds} kind${kinds === 1 ? '' : 's'} of component`} />
				<Stat label="Faulty, with us" value={n(totals.faulty)} hint={totals.faulty ? 'send them to Inventory' : 'none waiting'} tone={totals.faulty ? 'warn' : undefined} />
				<Stat label="Coming from Inventory" value={n(waiting.length)} hint={waiting.length ? 'receive each when it arrives' : 'nothing on the way'} />
				<Stat label="Given to customers" value={n(given.reduce((a, g) => a + g.quantity, 0))} hint="in the list below" />
			</StatGrid>
			{waiting.length ? (
				<Card title="Coming from Inventory">
					{waiting.map((t, i) => (
						<ListRow
							key={t.id}
							last={i === waiting.length - 1}
							title={`${t.number ?? 'Transfer'} · ${t.lines.map((l) => `${n(l.quantity)} × ${l.item}`).join(', ')}`}
							subtitle={[t.date, t.reason].filter(Boolean).join(' · ')}
							meta={<Tag {...(STATUS[t.status] ?? { text: t.status })} />}
							right={canEdit && t.status === 'IN TRANSIT' ? <Button title="Receive" size="sm" onPress={() => setOpen(t)} /> : undefined}
						/>
					))}
				</Card>
			) : null}
			<Card title="Our stock">
				{shelf.isLoading ? (
					[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 36, marginBottom: 8 }} />)
				) : !rows.length ? (
					<EmptyState title="No stock yet" message="Ask Inventory for components. They land here when you receive them." />
				) : (
					rows.map((s) => (
						<InfoRow key={s.item} label={`${s.item}${s.sku ? ` · ${s.sku}` : ''}`} value={`${n(s.inStore)} in store${s.faulty ? ` · ${n(s.faulty)} faulty` : ''} · Inventory ${n(s.inventory)}`} />
					))
				)}
			</Card>
			<Card padded title="Given to customers">
				<View style={{ gap: 10 }}>
					<SearchBox value={search} onChangeText={setSearch} placeholder="Customer, engineer, item or serial" />
					{issues.isLoading ? (
						<Skeleton style={{ height: 40 }} />
					) : !given.length ? (
						<EmptyState title={query ? 'Nothing matches' : 'Nothing given yet'} message="Each component given to a customer shows here, with what came back." />
					) : (
						given.map((g, i) => (
							<ListRow
								key={g.id}
								last={i === given.length - 1}
								title={`${g.quantity > 1 ? `${n(g.quantity)} × ` : ''}${g.item}${g.serialNo ? ` · S/N ${g.serialNo}` : ''}`}
								subtitle={`${g.customer.name}${[g.job?.number, g.customer.phone].filter(Boolean).length ? ` · ${[g.job?.number, g.customer.phone].filter(Boolean).join(' · ')}` : ''} · ${g.engineer?.name ?? 'No engineer'}`}
								meta={
									<View style={{ gap: 2 }}>
										<Text tone="tertiary" size={12}>
											{g.issuedOn} ·{' '}
											{g.returned ? `Back: ${g.returned.item}${g.returned.serialNo ? ` (S/N ${g.returned.serialNo})` : ''}${g.returned.condition ? `, ${CONDITION_LABEL[g.returned.condition]}` : ''}` : 'Nothing came back'}
											{g.amountReceived ? ` · paid ${formatNaira(g.amountReceived)}` : ''}
										</Text>
										{g.returned?.photoUrl ? (
											<Text size={12} style={{ color: colors.brandOrangeText }} onPress={() => setViewing(partPhotos.findIndex((x) => x.url === g.returned!.photoUrl))}>
												Photo of the part
											</Text>
										) : null}
									</View>
								}
							/>
						))
					)}
				</View>
			</Card>
			{open === 'request' ? <RequestSheet onClose={() => setOpen(null)} /> : open === 'give' ? <GiveSheet onClose={() => setOpen(null)} /> : open === 'faulty' ? <SendFaultySheet onClose={() => setOpen(null)} /> : open ? <ReceiveSheet t={open} onClose={() => setOpen(null)} /> : null}
			<ImagePreview images={partPhotos} index={viewing} onClose={() => setViewing(null)} />
		</View>
	);
}
