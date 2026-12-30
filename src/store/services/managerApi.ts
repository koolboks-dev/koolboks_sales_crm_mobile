import { baseApi } from './baseApi';

// Manager activity (API: /api/v1/manager, TODO Phase 5): itineraries,
// coaching sessions with 1–5 scores, team meetings and training, the actions
// agreed in them, and the team map.

export type ItineraryKind = 'field_day' | 'coaching' | 'call_review' | 'team_meeting' | 'training' | 'office' | 'other';
export type ItineraryStatus = 'planned' | 'done' | 'cancelled';
export type SessionKind = 'field' | 'observation' | 'call_assessment' | 'call_plan_review' | 'phone' | 'buh_assessment';
export type MeetingKind = 'team_meeting' | 'training';

export const ITINERARY_KIND_LABEL: Record<ItineraryKind, string> = {
	field_day: 'Field day',
	coaching: 'Coaching',
	call_review: 'Call review',
	team_meeting: 'Team meeting',
	training: 'Training',
	office: 'Office',
	other: 'Other',
};

export const SESSION_KIND_LABEL: Record<SessionKind, string> = {
	field: 'Worked in the field',
	observation: 'Observed visits',
	call_assessment: 'Assessed a call',
	call_plan_review: 'Reviewed call plan or report',
	phone: 'Phone check-in',
	buh_assessment: 'BUH assessment',
};

/** Session kinds each manager position logs (same rule as the API). */
export const SESSION_KINDS_FOR: Record<string, SessionKind[]> = {
	BUH: ['field', 'observation', 'call_assessment', 'call_plan_review', 'phone'],
	RSM: ['buh_assessment', 'field', 'observation', 'call_assessment', 'call_plan_review'],
	DSA_LEAD: ['field', 'phone'],
	MERCH_LEAD: ['field', 'phone'],
	AMB_LEAD: ['field', 'phone'],
	TELESALES_LEAD: ['call_assessment', 'phone', 'field', 'observation'],
	CHANNEL_COORD: ['field', 'observation', 'call_plan_review', 'phone'],
	CHANNEL_MANAGER: ['field', 'observation', 'call_assessment', 'call_plan_review', 'phone'],
	NSM: ['field', 'observation', 'call_assessment', 'call_plan_review', 'phone', 'buh_assessment'],
};
export const MANAGER_POSITIONS = Object.keys(SESSION_KINDS_FOR);
/** Channel leads and who each looks after in their region (same rule as the API's LEAD_TEAMS). */
export const CHANNEL_LEADS = ['DSA_LEAD', 'MERCH_LEAD', 'AMB_LEAD', 'TELESALES_LEAD'];
export const LEAD_TEAMS: Record<string, string[]> = {
	DSA_LEAD: ['DSA', 'FIELD_REP'],
	MERCH_LEAD: ['MERCHANDISER'],
	AMB_LEAD: ['AMBASSADOR'],
	TELESALES_LEAD: ['TELESALES'],
	CHANNEL_COORD: [...CHANNEL_LEADS, 'MERCHANDISER', 'AMBASSADOR', 'FIELD_REP', 'DSA', 'TELESALES'],
};
/** A channel manager's team: anyone in sales below a manager, in any region (API SUPERVISED_POSITIONS). */
export const CHANNEL_MANAGER_TEAM = ['BUH', ...CHANNEL_LEADS, 'FIELD_REP', 'MERCHANDISER', 'AMBASSADOR', 'TELESALES', 'DSA'];
/** Who runs training, and who holds team meetings (same rule as the API). */
export const TRAINERS = ['RSM', 'NSM', 'BUH', 'CHANNEL_COORD', 'CHANNEL_MANAGER'];
/** Positions that are a manager of somebody (reporting-line pickers). */
/** Dual reporting line: the channel leads who can be this position's functional lead (API functionalLeadPositionsFor). */
export const functionalLeadPositionsFor = (position: string) => CHANNEL_LEADS.filter((lead) => LEAD_TEAMS[lead]?.includes(position));

