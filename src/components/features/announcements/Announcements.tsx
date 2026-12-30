import React, { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Check, Megaphone, Users } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { orgErrorMessage } from '@/store/services/orgApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { DEPARTMENT_LABEL, type DepartmentCode } from '@/utils/permissionModules';
import {
	SOUND_LABELS,
	STYLE_LABELS,
	textOn,
	useCreateAnnouncementMutation,
	useDeleteAnnouncementMutation,
	useEndAnnouncementMutation,
	useGetAnnouncementOptionsQuery,
	useGetAnnouncementViewsQuery,
	useGetAnnouncementsQuery,
	useUpdateAnnouncementMutation,
	type Announcement,
	type AnnouncementDetails,
	type AnnouncementInput,
	type AnnouncementOptions,
	type AnnouncementSound,
	type AnnouncementStatus,
	type AnnouncementStyle,
} from '@/store/services/announcementsApi';
import { previewAnnouncement } from '@/components/features/announcements/AnnouncementLayer';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, Chip, EmptyState, Pager, SearchBox, Segmented, Select, Tag, TextArea } from '@/components/ui/kit';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's app/sales/announcements + announcements/AnnouncementForm. Times are
// Lagos time (WAT, UTC+1), like the rest of the app.

const BRAND_ORANGE = '#F57E16';
const SWATCHES = [
	{ hex: BRAND_ORANGE, name: 'Koolboks orange' },
	{ hex: '#050711', name: 'Charcoal' },
	{ hex: '#6C8B7D', name: 'Sage' },
	{ hex: '#DC3545', name: 'Red' },
	{ hex: '#2563EB', name: 'Blue' },
	{ hex: '#7C3AED', name: 'Purple' },
	{ hex: '#FACC15', name: 'Yellow' },
];
const SOUNDS = Object.keys(SOUND_LABELS) as AnnouncementSound[];
const STYLES = Object.keys(STYLE_LABELS) as AnnouncementStyle[];
const SECONDS = [5, 8, 10, 15, 20, 30, 45, 60];
type EndChoice = 'never' | '1h' | '1d' | '3d' | '7d' | 'custom';
const END_CHOICES: { value: EndChoice; label: string; hours?: number }[] = [
	{ value: '1h', label: 'After 1 hour', hours: 1 },
	{ value: '1d', label: 'After 1 day', hours: 24 },
	{ value: '3d', label: 'After 3 days', hours: 72 },
	{ value: '7d', label: 'After 1 week', hours: 168 },
	{ value: 'custom', label: 'On a date I pick' },
	{ value: 'never', label: 'When I end it' },
];
const lagosIso = (date: string, time: string) => new Date(`${date}T${time || '00:00'}:00+01:00`).toISOString();
const lagosParts = (iso: string) => {
	const s = new Date(new Date(iso).getTime() + 3600_000).toISOString();
	return [s.slice(0, 10), s.slice(11, 16)] as const;
};
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

