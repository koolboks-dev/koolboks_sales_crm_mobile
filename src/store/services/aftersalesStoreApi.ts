import { baseApi } from './baseApi';
import type { JobPhoto } from './aftersalesApi';

// After Sales store room (API: /api/v1/aftersales/store): parts and units
// engineers collect from or return to the store, each with a photo taken on
// the spot, GPS and time. The store / RMC confirms or queries each one.

export type StoreKind = 'pickup' | 'return';
export type StoreCheck = 'to_check' | 'confirmed' | 'queried';

export interface StoreItem {
	name: string;
	quantity: number;
	serialNo?: string;
}

export interface StoreMovement {
	id: string;
	kind: StoreKind;
	engineer: { id: string; name: string };
	job: { id: string; jobNumber: string | null; contactName: string | null } | null;
	items: StoreItem[];
	photos: JobPhoto[];
	location: { lat: number; lng: number; accuracyM: number | null } | null;
	note: string | null;
	status: StoreCheck;
	statusLabel: string;
	checkedBy: { id: string; name: string } | null;
	checkedAt: string | null;
	checkNote: string | null;
	reply: string | null;
	repliedAt: string | null;
	createdAt: string;
	replay?: boolean;
}

export interface StoreFilters {
	kind?: StoreKind;
	status?: StoreCheck;
	engineerId?: string;
	jobId?: string;
	from?: string;
	to?: string;
	search?: string;
	page?: number;
	limit?: number;
}

export interface StoreList {
	data: StoreMovement[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
	counts: Record<StoreCheck, number>;
	/** May confirm or query (Store Room → Edit). */
	canCheck?: boolean;
}

export interface NewStoreMovement {
	kind: StoreKind;
	jobId?: string | null;
	items: StoreItem[];
	photo: JobPhoto;
	extraPhotos?: JobPhoto[];
	lat?: number | null;
	lng?: number | null;
	accuracy?: number | null;
	note?: string;
	clientRef: string;
}

export const STORE_KIND_LABEL: Record<StoreKind, string> = { pickup: 'Pickup', return: 'Return' };
export const STORE_PATH = 'api/v1/aftersales/store';

const qs = (f: object) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

const TAG = 'AfterSalesStore' as const;

export const aftersalesStoreApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (builder) => ({
		getStoreMovements: builder.query<StoreList, StoreFilters>({
			query: (f) => `${STORE_PATH}${qs(f)}`,
			providesTags: [TAG],
		}),
		getMyStoreMovements: builder.query<StoreList, StoreFilters | void>({
			query: (f) => `${STORE_PATH}/mine${qs(f ?? {})}`,
			providesTags: [TAG],
		}),
		getStoreMovement: builder.query<{ data: StoreMovement }, string>({
			query: (id) => `${STORE_PATH}/${id}`,
			providesTags: (_r, _e, id) => [TAG, { type: TAG, id }],
		}),
		recordStoreMovement: builder.mutation<{ data: StoreMovement }, NewStoreMovement>({
			query: (body) => ({ url: STORE_PATH, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		checkStoreMovement: builder.mutation<{ data: StoreMovement }, { id: string; status: 'confirmed' | 'queried'; note?: string }>({
			query: ({ id, ...body }) => ({ url: `${STORE_PATH}/${id}/check`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		replyStoreMovement: builder.mutation<{ data: StoreMovement }, { id: string; reply: string; photo?: JobPhoto }>({
			query: ({ id, ...body }) => ({ url: `${STORE_PATH}/${id}/reply`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const {
	useGetStoreMovementsQuery,
	useGetMyStoreMovementsQuery,
	useGetStoreMovementQuery,
	useRecordStoreMovementMutation,
	useCheckStoreMovementMutation,
	useReplyStoreMovementMutation,
} = aftersalesStoreApi;
