// Meeting Scheduler (Sales): the form a team publishes for a forum or for
// virtual meetings, as the API stores it (config / published_config). The
// builder edits a draft config; Publish copies it to what the public link
// shows (/m/<slug>). The API checks everything again (src/modules/meetings);
// the checks here only mirror it so mistakes show before saving.

export type MeetingStatus = 'draft' | 'published' | 'unpublished';
export type MeetingType = 'physical' | 'virtual';
export type SystemField = 'fullName' | 'company' | 'email' | 'phone' | 'meetingType' | 'date' | 'time';
export type MeetingFieldType = 'text' | 'email' | 'tel' | 'dropdown' | 'radio' | 'date' | 'time' | 'textarea';
/** Question types with choices: a dropdown, or radio buttons (Yes / No). */
export const isChoice = (t: MeetingFieldType) => t === 'dropdown' || t === 'radio';
export type SchedulingMode = 'required' | 'optional' | 'off';
export type BookingStatus = 'booked' | 'attended' | 'no_show' | 'cancelled';

export interface MeetingField {
	id: string;
	/** A field the system relies on (null: one the team added). */
	system: SystemField | null;
	type: MeetingFieldType;
	label: string;
	required: boolean;
	enabled: boolean;
	/** Dropdown choices. */
	options?: string[];
	/** The grey hint inside the box ("Enter your full name"). */
	placeholder?: string;
	/** Asked only when an earlier choice question has this answer (null/absent: always asked). */
	showIf?: ShowIf | null;
}

/** "Ask this only when question `field` is answered `equals`." */
export interface ShowIf {
	field: string;
	equals: string;
}

export interface MeetingContent {
	title: string;
	intro: string;
	welcome: string;
	/** The button (on the one-page form: when no meeting is picked). */
	submitLabel: string;
	successMessage: string;
	/** The Koolboks logo, none, or one uploaded for this form. */
	logo: 'koolboks' | 'none' | { key: string };
	// The one-page form's words (design.flow 'single'); left out, SINGLE_PAGE_TEXT.
	detailsHeading?: string;
	detailsSubtitle?: string;
	meetingHeading?: string;
	meetingSubtitle?: string;
	slotNote?: string;
	/** The button once a meeting time is picked. */
	submitLabelMeeting?: string;
}

export interface MeetingDesign {
	primary: string;
	secondary: string;
	layout: 'card' | 'split' | 'full';
	button: 'rounded' | 'pill' | 'square';
	banner: 'gradient' | 'solid' | 'none';
	theme: 'light' | 'dark';
	/** The template (how the meeting is picked; the questions are the same in each). Left out: steps. */
	flow?: MeetingFlow;
	/** What's behind the form on the public page. Left out: soft. */
	background?: MeetingBackground;
	/** The date: our month calendar on the page (inline) or a dropdown / pop-up field. Left out: inline. */
	datePicker?: 'inline' | 'dropdown';
	/** The time: the day's free times as a grid to tap (slots) or a dropdown. Left out: slots. */
	timePicker?: 'slots' | 'dropdown';
}

/**
 * The form's template: steps (details → pick a time on a calendar → confirm);
 * single (one page, the meeting from dropdowns); calendar (one page, the date
 * from our date picker and the times as buttons); board (one page, every day's
 * times laid out at once, booked ones greyed out).
 */
export type MeetingFlow = 'single' | 'steps' | 'calendar' | 'board';
export type MeetingBackground = 'plain' | 'soft' | 'mesh' | 'waves' | 'photo' | 'dots';

/** What's in the middle of the form's QR code (staff side: saved with the draft, no need to publish). */
export interface MeetingQr {
	center: 'logo' | 'text' | 'none';
	/** Up to 12 characters, when center is text. */
	text: string;
	/** The text's colour. */
	color: string;
}

export interface MeetingHours {
	start: string;
	end: string;
}

export interface PhysicalConfig {
	enabled: boolean;
	label: string;
	location: string;
	calendar: string;
	capacity: number;
	/** The Monday of the forum week (YYYY-MM-DD). */
	weekStart: string;
	/** Days of that week it runs: some of Tue..Fri (2..5, 0 = Sunday). */
	days: number[];
	hours: MeetingHours;
}

export interface VirtualConfig {
	enabled: boolean;
	label: string;
	link?: string;
	calendar: string;
	capacity: number;
	from: string;
	to: string;
	days: number[];
	hours: MeetingHours;
}

export interface MeetingScheduling {
	mode: SchedulingMode;
	timezone: string;
	durationMinutes: number;
	intervalMinutes: number;
	minNoticeMinutes: number;
	physical: PhysicalConfig;
	virtual: VirtualConfig;
}

export interface MeetingConfig {
	content: MeetingContent;
	fields: MeetingField[];
	design: MeetingDesign;
	scheduling: MeetingScheduling;
	/** The QR code's middle. Left out: the Koolboks logo. */
	qr?: MeetingQr;
}

/** What the public link shows: the published form without staff-only settings (calendars, capacity, hours). */
export interface PublicMeetingConfig {
	content: Omit<MeetingContent, 'logo'> & { logo: 'koolboks' | 'none' | 'custom' };
	fields: { id: string; system: SystemField | null; type: MeetingFieldType; label: string; required: boolean; options?: string[]; placeholder?: string; showIf?: ShowIf | null }[];
	design: MeetingDesign;
	scheduling: {
		mode: SchedulingMode;
		timezone: string;
		durationMinutes: number;
		types: { type: MeetingType; label: string; location?: string }[];
	};
}

