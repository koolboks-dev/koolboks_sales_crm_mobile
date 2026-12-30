import { baseApi } from './baseApi';

/** Kudos: a quick "thank you" to a teammate (the API's kudos/kudos.service.js). */
export type KudosKind = 'thanks' | 'teamwork' | 'above_beyond' | 'customer_hero' | 'great_idea';

export const KUDOS_KINDS: { value: KudosKind; label: string; emoji: string }[] = [
	{ value: 'thanks', label: 'Thank you', emoji: '🙏' },
	{ value: 'teamwork', label: 'Great teamwork', emoji: '🤝' },
	{ value: 'above_beyond', label: 'Above and beyond', emoji: '🚀' },
	{ value: 'customer_hero', label: 'Customer hero', emoji: '⭐' },
	{ value: 'great_idea', label: 'Great idea', emoji: '💡' },
];

export interface Kudos {
	id: string;
	from: { id: string; name: string };
	to: { id: string; name: string };
	reason: string;
	kind: KudosKind;
	kindLabel: string;
	emoji: string;
	createdAt: string;
}

export interface MyKudos {
	received: Kudos[];
	given: Kudos[];
	counts: { received: number; given: number; receivedThisMonth: number };
}

export interface MostAppreciated {
	month: string;
	people: { rank: number; id: string; name: string; kudos: number; from: number; latest: string | null }[];
}

const TAG = 'Kudos' as const;

export const kudosApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		giveKudos: builder.mutation<{ data: Kudos }, { toId: string; reason: string; kind: KudosKind }>({
			query: (body) => ({ url: 'api/v1/kudos', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getMyKudos: builder.query<{ data: MyKudos }, void>({
			query: () => 'api/v1/kudos/mine',
			providesTags: [TAG],
		}),
		getKudosFeed: builder.query<{ data: Kudos[] }, void>({
			query: () => 'api/v1/kudos/feed',
			providesTags: [TAG],
		}),
		getMostAppreciated: builder.query<{ data: MostAppreciated }, string | void>({
			query: (month) => `api/v1/kudos/top${month ? `?month=${month}` : ''}`,
			providesTags: [TAG],
		}),
	}),
});

export const { useGiveKudosMutation, useGetMyKudosQuery, useGetKudosFeedQuery, useGetMostAppreciatedQuery } = kudosApi;