interface FormState {
	title: string;
	message: string;
	style: AnnouncementStyle;
	color: string;
	sound: AnnouncementSound;
	displaySeconds: number;
	everyone: boolean;
	roleIds: string[];
	regionIds: string[];
	startNow: boolean;
	startDate: string;
	startTime: string;
	end: EndChoice;
	endDate: string;
	endTime: string;
}
const emptyForm = (): FormState => ({ title: '', message: '', style: 'banner', color: BRAND_ORANGE, sound: 'chime', displaySeconds: 8, everyone: true, roleIds: [], regionIds: [], startNow: true, startDate: lagosToday(), startTime: '09:00', end: '1d', endDate: '', endTime: '18:00' });
const formFrom = (a: Announcement): FormState => {
	const [startDate, startTime] = lagosParts(a.startsAt);
	const [endDate, endTime] = a.endsAt ? lagosParts(a.endsAt) : ['', '18:00'];
	return { title: a.title, message: a.message, style: a.style, color: a.color, sound: a.sound, displaySeconds: a.displaySeconds, everyone: !a.audienceRoleIds.length && !a.audienceRegionIds.length, roleIds: a.audienceRoleIds, regionIds: a.audienceRegionIds, startNow: new Date(a.startsAt) <= new Date(), startDate, startTime, end: a.endsAt ? 'custom' : 'never', endDate, endTime };
};
/** The API body for a form, or the first problem with it (web: toInput). */
const toInput = (f: FormState, { keepStart }: { keepStart?: string } = {}): { input?: AnnouncementInput; error?: string } => {
	if (!f.title.trim()) return { error: 'Give the announcement a title.' };
	if (!f.message.trim()) return { error: 'Write the message.' };
	if (!f.everyone && !f.roleIds.length && !f.regionIds.length) return { error: 'Pick at least one role or region, or send it to everyone.' };
	if (!/^#[0-9a-f]{6}$/i.test(f.color.slice(0, 7))) return { error: 'Pick a colour (like #F57E16).' };
	let startsAt: string | undefined;
	if (!f.startNow) {
		if (!f.startDate) return { error: 'Pick the day it starts.' };
		if (!HHMM.test(f.startTime)) return { error: 'Give the start time like 09:00.' };
		startsAt = lagosIso(f.startDate, f.startTime);
	} else if (keepStart && new Date(keepStart) <= new Date()) startsAt = undefined;
	const from = startsAt ? new Date(startsAt) : new Date();
	let endsAt: string | null = null;
	const choice = END_CHOICES.find((c) => c.value === f.end);
	if (choice?.hours) endsAt = new Date(from.getTime() + choice.hours * 3600_000).toISOString();
	if (f.end === 'custom') {
		if (!f.endDate) return { error: 'Pick the day it ends.' };
		if (!HHMM.test(f.endTime)) return { error: 'Give the end time like 18:00.' };
		endsAt = lagosIso(f.endDate, f.endTime);
		if (new Date(endsAt) <= from) return { error: 'The end has to be after the start.' };
	}
	return { input: { title: f.title.trim(), message: f.message.trim(), style: f.style, color: f.color.slice(0, 7).toUpperCase(), sound: f.sound, displaySeconds: f.displaySeconds, audienceRoleIds: f.everyone ? [] : f.roleIds, audienceRegionIds: f.everyone ? [] : f.regionIds, ...(startsAt && { startsAt }), endsAt } };
};
const previewOf = (input: AnnouncementInput) => ({ ...input, id: `preview-${input.title}` });

function AnnouncementForm({ form, setForm, options }: { form: FormState; setForm: (f: FormState) => void; options?: AnnouncementOptions }) {
	const { colors } = useTheme();
	const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm({ ...form, [key]: value });
	const toggle = (key: 'roleIds' | 'regionIds', id: string) => set(key, form[key].includes(id) ? form[key].filter((x) => x !== id) : [...form[key], id]);
	const [today] = useState(lagosToday);
	return (
		<View style={{ gap: 14 }}>
			<Input label="Title" required value={form.title} onChangeText={(v) => set('title', v.slice(0, 120))} placeholder="e.g. Sales meeting moved to 3 PM" />
			<TextArea label="Message *" value={form.message} onChangeText={(v) => set('message', v.slice(0, 2000))} rows={4} max={2000} placeholder="What everyone needs to know" />
			<Text weight="medium" size={13}>
				How it appears
			</Text>
			{STYLES.map((s) => {
				const on = form.style === s;
				return (
					<Pressable key={s} onPress={() => set('style', s)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: 10, borderWidth: on ? 2 : 1, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : colors.surface }}>
						<View style={{ width: 8, borderRadius: 4, backgroundColor: form.color }} />
						<View style={{ flex: 1, gap: 2 }}>
							<Text weight="semibold" size={13}>
								{STYLE_LABELS[s].label}
							</Text>
							<Text tone="secondary" size={12}>
								{STYLE_LABELS[s].about}
							</Text>
						</View>
						{on ? <Check size={16} color={colors.brandOrangeText} /> : null}
					</Pressable>
				);
			})}
			{form.style === 'banner' ? <Select label="Stays on screen for" options={SECONDS.map((n) => ({ value: String(n), label: `${n} seconds` }))} value={String(form.displaySeconds)} onChange={(v) => set('displaySeconds', Number(v))} /> : null}
			<Text weight="medium" size={13}>
				Colour
			</Text>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
				{SWATCHES.map((s) => {
					const on = s.hex.toLowerCase() === form.color.toLowerCase();
					return (
						<Pressable key={s.hex} onPress={() => set('color', s.hex)} accessibilityRole="radio" accessibilityLabel={s.name} accessibilityState={{ selected: on }} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: s.hex, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 3 : 1, borderColor: on ? colors.brandOrange : colors.border }}>
							{on ? <Check size={15} color={textOn(s.hex)} /> : null}
						</Pressable>
					);
				})}
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 8 }}>
					<View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: /^#[0-9a-f]{6}$/i.test(form.color) ? form.color : 'transparent', borderWidth: 1, borderColor: colors.border }} />
					<TextInput value={form.color} onChangeText={(v) => set('color', v.trim().slice(0, 7))} autoCapitalize="characters" accessibilityLabel="Any colour (hex)" style={{ width: 80, height: 36, color: colors.textPrimary }} />
				</View>
			</View>
			<Select label="Sound" options={SOUNDS.map((s) => ({ value: s, label: SOUND_LABELS[s] }))} value={form.sound} onChange={(v) => set('sound', v)} />
			<Text tone="tertiary" size={12} style={{ marginTop: -8 }}>
				Rings once when it appears on the web (phones buzz). People who switched sounds off in their settings won’t hear it.
			</Text>
			<Segmented label="Who sees it" value={form.everyone ? 'everyone' : 'some'} onChange={(v) => set('everyone', v === 'everyone')} options={[{ value: 'everyone', label: 'Everyone' }, { value: 'some', label: 'Only some roles or regions' }]} />
			{!form.everyone ? (
				<>
					<Text weight="medium" size={13}>
						Roles
					</Text>
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{(options?.roles ?? []).map((r) => (
							<Chip key={r.id} label={r.name} on={form.roleIds.includes(r.id)} onPress={() => toggle('roleIds', r.id)} />
						))}
					</View>
					<Text weight="medium" size={13}>
						Regions
					</Text>
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{(options?.regions ?? []).map((r) => (
							<Chip key={r.id} label={r.name} on={form.regionIds.includes(r.id)} onPress={() => toggle('regionIds', r.id)} />
						))}
					</View>
					<Text tone="tertiary" size={12}>
						With both picked, it goes to people in those roles who are also in those regions.
					</Text>
				</>
			) : null}
			<Segmented label="When" value={form.startNow ? 'now' : 'later'} onChange={(v) => set('startNow', v === 'now')} options={[{ value: 'now', label: 'Send now' }, { value: 'later', label: 'Schedule for later' }]} />
			{!form.startNow ? (
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<View style={{ flex: 1 }}>
						<DatePicker label="Starts on" required min={today} value={form.startDate} onChange={(v) => set('startDate', v ?? '')} />
					</View>
					<View style={{ width: 110 }}>
						<Input label="At (HH:MM)" value={form.startTime} onChangeText={(v) => set('startTime', v)} placeholder="09:00" />
					</View>
				</View>
			) : null}
			<Select label="Ends" options={END_CHOICES.map((c) => ({ value: c.value, label: c.label }))} value={form.end} onChange={(v) => set('end', v)} />
			{form.end === 'custom' ? (
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<View style={{ flex: 1 }}>
						<DatePicker label="Ends on" required min={form.startNow ? today : form.startDate} value={form.endDate} onChange={(v) => set('endDate', v ?? '')} />
					</View>
					<View style={{ width: 110 }}>
						<Input label="At (HH:MM)" value={form.endTime} onChangeText={(v) => set('endTime', v)} placeholder="18:00" />
					</View>
				</View>
			) : null}
		</View>
	);
}