export const LINE_MANAGER_POSITIONS = ['CRO', 'NSM', 'RSM', 'BUH', ...CHANNEL_LEADS, 'CHANNEL_COORD', 'CHANNEL_MANAGER'];
/** Region-placed positions (no business unit). */
export const REGION_POSITIONS = ['RSM', ...CHANNEL_LEADS, 'CHANNEL_COORD'];

export interface Person {
	id: string;
	name: string;
	position?: string;
}

export interface ItineraryEntry {
	id: string;
	day: string;
	kind: ItineraryKind;
	status: ItineraryStatus;
	note: string | null;
	manager: Person;
	subject: Person | null;
}

export interface ManagerAction {
	id: string;
	description: string;
	owner: Person;
	dueDate: string | null;
	done: boolean;
	doneAt: string | null;
	sessionId: string | null;
	meetingId: string | null;
}

export interface CoachingSession {
	id: string;
	kind: SessionKind;
	date: string;
	coach: Person;
	subject: Person & { positionLabel: string };
	location: { lat: number; lng: number; accuracyM: number | null } | null;
	summary: string | null;
	strengths: string | null;
	gaps: string | null;
	evidence: string | null;
	overallScore: number | null;
	/** True when you're the person assessed: the scores and notes are your supervisor's report. */
	assessmentHidden?: boolean;
	followUpDate: string | null;
	scores: { criterionId: string; name: string; score: number; comment: string | null }[];
	actions: ManagerAction[];
	createdAt: string;
}

export interface Meeting {
	id: string;
	kind: MeetingKind;
	date: string;
	title: string | null;
	host: Person;
	agenda: { item: string; notes: string | null }[];
	attendees: Person[];
	attendeeCount: number;
	notes: string | null;
	actions: ManagerAction[];
	createdAt: string;
}

export interface ActionInput {
	description: string;
	ownerId: string;
	dueDate?: string;
}

export interface MapPoint {
	id: string;
	kind: string;
	lat: number;
	lng: number;
	at: string;
	customer: string | null;
	geofence: string | null;
	distanceM: number | null;
}

/** Someone in the team map's scope, and where they were last seen that day. */
export interface MapPerson {
	id: string;
	name: string;
	position: string | null;
	positionLabel: string | null;
	businessUnit: { id: string; name: string } | null;
	stops: number;
	clockedIn: boolean;
	lastSeen: { lat: number; lng: number; at: string; kind: string; customer: string | null } | null;
}

export interface TeamMap {
	date: string;
	/** Each agent's stops in time order; the attendance clock-in is kind 'clock_in'. */
	routes: { agent: Person; points: MapPoint[] }[];
	people: MapPerson[];
	customers: { id: string; name: string; category: string | null; address: string | null; assignedAgentId: string | null; lat: number; lng: number }[];
}

