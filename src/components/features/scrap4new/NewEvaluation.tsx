import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import * as Location from 'expo-location';
import { Trash } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { toastError, toastSuccess } from '@/lib/toast';
import { pickPhoto, takePhoto } from '@/lib/upload';
import { orgErrorMessage } from '@/store/services/orgApi';
import {
	EVALUATION_TYPE_LABEL,
	bandFor,
	componentPriceOf,
	equipmentPriceOf,
	naira,
	useCreateS4nEvaluationMutation,
	useGetS4nAgentOptionsQuery,
	useGetS4nOptionsQuery,
	useGetS4nSettingsQuery,
	useGetS4nSummaryMutation,
	useUploadS4nFileMutation,
	type S4nAgentOption,
	type S4nComponentInput,
	type S4nDraft,
	type S4nEquipmentInput,
	type S4nEvaluationType,
	type S4nMedia,
	type S4nPrice,
} from '@/store/services/scrap4newApi';
import { BATTERY_WORD, CLEANLINESS_COLOR, COMPONENT_WORD, CONDITION_COLOR, Pill, StatusPill, Thumbs, nowHm, todayYmd } from './S4nUi';
import { useTheme } from '@/theme/ThemeContext';
import { Card, SearchBox, Segmented, Select, TextArea } from '@/components/ui/kit';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's scrap4new/NewEvaluationWizard: three steps. 1. where the unit is
// (the state sets the region and so the prices), the customer and the agent;
// 2. each old freezer / refrigerator and each solar panel or battery set, with
// photos (and videos), priced live; 3. the written summary, then submit.

const STEPS = ['Customer and agent', 'Assessment', 'Summary'];
const ORANGE = '#F57E16';
type Media = S4nMedia & { url?: string };
type Customer = Omit<S4nDraft, 'equipment' | 'components' | 'aiSummary' | 'evaluationType'>;
type Equipment = S4nEquipmentInput & { key: string; media: Media[] };
type Component = S4nComponentInput & { key: string; media: Media[] };
const opts = (list: string[] = []) => list.map((v) => ({ value: v, label: v }));
const keyOf = () => Math.random().toString(36).slice(2);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const bare = (m: Media[]) => m.map(({ ref, kind }) => ({ ref, kind }));
const sizeWords = (e: Pick<Equipment, 'capacity' | 'capacityLitres'>) => (e.capacityLitres ? `${e.capacityLitres} litres (${e.capacity})` : e.capacity);
const componentLine = (c: S4nComponentInput) => (c.componentType === 'solar_panel' ? `${c.quantity} panel${c.quantity === 1 ? '' : 's'}${c.panelWattage ? ` · ${c.panelWattage} W` : ''}` : `${BATTERY_WORD[c.batteryType ?? ''] ?? 'Battery'}${c.batteryCapacity ? ` · ${c.batteryCapacity}` : ''}${c.yearsOfUse != null ? ` · ${c.yearsOfUse} yr${c.yearsOfUse === 1 ? '' : 's'} of use` : ''} × ${c.quantity}`);

/** Photos (and videos) of an item: take or pick, each uploaded straight away. */
function MediaField({ media, setMedia, label, error, onBusy }: { media: Media[]; setMedia: React.Dispatch<React.SetStateAction<Media[]>>; label: string; error?: string; onBusy: (b: boolean) => void }) {
	const [upload] = useUploadS4nFileMutation();
	const [busy, setBusy] = useState(false);
	const add = async (from: 'camera' | 'library') => {
		const ph = from === 'camera' ? await takePhoto() : await pickPhoto();
		if (ph === 'denied') return toastError('Camera access unavailable or denied. Please grant camera permission.');
		if (!ph) return;
		setBusy(true);
		onBusy(true);
		try {
			const res = await upload({ uri: ph.uri, name: ph.name, type: ph.type } as unknown as File).unwrap();
			setMedia((m) => [...m, { ref: res.data.ref, kind: res.data.kind, url: res.data.url }]);
		} catch {
			toastError("The photo didn't upload. Check your connection and try again.");
		} finally {
			setBusy(false);
			onBusy(false);
		}
	};
	return (
		<View style={{ gap: 8 }}>
			<Text weight="medium" size={13}>
				{label}
			</Text>
			<View style={{ flexDirection: 'row', gap: 8 }}>
				<Button title="Take photo" size="sm" variant="outline" loading={busy} onPress={() => void add('camera')} />
				<Button title="From photos" size="sm" variant="outline" disabled={busy} onPress={() => void add('library')} />
			</View>
			<Thumbs media={media} onRemove={(ref) => setMedia((m) => m.filter((x) => x.ref !== ref))} />
			{error ? (
				<Text tone="error" size={12} accessibilityRole="alert">
					{error}
				</Text>
			) : null}
		</View>
	);
}

