import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, Share, View } from 'react-native';
import { router, type Href } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChevronRight, CircleAlert, CircleCheck, ExternalLink, FileText, Info, MapPin, Paperclip, Plus, RefreshCw, Share2, X } from 'lucide-react-native';
import type { Gps } from '@/hooks/useGps';
import { useGetCustomersQuery, type Customer } from '@/store/services/customersApi';
import { useCreateFieldContactMutation, type ContactKind, type FieldContact } from '@/store/services/fieldContactsApi';
import { useGetListItemsQuery } from '@/store/services/listsApi';
import { useGetBusinessUnitsQuery, orgErrorMessage, orgFieldErrors } from '@/store/services/orgApi';
import { useUploadProspectDocumentMutation, type CreateProspectInput } from '@/store/services/prospectsApi';
import { useUploadReceiptMutation, type ReceiptRef } from '@/store/services/scorecardsApi';
import type { ReportInput, SharedItem } from '@/store/services/activitiesApi';
import { GEOFENCE_TEXT, formatDistance, nearestFirst, type GeofenceStatus, type Point } from '@/utils/fieldActivity';
import { pickPhoto, photoForm, takePhoto } from '@/lib/upload';
import { toastError, toastSuccess } from '@/lib/toast';
import { useAppSelector } from '@/store/store';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import { Chip, SearchBox, Segmented, Select, Tag, TextArea } from '@/components/ui/kit';
import {
	EMPTY_DRAFT,
	KYC_FORM,
	MIN_AGE,
	PROSPECT_FORMS,
	PROSPECT_FORM_IDS,
	SALES_ORDER_FORM,
	answersForApi,
	checkStep,
	docType,
	filesFor,
	filesForApi,
	firstBadStep,
	isStarted,
	visibleFields,
	type FormDraft,
	type FormField,
	type ProspectFormDef,
	type ProspectFormId,
} from './prospectFormDefs';

// The web's components/features/activity: ActivityUi (GpsStrip, GeofenceNotice),
// CustomerPicker, ContactChooser, ReportFields, ProspectForms(+Wizard), and
// payments/ReceiptPicker, for the phone.

/** "Location captured / Getting your location…" with a retry. */
export function GpsStrip({ gps, onRetry, note }: { gps: Gps; onRetry: () => void; note?: string }) {
	const { colors } = useTheme();
	return (
		<View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: gps.state === 'error' ? colors.error : colors.border, backgroundColor: colors.surface }}>
			<MapPin size={20} color={gps.state === 'ok' ? colors.brandOrange : colors.textTertiary} />
			<Text tone="secondary" size={13} style={{ flex: 1 }}>
				{gps.state === 'locating' ? (
					'Getting your location…'
				) : gps.state === 'ok' ? (
					<>
						<Text weight="semibold" size={13}>
							Location captured
						</Text>{' '}
						(accurate to about {gps.accuracy} m){note ? `. ${note}` : ''}
					</>
				) : (
					gps.message || 'No location yet.'
				)}
			</Text>
			{gps.state !== 'locating' ? (
				<Pressable onPress={onRetry} accessibilityRole="button" hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
					<RefreshCw size={14} color={colors.brandOrangeText} />
					<Text tone="orange" weight="medium" size={13}>
						{gps.state === 'ok' ? 'Refresh' : 'Try again'}
					</Text>
				</Pressable>
			) : null}
		</View>
	);
}

/** What the geofence check said about a visit. */
export function GeofenceNotice({ status, distanceM, radiusM }: { status: GeofenceStatus; distanceM: number | null; radiusM: number }) {
	const { colors } = useTheme();
	const t = GEOFENCE_TEXT[status];
	const Icon = t.tone === 'ok' ? CircleCheck : t.tone === 'warn' ? CircleAlert : Info;
	const color = t.tone === 'ok' ? colors.success : t.tone === 'warn' ? colors.warning : colors.textTertiary;
	return (
		<View accessibilityRole="summary" style={{ flexDirection: 'row', gap: 12, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: color, backgroundColor: colors.surface }}>
			<Icon size={20} color={color} />
			<View style={{ flex: 1 }}>
				<Text weight="semibold" size={14}>
					{t.label}
					{distanceM != null ? ` · ${formatDistance(distanceM)} from the customer` : ''}
				</Text>
				<Text tone="secondary" size={13}>
					{t.help}
					{status === 'outside' ? ` Check-ins count as verified within ${radiusM} m.` : ''}
				</Text>
			</View>
		</View>
	);
}

