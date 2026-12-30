import { baseApi } from './baseApi';

// After Sales → Engineer performance (/api/v1/aftersales-performance): the six
// measures of the performance brief per Field Engineer, the team summary,
// each engineer's days, the goals, and the backend team's appearance ratings.

const TAG = 'AfterSalesPerformance' as const;

export type PerformancePeriod = 'day' | 'week' | 'month' | 'custom';
export interface PerformanceQuery {
	period: PerformancePeriod;
	date?: string;
	from?: string;
	to?: string;
}

export interface PerformanceGoals {
	maintenanceRate: number;
	installationRate: number;
	hotels: number;
	restaurants: number;
	bars: number;
	ratingPct: number;
	appearancePct: number;
	punctualityPct: number;
	salesDeadline: string;
	jobDayDeadline: string;
	waiverJobs: number;
}

export interface PerformanceMeasures {
	maintenance: { assigned: number; resolved: number; rate: number | null; goal: number };
	installation: { assigned: number; completed: number; rate: number | null; goal: number };
	engagements: {
		done: { hotel: number; restaurant: number; bar: number; other: number };
		total: number;
		target: { hotel: number; restaurant: number; bar: number; total: number };
		achievement: number | null;
		workdays: number;
		waivedDays: number;
		leaveDays: number;
	};
	rating: { count: number; average: number | null; pct: number | null; goal: number };
	appearance: { days: number; average: number | null; pct: number | null; goal: number };
	punctuality: { days: number; onTime: number; late: number; pct: number | null; goal: number };
}

export interface PerformanceDay {
	date: string;
	workday: boolean;
	onLeave: boolean;
	jobsOnHand: number;
	engagementWaived: boolean;
	maintenance: { assigned: number; resolved: number };
	installation: { assigned: number; completed: number };
	engagements: { hotel: number; restaurant: number; bar: number; other: number };
	rating: { count: number; average: number; pct: number | null } | null;
	appearance: { score: number; pct: number | null; dressing: number; attire: number; neatness: number; note: string | null; ratedBy: string | null } | null;
	checkIn: { at: string; deadline: string; late: boolean; photoUrl: string | null } | null;
	deadline: string;
}

export interface EngineerRow extends PerformanceMeasures {
	id: string;
	name: string;
	roleName: string | null;
	goals: PerformanceGoals;
	today: PerformanceDay | null;
}

export interface TeamPerformance {
	period: PerformancePeriod;
	from: string;
	to: string;
	goals: PerformanceGoals;
	summary: {
		engineers: number;
		maintenanceRate: number | null;
		installationRate: number | null;
		engagements: { total: number; target: number };
		engagementAchievement: number | null;
		ratingPct: number | null;
		appearancePct: number | null;
		punctualityPct: number | null;
		lateCheckIns: number;
	};
	engineers: EngineerRow[];
}

export interface EngineerPerformance extends PerformanceMeasures {
	period: PerformancePeriod;
	from: string;
	to: string;
	id: string;
	name: string;
	roleName: string | null;
	goals: PerformanceGoals;
	ownGoals: Partial<PerformanceGoals>;
	days: PerformanceDay[];
}

export interface AppearanceEngineer {
	id: string;
	name: string;
	roleName: string | null;
	checkIn: { id: string; at: string; photoUrl: string | null } | null;
	rating: { dressing: number; attire: number; neatness: number; score: number; note: string | null; ratedBy: string | null; ratedAt: string } | null;
}

const params = (q: object) => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== ''));

export const aftersalesPerformanceApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		getMyPerformance: build.query<{ data: EngineerPerformance }, PerformanceQuery>({
			query: (q) => ({ url: 'api/v1/aftersales-performance/mine', params: params(q) }),
			providesTags: [TAG],
		}),
		getTeamPerformance: build.query<{ data: TeamPerformance }, PerformanceQuery>({
			query: (q) => ({ url: 'api/v1/aftersales-performance/team', params: params(q) }),
			providesTags: [TAG],
		}),
		getEngineerPerformance: build.query<{ data: EngineerPerformance }, PerformanceQuery & { id: string }>({
			query: ({ id, ...q }) => ({ url: `api/v1/aftersales-performance/engineers/${id}`, params: params(q) }),
			providesTags: [TAG],
		}),
		getPerformanceGoals: build.query<{ data: { defaults: PerformanceGoals; company: PerformanceGoals; engineers: Record<string, Partial<PerformanceGoals>> } }, void>({
			query: () => 'api/v1/aftersales-performance/goals',
			providesTags: [TAG],
		}),
		savePerformanceGoals: build.mutation<{ data: unknown }, { memberId?: string | null; goals: Partial<PerformanceGoals> }>({
			query: (body) => ({ url: 'api/v1/aftersales-performance/goals', method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
		getAppearanceDay: build.query<{ data: { date: string; engineers: AppearanceEngineer[] } }, string>({
			query: (date) => ({ url: 'api/v1/aftersales-performance/appearance', params: { date } }),
			providesTags: [TAG],
		}),
		rateAppearance: build.mutation<{ data: AppearanceEngineer }, { memberId: string; date: string; dressing: number; attire: number; neatness: number; note?: string }>({
			query: (body) => ({ url: 'api/v1/aftersales-performance/appearance', method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const {
	useGetMyPerformanceQuery,
	useGetTeamPerformanceQuery,
	useGetEngineerPerformanceQuery,
	useGetPerformanceGoalsQuery,
	useSavePerformanceGoalsMutation,
	useGetAppearanceDayQuery,
	useRateAppearanceMutation,
} = aftersalesPerformanceApi;