/** A time on the public form; `available: false` only when booked ones were asked for (includeTaken). */
export interface AvailabilitySlot {
	time: string;
	startsAt: string;
	available?: boolean;
}
/** One day's times on the public form. */
export interface AvailabilityDay {
	date: string;
	slots: AvailabilitySlot[];
}
export interface Availability {
	timezone: string;
	durationMinutes: number;
	days: AvailabilityDay[];
}

export const BOOKING_FIELDS: SystemField[] = ['meetingType', 'date', 'time'];
/** Always on and required: a lead needs a name and a phone number. */
export const ALWAYS_REQUIRED: SystemField[] = ['fullName', 'phone'];
export const FORUM_DAYS = [2, 3, 4, 5];
export const WEEKDAY_LABEL = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = { booked: 'Booked', attended: 'Attended', no_show: 'No-show', cancelled: 'Cancelled' };
export const STATUS_LABEL: Record<MeetingStatus, string> = { draft: 'Draft', published: 'Published', unpublished: 'Unpublished' };
export const FIELD_TYPE_LABEL: Record<MeetingFieldType, string> = { text: 'Text', email: 'Email', tel: 'Phone', dropdown: 'Dropdown', radio: 'Choice (radio)', date: 'Date', time: 'Time', textarea: 'Long text' };
/** Timezones offered (the forum is in Lagos; visitors abroad meet virtually). */
export const TIMEZONES = ['Africa/Lagos', 'Africa/Accra', 'Africa/Nairobi', 'Africa/Johannesburg', 'Africa/Cairo', 'Europe/London', 'Europe/Paris', 'America/New_York', 'Asia/Dubai', 'UTC'];

// ------------------------------------------------------------- dates

