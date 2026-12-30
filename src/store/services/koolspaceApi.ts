import { baseApi } from './baseApi';

// KoolSpace Operations (API: /api/v1/koolspace, src/modules/koolspace):
// KoolSpace deals (Full Package, Stock & Own, Stock Now), their freezer and
// stock accounts, the nine stages with SLA clocks, the audit trail, payment
// follow-ups and central settings. Every answer is already limited to what
// the person may see.

export type KsOrderType = 'full_package' | 'stock_and_own' | 'flex_and_own' | 'stock_now';
export type KsStatus = 'open' | 'active' | 'on_hold' | 'rejected' | 'cancelled' | 'closed';
export type KsFinancing = 'instalment' | 'flex' | 'outright' | 'stock_now';
export type KsStageKey = 'prospecting' | 'credit' | 'sales_order' | 'inventory' | 'delivery' | 'installation' | 'freezer_registration' | 'stock_registration' | 'stocking' | 'payment_monitoring';
export type KsSla = 'on_time' | 'at_risk' | 'breached' | null;
export type KsAction = 'view' | 'create' | 'edit' | 'delete';
export type KsModule =
	| 'KoolSpace Dashboard'
	| 'KoolSpace Orders'
	| 'All KoolSpace Orders'
	| 'KoolSpace Credit Review'
	| 'KoolSpace Sales Orders'
	| 'KoolSpace Registration'
	| 'KoolSpace Installation'
	| 'KoolSpace Stage Override'
	| 'KoolSpace Payment Monitoring'
	| 'KoolSpace Reports'
	| 'KoolSpace Settings'
	| 'KoolSpace Margin Splits';

/** The departments with KoolSpace stages waiting for them. */
export type KsDept = 'MANDATES' | 'CREDIT' | 'INVENTORY' | 'LOGISTICS' | 'AFTER_SALES';

/** A deal at one of a department's stages (its KoolSpace waiting list; After Sales: Service requests → KoolSpace). */
export interface KsWaitingRow {
	id: string;
	code: string;
	customerName: string;
	businessName: string | null;
	phone: string | null;
	address: string | null;
	region: string | null;
	orderType: KsOrderType;
	orderTypeLabel: string;
	freezerModel: string | null;
	angazaId: string | null;
	agentName: string | null;
	stage: KsStageKey;
	stageLabel: string;
	taskType: string | null;
	byTask: boolean;
	startedAt: string | null;
	dueAt: string | null;
	sla: KsSla;
	delayReason: string | null;
	promptedAt: string | null;
	promptedBy: string | null;
	task: { id: string; status: string; owner: string | null; subject: string } | null;
}

export interface KsStageDef {
	key: KsStageKey;
	label: string;
	owner: string;
	app: 'crm' | 'marketplace';
	sla: number | null;
	freezerOnly: boolean;
	ongoing: boolean;
}

export interface KsMe {
	all: boolean;
	/** The signed-in person as an agent: their ID is their marketplace link code. */
	agent: { id: string; name: string | null; code: string | null };
	can: Record<KsModule, Record<KsAction, boolean>>;
	orderTypes: { value: KsOrderType; label: string; accounts: { freezer: KsFinancing | null; stock: KsFinancing } }[];
	financing: { value: KsFinancing; label: string }[];
	stages: KsStageDef[];
	followupChannels: string[];
	followupOutcomes: string[];
}

export interface KsProduct {
	name: string;
	category?: string | null;
	quantity: number;
	unit?: string | null;
	unitPrice: number;
}

export interface KsMarketplaceSummary {
	freezer?: string | null;
	weekly_target?: number;
	weeks_done?: number;
	weeks_left?: number;
	extra_weeks?: number;
	this_week?: { target?: number; spent?: number; carried_in?: number } | null;
}

export interface KsPerson {
	id: string;
	name: string | null;
}

