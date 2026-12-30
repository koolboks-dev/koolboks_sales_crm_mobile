import { baseApi } from './baseApi';
import type { VisitPlan } from './visitPlansApi';

// Field and phone activity (API: /api/v1/activities, TODO Phase 4): visits
// with a GPS check-in, calls, store-day tallies and DSA Lead check-ins, plus
// the agent's day (home) and progress against target.

export type ActivityKind = 'visit' | 'call' | 'store' | 'checkin' | 'recruit';
export type GeofenceStatus = 'verified' | 'outside' | 'no_gps' | 'pinned';
export type SharedItem = 'brochure' | 'price_list';
export type PerformancePeriod = 'day' | 'week' | 'month';
export type DayType = 'any' | 'field' | 'store' | 'off';

export interface Activity {
	id: string;
	kind: ActivityKind;
	date: string;
	status: 'open' | 'reported';
	checkedInAt: string | null;
	/** Visits: when the agent checked out (saved the report). */
	checkedOutAt: string | null;
	/** Visits: minutes from check-in to check-out. */
	timeSpentMinutes: number | null;
	checkInPhotoUrl: string | null;
	checkOutPhotoUrl: string | null;
	reportedAt: string | null;
	agent: { id: string; name: string; position: string };
	/** photoUrls: the customer's own photos (e.g. taken when the lead was added). */
	customer: { id: string; name: string; phone: string | null; address: string | null; photoUrls?: string[] } | null;
	/** A staff member, or a field contact not on the CRM (contact: true). */
	subject: { id: string; name: string; contact?: boolean; kind?: string; phone?: string | null } | null;
	/** The team member a lead or manager worked with on this visit. */
	workedWith?: { id: string; name: string; position: string | null; positionLabel: string | null; contact?: boolean } | null;
	category: { id: string; name: string; other?: string | null } | null;
	quantity: number;
	/** Whether it counts toward the dashboards' customer engagements, and why not. */
	engagement: ActivityEngagement;
	regionId: string | null;
	businessUnitId: string | null;
	businessUnitName?: string | null;
	locationName?: string | null;
	visitPlanId: string | null;
	location: { lat: number; lng: number; accuracyM: number | null } | null;
	geofence: { status: GeofenceStatus; distanceM: number | null; radiusM: number } | null;
	direction: 'inbound' | 'outbound' | null;
	connected: boolean | null;
	channel: 'call' | 'visit' | null;
	summary: string | null;
	outcome: { id: string; name: string; stage: 'open' | 'won' | 'lost' } | null;
	nextStep: string | null;
	followUpDate: string | null;
	followUpClosedAt: string | null;
	isLead: boolean;
	/** A lead's recruit (an ambassador or DSA signed up). */
	recruit?: { name: string; phone: string | null; position: string } | null;
	/** The quality assessment saved with a team check-in. */
	assessment?: { sessionId: string; overallScore: number | null };
	saleValue: number | null;
	productLines: { id: string; name: string | null }[];
	sharedItems: SharedItem[];
	angazaHandoff: boolean;
	photoUrl: string | null;
	/** Every photo, in the order taken; photoUrl is the first. */
	photoUrls?: string[];
	createdAt: string;
}

/** What every report can carry. */
export interface ReportInput {
	/** Money the customer paid on this visit or call (recorded as a collection with its receipts). */
	payment?: { amount: number; reference?: string; receipts?: { key: string; name: string; type: string; size?: number }[] };
	/** When the agent checked out, for a report sent later from the phone. */
	checkedOutAt?: string;
	summary?: string;
	outcomeStatusId?: string;
	nextStep?: string;
	followUpDate?: string;
	isLead?: boolean;
	saleValue?: number;
	productLineIds?: string[];
	sharedItems?: SharedItem[];
	angazaHandoff?: boolean;
	locationName?: string;
	businessUnitId?: string;
}

interface Where {
	lat?: number;
	lng?: number;
	accuracyM?: number;
	clientRef?: string;
}