/** Pick one of my customers, nearest first when the phone's location is known. */
export function CustomerPicker({ me, onPick, initialSearch = '', newLeadHref = '/sales/new-lead' }: { me: Point | null; onPick: (c: Customer) => void; initialSearch?: string; newLeadHref?: string }) {
	const { colors } = useTheme();
	const [search, setSearch] = useState(initialSearch);
	const [debounced, setDebounced] = useState(initialSearch);
	useEffect(() => {
		const t = setTimeout(() => setDebounced(search.trim()), 250);
		return () => clearTimeout(t);
	}, [search]);
	const { data, isFetching, isLoading } = useGetCustomersQuery({ search: debounced || undefined, limit: 50 });
	const rows = nearestFirst(data?.data ?? [], me, (c) => c.location);
	return (
		<View style={{ gap: 10 }}>
			<Text weight="medium" size={13} tone="secondary">
				Which customer?
			</Text>
			<SearchBox value={search} onChangeText={setSearch} placeholder="Search by name, phone or address" />
			{isLoading ? (
				<Skeleton style={{ height: 160 }} />
			) : rows.length === 0 ? (
				<View style={{ padding: 16, gap: 10, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'flex-start' }}>
					<Text tone="secondary">{debounced ? 'No customer of yours matches.' : "You don't have any customers yet."}</Text>
					<Button title="Add a new lead" variant="outline" icon={<Plus size={16} color={colors.textPrimary} />} onPress={() => router.push(newLeadHref as Href)} />
				</View>
			) : (
				<View style={{ borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, opacity: isFetching ? 0.7 : 1 }}>
					{rows.map(({ item: c, distanceM }, i) => (
						<Pressable key={c.id} onPress={() => onPick(c)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, minHeight: 56, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, backgroundColor: pressed ? colors.background : 'transparent' })}>
							<View style={{ flex: 1 }}>
								<Text weight="medium" size={14}>
									{c.name}
								</Text>
								<Text tone="tertiary" size={12} numberOfLines={1}>
									{[distanceM != null ? `${formatDistance(distanceM)} away` : null, c.category?.name, c.leadStatus?.name, c.address].filter(Boolean).join(' · ')}
								</Text>
							</View>
							<ChevronRight size={18} color={colors.textTertiary} />
						</Pressable>
					))}
				</View>
			)}
		</View>
	);
}

const KIND_LABEL: Record<ContactKind, string> = { DSA: 'DSA', AMBASSADOR: 'Ambassador', TECHNICIAN: 'Technician', BRAZER: 'Brazer', PARTNER: 'Service partner' };

/** DSAs and ambassadors who aren't on the CRM (field contacts): pick one, or add one on the spot. */
export function ContactChooser({ contacts, kinds, value, onPick, title = 'Not on the CRM', startAdding = false }: { contacts: FieldContact[]; kinds: ContactKind[]; value: string; onPick: (id: string) => void; title?: string; startAdding?: boolean }) {
	const { colors } = useTheme();
	const [search, setSearch] = useState('');
	const [adding, setAdding] = useState(startAdding);
	const [kind, setKind] = useState<ContactKind>(kinds[0] ?? 'DSA');
	const [name, setName] = useState('');
	const [phone, setPhone] = useState('');
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [create, { isLoading }] = useCreateFieldContactMutation();
	const shown = useMemo(() => {
		const q = search.trim().toLowerCase();
		return (q ? contacts.filter((c) => c.name.toLowerCase().includes(q) || (c.phone ?? '').includes(q)) : contacts).slice(0, 30);
	}, [contacts, search]);
	const save = async () => {
		if (name.trim().length < 2) {
			setErrors({ name: 'Give their name' });
			return toastError('Give their name');
		}
		try {
			const r = await create({ kind, name: name.trim(), phone: phone.trim() || null }).unwrap();
			toastSuccess(`${r.data.name} added`);
			onPick(r.data.id);
			setAdding(false);
			setName('');
			setPhone('');
			setErrors({});
		} catch (error) {
			setErrors(orgFieldErrors(error));
			toastError(orgErrorMessage(error));
		}
	};
	return (
		<View style={{ gap: 10 }}>
			<Text tone="tertiary" size={12}>
				{title} ({kinds.map((k) => `${KIND_LABEL[k]}s`).join(', ')})
			</Text>
			{contacts.length > 8 ? <SearchBox value={search} onChangeText={setSearch} placeholder="Search contacts" /> : null}
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
				{shown.map((c) => (
					<Chip key={c.id} on={value === c.id} onPress={() => onPick(c.id)} label={`${c.name} · ${[c.kindLabel, c.businessUnit?.name].filter(Boolean).join(' · ')}`} />
				))}
				{!adding ? (
					<Pressable onPress={() => setAdding(true)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, minHeight: 40 }}>
						<Plus size={16} color={colors.brandOrangeText} />
						<Text tone="orange" weight="medium" size={14}>
							Add someone
						</Text>
					</Pressable>
				) : null}
			</View>
			{adding ? (
				<View style={{ gap: 10, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border }}>
					{kinds.length > 1 ? <Segmented label="Who" size="sm" value={kind} onChange={setKind} options={kinds.map((k) => ({ value: k, label: KIND_LABEL[k] }))} /> : null}
					<Input label="Name" required value={name} onChangeText={setName} error={errors.name} />
					<Input label="Phone" keyboardType="phone-pad" value={phone} onChangeText={setPhone} error={errors.phone} />
					<View style={{ flexDirection: 'row', gap: 8 }}>
						<Button title="Cancel" size="sm" variant="outline" onPress={() => setAdding(false)} />
						<Button title="Add and pick" size="sm" loading={isLoading} onPress={save} />
					</View>
				</View>
			) : null}
		</View>
	);
}

