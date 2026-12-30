import { baseApi } from './baseApi';

/**
 * The engineer's trip to a job ("On my way", before check-in): the phone's
 * live position while it's on, and the trips the RMC and supervisors follow
 * on the map (the API's aftersales.trips.js).
 */
export interface TripPoint {
	lat: number;
	lng: number;
	accuracyM: number | null;
	speed?: number | null;
	at: string | null;
}

/** On duty: what the engineer did when (a trip to a job, at the job, going home), for the trail's colours on Live tracking. */
export interface DutyActivity {
	kind: 'to_job' | 'at_job' | 'home';
	from: string;
	to: string | null;
	jobNumber: number | string | null;
}

export interface JobTrip {
	id: string;
	/** "duty": an engineer clocked in (live from clock-in to clock-out), not a trip to a job; "home": going home after a job (HomeTrip). */
	kind?: 'duty' | 'home';
	checkinId?: string;
	clockInAddress?: string | null;
	jobId: string | null;
	jobNumber: string | null;
	engineer: { id: string; name: string | null; phone?: string | null };
	live: boolean;
	startedAt: string;
	endedAt: string | null;
	endReason: 'work_started' | 'arrived' | 'stopped' | 'replaced' | 'timeout' | null;
	start: { lat: number; lng: number } | null;
	last: { lat: number; lng: number; accuracyM: number | null; speed: number | null; heading: number | null; at: string | null } | null;
	distanceM: number;
	pointCount: number;
	job?: { contactName: string | null; address: string | null; region: string | null; taskType: string | null; rmcId: string | null; rmcName: string | null; status: string; checkedInAt: string | null };
	points?: TripPoint[];
	/** On duty: the day's activities (Live tracking colours the trail by them). */
	activities?: DutyActivity[];
}

/** A position as the phone sends it. */
export interface SentPoint {
	lat: number;
	lng: number;
	accuracy?: number | null;
	speed?: number | null;
	heading?: number | null;
	at: string;
}

/**
 * Going home: after finishing a job the engineer picks their house address and is tracked live
 * until they get there. The float pays the route (routeKm, worked out when they set off), never
 * what they drove (distanceM): going off course adds nothing. Only a trip that got home (paid) counts.
 */
export interface HomeTrip extends Omit<JobTrip, 'kind' | 'endReason'> {
	kind: 'home';
	endReason: 'arrived' | 'stopped' | 'replaced' | 'timeout' | null;
	arrivedAt: string | null;
	home: { address: string; lat: number; lng: number };
	routeM: number;
	routeKm: number;
	/** "road": Mapbox's driving route; "straight": the map couldn't answer. */
	routeSource: 'road' | 'straight';
	routeSecs: number | null;
	routeLine: { lat: number; lng: number }[] | null;
	/** Got home: the route is on the float. */
	paid: boolean;
	/** Straight line from the last position to home. */
	remainingM: number;
	offRouteM: number;
	offRoute: boolean;
}
export interface HomePlace {
	label: string;
	address: string;
	lat: number;
	lng: number;
}
export interface HomeStatus {
	can: boolean;
	reason: string | null;
	trip: HomeTrip | null;
	home: { address: string; lat: number; lng: number; updatedAt: string } | null;
}
/** My jobs' Return trip: the home trip for the day, from the job sent for review last today. */
export interface DayHomeStatus extends HomeStatus {
	job: { id: string; jobNumber: string; contactName: string | null } | null;
}

const MINE = { type: 'AfterSales' as const, id: 'TRIP-MINE' };
const HOME_MINE = { type: 'AfterSales' as const, id: 'HOME-TRIP-MINE' };
const homeOf = (id: string) => ({ type: 'AfterSales' as const, id: `HOME-${id}` });
const LIVE = { type: 'AfterSales' as const, id: 'TRIPS-LIVE' };
const ON_DUTY = { type: 'AfterSales' as const, id: 'ON-DUTY' };
const ofJob = (id: string) => ({ type: 'AfterSales' as const, id: `TRIPS-${id}` });
const U = (p: string) => `api/v1/aftersales${p}`;