const pad = (n: number) => String(n).padStart(2, '0');
/** YYYY-MM-DD of a Date's calendar day (UTC parts: used with T12:00Z dates). */
const ymdOf = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const addDaysYmd = (ymd: string, n: number) => {
	const d = new Date(`${ymd}T12:00:00Z`);
	d.setUTCDate(d.getUTCDate() + n);
	return ymdOf(d);
};
export const weekdayOf = (ymd: string) => new Date(`${ymd}T12:00:00Z`).getUTCDay();
/** The Monday of the week a day is in (the forum week starts on it). */
export const mondayOf = (ymd: string) => {
	const w = weekdayOf(ymd);
	return addDaysYmd(ymd, w === 0 ? -6 : 1 - w);
};
export const todayYmd = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date());
export const toMinutes = (hhmm: string) => {
	const [h, m] = hhmm.split(':').map(Number);
	return h * 60 + m;
};
export const fromMinutes = (n: number) => `${pad(Math.floor(n / 60) % 24)}:${pad(n % 60)}`;
/** '14:30' → '2:30 PM'. */
export const timeLabel = (hhmm: string) => {
	const [h, m] = hhmm.split(':').map(Number);
	return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`;
};
/** 'Tuesday 4 November 2026'. */
export const dateLabel = (ymd: string, style: 'long' | 'short' = 'long') =>
	new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-GB', style === 'long' ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' } : { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

// ------------------------------------------------------------- slugs

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/;
/** Words that can't be a form's link name (they're, or could be, the app's own pages). */
export const RESERVED_SLUGS = ['admin', 'api', 'app', 'login', 'logout', 'sales', 'settings', 'support', 'm', 'f', 'new', 'edit', 'preview', 'koolboks', 'crm', 'dashboard', 'help', 'static', 'public'];

/** A link name from a title: "Investor Forum 2026!" → "investor-forum-2026". */
export const suggestSlug = (title: string) => {
	const base = title
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 60)
		.replace(/-+$/g, '');
	return base.length >= 3 ? base : `${base || 'meet'}-${Math.random().toString(36).slice(2, 6)}`;
};

/** Why a link name can't be used, or null when it can. */
export const slugProblem = (slug: string): string | null => {
	if (!slug) return 'Give the link a name';
	if (slug.length < 3) return 'At least 3 characters';
	if (!SLUG_RE.test(slug)) return 'Small letters, numbers and dashes; no dash at the start or end';
	if (RESERVED_SLUGS.includes(slug)) return 'That name is taken by the app. Pick another';
	return null;
};

// ------------------------------------------------------------- defaults

const field = (id: string, system: SystemField | null, type: MeetingFieldType, label: string, required: boolean, options?: string[]): MeetingField => ({
	id,
	system,
	type,
	label,
	required,
	enabled: true,
	...(options ? { options } : {}),
});

export const DEFAULT_FIELDS = (): MeetingField[] => [
	field('fullName', 'fullName', 'text', 'Full name', true),
	field('company', 'company', 'text', 'Business or company name', false),
	field('email', 'email', 'email', 'Email address', true),
	field('phone', 'phone', 'tel', 'Phone number', true),
	field('meetingType', 'meetingType', 'dropdown', 'Meeting type', true),
	field('date', 'date', 'date', 'Preferred date', true),
	field('time', 'time', 'time', 'Preferred time', true),
];

/** The forum template: physical meetings Tuesday to Friday of next week, virtual ones on weekdays after. */
export const defaultConfig = (title = 'Meet Koolboks', today = todayYmd()): MeetingConfig => {
	const week = addDaysYmd(mondayOf(today), 7);
	return {
		content: {
			title,
			intro: 'Book time with the Koolboks team',
			welcome: 'Tell us who you are and pick a time that suits you. We will confirm your meeting by email.',
			submitLabel: 'Book my meeting',
			successMessage: 'Thank you. Your meeting is booked and a confirmation is on its way to your email.',
			logo: 'koolboks',
		},
		fields: DEFAULT_FIELDS(),
		design: { primary: '#F57E16', secondary: '#050711', layout: 'card', button: 'rounded', banner: 'gradient', theme: 'light', flow: 'steps', background: 'soft', datePicker: 'inline', timePicker: 'slots' },
		scheduling: {
			mode: 'required',
			timezone: 'Africa/Lagos',
			durationMinutes: 30,
			intervalMinutes: 30,
			minNoticeMinutes: 60,
			physical: { enabled: true, label: 'Physical meeting at the booth', location: '', calendar: 'Forum meetings', capacity: 1, weekStart: week, days: [...FORUM_DAYS], hours: { start: '09:00', end: '17:00' } },
			virtual: { enabled: true, label: 'Virtual meeting', link: '', calendar: 'Virtual meetings', capacity: 1, from: addDaysYmd(week, 7), to: addDaysYmd(week, 32), days: [1, 2, 3, 4, 5], hours: { start: '10:00', end: '16:00' } },
		},
		qr: { ...DEFAULT_QR },
	};
};

/** The one-page form's words when the config leaves them out. */
export const SINGLE_PAGE_TEXT = {
	detailsHeading: 'Your details',
	detailsSubtitle: 'Share your contact information below.',
	meetingHeading: 'Would you like to schedule a meeting?',
	meetingSubtitle: 'Optional — you can submit your details without scheduling.',
	slotNote: 'Your selected slot will be confirmed only if it is still available.',
	submitLabel: 'Submit details',
	submitLabelMeeting: 'Confirm meeting',
} as const;

/** One of the one-page form's words: the config's, else the default. */
export const singlePageText = (c: Partial<Omit<MeetingContent, 'logo'>>, key: keyof typeof SINGLE_PAGE_TEXT) => {
	const v = c[key];
	return typeof v === 'string' && v.trim() ? v : SINGLE_PAGE_TEXT[key];
};

/** The button: "Confirm meeting" once a time is picked, else "Submit details" (or the form's own words). */
export const submitLabelFor = (c: Partial<Omit<MeetingContent, 'logo'>>, withMeeting: boolean) => (withMeeting ? singlePageText(c, 'submitLabelMeeting') : c.submitLabel?.trim() || SINGLE_PAGE_TEXT.submitLabel);

/** The standard template (and the form every company starts with): one page, details, then an optional meeting. */
export const standardConfig = (title = 'Meet Koolboks', today = todayYmd()): MeetingConfig => {
	const c = defaultConfig(title, today);
	const hint: Partial<Record<SystemField, { label?: string; placeholder: string; required?: boolean }>> = {
		fullName: { placeholder: 'Enter your full name' },
		company: { label: 'Business name', placeholder: 'Enter your business name', required: true },
		email: { placeholder: 'Email' },
		phone: { placeholder: 'Phone' },
		meetingType: { placeholder: 'Choose a meeting type', required: false },
		date: { placeholder: 'Select an available date', required: false },
		time: { label: 'Available time', placeholder: 'Select an available time', required: false },
	};
	return {
		...c,
		content: { ...c.content, ...SINGLE_PAGE_TEXT, successMessage: 'Thank you. Your details are in, and the team will be in touch.' },
		fields: c.fields.map((f) => (f.system && hint[f.system] ? { ...f, ...hint[f.system] } : f)),
		design: { ...c.design, flow: 'single' },
		scheduling: { ...c.scheduling, mode: 'optional' },
	};
};

/** A blank form: details only, no booking. */
export const blankConfig = (title = 'Untitled form', today = todayYmd()): MeetingConfig => {
	const c = defaultConfig(title, today);
	return {
		...c,
		content: { ...c.content, intro: '', welcome: '', submitLabel: 'Send', successMessage: 'Thank you. We will be in touch.' },
		scheduling: { ...c.scheduling, mode: 'off' },
	};
};

// ------------------------------------------------------------- fields

/** Can't be switched off or made optional, and why (null: free to change). */
export const fieldLock = (f: MeetingField, s: MeetingScheduling): string | null => {
	if (f.system && ALWAYS_REQUIRED.includes(f.system)) return 'Every lead needs this';
	if (f.system && BOOKING_FIELDS.includes(f.system) && s.mode === 'required') return 'Needed to book a meeting';
	return null;
};

export const moveField = (fields: MeetingField[], index: number, dir: -1 | 1) => {
	const to = index + dir;
	if (to < 0 || to >= fields.length) return fields;
	const next = [...fields];
	[next[index], next[to]] = [next[to], next[index]];
	return next;
};

export const newField = (type: MeetingFieldType, existing: MeetingField[]): MeetingField => {
	let n = existing.length + 1;
	while (existing.some((f) => f.id === `q${n}`)) n += 1;
	return field(`q${n}`, null, type, `${FIELD_TYPE_LABEL[type]} question`, false, type === 'radio' ? ['Yes', 'No'] : type === 'dropdown' ? ['Option 1', 'Option 2'] : undefined);
};

/** The details step's fields, in order: enabled, without the booking ones (they have their own steps). */
export const detailFields = (c: MeetingConfig) => c.fields.filter((f) => f.enabled && !(f.system && BOOKING_FIELDS.includes(f.system)));

/** The meeting types the form offers (none when scheduling is off). */
export const meetingTypes = (s: MeetingScheduling) =>
	s.mode === 'off'
		? []
		: (['physical', 'virtual'] as MeetingType[]).filter((t) => s[t].enabled).map((t) => ({ value: t, label: s[t].label || (t === 'physical' ? 'Physical meeting' : 'Virtual meeting') }));

/** Ready to save: labels and choices trimmed, empty choices dropped. */
export const cleanConfig = (c: MeetingConfig): MeetingConfig => ({
	...c,
	content: Object.fromEntries(Object.entries(c.content).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])) as unknown as MeetingContent,
	fields: c.fields.map((f, i) => ({
		...f,
		...(f.system && BOOKING_FIELDS.includes(f.system) ? { enabled: c.scheduling.mode !== 'off', required: c.scheduling.mode === 'required' } : {}),
		label: f.label.trim(),
		...(f.placeholder !== undefined ? { placeholder: f.placeholder.trim() } : {}),
		...(f.options ? { options: [...new Set(f.options.map((o) => o.trim()).filter(Boolean))] } : {}),
		// A condition stays only while it follows an earlier choice question that still offers that answer (the API drops it otherwise).
		...('showIf' in f ? { showIf: f.showIf && conditionSources(c.fields, i).some((x) => x.id === f.showIf!.field && (x.options ?? []).map((o) => o.trim()).includes(f.showIf!.equals)) ? f.showIf : null } : {}),
	})),
	...(c.qr ? { qr: { ...c.qr, text: c.qr.text.trim().slice(0, QR_TEXT_MAX) } } : {}),
	scheduling: {
		...c.scheduling,
		physical: { ...c.scheduling.physical, label: c.scheduling.physical.label.trim(), location: c.scheduling.physical.location.trim(), calendar: c.scheduling.physical.calendar.trim() },
		virtual: { ...c.scheduling.virtual, label: c.scheduling.virtual.label.trim(), link: (c.scheduling.virtual.link ?? '').trim(), calendar: c.scheduling.virtual.calendar.trim() },
	},
});

/** The public view of a config, as the API sends it (the builder's preview uses the draft). */
export const toPublicConfig = (c: MeetingConfig): PublicMeetingConfig => ({
	content: { ...c.content, logo: typeof c.content.logo === 'object' ? 'custom' : c.content.logo },
	fields: c.fields.filter((f) => f.enabled).map(({ id, system, type, label, required, options, placeholder, showIf }) => ({ id, system, type, label, required, ...(options ? { options } : {}), ...(placeholder ? { placeholder } : {}), ...(showIf ? { showIf } : {}) })),
	design: c.design,
	scheduling: {
		mode: c.scheduling.mode,
		timezone: c.scheduling.timezone,
		durationMinutes: c.scheduling.durationMinutes,
		types: meetingTypes(c.scheduling).map((t) => ({ type: t.value, label: t.label, ...(t.value === 'physical' && c.scheduling.physical.location ? { location: c.scheduling.physical.location } : {}) })),
	},
});

/** A booking field's words on the public form (its label and hint), with defaults when the form left it out. */
export const bookingFieldText = (c: PublicMeetingConfig, system: 'meetingType' | 'date' | 'time') => {
	const f = c.fields.find((x) => x.system === system);
	const d = { meetingType: ['Meeting type', 'Choose a meeting type'], date: ['Preferred date', 'Select an available date'], time: ['Available time', 'Select an available time'] }[system];
	return { label: f?.label || d[0], placeholder: f?.placeholder || d[1] };
};

/**
 * The days with free times for a kind of meeting, for the one-page form's
 * date dropdown: from `startMonth`, looking ahead month by month (up to
 * `maxMonths`) for the first month with free days, then that month and the
 * next. Returns the days (with their times) and the timezone.
 */
export const collectFreeDays = async (load: (month: string) => Promise<Availability>, startMonth: string, maxMonths = 6, span = 2): Promise<{ days: AvailabilityDay[]; timezone: string | null }> => {
	let month = startMonth;
	let first: Availability | null = null;
	for (let i = 0; i < maxMonths; i += 1, month = shiftMonth(month, 1)) {
		const a = await load(month);
		if (a.days.some((d) => d.slots.some(slotFree))) {
			first = a;
			break;
		}
	}
	if (!first) return { days: [], timezone: null };
	// `span` months from the first with a free time (the board shows more ahead).
	const more = await Promise.all(Array.from({ length: Math.max(0, span - 1) }, (_, i) => load(shiftMonth(month, i + 1)).catch(() => null)));
	const days = [...first.days, ...more.flatMap((m) => m?.days ?? [])].filter((d) => d.slots.length);
	return { days: [...new Map(days.map((d) => [d.date, d])).values()].sort((a, b) => a.date.localeCompare(b.date)), timezone: first.timezone };
};

/** A time someone can still book (times from includeTaken carry available: false when booked). */
export const slotFree = (s: AvailabilitySlot) => s.available !== false;

/** The board's pages: the days grouped by the week (Monday first) they fall in, in order. */
export const groupWeeks = (days: AvailabilityDay[]): { weekStart: string; days: AvailabilityDay[] }[] => {
	const weeks = new Map<string, AvailabilityDay[]>();
	for (const d of [...days].sort((a, b) => a.date.localeCompare(b.date))) {
		const w = mondayOf(d.date);
		weeks.set(w, [...(weeks.get(w) ?? []), d]);
	}
	return [...weeks.entries()].map(([weekStart, list]) => ({ weekStart, days: list }));
};

/**
 * The questions asked for these answers, in order: one with a condition only
 * when the question it follows is asked and has that answer (as the API checks).
 */
export const visibleFields = <F extends { id: string; showIf?: ShowIf | null }>(fields: F[], answers: Record<string, string>): F[] => {
	const shown = new Set<string>();
	return fields.filter((f) => {
		if (f.showIf && !(shown.has(f.showIf.field) && (answers[f.showIf.field] ?? '').trim() === f.showIf.equals)) return false;
		shown.add(f.id);
		return true;
	});
};

/** The questions a condition can follow: choice questions the team added, above `index`. */
export const conditionSources = (fields: MeetingField[], index: number) => fields.slice(0, index).filter((f) => isChoice(f.type) && !f.system && f.enabled && (f.options ?? []).some((o) => o.trim()));

/** The details step's fields of a public config (the booking ones have their own steps). */
export const publicDetailFields = (c: PublicMeetingConfig) => c.fields.filter((f) => !(f.system && BOOKING_FIELDS.includes(f.system)));

// ------------------------------------------------------------- checks

const HEX = /^#[0-9a-f]{6}$/i;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Problems that stop it being published, by path ("scheduling.physical.weekStart"). Empty: fine. */
export const configProblems = (c: MeetingConfig): Record<string, string> => {
	const e: Record<string, string> = {};
	if (!c.content.title.trim()) e['content.title'] = 'Give the form a title';
	if (!c.content.submitLabel.trim()) e['content.submitLabel'] = 'Say what the button says';
	if (!c.content.successMessage.trim()) e['content.successMessage'] = 'Say what people see after they submit';
	c.fields.forEach((f, i) => {
		if (!f.label.trim()) e[`fields.${i}.label`] = 'Give the question a label';
		if (isChoice(f.type) && !f.system && !(f.options ?? []).some((o) => o.trim())) e[`fields.${i}.options`] = 'Add at least one choice';
		const lock = fieldLock(f, c.scheduling);
		if (lock && (!f.enabled || !f.required)) e[`fields.${i}.required`] = lock;
		if (f.system && BOOKING_FIELDS.includes(f.system) && c.scheduling.mode !== 'off' && !f.enabled) {
			e[`fields.${i}.required`] = 'Needed to book a meeting';
		}
	});
	if (!HEX.test(c.design.primary)) e['design.primary'] = 'Pick a colour';
	if (!HEX.test(c.design.secondary)) e['design.secondary'] = 'Pick a colour';
	if (c.qr?.center === 'text' && !c.qr.text.trim()) e['qr.text'] = 'Type what goes in the middle of the QR code';
	const s = c.scheduling;
	if (s.mode !== 'off') {
		if (!s.physical.enabled && !s.virtual.enabled) e['scheduling.mode'] = 'Turn on physical or virtual meetings, or switch scheduling off';
		if (!(s.durationMinutes >= 5 && s.durationMinutes <= 480)) e['scheduling.durationMinutes'] = '5 to 480 minutes';
		if (!(s.intervalMinutes >= 5 && s.intervalMinutes <= 480)) e['scheduling.intervalMinutes'] = '5 to 480 minutes';
		if (!(s.minNoticeMinutes >= 0 && s.minNoticeMinutes <= 10080)) e['scheduling.minNoticeMinutes'] = 'Up to a week (10080 minutes)';
		for (const t of ['physical', 'virtual'] as MeetingType[]) {
			const m = s[t];
			if (!m.enabled) continue;
			const at = `scheduling.${t}`;
			if (!m.label.trim()) e[`${at}.label`] = 'Name this kind of meeting';
			if (!m.calendar.trim()) e[`${at}.calendar`] = 'Name its calendar';
			if (!(m.capacity >= 1 && m.capacity <= 50)) e[`${at}.capacity`] = '1 to 50 at a time';
			if (!HHMM.test(m.hours.start)) e[`${at}.hours.start`] = 'Pick the start';
			if (!HHMM.test(m.hours.end)) e[`${at}.hours.end`] = 'Pick the end';
			else if (HHMM.test(m.hours.start) && toMinutes(m.hours.end) - toMinutes(m.hours.start) < s.durationMinutes) e[`${at}.hours.end`] = 'Leave room for at least one meeting';
			if (!m.days.length) e[`${at}.days`] = 'Pick at least one day';
		}
		if (s.physical.enabled) {
			if (!YMD.test(s.physical.weekStart)) e['scheduling.physical.weekStart'] = 'Pick the forum week';
			if (s.physical.days.some((d) => !FORUM_DAYS.includes(d))) e['scheduling.physical.days'] = 'Forum meetings run Tuesday to Friday';
		}
		if (s.virtual.enabled) {
			if (!YMD.test(s.virtual.from)) e['scheduling.virtual.from'] = 'Pick the first day';
			if (!YMD.test(s.virtual.to)) e['scheduling.virtual.to'] = 'Pick the last day';
			else if (YMD.test(s.virtual.from) && s.virtual.to < s.virtual.from) e['scheduling.virtual.to'] = 'On or after the first day';
			if (s.virtual.link && !/^https?:\/\//i.test(s.virtual.link)) e['scheduling.virtual.link'] = 'A full link, starting with https://';
		}
	}
	return e;
};

/** The visitor's answers checked against the form (the API checks them again). */
export const answerProblems = (c: PublicMeetingConfig, answers: Record<string, string>): Record<string, string> => {
	const e: Record<string, string> = {};
	for (const f of visibleFields(publicDetailFields(c), answers)) {
		const v = (answers[f.id] ?? '').trim();
		if (f.required && !v) e[f.id] = `Add your ${f.label.toLowerCase()}`;
		else if (v && f.type === 'email' && !EMAIL.test(v)) e[f.id] = 'Check the email address';
		else if (v && f.type === 'tel' && v.replace(/\D/g, '').length < 7) e[f.id] = 'Check the phone number';
		else if (v && isChoice(f.type) && f.options?.length && !f.options.includes(v)) e[f.id] = 'Pick one of the choices';
	}
	return e;
};

// ------------------------------------------------------------- preview

/** Minutes since midnight at an instant, in a timezone. */
const minutesIn = (iso: string, tz: string) => {
	const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
	return Number(parts.hour) * 60 + Number(parts.minute);
};
/** The offset (minutes east of UTC) of a timezone around a day. */
export const offsetMinutes = (tz: string, ymd: string) => {
	const noonUtc = `${ymd}T12:00:00Z`;
	const local = minutesIn(noonUtc, tz);
	let diff = local - 12 * 60;
	if (diff > 720) diff -= 1440;
	if (diff < -720) diff += 1440;
	return diff;
};
/** An instant from a day and a wall-clock time in a timezone. */
export const instantOf = (ymd: string, hhmm: string, tz: string) => new Date(Date.parse(`${ymd}T${hhmm}:00Z`) - offsetMinutes(tz, ymd) * 60_000).toISOString();

/** The days a meeting type runs on, by its rules (no bookings or notice: the builder's preview). */
export const ruleDays = (s: MeetingScheduling, type: MeetingType): string[] => {
	if (type === 'physical') {
		const p = s.physical;
		if (!YMD.test(p.weekStart)) return [];
		return [0, 1, 2, 3, 4, 5, 6].map((i) => addDaysYmd(mondayOf(p.weekStart), i)).filter((d) => p.days.includes(weekdayOf(d)) && FORUM_DAYS.includes(weekdayOf(d)));
	}
	const v = s.virtual;
	if (!YMD.test(v.from) || !YMD.test(v.to) || v.to < v.from) return [];
	const out: string[] = [];
	for (let d = v.from; d <= v.to && out.length < 400; d = addDaysYmd(d, 1)) if (v.days.includes(weekdayOf(d))) out.push(d);
	return out;
};

/** The times a day offers, by the rules: every interval from the start while a meeting still fits. */
export const ruleTimes = (s: MeetingScheduling, type: MeetingType) => {
	const h = s[type].hours;
	if (!HHMM.test(h.start) || !HHMM.test(h.end) || !(s.intervalMinutes >= 5)) return [];
	const out: string[] = [];
	for (let m = toMinutes(h.start); m + s.durationMinutes <= toMinutes(h.end); m += s.intervalMinutes) out.push(fromMinutes(m));
	return out;
};

/**
 * What the builder's preview offers: the rules' days in a month with their
 * times. Nothing is booked, but with `sampleTaken` (the board template) a few
 * times show as booked so the look can be judged.
 */
export const previewAvailability = (s: MeetingScheduling, type: MeetingType, month: string, sampleTaken = false): Availability => {
	const times = ruleTimes(s, type);
	return {
		timezone: s.timezone,
		durationMinutes: s.durationMinutes,
		days: ruleDays(s, type)
			.filter((d) => d.startsWith(month))
			.map((date, di) => ({
				date,
				slots: times.map((time, ti) => ({ time, startsAt: instantOf(date, time, s.timezone), ...(sampleTaken ? { available: (ti + di) % 4 !== 1 } : {}) })),
			})),
	};
};

/** The month (YYYY-MM) a type's first meeting day is in, or this month. */
export const firstMonth = (s: MeetingScheduling, type: MeetingType, today = todayYmd()) => {
	const first = ruleDays(s, type).find((d) => d >= today);
	return (first ?? today).slice(0, 7);
};
export const shiftMonth = (month: string, n: number) => {
	const [y, m] = month.split('-').map(Number);
	const d = new Date(Date.UTC(y, m - 1 + n, 1));
	return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};
/** The calendar grid for a month, Monday first: null for the blanks before day 1. */
export const monthGrid = (month: string): (string | null)[] => {
	const first = `${month}-01`;
	const lead = (weekdayOf(first) + 6) % 7;
	const out: (string | null)[] = Array(lead).fill(null);
	for (let d = first; d.startsWith(month); d = addDaysYmd(d, 1)) out.push(d);
	return out;
};

// ------------------------------------------------------------- design

/** A colour mixed with white (amount 0..1), for soft tints of the brand colour. */
export const tint = (hex: string, amount: number) => {
	if (!HEX.test(hex)) return hex;
	const n = parseInt(hex.slice(1), 16);
	const mix = (c: number) => Math.round(c + (255 - c) * amount);
	return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => pad16(mix(c))).join('')}`;
};
const pad16 = (n: number) => n.toString(16).padStart(2, '0');
/** Black or white text, whichever reads on a colour. */
export const textOn = (hex: string) => {
	if (!HEX.test(hex)) return '#ffffff';
	const n = parseInt(hex.slice(1), 16);
	const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
		const x = c / 255;
		return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? '#050711' : '#ffffff';
};
export const BUTTON_RADIUS: Record<MeetingDesign['button'], string> = { rounded: '12px', pill: '999px', square: '4px' };