/** Announcements of one department (web: app/<department>/announcements). */
export default function Announcements({ department }: { department: Exclude<DepartmentCode, 'SHARED'> }) {
	const { canAccess } = usePrivilege();
	const canCreate = canAccess('announcements', 'create');
	const [tab, setTab] = useState<'create' | 'previous'>('previous');
	const counts = useGetAnnouncementsQuery({ limit: 1, department }).data?.counts;
	const deptLabel = DEPARTMENT_LABEL[department];
	return (
		<Page>
			<PageHeading title="Announcements" subtitle={`Put a message on ${department !== 'SALES' ? `the ${deptLabel} team’s` : 'the Sales team’s'} screens, or only some roles' or regions': a banner that goes away by itself, a pop-up they must click, or a scrolling marquee.`} />
			<View style={{ gap: 14 }}>
				<Segmented label="Announcements" value={tab} onChange={setTab} options={[{ value: 'previous', label: `Previous announcements${counts?.all ? ` (${counts.all})` : ''}` }, ...(canCreate ? [{ value: 'create' as const, label: 'Create announcement' }] : [])]} />
				{tab === 'create' && canCreate ? <CreateTab department={department} onSent={() => setTab('previous')} /> : <PreviousTab department={department} />}
			</View>
		</Page>
	);
}

