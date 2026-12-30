import { baseApi } from './baseApi';

/**
 * Marketplace agents (API modules/marketplace): the agent's KoolBuy marketplace
 * link, and the customers who signed up through it, with their freezer plans,
 * weekly spend, orders and financing (read live from the marketplace).
 */

export interface PlanWeek {
	week_start: string;
	target: number;
	spent: number;
	carried_in: number;
	met: boolean;
}

export interface MarketplacePlan {
	id?: string;
	freezer: string;
	/** The freezer model's picture (from the marketplace). */
	freezer_image_url?: string;
	/** The freezer model's id on the marketplace: a picture can be added to it when it has none. */
	freezer_id?: string | null;
	status?: string;
	opened_at?: string;
	is_extra_plan?: boolean;
	categories?: string[];
	ownership_progress_percent?: number;
	weekly_target: number;
	plan_total?: number;
	plan_weeks?: number;
	weeks_done: number;
	weeks_met?: number;
	weeks_missed?: number;
	weeks_left: number;
	projected_weeks?: number;
	extra_weeks: number;
	bought_total?: number;
	remaining_total?: number;
	this_week?: { week_start: string; target: number; spent: number; still_to_buy: number; carried_in: number } | null;
	next_week?: { week_start: string; target: number } | null;
	last_week?: PlanWeek | null;
	complete?: boolean;
	weeks?: PlanWeek[];
}

export interface MarketplaceOrder {
	id: string;
	order_number: string;
	status: string;
	created_at: string;
	delivered_at: string | null;
	total: number;
	payment_method: string;
	financed: boolean;
	payment_status: string;
	items: { name: string; category: string; quantity: number; unit: string; unit_price: number }[];
}

/** One product of the weekly basket chosen with the agent. */
export interface BasketItem {
	name: string;
	quantity: number | null;
	unit: string | null;
	price: number | null;
}

/**
 * What the customer chose with the agent on the Customer interests sheet
 * (their KoolSpace deal): the freezer, the weekly basket total (their weekly
 * target until the marketplace opens the plan) and what's in it.
 */
export interface PlannedPlan {
	freezer: string | null;
	package: string | null;
	weeklyTarget: number | null;
	basket: BasketItem[];
}

export interface MarketplaceCustomer {
	id: string;
	name: string;
	business_name?: string | null;
	address?: string | null;
	phone?: string | null;
	email?: string | null;
	role?: string;
	joined_at?: string;
	referred_at: string;
	financing?: { has_credit: boolean; credit_limit: number; owing: number; access: string; blocked?: boolean };
	orders?: number;
	ordered_total?: number;
	last_order_at?: string | null;
	plans: MarketplacePlan[];
	/** When the marketplace couldn't be reached: the last figures kept in the CRM. */
	cached_summary?: Record<string, unknown>;
	/**
	 * Assigned to the agent on the Customer interests sheet, with its KoolSpace
	 * deal. A customer not on the marketplace list yet has the id "deal-<dealId>".
	 */
	assignment?: { dealId: string; dealCode: string; stage: string; status: string; assignedAt: string | null; planned?: PlannedPlan | null };
	/**
	 * Their Sales Support prospect (from their KoolSpace deal, else the same phone)
	 * and where it stands on Angaza; null: no Sales Support record.
	 */
	salesSupport?: CustomerSalesSupport | null;
}

export interface CustomerSalesSupport {
	prospectId: string;
	status: string;
	rejectionReason: string | null;
	/** 'registered' once Sales Support registered it on Angaza. */
	angazaStatus: string | null;
	/** The PP… reference on Angaza. */
	angazaReference: string | null;
	/** Angaza's decision: APPROVED, APPROVAL_UNNECESSARY, APPROVAL_PENDING or REJECTED. */
	angazaDecision: string | null;
	updatedAt: string | null;
}

