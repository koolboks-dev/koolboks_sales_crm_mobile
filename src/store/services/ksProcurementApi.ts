import { baseApi } from './baseApi';
import type {
	ProcurementIssue,
	ProcurementIssueFilter,
	ProcurementOrderCounts,
	ProcurementOrderDetail,
	ProcurementOrderFilter,
	ProcurementOrderListItem,
	ProcurementPermissions,
	ProcurementRefund,
	ProcurementStatus,
	ProductTierPricingItem,
	UpdateProductTierPricingPayload,
	BulkTierPricingPayload,
} from '@/types/ksProcurement';

// KoolSpace → Procurement: the marketplace's procurement workspace worked from
// the CRM. The CRM API (/api/v1/koolspace/ops/procurement, koolspace.ops.js)
// forwards each call to the marketplace as the signed-in person; "KoolSpace
// Procurement" View / Edit decides what they may do there.

const BASE = '/api/v1/koolspace/ops/procurement';
type Page = { page: number; page_size: number; total: number };
type Detail = { success?: boolean } & ProcurementOrderDetail;

export const ksProcurementApi = baseApi.injectEndpoints({
	endpoints: (build) => ({
		getKsOpsAccess: build.query<{ data: { procurement: string[] } & Record<string, string[]> }, void>({
			query: () => '/api/v1/koolspace/ops/access',
		}),
		getProcurementOrders: build.query<
			{ items: ProcurementOrderListItem[]; counts?: ProcurementOrderCounts; permissions?: ProcurementPermissions; pagination?: Page },
			{ status?: ProcurementOrderFilter; search?: string; page?: number; page_size?: number }
		>({
			query: (params) => ({ url: `${BASE}/orders/`, params }),
			providesTags: [{ type: 'KsProcurement', id: 'LIST' }],
		}),
		getProcurementOrder: build.query<Detail, string>({
			query: (id) => `${BASE}/orders/${encodeURIComponent(id)}/`,
			providesTags: (_r, _e, id) => [{ type: 'KsProcurement', id }],
		}),
		moveProcurementStatus: build.mutation<Detail, { id: string; status: ProcurementStatus; note?: string; pickup_instructions?: string }>({
			query: ({ id, ...body }) => ({ url: `${BASE}/orders/${encodeURIComponent(id)}/status/`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [{ type: 'KsProcurement', id }, { type: 'KsProcurement', id: 'LIST' }],
		}),
		updateProcurementLine: build.mutation<Detail & { refund?: ProcurementRefund | null }, { id: string; itemId: string; vendor_cost_unit?: number; selling_unit?: number; reason?: string }>({
			query: ({ id, itemId, ...body }) => ({ url: `${BASE}/orders/${encodeURIComponent(id)}/lines/${encodeURIComponent(itemId)}/`, method: 'PUT', body }),
			invalidatesTags: (_r, _e, { id }) => [{ type: 'KsProcurement', id }, { type: 'KsProcurement', id: 'LIST' }],
		}),
		addProcurementNote: build.mutation<Detail, { id: string; note: string }>({
			query: ({ id, note }) => ({ url: `${BASE}/orders/${encodeURIComponent(id)}/notes/`, method: 'POST', body: { note } }),
			invalidatesTags: (_r, _e, { id }) => [{ type: 'KsProcurement', id }],
		}),
		addProcurementDeduction: build.mutation<Detail, { id: string; kind: 'logistics' | 'manual'; label?: string; amount: number; reason: string }>({
			query: ({ id, ...body }) => ({ url: `${BASE}/orders/${encodeURIComponent(id)}/deductions/`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [{ type: 'KsProcurement', id }],
		}),
		removeProcurementDeduction: build.mutation<Detail, { id: string; deductionId: string; reason: string }>({
			query: ({ id, deductionId, reason }) => ({ url: `${BASE}/orders/${encodeURIComponent(id)}/deductions/${encodeURIComponent(deductionId)}/`, method: 'DELETE', body: { reason } }),
			invalidatesTags: (_r, _e, { id }) => [{ type: 'KsProcurement', id }],
		}),
		getProcurementIssues: build.query<
			{ items: ProcurementIssue[]; pagination?: Page; counts?: Partial<Record<ProcurementIssueFilter, number>> },
			{ status?: ProcurementIssueFilter; page?: number; page_size?: number }
		>({
			query: (params) => ({ url: `${BASE}/issues/`, params }),
			providesTags: [{ type: 'KsProcurement', id: 'ISSUES' }],
		}),
		resolveProcurementIssue: build.mutation<{ issue?: ProcurementIssue }, { issueId: string; resolution_note: string }>({
			query: ({ issueId, resolution_note }) => ({ url: `${BASE}/issues/${encodeURIComponent(issueId)}/resolve/`, method: 'POST', body: { resolution_note } }),
			invalidatesTags: [{ type: 'KsProcurement', id: 'ISSUES' }, { type: 'KsProcurement', id: 'LIST' }],
		}),
		getProcurementPricing: build.query<{ items: ProductTierPricingItem[]; pagination?: Page }, { search?: string; page?: number; page_size?: number }>({
			query: (params) => ({ url: `${BASE}/pricing/products/`, params }),
			providesTags: [{ type: 'KsProcurement', id: 'PRICING' }],
		}),
		updateProductPricing: build.mutation<{ product: ProductTierPricingItem; message?: string }, { id: string } & UpdateProductTierPricingPayload>({
			query: ({ id, ...body }) => ({ url: `${BASE}/pricing/products/${encodeURIComponent(id)}/`, method: 'PUT', body }),
			invalidatesTags: [{ type: 'KsProcurement', id: 'PRICING' }],
		}),
		bulkPricing: build.mutation<{ message?: string; updated_count?: number }, BulkTierPricingPayload>({
			query: (body) => ({ url: `${BASE}/pricing/bulk/`, method: 'POST', body }),
			invalidatesTags: [{ type: 'KsProcurement', id: 'PRICING' }],
		}),
	}),
});

/** The marketplace's error code / message from a failed call, for a friendly message. */
export const procurementError = (e: unknown, fallback: string): { code: string | null; message: string } => {
	const data = (e as { data?: { error?: { code?: string; message?: string } | string; message?: string } })?.data;
	const err = data?.error;
	const code = typeof err === 'string' ? err : (err?.code ?? null);
	const message = (typeof err === 'object' ? err?.message : null) ?? data?.message ?? fallback;
	return { code, message };
};

export const {
	useGetKsOpsAccessQuery,
	useGetProcurementOrdersQuery,
	useGetProcurementOrderQuery,
	useMoveProcurementStatusMutation,
	useUpdateProcurementLineMutation,
	useAddProcurementNoteMutation,
	useAddProcurementDeductionMutation,
	useRemoveProcurementDeductionMutation,
	useGetProcurementIssuesQuery,
	useResolveProcurementIssueMutation,
	useGetProcurementPricingQuery,
	useUpdateProductPricingMutation,
	useBulkPricingMutation,
} = ksProcurementApi;
