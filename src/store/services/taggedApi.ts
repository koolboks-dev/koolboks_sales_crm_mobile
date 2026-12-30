import { baseApi } from './baseApi';

// Tagged (/api/v1/tagged): Customer Success tickets you were tagged on with @
// because they aren't resolved yet. The person tagged (an engineer, After
// Sales or Customer Success) reads the ticket in short and replies with why;
// the reply goes on the ticket's history.

const TAG = 'Tagged' as const;

export interface TaggedItem {
	id: string;
	ask: string;
	reply: string | null;
	repliedAt: string | null;
	at: string;
	askedBy: string | null;
	ticket: { number: string; title: string; status: string; customer: string | null };
	/** Not replied yet and the ticket is still open. */
	waiting: boolean;
}

export interface TaggedDetail {
	tag: { id: string; member: { id: string; name: string | null }; askedBy: { id: string; name: string | null } | null; ask: string; reply: string | null; repliedAt: string | null; at: string };
	mine: boolean;
	canReply: boolean;
	ticket: {
		id: string;
		number: string;
		kind: string;
		title: string;
		status: string;
		message: string | null;
		customer: { name: string | null; phone: string | null; state: string | null };
		product: string | null;
		serial: string | null;
		createdAt: string;
		job: { id: string; number: string | null; status: string; engineer: string | null } | null;
	};
	thread: { id: string; kind: 'ask' | 'reply'; text: string | null; by: { id: string; name: string | null } | null; at: string }[];
	tags: TaggedDetail['tag'][];
}

export const taggedApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		getTagged: build.query<{ data: TaggedItem[] }, { waiting?: boolean } | void>({
			query: (f) => `/api/v1/tagged${f?.waiting ? '?waiting=true' : ''}`,
			providesTags: [TAG],
		}),
		getTag: build.query<{ data: TaggedDetail }, string>({
			query: (id) => `/api/v1/tagged/${id}`,
			providesTags: (_r, _e, id) => [TAG, { type: TAG, id }],
		}),
		replyToTag: build.mutation<{ data: TaggedDetail }, { id: string; text: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/tagged/${id}/reply`, method: 'POST', body }),
			invalidatesTags: [TAG, 'CustomerSuccess' as never],
		}),
	}),
});

export const { useGetTaggedQuery, useGetTagQuery, useReplyToTagMutation } = taggedApi;