export interface KsStage {
	id: string;
	stage: KsStageKey;
	label: string;
	owner: string | null;
	app: 'crm' | 'marketplace' | null;
	ongoing: boolean;
	position: number;
	status: 'waiting' | 'in_progress' | 'completed' | 'skipped';
	assignee: KsPerson | null;
	slaHours: number | null;
	startedAt: string | null;
	dueAt: string | null;
	completedAt: string | null;
	completedBy: KsPerson | null;
	hoursSpent: number | null;
	sla: KsSla;
	delayReason: string | null;
	escalationLevel: number;
	escalatedAt: string | null;
	note: string | null;
}

export interface KsAccount {
	id: string;
	kind: 'freezer' | 'stock';
	financing: KsFinancing;
	financingLabel: string;
	status: 'pending' | 'active' | 'closed' | 'cancelled';
	amount: number;
	externalRef: string | null;
	note: string | null;
	createdAt: string;
}

export interface KsEvent {
	id: string;
	action: string;
	field: string | null;
	before: unknown;
	after: unknown;
	note: string | null;
	actor: KsPerson | null;
	at: string;
}

export interface KsFollowup {
	id: string;
	accountId: string | null;
	officer: KsPerson;
	channel: string;
	note: string;
	promiseDate: string | null;
	promiseAmount: number | null;
	outcome: string;
	escalated: boolean;
	createdAt: string;
}

export interface KsDealSummary {
	id: string;
	code: string;
	orderType: KsOrderType;
	orderTypeLabel: string;
	status: KsStatus;
	statusLabel: string;
	currentStage: KsStageKey;
	currentStageLabel: string;
	customerName: string;
	businessName: string | null;
	phone: string;
	email: string | null;
	address: string | null;
	region: string | null;
	priceList: 'retail' | 'restaurant';
	freezerModel: string | null;
	package: string | null;
	chiller: string | null;
	existingFreezerSerial: string | null;
	angazaId: string | null;
	products: KsProduct[];
	weeklyTotal: number;
	notes: string | null;
	creditDecision: 'approved' | 'rejected' | null;
	affordabilityNote: string | null;
	otherLoansNote: string | null;
	prospectId: string | null;
	salesAgent: KsPerson & { code: string | null; angazaId: string | null };
	assignedTo: KsPerson | null;
	marketplaceUserId: string | null;
	source: 'crm' | 'marketplace';
	sourceReference: string | null;
	/** The customer's marketplace account (once they sign up through the agent's link): plan and payments. */
	marketplace: { customerId: string; summary: KsMarketplaceSummary; lastEvent: string | null; lastEventAt: string | null } | null;
	openedAt: string;
	registeredAt: string | null;
	closedAt: string | null;
	updatedAt: string;
	stageDueAt?: string | null;
	sla?: KsSla;
	delayReason?: string | null;
}

export interface KsDeal extends KsDealSummary {
	accounts: KsAccount[];
	accountRule: { freezer: KsFinancing | null; stock: KsFinancing };
	readyForCredit: string[];
	stages: KsStage[];
	events: KsEvent[];
	followups: KsFollowup[];
	/** Its margin split (KoolSpace → Margin splits) and the agent's commission so far; null with none set up. */
	margin: KsDealMargin | null;
}

// --- Margin splits ----------------------------------------------------------
export type KsMarginPlan = 'retail_3y' | 'retail_5y' | 'restaurant_3y' | 'restaurant_5y';
/** The worked-out figures a row can have typed over. */
export type KsMarginFigure = 'weekly' | 'freezer' | 'commission' | 'stock' | 'sellPrice' | 'minBuy' | 'margin';
export interface KsMarginSettings {
	weeks: number;
	freezerPct: number;
	commissionPct: number;
	stockPct: number;
	markupPct: number;
}
export interface KsMarginRow extends Record<KsMarginFigure, number> {
	id: string;
	position: number;
	configuration: string;
	unlockPrice: number;
	basePrice: number | null;
	/** The figures typed over (the rest are worked out). */
	overrides: Partial<Record<KsMarginFigure, number>>;
	weeklyTotal: number;
}
export interface KsMarginTab {
	key: KsMarginPlan;
	label: string;
	priceList: 'retail' | 'restaurant';
	years: number;
	settings: KsMarginSettings;
	rows: KsMarginRow[];
}
/** Commission from deals: earned so far, each week from registered customers, coming from deals in progress, over every plan. */
export interface KsCommissionTotals {
	deals: number;
	earned: number;
	weekly: number;
	pipelineWeekly: number;
	overPlans: number;
}
export interface KsCommission {
	mine: KsCommissionTotals;
	/** Whoever sees everyone's deals: the team's, and by agent. */
	team: KsCommissionTotals | null;
	agents: (KsCommissionTotals & { id: string; name: string })[];
	/** Deals with no configuration to work their split from. */
	unmatched: number;
}
export interface KsDealMargin {
	plan: { key: KsMarginPlan; label: string; weeks: number };
	settings: KsMarginSettings;
	/** Set on the deal (else the closest configuration to its freezer). */
	picked: boolean;
	row: KsMarginRow | null;
	weeksPaid: number;
	commissionEarned: number;
	commissionTotal: number;
	options: { key: KsMarginPlan; label: string; rows: { id: string; configuration: string }[] }[];
}