export type LogInput =
	| ({ kind: 'visit'; customerId?: string; businessUnitId?: string; locationName?: string; workedWithStaffId?: string; workedWithContactId?: string } & Where & ReportInput)
	| ({ kind: 'call'; customerId: string; direction: 'inbound' | 'outbound'; connected: boolean } & Where & ReportInput)
	| ({ kind: 'store'; customerId?: string; categoryId?: string; categoryOther?: string; quantity?: number } & Where & ReportInput)
	| ({
			kind: 'checkin';
			/** One of these: a staff member, or a field contact not on the CRM. */
			subjectStaffId?: string;
			subjectContactId?: string;
			channel: 'call' | 'visit';
			summary?: string;
			nextStep?: string;
			/** Optional quality assessment of the person (saved as a coaching session). */
			scores?: { criterionId: string; score: number; comment?: string }[];
			strengths?: string;
			gaps?: string;
	  } & Where)
	| ({ kind: 'recruit'; recruitName: string; recruitPhone?: string; summary?: string; nextStep?: string } & Where);

export interface MetricLine {
	target: number | null;
	targetSource: 'set' | 'set, less leave' | 'from daily' | null;
	actual: number;
	variance: number | null;
	percent: number | null;
}

export interface PerformanceMetric extends MetricLine {
	metric: string;
	label: string;
	unit: 'count' | 'currency';
	connected?: number;
	byCategory?: (MetricLine & { category: { id: string; name: string } })[];
}

export interface Performance {
	staffId?: string;
	position?: string;
	period: PerformancePeriod;
	from: string;
	to: string;
	dayType: DayType | null;
	/** On approved leave that day (period "day"): no daily target. */
	onLeave?: boolean;
	/** Working days on approved leave in the week or month: their targets are left out. */
	leaveDays?: number;
	metrics: PerformanceMetric[];
	days?: { date: string; ENGAGEMENTS: number; CALLS: number; SALES_VALUE: number }[];
}

export interface FollowUps {
	overdue: Activity[];
	dueToday: Activity[];
	upcoming: Activity[];
}

export interface Home {
	date: string;
	weekStart: string;
	me: { position: string; positionLabel: string; dayType: DayType; kinds: ActivityKind[]; canNameWorkedWith?: boolean };
	settings: { geofenceRadiusM: number; angazaUrl: string | null };
	today: Performance;
	plans: VisitPlan[];
	followUps: FollowUps;
	openVisits: Activity[];
}

export interface DsaWeek {
	weekStart: string;
	/** The lead's team: their check-ins on each person this week and today. */
	data: { id: string; name: string; phone: string | null; position: string; positionLabel: string; businessUnit: string | null; checkins: number; today: number; lastAt: string | null }[];
}

export interface ActivityEngagement {
	counts: boolean;
	/** Counted on the team dashboards (agents' work only, not a manager's own). */
	onTeamDashboard: boolean;
	quantity: number;
	reason: string | null;
}

/** Every match (not just the page), added up the way the dashboards do. */
export interface ActivitySummary {
	activities: number;
	engagements: number;
	/** What the team dashboards count for the same rows. */
	teamEngagements: number;
	notCounted: number;
	byCategory: { category: { id: string; name: string } | null; activities: number; engagements: number; teamEngagements: number; notCounted: number }[];
}

export interface ActivityListArgs {
	from?: string;
	to?: string;
	agentId?: string;
	regionId?: string;
	customerId?: string;
	/** Visits made with this team member. */
	workedWithId?: string;
	/** Everything with one field contact. */
	contactId?: string;
	kind?: ActivityKind;
	geofence?: GeofenceStatus;
	status?: 'open' | 'reported';
	/** A customer category id, or 'none' for activities with no category. */
	categoryId?: string;
	page?: number;
	limit?: number;
}

