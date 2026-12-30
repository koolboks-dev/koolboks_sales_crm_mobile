import { baseApi } from './baseApi';

/** The signed-in person's birthday (the API's /api/v1/birthday/me). Only day and month are ever shown. */
export interface MyBirthday {
	dateOfBirth: string | null;
	month: number | null;
	day: number | null;
	/** "17 May" */
	label?: string;
	/** Today is their birthday (Lagos): confetti, and the cake on My Day. */
	isToday: boolean;
	/** Show "When's your birthday?" (never answered, or Later more than a week ago). */
	ask: boolean;
}

const TAG = 'Birthday' as const;

export const birthdayApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		getMyBirthday: build.query<{ data: MyBirthday }, void>({
			query: () => ({ url: '/api/v1/birthday/me' }),
			providesTags: [TAG],
		}),
		saveMyBirthday: build.mutation<{ data: MyBirthday }, { dateOfBirth: string }>({
			query: (body) => ({ url: '/api/v1/birthday/me', method: 'PUT', body }),
			invalidatesTags: [TAG, { type: 'Org' as const, id: 'CALENDAR' }],
		}),
		askBirthdayLater: build.mutation<{ data: MyBirthday }, void>({
			query: () => ({ url: '/api/v1/birthday/me/later', method: 'POST' }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const { useGetMyBirthdayQuery, useSaveMyBirthdayMutation, useAskBirthdayLaterMutation } = birthdayApi;