export interface KsDashboard {
	totals: { open: number; registered: number; on_hold: number; rejected: number; breached: number; at_risk: number };
	stages: { stage: KsStageKey; label: string; owner: string; count: number }[];
	orderTypes: { type: KsOrderType; label: string; count: number }[];
	charts: KsDashboardCharts;
}

/** The KoolSpace dashboard's charts (the last `days` days). */
export interface KsDashboardCharts {
	days: { date: string; opened: number; registered: number; restocks: number }[];
	/** This period and the one before it, for the up/down badges. */
	period: { opened: number; registered: number; openedBefore: number; registeredBefore: number };
	/** Live deals by how their current stage stands against its SLA. */
	sla: { onTime: number; atRisk: number; breached: number };
	/** The average hours each stage took (completed ones) against its SLA. */
	stageTimes: { stage: KsStageKey; label: string; hours: number | null; sla: number | null; done: number }[];
	agents: { id: string; name: string; open: number; registered: number }[];
	regions: { name: string; value: number }[];
	/** Weekly payments the deals carry: registered customers and deals still in progress. */
	weekly: { registered: number; pipeline: number };
}

export interface KsSettings {
	charges: { kyc_fee: number | null; kyc_fee_refundable: boolean | null; logistics: number | null; installation: number | null; extra_kyc_visit: number | null };
	sla_hours: Partial<Record<KsStageKey, number>>;
	at_risk_percent: number;
	restock_window_days: number;
	stock_now_repayment_days: 7 | 14;
	price_markup_percent: { retail: number; restaurant: number };
	freezer_instalment: { deposit: number | null; amount: number | null; frequency: 'weekly' | 'monthly' | null; term_weeks: number | null };
	flex_credit: { mode: 'rolling_limit' | 'per_restock' | null; limit: number | null; repayment_days: number | null };
	registration_trigger: 'registration_complete' | 'installed' | 'first_payment';
	installation_owner: 'logistics_rider' | 'after_sales_engineer' | null;
	allow_outright_freezer: boolean;
	maintenance_sla_hours: number;
	escalation_contacts: string[];
}

export interface KsDealInput {
	orderType: KsOrderType;
	prospectId?: string;
	customerName?: string;
	businessName?: string | null;
	phone?: string;
	email?: string | null;
	address?: string | null;
	region?: string | null;
	priceList?: 'retail' | 'restaurant';
	freezerModel?: string | null;
	package?: string | null;
	chiller?: string | null;
	existingFreezerSerial?: string | null;
	angazaId?: string | null;
	agentAngazaId?: string | null;
	products?: KsProduct[];
	notes?: string | null;
	accounts?: { kind: 'freezer' | 'stock'; financing: KsFinancing; amount?: number }[];
}

export interface KsListArgs {
	status?: KsStatus;
	stage?: KsStageKey;
	orderType?: KsOrderType;
	sla?: 'at_risk' | 'breached';
	q?: string;
	mine?: boolean;
	limit?: number;
	offset?: number;
}