/** Receipts for a payment: photos (or a picture of the transfer), up to 5 (web: payments/ReceiptPicker). */
export function ReceiptPicker({ value, onChange, hint }: { value: ReceiptRef[]; onChange: (r: ReceiptRef[]) => void; hint?: string }) {
	const { colors } = useTheme();
	const [upload, { isLoading }] = useUploadReceiptMutation();
	const add = async (from: 'camera' | 'library') => {
		const p = from === 'camera' ? await takePhoto() : await pickPhoto();
		if (p === 'denied') return toastError('Camera access unavailable or denied. Please grant camera permission.');
		if (!p) return;
		try {
			const r = await upload({ uri: p.uri, name: p.name, type: p.type } as unknown as File).unwrap();
			onChange([...value, r.data]);
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't upload the receipt. Try again."));
		}
	};
	return (
		<View style={{ gap: 8 }}>
			<Text weight="medium" size={13} tone="secondary">
				Receipt
			</Text>
			{hint ? (
				<Text tone="tertiary" size={12}>
					{hint}
				</Text>
			) : null}
			{value.map((r) => (
				<View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border }}>
					<Paperclip size={14} color={colors.textTertiary} />
					<Text size={13} numberOfLines={1} style={{ flex: 1 }}>
						{r.name}
					</Text>
					<Pressable onPress={() => onChange(value.filter((x) => x.key !== r.key))} accessibilityLabel="Remove receipt" hitSlop={8}>
						<X size={16} color={colors.textTertiary} />
					</Pressable>
				</View>
			))}
			{value.length < 5 ? (
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title={isLoading ? 'Uploading…' : 'Take photo'} size="sm" variant="outline" disabled={isLoading} onPress={() => void add('camera')} />
					<Button title="From gallery" size="sm" variant="outline" disabled={isLoading} onPress={() => void add('library')} />
				</View>
			) : null}
		</View>
	);
}

// ------------------------------------------------------------ prospect forms

/** The two forms' drafts, and the agent's notes for Sales Support. */
export type ProspectDrafts = Partial<Record<ProspectFormId, FormDraft>> & { notes?: string };
export const NOTES_MAX = 2000;
export const draftsStarted = (drafts: ProspectDrafts = {}) => PROSPECT_FORM_IDS.some((id) => isStarted(drafts[id])) || Boolean(drafts.notes?.trim());

let draftOwner = 'me';
/** Whose drafts these are (set by the Log screen from the signed-in person). */
export const setDraftOwner = (id: string) => {
	draftOwner = id || 'me';
};
const draftStoreKey = (key: string) => `prospect-forms:${draftOwner}:${key}`;
export const loadDrafts = async (key: string): Promise<ProspectDrafts> => {
	try {
		const raw = await AsyncStorage.getItem(draftStoreKey(key));
		return raw ? (JSON.parse(raw) as ProspectDrafts) : {};
	} catch {
		return {};
	}
};
const saveDrafts = (key: string, drafts: ProspectDrafts) => {
	void (draftsStarted(drafts) ? AsyncStorage.setItem(draftStoreKey(key), JSON.stringify(drafts)) : AsyncStorage.removeItem(draftStoreKey(key))).catch(() => undefined);
};
export const clearDrafts = (key: string) => void AsyncStorage.removeItem(draftStoreKey(key)).catch(() => undefined);

/** Problems with the prospect forms that stop the visit being saved. */
export const checkProspectForms = (drafts: ProspectDrafts = {}, noneMessage = 'Fill one of the prospect forms, or untick Prospect Customer') => {
	const e: Record<string, string> = {};
	const unfinished = PROSPECT_FORM_IDS.filter((id) => isStarted(drafts[id]) && !drafts[id]?.submitted);
	if (unfinished.length) e.prospectForms = `Finish and submit the ${unfinished.map((id) => PROSPECT_FORMS[id].button).join(' and ')} form, or clear it`;
	else if (!PROSPECT_FORM_IDS.some((id) => drafts[id]?.submitted)) e.prospectForms = noneMessage;
	return e;
};

/** The prospect Sales Support gets from the submitted forms. */
export const prospectFromForms = (drafts: ProspectDrafts, fallback: { name?: string; phone?: string; address?: string; businessUnitId?: string }): CreateProspectInput => {
	const sales = drafts.salesOrder?.submitted ? answersForApi(SALES_ORDER_FORM, drafts.salesOrder) : undefined;
	const kyc = drafts.kyc?.submitted ? answersForApi(KYC_FORM, drafts.kyc) : undefined;
	const files = PROSPECT_FORM_IDS.flatMap((id) => (drafts[id]?.submitted ? filesForApi(PROSPECT_FORMS[id], drafts[id]!) : []));
	return {
		customerName: sales?.prospectName || kyc?.customerName || fallback.name || 'Prospect',
		phone: sales?.phone || kyc?.phone || fallback.phone || '',
		email: sales?.email || kyc?.email || undefined,
		address: sales?.address || kyc?.address || fallback.address || undefined,
		businessUnitId: sales?.businessUnitId || fallback.businessUnitId || undefined,
		questions: { ...(sales ? { salesOrder: sales } : {}), ...(kyc ? { kyc } : {}), ...(drafts.notes?.trim() ? { notes: drafts.notes.trim() } : {}) },
		documents: files,
	};
};