export interface MarketplaceCustomerDetail extends MarketplaceCustomer {
	recent_orders: MarketplaceOrder[];
	activity: { event: string; payload: Record<string, unknown>; received_at: string }[];
	/** Their KoolSpace deal with the agent: where it is now, each stage's status and the freezer chosen (null: none). */
	koolspace?: MarketplaceKsDeal | null;
}

export interface MarketplaceKsDeal {
	id: string;
	code: string;
	status: 'open' | 'active' | 'on_hold' | 'rejected' | 'cancelled' | 'closed';
	statusLabel: string;
	orderType: string;
	orderTypeLabel: string;
	currentStage: string;
	currentStageLabel: string;
	/** At payment monitoring (registered): the agent follows the payments now. */
	monitoring: boolean;
	freezerModel: string | null;
	package: string | null;
	chiller: string | null;
	existingFreezerSerial: string | null;
	angazaId: string | null;
	products: { name: string; quantity: number; unit?: string | null; unitPrice: number }[];
	weeklyTotal: number | null;
	registeredAt: string | null;
	accounts: { kind: 'freezer' | 'stock'; financingLabel: string; status: string; amount: number | null; externalRef: string | null }[];
	stages: { stage: string; label: string; owner: string | null; status: 'waiting' | 'in_progress' | 'completed' | 'skipped'; startedAt: string | null; dueAt: string | null; completedAt: string | null; note: string | null; sla: 'on_time' | 'at_risk' | 'breached' | null }[];
}

/** A week's payment towards owning the freezer (Weeks to own it), split as in Margin splits. */
export interface WeekPayment {
	id: string;
	planId: string | null;
	weekIndex: number;
	weekStart: string;
	amount: number;
	freezer: number;
	commission: number;
	stock: number;
	/** As split then: the margin (the stock markup on what was paid) and its shares. */
	split: { markupPct?: number; margin?: number; freezerPct?: number; commissionPct?: number; stockPct?: number };
	receiptId: string | null;
	note: string | null;
	recordedBy: { id: string; name: string | null };
	recordedAt: string;
	updatedBy: { id: string; name: string | null } | null;
	updatedAt: string | null;
	mine: boolean;
}
export interface WeekPayments {
	payments: WeekPayment[];
	totals: { paid: number; freezer: number; commission: number; stock: number; weeks: number };
	/** How a new payment splits: the margin (markup on what's paid) shared freezer / commission / stock (the customer's deal's tab, else the standard). */
	split: { markupPct: number; freezerPct: number; commissionPct: number; stockPct: number };
	/** Freezers paid off. */
	unlocks: { planId: string | null; weeksPaid: number; totalPaid: number; unlockedAt: string }[];
	/** Admins: may change a saved week. */
	canChangeSaved: boolean;
}

/** A receipt for one week's stock purchases (Weekly spend), uploaded by the agent or an admin. */
export interface WeekReceipt {
	/** The receipt of a saved weekly payment (only an admin removes it). */
	forPayment?: boolean;
	/** May the signed-in person remove it. */
	canRemove?: boolean;
	id: string;
	planId: string | null;
	weekStart: string;
	name: string;
	type: string;
	size: number | null;
	amount: number | null;
	note: string | null;
	uploadedBy: { id: string; name: string | null };
	createdAt: string;
	/** Uploaded by the person looking. */
	mine: boolean;
}

/** One agent in the admin view (Marketplace Agents), with numbers from the CRM's saved copies. */
export interface MarketplaceAgent {
	member_id: string;
	name: string;
	phone: string | null;
	email: string | null;
	active: boolean;
	position: string | null;
	/** Custom position, else position, else role (e.g. "Field Representative", "Administrator"). */
	position_label: string | null;
	role_name: string | null;
	/** A sales agent (listed automatically); false = someone else who joined with their link. */
	is_agent: boolean;
	code: string | null;
	link: string | null;
	/** Every customer they have: through their link and assigned to them on the Customer interests sheet. */
	customers: number;
	/** Of those, assigned on the Customer interests sheet (not shown separately). */
	assigned: number;
	on_plan: number;
	behind: number;
	owing: number;
	last_referred_at: string | null;
}