function CreateTab({ department, onSent }: { department: string; onSent: () => void }) {
	const options = useGetAnnouncementOptionsQuery({ department });
	useApiError(options.isError, options.error, "Couldn't load the roles and regions.");
	const [form, setForm] = useState<FormState>(emptyForm);
	const [create, { isLoading }] = useCreateAnnouncementMutation();
	const preview = () => {
		const { input, error } = toInput(form);
		if (error || !input) return toastError(error ?? 'Check the form.');
		previewAnnouncement(previewOf(input));
	};
	const send = async () => {
		const { input, error } = toInput(form);
		if (error || !input) return toastError(error ?? 'Check the form.');
		try {
			const r = await create({ ...input, department }).unwrap();
			toastSuccess(r.data.status === 'scheduled' ? `Scheduled for ${when(r.data.startsAt)}.` : 'Announcement sent.');
			setForm(emptyForm());
			onSent();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't send the announcement."));
		}
	};
	return (
		<View style={{ gap: 14 }}>
			<AnnouncementForm form={form} setForm={setForm} options={options.data?.data} />
			<Button title={form.startNow ? 'Send announcement' : 'Schedule announcement'} loading={isLoading} onPress={send} />
			<View style={{ flexDirection: 'row', gap: 8 }}>
				<Button title="Preview on my screen" variant="outline" style={{ flex: 1 }} onPress={preview} />
				<Button title="Clear" variant="ghost" disabled={isLoading} onPress={() => setForm(emptyForm())} />
			</View>
		</View>
	);
}

const STATUS_TONE: Record<AnnouncementStatus, 'ok' | 'warn' | undefined> = { live: 'ok', scheduled: 'warn', ended: undefined };
const STATUS_LABEL: Record<AnnouncementStatus, string> = { live: 'Live', scheduled: 'Scheduled', ended: 'Ended' };

function PreviousTab({ department }: { department: string }) {
	const { canAccess } = usePrivilege();
	const canEdit = canAccess('announcements', 'edit');
	const canDelete = canAccess('announcements', 'delete');
	const canCreate = canAccess('announcements', 'create');
	const [status, setStatus] = useState<AnnouncementStatus | ''>('');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [page, setPage] = useState(1);
	const [editing, setEditing] = useState<AnnouncementDetails | null>(null);
	const [deleting, setDeleting] = useState<AnnouncementDetails | null>(null);
	const [viewsOf, setViewsOf] = useState<AnnouncementDetails | null>(null);
	const [endAnnouncement] = useEndAnnouncementMutation();
	useEffect(() => {
		const h = setTimeout(() => (setQuery(search.trim()), setPage(1)), 300);
		return () => clearTimeout(h);
	}, [search]);
	const list = useGetAnnouncementsQuery({ status: status || undefined, search: query || undefined, page, limit: 20, department });
	useApiError(list.isError, list.error, "Couldn't load the announcements.");
	const d = list.data;
	const endNow = async (a: AnnouncementDetails) => {
		try {
			await endAnnouncement(a.id).unwrap();
			toastSuccess(`"${a.title}" has ended.`);
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't end the announcement."));
		}
	};
	const filters: { id: AnnouncementStatus | ''; label: string; n?: number }[] = [
		{ id: '', label: 'All', n: d?.counts.all },
		{ id: 'live', label: 'Live', n: d?.counts.live },
		{ id: 'scheduled', label: 'Scheduled', n: d?.counts.scheduled },
		{ id: 'ended', label: 'Ended', n: d?.counts.ended },
	];
	return (
		<View style={{ gap: 12 }}>
			<Segmented label="Status" size="sm" value={status} onChange={(v) => (setStatus(v), setPage(1))} options={filters.map((f) => ({ value: f.id, label: `${f.label}${f.n != null ? ` (${f.n})` : ''}` }))} />
			<SearchBox value={search} onChangeText={setSearch} placeholder="Search title or message" />
			{list.isError ? (
				<EmptyState icon={Megaphone} title="Announcements aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => list.refetch()} />} />
			) : list.isLoading || !d ? (
				[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 110 }} />)
			) : d.data.length === 0 ? (
				status || query ? (
					<EmptyState icon={Megaphone} title="No announcements match" message="Try another status or search." />
				) : (
					<EmptyState icon={Megaphone} title="No announcements yet" message={canCreate ? 'Announcements you send show up here, with who has seen each one.' : 'Announcements sent from the office show up here.'} />
				)
			) : (
				<View style={{ gap: 12, opacity: list.isFetching ? 0.7 : 1 }}>
					{d.data.map((a) => (
						<AnnouncementRow key={a.id} a={a} onViews={() => setViewsOf(a)} onEdit={canEdit ? () => setEditing(a) : undefined} onEnd={canEdit && a.status !== 'ended' ? () => void endNow(a) : undefined} onDelete={canDelete ? () => setDeleting(a) : undefined} />
					))}
					<Pager page={page} pages={d.pagination.totalPages} onChange={setPage} />
				</View>
			)}
			{editing ? <EditSheet a={editing} department={department} onClose={() => setEditing(null)} /> : null}
			{deleting ? <DeleteSheet a={deleting} onClose={() => setDeleting(null)} /> : null}
			{viewsOf ? <ViewsSheet a={viewsOf} onClose={() => setViewsOf(null)} /> : null}
		</View>
	);
}