const adultBornBy = () => {
	const d = new Date();
	d.setFullYear(d.getFullYear() - MIN_AGE);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** One question of a prospect form. */
function Question({ form, field: f, draft, error, businessUnits, setAnswer, onRemoveFile, onAttached }: { form: ProspectFormDef; field: FormField; draft: FormDraft; error?: string; businessUnits: { id: string; name: string }[]; setAnswer: (key: string, v: string) => void; onRemoveFile: (id: string) => void; onAttached: (doc: FormDraft['files'][number]) => void }) {
	const { colors } = useTheme();
	const [upload, { isLoading }] = useUploadProspectDocumentMutation();
	const value = draft.answers[f.key] ?? '';
	const attach = async (from: 'camera' | 'library') => {
		const p = from === 'camera' ? await takePhoto() : await pickPhoto();
		if (p === 'denied') return toastError('Camera access unavailable or denied. Please grant camera permission.');
		if (!p) return;
		try {
			const res = await upload(photoForm('file', p)).unwrap();
			onAttached({ id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, type: docType(form.id, f.key), title: f.label, url: res.data.url, name: p.name, verified: false, uploadedAt: new Date().toISOString() });
			toastSuccess(`${f.label}: file attached`);
		} catch (err) {
			toastError(orgErrorMessage(err, "Couldn't upload the file. Try again."));
		}
	};
	switch (f.type) {
		case 'radio':
			return (
				<View style={{ gap: 8 }}>
					<Text weight="medium" size={14}>
						{f.label}
						{f.required ? <Text tone="error"> *</Text> : null}
					</Text>
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{(f.options ?? []).map((o) => (
							<Chip key={o} on={value === o} onPress={() => setAnswer(f.key, o)} label={o} />
						))}
					</View>
					{f.otherOption && value === f.otherOption ? <Input label={`What ${f.label.toLowerCase()}?`} value={draft.answers[`${f.key}Other`] ?? ''} onChangeText={(v) => setAnswer(`${f.key}Other`, v)} /> : null}
					{error ? (
						<Text tone="error" size={12}>
							{error}
						</Text>
					) : null}
				</View>
			);
		case 'date':
			return (
				<View style={{ gap: 4 }}>
					<DatePicker label={f.label} value={value} onChange={(v) => setAnswer(f.key, v ?? '')} max={f.birthDate ? adultBornBy() : undefined} required={f.required} />
					{error ? (
						<Text tone="error" size={12}>
							{error}
						</Text>
					) : null}
				</View>
			);
		case 'select':
		case 'businessUnit':
			return (
				<View style={{ gap: 4 }}>
					<Select label={`${f.label}${f.required ? ' *' : ''}`} placeholder="Choose" options={f.type === 'businessUnit' ? businessUnits.map((b) => ({ value: b.id, label: b.name })) : (f.options ?? []).map((o) => ({ value: o, label: o }))} value={value} onChange={(v) => setAnswer(f.key, v)} />
					{error ? (
						<Text tone="error" size={12}>
							{error}
						</Text>
					) : null}
				</View>
			);
		case 'upload': {
			const files = filesFor(draft, form.id, f.key);
			const max = f.maxFiles ?? 1;
			return (
				<View style={{ gap: 8 }}>
					<Text weight="medium" size={14}>
						{f.label}
						{f.required ? <Text tone="error"> *</Text> : null}
					</Text>
					<Text tone="tertiary" size={12}>
						{f.imageOnly ? 'Take or upload 1 photo.' : max === 1 ? 'Upload 1 supported file.' : `Upload up to ${max} supported files.`} Max {f.maxMb ?? 10} MB{max === 1 ? '' : ' per file'}.{f.hint ? ` ${f.hint}` : ''}
					</Text>
					{files.map((file) => (
						<View key={file.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border }}>
							<FileText size={14} color={colors.textTertiary} />
							<Text size={13} numberOfLines={1} style={{ flex: 1 }} onPress={() => void Linking.openURL(file.url)}>
								{file.name || file.title}
							</Text>
							<Pressable onPress={() => onRemoveFile(file.id!)} accessibilityLabel={`Remove ${file.name || 'file'}`} hitSlop={8}>
								<X size={16} color={colors.textTertiary} />
							</Pressable>
						</View>
					))}
					{files.length < max ? (
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<Button title={isLoading ? 'Uploading…' : 'Take photo'} size="sm" variant="outline" disabled={isLoading} onPress={() => void attach('camera')} />
							{<Button title="From gallery" size="sm" variant="outline" disabled={isLoading} onPress={() => void attach('library')} />}
						</View>
					) : null}
					{error ? (
						<Text tone="error" size={12}>
							{error}
						</Text>
					) : null}
				</View>
			);
		}
		default:
			return <Input label={`${f.label}${f.required ? ' *' : ''}`} value={value} onChangeText={(v) => setAnswer(f.key, f.digits ? v.replace(/\D/g, '').slice(0, f.digits) : v)} placeholder={f.placeholder} keyboardType={f.type === 'email' ? 'email-address' : f.type === 'tel' ? 'phone-pad' : f.type === 'number' || f.digits ? 'number-pad' : 'default'} autoCapitalize={f.type === 'email' ? 'none' : 'sentences'} error={error} />;
	}
}

