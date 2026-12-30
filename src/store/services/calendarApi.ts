import { baseApi } from './baseApi';

// The Sales calendar (API: /api/v1/calendar). Appointments and meetings people
// add here, plus what other screens plan: follow-ups, visit and call lists,
// team meetings, itineraries and meeting-form bookings.

export type EventKind = 'appointment' | 'meeting' | 'call' | 'demo' | 'task' | 'other';
export type EventStatus = 'scheduled' | 'done' | 'cancelled';
export type ItemSource =
	| 'event'
	// CRM Teamspace
	| 'crm_meeting'
	| 'crm_call'
	| 'follow_up'
	| 'visit_plan'
	| 'team_meeting'
	| 'itinerary'
	| 'booking'
	| 'leave'
	// After Sales
	| 'job'
	| 'site_visit'
	// Customer Success
	| 'cs_follow_up'
	| 'sla'
	// Repossession
	| 'assignment'
	| 'deadline'
	| 'field_visit'
	// Everyone: their birthday, every year (day and month only)
	| 'birthday'
	// Everyone: Nigeria's public holidays and observances (synced every week)
	| 'holiday';

/** Each department has its own calendar (the API's ?department=). */
export type CalendarDepartment = 'SALES' | 'AFTER_SALES' | 'CUSTOMER_SUCCESS' | 'REPOSSESSION' | 'CRM_TEAMSPACE' | 'CREDIT' | 'SCRAP4NEW' | 'KOOLSPACE' | 'FINANCE' | 'KYC' | 'CHAT_ADMIN';
/** How an event alerts on its day in the app (and email: emailOnDay). */
export type AlertStyle = 'toast' | 'banner' | 'popup' | 'none';
type D = { department: CalendarDepartment };

export interface CalendarPerson {
	id: string;
	name: string;
}

/** One thing on the calendar. Timed ones have startsAt/endsAt; all-day ones date (and endDate). */
export interface CalendarItem {
	id: string;
	source: ItemSource;
	kind: string;
	kindLabel: string;
	title: string;
	allDay: boolean;
	startsAt?: string;
	endsAt?: string;
	/** Its day in Lagos (YYYY-MM-DD); the last day for something longer. */
	date: string;
	endDate?: string;
	status: EventStatus;
	location?: string | null;
	meetingLink?: string | null;
	customer?: { id: string; name: string; phone: string | null; address?: string | null } | null;
	contact?: { name: string | null; phone: string | null } | null;
	owner?: CalendarPerson;
	createdBy?: CalendarPerson | null;
	attendees?: CalendarPerson[];
	reminderMinutes?: number[];
	alertStyle?: AlertStyle;
	emailOnDay?: boolean;
	/** A public holiday or observance (source 'holiday'). */
	holiday?: { name: string; type: 'public' | 'observance'; tentative: boolean; previousDate: string | null; source: string; updatedAt: string };
	notes?: string | null;
	outcome?: string | null;
	/** Something to show under the title (follow-ups, lists, bookings). */
	detail?: string;
	editable?: boolean;
	/** Where it opens in the app; null for a public holiday, which has nowhere to go. */
	link: string | null;
	department?: CalendarDepartment;
}

export interface CalendarRange {
	from: string;
	to: string;
	person: CalendarPerson;
	data: CalendarItem[];
}

export interface EventInput {
	kind?: EventKind;
	title?: string;
	allDay?: boolean;
	date?: string;
	endDate?: string;
	startsAt?: string;
	endsAt?: string;
	location?: string | null;
	meetingLink?: string | null;
	customerId?: string | null;
	contactName?: string | null;
	contactPhone?: string | null;
	attendeeIds?: string[];
	reminderMinutes?: number[];
	alertStyle?: AlertStyle;
	emailOnDay?: boolean;
	notes?: string | null;
	ownerId?: string;
	status?: EventStatus;
	outcome?: string | null;
}

const qs = (args: Record<string, string | undefined>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v) p.set(k, v);
	const s = p.toString();
	return s ? `?${s}` : '';
};