export const KS_SLA_LABEL: Record<Exclude<KsSla, null>, string> = { on_time: 'On time', at_risk: 'At risk', breached: 'SLA breached' };
export const KS_STATUS_LABEL: Record<KsStatus, string> = { open: 'In progress', active: 'Registered', on_hold: 'On hold', rejected: 'Rejected by Credit', cancelled: 'Cancelled', closed: 'Closed' };
export const naira = (n: number | null | undefined) => (n == null ? '—' : `₦${Math.round(Number(n) || 0).toLocaleString('en-NG')}`);

const qs = (args: object) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) {
		if (v === undefined || v === null || v === '' || v === false) continue;
		p.append(k, String(v));
	}
	const s = p.toString();
	return s ? `?${s}` : '';
};

/** Step 10: a registered customer on the CRO's payment and restock board. */
export type KsPaymentFlag = 'escalated' | 'overdue' | 'promise_broken' | 'restock_due' | 'promised';
export type KsPaymentView = 'attention' | 'all' | KsPaymentFlag;
export interface KsPaymentRow {
	id: string;
	code: string;
	customerName: string;
	businessName: string | null;
	phone: string | null;
	orderType: KsOrderType;
	orderTypeLabel: string;
	status: KsStatus;
	registeredAt: string | null;
	salesAgent: { id: string | null; name: string | null };
	onMarketplace: boolean;
	marketplaceUpdatedAt: string | null;
	lastFollowup: { at: string; outcome: string; channel: string; note: string; escalated: boolean; officer: string | null } | null;
	behindWeeks: number;
	owing: number;
	weeklyTarget: number | null;
	weeksDone: number | null;
	weeksLeft: number | null;
	promise: { date: string; amount: number | null; kept: boolean; broken: boolean; madeAt: string | null } | null;
	lastRestockAt: string | null;
	restockDueAt: string | null;
	restocks: number;
	flags: KsPaymentFlag[];
	needsAttention: boolean;
}
export interface KsPaymentBoard {
	view: KsPaymentView;
	counts: Record<KsPaymentView, number>;
	totals: { owing: number; weeksBehind: number };
	restockWindowDays: number;
	total: number;
	items: KsPaymentRow[];
}

/** A customer who passed credit, for the onboarding officer to call (GET /onboarding-calls). */
export interface KsOnboardingCall {
	dealId: string;
	code: string;
	customerName: string;
	businessName: string | null;
	phone: string;
	email: string | null;
	address: string | null;
	region: string | null;
	dealStatus: string;
	agent: { id: string; name: string | null } | null;
	approvedAt: string;
	attempts: number;
	lastAttemptAt: string | null;
	note: string | null;
	doneAt: string | null;
	doneBy: { id: string; name: string | null } | null;
}
export interface KsOnboardingCalls {
	items: KsOnboardingCall[];
	total: number;
	counts: { waiting: number; done: number };
	/** What the officer explains on the call. */
	talkingPoints: string[];
}

const TAG = { type: 'KoolSpace' as const, id: 'LIST' };
const ONBOARDING = { type: 'KoolSpace' as const, id: 'ONBOARDING' };
const PAYMENTS = { type: 'KoolSpace' as const, id: 'PAYMENTS' };
const MARGINS = { type: 'KoolSpace' as const, id: 'MARGINS' };
const one = (id: string) => [TAG, { type: 'KoolSpace' as const, id }];
const URL_ = (p: string) => `api/v1/koolspace${p}`;
type One<T> = { data: T };

