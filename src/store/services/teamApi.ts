import { baseApi } from './baseApi';

/** Team connection (the API's team/team.service.js): who's out, new joiners, polls, the mood check. */
export interface TeamPerson {
	id: string;
	name: string;
	avatar: string | null;
	role: string | null;
	department: string | null;
}

export interface OutToday {
	date: string;
	onLeave: (TeamPerson & { type: string; sick: boolean; until: string; back: string })[];
	dayOff: TeamPerson[];
	inField: (TeamPerson & { visits: number; lastVisitAt: string | null })[];
	counts: { onLeave: number; sick: number; dayOff: number; inField: number };
}

export interface Joiner extends TeamPerson {
	joinedAt: string;
	hellos: number;
	saidHi: boolean;
	isMe: boolean;
}

export interface OnboardingItem {
	key: string;
	label: string;
	hint: string;
	link: string | null;
	auto?: boolean;
	done: boolean;
}
export interface Onboarding {
	joinedAt: string;
	items: OnboardingItem[];
	done: number;
	total: number;
}

export interface Poll {
	id: string;
	question: string;
	author: { id: string; name: string };
	department: string | null;
	multi: boolean;
	anonymous: boolean;
	closesAt: string | null;
	createdAt: string;
	open: boolean;
	isAuthor: boolean;
	voters: number;
	mine: number[] | null;
	showResults: boolean;
	options: { index: number; label: string; votes: number | null; voters?: string[] }[];
}

export interface NewPoll {
	question: string;
	options: string[];
	multi?: boolean;
	anonymous?: boolean;
	departmentId?: string | null;
	closesAt?: string | null;
}

export interface MyMood {
	week: string;
	answer: { mood: number; note: string | null } | null;
	ask: boolean;
}

export interface MoodSummary {
	responses: number;
	teamSize: number;
	hidden: boolean;
	average?: number;
	spread?: number[];
}
export interface TeamMood {
	scope: 'team' | 'company';
	week: string;
	minGroup: number;
	weeks: (MoodSummary & { week: string })[];
	notes: { mood: number; note: string }[];
	departments: (MoodSummary & { id: string; name: string })[] | null;
}

export const MOODS: { value: number; emoji: string; label: string }[] = [
	{ value: 1, emoji: '😞', label: 'Rough' },
	{ value: 2, emoji: '🙁', label: 'Not great' },
	{ value: 3, emoji: '😐', label: 'Okay' },
	{ value: 4, emoji: '🙂', label: 'Good' },
	{ value: 5, emoji: '😄', label: 'Great' },
];

const TAG = 'Team' as const;

export const teamApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getOutToday: builder.query<{ data: OutToday }, string | void>({
			query: (departmentId) => `api/v1/team/out-today${departmentId ? `?departmentId=${departmentId}` : ''}`,
			providesTags: [TAG],
		}),
		getJoiners: builder.query<{ data: Joiner[] }, void>({
			query: () => 'api/v1/team/joiners',
			providesTags: [TAG],
		}),
		sayHi: builder.mutation<{ data: { ok: boolean } }, { id: string; message?: string }>({
			query: ({ id, message }) => ({ url: `api/v1/team/joiners/${id}/hi`, method: 'POST', body: message ? { message } : {} }),
			invalidatesTags: [TAG],
		}),
		getOnboarding: builder.query<{ data: Onboarding | null }, void>({
			query: () => 'api/v1/team/onboarding',
			providesTags: [TAG],
		}),
		tickOnboarding: builder.mutation<{ data: Onboarding }, { key: string; done: boolean }>({
			query: ({ key, done }) => ({ url: `api/v1/team/onboarding/${key}`, method: 'POST', body: { done } }),
			invalidatesTags: [TAG],
		}),
		hideOnboarding: builder.mutation<{ data: { ok: boolean } }, void>({
			query: () => ({ url: 'api/v1/team/onboarding/hide', method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		getPolls: builder.query<{ data: Poll[] }, void>({
			query: () => 'api/v1/team/polls',
			providesTags: [TAG],
		}),
		createPoll: builder.mutation<{ data: Poll }, NewPoll>({
			query: (body) => ({ url: 'api/v1/team/polls', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		votePoll: builder.mutation<{ data: Poll }, { id: string; choices: number[] }>({
			query: ({ id, choices }) => ({ url: `api/v1/team/polls/${id}/vote`, method: 'POST', body: { choices } }),
			invalidatesTags: [TAG],
		}),
		closePoll: builder.mutation<{ data: Poll }, string>({
			query: (id) => ({ url: `api/v1/team/polls/${id}/close`, method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		getMyMood: builder.query<{ data: MyMood }, void>({
			query: () => 'api/v1/team/mood/me',
			providesTags: [TAG],
		}),
		answerMood: builder.mutation<{ data: MyMood }, { mood: number; note?: string }>({
			query: (body) => ({ url: 'api/v1/team/mood', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getTeamMood: builder.query<{ data: TeamMood }, number | void>({
			query: (weeks) => `api/v1/team/mood/team${weeks ? `?weeks=${weeks}` : ''}`,
			providesTags: [TAG],
		}),
	}),
});

export const {
	useGetOutTodayQuery,
	useGetJoinersQuery,
	useSayHiMutation,
	useGetOnboardingQuery,
	useTickOnboardingMutation,
	useHideOnboardingMutation,
	useGetPollsQuery,
	useCreatePollMutation,
	useVotePollMutation,
	useClosePollMutation,
	useGetMyMoodQuery,
	useAnswerMoodMutation,
	useGetTeamMoodQuery,
} = teamApi;

export const apiMessage = (e: unknown, fallback: string) => (e as { data?: { message?: string } })?.data?.message ?? fallback;
