import { baseApi } from './baseApi';

// After Sales → Float, the same as Sales: claims, approvals and settings are Sales' daily float
// (floatApi.ts with department 'AFTER_SALES'). These are After Sales' own views (/api/v1/aftersales-float):
// what the person may do, and every engineer's kilometres and amounts over a period.

const TAG = 'AsFloat' as const;

export interface AsFloatTrip {
	tripId: string;
	jobNumber: string | null;
	customer: string | null;
	address: string | null;
	taskType: string | null;
	startedAt: string;
	km: number;
	gps: boolean;
}

export interface AsFloatEngineer {
	engineer: { id: string; name: string | null };
	days: number;
	trips: number;
	kilometers: number;
	amount: number;
	claimed: number;
	approved: number;
	paid: number;
	waiting: number;
}

export type PartsStatus = 'pending_buh' | 'pending_nsm' | 'approved_for_payment' | 'paid' | 'rejected' | 'cancelled';
export type PartsStep = 'verify' | 'approve' | 'pay' | null;

/** An engineer's extra payment for carrying a part to a customer (After Sales → Float → Parts transport). */
export interface PartsRequest {
	id: string;
	engineer: { id: string; name: string | null };
	job: { id: string; number: string | null; customer: string | null; address: string | null; taskType: string | null };
	part: string;
	collectedFrom: string;
	transportDate: string;
	amount: number;
	receiptUrl: string | null;
	note: string | null;
	status: PartsStatus;
	verified: { by: string; at: string; note: string | null } | null;
	approved: { by: string; at: string; note: string | null } | null;
	rejected: { by: string; at: string; reason: string } | null;
	paid: { by: string; at: string; reference: string } | null;
	createdAt: string;
	step?: PartsStep;
	waitingOn?: string[];
	canCancel?: boolean;
}

export interface PartsJob {
	id: string;
	number: string;
	customer: string | null;
	address: string | null;
	taskType: string | null;
	status: string;
}

export const aftersalesFloatApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		getAsFloatAccess: build.query<{ data: { canView: boolean; canEdit: boolean; ratePerKm: number } }, void>({
			query: () => '/api/v1/aftersales-float/access',
			providesTags: [TAG],
		}),
		getAsFloatEngineers: build.query<
			{ data: { ratePerKm: number; engineers: AsFloatEngineer[]; totals: { engineers: number; trips: number; kilometers: number; amount: number; claimed: number; approved: number; paid: number; waiting: number } } },
			{ from: string; to: string }
		>({
			query: ({ from, to }) => `/api/v1/aftersales-float/engineers?from=${from}&to=${to}`,
			providesTags: [TAG],
		}),
		getPartsJobs: build.query<{ data: PartsJob[] }, void>({
			query: () => '/api/v1/aftersales-float/parts-transport/jobs',
		}),
		getPartsRequests: build.query<
			{ data: { requests: PartsRequest[]; totals: { count: number; waiting: number; toPay: number; paid: number } } },
			{ scope: 'mine' | 'all' | 'for-me'; from?: string; to?: string; status?: string }
		>({
			query: (params) => ({ url: '/api/v1/aftersales-float/parts-transport', params }),
			providesTags: [{ type: TAG, id: 'PARTS' }],
		}),
		getPartsRequest: build.query<{ data: PartsRequest }, string>({
			query: (id) => `/api/v1/aftersales-float/parts-transport/${id}`,
			providesTags: [{ type: TAG, id: 'PARTS' }],
		}),
		createPartsRequest: build.mutation<
			{ data: PartsRequest },
			{ jobId: string; part: string; collectedFrom: string; transportDate: string; amount: number; receiptUrl?: string; note?: string }
		>({
			query: (body) => ({ url: '/api/v1/aftersales-float/parts-transport', method: 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'PARTS' }],
		}),
		actOnPartsRequest: build.mutation<{ data: PartsRequest }, { id: string; action: 'verify' | 'approve' | 'reject' | 'pay' | 'cancel'; note?: string; reference?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/aftersales-float/parts-transport/${id}/action`, method: 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'PARTS' }],
		}),
	}),
});

export const {
	useGetAsFloatAccessQuery,
	useGetAsFloatEngineersQuery,
	useGetPartsJobsQuery,
	useGetPartsRequestsQuery,
	useGetPartsRequestQuery,
	useCreatePartsRequestMutation,
	useActOnPartsRequestMutation,
} = aftersalesFloatApi;
