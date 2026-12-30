import { baseApi } from './baseApi';

export type CommissionStatus = 'pending' | 'approved' | 'paid' | 'rejected';

export interface CommissionRecord {
	id: string;
	company_id: string;
	agent_id: string;
	agent_name: string;
	customer_id: string;
	customer_name: string;
	deal_id: string | null;
	transaction_id: string | null;
	sale_amount: number;
	commission_rate: number;
	commission_amount: number;
	status: CommissionStatus;
	rule_applied: string;
	repayment_week: number | null;
	earned_at: string;
	approved_at: string | null;
	approved_by: string | null;
	paid_at: string | null;
	payout_ref: string | null;
	notes: string | null;
	created_at: string;
	updated_at: string;
}

export interface CommissionTotals {
	total_earned: number;
	pending: number;
	approved: number;
	paid: number;
	total_sales: number;
	total_transactions: number;
	total_customers: number;
	total_agents: number;
	payoutRate: number;
	approvalRate: number;
}

export interface CommissionMonthlyTrend {
	month: string;
	sort_date: string;
	earned: number;
	paid: number;
	pending: number;
	transactions: number;
}

export interface CommissionCustomerSummary {
	customer_id: string;
	customer_name: string;
	total_transactions: number;
	total_sales: number;
	total_commission: number;
	pending: number;
	approved: number;
	paid: number;
	last_payment_date: string;
}

export interface CommissionAgentSummary {
	agent_id: string;
	agent_name: string;
	total_transactions: number;
	total_customers: number;
	total_sales: number;
	total_commission: number;
	pending: number;
	approved: number;
	paid: number;
	last_activity_date: string;
}

export interface CommissionDashboardResponse {
	totals: CommissionTotals;
	statusCounts: { status: string; count: number; amount: number }[];
	monthlyTrend: CommissionMonthlyTrend[];
}

export interface CommissionListResponse {
	items: CommissionRecord[];
	total: number;
	page: number;
	limit: number;
	totalPages: number;
}

export const commissionsApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getCommissionDashboard: builder.query<{ success: boolean; data: CommissionDashboardResponse; canManage?: boolean }, { agentId?: string; range?: string } | void>({
			query: (params) => ({
				url: '/api/v1/commissions/dashboard',
				params: params || undefined,
			}),
			providesTags: ['Commissions'],
		}),

		getCommissions: builder.query<{ success: boolean; data: CommissionListResponse; canManage?: boolean }, { agentId?: string; customerId?: string; status?: string; search?: string; page?: number; limit?: number } | void>({
			query: (params) => ({
				url: '/api/v1/commissions',
				params: params || undefined,
			}),
			providesTags: ['Commissions'],
		}),

		getCommissionsByCustomer: builder.query<{ success: boolean; data: CommissionCustomerSummary[] }, { agentId?: string; search?: string } | void>({
			query: (params) => ({
				url: '/api/v1/commissions/by-customer',
				params: params || undefined,
			}),
			providesTags: ['Commissions'],
		}),

		getCommissionsByAgent: builder.query<{ success: boolean; data: CommissionAgentSummary[] }, { search?: string } | void>({
			query: (params) => ({
				url: '/api/v1/commissions/by-agent',
				params: params || undefined,
			}),
			providesTags: ['Commissions'],
		}),

		approveCommissions: builder.mutation<{ success: boolean; message: string; data: { approvedCount: number; approvedIds: string[] } }, { commissionIds: string[] }>({
			query: (body) => ({
				url: '/api/v1/commissions/approve',
				method: 'POST',
				body,
			}),
			invalidatesTags: ['Commissions'],
		}),

		markCommissionsPaid: builder.mutation<{ success: boolean; message: string; data: { paidCount: number; payoutRef: string; paidIds: string[] } }, { commissionIds: string[]; payoutRef?: string }>({
			query: (body) => ({
				url: '/api/v1/commissions/mark-paid',
				method: 'POST',
				body,
			}),
			invalidatesTags: ['Commissions'],
		}),

		syncCommissions: builder.mutation<{ success: boolean; message: string }, void>({
			query: () => ({
				url: '/api/v1/commissions/sync',
				method: 'POST',
			}),
			invalidatesTags: ['Commissions'],
		}),
	}),
});

export const {
	useGetCommissionDashboardQuery,
	useGetCommissionsQuery,
	useLazyGetCommissionsQuery,
	useGetCommissionsByCustomerQuery,
	useGetCommissionsByAgentQuery,
	useApproveCommissionsMutation,
	useMarkCommissionsPaidMutation,
	useSyncCommissionsMutation,
} = commissionsApi;

