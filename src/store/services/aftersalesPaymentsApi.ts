import { baseApi } from './baseApi';
import type { JobStatus } from './aftersalesApi';

// After Sales → Engineer payments (API: /api/v1/aftersales-payments): the RMC
// puts an amount on the jobs they gave an engineer (one job, or several of the
// same engineer's joined for one sum) and marks it Paid or Not paid. Engineers
// see their own (/mine, on My jobs); See all payments sees every RMC's.

export type PaymentStatus = 'unpaid' | 'paid';
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = { unpaid: 'Not paid', paid: 'Paid' };

export interface PaymentJob {
	id: string;
	jobNumber: string;
	contactName: string | null;
	taskType: string | null;
	region: string | null;
	status: JobStatus;
	statusLabel: string;
	completedAt: string | null;
}

export interface EngineerPayment {
	id: string;
	engineer: { id: string; name: string };
	rmc: { id: string | null; name: string } | null;
	amount: number;
	note: string | null;
	status: PaymentStatus;
	statusLabel: string;
	paidAt: string | null;
	paidBy: { id: string; name: string } | null;
	createdBy: { id: string; name: string };
	createdAt: string;
	updatedAt: string;
	jobs: PaymentJob[];
}

export interface PaymentTotals {
	count: number;
	paid: number;
	unpaid: number;
	total: number;
	paidCount: number;
	unpaidCount: number;
}

export interface PaymentList {
	data: EngineerPayment[];
	totals: PaymentTotals;
	engineers: { id: string; name: string; paid: number; unpaid: number; total: number }[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
	/** Every RMC's amounts (Engineer Payments → See all payments). */
	seeAll?: boolean;
	canCreate?: boolean;
	canEdit?: boolean;
	canDelete?: boolean;
}

export interface PaymentFilters {
	status?: PaymentStatus;
	engineerId?: string;
	rmcId?: string;
	from?: string;
	to?: string;
	/** When it was paid, the amount, one job or joined, and the tasks' task type and region. */
	paidFrom?: string;
	paidTo?: string;
	minAmount?: number;
	maxAmount?: number;
	joined?: 'yes' | 'no';
	taskType?: string;
	region?: string;
	search?: string;
	page?: number;
	limit?: number;
}

/** A task the RMC gave an engineer, and the amount it's on (if any). */
export interface DeskJob {
	id: string;
	jobNumber: string;
	contactName: string | null;
	taskType: string | null;
	region: string | null;
	status: JobStatus;
	statusLabel: string;
	engineer: { id: string; name: string };
	rmc: { id: string | null; name: string } | null;
	dateAssigned: string | null;
	completedAt: string | null;
	payment: { id: string; amount: number; status: PaymentStatus; statusLabel: string; jobCount: number } | null;
}

export interface DeskFilters {
	engineerId?: string;
	rmcId?: string;
	priced?: 'yes' | 'no';
	/** The task's day (done, else assigned), YYYY-MM-DD Lagos time; from = to = today is today's tasks. */
	from?: string;
	to?: string;
	search?: string;
}

const PATH = 'api/v1/aftersales-payments';
const TAG = 'AfterSalesPayments' as const;

const qs = (f: object) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

export const aftersalesPaymentsApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (builder) => ({
		getPayments: builder.query<PaymentList, PaymentFilters>({
			query: (f) => `${PATH}${qs(f)}`,
			providesTags: [TAG],
		}),
		getMyPayments: builder.query<PaymentList, PaymentFilters | void>({
			query: (f) => `${PATH}/mine${qs(f ?? {})}`,
			providesTags: [TAG],
		}),
		getPaymentDesk: builder.query<{ data: DeskJob[] }, DeskFilters>({
			query: (f) => `${PATH}/jobs${qs(f)}`,
			providesTags: [TAG],
		}),
		getPayment: builder.query<{ data: EngineerPayment }, string>({
			query: (id) => `${PATH}/${id}`,
			providesTags: (_r, _e, id) => [TAG, { type: TAG, id }],
		}),
		/** The amount a job is on (its page shows it until paid), and whether this person may change it. */
		getJobPayment: builder.query<{ data: EngineerPayment | null; canEdit: boolean }, string>({
			query: (jobId) => `${PATH}/job/${jobId}`,
			providesTags: [TAG],
		}),
		createPayment: builder.mutation<{ data: EngineerPayment }, { jobIds: string[]; amount: number; note?: string }>({
			query: (body) => ({ url: PATH, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updatePayment: builder.mutation<{ data: EngineerPayment }, { id: string; status?: PaymentStatus; amount?: number; note?: string | null }>({
			query: ({ id, ...body }) => ({ url: `${PATH}/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		deletePayment: builder.mutation<{ data: EngineerPayment }, string>({
			query: (id) => ({ url: `${PATH}/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const {
	useGetPaymentsQuery,
	useGetMyPaymentsQuery,
	useGetPaymentDeskQuery,
	useGetPaymentQuery,
	useGetJobPaymentQuery,
	useCreatePaymentMutation,
	useUpdatePaymentMutation,
	useDeletePaymentMutation,
} = aftersalesPaymentsApi;