function AnnouncementRow({ a, onViews, onEdit, onEnd, onDelete }: { a: AnnouncementDetails; onViews: () => void; onEdit?: () => void; onEnd?: () => void; onDelete?: () => void }) {
	const { colors } = useTheme();
	const audience = a.audience.everyone ? 'Everyone' : [...a.audience.roles.map((r) => r.name), ...a.audience.regions.map((r) => r.name)].join(', ');
	const ack = a.style === 'modal' ? `${a.stats.dismissed} clicked Got it` : a.style === 'marquee' ? `${a.stats.dismissed} closed it` : null;
	return (
		<Card padded>
			<View style={{ flexDirection: 'row', gap: 12 }}>
				<View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: a.color, alignItems: 'center', justifyContent: 'center' }}>
					<Text weight="bold" size={13} style={{ color: textOn(a.color) }}>
						{a.title.slice(0, 1).toUpperCase()}
					</Text>
				</View>
				<View style={{ flex: 1, gap: 6 }}>
					<Text weight="semibold" size={15}>
						{a.title}
					</Text>
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
						<Tag text={STATUS_LABEL[a.status]} tone={STATUS_TONE[a.status]} />
						<Tag text={STYLE_LABELS[a.style].label} />
						{a.sound !== 'none' ? <Tag text={SOUND_LABELS[a.sound]} /> : null}
					</View>
					<Text tone="secondary" size={13} numberOfLines={2}>
						{a.message}
					</Text>
					<Text tone="tertiary" size={12}>
						{audience} · {a.status === 'scheduled' ? 'starts' : 'from'} {when(a.startsAt)}
						{a.endedAt ? ` · ended ${when(a.endedAt)}` : a.endsAt ? ` · ${a.status === 'ended' ? 'ended' : 'ends'} ${when(a.endsAt)}` : ' · until ended'}
						{a.createdBy?.name ? ` · by ${a.createdBy.name}` : ''}
					</Text>
					<Pressable onPress={onViews} accessibilityRole="link" hitSlop={6}>
						<Text size={12} weight="medium" style={{ color: colors.brandOrangeText }}>
							Seen by {a.stats.seen} of {a.stats.audience}
							{ack ? ` · ${ack}` : ''}
						</Text>
					</Pressable>
				</View>
			</View>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
				<Button title="Preview" size="sm" variant="outline" onPress={() => previewAnnouncement(a)} />
				{onEdit ? <Button title="Edit" size="sm" variant="outline" onPress={onEdit} /> : null}
				{onEnd ? <Button title={a.status === 'scheduled' ? 'Cancel' : 'End now'} size="sm" variant="outline" onPress={onEnd} /> : null}
				{onDelete ? <Button title="Delete" size="sm" variant="ghost" onPress={onDelete} /> : null}
			</View>
		</Card>
	);
}