/** One prospect form, page by page like the Google Form it replaces (web: ProspectFormWizard). */
function ProspectFormWizard({ form, draft, onChange, onClose, prefill, sendsWhen }: { form: ProspectFormDef; draft: FormDraft; onChange: (d: FormDraft) => void; onClose: () => void; prefill: Record<string, string>; sendsWhen: string }) {
	const { colors } = useTheme();
	const [step, setStep] = useState(0);
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [confirmClear, setConfirmClear] = useState(false);
	const businessUnits = useGetBusinessUnitsQuery().data?.data ?? [];
	const page = form.steps[step]!;
	const last = step === form.steps.length - 1;
	const update = (d: Partial<FormDraft>) => onChange({ ...draft, ...d, submitted: false });
	const setAnswer = (key: string, v: string) => {
		update({ answers: { ...draft.answers, [key]: v } });
		if (errors[key]) setErrors(({ [key]: _gone, ...rest }) => rest);
	};
	const goTo = (i: number) => {
		setStep(i);
		setErrors({});
	};
	const showErrors = (e: Record<string, string>) => {
		setErrors(e);
		toastError(`${Object.keys(e).length === 1 ? 'One question needs' : `${Object.keys(e).length} questions need`} an answer on this page`);
	};
	const next = () => {
		const e = checkStep(form, page, draft);
		if (Object.keys(e).length) return showErrors(e);
		goTo(step + 1);
	};
	const submit = () => {
		const bad = firstBadStep(form, draft);
		if (bad >= 0) {
			goTo(bad);
			return showErrors(checkStep(form, form.steps[bad]!, draft));
		}
		onChange({ ...draft, submitted: true });
		toastSuccess(`${form.button} form ready. It goes to Sales Support ${sendsWhen}.`);
		onClose();
	};
	return (
		<Sheet visible onClose={onClose} title={form.title} maxHeight="95%">
			<View style={{ padding: 16, gap: 16 }}>
				<View style={{ borderRadius: RADIUS, padding: 14, backgroundColor: colors.brandOrange }}>
					<Text weight="semibold" size={15} style={{ color: '#FFFFFF' }}>
						{page.title}
					</Text>
					<Text size={12} style={{ color: '#FFFFFF' }}>
						Page {step + 1} of {form.steps.length} · * Indicates required question
					</Text>
				</View>
				{visibleFields(page, draft.answers).map((f) => (
					<View key={f.key} style={{ padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: errors[f.key] ? colors.error : colors.border, backgroundColor: colors.surface }}>
						<Question
							form={form}
							field={f}
							draft={draft}
							error={errors[f.key]}
							businessUnits={businessUnits}
							setAnswer={setAnswer}
							onRemoveFile={(id) => update({ files: draft.files.filter((x) => x.id !== id) })}
							onAttached={(doc) => {
								onChange({ ...draft, files: [...draft.files, doc], submitted: false });
								setErrors(({ [f.key]: _gone, ...rest }) => rest);
							}}
						/>
					</View>
				))}
				{last ? (
					<Text tone="tertiary" size={12}>
						Submit marks the form ready. It goes to Sales Support {sendsWhen}.
					</Text>
				) : null}
				<View style={{ flexDirection: 'row', gap: 8 }}>
					{step > 0 ? <Button title="Back" variant="outline" style={{ flex: 1 }} onPress={() => goTo(step - 1)} /> : null}
					<Button
						title="Save draft"
						variant="outline"
						style={{ flex: 1 }}
						onPress={() => {
							toastSuccess('Draft saved on this device. Come back to it to finish.');
							onClose();
						}}
					/>
					<Button title={last ? 'Submit' : 'Next'} style={{ flex: 1 }} onPress={last ? submit : next} />
				</View>
				{confirmClear ? (
					<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
						<Text size={13} style={{ flex: 1 }}>
							Clear every answer and file?
						</Text>
						<Button
							title="Yes, clear"
							size="sm"
							variant="danger"
							onPress={() => {
								onChange({ ...EMPTY_DRAFT, answers: { ...prefill } });
								setConfirmClear(false);
								goTo(0);
							}}
						/>
						<Button title="Keep" size="sm" variant="outline" onPress={() => setConfirmClear(false)} />
					</View>
				) : (
					<Button title="Clear form" variant="ghost" onPress={() => setConfirmClear(true)} />
				)}
			</View>
		</Sheet>
	);
}