function FreezerForm({ n, prices, onAdd, onCancel }: { n: number; prices: S4nPrice[]; onAdd: (e: Equipment) => void; onCancel: () => void }) {
	const o = useGetS4nOptionsQuery().data?.data;
	const [e, setE] = useState({ equipmentType: 'Freezer', brand: '', colour: '', workingCondition: 'Working', cleanliness: '', dentLevel: '', rustLevel: '', notes: '' });
	const [litres, setLitres] = useState('');
	const [media, setMedia] = useState<Media[]>([]);
	const [busy, setBusy] = useState(false);
	const [more, setMore] = useState(false);
	const [tried, setTried] = useState(false);
	const set = (k: keyof typeof e) => (v: string) => setE((x) => ({ ...x, [k]: v }));
	const fridge = e.equipmentType === 'Refrigerator';
	const nLitres = Math.floor(Number(litres));
	const validLitres = nLitres >= 1 && nLitres <= 5000;
	const band = fridge ? 'N/A' : validLitres ? bandFor(o?.capacityBands ?? [], nLitres) : null;
	const sized = { ...e, capacity: band ?? o?.capacities[0] ?? '100L-200L', capacityLitres: fridge || !validLitres ? null : nLitres } as S4nEquipmentInput;
	const price = fridge || band ? equipmentPriceOf(prices, sized) : 0;
	const hasPhoto = media.some((m) => m.kind === 'photo');
	const add = () => {
		setTried(true);
		if ((!fridge && !validLitres) || !hasPhoto) return;
		onAdd({ ...sized, capacity: fridge ? 'N/A' : sized.capacity, media, key: keyOf() });
	};
	return (
		<Card title={`Freezer ${n}`} aside={<Pill text={naira(price)} color={ORANGE} />} padded>
			<View style={{ gap: 12 }}>
				<Segmented label="Equipment type" size="sm" value={e.equipmentType} onChange={set('equipmentType')} options={(o?.equipmentTypes ?? ['Refrigerator', 'Freezer']).map((t) => ({ value: t, label: t }))} />
				<Segmented label="Working condition" size="sm" value={e.workingCondition} onChange={set('workingCondition')} options={[{ value: 'Working', label: 'Working' }, { value: 'Not Working', label: 'Not working' }]} />
				<Select label="Brand" placeholder="Select a brand" options={opts(o?.brands)} value={e.brand} onChange={set('brand')} />
				{fridge ? <Input label="Size" value="Not needed for refrigerators" editable={false} /> : <Input label="Size (litres)" required keyboardType="numeric" placeholder="e.g. 350" value={litres} onChangeText={setLitres} error={tried && !validLitres ? 'Enter the size in litres' : undefined} />}
				{!fridge && band ? (
					<Text tone="tertiary" size={12} style={{ marginTop: -6 }}>
						Band {band}
					</Text>
				) : null}
				<MediaField label="Photos and videos (at least one photo)" media={media} setMedia={setMedia} onBusy={setBusy} error={tried && !hasPhoto ? 'Add at least one photo of it' : undefined} />
				<Pressable onPress={() => setMore(!more)} accessibilityRole="button" accessibilityState={{ expanded: more }}>
					<Text size={13} weight="medium">
						{more ? '▾' : '▸'} More about it (optional)
					</Text>
				</Pressable>
				{more ? (
					<>
						<Select label="Colour" placeholder="Select…" options={opts(o?.colours)} value={e.colour} onChange={set('colour')} />
						<Select label="Cleanliness" placeholder="Select…" options={opts(o?.cleanliness)} value={e.cleanliness} onChange={set('cleanliness')} />
						<Select label="Dent level" placeholder="Select…" options={opts(o?.dentLevels)} value={e.dentLevel} onChange={set('dentLevel')} />
						<Select label="Rust level" placeholder="Select…" options={opts(o?.rustLevels)} value={e.rustLevel} onChange={set('rustLevel')} />
						<TextArea label="Notes" rows={2} placeholder="Anything else you noticed about it…" value={e.notes} onChangeText={set('notes')} />
					</>
				) : null}
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Cancel" size="sm" variant="outline" onPress={onCancel} />
					<Button title="Add freezer" size="sm" disabled={busy} onPress={add} />
				</View>
			</View>
		</Card>
	);
}

