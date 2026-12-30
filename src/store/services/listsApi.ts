import { baseApi } from './baseApi';

// Editable lists (API: /api/v1/lists/:list). Read by everyone signed in;
// changed by the Super Admin in Settings → Lists.

export type ListKey = 'customer-categories' | 'lead-statuses' | 'product-lines' | 'assessment-criteria';
export type LeadStage = 'open' | 'won' | 'lost';
export type AssessedPosition = 'FIELD_REP' | 'MERCHANDISER' | 'AMBASSADOR' | 'TELESALES' | 'DSA' | 'BUH' | 'DSA_LEAD' | 'MERCH_LEAD' | 'AMB_LEAD';

export interface ListItem {
	id: string;
	code: string;
	name: string;
	sortOrder: number;
	isActive: boolean;
	deactivatedAt: string | null;
	createdAt: string;
	updatedAt: string;
	/** lead-statuses only */
	stage?: LeadStage;
	/** assessment-criteria only */
	position?: AssessedPosition;
	description?: string | null;
	/** product-lines only: links agents can share (T4.7) */
	documentUrl?: string | null;
	priceListUrl?: string | null;
	/** product-lines only: the product's website, opened from "Interested in" */
	websiteUrl?: string | null;
}

export interface ListsIndex {
	data: { key: ListKey; noun: string }[];
	assessedPositions: { code: AssessedPosition; label: string }[];
	leadStages: LeadStage[];
}

export interface ListItemInput {
	name?: string;
	code?: string;
	stage?: LeadStage;
	position?: AssessedPosition;
	description?: string | null;
	documentUrl?: string | null;
	priceListUrl?: string | null;
	websiteUrl?: string | null;
}

const qs = (args: Record<string, string | boolean | undefined>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v !== undefined && v !== '') p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

// One cache tag per list, so editing categories doesn't refetch statuses.
const tag = (list: ListKey) => ({ type: 'Lists' as const, id: list });

export const listsApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getListsIndex: builder.query<ListsIndex, void>({
			query: () => 'api/v1/lists',
		}),
		getListItems: builder.query<
			{ data: ListItem[] },
			{ list: ListKey; includeInactive?: boolean; position?: AssessedPosition }
		>({
			query: ({ list, ...args }) => `api/v1/lists/${list}${qs(args)}`,
			providesTags: (_r, _e, { list }) => [tag(list)],
		}),
		createListItem: builder.mutation<{ data: ListItem }, { list: ListKey } & ListItemInput>({
			query: ({ list, ...body }) => ({ url: `api/v1/lists/${list}`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { list }) => [tag(list)],
		}),
		updateListItem: builder.mutation<{ data: ListItem }, { list: ListKey; id: string } & ListItemInput>({
			query: ({ list, id, ...body }) => ({ url: `api/v1/lists/${list}/${id}`, method: 'PATCH', body }),
			invalidatesTags: (_r, _e, { list }) => [tag(list)],
		}),
		setListItemActive: builder.mutation<{ data: ListItem }, { list: ListKey; id: string; active: boolean }>({
			query: ({ list, id, active }) => ({
				url: `api/v1/lists/${list}/${id}/${active ? 'activate' : 'deactivate'}`,
				method: 'POST',
			}),
			invalidatesTags: (_r, _e, { list }) => [tag(list)],
		}),
		deleteListItem: builder.mutation<void, { list: ListKey; id: string }>({
			query: ({ list, id }) => ({ url: `api/v1/lists/${list}/${id}`, method: 'DELETE' }),
			invalidatesTags: (_r, _e, { list }) => [tag(list)],
		}),
		reorderList: builder.mutation<{ data: ListItem[] }, { list: ListKey; ids: string[]; position?: AssessedPosition }>({
			query: ({ list, ...body }) => ({ url: `api/v1/lists/${list}/order`, method: 'PUT', body }),
			invalidatesTags: (_r, _e, { list }) => [tag(list)],
		}),
	}),
});

export const {
	useGetListsIndexQuery,
	useGetListItemsQuery,
	useCreateListItemMutation,
	useUpdateListItemMutation,
	useSetListItemActiveMutation,
	useDeleteListItemMutation,
	useReorderListMutation,
} = listsApi;

export const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
	open: 'Open',
	won: 'Converted',
	lost: 'Lost',
};