/** The templates, as the builder's gallery offers them. */
export const FORM_TEMPLATES: { value: MeetingFlow; name: string; about: string }[] = [
	{ value: 'single', name: 'One page', about: 'Details, then an optional meeting picked from three dropdowns.' },
	{ value: 'calendar', name: 'Calendar', about: 'Details, then a date from a calendar (only free days) and its times as buttons.' },
	{ value: 'board', name: 'Slot board', about: "Every day's times laid out at once. Booked ones are greyed out." },
	{ value: 'steps', name: 'Steps', about: 'Details, then a calendar to pick a time, then a last look before sending.' },
];
export const flowOf = (d: Pick<MeetingDesign, 'flow'>): MeetingFlow => d.flow ?? 'steps';
/** How the date and the time are picked on the one-page templates (board has its own). */
export const pickersOf = (d: Pick<MeetingDesign, 'datePicker' | 'timePicker'>) => ({ date: d.datePicker ?? 'inline', time: d.timePicker ?? 'slots' });
/** Everything on one page (all but steps). */
export const isOnePage = (flow: MeetingFlow) => flow !== 'steps';

export const BACKGROUNDS: { value: MeetingBackground; name: string }[] = [
	{ value: 'soft', name: 'Soft' },
	{ value: 'mesh', name: 'Glow' },
	{ value: 'dots', name: 'Dots' },
	{ value: 'waves', name: 'Waves' },
	{ value: 'photo', name: 'Photo' },
	{ value: 'plain', name: 'Plain' },
];