export interface AgentLink {
	code: string;
	url: string;
}

export const marketplaceApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getMyMarketplaceLink: builder.query<AgentLink, void>({
			query: () => '/api/v1/marketplace/my-link',
			transformResponse: (r: { data: AgentLink }) => r.data,
		}),
		// A 5-minute single-use token that signs this person in on the marketplace (never cached).
		getMarketplaceSsoToken: builder.query<{ token: string; expires_at: string; user_id: string }, void>({
			query: () => '/api/v1/marketplace/sso-token',
			transformResponse: (r: { data: { token: string; expires_at: string; user_id: string } }) => r.data,
			keepUnusedDataFor: 0,
		}),
		getMarketplaceCustomers: builder.query<{ link: AgentLink; live: boolean; notice?: string; items: MarketplaceCustomer[] }, void>({
			query: () => '/api/v1/marketplace/customers',
			transformResponse: (r: { data: { link: AgentLink; live: boolean; notice?: string; items: MarketplaceCustomer[] } }) => r.data,
			providesTags: [{ type: 'Marketplace', id: 'LIST' }],
		}),
		getMarketplaceCustomer: builder.query<MarketplaceCustomerDetail, string>({
			query: (id) => `/api/v1/marketplace/customers/${encodeURIComponent(id)}`,
			transformResponse: (r: { data: MarketplaceCustomerDetail }) => r.data,
			providesTags: (_r, _e, id) => [{ type: 'Marketplace', id }],
		}),
		// Admin view (super admins, Marketplace Agents → View)
		getMarketplaceAgents: builder.query<MarketplaceAgent[], void>({
			query: () => '/api/v1/marketplace-agents',
			transformResponse: (r: { data: MarketplaceAgent[] }) => r.data,
			providesTags: [{ type: 'Marketplace', id: 'AGENTS' }],
		}),
		getAgentMarketplaceCustomers: builder.query<
			{ agent: { member_id: string; name: string; phone: string | null; email: string | null }; link: AgentLink; live: boolean; notice?: string; items: MarketplaceCustomer[] },
			string
		>({
			query: (memberId) => `/api/v1/marketplace-agents/${encodeURIComponent(memberId)}/customers`,
			transformResponse: (r: { data: { agent: { member_id: string; name: string; phone: string | null; email: string | null }; link: AgentLink; live: boolean; notice?: string; items: MarketplaceCustomer[] } }) => r.data,
			providesTags: (_r, _e, memberId) => [{ type: 'Marketplace', id: `AGENT_${memberId}` }],
		}),
		getAgentMarketplaceCustomer: builder.query<MarketplaceCustomerDetail, { memberId: string; id: string }>({
			query: ({ memberId, id }) => `/api/v1/marketplace-agents/${encodeURIComponent(memberId)}/customers/${encodeURIComponent(id)}`,
			transformResponse: (r: { data: MarketplaceCustomerDetail }) => r.data,
		}),
		// Weekly spend receipts: `memberId` for an admin looking at an agent's customer.
		getWeekReceipts: builder.query<WeekReceipt[], { customerId: string; memberId?: string }>({
			query: ({ customerId, memberId }) =>
				memberId
					? `/api/v1/marketplace-agents/${encodeURIComponent(memberId)}/customers/${encodeURIComponent(customerId)}/receipts`
					: `/api/v1/marketplace/customers/${encodeURIComponent(customerId)}/receipts`,
			transformResponse: (r: { data: WeekReceipt[] }) => r.data,
			providesTags: (_r, _e, { customerId }) => [{ type: 'Marketplace', id: `RECEIPTS_${customerId}` }],
		}),
		uploadWeekReceipt: builder.mutation<WeekReceipt, { customerId: string; memberId?: string; file: File; weekStart: string; planId?: string; amount?: number; note?: string }>({
			query: ({ customerId, memberId, file, ...fields }) => {
				const body = new FormData();
				body.append('file', file);
				for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== '') body.append(k, String(v));
				return {
					url: memberId
						? `/api/v1/marketplace-agents/${encodeURIComponent(memberId)}/customers/${encodeURIComponent(customerId)}/receipts`
						: `/api/v1/marketplace/customers/${encodeURIComponent(customerId)}/receipts`,
					method: 'POST',
					body,
				};
			},
			transformResponse: (r: { data: WeekReceipt }) => r.data,
			invalidatesTags: (_r, _e, { customerId }) => [{ type: 'Marketplace', id: `RECEIPTS_${customerId}` }],
		}),
		// Weekly payments towards owning the freezer: `memberId` for an admin looking at an agent's customer.
		getWeekPayments: builder.query<WeekPayments, { customerId: string; memberId?: string }>({
			query: ({ customerId, memberId }) =>
				memberId
					? `/api/v1/marketplace-agents/${encodeURIComponent(memberId)}/customers/${encodeURIComponent(customerId)}/week-payments`
					: `/api/v1/marketplace/customers/${encodeURIComponent(customerId)}/week-payments`,
			transformResponse: (r: { data: WeekPayments }) => r.data,
			providesTags: (_r, _e, { customerId }) => [{ type: 'Marketplace', id: `PAYMENTS_${customerId}` }],
		}),
		saveWeekPayment: builder.mutation<
			{ payment: WeekPayment; unlocked: { weeksPaid: number; totalPaid: number; unlockedAt: string } | null },
			{ customerId: string; memberId?: string; file?: File | null; weekStart: string; weekIndex: number; planId?: string; amount: number; note?: string }
		>({
			query: ({ customerId, memberId, file, ...fields }) => {
				const body = new FormData();
				if (file) body.append('file', file);
				for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== '') body.append(k, String(v));
				return {
					url: memberId
						? `/api/v1/marketplace-agents/${encodeURIComponent(memberId)}/customers/${encodeURIComponent(customerId)}/week-payments`
						: `/api/v1/marketplace/customers/${encodeURIComponent(customerId)}/week-payments`,
					method: 'POST',
					body,
				};
			},
			transformResponse: (r: { data: { payment: WeekPayment; unlocked: { weeksPaid: number; totalPaid: number; unlockedAt: string } | null } }) => r.data,
			invalidatesTags: (_r, _e, { customerId }) => [
				{ type: 'Marketplace', id: `PAYMENTS_${customerId}` },
				{ type: 'Marketplace', id: `RECEIPTS_${customerId}` },
			],
		}),
		/** A short-lived link to open one receipt (never cached). */
		getWeekReceiptLink: builder.query<{ url: string; absolute: boolean }, string>({
			query: (id) => `/api/v1/marketplace/receipts/${encodeURIComponent(id)}/link`,
			transformResponse: (r: { data: { url: string; absolute: boolean } }) => r.data,
			keepUnusedDataFor: 0,
		}),
		deleteWeekReceipt: builder.mutation<{ removed: boolean }, { id: string; customerId: string }>({
			query: ({ id }) => ({ url: `/api/v1/marketplace/receipts/${encodeURIComponent(id)}`, method: 'DELETE' }),
			transformResponse: (r: { data: { removed: boolean } }) => r.data,
			invalidatesTags: (_r, _e, { customerId }) => [{ type: 'Marketplace', id: `RECEIPTS_${customerId}` }],
		}),
	}),
});

export const {
	useGetMyMarketplaceLinkQuery,
	useLazyGetMarketplaceSsoTokenQuery,
	useGetMarketplaceCustomersQuery,
	useGetMarketplaceCustomerQuery,
	useGetMarketplaceAgentsQuery,
	useGetAgentMarketplaceCustomersQuery,
	useGetAgentMarketplaceCustomerQuery,
	useGetWeekReceiptsQuery,
	useGetWeekPaymentsQuery,
	useSaveWeekPaymentMutation,
	useUploadWeekReceiptMutation,
	useLazyGetWeekReceiptLinkQuery,
	useDeleteWeekReceiptMutation,
} = marketplaceApi;