function EditSheet({ a, department, onClose }: { a: AnnouncementDetails; department: string; onClose: () => void }) {
	const options = useGetAnnouncementOptionsQuery({ department });
	const [form, setForm] = useState<FormState>(() => formFrom(a));
	const [showAgain, setShowAgain] = useState(false);
	const [update, { isLoading }] = useUpdateAnnouncementMutation();
	const save = async () => {
		const { input, error } = toInput(form, { keepStart: a.startsAt });
		if (error || !input) return toastError(error ?? 'Check the form.');
		try {
			await update({ id: a.id, ...input, showAgain }).unwrap();
			toastSuccess('Announcement updated.');
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't save the changes."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Edit announcement" maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<AnnouncementForm form={form} setForm={setForm} options={options.data?.data} />
				{a.stats.seen > 0 ? (
					<View style={{ flexDirection: 'row' }}>
						<Chip on={showAgain} onPress={() => setShowAgain(!showAgain)} label={`Show it again to the ${a.stats.seen} who already saw it`} />
					</View>
				) : null}
				<Button title="Save changes" loading={isLoading} onPress={save} />
			</View>
		</Sheet>
	);
}

function DeleteSheet({ a, onClose }: { a: AnnouncementDetails; onClose: () => void }) {
	const [remove, { isLoading }] = useDeleteAnnouncementMutation();
	const confirm = async () => {
		try {
			await remove(a.id).unwrap();
			toastSuccess('Announcement deleted.');
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't delete the announcement."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Delete this announcement?">
			<View style={{ padding: 16, gap: 12 }}>
				<Text size={14}>
					“{a.title}” and the record of who saw it will be removed for good.
					{a.status === 'live' ? ' It also comes off everyone’s screen now.' : ''}
				</Text>
				{a.status !== 'ended' ? (
					<Text tone="secondary" size={13}>
						To take it down but keep the record, use End now instead.
					</Text>
				) : null}
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Keep it" variant="outline" style={{ flex: 1 }} onPress={onClose} />
					<Button title="Delete" variant="danger" style={{ flex: 1 }} loading={isLoading} onPress={confirm} />
				</View>
			</View>
		</Sheet>
	);
}

function ViewsSheet({ a, onClose }: { a: AnnouncementDetails; onClose: () => void }) {
	const { colors } = useTheme();
	const { data, isLoading, isError, error } = useGetAnnouncementViewsQuery(a.id);
	useApiError(isError, error, "Couldn't load who saw it.");
	const [show, setShow] = useState<'all' | 'seen' | 'not'>('all');
	const people = (data?.data ?? []).filter((p) => (show === 'all' ? true : show === 'seen' ? p.seenAt : !p.seenAt));
	const ackLabel = a.style === 'modal' ? 'Clicked Got it' : 'Closed it';
	return (
		<Sheet visible onClose={onClose} title={`Who saw "${a.title}"`} maxHeight="90%">
			<View style={{ padding: 16, gap: 12 }}>
				<Segmented
					label="Show"
					size="sm"
					value={show}
					onChange={setShow}
					options={[
						{ value: 'all', label: `Everyone (${a.stats.audience})` },
						{ value: 'seen', label: `Seen (${a.stats.seen})` },
						{ value: 'not', label: `Not yet (${Math.max(0, a.stats.audience - a.stats.seen)})` },
					]}
				/>
				{isLoading ? (
					<Skeleton style={{ height: 180 }} />
				) : people.length === 0 ? (
					<EmptyState icon={Users} title={show === 'not' ? 'Everyone has seen it' : 'Nobody here yet'} message={show === 'seen' ? 'People show up here once it has appeared on their screen.' : 'Nobody in this audience.'} />
				) : (
					people.map((p, i) => (
						<View key={p.id} style={{ gap: 4, paddingTop: i ? 10 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
							<Text size={13}>
								{p.name} <Text tone="tertiary" size={13}>{[p.role, p.region].filter(Boolean).join(' · ')}</Text>
							</Text>
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
								{p.dismissedAt && a.style !== 'banner' ? <Tag text={`${ackLabel} ${when(p.dismissedAt)}`} tone="ok" /> : null}
								{p.seenAt ? !p.dismissedAt || a.style === 'banner' ? <Tag text={`Seen ${when(p.seenAt)}`} /> : null : <Tag text="Not yet" tone="warn" />}
							</View>
						</View>
					))
				)}
			</View>
		</Sheet>
	);
}