/**
 * The public page's backdrop for a design: the CSS behind the form, and the
 * colour for text sitting on it (the note under the card).
 */
export const backdropOf = (d: Pick<MeetingDesign, 'primary' | 'secondary' | 'theme' | 'background'>): { style: Record<string, string>; text: string } => {
	const dark = d.theme === 'dark';
	const base = dark ? '#0B1020' : '#F8F9FA';
	const muted = dark ? '#94A3B8' : '#6C757D';
	const alpha = (hex: string, a: number) => (HEX.test(hex) ? `${hex}${pad16(Math.round(a * 255))}` : hex);
	switch (d.background ?? 'soft') {
		case 'plain':
			return { style: { background: base }, text: muted };
		case 'mesh':
			return {
				style: {
					backgroundColor: base,
					backgroundImage: `radial-gradient(at 12% 8%, ${alpha(d.primary, dark ? 0.35 : 0.28)} 0px, transparent 50%), radial-gradient(at 88% 14%, ${alpha(d.secondary, dark ? 0.55 : 0.18)} 0px, transparent 50%), radial-gradient(at 50% 100%, ${alpha(d.primary, dark ? 0.22 : 0.16)} 0px, transparent 55%)`,
				},
				text: muted,
			};
		case 'dots':
			return { style: { backgroundColor: base, backgroundImage: `radial-gradient(${alpha(d.primary, dark ? 0.35 : 0.28)} 1.2px, transparent 1.4px)`, backgroundSize: '18px 18px' }, text: muted };
		case 'waves':
			return {
				style: {
					backgroundColor: base,
					backgroundImage: `linear-gradient(${dark ? 'rgba(11,16,32,0.82)' : 'rgba(248,249,250,0.72)'}, ${dark ? 'rgba(11,16,32,0.9)' : 'rgba(248,249,250,0.88)'}), url(/image/koolboks_abstract_wave.png)`,
					backgroundSize: 'cover',
					backgroundPosition: 'center',
				},
				text: muted,
			};
		case 'photo':
			return {
				style: {
					backgroundColor: '#050711',
					backgroundImage: `linear-gradient(rgba(5,7,17,0.55), rgba(5,7,17,0.78)), url(/image/koolboks_delivery_hero.jpg)`,
					backgroundSize: 'cover',
					backgroundPosition: 'center',
				},
				text: 'rgba(255,255,255,0.78)',
			};
		default:
			return { style: { backgroundColor: base, backgroundImage: `linear-gradient(180deg, ${dark ? alpha(d.primary, 0.18) : tint(d.primary, 0.9)} 0%, ${base} 62%)` }, text: muted };
	}
};