/** Prospect Customer on a visit or call: the two forms as buttons, and notes for Sales Support (web: ProspectForms). */
export function ProspectForms({ draftKey, drafts, onChange, customer, businessUnitId, today, error, sendsWhen = 'when you save the visit' }: { draftKey: string; drafts: ProspectDrafts; onChange: (d: ProspectDrafts) => void; customer?: { name?: string; phone?: string | null; address?: string | null }; businessUnitId?: string; today: string; error?: string; sendsWhen?: string }) {
	const { colors } = useTheme();
	const userName = useAppSelector((s) => s.auth.user?.name) ?? '';
	const [open, setOpen] = useState<ProspectFormId | null>(null);
	const save = (next: ProspectDrafts) => {
		saveDrafts(draftKey, next);
		onChange(next);
	};
	const set = (id: ProspectFormId, d: FormDraft) => save({ ...drafts, [id]: d });
	const sales = drafts.salesOrder?.answers ?? {};
	const prefill: Record<ProspectFormId, Record<string, string>> = {
		salesOrder: { prospectDate: today, responsibleUser: userName, prospectName: customer?.name ?? '', phone: customer?.phone ?? '', address: customer?.address ?? '', businessUnitId: businessUnitId ?? '' },
		kyc: { customerName: sales.prospectName || customer?.name || '', phone: sales.phone || customer?.phone || '', address: sales.address || customer?.address || '' },
	};
	const withPrefill = (id: ProspectFormId): FormDraft => {
		const d = drafts[id] ?? EMPTY_DRAFT;
		const answers = { ...d.answers };
		for (const [k, v] of Object.entries(prefill[id])) if (!answers[k]?.trim() && v) answers[k] = v;
		return { ...d, answers };
	};
	return (
		<View style={{ gap: 12 }}>
			{PROSPECT_FORM_IDS.map((id) => {
				const form = PROSPECT_FORMS[id];
				const d = drafts[id];
				const state = d?.submitted ? 'ready' : isStarted(d) ? 'draft' : 'new';
				return (
					<Pressable
						key={id}
						onPress={() => {
							set(id, withPrefill(id));
							setOpen(id);
						}}
						accessibilityRole="button"
						style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderRadius: RADIUS, borderWidth: 1, borderColor: state === 'ready' ? colors.brandOrange : colors.border, backgroundColor: colors.surface }}
					>
						<View style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: colors.brandOrangeSoft, alignItems: 'center', justifyContent: 'center' }}>
							<FileText size={16} color={colors.brandOrange} />
						</View>
						<View style={{ flex: 1, gap: 4 }}>
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
								<Text weight="semibold" size={14}>
									{form.button}
								</Text>
								{state === 'ready' ? <Tag text="Ready ✓" tone="ok" /> : state === 'draft' ? <Tag text="Draft" tone="warn" /> : <Tag text="Not started" />}
							</View>
							<Text tone="secondary" size={12}>
								{form.blurb}
							</Text>
						</View>
						<ChevronRight size={18} color={colors.textTertiary} style={{ alignSelf: 'center' }} />
					</Pressable>
				);
			})}
			<Text size={12} style={{ color: error ? colors.error : colors.textTertiary }}>
				{error ?? `Submitted forms go to Sales Support ${sendsWhen}. Unfinished ones stay as drafts on this device.`}
			</Text>
			<TextArea label="Additional notes (optional)" value={drafts.notes ?? ''} onChangeText={(v) => save({ ...drafts, notes: v })} max={NOTES_MAX} placeholder="Anything Sales Support should know or act on: what you saw, issues, the customer's requests…" />
			{open ? <ProspectFormWizard form={PROSPECT_FORMS[open]} draft={drafts[open] ?? EMPTY_DRAFT} onChange={(d) => set(open, d)} onClose={() => setOpen(null)} prefill={prefill[open]} sendsWhen={sendsWhen} /> : null}
		</View>
	);
}

// ------------------------------------------------------------ report fields

/** Form state for a report (web: ReportFields ReportState). */
export interface ReportState {
	summary: string;
	outcomeStatusId: string;
	nextStep: string;
	followUpDate: string;
	isLead: boolean;
	saleValue: string;
	productLineIds: string[];
	sharedItems: SharedItem[];
	angazaHandoff: boolean;
	isProspecting?: boolean;
	prospectForms?: ProspectDrafts;
	locationName?: string;
	businessUnitId?: string;
	paymentAmount?: string;
	paymentReference?: string;
	paymentReceipts?: ReceiptRef[];
}
export const EMPTY_REPORT: ReportState = { summary: '', outcomeStatusId: '', nextStep: '', followUpDate: '', isLead: false, saleValue: '', productLineIds: [], sharedItems: [], angazaHandoff: false, isProspecting: false, prospectForms: {}, locationName: '', businessUnitId: '', paymentAmount: '', paymentReference: '', paymentReceipts: [] };
const amountOf = (s?: string) => Number(String(s ?? '').replace(/[₦,\s]/g, ''));
export const toReportInput = (r: ReportState): ReportInput => ({
	summary: r.summary.trim() || undefined,
	outcomeStatusId: r.outcomeStatusId || undefined,
	nextStep: r.nextStep.trim() || undefined,
	followUpDate: r.followUpDate || undefined,
	isLead: r.isLead || undefined,
	saleValue: r.saleValue.trim() ? Number(r.saleValue.replace(/,/g, '')) : undefined,
	productLineIds: r.productLineIds.length ? r.productLineIds : undefined,
	sharedItems: r.sharedItems.length ? r.sharedItems : undefined,
	angazaHandoff: r.angazaHandoff || undefined,
	locationName: r.locationName?.trim() || undefined,
	businessUnitId: r.businessUnitId || undefined,
	payment: r.paymentAmount?.trim() ? { amount: amountOf(r.paymentAmount), reference: r.paymentReference?.trim() || undefined, receipts: r.paymentReceipts?.length ? r.paymentReceipts : undefined } : undefined,
});
export const isProspecting = (r: ReportState) => Boolean(r.isProspecting || r.nextStep.toLowerCase().includes('prospect'));
export const checkReport = (r: ReportState, { summaryRequired }: { summaryRequired: boolean }) => {
	const e: Record<string, string> = {};
	if (summaryRequired && !r.summary.trim()) e.summary = 'Summarise the conversation briefly';
	if (r.saleValue.trim() && !(Number(r.saleValue.replace(/,/g, '')) >= 0)) e.saleValue = 'Enter an amount in naira';
	if (r.paymentAmount?.trim() && !(amountOf(r.paymentAmount) > 0)) e.paymentAmount = 'Enter the amount paid, in naira';
	if (!r.paymentAmount?.trim() && r.paymentReceipts?.length) e.paymentAmount = 'Enter the amount on the receipt';
	if (isProspecting(r)) Object.assign(e, checkProspectForms(r.prospectForms));
	return e;
};

