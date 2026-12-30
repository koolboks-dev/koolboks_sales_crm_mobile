import { baseApi } from './baseApi';

// Finance (API: /api/v1/finance). Revenue, cost of goods, gross margin,
// expenses and net profit are separate figures; the price list Finance
// approves sets each product's cost, so margins are exact. Money is naira.

const TAG = 'Finance' as const;

export type FinanceGroup = 'day' | 'week' | 'month';
export type PaymentType = 'outright' | 'instalment';

export interface FinancePrice {
	id: string;
	unitCost: number;
	sellingPrice: number;
	margin: number;
	marginPct: number | null;
	markupPct: number | null;
	effectiveFrom: string;
	note: string | null;
	approvedByName: string | null;
	approvedAt: string | null;
}

export interface FinanceProduct {
	id: string;
	name: string;
	sku: string | null;
	category: string | null;
	unit: string;
	isActive: boolean;
	price: FinancePrice | null;
	upcoming: FinancePrice | null;
}

export interface Voided {
	voidedAt: string;
	voidedByName: string | null;
	voidReason: string;
}

export interface FinanceSale {
	id: string;
	customer: { id: string | null; name: string };
	product: { id: string; name: string; unit: string };
	quantity: number;
	unitPrice: number;
	listPrice: number;
	unitCost: number;
	revenue: number;
	costOfGoods: number;
	grossMargin: number;
	grossMarginPct: number | null;
	paidAtSale: number;
	paymentType: PaymentType;
	soldOn: string;
	prospectId: string | null;
	reference: string | null;
	note: string | null;
	recordedByName: string | null;
	createdAt: string;
	voided: Voided | null;
}

export interface SaleCandidate {
	prospectId: string;
	customerName: string;
	customerId: string | null;
	amount: number | null;
	productType: string | null;
	paymentType: PaymentType;
	quantity: number;
	convertedAt: string | null;
	agentName: string | null;
}

export interface FinancePurchase {
	id: string;
	product: { id: string; name: string; unit: string };
	quantity: number;
	unitCost: number;
	total: number;
	supplier: string | null;
	purchasedOn: string;
	reference: string | null;
	note: string | null;
	recordedByName: string | null;
	createdAt: string;
	voided: Voided | null;
}

export interface StockRow {
	id: string;
	name: string;
	unit: string;
	bought: number;
	boughtCost: number;
	sold: number;
	soldCost: number;
	soldValue: number;
	onHand: number;
}

export interface Repayment {
	id: string;
	amount: number;
	paidOn: string;
	reference: string | null;
	note: string | null;
	source: string;
	sourceLabel: string;
	customer: { id: string; name: string } | null;
	agentName: string | null;
	recordedByName: string | null;
	createdAt: string;
}

export interface Expense {
	id: string | null;
	/** finance: Finance's own (can be voided); float | claims | repossession | commission: from other modules. */
	source: string;
	category: string;
	amount: number;
	spentOn: string;
	description: string;
	supplier: string | null;
	reference: string | null;
	recordedByName: string | null;
	createdAt: string | null;
	voided: Voided | null;
}

export interface Owing {
	key: string;
	customerId: string | null;
	name: string;
	billed: number;
	paid: number;
	owing: number;
	sales: number;
	lastSale: string;
}

export interface CustomerRow extends Owing {
	revenue: number;
	grossMargin: number;
	salesInPeriod: number;
}

export interface FinanceTotals {
	revenue: number;
	costOfGoods: number;
	grossMargin: number;
	grossMarginPct: number | null;
	expenses: number;
	expenseRatioPct: number | null;
	netProfit: number;
	netProfitPct: number | null;
	result: 'profit' | 'loss';
	received: number;
	paidAtSale: number;
	repayments: number;
	repaymentCount: number;
	salesCount: number;
	unitsSold: number;
	stockPurchasedCost: number;
	unitsPurchased: number;
}

