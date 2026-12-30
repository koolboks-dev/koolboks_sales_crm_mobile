import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useCan } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { orgErrorMessage, orgFieldErrors } from '@/store/services/orgApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { useGetCustomersQuery } from '@/store/services/customersApi';
import {
	useAddCalendarEventMutation,
	useGetCalendarEventQuery,
	useGetCalendarPeopleQuery,
	useGetCalendarQuery,
	useGetColleaguesQuery,
	useUpdateCalendarEventMutation,
	type AlertStyle,
	type CalendarDepartment,
	type CalendarItem,
	type CalendarPerson,
	type EventInput,
	type EventKind,
} from '@/store/services/calendarApi';
import type { ModuleId } from '@/utils/permissionModules';
import { EVENT_KINDS, REMINDER_OPTIONS, colourOf, daysOf, itemsOn, layersFor, localHhmm, localYmd, monthGrid, rangeFor, step, timeRange, toInstant, viewTitle, weekDays, type CalendarView, type LayerId } from '@/utils/calendar';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import GoogleCalendarSync from './GoogleCalendarSync';
import { Card, Chip, EmptyState, SearchBox, Segmented, Select, TextArea } from '@/components/ui/kit';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's calendar/CalendarPage, CalendarViews, EventEditor and
// EventDetails: each department's calendar (appointments, meetings, reminders,
// and what's planned elsewhere). Month shows a day's agenda under it; Week and
// Day are agendas on a phone; List is everything coming up. Google Calendar
// sync is set up on the web.