/** The report part of a visit or call: summary, lead status, next step and follow-up, lead or sale, products, what was shared, payment, Angaza. */
export function ReportFields({ value, onChange, errors, today, summaryRequired, angazaUrl, customerName, customer, prospectDraftKey, compact }: { value: ReportState; onChange: React.Dispatch<React.SetStateAction<ReportState>>; errors: Record<string, string>; today: string; summaryRequired: boolean; angazaUrl?: string | null; customerName?: string; customer?: { name?: string; phone?: string | null; address?: string | null }; prospectDraftKey?: string; compact?: boolean }) {
	const { colors } = useTheme();
	const statuses = useGetListItemsQuery({ list: 'lead-statuses' }).data?.data ?? [];
	const products = useGetListItemsQuery({ list: 'product-lines' }).data?.data ?? [];
	const set = <K extends keyof ReportState>(key: K, v: ReportState[K]) => onChange((prev) => ({ ...prev, [key]: v }));
	const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
	const chosen = products.filter((p) => value.productLineIds.includes(p.id));
	// Back on a visit or call with prospect forms left unfinished on this phone: open them again.
	useEffect(() => {
		if (!prospectDraftKey || compact) return;
		void loadDrafts(prospectDraftKey).then((saved) => {
			if (draftsStarted(saved)) onChange((prev) => ({ ...prev, isProspecting: true, prospectForms: { ...saved, ...prev.prospectForms } }));
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [prospectDraftKey]);
	const toggleProspecting = () => onChange((prev) => (isProspecting(prev) ? { ...prev, isProspecting: false, nextStep: prev.nextStep.toLowerCase().includes('prospect') ? '' : prev.nextStep } : { ...prev, isProspecting: true, nextStep: prev.nextStep || 'Prospect Customer' }));
	const share = async (title: string, url: string, item: SharedItem) => {
		try {
			const r = await Share.share({ title, message: `${title}: ${url}`, url });
			if (r.action !== Share.dismissedAction) onChange((prev) => (prev.sharedItems.includes(item) ? prev : { ...prev, sharedItems: [...prev.sharedItems, item] }));
		} catch {
			/* cancelled */
		}
	};
	const label = (t: string) => (
		<Text weight="medium" size={13} tone="secondary">
			{t}
		</Text>
	);
	return (
		<View style={{ gap: 20 }}>
			<TextArea label={`Conversation summary${summaryRequired ? ' *' : ''}`} value={value.summary} onChangeText={(v) => set('summary', v)} error={errors.summary} placeholder={compact ? 'Optional: anything worth noting' : 'Who you met, what they said, what they need'} />
			{!compact && statuses.length > 0 ? (
				<View style={{ gap: 8 }}>
					{label('Lead status now')}
					<View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{statuses.map((s) => (
							<Chip key={s.id} on={value.outcomeStatusId === s.id} onPress={() => onChange((prev) => ({ ...prev, outcomeStatusId: prev.outcomeStatusId === s.id ? '' : s.id }))} label={s.name} />
						))}
					</View>
					<Text tone="tertiary" size={12}>
						Leave it if nothing changed.
					</Text>
				</View>
			) : null}
			{products.length > 0 ? (
				<View style={{ gap: 8 }}>
					{label('Interested in')}
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{products.map((p) => (
							<Chip key={p.id} on={value.productLineIds.includes(p.id)} onPress={() => onChange((prev) => ({ ...prev, productLineIds: toggle(prev.productLineIds, p.id) }))} label={p.name} />
						))}
					</View>
				</View>
			) : null}
			{!compact ? (
				<>
					<View style={{ gap: 8 }}>
						<Input
							label="Next step"
							value={value.nextStep}
							onChangeText={(v) => onChange((prev) => ({ ...prev, nextStep: v, ...(v.toLowerCase().includes('prospect') ? { isProspecting: true } : {}) }))}
							error={errors.nextStep}
							placeholder="e.g. Prospect Customer, Send price list"
						/>
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
							{['🎯 Prospect Customer', 'Send Price List', 'Follow-up Visit', 'Schedule Demo'].map((s) => {
								const isChosen = value.nextStep === s || (s === '🎯 Prospect Customer' && isProspecting(value));
								return (
									<Pressable
										key={s}
										onPress={() => (s === '🎯 Prospect Customer' ? toggleProspecting() : onChange((prev) => ({ ...prev, nextStep: s, isProspecting: false })))}
										accessibilityRole="button"
										accessibilityState={{ selected: isChosen }}
										style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: isChosen ? 0 : 1, borderColor: colors.border, backgroundColor: isChosen ? colors.brandOrange : colors.background }}
									>
										<Text weight="semibold" size={12} style={{ color: isChosen ? '#FFFFFF' : colors.textSecondary }}>
											{s}
										</Text>
									</Pressable>
								);
							})}
						</View>
					</View>
					<View style={{ gap: 4 }}>
						<DatePicker
							label="Follow up on"
							value={value.followUpDate}
							onChange={(v) => set('followUpDate', v ?? '')}
							min={today}
							quickPicks={[
								['Tomorrow', 1],
								['In 3 days', 3],
								['Next week', 7],
							]}
						/>
						<Text tone="tertiary" size={12}>
							You&apos;ll see it on your home screen that day.
						</Text>
					</View>
					<Pressable onPress={toggleProspecting} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
						<View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: isProspecting(value) ? colors.brandOrange : colors.background }}>
							<Text weight="bold" size={11} style={{ color: isProspecting(value) ? '#FFFFFF' : colors.textSecondary, lineHeight: 13 }}>
								{isProspecting(value) ? '✓' : '+'}
							</Text>
						</View>
						<Text weight="medium" size={13} style={{ color: isProspecting(value) ? colors.brandOrangeText : colors.textSecondary }}>
							{isProspecting(value) ? 'Prospect forms open' : 'Log as prospect (KYC and sales request forms)'}
						</Text>
					</Pressable>
					{isProspecting(value) ? (
						<ProspectForms draftKey={prospectDraftKey ?? 'unsaved'} drafts={value.prospectForms ?? {}} onChange={(d) => onChange((prev) => ({ ...prev, prospectForms: d, isProspecting: true }))} customer={customer ?? { name: customerName }} businessUnitId={value.businessUnitId} today={today} error={errors.prospectForms} />
					) : null}
				</>
			) : null}
			{chosen.some((p) => p.documentUrl || p.priceListUrl) ? (
				<View style={{ gap: 8 }}>
					{label(`Share with ${customerName || 'the customer'}`)}
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{chosen.flatMap((p) => [
							p.documentUrl ? <Button key={`${p.id}-doc`} title={`${p.name} brochure`} variant="outline" icon={<Share2 size={16} color={colors.textPrimary} />} onPress={() => void share(`${p.name} brochure`, p.documentUrl!, 'brochure')} /> : null,
							p.priceListUrl ? <Button key={`${p.id}-price`} title={`${p.name} price list`} variant="outline" icon={<Share2 size={16} color={colors.textPrimary} />} onPress={() => void share(`${p.name} price list`, p.priceListUrl!, 'price_list')} /> : null,
						])}
					</View>
				</View>
			) : null}
			<View style={{ gap: 8 }}>
				{label('Shared today')}
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Chip on={value.sharedItems.includes('brochure')} onPress={() => onChange((prev) => ({ ...prev, sharedItems: toggle(prev.sharedItems, 'brochure') }))} label="Brochure" />
					<Chip on={value.sharedItems.includes('price_list')} onPress={() => onChange((prev) => ({ ...prev, sharedItems: toggle(prev.sharedItems, 'price_list') }))} label="Price list" />
				</View>
			</View>
			{!compact ? (
				<>
					<Pressable onPress={() => set('isLead', !value.isLead)} accessibilityRole="checkbox" accessibilityState={{ checked: value.isLead }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
						<View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1.5, borderColor: value.isLead ? colors.primary : colors.borderStrong, backgroundColor: value.isLead ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
							{value.isLead ? <CircleCheck size={12} color={colors.onPrimary} /> : null}
						</View>
						<Text size={14}>Count this customer as a lead</Text>
					</Pressable>
					<Input label="Sale value (₦)" keyboardType="numeric" value={value.saleValue} onChangeText={(v) => set('saleValue', v)} error={errors.saleValue} placeholder="Only if they bought" />
					<View style={{ gap: 12, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border }}>
						<Text weight="semibold" size={13}>
							Payment received
						</Text>
						<Text tone="tertiary" size={12}>
							Only if the customer paid on this visit or call. It goes on their payment history and your collections.
						</Text>
						<Input label="Amount paid (₦)" keyboardType="numeric" value={value.paymentAmount ?? ''} onChangeText={(v) => set('paymentAmount', v)} error={errors.paymentAmount} placeholder="Leave empty if nothing was paid" />
						<Input label="Reference (optional)" value={value.paymentReference ?? ''} onChangeText={(v) => set('paymentReference', v)} placeholder="Transaction or receipt number" />
						<ReceiptPicker value={value.paymentReceipts ?? []} onChange={(r) => set('paymentReceipts', r)} hint="A photo of the receipt or transfer. Optional: it can be added later from the customer's page." />
					</View>
				</>
			) : null}
			{!compact && angazaUrl ? (
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
					<Button
						title="Prospect on Angaza"
						variant="outline"
						icon={<ExternalLink size={16} color={colors.textPrimary} />}
						onPress={() => {
							set('angazaHandoff', true);
							void Linking.openURL(angazaUrl);
						}}
					/>
					{value.angazaHandoff ? <Tag text="Handed to Angaza" tone="ok" /> : null}
				</View>
			) : null}
		</View>
	);
}
