import { baseApi } from './baseApi';
import type { FormDashboard } from './formsApi';

// The Forms area's numbers (/api/v1/forms-area): its home, and each form's
// and meeting form's dashboard (their cards: forms.dashboard and
// meeting_forms.dashboard).

const TAG = 'FormsArea' as const;

export type Period = 7 | 30 | 90 | 365;
export interface DayCount {
	date: string;
	n: number;
}
export interface LabelCount {
	label: string;
	n: number;
}

export interface FormsOverview {
	period: { from: string; to: string };
	/** previous: the same number of days just before (the cards' ▲/▼). */
	forms: { total: number; open: number; responses: number; previous: number; today: number; perDay: DayCount[] } | null;
	meetings: { total: number; published: number; submissions: number; previous: number; today: number; upcoming: number; perDay: DayCount[] } | null;
	recent: { kind: 'form' | 'meeting'; formId: string; title: string; name: string | null; at: string; booked?: boolean }[];
	top: { kind: 'form' | 'meeting'; id: string; title: string; n: number }[];
}

/** One question's answers: choices counted, numbers summed up, the rest how many answered. */
export interface QuestionStat {
	id: string;
	label: string;
	type: string;
	answered: number;
	options?: LabelCount[];
	avg?: number | null;
	min?: number | null;
	max?: number | null;
}

export interface FormStats {
	period: { from: string; to: string };
	total: number;
	inPeriod: number;
	/** The same number of days just before. */
	previous: number;
	today: number;
	perDay: DayCount[];
	questions: Record<string, QuestionStat>;
	latest: { id: string; name: string | null; company?: string | null; at: string; booked?: boolean }[];
	// Meeting forms only.
	bookings?: LabelCount[];
	bookingStatus?: LabelCount[];
	sources?: LabelCount[];
	leadStatus?: LabelCount[];
	upcoming?: { startsAt: string; endsAt: string; timezone: string; meetingType: string; name: string; company: string | null }[];
}

export const formsAreaApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		getFormsOverview: build.query<{ data: FormsOverview }, Period>({
			query: (days) => ({ url: '/api/v1/forms-area/overview', params: { days } }),
			providesTags: [TAG],
		}),
		getFormStats: build.query<{ data: FormStats }, { kind: 'form' | 'meeting'; id: string; days: Period }>({
			query: ({ kind, id, days }) => ({ url: `/api/v1/forms-area/${kind === 'form' ? 'forms' : 'meetings'}/${id}/stats`, params: { days } }),
			providesTags: [TAG],
		}),
		getMeetingDashboard: build.query<{ data: { title: string; dashboard: FormDashboard | null } }, string>({
			query: (id) => `/api/v1/forms-area/meetings/${id}/dashboard`,
			providesTags: (_r, _e, id) => [{ type: TAG, id: `dash-${id}` }],
		}),
		saveMeetingDashboard: build.mutation<{ data: { dashboard: FormDashboard | null } }, { id: string; dashboard: FormDashboard | null }>({
			query: ({ id, dashboard }) => ({ url: `/api/v1/forms-area/meetings/${id}/dashboard`, method: 'PUT', body: { dashboard } }),
			invalidatesTags: (_r, _e, { id }) => [{ type: TAG, id: `dash-${id}` }],
		}),
	}),
});

export const { useGetFormsOverviewQuery, useGetFormStatsQuery, useGetMeetingDashboardQuery, useSaveMeetingDashboardMutation } = formsAreaApi;