const TAG = { type: 'Org' as const, id: 'CALENDAR' };

export const calendarApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getCalendar: builder.query<CalendarRange, D & { from: string; to: string; staffId?: string }>({
			query: (args) => `api/v1/calendar${qs(args)}`,
			providesTags: [TAG],
		}),
		getCalendarPeople: builder.query<{ data: (CalendarPerson & { positionLabel: string | null })[] }, CalendarDepartment>({
			query: (department) => `api/v1/calendar/people${qs({ department })}`,
		}),
		getColleagues: builder.query<{ data: (CalendarPerson & { positionLabel: string | null })[] }, D & { search?: string }>({
			query: (args) => `api/v1/calendar/colleagues${qs(args)}`,
		}),
		getCalendarEvent: builder.query<{ data: CalendarItem }, D & { id: string }>({
			query: ({ id, department }) => `api/v1/calendar/events/${id}${qs({ department })}`,
			providesTags: [TAG],
		}),
		addCalendarEvent: builder.mutation<{ data: CalendarItem }, D & EventInput>({
			query: ({ department, ...body }) => ({ url: `api/v1/calendar/events${qs({ department })}`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateCalendarEvent: builder.mutation<{ data: CalendarItem }, D & EventInput & { id: string }>({
			query: ({ id, department, ...body }) => ({ url: `api/v1/calendar/events/${id}${qs({ department })}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		/** What to show on opening the app today: your events' alerts (as chosen) and today's holidays. */
		getCalendarToday: builder.query<{ data: CalendarToday }, void>({
			query: () => 'api/v1/calendar/today',
			providesTags: [TAG],
		}),
		/** When the public holidays were last updated. */
		getHolidayStatus: builder.query<{ data: { source: string; at: string } | null }, void>({
			query: () => 'api/v1/calendar/holidays/status',
		}),
		// Google Calendar sync (the signed-in person's own).
		getGoogleCalendarSync: builder.query<{ data: GoogleCalendarSync }, void>({
			query: () => 'api/v1/calendar/google',
			providesTags: [{ type: 'Org' as const, id: 'GCAL' }],
		}),
		setGoogleCalendarSync: builder.mutation<{ data: GoogleCalendarSync }, { enabled: boolean }>({
			query: (body) => ({ url: 'api/v1/calendar/google', method: 'PATCH', body }),
			invalidatesTags: [{ type: 'Org' as const, id: 'GCAL' }],
		}),
		syncGoogleCalendar: builder.mutation<{ data: { upserted: number; unchanged: number; deleted: number; status: GoogleCalendarSync } }, void>({
			query: () => ({ url: 'api/v1/calendar/google/sync', method: 'POST' }),
			invalidatesTags: [{ type: 'Org' as const, id: 'GCAL' }],
		}),
	}),
});

export interface GoogleCalendarSync {
	configured: boolean;
	connected: boolean;
	account: { email: string | null; name: string | null } | null;
	/** Their Google connection includes Calendar (people connected before it was added connect again once). */
	calendarAllowed: boolean;
	enabled: boolean;
	calendarName: string;
	lastSyncedAt: string | null;
	lastError: string | null;
}

export const {
	useGetCalendarTodayQuery,
	useGetHolidayStatusQuery,
	useGetGoogleCalendarSyncQuery,
	useSetGoogleCalendarSyncMutation,
	useSyncGoogleCalendarMutation,
	useGetCalendarQuery,
	useGetCalendarPeopleQuery,
	useGetColleaguesQuery,
	useGetCalendarEventQuery,
	useAddCalendarEventMutation,
	useUpdateCalendarEventMutation,
} = calendarApi;

/** Today, for the alerts shown on opening the app (CalendarDayAlerts). */
export interface CalendarToday {
	day: string;
	events: { id: string; title: string; kindLabel: string; when: string; location: string | null; style: AlertStyle; link: string }[];
	holidays: { id: string; title: string; kindLabel: string; detail: string }[];
}