const VIEWS: { value: CalendarView; label: string }[] = [
	{ value: 'month', label: 'Month' },
	{ value: 'week', label: 'Week' },
	{ value: 'day', label: 'Day' },
	{ value: 'list', label: 'List' },
];
const DEPT: Partial<Record<CalendarDepartment, { module: ModuleId; mine: string; theirs: string; empty: string; everyone?: boolean }>> = {
	SALES: { module: 'calendar', mine: 'Your appointments, follow-ups and plans, with reminders before each one.', theirs: 'appointments, follow-ups and plans.', empty: 'Appointments you add, follow-ups and visit lists show here.' },
	AFTER_SALES: { module: 'afterSalesCalendar', mine: 'Your appointments, jobs and time on site, with reminders before each one.', theirs: 'appointments, jobs and time on site.', empty: 'Appointments you add, and the jobs assigned to you, show here.' },
	CUSTOMER_SUCCESS: { module: 'csCalendar', mine: 'Your appointments, follow-ups and SLA deadlines, with reminders before each one.', theirs: 'appointments, follow-ups and SLA deadlines.', empty: 'Appointments you add, your follow-ups and your tickets’ deadlines show here.' },
	REPOSSESSION: { module: 'repoCalendar', mine: 'Your appointments, assignments, deadlines and field visits, with reminders before each one.', theirs: 'appointments, assignments and field visits.', empty: 'Appointments you add, and your assignments and visits, show here.' },
};
const ALERT_STYLES: { value: AlertStyle; label: string }[] = [
	{ value: 'toast', label: 'A pop-up note' },
	{ value: 'banner', label: 'A banner' },
	{ value: 'popup', label: 'An announcement' },
	{ value: 'none', label: 'Nothing in the app' },
];
const reminderLabel = (m: number) => (m === 0 ? 'At the time' : m < 60 ? `${m} min before` : m < 1440 ? `${m / 60} h before` : '1 day before');
const isYmd = (s?: string | null): s is string => Boolean(s && /^\d{4}-\d{2}-\d{2}$/.test(s));
const longDay = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const plusMinutes = (hhmm: string, mins: number) => {
	const [h, m] = hhmm.split(':').map(Number);
	const t = Math.min(23 * 60 + 59, h! * 60 + m! + mins);
	return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

type EditorStart = { event?: CalendarItem; date?: string; time?: string; ownerId?: string };

export default function CalendarPage({ department = 'SALES' }: { department?: CalendarDepartment }) {
	const { colors } = useTheme();
	const d = DEPT[department] ?? { module: 'calendar' as ModuleId, mine: 'Your appointments and events, public holidays, and alerts on the day.', theirs: 'appointments and events.', empty: 'Events you add, and public holidays, show here.', everyone: true };
	const LAYERS = layersFor(department);
	const params = useLocalSearchParams<{ view?: string; date?: string; event?: string }>();
	const [today] = useState(lagosToday);
	const role = useCan(d.module);
	const can = d.everyone ? { ...role, create: true, edit: true, delete: true } : role;
	const [view, setView] = useState<CalendarView>(VIEWS.some((v) => v.value === params.view) ? (params.view as CalendarView) : 'month');
	const [anchor, setAnchor] = useState(isYmd(params.date) ? params.date : today);
	const [selected, setSelected] = useState(anchor);
	const [staffId, setStaffId] = useState('');
	const [hidden, setHidden] = useState<LayerId[]>([]);
	const [openId, setOpenId] = useState<string | null>(params.event ?? null);
	const [openItem, setOpenItem] = useState<CalendarItem | null>(null);
	const [editing, setEditing] = useState<EditorStart | null>(null);
	const range = rangeFor(view, anchor);
	const { data, isLoading, isError, error, refetch } = useGetCalendarQuery({ ...range, department, staffId: staffId || undefined }, { pollingInterval: 120_000 });
	useApiError(isError, error, "Couldn't load the calendar.");
	const people = useGetCalendarPeopleQuery(department).data?.data ?? [];
	const me = data && !staffId ? data.person.id : (people[0]?.id ?? '');
	const viewingOther = Boolean(staffId && staffId !== me);
	const linked = useGetCalendarEventQuery({ id: openId ?? '', department }, { skip: !openId || Boolean(openItem) });
	const linkedItem = linked.data?.data;
	useEffect(() => {
		if (!linkedItem) return;
		const t = setTimeout(() => (setOpenItem(linkedItem), setAnchor(linkedItem.date), setSelected(linkedItem.date)), 0);
		return () => clearTimeout(t);
	}, [linkedItem]);
	const items = useMemo(() => (data?.data ?? []).filter((i) => !hidden.includes(i.source as LayerId)), [data, hidden]);
	const sourcesPresent = new Set((data?.data ?? []).map((i) => i.source));
	const counts: Record<string, number> = {};
	for (const i of data?.data ?? []) counts[i.source] = (counts[i.source] ?? 0) + 1;
	const canAdd = can.create && (!viewingOther || people.some((p) => p.id === staffId));
	const addAt = (date: string) => canAdd && setEditing({ date: date < today ? today : date, ownerId: staffId || undefined });
	const go = (dir: 1 | -1) => {
		const next = step(view, anchor, dir);
		setAnchor(next);
		setSelected(view === 'month' ? (next.slice(0, 7) === today.slice(0, 7) ? today : next) : next);
	};
	const open = (i: CalendarItem) => (setOpenItem(i), setOpenId(i.id));
	const close = () => (setOpenItem(null), setOpenId(null));
	const agenda = (day: string) => {
		const list = itemsOn(items, day);
		return (
			<View key={day} style={{ gap: 6 }}>
				<View style={{ flexDirection: 'row', alignItems: 'center' }}>
					<Text weight="semibold" size={13} style={{ flex: 1, color: day === today ? colors.brandOrangeText : colors.textPrimary }}>
						{longDay(day)}
						{day === today ? ' · Today' : ''}
					</Text>
					{canAdd && day >= today ? <Button title="Add" size="sm" variant="ghost" onPress={() => addAt(day)} /> : null}
				</View>
				{list.length ? (
					list.map((i) => <ItemRow key={`${i.id}-${day}`} item={i} onPress={() => open(i)} />)
				) : (
					<Text tone="tertiary" size={12}>
						Nothing on this day.
					</Text>
				)}
			</View>
		);
	};
	const weeks = view === 'month' ? monthGrid(anchor) : [];
	const listDays = view === 'list' ? [...new Set(items.flatMap((i) => [daysOf(i)[0]]))].filter((x) => x >= range.from).sort() : [];
	return (
		<Page>
			<PageHeading title="Calendar" subtitle={viewingOther ? `${data?.person.name ?? ''}'s ${d.theirs}` : d.mine} right={canAdd ? <Button title="New" size="sm" onPress={() => addAt(view === 'month' || view === 'list' ? selected : anchor)} /> : undefined} />
			{!viewingOther ? <View style={{ flexDirection: 'row', marginBottom: 10 }}><GoogleCalendarSync /></View> : null}
			<View style={{ gap: 12 }}>
				{people.some((p) => p.id !== me) ? <Select label="Whose calendar" options={[{ value: '', label: 'Mine' }, ...people.filter((p) => p.id !== me).map((p) => ({ value: p.id, label: `${p.name}${p.positionLabel ? ` · ${p.positionLabel}` : ''}` }))]} value={staffId} onChange={setStaffId} /> : null}
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
					<Button title="Today" size="sm" variant="outline" onPress={() => (setAnchor(today), setSelected(today))} />
					<Pressable onPress={() => go(-1)} accessibilityRole="button" accessibilityLabel="Back" style={{ padding: 8 }}>
						<ChevronLeft size={20} color={colors.textPrimary} />
					</Pressable>
					<Pressable onPress={() => go(1)} accessibilityRole="button" accessibilityLabel="Forward" style={{ padding: 8 }}>
						<ChevronRight size={20} color={colors.textPrimary} />
					</Pressable>
					<Text weight="semibold" size={15} accessibilityLiveRegion="polite" style={{ flex: 1 }} numberOfLines={1}>
						{viewTitle(view, anchor)}
					</Text>
				</View>
				<Segmented label="View" size="sm" stretch value={view} onChange={setView} options={VIEWS} />
				<View accessibilityLabel="Show on the calendar" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
					{LAYERS.filter((l) => l.id === 'event' || sourcesPresent.has(l.id) || hidden.includes(l.id)).map((l) => {
						const on = !hidden.includes(l.id);
						return (
							<Pressable key={l.id} onPress={() => setHidden((h) => (h.includes(l.id) ? h.filter((x) => x !== l.id) : [...h, l.id]))} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: on ? l.colour : colors.border, backgroundColor: on ? `${l.colour}14` : 'transparent' }}>
								<View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: l.colour }} />
								<Text size={12} tone={on ? 'primary' : 'tertiary'}>
									{l.label}
									{counts[l.id] ? ` ${counts[l.id]}` : ''}
								</Text>
							</Pressable>
						);
					})}
				</View>
				{isError ? (
					<EmptyState icon={CalendarDays} title="The calendar isn't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
				) : isLoading || !data ? (
					<Skeleton style={{ height: 360 }} />
				) : view === 'month' ? (
					<>
						<View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, overflow: 'hidden' }}>
							<View style={{ flexDirection: 'row', backgroundColor: colors.background }}>
								{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => (
									<Text key={w} tone="tertiary" size={11} style={{ flex: 1, textAlign: 'center', paddingVertical: 6 }}>
										{w}
									</Text>
								))}
							</View>
							{weeks.map((week) => (
								<View key={week[0]} style={{ flexDirection: 'row' }}>
									{week.map((day) => {
										const list = itemsOn(items, day);
										const sel = day === selected;
										const inMonth = day.slice(0, 7) === anchor.slice(0, 7);
										return (
											<Pressable key={day} onPress={() => setSelected(day)} onLongPress={() => addAt(day)} accessibilityRole="button" accessibilityLabel={`${longDay(day)}: ${list.length} on the calendar`} accessibilityState={{ selected: sel }} style={{ flex: 1, minHeight: 52, padding: 3, borderTopWidth: 1, borderLeftWidth: 1, borderColor: colors.border, backgroundColor: sel ? colors.brandOrangeSoft : undefined, opacity: inMonth ? 1 : 0.4 }}>
												<Text size={12} weight={day === today ? 'bold' : 'regular'} style={{ color: day === today ? colors.brandOrange : colors.textSecondary }}>
													{Number(day.slice(8))}
												</Text>
												<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2, marginTop: 2 }}>
													{list.slice(0, 4).map((i) => (
														<View key={i.id} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colourOf(i), opacity: i.status === 'cancelled' ? 0.35 : 1 }} />
													))}
												</View>
												{list.length > 4 ? (
													<Text size={9} tone="tertiary">
														+{list.length - 4}
													</Text>
												) : null}
											</Pressable>
										);
									})}
								</View>
							))}
						</View>
						<Card padded>{agenda(selected)}</Card>
					</>
				) : view === 'week' ? (
					<Card padded>
						<View style={{ gap: 14 }}>{weekDays(anchor).map((day) => agenda(day))}</View>
					</Card>
				) : view === 'day' ? (
					<Card padded>{agenda(anchor)}</Card>
				) : listDays.length === 0 ? (
					<EmptyState icon={CalendarDays} title="Nothing coming up" message={d.empty} />
				) : (
					<Card padded>
						<View style={{ gap: 14 }}>{listDays.map((day) => agenda(day))}</View>
					</Card>
				)}
			</View>
			{openItem ? (
				<EventDetails
					item={openItem}
					department={department}
					canEdit={can.edit}
					canCancel={can.delete || can.edit}
					onClose={close}
					onEdit={() => {
						const e = openItem;
						close();
						setEditing({ event: e });
					}}
				/>
			) : null}
			{editing ? <EventEditor start={editing} department={department} people={people} me={me} onClose={() => setEditing(null)} /> : null}
		</Page>
	);
}

