import { baseApi } from './baseApi';

// KoolSpace Operations → Payment Tracker (API: /api/v1/koolspace/tracker): what the phone shows of it,
// a deal's invoices and payments, and each payment's receipts (web: store/services/koolspaceTrackerApi).

export type TrackerStatus = 'paid' | 'part_payment' | 'overdue' | 'not_due';
export const STATUS_LABEL: Record<TrackerStatus, string> = { paid: 'Paid', part_payment: 'Part payment', overdue: 'Overdue', not_due: 'Not due' };

export interface TrackerInvoice {
	id: string;
	invoiceNo: string | null;
	invoiceDate: string | null;
	dueDate: string | null;
	amount: number;
	received: number;
	outstanding: number;
	status: TrackerStatus;
}
export interface TrackerReceipt {
	index: number;
	name: string;
	contentType: string;
	size: number;
	uploadedBy: string | null;
	at: string;
}
export interface TrackerPayment {
	id: string;
	refNo: string | null;
	receivedOn: string | null;
	method: string | null;
	amount: number;
	receipts: TrackerReceipt[];
}
export interface TrackerCustomer {
	id: string;
	name: string;
	invoiced: number;
	received: number;
	outstanding: number;
	nextPayment: { invoiceId: string; invoiceNo: string | null; amount: number; dueDate: string | null; status: TrackerStatus } | null;
}

const P = '/api/v1/koolspace/tracker';
const TAG = 'KsTracker' as const;
type One<T> = { data: T };

export const koolspaceTrackerApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (b) => ({
		getTrackerForDeal: b.query<One<{ customer: TrackerCustomer; invoices: TrackerInvoice[]; payments: TrackerPayment[] } | null>, string>({ query: (id) => `${P}/deals/${id}`, providesTags: [TAG] }),
		uploadTrackerReceipt: b.mutation<One<TrackerPayment>, { id: string; file: File }>({
			query: ({ id, file }) => {
				const body = new FormData();
				body.append('file', file);
				return { url: `${P}/payments/${id}/receipts`, method: 'POST', body };
			},
			invalidatesTags: [TAG],
		}),
		removeTrackerReceipt: b.mutation<One<TrackerPayment>, { id: string; index: number }>({ query: ({ id, index }) => ({ url: `${P}/payments/${id}/receipts/${index}`, method: 'DELETE' }), invalidatesTags: [TAG] }),
		getTrackerReceiptLink: b.query<One<{ url: string; contentType: string; name: string }>, { id: string; index: number }>({ query: ({ id, index }) => `${P}/payments/${id}/receipts/${index}` }),
	}),
});

export const { useGetTrackerForDealQuery, useUploadTrackerReceiptMutation, useRemoveTrackerReceiptMutation, useLazyGetTrackerReceiptLinkQuery } = koolspaceTrackerApi;