export const aftersalesTripsApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getMyTrip: builder.query<JobTrip | null, void>({
			query: () => U('/trips/mine'),
			transformResponse: (r: { data: JobTrip | null }) => r.data,
			providesTags: [MINE],
		}),
		getJobTrips: builder.query<JobTrip[], string>({
			query: (id) => U(`/jobs/${id}/trips`),
			transformResponse: (r: { data: JobTrip[] }) => r.data,
			providesTags: (_r, _e, id) => [ofJob(id)],
		}),
		getLiveTrips: builder.query<JobTrip[], { region?: string } | void>({
			query: (q) => ({ url: U('/trips/live'), params: q && q.region ? { region: q.region } : undefined }),
			transformResponse: (r: { data: JobTrip[] }) => r.data,
			providesTags: [LIVE],
		}),
		/** Engineers clocked in now, with the day's trail (Live tracking). */
		getOnDuty: builder.query<JobTrip[], void>({
			query: () => U('/on-duty'),
			transformResponse: (r: { data: JobTrip[] }) => r.data,
			providesTags: [ON_DUTY],
		}),
		startTrip: builder.mutation<JobTrip, { jobId: string; lat?: number | null; lng?: number | null; accuracy?: number | null; clientRef?: string }>({
			query: ({ jobId, ...body }) => ({ url: U(`/jobs/${jobId}/trip/start`), method: 'POST', body }),
			transformResponse: (r: { data: JobTrip }) => r.data,
			invalidatesTags: (_r, _e, { jobId }) => [MINE, LIVE, ofJob(jobId), { type: 'AfterSales', id: jobId }],
		}),
		// --- Going home ---
		getHomeStatus: builder.query<HomeStatus, string>({
			query: (jobId) => U(`/jobs/${jobId}/home-trip`),
			transformResponse: (r: { data: HomeStatus }) => r.data,
			providesTags: (_r, _e, id) => [homeOf(id), HOME_MINE],
		}),
		getDayHomeStatus: builder.query<DayHomeStatus, void>({
			query: () => U('/home-trip/status'),
			transformResponse: (r: { data: DayHomeStatus }) => r.data,
			providesTags: [HOME_MINE, { type: 'AfterSales', id: 'LIST' }],
		}),
		startDayHomeTrip: builder.mutation<HomeTrip, { lat: number; lng: number; accuracy?: number | null; address: string; homeLat: number; homeLng: number; saveHome?: boolean; clientRef?: string }>({
			query: (body) => ({ url: U('/home-trip/start'), method: 'POST', body }),
			transformResponse: (r: { data: HomeTrip }) => r.data,
			invalidatesTags: (r) => [HOME_MINE, LIVE, ...(r?.jobId ? [homeOf(r.jobId), { type: 'AfterSales' as const, id: r.jobId }] : [])],
		}),
		getMyHomeTrip: builder.query<HomeTrip | null, void>({
			query: () => U('/home-trip/mine'),
			transformResponse: (r: { data: HomeTrip | null }) => r.data,
			providesTags: [HOME_MINE],
		}),
		getJobHomeTrips: builder.query<HomeTrip[], string>({
			query: (id) => U(`/jobs/${id}/home-trips`),
			transformResponse: (r: { data: HomeTrip[] }) => r.data,
			providesTags: (_r, _e, id) => [homeOf(id)],
		}),
		searchPlaces: builder.query<HomePlace[], { q: string; lat?: number; lng?: number }>({
			query: (params) => ({ url: U('/places'), params }),
			transformResponse: (r: { data: HomePlace[] }) => r.data,
			keepUnusedDataFor: 120,
		}),
		startHomeTrip: builder.mutation<
			HomeTrip,
			{ jobId: string; lat: number; lng: number; accuracy?: number | null; address: string; homeLat: number; homeLng: number; saveHome?: boolean; clientRef?: string }
		>({
			query: ({ jobId, ...body }) => ({ url: U(`/jobs/${jobId}/home-trip/start`), method: 'POST', body }),
			transformResponse: (r: { data: HomeTrip }) => r.data,
			invalidatesTags: (_r, _e, { jobId }) => [HOME_MINE, LIVE, homeOf(jobId), { type: 'AfterSales', id: jobId }],
		}),
		sendHomePoints: builder.mutation<{ data: HomeTrip; saved: number; arrived: boolean }, { points: SentPoint[] }>({
			query: (body) => ({ url: U('/home-trip/points'), method: 'POST', body }),
		}),
		arriveHome: builder.mutation<HomeTrip, { lat?: number | null; lng?: number | null }>({
			query: (body) => ({ url: U('/home-trip/arrive'), method: 'POST', body }),
			transformResponse: (r: { data: HomeTrip }) => r.data,
			invalidatesTags: (r) => [HOME_MINE, LIVE, ...(r ? [homeOf(r.jobId ?? '')] : [])],
		}),
		stopHomeTrip: builder.mutation<HomeTrip, void>({
			query: () => ({ url: U('/home-trip/stop'), method: 'POST' }),
			transformResponse: (r: { data: HomeTrip }) => r.data,
			invalidatesTags: (r) => [HOME_MINE, LIVE, ...(r ? [homeOf(r.jobId ?? '')] : [])],
		}),
		// The tracker sends these quietly: it doesn't refetch anything (the server nudges watchers instead).
		sendTripPoints: builder.mutation<{ data: JobTrip; saved: number }, { jobId: string; points: SentPoint[] }>({
			query: ({ jobId, points }) => ({ url: U(`/jobs/${jobId}/trip/points`), method: 'POST', body: { points } }),
		}),
	}),
});

export const {
	useGetMyTripQuery,
	useGetJobTripsQuery,
	useGetLiveTripsQuery,
	useGetOnDutyQuery,
	useStartTripMutation,
	useSendTripPointsMutation,
	useGetHomeStatusQuery,
	useGetMyHomeTripQuery,
	useGetDayHomeStatusQuery,
	useStartDayHomeTripMutation,
	useGetJobHomeTripsQuery,
	useSearchPlacesQuery,
	useStartHomeTripMutation,
	useSendHomePointsMutation,
	useArriveHomeMutation,
	useStopHomeTripMutation,
} = aftersalesTripsApi;

/** Statuses after which the engineer can go home (the API's FINISHED_STATUSES). */
export const HOME_FROM_STATUSES = ['pending_review', 'completed', 'closed'];

/** "1.2 km" / "350 m". */
export const distanceText = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);

/** Statuses a trip can start from (the API's TRIP_STATUSES). */
export const TRIP_STATUSES = ['accepted', 'in_progress', 'pending', 'rework', 'awaiting_customer', 'awaiting_payment'];