function ComponentForm({ n, prices, onAdd, onCancel }: { n: number; prices: S4nPrice[]; onAdd: (c: Component) => void; onCancel: () => void }) {
	const o = useGetS4nOptionsQuery().data?.data;
	const [c, setC] = useState({ componentType: 'solar_panel' as S4nComponentInput['componentType'], quantity: '1', panelWattage: '', workingCondition: 'working' as S4nComponentInput['workingCondition'], batteryType: 'tubular' as 'tubular' | 'lithium_ion', batteryCapacity: o?.batteryCapacities[0] ?? '30Ah', yearsOfUse: '' });
	const [media, setMedia] = useState<Media[]>([]);
	const [busy, setBusy] = useState(false);
	const [tried, setTried] = useState(false);
	const set = <K extends keyof typeof c>(k: K, v: (typeof c)[K]) => setC((x) => ({ ...x, [k]: v }));
	const solar = c.componentType === 'solar_panel';
	const lithium = !solar && c.batteryType === 'lithium_ion';
	const num = (s: string) => (s.trim() === '' || Number.isNaN(Number(s)) ? null : Number(s));
	const item: S4nComponentInput = { componentType: c.componentType, quantity: Math.max(1, Math.floor(Number(c.quantity) || 1)), workingCondition: c.workingCondition, panelWattage: solar ? num(c.panelWattage) : null, batteryType: solar ? null : c.batteryType, batteryCapacity: lithium ? c.batteryCapacity : null, yearsOfUse: lithium ? num(c.yearsOfUse) : null, media: [] };
	const price = componentPriceOf(prices, item);
	const add = () => {
		setTried(true);
		if (!media.length) return;
		onAdd({ ...item, media, key: keyOf() });
	};
	return (
		<Card title="Add component assessment" aside={<Text tone="tertiary" size={12}>Component {n} · {naira(price)}</Text>} padded>
			<View style={{ gap: 12 }}>
				<Segmented label="Component type" size="sm" value={c.componentType} onChange={(v) => set('componentType', v)} options={[{ value: 'solar_panel', label: 'Solar panels' }, { value: 'battery', label: 'Battery' }]} />
				{!solar ? <Segmented label="Battery type" size="sm" value={c.batteryType} onChange={(v) => set('batteryType', v)} options={[{ value: 'tubular', label: 'Tubular' }, { value: 'lithium_ion', label: 'Lithium-ion' }]} /> : null}
				<Input label={solar ? 'Number of panels' : 'Quantity'} keyboardType="numeric" value={c.quantity} onChangeText={(v) => set('quantity', v)} />
				{solar ? <Input label="Panel wattage (watts)" keyboardType="numeric" placeholder="e.g. 300" value={c.panelWattage} onChangeText={(v) => set('panelWattage', v)} /> : null}
				{lithium ? (
					<>
						<Select label="Capacity" options={opts(o?.batteryCapacities ?? ['30Ah', '45Ah', '60Ah', '100Ah'])} value={c.batteryCapacity} onChange={(v) => set('batteryCapacity', v)} />
						<Input label="Years of use" keyboardType="numeric" placeholder="e.g. 2" value={c.yearsOfUse} onChangeText={(v) => set('yearsOfUse', v)} />
					</>
				) : null}
				<Segmented label="Component working condition" size="sm" value={c.workingCondition} onChange={(v) => set('workingCondition', v)} options={[{ value: 'working', label: 'Working' }, { value: 'non_working', label: 'Not working' }]} />
				<MediaField label="Photos (required)" media={media} setMedia={setMedia} onBusy={setBusy} error={tried && !media.length ? 'Add at least one photo of the component.' : undefined} />
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Cancel" size="sm" variant="outline" onPress={onCancel} />
					<Button title="Add component" size="sm" disabled={busy} onPress={add} />
				</View>
			</View>
		</Card>
	);
}