export const koolspaceApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getKsMe: builder.query<One<KsMe>, void>({ query: () => URL_('/me') }),
		getKsSettings: builder.query<One<KsSettings>, void>({ query: () => URL_('/settings'), providesTags: [{ type: 'KoolSpace', id: 'SETTINGS' }] }),
		saveKsSettings: builder.mutation<One<KsSettings>, Partial<KsSettings>>({
			query: (body) => ({ url: URL_('/settings'), method: 'PUT', body }),
			invalidatesTags: [{ type: 'KoolSpace', id: 'SETTINGS' }],
		}),
		getKsDashboard: builder.query<One<KsDashboard>, { days?: 7 | 30 | 90 } | void>({ query: (a) => URL_(`/dashboard${a?.days ? `?days=${a.days}` : ''}`), providesTags: [TAG] }),
		getKsDeals: builder.query<One<{ total: number; items: KsDealSummary[] }>, KsListArgs>({ query: (args) => URL_(`/deals${qs(args)}`), providesTags: [TAG] }),
		getKsWaiting: builder.query<{ data: KsWaitingRow[] }, KsDept>({ query: (dept) => URL_(`/waiting?dept=${dept}`), providesTags: [TAG] }),
		getKsDeal: builder.query<One<KsDeal>, string>({ query: (id) => URL_(`/deals/${id}`), providesTags: (_r, _e, id) => one(id) }),
		createKsDeal: builder.mutation<One<KsDeal>, KsDealInput>({ query: (body) => ({ url: URL_('/deals'), method: 'POST', body }), invalidatesTags: [TAG] }),
		updateKsDeal: builder.mutation<One<KsDeal>, { id: string } & Partial<KsDealInput> & { assignedToId?: string | null }>({
			query: ({ id, ...body }) => ({ url: URL_(`/deals/${id}`), method: 'PATCH', body }),
			invalidatesTags: (_r, _e, { id }) => one(id),
		}),
		addKsAccount: builder.mutation<One<KsDeal>, { id: string; kind: 'freezer' | 'stock'; financing: KsFinancing; amount?: number; note?: string }>({
			query: ({ id, ...body }) => ({ url: URL_(`/deals/${id}/accounts`), method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => one(id),
		}),
		updateKsAccount: builder.mutation<One<KsDeal>, { id: string; accountId: string; amount?: number; status?: KsAccount['status']; externalRef?: string | null; note?: string | null }>({
			query: ({ id, accountId, ...body }) => ({ url: URL_(`/deals/${id}/accounts/${accountId}`), method: 'PATCH', body }),
			invalidatesTags: (_r, _e, { id }) => one(id),
		}),
		completeKsStage: builder.mutation<
			One<KsDeal>,
			{ id: string; stage: KsStageKey; decision?: 'approved' | 'rejected'; note?: string; affordabilityNote?: string; otherLoansNote?: string; accountRef?: string; installation?: 'needed' | 'not_needed' }
		>({
			query: ({ id, stage, ...body }) => ({ url: URL_(`/deals/${id}/stages/${stage}/complete`), method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => one(id),
		}),
		setKsDelay: builder.mutation<One<KsDeal>, { id: string; stage: KsStageKey; reason: string }>({
			query: ({ id, stage, reason }) => ({ url: URL_(`/deals/${id}/stages/${stage}/delay`), method: 'PUT', body: { reason } }),
			invalidatesTags: (_r, _e, { id }) => one(id),
		}),
		changeKsStatus: builder.mutation<One<KsDeal>, { id: string; action: 'hold' | 'resume' | 'cancel' | 'close'; note?: string }>({
			query: ({ id, ...body }) => ({ url: URL_(`/deals/${id}/status`), method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => one(id),
		}),
		addKsFollowup: builder.mutation<
			One<KsDeal>,
			{ id: string; channel: string; note: string; promiseDate?: string | null; promiseAmount?: number | null; outcome?: string; escalated?: boolean }
		>({
			query: ({ id, ...body }) => ({ url: URL_(`/deals/${id}/followups`), method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [...one(id), PAYMENTS],
		}),
		getKsPayments: builder.query<One<KsPaymentBoard>, { view?: KsPaymentView; q?: string; limit?: number }>({
			query: (args) => URL_(`/payments${qs(args)}`),
			providesTags: [PAYMENTS],
		}),
		recordKsRestock: builder.mutation<One<KsDeal> & { duplicate?: boolean }, { id: string; amount: number; externalRef?: string | null; note?: string | null }>({
			query: ({ id, ...body }) => ({ url: URL_(`/deals/${id}/restocks`), method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [...one(id), PAYMENTS],
		}),
		getKsOnboardingCalls: builder.query<One<KsOnboardingCalls>, { status: 'waiting' | 'done'; q?: string; limit?: number }>({
			query: (args) => URL_(`/onboarding-calls${qs(args)}`),
			providesTags: [ONBOARDING, TAG],
		}),
		logKsOnboardingCall: builder.mutation<One<KsOnboardingCall | null>, { id: string; outcome: 'reached' | 'not_reached'; note?: string }>({
			query: ({ id, ...body }) => ({ url: URL_(`/deals/${id}/onboarding-call`), method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [...one(id), ONBOARDING],
		}),
		// Margin splits: four tabs; a change returns its tab worked out again. Deals follow (their split).
		getKsCommission: builder.query<One<KsCommission>, void>({ query: () => URL_('/commission'), providesTags: [TAG, MARGINS] }),
		getKsMargins: builder.query<One<{ tabs: KsMarginTab[]; figures: KsMarginFigure[] }>, void>({ query: () => URL_('/margins'), providesTags: [MARGINS] }),
		saveKsMarginSettings: builder.mutation<One<KsMarginTab>, { plan: KsMarginPlan } & Partial<KsMarginSettings>>({
			query: ({ plan, ...body }) => ({ url: URL_(`/margins/${plan}/settings`), method: 'PUT', body }),
			invalidatesTags: [MARGINS, TAG],
		}),
		addKsMarginRow: builder.mutation<One<KsMarginTab>, { plan: KsMarginPlan; configuration: string; unlockPrice: number; basePrice?: number | null }>({
			query: ({ plan, ...body }) => ({ url: URL_(`/margins/${plan}/rows`), method: 'POST', body }),
			invalidatesTags: [MARGINS, TAG],
		}),
		updateKsMarginRow: builder.mutation<One<KsMarginTab>, { id: string; configuration?: string; unlockPrice?: number; basePrice?: number | null; overrides?: Partial<Record<KsMarginFigure, number | null>> }>({
			query: ({ id, ...body }) => ({ url: URL_(`/margins/rows/${id}`), method: 'PATCH', body }),
			invalidatesTags: [MARGINS, TAG],
		}),
		deleteKsMarginRow: builder.mutation<One<KsMarginTab>, string>({
			query: (id) => ({ url: URL_(`/margins/rows/${id}`), method: 'DELETE' }),
			invalidatesTags: [MARGINS, TAG],
		}),
		importKsMargins: builder.mutation<One<{ added: number; updated: number; table: KsMarginTab }>, { plan: KsMarginPlan; replace: boolean; rows: { configuration: string; unlockPrice: number; basePrice?: number | null }[] }>({
			query: ({ plan, ...body }) => ({ url: URL_(`/margins/${plan}/import`), method: 'POST', body }),
			invalidatesTags: [MARGINS, TAG],
		}),
		setKsDealMargin: builder.mutation<One<KsDeal>, { id: string; plan: KsMarginPlan | null; rowId: string | null }>({
			query: ({ id, ...body }) => ({ url: URL_(`/deals/${id}/margin`), method: 'PUT', body }),
			invalidatesTags: (_r, _e, { id }) => one(id),
		}),
	}),
});

export const {
	useGetKsWaitingQuery,
	useGetKsOnboardingCallsQuery,
	useLogKsOnboardingCallMutation,
	useGetKsMeQuery,
	useGetKsSettingsQuery,
	useSaveKsSettingsMutation,
	useGetKsDashboardQuery,
	useGetKsDealsQuery,
	useGetKsDealQuery,
	useCreateKsDealMutation,
	useUpdateKsDealMutation,
	useAddKsAccountMutation,
	useUpdateKsAccountMutation,
	useCompleteKsStageMutation,
	useSetKsDelayMutation,
	useChangeKsStatusMutation,
	useAddKsFollowupMutation,
	useGetKsPaymentsQuery,
	useRecordKsRestockMutation,
	useGetKsMarginsQuery,
	useGetKsCommissionQuery,
	useSaveKsMarginSettingsMutation,
	useAddKsMarginRowMutation,
	useUpdateKsMarginRowMutation,
	useDeleteKsMarginRowMutation,
	useImportKsMarginsMutation,
	useSetKsDealMarginMutation,
} = koolspaceApi;