// ------------------------------------------------------------- QR

export const QR_TEXT_MAX = 12;
export const DEFAULT_QR: MeetingQr = { center: 'logo', text: 'Koolboks', color: '#050711' };
/** A form's QR middle, filled in where the config leaves it out. */
export const qrOf = (q?: Partial<MeetingQr> | null): MeetingQr => ({
	center: q?.center === 'text' || q?.center === 'none' ? q.center : 'logo',
	text: (q?.text ?? DEFAULT_QR.text).slice(0, QR_TEXT_MAX),
	color: q?.color && HEX.test(q.color) ? q.color : DEFAULT_QR.color,
});
/**
 * The font size for the QR's middle text in a square badge `box` wide: as big
 * as fits on one line (bold letters are about 0.62 of their size wide), within
 * 10% to 40% of the badge.
 */
export const qrTextSize = (text: string, box: number) => {
	const n = Math.max(1, [...text].length);
	return Math.round(Math.min(box * 0.4, Math.max(box * 0.1, (box * 0.84) / (n * 0.62))));
};

/** The public link for a form on this site. */
export const publicPath = (slug: string) => `/m/${slug}`;
/** Whether a site address only works on this computer or network (a QR code made there won't work elsewhere). */
export const isLocalOrigin = (origin: string) => {
	try {
		const host = new URL(origin).hostname;
		return host === 'localhost' || host.endsWith('.local') || /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host) || host === '0.0.0.0' || host === '[::1]';
	} catch {
		return true;
	}
};

