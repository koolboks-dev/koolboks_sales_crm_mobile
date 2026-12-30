import { baseApi } from './baseApi';

// Visit and call lists (API: /api/v1/visit-plans, TODO T3.3).

export type PlanPeriod = 'day' | 'week';
export type PlanKind = 'visit' | 'call';

export interface VisitPlan {
	id: string;
	period: PlanPeriod;
	startDate: string;
	kind: PlanKind;
	note: string | null;
	done: boolean;
	doneAt: string | null;
	agent: { id: string; name: string; position: string };
	customer: {
		id: string;
		name: string;
		phone: string | null;
		address: string | null;
		location: { lat: number; lng: number } | null;
		category: string | null;
		leadStatus: { name: string; stage: 'open' | 'won' | 'lost' } | null;
		isActive: boolean;
	};
	createdAt: string;
}

export interface PlanList {
	date: string;
	weekStart: string;
	data: VisitPlan[];
}

const qs = (args: Record<string, string | undefined>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v) p.set(k, v);
	const s = p.toString();
	return s ? `?${s}` : '';
};

const TAG = { type: 'Org' as const, id: 'VISIT_PLANS' };

export const visitPlansApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getVisitPlans: builder.query<PlanList, { date?: string; agentId?: string; kind?: PlanKind; status?: 'open' | 'done' }>({
			query: (args) => `api/v1/visit-plans${qs(args)}`,
			providesTags: [TAG],
		}),
		getMyVisitPlans: builder.query<PlanList, { date?: string } | void>({
			query: (args) => `api/v1/visit-plans/me${qs({ date: args?.date })}`,
			providesTags: [TAG],
		}),
		addVisitPlans: builder.mutation<
			{ data: { added: number; alreadyListed: number; startDate: string } },
			{ agentId: string; customerIds: string[]; period: PlanPeriod; date: string; kind: PlanKind; note?: string }
		>({
			query: (body) => ({ url: 'api/v1/visit-plans', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		removeVisitPlan: builder.mutation<unknown, string>({
			query: (id) => ({ url: `api/v1/visit-plans/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const {
	useGetVisitPlansQuery,
	useGetMyVisitPlansQuery,
	useAddVisitPlansMutation,
	useRemoveVisitPlanMutation,
} = visitPlansApi;

/** Today in Lagos as YYYY-MM-DD (the API's business day). */
export const lagosToday = () =>
	new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