/** The New evaluation wizard, as a full-height sheet. `basePath`: where the evaluation opens after saving. */
export default function NewEvaluation({ basePath, onClose }: { basePath: string; onClose: () => void }) {
	const { colors } = useTheme();
	const { user } = useAuth();
	const myId = String((user as { _id?: string; id?: string } | null)?._id ?? (user as { id?: string } | null)?.id ?? '');
	const [step, setStep] = useState(0);
	const [type, setType] = useState<S4nEvaluationType>('freezer_only');
	const [cust, setCust] = useState<Customer>(() => ({ customerName: '', businessName: '', customerPhone: '', businessAddress: '', state: '', lga: '', city: '', gps: '', agentAngazaId: '', agentStaffId: '', agentName: '', agentPhone: '', agentRole: '', businessUnit: '', date: todayYmd(), time: nowHm(), referralSource: '' }));
	const [touched, setTouched] = useState<Partial<Record<keyof Customer, boolean>>>({});
	const [equipment, setEquipment] = useState<Equipment[]>([]);
	const [components, setComponents] = useState<Component[]>([]);
	const [adding, setAdding] = useState<'freezer' | 'component' | null>(null);
	const [locating, setLocating] = useState(false);
	const [summary, setSummary] = useState('');
	const [summaryFor, setSummaryFor] = useState('');
	const [moreDetails, setMoreDetails] = useState(false);
	const [agentSearch, setAgentSearch] = useState('');
	const o = useGetS4nOptionsQuery(cust.state || undefined).data?.data;
	const prices = useMemo(() => o?.prices ?? [], [o]);
	const agents = useGetS4nAgentOptionsQuery();
	const agentList = useMemo(() => agents.data?.data ?? [], [agents.data]);
	const [getSummary, { isLoading: writing }] = useGetS4nSummaryMutation();
	const [create, { isLoading: saving }] = useCreateS4nEvaluationMutation();
	const teamPricing = Boolean(useGetS4nSettingsQuery().data?.data.teamPricing);
	const pickAgent = (a: S4nAgentOption) => {
		const role = o?.agentRoles.find((r) => a.role && r.toLowerCase().startsWith(a.role.toLowerCase().slice(0, 5))) ?? a.role ?? '';
		setCust((c) => ({ ...c, agentAngazaId: a.angazaId ?? '', agentStaffId: a.staffId ?? '', agentName: a.name, agentPhone: a.phone ?? '', agentRole: role, businessUnit: a.businessUnit ?? c.businessUnit }));
		setTouched((t) => ({ ...t, agentName: true }));
		setAgentSearch('');
	};
	// Start with the person recording it as the agent, when they're on the list.
	const mine = !cust.agentName && !touched.agentName ? agentList.find((a) => a.staffId && a.staffId === myId) : undefined;
	useEffect(() => {
		if (!mine) return;
		const t = setTimeout(() => pickAgent(mine), 0);
		return () => clearTimeout(t);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- once the list arrives
	}, [mine?.staffId]);
	const setField = <K extends keyof Customer>(k: K, v: Customer[K]) => {
		setCust((c) => ({ ...c, [k]: v }));
		setTouched((t) => ({ ...t, [k]: true }));
	};
	const required = { state: 'Choose the state where the unit is', customerName: 'Enter the customer’s name', customerPhone: 'Enter the customer’s phone number', businessAddress: 'Enter the customer’s address', agentName: 'Pick the agent responsible', agentRole: 'Pick the agent’s role' } as const;
	const missing = (k: keyof typeof required) => !String(cust[k] ?? '').trim();
	const errorOf = (k: keyof typeof required) => (touched[k] && missing(k) ? required[k] : undefined);
	const step1Ok = (Object.keys(required) as (keyof typeof required)[]).every((k) => !missing(k));
	const showFreezers = type !== 'components_only';
	const showComponents = type !== 'freezer_only';
	const freezerTotal = equipment.reduce((s, e) => s + equipmentPriceOf(prices, e), 0);
	const componentTotal = components.reduce((s, c) => s + componentPriceOf(prices, c), 0);
	const total = freezerTotal + componentTotal;
	const itemCount = equipment.length + components.length;
	const working = equipment.filter((e) => e.workingCondition === 'Working').length + components.filter((c) => c.workingCondition === 'working').length;
	const changeType = (t: S4nEvaluationType) => {
		const dropF = t === 'components_only' ? equipment.length : 0;
		const dropC = t === 'freezer_only' ? components.length : 0;
		if (dropF) setEquipment([]);
		if (dropC) setComponents([]);
		if ((t === 'components_only' && adding === 'freezer') || (t === 'freezer_only' && adding === 'component')) setAdding(null);
		if (dropF || dropC) toastError(`Removed ${[dropF ? plural(dropF, 'freezer') : null, dropC ? plural(dropC, 'component') : null].filter(Boolean).join(' and ')}: they don't belong in "${EVALUATION_TYPE_LABEL[t]}".`);
		setType(t);
	};
	const clean = (s?: string) => (s?.trim() ? s.trim() : undefined);
	const draft: S4nDraft = {
		evaluationType: type,
		customerName: cust.customerName.trim(),
		businessName: clean(cust.businessName),
		customerPhone: cust.customerPhone.trim(),
		businessAddress: clean(cust.businessAddress),
		state: cust.state,
		lga: clean(cust.lga),
		city: clean(cust.city),
		gps: clean(cust.gps),
		agentAngazaId: clean(cust.agentAngazaId),
		agentStaffId: clean(cust.agentStaffId),
		agentName: clean(cust.agentName),
		agentPhone: clean(cust.agentPhone),
		agentRole: clean(cust.agentRole),
		businessUnit: clean(cust.businessUnit),
		date: cust.date || todayYmd(),
		time: clean(cust.time),
		referralSource: clean(cust.referralSource),
		equipment: equipment.map((e) => ({ equipmentType: e.equipmentType, brand: clean(e.brand), capacity: e.capacity, capacityLitres: e.capacityLitres ?? undefined, colour: clean(e.colour), workingCondition: e.workingCondition, cleanliness: clean(e.cleanliness), dentLevel: clean(e.dentLevel), rustLevel: clean(e.rustLevel), notes: clean(e.notes), media: bare(e.media) })),
		components: components.map((c) => ({ componentType: c.componentType, quantity: c.quantity, workingCondition: c.workingCondition, panelWattage: c.panelWattage, batteryType: c.batteryType, batteryCapacity: c.batteryCapacity, yearsOfUse: c.yearsOfUse, media: bare(c.media) })),
	};
	const draftKey = JSON.stringify(draft);
	const customerWord = cust.businessName?.trim() || cust.customerName.trim();
	const fallback = `Evaluation for ${customerWord}. ${plural(itemCount, 'item')} assessed with a total trade-in offer of ${naira(total)}. Status: awaiting the customer's decision.`;
	const goSummary = () => {
		setStep(2);
		if (summaryFor === draftKey) return;
		setSummaryFor(draftKey);
		setSummary('');
		getSummary(draft)
			.unwrap()
			.then((r) => setSummary(r.data.summary || fallback))
			.catch(() => setSummary(fallback));
	};
	const locate = async () => {
		setLocating(true);
		try {
			const perm = await Location.requestForegroundPermissionsAsync();
			if (!perm.granted) return toastError("Couldn't get your location. Allow location, or type the coordinates.");
			const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
			setField('gps', `${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)}`);
		} catch {
			toastError("Couldn't get your location. Allow location, or type the coordinates.");
		} finally {
			setLocating(false);
		}
	};
	const next = () => {
		if (step === 0) {
			setTouched((t) => ({ ...t, ...Object.fromEntries(Object.keys(required).map((k) => [k, true])) }));
			if (!step1Ok) return toastError('Fill in the required details first.');
			return setStep(1);
		}
		if (step === 1 && itemCount) goSummary();
	};
	const submit = async () => {
		try {
			const res = await create({ ...draft, aiSummary: summary || fallback }).unwrap();
			toastSuccess(res.data.status === 'submitted' ? `${res.data.code} sent to the Scrap Team for pricing` : `${res.data.code} saved`);
			onClose();
			router.push(`${basePath}/evaluation/${res.data.id}` as Href);
		} catch (err) {
			toastError(orgErrorMessage(err, "Couldn't save the evaluation. Please try again."));
		}
	};
	const dirty = Boolean(cust.customerName || cust.customerPhone || cust.businessName || cust.state || itemCount);
	const close = () => {
		if (saving) return;
		if (!dirty) return onClose();
		Alert.alert('Discard this evaluation?', 'What you typed and the photos added are not saved.', [
			{ text: 'Keep editing', style: 'cancel' },
			{ text: 'Discard', style: 'destructive', onPress: onClose },
		]);
	};
	const q = agentSearch.trim().toLowerCase();
	const agentMatches = q ? agentList.filter((a) => [a.name, a.phone, a.role].some((v) => String(v ?? '').toLowerCase().includes(q))).slice(0, 8) : [];
	return (
		<Sheet visible onClose={close} title="New evaluation" maxHeight="98%">
			<View style={{ padding: 16, gap: 14 }}>
				<View style={{ flexDirection: 'row', gap: 6 }}>
					{STEPS.map((s, i) => (
						<View key={s} style={{ flex: 1, gap: 4 }}>
							<View style={{ height: 4, borderRadius: 2, backgroundColor: i <= step ? ORANGE : colors.border }} />
							<Text size={11} tone={i === step ? 'primary' : 'tertiary'} weight={i === step ? 'semibold' : 'regular'}>
								{i + 1}. {s}
							</Text>
						</View>
					))}
				</View>
				{step === 0 ? (
					<>
						<Select label="State where the unit is *" placeholder="Select a state" options={opts(o?.states)} value={cust.state} onChange={(v) => setField('state', v)} />
						{errorOf('state') ? <Text tone="error" size={12}>{errorOf('state')}</Text> : null}
						{cust.state ? (
							<Text tone="tertiary" size={12} style={{ marginTop: -6 }}>
								{o?.region ? `${o.region.name} region: its prices apply` : 'Not in a region yet: the standard prices apply'}
							</Text>
						) : null}
						<Segmented label="What is being evaluated" size="sm" value={type} onChange={changeType} options={(Object.keys(EVALUATION_TYPE_LABEL) as S4nEvaluationType[]).map((t) => ({ value: t, label: EVALUATION_TYPE_LABEL[t] }))} />
						<Text weight="semibold" size={14}>
							Customer
						</Text>
						<Input label="Customer name (first and last)" required placeholder="John Doe" value={cust.customerName} onChangeText={(v) => setField('customerName', v)} error={errorOf('customerName')} />
						<Input label="Phone number" required keyboardType="phone-pad" placeholder="0801 234 5678" value={cust.customerPhone} onChangeText={(v) => setField('customerPhone', v)} error={errorOf('customerPhone')} />
						<Input label="Address" required placeholder="123 Main Street, Ikeja" value={cust.businessAddress} onChangeText={(v) => setField('businessAddress', v)} error={errorOf('businessAddress')} />
						<Input label="Business name" placeholder="ABC Frozen Foods" value={cust.businessName ?? ''} onChangeText={(v) => setField('businessName', v)} />
						<Text weight="semibold" size={14}>
							Agent responsible
						</Text>
						{cust.agentName ? (
							<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border }}>
								<Text size={14} style={{ flex: 1 }}>
									{cust.agentName}
									{!cust.agentAngazaId && !cust.agentStaffId ? <Text tone="tertiary" size={12}> (not on the list)</Text> : null}
								</Text>
								<Button title="Change" size="sm" variant="ghost" onPress={() => setCust((c) => ({ ...c, agentName: '', agentAngazaId: '', agentStaffId: '' }))} />
							</View>
						) : (
							<View style={{ gap: 6 }}>
								<SearchBox value={agentSearch} onChangeText={setAgentSearch} placeholder={agents.isLoading ? 'Loading agents…' : 'Search agents by name or phone'} />
								{agentMatches.map((a) => (
									<Pressable key={a.angazaId ?? a.staffId ?? a.name} onPress={() => pickAgent(a)} accessibilityRole="button" style={{ padding: 8 }}>
										<Text size={13}>{[a.name, a.role, a.phone].filter(Boolean).join(' · ')}</Text>
									</Pressable>
								))}
								{agentSearch.trim() ? <Button title={`Not on the list: use “${agentSearch.trim()}”`} size="sm" variant="ghost" onPress={() => (setCust((c) => ({ ...c, agentAngazaId: '', agentStaffId: '', agentName: agentSearch.trim(), agentPhone: '' })), setTouched((t) => ({ ...t, agentName: true })), setAgentSearch(''))} /> : null}
								{errorOf('agentName') ? <Text tone="error" size={12}>{errorOf('agentName')}</Text> : null}
							</View>
						)}
						<Input label="Agent’s phone number" keyboardType="phone-pad" placeholder="0801 234 5678" value={cust.agentPhone ?? ''} onChangeText={(v) => setField('agentPhone', v)} />
						<Select label="Role *" placeholder="Select the role" options={opts(o?.agentRoles)} value={cust.agentRole ?? ''} onChange={(v) => setField('agentRole', v)} />
						{errorOf('agentRole') ? <Text tone="error" size={12}>{errorOf('agentRole')}</Text> : null}
						<Input label="Business unit" placeholder="e.g. Ilorin" value={cust.businessUnit ?? ''} onChangeText={(v) => setField('businessUnit', v)} />
						{agents.data?.source === 'crm' ? (
							<Text tone="tertiary" size={12}>
								Angaza’s agents aren’t synced yet, so the list shows the CRM’s people and DSAs.
							</Text>
						) : null}
						<Pressable onPress={() => setMoreDetails(!moreDetails)} accessibilityRole="button" accessibilityState={{ expanded: moreDetails }}>
							<Text weight="medium" size={13}>
								{moreDetails ? '▾' : '▸'} More details{' '}
								<Text tone="tertiary" size={12}>
									Optional: LGA, city, location, date and how they heard of us
								</Text>
							</Text>
						</Pressable>
						{moreDetails ? (
							<>
								<Input label="LGA" placeholder="e.g. Ikeja" value={cust.lga ?? ''} onChangeText={(v) => setField('lga', v)} />
								<Input label="City" placeholder="e.g. Lagos" value={cust.city ?? ''} onChangeText={(v) => setField('city', v)} />
								<Input label="GPS coordinates" placeholder="6.5244, 3.3792" value={cust.gps ?? ''} onChangeText={(v) => setField('gps', v)} />
								<Button title="Use my location" size="sm" variant="ghost" loading={locating} onPress={() => void locate()} />
								<Select label="Referral source" placeholder="Select…" options={opts(o?.referralSources)} value={cust.referralSource ?? ''} onChange={(v) => setField('referralSource', v)} />
								<DatePicker label="Date" max={todayYmd()} value={cust.date ?? todayYmd()} onChange={(v) => setField('date', v ?? todayYmd())} />
								<Input label="Time (HH:MM)" value={cust.time ?? ''} onChangeText={(v) => setField('time', v)} />
							</>
						) : null}
						<Button title="Next: Assessment" disabled={!step1Ok} onPress={next} />
					</>
				) : step === 1 ? (
					<>
						{showFreezers ? (
							<View style={{ gap: 10 }}>
								<View style={{ flexDirection: 'row', alignItems: 'center' }}>
									<View style={{ flex: 1 }}>
										<Text weight="semibold" size={15}>
											Freezer assessment
										</Text>
										<Text tone="tertiary" size={12}>
											Add each freezer or refrigerator. Pricing is automatic.
										</Text>
									</View>
									<View style={{ alignItems: 'flex-end' }}>
										<Text tone="tertiary" size={11}>
											Freezer value
										</Text>
										<Text weight="semibold" size={15} style={{ color: ORANGE }}>
											{naira(freezerTotal)}
										</Text>
									</View>
								</View>
								{equipment.map((e, i) => (
									<ItemCard key={e.key} title={`Freezer ${i + 1} · ${e.equipmentType}`} price={equipmentPriceOf(prices, e)} lines={[[e.brand, sizeWords(e)].filter(Boolean).join(' · ')]} condition={e.workingCondition} extra={e.cleanliness ? <Pill text={e.cleanliness} color={CLEANLINESS_COLOR[e.cleanliness] ?? '#94A3B8'} /> : null} media={e.media} onRemove={() => setEquipment(equipment.filter((x) => x.key !== e.key))} />
								))}
								{adding === 'freezer' ? <FreezerForm n={equipment.length + 1} prices={prices} onAdd={(e) => (setEquipment([...equipment, e]), setAdding(null))} onCancel={() => setAdding(null)} /> : <Button title="Add freezer" variant="outline" disabled={adding !== null} onPress={() => setAdding('freezer')} />}
							</View>
						) : null}
						{showComponents ? (
							<View style={{ gap: 10 }}>
								<View style={{ flexDirection: 'row', alignItems: 'center' }}>
									<View style={{ flex: 1 }}>
										<Text weight="semibold" size={15}>
											Component assessment
										</Text>
										<Text tone="tertiary" size={12}>
											Add solar panels or batteries.
										</Text>
									</View>
									<View style={{ alignItems: 'flex-end' }}>
										<Text tone="tertiary" size={11}>
											Component value
										</Text>
										<Text weight="semibold" size={15} style={{ color: ORANGE }}>
											{naira(componentTotal)}
										</Text>
									</View>
								</View>
								{components.map((c, i) => (
									<ItemCard key={c.key} title={`Component ${i + 1} · ${COMPONENT_WORD[c.componentType]}`} price={componentPriceOf(prices, c)} lines={[componentLine(c)]} condition={c.workingCondition} media={c.media} onRemove={() => setComponents(components.filter((x) => x.key !== c.key))} />
								))}
								{adding === 'component' ? <ComponentForm n={components.length + 1} prices={prices} onAdd={(c) => (setComponents([...components, c]), setAdding(null))} onCancel={() => setAdding(null)} /> : <Button title="Add component" variant="outline" disabled={adding !== null} onPress={() => setAdding('component')} />}
							</View>
						) : null}
						{adding ? (
							<Text tone="tertiary" size={12}>
								Add or cancel the open form first.
							</Text>
						) : null}
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<Button title="Back" variant="outline" style={{ flex: 1 }} onPress={() => setStep(0)} />
							<Button title="Next: Summary" style={{ flex: 1 }} disabled={!itemCount || adding !== null} onPress={next} />
						</View>
					</>
				) : (
					<>
						<Card title="Evaluation summary" padded>
							{writing || !summary ? <Skeleton style={{ height: 80 }} /> : <Text size={14}>{summary}</Text>}
						</Card>
						<Card padded>
							<View style={{ gap: 8 }}>
								{(
									[
										['Evaluation ID', 'Given when saved'],
										['Customer', customerWord],
										['Where', [cust.state, o?.region?.name].filter(Boolean).join(' · ')],
										['Agent', [cust.agentName, cust.agentRole].filter(Boolean).join(' · ')],
										['Items', [showFreezers ? plural(equipment.length, 'freezer') : null, showComponents ? plural(components.length, 'component') : null].filter(Boolean).join(' · ')],
										[teamPricing ? 'Suggested price (the Scrap Team confirms it)' : 'Trade-in offer', naira(total)],
										['Working condition', `${working} of ${itemCount} working`],
									] as [string, string][]
								).map(([k, v]) => (
									<View key={k}>
										<Text tone="tertiary" size={11}>
											{k}
										</Text>
										<Text size={14} weight={k.includes('offer') || k.includes('price') ? 'semibold' : 'regular'}>
											{v}
										</Text>
									</View>
								))}
								<View>
									<Text tone="tertiary" size={11}>
										Status
									</Text>
									{teamPricing ? <StatusPill status="submitted" label="Goes to the Scrap Team for pricing" /> : <StatusPill status="offer_generated" label="Awaiting the customer's decision" />}
								</View>
							</View>
						</Card>
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<Button title="Back" variant="outline" style={{ flex: 1 }} disabled={saving} onPress={() => setStep(1)} />
							<Button title="Submit evaluation" style={{ flex: 1 }} loading={saving} disabled={writing || saving} onPress={() => void submit()} />
						</View>
					</>
				)}
			</View>
		</Sheet>
	);
}

function ItemCard({ title, price, lines, condition, extra, media, onRemove }: { title: string; price: number; lines: string[]; condition: string; extra?: React.ReactNode; media: Media[]; onRemove: () => void }) {
	const { colors } = useTheme();
	return (
		<Card padded>
			<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
				<Text weight="semibold" size={14} style={{ flex: 1 }}>
					{title}
				</Text>
				<Pill text={naira(price)} color={ORANGE} />
				<Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${title}`} hitSlop={6}>
					<Trash size={16} color={colors.error} />
				</Pressable>
			</View>
			{lines.filter(Boolean).map((l) => (
				<Text key={l} tone="secondary" size={13}>
					{l}
				</Text>
			))}
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 6 }}>
				<Pill text={condition === 'non_working' ? 'Not working' : condition === 'working' ? 'Working' : condition} color={CONDITION_COLOR(condition)} />
				{extra}
			</View>
			<Thumbs media={media} size={48} />
		</Card>
	);
}