export interface ActivityPage {
	data: Activity[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
	summary?: ActivitySummary;
}

const qs = (args: Record<string, string | number | undefined>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v !== undefined && v !== '') p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

const TAG = { type: 'Activities' as const, id: 'LIST' };
// Reports tick list entries and move lead statuses, so those refresh too.
const AFTER_REPORT = [
	TAG,
	{ type: 'Org' as const, id: 'VISIT_PLANS' },
	{ type: 'Org' as const, id: 'CUSTOMERS' },
];

export const activitiesApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getHome: builder.query<Home, { date?: string } | void>({
			query: (args) => `api/v1/activities/home${qs({ date: args?.date })}`,
			providesTags: [TAG, { type: 'Org' as const, id: 'VISIT_PLANS' }],
		}),
		getPerformance: builder.query<Performance, { period: PerformancePeriod; date?: string; staffId?: string }>({
			query: (args) => `api/v1/activities/performance${qs({ ...args })}`,
			providesTags: [TAG],
		}),
		getDsaCheckins: builder.query<DsaWeek, { date?: string } | void>({
			query: (args) => `api/v1/activities/dsa-checkins${qs({ date: args?.date })}`,
			providesTags: [TAG],
		}),
		getActivities: builder.query<ActivityPage, ActivityListArgs | void>({
			query: (args) => `api/v1/activities${qs({ ...(args || {}) })}`,
			providesTags: [TAG],
		}),
		/** Regions the caller's field activity can be filtered by. */
		getActivityRegions: builder.query<{ data: { id: string; name: string }[] }, void>({
			query: () => 'api/v1/activities/regions',
		}),
		getActivity: builder.query<{ data: Activity }, string>({
			query: (id) => `api/v1/activities/${id}`,
			providesTags: [TAG],
		}),
		checkIn: builder.mutation<{ data: Activity }, { customerId?: string; businessUnitId?: string; locationName?: string; workedWithStaffId?: string; workedWithContactId?: string } & Where>({
			query: (body) => ({ url: 'api/v1/activities/check-in', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		reportVisit: builder.mutation<{ data: Activity }, { id: string; workedWithStaffId?: string | null; workedWithContactId?: string | null } & ReportInput>({
			query: ({ id, ...body }) => ({ url: `api/v1/activities/${id}/report`, method: 'POST', body }),
			invalidatesTags: AFTER_REPORT,
		}),
		logActivity: builder.mutation<{ data: Activity }, LogInput>({
			query: (body) => ({ url: 'api/v1/activities', method: 'POST', body }),
			invalidatesTags: AFTER_REPORT,
		}),
		closeFollowUp: builder.mutation<{ data: Activity }, string>({
			query: (id) => ({ url: `api/v1/activities/${id}/follow-up/close`, method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		/** stage: a visit's check-in or check-out photo; omit to add to the visit's photos. */
		uploadActivityPhoto: builder.mutation<{ data: Activity }, { id: string; file: File; stage?: 'check_in' | 'check_out' }>({
			query: ({ id, file, stage }) => {
				const body = new FormData();
				body.append('photo', file);
				return { url: `api/v1/activities/${id}/photo${stage ? `?stage=${stage}` : ''}`, method: 'POST', body };
			},
			invalidatesTags: [TAG],
		}),
	}),
});

export const {
	useGetHomeQuery,
	useGetPerformanceQuery,
	useGetDsaCheckinsQuery,
	useGetActivitiesQuery,
	useGetActivityRegionsQuery,
	useGetActivityQuery,
	useCheckInMutation,
	useReportVisitMutation,
	useLogActivityMutation,
	useCloseFollowUpMutation,
	useUploadActivityPhotoMutation,
} = activitiesApi;

/** A random id for a submit, so a retry after a dropped connection isn't saved twice. */
export const newClientRef = () =>
	typeof crypto !== 'undefined' && 'randomUUID' in crypto
		? crypto.randomUUID()
		: 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

// ---- Managers' dashboard (API: /api/v1/dashboard)

export interface DashboardAgent {
	id: string;
	name: string;
	position: string;
	positionLabel: string;
	businessUnit: string | null;
	engagements: number;
	visits: number;
	verified: number;
	outside: number;
	calls: number;
	connected: number;
	leads: number;
	prospects: number;
	conversions: number;
	sales: number;
	overdueFollowUps: number;
	lastActiveOn: string | null;
	reportedOnLastDay: boolean;
	dayOff: boolean;
	/** On approved leave that day (dayOff is true too). */
	onLeave?: boolean;
	target: { metric: 'ENGAGEMENTS' | 'CALLS'; value: number; actual: number; percent: number | null } | null;
}

export interface Dashboard {
	from: string;
	to: string;
	totals: {
		agents: number;
		agentsReported: number;
		engagements: number;
		visits: number;
		verified: number;
		outside: number;
		calls: number;
		connected: number;
		leads: number;
		prospects: number;
		conversions: number;
		sales: number;
		overdueFollowUps: number;
	};
	agents: DashboardAgent[];
	noReport: { id: string; name: string; positionLabel: string; businessUnit: string | null; lastActiveOn: string | null }[];
	pipeline: { id: string; name: string; stage: 'open' | 'won' | 'lost'; count: number }[];
	charts: {
		days: { date: string; engagements: number; visits: number; calls: number; leads: number; prospects: number; sales: number }[];
		byCategory: { name: string; value: number }[];
		byPosition: { position: string; label: string; engagements: number; calls: number; sales: number }[];
		byBusinessUnit: { name: string; engagements: number; sales: number }[];
		checkins: { status: 'verified' | 'outside' | 'no_gps' | 'pinned'; value: number }[];
	};
	previous: { from: string; to: string; engagements: number; visits: number; calls: number; sales: number };
	/** One product line's numbers only; `own`: the viewer's position looks after it (always shown). */
	channel: { id: string; name: string; own: boolean } | null;
}

export const dashboardApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getDashboard: builder.query<Dashboard, { from?: string; to?: string; businessUnitId?: string; productLineId?: string }>({
			query: (args) => `api/v1/dashboard${qs({ ...args })}`,
			providesTags: [TAG],
		}),
	}),
});

export const { useGetDashboardQuery } = dashboardApi;

export interface LeaderboardRow {
	rank: number;
	id: string;
	name: string;
	positionLabel: string;
	businessUnit: string | null;
	engagements: number;
	calls: number;
	leads: number;
	conversions: number;
	sales: number;
	percent: number | null;
	isMe: boolean;
}

export const leaderboardApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getLeaderboard: builder.query<{ from: string; to: string; data: LeaderboardRow[] }, { from?: string; to?: string }>({
			query: (args) => `api/v1/dashboard/leaderboard${qs({ ...args })}`,
			providesTags: [TAG],
		}),
		/** Past monthly seasons, newest first, with their top three. */
		getLeaderboardSeasons: builder.query<{ data: LeaderboardSeason[] }, void>({
			query: () => 'api/v1/dashboard/leaderboard/seasons',
			providesTags: [TAG],
		}),
		/** The badges worn now: last season's winners by staff id. */
		getLeaderboardBadges: builder.query<{ data: { season: string | null; label: string | null; badges: Record<string, Medal> } }, void>({
			query: () => 'api/v1/dashboard/leaderboard/badges',
			providesTags: [TAG],
		}),
	}),
});

export type Medal = 'gold' | 'silver' | 'bronze';
export interface LeaderboardSeason {
	season: string;
	label: string;
	winners: { rank: 1 | 2 | 3; medal: Medal; staffId: string; name: string; businessUnit: string | null; percent: number | null; engagements: number; calls: number; sales: number }[];
}

export const { useGetLeaderboardQuery, useGetLeaderboardSeasonsQuery, useGetLeaderboardBadgesQuery } = leaderboardApi;