interface Page<T> {
	data: T[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
}

const qs = (args: Record<string, string | number | undefined>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v !== undefined && v !== '') p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

const TAG = { type: 'Activities' as const, id: 'MANAGER' };

export const managerApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getItinerary: builder.query<{ weekStart: string; managerId: string; data: ItineraryEntry[] }, { date?: string; managerId?: string }>({
			query: (args) => `api/v1/manager/itinerary${qs({ ...args })}`,
			providesTags: [TAG],
		}),
		addItineraryEntry: builder.mutation<{ data: ItineraryEntry }, { day: string; kind: ItineraryKind; subjectStaffId?: string; note?: string }>({
			query: (body) => ({ url: 'api/v1/manager/itinerary', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateItineraryEntry: builder.mutation<{ data: ItineraryEntry }, { id: string; status?: ItineraryStatus; note?: string | null }>({
			query: ({ id, ...body }) => ({ url: `api/v1/manager/itinerary/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		removeItineraryEntry: builder.mutation<void, string>({
			query: (id) => ({ url: `api/v1/manager/itinerary/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		getSessions: builder.query<Page<CoachingSession>, { from?: string; to?: string; subjectId?: string; coachId?: string; kind?: SessionKind; page?: number; limit?: number }>({
			query: (args) => `api/v1/manager/sessions${qs({ ...args })}`,
			providesTags: [TAG],
		}),
		getSession: builder.query<{ data: CoachingSession }, string>({
			query: (id) => `api/v1/manager/sessions/${id}`,
			providesTags: [TAG],
		}),
		createSession: builder.mutation<
			{ data: CoachingSession },
			{
				subjectStaffId: string;
				kind: SessionKind;
				date?: string;
				lat?: number;
				lng?: number;
				accuracyM?: number;
				summary?: string;
				strengths?: string;
				gaps?: string;
				evidence?: string;
				followUpDate?: string;
				scores?: { criterionId: string; score: number; comment?: string }[];
				actions?: ActionInput[];
				clientRef?: string;
			}
		>({
			query: (body) => ({ url: 'api/v1/manager/sessions', method: 'POST', body }),
			invalidatesTags: [TAG, { type: 'Activities' as const, id: 'LIST' }],
		}),
		getMeetings: builder.query<Page<Meeting>, { from?: string; to?: string; kind?: MeetingKind; page?: number; limit?: number }>({
			query: (args) => `api/v1/manager/meetings${qs({ ...args })}`,
			providesTags: [TAG],
		}),
		getMeeting: builder.query<{ data: Meeting }, string>({
			query: (id) => `api/v1/manager/meetings/${id}`,
			providesTags: [TAG],
		}),
		getStandardAgenda: builder.query<{ data: string[] }, void>({
			query: () => 'api/v1/manager/meetings/agenda',
			keepUnusedDataFor: 3600,
		}),
		createMeeting: builder.mutation<
			{ data: Meeting },
			{
				kind: MeetingKind;
				title?: string;
				agenda?: { item: string; notes?: string }[];
				attendeeIds?: string[];
				notes?: string;
				lat?: number;
				lng?: number;
				actions?: ActionInput[];
				clientRef?: string;
			}
		>({
			query: (body) => ({ url: 'api/v1/manager/meetings', method: 'POST', body }),
			invalidatesTags: [TAG, { type: 'Activities' as const, id: 'LIST' }],
		}),
		attendMeeting: builder.mutation<{ data: Meeting }, string>({
			query: (id) => ({ url: `api/v1/manager/meetings/${id}/attend`, method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		getMyActions: builder.query<{ data: ManagerAction[] }, { status?: 'open' | 'done' } | void>({
			query: (args) => `api/v1/manager/actions${qs({ status: args?.status })}`,
			providesTags: [TAG],
		}),
		setActionDone: builder.mutation<{ data: ManagerAction }, { id: string; done: boolean }>({
			query: ({ id, done }) => ({ url: `api/v1/manager/actions/${id}`, method: 'PATCH', body: { done } }),
			invalidatesTags: [TAG],
		}),
		getTeamMap: builder.query<TeamMap, { date?: string; agentId?: string; businessUnitId?: string }>({
			query: (args) => `api/v1/manager/map${qs({ ...args })}`,
			providesTags: [{ type: 'Activities' as const, id: 'LIST' }],
		}),
	}),
});

export const {
	useGetItineraryQuery,
	useAddItineraryEntryMutation,
	useUpdateItineraryEntryMutation,
	useRemoveItineraryEntryMutation,
	useGetSessionsQuery,
	useGetSessionQuery,
	useCreateSessionMutation,
	useGetMeetingsQuery,
	useGetMeetingQuery,
	useGetStandardAgendaQuery,
	useCreateMeetingMutation,
	useAttendMeetingMutation,
	useGetMyActionsQuery,
	useSetActionDoneMutation,
	useGetTeamMapQuery,
} = managerApi;
