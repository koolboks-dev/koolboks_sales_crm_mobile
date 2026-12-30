import { baseApi } from './baseApi';
import type { PositionCode } from './staffApi';

// Targets (API: /api/v1/targets). Changed by the Super Admin in
// Settings → Targets; each change starts on a date (default tomorrow).

export type Period = 'daily' | 'weekly' | 'monthly';
export type DayType = 'any' | 'field' | 'store';

export interface Metric {
	code: string;
	label: string;
	help?: string;
	positions: PositionCode[];
	periods: Period[];
	byCategory?: boolean;
	unit: 'count' | 'currency';
}

export interface TargetPosition {
	code: PositionCode;
	label: string;
	metrics: string[];
	dailyDayTypes: DayType[];
}

export interface TargetRow {
	id: string;
	position: PositionCode;
	staffId: string | null;
	metric: string;
	period: Period;
	dayType: DayType;
	categoryId: string | null;
	value: number | null;
	effectiveFrom: string;
	note: string | null;
	updatedAt: string;
	updatedBy: string | null;
}

export interface TargetSummary {
	metric: string;
	period: Period;
	dayType: DayType;
	categoryId: string | null;
	/** In force today (null: no target). */
	current: TargetRow | null;
	/** Changes that start later. */
	scheduled: TargetRow[];
}

export interface TargetKey {
	position: PositionCode;
	metric: string;
	period: Period;
	dayType: DayType;
	categoryId?: string | null;
	staffId?: string;
}

export interface SetTargetArgs extends Omit<TargetKey, 'staffId'> {
	staffId?: string | null;
	value: number | null;
	effectiveFrom?: string;
	note?: string;
}

const qs = (args: Record<string, string | null | undefined>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v != null && v !== '') p.set(k, v);
	const s = p.toString();
	return s ? `?${s}` : '';
};

export const targetsApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getTargetMetrics: builder.query<{ data: Metric[]; positions: TargetPosition[]; today: string }, void>({
			query: () => 'api/v1/targets/metrics',
		}),
		getPositionTargets: builder.query<{ position: PositionCode; asOf: string; data: TargetSummary[] }, PositionCode>({
			query: (position) => `api/v1/targets${qs({ position })}`,
			providesTags: (_r, _e, position) => [{ type: 'Targets', id: position }],
		}),
		getTargetOverrides: builder.query<
			{ staffId: string; position: PositionCode; asOf: string; data: TargetSummary[] },
			string
		>({
			query: (staffId) => `api/v1/targets/overrides/${staffId}`,
			providesTags: (_r, _e, staffId) => [{ type: 'Targets', id: `staff:${staffId}` }],
		}),
		getTargetHistory: builder.query<{ data: TargetRow[] }, TargetKey>({
			query: ({ categoryId, staffId, ...key }) =>
				`api/v1/targets/history${qs({ ...key, categoryId: categoryId ?? undefined, staffId })}`,
			providesTags: (_r, _e, k) => [{ type: 'Targets', id: k.staffId ? `staff:${k.staffId}` : k.position }],
		}),
		setTarget: builder.mutation<{ data: TargetRow | null; unchanged: boolean }, SetTargetArgs>({
			query: (body) => ({ url: 'api/v1/targets', method: 'PUT', body }),
			invalidatesTags: (_r, _e, a) => [{ type: 'Targets', id: a.staffId ? `staff:${a.staffId}` : a.position }],
		}),
		cancelTargetChange: builder.mutation<void, { id: string; position: PositionCode; staffId?: string | null }>({
			query: ({ id }) => ({ url: `api/v1/targets/${id}`, method: 'DELETE' }),
			invalidatesTags: (_r, _e, a) => [{ type: 'Targets', id: a.staffId ? `staff:${a.staffId}` : a.position }],
		}),
	}),
});

export const {
	useGetTargetMetricsQuery,
	useGetPositionTargetsQuery,
	useGetTargetOverridesQuery,
	useGetTargetHistoryQuery,
	useSetTargetMutation,
	useCancelTargetChangeMutation,
} = targetsApi;

export const PERIOD_LABELS: Record<Period, string> = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };
export const DAY_TYPE_LABELS: Record<DayType, string> = { any: '', field: 'field day', store: 'store day' };