export interface FinanceDashboard {
	from: string;
	to: string;
	group: FinanceGroup;
	previous: FinanceTotals & { from: string; to: string; outstanding: number };
	totals: FinanceTotals & { outstanding: number; owingCustomers: number; collectedPct: number | null; billedToDate: number };
	trend: { period: string; revenue: number; costOfGoods: number; grossMargin: number; expenses: number; netProfit: number; received: number }[];
	byProduct: { id: string; name: string; revenue: number; grossMargin: number; grossMarginPct: number | null; units: number }[];
	expensesByCategory: { category: string; auto: boolean; amount: number }[];
	topCustomers: { customerId: string | null; name: string; revenue: number; grossMargin: number; owing: number }[];
	topOwing: Owing[];
	stock: StockRow[];
	checks: { prospectsToRecord: number; productsWithoutPrice: number; salesBelowCost: number };
}

export interface PnlRow extends FinanceTotals {
	from: string;
	to: string;
}

export interface Page<T> {
	data: T[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
}

export type ReportKind = 'pnl' | 'sales' | 'repayments' | 'expenses' | 'stock' | 'customers' | 'outstanding';

export interface RangeArgs {
	from?: string;
	to?: string;
	page?: number;
	limit?: number;
	search?: string;
}

const qs = (o: object) => {
	const p = new URLSearchParams();
	Object.entries(o).forEach(([k, v]) => v !== undefined && v !== '' && v !== null && p.set(k, String(v)));
	const s = p.toString();
	return s ? `?${s}` : '';
};

export const financeApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (builder) => ({
		getFinanceDashboard: builder.query<{ data: FinanceDashboard }, { from: string; to: string; group: FinanceGroup }>({
			query: (a) => `/api/v1/finance/dashboard${qs(a)}`,
			providesTags: [TAG],
		}),
		getFinanceProducts: builder.query<{ data: FinanceProduct[]; canEdit: boolean }, { includeInactive?: boolean } | void>({
			query: (a) => `/api/v1/finance/products${qs({ includeInactive: a?.includeInactive ? 'true' : undefined })}`,
			providesTags: [TAG],
		}),
		getPriceHistory: builder.query<{ data: FinancePrice[] }, string>({
			query: (id) => `/api/v1/finance/products/${id}/prices`,
			providesTags: [TAG],
		}),
		createFinanceProduct: builder.mutation<{ data: FinanceProduct }, { name: string; sku?: string; category?: string; unit?: string; unitCost: number; sellingPrice: number; effectiveFrom?: string; note?: string }>({
			query: (body) => ({ url: '/api/v1/finance/products', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateFinanceProduct: builder.mutation<{ data: FinanceProduct }, { id: string; name?: string; sku?: string | null; category?: string | null; unit?: string; isActive?: boolean }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/finance/products/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		approvePrice: builder.mutation<{ data: FinanceProduct }, { id: string; unitCost: number; sellingPrice: number; effectiveFrom?: string; note?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/finance/products/${id}/prices`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getFinanceSales: builder.query<Page<FinanceSale> & { canVoid: boolean }, RangeArgs & { productId?: string; customerId?: string; paymentType?: PaymentType; includeVoided?: boolean }>({
			query: (a) => `/api/v1/finance/sales${qs({ ...a, includeVoided: a.includeVoided ? 'true' : undefined })}`,
			providesTags: [TAG],
		}),
		getSaleCandidates: builder.query<{ data: SaleCandidate[] }, void>({
			query: () => '/api/v1/finance/sales/candidates',
			providesTags: [TAG],
		}),
		createFinanceSale: builder.mutation<
			{ data: FinanceSale },
			{ productId: string; quantity: number; soldOn: string; paymentType: PaymentType; customerId?: string; customerName?: string; prospectId?: string; unitPrice?: number; paidAtSale?: number; reference?: string; note?: string }
		>({
			query: (body) => ({ url: '/api/v1/finance/sales', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		voidFinanceRecord: builder.mutation<unknown, { kind: 'sales' | 'purchases' | 'expenses'; id: string; reason: string }>({
			query: ({ kind, id, reason }) => ({ url: `/api/v1/finance/${kind}/${id}/void`, method: 'POST', body: { reason } }),
			invalidatesTags: [TAG],
		}),
		getFinancePurchases: builder.query<Page<FinancePurchase> & { canVoid: boolean }, RangeArgs & { productId?: string; includeVoided?: boolean }>({
			query: (a) => `/api/v1/finance/purchases${qs({ ...a, includeVoided: a.includeVoided ? 'true' : undefined })}`,
			providesTags: [TAG],
		}),
		createFinancePurchase: builder.mutation<{ data: FinancePurchase }, { productId: string; quantity: number; purchasedOn: string; unitCost?: number; supplier?: string; reference?: string; note?: string }>({
			query: (body) => ({ url: '/api/v1/finance/purchases', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getFinanceStock: builder.query<{ data: StockRow[]; from: string; to: string }, { from: string; to: string }>({
			query: (a) => `/api/v1/finance/stock${qs(a)}`,
			providesTags: [TAG],
		}),
		getFinanceRepayments: builder.query<Page<Repayment>, RangeArgs & { customerId?: string }>({
			query: (a) => `/api/v1/finance/repayments${qs(a)}`,
			providesTags: [TAG],
		}),
		recordFinanceRepayment: builder.mutation<{ data: Repayment }, { customerId: string; amount: number; paidOn: string; agentId?: string; reference?: string; note?: string }>({
			query: (body) => ({ url: '/api/v1/finance/repayments', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getFinanceOutstanding: builder.query<{ data: Owing[]; date: string; total: number }, { date?: string }>({
			query: (a) => `/api/v1/finance/outstanding${qs(a)}`,
			providesTags: [TAG],
		}),
		getFinanceExpenses: builder.query<
			Page<Expense> & { total: number; categories: string[]; autoCategories: string[]; canVoid: boolean },
			RangeArgs & { category?: string; source?: 'finance' | 'auto'; includeVoided?: boolean }
		>({
			query: (a) => `/api/v1/finance/expenses${qs({ ...a, includeVoided: a.includeVoided ? 'true' : undefined })}`,
			providesTags: [TAG],
		}),
		createFinanceExpense: builder.mutation<{ data: Expense }, { category: string; amount: number; spentOn: string; description: string; supplier?: string; reference?: string }>({
			query: (body) => ({ url: '/api/v1/finance/expenses', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getFinanceCustomers: builder.query<{ data: CustomerRow[]; from: string; to: string }, { from: string; to: string; search?: string; sort?: 'revenue' | 'owing' | 'paid' | 'billed' }>({
			query: (a) => `/api/v1/finance/customers${qs(a)}`,
			providesTags: [TAG],
		}),
		getFinanceCustomerOptions: builder.query<{ data: { id: string; name: string; phone: string | null; agentId: string | null; agentName: string | null }[] }, string>({
			query: (search) => `/api/v1/finance/customer-options${qs({ search })}`,
		}),
		getFinanceReport: builder.query<{ data: Record<string, unknown>[]; from: string; to: string; group: FinanceGroup }, { kind: ReportKind; from: string; to: string; group?: FinanceGroup }>({
			query: ({ kind, ...a }) => `/api/v1/finance/reports/${kind}${qs(a)}`,
			keepUnusedDataFor: 0,
		}),
		getFinanceAgentOptions: builder.query<{ data: { id: string; name: string; position: string }[] }, void>({
			query: () => '/api/v1/finance/agent-options',
		}),
	}),
});

export const {
	useGetFinanceDashboardQuery,
	useGetFinanceProductsQuery,
	useGetPriceHistoryQuery,
	useCreateFinanceProductMutation,
	useUpdateFinanceProductMutation,
	useApprovePriceMutation,
	useGetFinanceSalesQuery,
	useGetSaleCandidatesQuery,
	useCreateFinanceSaleMutation,
	useVoidFinanceRecordMutation,
	useGetFinancePurchasesQuery,
	useCreateFinancePurchaseMutation,
	useGetFinanceStockQuery,
	useGetFinanceRepaymentsQuery,
	useRecordFinanceRepaymentMutation,
	useGetFinanceOutstandingQuery,
	useGetFinanceExpensesQuery,
	useCreateFinanceExpenseMutation,
	useGetFinanceCustomersQuery,
	useGetFinanceCustomerOptionsQuery,
	useGetFinanceAgentOptionsQuery,
	useLazyGetFinanceReportQuery,
} = financeApi;
