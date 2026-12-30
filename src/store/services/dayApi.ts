import { baseApi } from './baseApi';

/** Milestones (confetti), the My Day summary, and Focus mode (the API's milestones, daySummary and focus modules). */
export interface Milestone {
	key: string;
	title: string;
	detail: string | null;
	reachedAt: string;
}

export interface DaySummary {
	date: string;
	firstName: string;
	greeting: string;
	followUps: { dueToday: { id: string; name: string; nextStep: string | null }[]; dueTodayCount: number; overdue: number };
	meetings: { id: string; title: string; when: string; location: string | null }[];
	birthdays: string[];
	holidays: string[];
	tasks: { key: string; label: string; one: string; count: number; link: string }[];
	tip: string;
	empty: boolean;
}

export interface Focus {
	until: string | null;
}

export const dayApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getNewMilestones: builder.query<{ data: Milestone[] }, void>({
			query: () => 'api/v1/milestones/new',
			providesTags: ['Milestones'],
		}),
		markMilestonesSeen: builder.mutation<{ data: { ok: boolean } }, string[]>({
			query: (keys) => ({ url: 'api/v1/milestones/seen', method: 'POST', body: { keys } }),
			invalidatesTags: ['Milestones'],
		}),
		getDaySummary: builder.query<{ data: DaySummary }, void>({
			query: () => 'api/v1/day-summary',
		}),
		getFocus: builder.query<{ data: Focus }, void>({
			query: () => 'api/v1/focus',
			providesTags: ['Focus'],
		}),
		setFocus: builder.mutation<{ data: Focus }, { minutes: number } | { untilEndOfDay: true }>({
			query: (body) => ({ url: 'api/v1/focus', method: 'POST', body }),
			invalidatesTags: ['Focus'],
		}),
		endFocus: builder.mutation<{ data: Focus }, void>({
			query: () => ({ url: 'api/v1/focus', method: 'DELETE' }),
			invalidatesTags: ['Focus'],
		}),
	}),
});

export const { useGetNewMilestonesQuery, useMarkMilestonesSeenMutation, useGetDaySummaryQuery, useGetFocusQuery, useSetFocusMutation, useEndFocusMutation } = dayApi;

/** Notifications that always sound, even in Focus mode (as the API's focus.service.js isUrgent). */
export const isUrgentNotification = (type?: string | null) => /urgent|escalat|sla_|rework|from_cs/.test(String(type ?? ''));

/** "until 14:30" (Lagos). */
export const untilText = (iso: string) => `until ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })}`;

/** In Focus mode right now (until is in the future). */
export const focusing = (f?: Focus | null) => Boolean(f?.until && Date.parse(f.until) > Date.now());
