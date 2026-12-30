import { baseApi } from './baseApi';

// After Sales → Targets (API: /api/v1/aftersales-targets). Targets for every
// After Sales activity: jobs completed (all, or one task type such as
// Installation or Brazing), leads logged and leads that became sales; per
// After Sales role with a per-person override. Everyone in After Sales sees
// their own progress; After Sales Targets (View) the team and the targets,
// (Edit) sets them. Lead targets are shared with Sales activity.

const TAG = 'AftersalesTargets' as const;

export type AsMetric = 'jobs_completed' | 'leads_logged' | 'leads_converted';
export type AsPeriod = 'day' | 'week' | 'month';
export type AsTargetPeriod = 'daily' | 'weekly' | 'monthly';

export interface AsTarget {
	value: number;
	source: 'personal' | 'role';
	/** Lowered for approved leave: the target as set, before leave was taken off. */
	setValue?: number;
	lessLeave?: boolean;
}

/** One thing counted: a metric, or jobs of one task type ("jobs_completed:Brazing"). */
export interface AsLine {
	key: string;
	metric: AsMetric;
	taskType: string | null;
	label: string;
	unit: string;
}

export interface AsCell {
	actual: number;
	target: AsTarget | null;
}

export interface MyAsProgress {
	period: AsPeriod;
	from: string;
	to: string;
	leaveDays: number;
	onLeave: boolean;
	lines: (AsLine & AsCell)[];
}

export interface TeamAsProgress {
	period: AsPeriod;
	from: string;
	to: string;
	lines: AsLine[];
	people: { id: string; name: string; roleName: string | null; leaveDays: number; onLeave: boolean; cells: Record<string, AsCell> }[];
	totals: Record<string, { actual: number; target: number }>;
}

export interface AsTargetRow {
	id: string;
	metric: AsMetric;
	taskType: string | null;
	label: string;
	roleId: string | null;
	roleName: string | null;
	staffId: string | null;
	staffName: string | null;
	period: AsTargetPeriod;
	value: number;
	effectiveFrom: string;
	note: string | null;
	setByName: string | null;
	upcoming: boolean;
}

export interface AsTargetsResponse {
	data: AsTargetRow[];
	roles: { id: string; name: string }[];
	people: { id: string; name: string; roleId: string | null }[];
	taskTypes: string[];
	metrics: { id: AsMetric; label: string; unit: string; byTaskType: boolean }[];
	canEdit: boolean;
}

export interface NewAsTarget {
	roleId?: string;
	staffId?: string;
	metric: AsMetric;
	taskType?: string;
	period: AsTargetPeriod;
	value: number;
	effectiveFrom?: string;
	note?: string;
}

const qs = (o: object) => {
	const p = new URLSearchParams();
	Object.entries(o).forEach(([k, v]) => v !== undefined && v !== '' && p.set(k, String(v)));
	const s = p.toString();
	return s ? `?${s}` : '';
};

export const aftersalesTargetsApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (builder) => ({
		getMyAsProgress: builder.query<{ data: MyAsProgress }, { period: AsPeriod; date?: string }>({
			query: (a) => `/api/v1/aftersales-targets/mine${qs(a)}`,
			providesTags: [TAG],
		}),
		getTeamAsProgress: builder.query<{ data: TeamAsProgress }, { period: AsPeriod; date?: string }>({
			query: (a) => `/api/v1/aftersales-targets/team${qs(a)}`,
			providesTags: [TAG],
		}),
		getAsTargets: builder.query<AsTargetsResponse, void>({
			query: () => '/api/v1/aftersales-targets/targets',
			providesTags: [TAG],
		}),
		setAsTarget: builder.mutation<{ data: { id: string } }, NewAsTarget>({
			query: (body) => ({ url: '/api/v1/aftersales-targets/targets', method: 'POST', body }),
			// Lead targets show on Sales activity too.
			invalidatesTags: [TAG, 'AftersalesLeads' as never],
		}),
		removeAsTarget: builder.mutation<unknown, string>({
			query: (id) => ({ url: `/api/v1/aftersales-targets/targets/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG, 'AftersalesLeads' as never],
		}),
	}),
});

export const { useGetMyAsProgressQuery, useGetTeamAsProgressQuery, useGetAsTargetsQuery, useSetAsTargetMutation, useRemoveAsTargetMutation } = aftersalesTargetsApi;