function ItemRow({ item, onPress }: { item: CalendarItem; onPress: () => void }) {
	const { colors } = useTheme();
	const done = item.status === 'done';
	const cancelled = item.status === 'cancelled';
	return (
		<Pressable onPress={onPress} accessibilityRole="button" style={{ flexDirection: 'row', gap: 10, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, opacity: cancelled ? 0.55 : 1 }}>
			<View style={{ width: 4, borderRadius: 2, backgroundColor: colourOf(item) }} />
			<View style={{ flex: 1, gap: 2 }}>
				<Text weight="medium" size={14} style={{ textDecorationLine: cancelled ? 'line-through' : 'none' }}>
					{done ? '✓ ' : ''}
					{item.title}
				</Text>
				<Text tone="tertiary" size={12}>
					{[timeRange(item), item.kindLabel, item.customer?.name ?? item.contact?.name, item.location].filter(Boolean).join(' · ')}
				</Text>
				{item.detail ? (
					<Text tone="secondary" size={12} numberOfLines={2}>
						{item.detail}
					</Text>
				) : null}
			</View>
		</Pressable>
	);
}

function EventDetails({ item, department, canEdit, canCancel, onClose, onEdit }: { item: CalendarItem; department: CalendarDepartment; canEdit: boolean; canCancel: boolean; onClose: () => void; onEdit: () => void }) {
	const { colors } = useTheme();
	const [update, { isLoading }] = useUpdateCalendarEventMutation();
	const [finishing, setFinishing] = useState(false);
	const [outcome, setOutcome] = useState(item.outcome ?? '');
	const isEvent = item.source === 'event';
	const mine = isEvent && item.editable && canEdit;
	const [first, last] = daysOf(item);
	const who = item.customer ?? (item.contact?.name || item.contact?.phone ? { name: item.contact.name ?? 'Contact', phone: item.contact.phone } : null);
	const set = async (status: 'scheduled' | 'done' | 'cancelled', message: string) => {
		try {
			await update({ id: item.id, department, status, ...(status === 'done' ? { outcome: outcome.trim() || null } : {}) }).unwrap();
			toastSuccess(message);
			onClose();
		} catch (err) {
			toastError(orgErrorMessage(err));
		}
	};
	const line = (label: string, body: React.ReactNode) => (
		<View style={{ gap: 2 }}>
			<Text tone="tertiary" size={11}>
				{label}
			</Text>
			{typeof body === 'string' ? <Text size={14}>{body}</Text> : body}
		</View>
	);
	return (
		<Sheet visible onClose={onClose} title={item.kindLabel} maxHeight="95%">
			<View style={{ padding: 16, gap: 12 }}>
				<View style={{ flexDirection: 'row', gap: 10 }}>
					<View style={{ width: 5, borderRadius: 3, backgroundColor: colourOf(item) }} />
					<View style={{ flex: 1, gap: 2 }}>
						<Text weight="semibold" size={17}>
							{item.title}
						</Text>
						{isEvent && (item.status === 'done' || item.status === 'cancelled') ? (
							<Text size={12} weight="semibold" style={{ color: item.status === 'done' ? colors.success : colors.error }}>
								{item.status === 'done' ? 'Done' : 'Cancelled'}
							</Text>
						) : null}
						{item.detail ? (
							<Text tone="secondary" size={13}>
								{item.detail}
							</Text>
						) : null}
					</View>
				</View>
				{line('When', `${longDay(first)}${last !== first ? ` – ${longDay(last)}` : ''} · ${timeRange(item)}`)}
				{who
					? line(
							'With',
							<View style={{ gap: 2 }}>
								<Text size={14}>{who.name}</Text>
								{who.phone ? (
									<Pressable onPress={() => void Linking.openURL(`tel:${who.phone!.replace(/\s/g, '')}`)} accessibilityRole="link">
										<Text size={13} style={{ color: colors.brandOrangeText }}>
											Call {who.phone}
										</Text>
									</Pressable>
								) : null}
							</View>,
						)
					: null}
				{item.location
					? line(
							'Where',
							<Pressable onPress={() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location!)}`)} accessibilityRole="link">
								<Text size={14} style={{ color: colors.brandOrangeText }}>
									{item.location}
								</Text>
							</Pressable>,
						)
					: null}
				{item.meetingLink
					? line(
							'Meeting link',
							<Pressable onPress={() => void Linking.openURL(item.meetingLink!)} accessibilityRole="link">
								<Text size={14} numberOfLines={1} style={{ color: colors.brandOrangeText }}>
									{item.meetingLink}
								</Text>
							</Pressable>,
						)
					: null}
				{item.attendees?.length ? line('Also coming', item.attendees.map((a) => a.name).join(', ')) : null}
				{item.owner ? line('On the calendar of', item.owner.name) : null}
				{item.reminderMinutes?.length ? line('Reminders', item.reminderMinutes.map(reminderLabel).join(', ')) : null}
				{item.notes ? line('Notes', item.notes) : null}
				{item.outcome ? line('How it went', item.outcome) : null}
				{finishing ? (
					<>
						<TextArea label="How did it go? (optional)" value={outcome} onChangeText={setOutcome} />
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<Button title="Back" variant="outline" style={{ flex: 1 }} onPress={() => setFinishing(false)} />
							<Button title="Mark done" style={{ flex: 1 }} disabled={isLoading} onPress={() => void set('done', 'Marked done')} />
						</View>
					</>
				) : mine ? (
					item.status === 'cancelled' ? (
						<Button title="Restore" variant="outline" disabled={isLoading} onPress={() => void set('scheduled', 'Restored. Everyone on it was told.')} />
					) : (
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
							{item.status === 'scheduled' ? <Button title="Mark done" size="sm" onPress={() => setFinishing(true)} /> : <Button title="Not done" size="sm" variant="outline" disabled={isLoading} onPress={() => void set('scheduled', 'Back on the calendar')} />}
							<Button title="Edit" size="sm" variant="outline" onPress={onEdit} />
							{canCancel && item.status === 'scheduled' ? <Button title="Cancel it" size="sm" variant="ghost" disabled={isLoading} onPress={() => void set('cancelled', 'Cancelled. Everyone on it was told.')} /> : null}
						</View>
					)
				) : !isEvent && item.link ? (
					<Button title="Open" variant="outline" onPress={() => (onClose(), router.push(item.link as Href))} />
				) : null}
			</View>
		</Sheet>
	);
}

function EventEditor({ start, department, people, me, onClose }: { start: EditorStart; department: CalendarDepartment; people: (CalendarPerson & { positionLabel?: string | null })[]; me: string; onClose: () => void }) {
	const { colors } = useTheme();
	const e = start.event;
	const firstTime = start.time ?? '09:00';
	const sales = department === 'SALES';
	const [kind, setKind] = useState<EventKind>((e?.kind as EventKind) ?? 'appointment');
	const [title, setTitle] = useState(e?.title ?? '');
	const [allDay, setAllDay] = useState(e?.allDay ?? false);
	const [date, setDate] = useState(e ? (e.allDay ? e.date : localYmd(e.startsAt!)) : start.date!);
	const [endDate, setEndDate] = useState(e?.allDay ? (e.endDate ?? e.date) : start.date!);
	const [from, setFrom] = useState(e && !e.allDay ? localHhmm(e.startsAt!) : firstTime);
	const [to, setTo] = useState(e && !e.allDay ? localHhmm(e.endsAt!) : plusMinutes(firstTime, 60));
	const [ownerId, setOwnerId] = useState(e?.owner?.id ?? start.ownerId ?? me);
	const [customer, setCustomer] = useState<{ id: string; name: string; phone?: string | null } | null>(e?.customer ?? null);
	const [noCustomer, setNoCustomer] = useState(!sales || Boolean(e?.contact && !e.customer));
	const [contactName, setContactName] = useState(e?.contact?.name ?? '');
	const [contactPhone, setContactPhone] = useState(e?.contact?.phone ?? '');
	const [location, setLocation] = useState(e?.location ?? '');
	const [meetingLink, setMeetingLink] = useState(e?.meetingLink ?? '');
	const [attendees, setAttendees] = useState<CalendarPerson[]>(e?.attendees ?? []);
	const [reminders, setReminders] = useState<number[]>(e?.reminderMinutes ?? [30]);
	const [alertStyle, setAlertStyle] = useState<AlertStyle>(e?.alertStyle ?? 'toast');
	const [emailOnDay, setEmailOnDay] = useState(e?.emailOnDay ?? true);
	const [notes, setNotes] = useState(e?.notes ?? '');
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [customerSearch, setCustomerSearch] = useState('');
	const [peopleSearch, setPeopleSearch] = useState('');
	const customers = useGetCustomersQuery({ search: customerSearch.trim() || undefined, limit: 8 }, { skip: !sales || !customerSearch.trim() });
	const colleagues = useGetColleaguesQuery({ department, search: peopleSearch.trim() || undefined }, { skip: !peopleSearch.trim() });
	const [add, adding] = useAddCalendarEventMutation();
	const [update, updating] = useUpdateCalendarEventMutation();
	const invitable = (colleagues.data?.data ?? []).filter((c) => c.id !== ownerId && !attendees.some((a) => a.id === c.id));
	const save = async () => {
		const next: Record<string, string> = {};
		if (!title.trim()) next.title = 'Give it a title';
		if (!date) next.date = 'Pick the day';
		if (!allDay && (!HHMM.test(from) || !HHMM.test(to))) next.endsAt = 'Times like 09:00';
		else if (!allDay && to <= from) next.endsAt = 'It has to end after it starts';
		if (allDay && endDate && endDate < date) next.endDate = 'The end date is before the start date';
		setErrors(next);
		if (Object.keys(next).length) return toastError(Object.values(next)[0]!);
		const body: EventInput = {
			kind,
			title: title.trim(),
			allDay,
			...(allDay ? { date, endDate: endDate || date } : { startsAt: toInstant(date, from), endsAt: toInstant(date, to) }),
			location: location.trim() || null,
			meetingLink: meetingLink.trim() || null,
			customerId: noCustomer ? null : (customer?.id ?? null),
			contactName: noCustomer ? contactName.trim() || null : null,
			contactPhone: noCustomer ? contactPhone.trim() || null : null,
			attendeeIds: attendees.map((a) => a.id),
			reminderMinutes: reminders,
			alertStyle,
			emailOnDay,
			notes: notes.trim() || null,
		};
		try {
			if (e) await update({ id: e.id, department, ...body }).unwrap();
			else await add({ department, ...body, ownerId: ownerId !== me ? ownerId : undefined }).unwrap();
			toastSuccess(e ? 'Saved' : attendees.length ? `Added. ${attendees.length === 1 ? attendees[0]!.name : `${attendees.length} people`} will be told.` : 'Added to the calendar');
			onClose();
		} catch (err) {
			const fields = orgFieldErrors(err);
			if (Object.keys(fields).length) setErrors(fields);
			toastError(orgErrorMessage(err));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={e ? 'Edit' : 'New'} maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{EVENT_KINDS.map((k) => (
						<Chip key={k.value} on={kind === k.value} onPress={() => setKind(k.value)} label={k.label} />
					))}
				</View>
				<Input label="Title" required value={title} onChangeText={setTitle} error={errors.title} placeholder="e.g. Demo at Mama Put, Ikeja" />
				{!e && people.length > 1 ? <Select label="On whose calendar" options={people.map((p) => ({ value: p.id, label: p.id === me ? 'Mine' : `${p.name}${p.positionLabel ? ` · ${p.positionLabel}` : ''}` }))} value={ownerId} onChange={setOwnerId} /> : null}
				<View style={{ flexDirection: 'row' }}>
					<Chip on={allDay} onPress={() => setAllDay(!allDay)} label="All day" />
				</View>
				<DatePicker label={allDay ? 'From' : 'Day'} required value={date} onChange={(v) => (setDate(v ?? ''), endDate < (v ?? '') && setEndDate(v ?? ''))} />
				{allDay ? (
					<DatePicker label="To" min={date} value={endDate} onChange={(v) => setEndDate(v ?? '')} />
				) : (
					<View style={{ flexDirection: 'row', gap: 12 }}>
						<View style={{ flex: 1 }}>
							<Input label="Starts (HH:MM)" value={from} onChangeText={(v) => (setFrom(v), HHMM.test(v) && HHMM.test(from) && HHMM.test(to) && setTo(plusMinutes(v, Math.max(15, (Number(to.slice(0, 2)) * 60 + Number(to.slice(3))) - (Number(from.slice(0, 2)) * 60 + Number(from.slice(3)))))))} />
						</View>
						<View style={{ flex: 1 }}>
							<Input label="Ends (HH:MM)" value={to} onChangeText={setTo} error={errors.endsAt} />
						</View>
					</View>
				)}
				{sales ? (
					<View style={{ flexDirection: 'row' }}>
						<Chip on={noCustomer} onPress={() => setNoCustomer(!noCustomer)} label="Not a customer yet" />
					</View>
				) : null}
				{!noCustomer ? (
					customer ? (
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border }}>
							<Text size={14} style={{ flex: 1 }}>
								{customer.name}
								{customer.phone ? <Text tone="tertiary" size={12}>{` · ${customer.phone}`}</Text> : null}
							</Text>
							<Pressable onPress={() => setCustomer(null)} accessibilityRole="button" accessibilityLabel={`Remove ${customer.name}`} hitSlop={6}>
								<X size={16} color={colors.textSecondary} />
							</Pressable>
						</View>
					) : (
						<View style={{ gap: 6 }}>
							<SearchBox value={customerSearch} onChangeText={setCustomerSearch} placeholder="Find the customer by name or phone" />
							{(customers.data?.data ?? []).map((c) => (
								<Pressable key={c.id} onPress={() => (setCustomer({ id: c.id, name: c.name, phone: c.phone }), setCustomerSearch(''))} accessibilityRole="button" style={{ padding: 8 }}>
									<Text size={13}>
										{c.name} <Text tone="tertiary" size={12}>{c.phone}</Text>
									</Text>
								</Pressable>
							))}
						</View>
					)
				) : (
					<View style={{ flexDirection: 'row', gap: 12 }}>
						<View style={{ flex: 1 }}>
							<Input label="Their name" value={contactName} onChangeText={setContactName} />
						</View>
						<View style={{ flex: 1 }}>
							<Input label="Their phone" keyboardType="phone-pad" value={contactPhone} onChangeText={setContactPhone} />
						</View>
					</View>
				)}
				<Input label="Where" value={location} onChangeText={setLocation} placeholder="Address or place" />
				<Input label="Meeting link" value={meetingLink} onChangeText={setMeetingLink} placeholder="https://" autoCapitalize="none" keyboardType="url" />
				<Text weight="medium" size={13}>
					Who else comes
				</Text>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
					{attendees.map((a) => (
						<Chip key={a.id} on label={`${a.name} ×`} onPress={() => setAttendees(attendees.filter((x) => x.id !== a.id))} />
					))}
				</View>
				<SearchBox value={peopleSearch} onChangeText={setPeopleSearch} placeholder="Add a colleague" />
				{invitable.slice(0, 6).map((c) => (
					<Pressable key={c.id} onPress={() => (setAttendees([...attendees, c]), setPeopleSearch(''))} accessibilityRole="button" style={{ padding: 8 }}>
						<Text size={13}>{c.name}</Text>
					</Pressable>
				))}
				<Text weight="medium" size={13}>
					Remind me
				</Text>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
					{REMINDER_OPTIONS.map((m) => (
						<Chip key={m} on={reminders.includes(m)} onPress={() => setReminders(reminders.includes(m) ? reminders.filter((x) => x !== m) : [...reminders, m].sort((a, b) => a - b))} label={reminderLabel(m)} />
					))}
				</View>
				<Select label="On the day, in the app" options={ALERT_STYLES} value={alertStyle} onChange={setAlertStyle} />
				<View style={{ flexDirection: 'row' }}>
					<Chip on={emailOnDay} onPress={() => setEmailOnDay(!emailOnDay)} label="Email me that morning" />
				</View>
				<TextArea label="Notes" value={notes} onChangeText={setNotes} />
				<Button title={e ? 'Save' : 'Add to the calendar'} loading={adding.isLoading || updating.isLoading} onPress={save} />
			</View>
		</Sheet>
	);
}
