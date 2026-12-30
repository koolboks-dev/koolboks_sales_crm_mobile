// The Sales calendar's arithmetic (app/sales/calendar): which days a view
// shows, what falls on a day, where timed things sit in a day column and how
// they share it when they overlap, and the colours and words. Dates are
// 'YYYY-MM-DD'; times show in the phone's or computer's own time zone.
import type { CalendarItem } from '@/store/services/calendarApi';

export type CalendarView = 'month' | 'week' | 'day' | 'list';

const pad = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD plus n days (no time zone involved). */
export const addDays = (ymd: string, n: number) => {
	const d = new Date(`${ymd}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + n);
	return d.toISOString().slice(0, 10);
};

/** 0 = Monday … 6 = Sunday. */
export const weekdayIndex = (ymd: string) => (new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7;
export const mondayOf = (ymd: string) => addDays(ymd, -weekdayIndex(ymd));
export const monthStart = (ymd: string) => `${ymd.slice(0, 8)}01`;
export const addMonths = (ymd: string, n: number) => {
	const [y, m] = ymd.split('-').map(Number);
	const d = new Date(Date.UTC(y, m - 1 + n, 1));
	return d.toISOString().slice(0, 10);
};

/** The 6 weeks (Monday first) a month view shows. */
export const monthGrid = (ymd: string) => {
	const first = mondayOf(monthStart(ymd));
	return Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)));
};

export const weekDays = (ymd: string) => Array.from({ length: 7 }, (_, i) => addDays(mondayOf(ymd), i));

/** The days to fetch for a view (a day either side, for time zones). */
export const rangeFor = (view: CalendarView, anchor: string) => {
	if (view === 'month') {
		const g = monthGrid(anchor);
		return { from: g[0][0], to: g[5][6] };
	}
	if (view === 'week') return { from: addDays(mondayOf(anchor), -1), to: addDays(mondayOf(anchor), 7) };
	if (view === 'day') return { from: addDays(anchor, -1), to: addDays(anchor, 1) };
	return { from: addDays(anchor, -1), to: addDays(anchor, 30) };
};

/** Move a view a step back (-1) or forward (+1). */
export const step = (view: CalendarView, anchor: string, dir: 1 | -1) =>
	view === 'month' ? addMonths(anchor, dir) : view === 'week' ? addDays(anchor, 7 * dir) : view === 'day' ? addDays(anchor, dir) : addDays(anchor, 30 * dir);

/** "October 2026" / "26 Oct – 1 Nov 2026" / "Thursday 29 October" / "From 29 Oct". */
export const viewTitle = (view: CalendarView, anchor: string) => {
	const d = (ymd: string, o: Intl.DateTimeFormatOptions) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
	if (view === 'month') return d(anchor, { month: 'long', year: 'numeric' });
	if (view === 'week') {
		const [a, b] = [mondayOf(anchor), addDays(mondayOf(anchor), 6)];
		return `${d(a, { day: 'numeric', month: 'short' })} – ${d(b, { day: 'numeric', month: 'short', year: 'numeric' })}`;
	}
	if (view === 'day') return d(anchor, { weekday: 'long', day: 'numeric', month: 'long' });
	return `From ${d(anchor, { day: 'numeric', month: 'short' })}`;
};

/** The local (this device's) date of an instant. */
export const localYmd = (iso: string | Date) => {
	const d = new Date(iso);
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** Minutes after local midnight. */
export const localMinutes = (iso: string | Date) => {
	const d = new Date(iso);
	return d.getHours() * 60 + d.getMinutes();
};
/** 'HH:MM' (24 h, local) of an instant. */
export const localHhmm = (iso: string | Date) => {
	const d = new Date(iso);
	return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
/** A local date and 'HH:MM' → an ISO instant. */
export const toInstant = (ymd: string, hhmm: string) => {
	const [y, m, d] = ymd.split('-').map(Number);
	const [h, min] = hhmm.split(':').map(Number);
	return new Date(y, m - 1, d, h, min).toISOString();
};

/** "9:30 AM" */
export const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const timeRange = (it: Pick<CalendarItem, 'allDay' | 'startsAt' | 'endsAt'>) =>
	it.allDay || !it.startsAt ? 'All day' : it.endsAt && it.endsAt !== it.startsAt ? `${timeLabel(it.startsAt)} – ${timeLabel(it.endsAt)}` : timeLabel(it.startsAt);

/** The days something covers, in local dates. */
export const daysOf = (it: CalendarItem): [string, string] => {
	if (it.allDay || !it.startsAt) return [it.date, it.endDate ?? it.date];
	const start = localYmd(it.startsAt);
	// Ending exactly at midnight doesn't reach the next day.
	const end = it.endsAt && new Date(it.endsAt) > new Date(it.startsAt) ? localYmd(new Date(new Date(it.endsAt).getTime() - 1)) : start;
	return [start, end < start ? start : end];
};

export const isOn = (it: CalendarItem, ymd: string) => {
	const [a, b] = daysOf(it);
	return a <= ymd && ymd <= b;
};

/** What's on a day: all-day things first, then by time. */
export const itemsOn = (items: CalendarItem[], ymd: string) =>
	items
		.filter((it) => isOn(it, ymd))
		.sort((a, b) => (a.allDay === b.allDay ? (a.startsAt ?? a.date).localeCompare(b.startsAt ?? b.date) : a.allDay ? -1 : 1));

export interface Placed {
	item: CalendarItem;
	/** Minutes from midnight. */
	top: number;
	height: number;
	col: number;
	cols: number;
}

/**
 * Timed things in one day column: where each sits (clipped to the day) and,
 * when they overlap, side by side in columns (each cluster as wide as it needs).
 */
export const layoutDay = (items: CalendarItem[], ymd: string, minHeight = 20): Placed[] => {
	const timed = items
		.filter((it) => !it.allDay && it.startsAt && isOn(it, ymd))
		.map((item) => {
			const [s, e] = [new Date(item.startsAt!), new Date(item.endsAt ?? item.startsAt!)];
			const top = localYmd(s) < ymd ? 0 : localMinutes(s);
			const bottom = localYmd(e) > ymd ? 1440 : localMinutes(e);
			return { item, top, bottom: Math.max(bottom, top + minHeight) };
		})
		.sort((a, b) => a.top - b.top || b.bottom - a.bottom);
	const out: Placed[] = [];
	let cluster: (typeof timed[number] & { col: number })[] = [];
	let clusterEnd = -1;
	const flush = () => {
		const cols = Math.max(1, ...cluster.map((c) => c.col + 1));
		for (const c of cluster) out.push({ item: c.item, top: c.top, height: c.bottom - c.top, col: c.col, cols });
		cluster = [];
	};
	for (const t of timed) {
		if (t.top >= clusterEnd && cluster.length) flush();
		const taken = new Set(cluster.filter((c) => c.bottom > t.top).map((c) => c.col));
		let col = 0;
		while (taken.has(col)) col += 1;
		cluster.push({ ...t, col });
		clusterEnd = Math.max(clusterEnd, t.bottom);
	}
	if (cluster.length) flush();
	return out;
};

// ── Colours and words ───────────────────────────────────────────────────────

/** Each kind of thing's colour (a strong one for the bar and dot; the card is a tint of it). */
export const KIND_COLOUR: Record<string, string> = {
	appointment: '#F57E16',
	demo: '#C026D3',
	meeting: '#2563EB',
	call: '#0E9F6E',
	task: '#64748B',
	other: '#64748B',
	follow_up: '#D97706',
	visit_list: '#0891B2',
	call_list: '#0891B2',
	team_meeting: '#4F46E5',
	training: '#4F46E5',
	itinerary: '#7C3AED',
	leave: '#0D9488',
	booth_booking: '#DB2777',
	virtual_booking: '#DB2777',
	// After Sales
	job: '#2563EB',
	site_visit: '#0E9F6E',
	// Customer Success
	cs_follow_up: '#D97706',
	sla: '#DC2626',
	// Repossession
	assignment: '#7C3AED',
	deadline: '#DC2626',
	field_visit: '#0891B2',
	// CRM Teamspace
	crm_meeting: '#4F46E5',
	crm_call: '#0E9F6E',
	// Everyone
	birthday: '#DB2777',
	public_holiday: '#16A34A',
	observance: '#0D9488',
};
export const colourOf = (it: Pick<CalendarItem, 'source' | 'kind'>) => KIND_COLOUR[it.source === 'itinerary' ? 'itinerary' : it.kind] ?? '#64748B';

/** The legend, which is also the filter: what can be shown or hidden (Sales' calendar). */
export const LAYERS = [
	{ id: 'event', label: 'Appointments', colour: '#F57E16' },
	{ id: 'follow_up', label: 'Follow-ups', colour: '#D97706' },
	{ id: 'visit_plan', label: 'Visit lists', colour: '#0891B2' },
	{ id: 'team_meeting', label: 'Team meetings', colour: '#4F46E5' },
	{ id: 'itinerary', label: 'Itinerary', colour: '#7C3AED' },
	{ id: 'booking', label: 'Meeting bookings', colour: '#DB2777' },
	{ id: 'leave', label: 'Leave', colour: '#0D9488' },
	{ id: 'birthday', label: 'Birthdays', colour: '#DB2777' },
	{ id: 'holiday', label: 'Public holidays', colour: '#16A34A' },
] as const;
export type LayerId = CalendarItem['source'];
export interface Layer {
	id: LayerId;
	label: string;
	colour: string;
}

/** Each department's legend: appointments, then what its own work puts on the calendar. */
const DEPARTMENT_LAYERS: Record<NonNullable<CalendarItem['department']>, readonly Layer[]> = {
	SALES: LAYERS,
	AFTER_SALES: [
		{ id: 'event', label: 'Appointments', colour: '#F57E16' },
		{ id: 'job', label: 'Jobs', colour: '#2563EB' },
		{ id: 'site_visit', label: 'On site', colour: '#0E9F6E' },
		{ id: 'birthday', label: 'Birthdays', colour: '#DB2777' },
		{ id: 'holiday', label: 'Public holidays', colour: '#16A34A' },
	],
	CUSTOMER_SUCCESS: [
		{ id: 'event', label: 'Appointments', colour: '#F57E16' },
		{ id: 'cs_follow_up', label: 'Follow-ups', colour: '#D97706' },
		{ id: 'sla', label: 'SLA deadlines', colour: '#DC2626' },
		{ id: 'birthday', label: 'Birthdays', colour: '#DB2777' },
		{ id: 'holiday', label: 'Public holidays', colour: '#16A34A' },
	],
	REPOSSESSION: [
		{ id: 'event', label: 'Appointments', colour: '#F57E16' },
		{ id: 'assignment', label: 'Assignments', colour: '#7C3AED' },
		{ id: 'deadline', label: 'Deadlines', colour: '#DC2626' },
		{ id: 'field_visit', label: 'Field visits', colour: '#0891B2' },
		{ id: 'birthday', label: 'Birthdays', colour: '#DB2777' },
		{ id: 'holiday', label: 'Public holidays', colour: '#16A34A' },
	],
	CRM_TEAMSPACE: [
		{ id: 'event', label: 'Appointments', colour: '#F57E16' },
		{ id: 'crm_meeting', label: 'Meetings', colour: '#4F46E5' },
		{ id: 'crm_call', label: 'Calls to make', colour: '#0E9F6E' },
		{ id: 'birthday', label: 'Birthdays', colour: '#DB2777' },
		{ id: 'holiday', label: 'Public holidays', colour: '#16A34A' },
	],
	CREDIT: [
		{ id: 'event', label: 'Appointments', colour: '#F57E16' },
		{ id: 'birthday', label: 'Birthdays', colour: '#DB2777' },
		{ id: 'holiday', label: 'Public holidays', colour: '#16A34A' },
	],
	SCRAP4NEW: [
		{ id: 'event', label: 'Appointments', colour: '#F57E16' },
		{ id: 'birthday', label: 'Birthdays', colour: '#DB2777' },
		{ id: 'holiday', label: 'Public holidays', colour: '#16A34A' },
	],
	KOOLSPACE: [
		{ id: 'event', label: 'Appointments', colour: '#F57E16' },
		{ id: 'birthday', label: 'Birthdays', colour: '#DB2777' },
		{ id: 'holiday', label: 'Public holidays', colour: '#16A34A' },
	],
	FINANCE: [
		{ id: 'event', label: 'Appointments', colour: '#F57E16' },
		{ id: 'birthday', label: 'Birthdays', colour: '#DB2777' },
		{ id: 'holiday', label: 'Public holidays', colour: '#16A34A' },
	],
	KYC: [
		{ id: 'event', label: 'Appointments', colour: '#F57E16' },
		{ id: 'birthday', label: 'Birthdays', colour: '#DB2777' },
		{ id: 'holiday', label: 'Public holidays', colour: '#16A34A' },
	],
	CHAT_ADMIN: [
		{ id: 'event', label: 'Appointments', colour: '#F57E16' },
		{ id: 'birthday', label: 'Birthdays', colour: '#DB2777' },
		{ id: 'holiday', label: 'Public holidays', colour: '#16A34A' },
	],
};
export const layersFor = (department: NonNullable<CalendarItem['department']>) => DEPARTMENT_LAYERS[department];

export const EVENT_KINDS: { value: 'appointment' | 'meeting' | 'call' | 'demo' | 'task' | 'other'; label: string }[] = [
	{ value: 'appointment', label: 'Appointment' },
	{ value: 'meeting', label: 'Meeting' },
	{ value: 'call', label: 'Call' },
	{ value: 'demo', label: 'Demo' },
	{ value: 'task', label: 'Task' },
	{ value: 'other', label: 'Other' },
];

export const REMINDER_OPTIONS = [0, 5, 10, 15, 30, 60, 120, 1440];
export const reminderLabel = (m: number) =>
	m === 0 ? 'When it starts' : m < 60 ? `${m} min before` : m === 1440 ? '1 day before' : `${m / 60} hour${m === 60 ? '' : 's'} before`;