// ------------------------------------------------------------- lead sheet

/** The parts of a submission the lead sheet shows (store/services/meetingsApi MeetingSubmission). */
export interface SheetSubmission {
	id: string;
	number: string;
	fullName: string;
	company: string | null;
	email: string | null;
	phone: string | null;
	meetingLabel: string | null;
	date: string | null;
	time: string | null;
	submittedAt: string;
	source: 'link' | 'qr';
	bookingStatus: BookingStatus | null;
	leadStatus: { id: string; name: string } | null;
	answers: Record<string, string>;
}
type SheetColor = 'gray' | 'green' | 'amber' | 'red' | 'blue' | 'purple' | 'teal' | 'pink';
export interface SheetColumn {
	id: string;
	key: string | null;
	name: string;
	type: 'text' | 'longtext' | 'number' | 'date' | 'datetime' | 'choice' | 'phone' | 'link';
	options: { label: string; color: SheetColor }[];
	width: number;
	hidden: boolean;
	position: number;
}

const BOOKING_COLOR: Record<BookingStatus, SheetColor> = { booked: 'blue', attended: 'green', no_show: 'red', cancelled: 'gray' };

/** The sheet's columns: the fixed ones, then any questions the team added. */
export const leadColumns = (extra: { id: string; system: SystemField | null; label: string }[] = []): SheetColumn[] => {
	const col = (id: string, name: string, type: SheetColumn['type'], width: number, options: SheetColumn['options'] = []): Omit<SheetColumn, 'position'> => ({ id, key: id, name, type, options, width, hidden: false });
	const fixed = [
		col('number', 'Submission', 'text', 104),
		col('fullName', 'Full name', 'text', 170),
		col('company', 'Business / company', 'text', 180),
		col('email', 'Email', 'text', 200),
		col('phone', 'Phone', 'phone', 140),
		col('meeting', 'Meeting type', 'choice', 190, [
			{ label: 'Physical meeting at the booth', color: 'amber' },
			{ label: 'Virtual meeting', color: 'purple' },
		]),
		col('date', 'Meeting date', 'date', 112),
		col('time', 'Meeting time', 'text', 104),
		col('submitted', 'Submitted', 'datetime', 160),
		col('booking', 'Booking', 'choice', 112, (Object.keys(BOOKING_STATUS_LABEL) as BookingStatus[]).map((s) => ({ label: BOOKING_STATUS_LABEL[s], color: BOOKING_COLOR[s] })).concat([{ label: 'No meeting', color: 'gray' }])),
		col('lead', 'Lead status', 'choice', 140),
		col('source', 'Came from', 'choice', 104, [
			{ label: 'Link', color: 'gray' },
			{ label: 'QR code', color: 'teal' },
		]),
	];
	const added = extra.filter((f) => !f.system).map((f) => col(`q:${f.id}`, f.label, 'text', 160));
	return [...fixed, ...added].map((c, position) => ({ ...c, key: c.id.startsWith('q:') ? null : c.id, position }));
};

/** One submission as the sheet's cells (column id → text). */
export const leadCells = (s: SheetSubmission, columns: SheetColumn[]): Record<string, string> => {
	const cells: Record<string, string> = {
		number: s.number,
		fullName: s.fullName ?? '',
		company: s.company ?? '',
		email: s.email ?? '',
		phone: s.phone ?? '',
		meeting: s.meetingLabel ?? '',
		date: s.date ?? '',
		time: s.time ? timeLabel(s.time) : '',
		submitted: s.submittedAt,
		booking: s.bookingStatus ? BOOKING_STATUS_LABEL[s.bookingStatus] : 'No meeting',
		lead: s.leadStatus?.name ?? '',
		source: s.source === 'qr' ? 'QR code' : 'Link',
	};
	for (const c of columns) if (c.id.startsWith('q:')) cells[c.id] = String(s.answers?.[c.id.slice(2)] ?? '');
	return cells;
};
