import { baseApi } from './baseApi';

// Paystack → CRM → Angaza: /api/v1/angaza/paystack (the API's modules/angaza/paystack.service.js).

/** recorded: sent to Angaza by the CRM; existing: Angaza already had it (recorded another way), not added again. */
/** queued: a card payment just in, recorded a few minutes later (the system that charges cards records it in Angaza first). */
/** unlocked: the Angaza account is already unlocked (fully paid): nothing to record, never retried. */
export type PaystackPaymentStatus = 'queued' | 'recorded' | 'existing' | 'unlocked' | 'unmatched' | 'failed' | 'paused' | 'ignored';
/** A list filter: synced = recorded or existing. */
export type PaystackStatusFilter = PaystackPaymentStatus | 'synced';
export type PaystackChannel = 'card' | 'transfer' | 'other';
export interface PaystackStatus {
	/** The API has Paystack's secret key. */
	connected: boolean;
	/** Payments go on to Angaza (else they wait, "paused"). */
	enabled: boolean;
	updatedByName: string | null;
	updatedAt: string | null;
	/** Where Paystack sends its notices (Paystack → Settings → API Keys & Webhooks). */
	webhookUrl?: string;
	/** The automatic sync (every 5 minutes): when it last ran, what it brought in, what went wrong. */
	lastSyncAt?: string | null;
	lastSyncAdded?: number;
	lastSyncError?: string | null;
	/** When Paystack's webhook last brought a payment in. */
	lastWebhookAt?: string | null;
	/** How long before a payment Angaza didn't take is tried again (minutes; null: only by hand). */
	retryEveryMinutes?: number | null;
}

export interface PaystackCustomerAccount {
	id: string;
	angazaAccountQid: string;
	angazaAccountNumber: string | null;
	customerName: string | null;
	customerPhone: string | null;
	customerCode: string;
	accountNumber: string;
	accountName: string | null;
	bankName: string | null;
	createdByName: string | null;
	createdAt: string;
	/** Unlinked: money paid into it waits in Needs matching (its old Angaza ID stays on record). */
	unlinkedAt?: string | null;
	unlinkedByName?: string | null;
	updatedAt?: string | null;
}
/** A remembered payer (saved card, transfer sender, Paystack customer) and the Angaza account their payments go to. */
export interface PaystackPayer {
	id: string;
	payerKey: string;
	kind: 'card' | 'transfer' | 'customer';
	payerName: string | null;
	payerEmail: string | null;
	angazaAccountQid: string | null;
	angazaAccountNumber: string | null;
	customerName: string | null;
	customerPhone: string | null;
	/** auto: found by their name on Angaza; manual: set by hand. */
	source: 'auto' | 'manual';
	note: string | null;
	matchedByName: string | null;
	lookedAt: string;
	createdAt: string;
	/** Unlinked by hand: their payments wait to be matched by hand. */
	unlinked: boolean;
	/** Split by hand across several accounts: their next payments are split the same way (by share when the amount differs). */
	split?: { qid: string; number: string | number | null; name: string | null; phone: string | null; amount: number }[] | null;
}
export type PaystackPayerState = 'linked' | 'unlinked' | 'notFound';
export interface PaystackLinkChange {
	id: string;
	kind: 'payer' | 'account';
	linkId: string;
	label: string | null;
	action: 'relink' | 'unlink';
	fromQid: string | null;
	fromNumber: string | null;
	toQid: string | null;
	toNumber: string | null;
	reason: string | null;
	byName: string | null;
	at: string;
}
/** What routes a payment: the customer's own Paystack bank account, or the remembered payer. */
export type PaystackPaymentLink = { kind: 'account'; link: PaystackCustomerAccount } | { kind: 'payer'; link: PaystackPayer } | { kind: null; link: null };
export interface PaystackPayment {
	id: string;
	reference: string;
	amount: number;
	currency: string;
	channel: string | null;
	accountNumber: string | null;
	customerCode: string | null;
	senderName: string | null;
	payerName: string | null;
	payerEmail: string | null;
	authorizationCode: string | null;
	cardLast4: string | null;
	cardType: string | null;
	bank: string | null;
	paidAt: string | null;
	status: PaystackPaymentStatus;
	/** How the Angaza account was found: their own Paystack account, a remembered card, their name on Angaza, or by hand. */
	matchedBy: 'account' | 'card' | 'name' | 'manual' | 'split' | null;
	angazaAccountQid: string | null;
	angazaAccountNumber: string | null;
	customerName: string | null;
	source: 'webhook' | 'import';
	angazaPaymentQid: string | null;
	error: string | null;
	recordedAt: string | null;
	receivedAt: string;
	/** Split across several Angaza accounts (matchedBy 'split'): each part, its amount and whether it's on Angaza. */
	splits?: PaystackSplitPart[];
	/** Manual: posted again to the right account(s); the old Angaza payment to reverse in Angaza's Hub. */
	moves?: PaystackMove[];
}
export interface PaystackMove {
	id: string;
	fromQid: string | null;
	fromPaymentQid: string | null;
	toQid: string;
	toNumber: string | null;
	customerName: string | null;
	amount: number;
	status: 'pending' | 'recorded' | 'failed';
	angazaPaymentQid: string | null;
	error: string | null;
	reason: string | null;
	byName: string | null;
	createdAt: string;
	recordedAt: string | null;
	reversedAt: string | null;
	reversedByName: string | null;
}
/** Every Angaza account a payment's customer could mean (Manual). */
export interface PaystackCustomerAccounts {
	payerName: string | null;
	amount: number;
	current: string | null;
	currentPayment: string | null;
	accounts: { qid: string; number: string | null; status: string | null; open: boolean; clientName: string | null; phone: string | null; current: boolean }[];
}
export interface PaystackSplitPart {
	qid: string;
	number: string | null;
	customerName: string | null;
	phone: string | null;
	amount: number;
	status: 'pending' | 'recorded' | 'existing' | 'unlocked' | 'failed';
	angazaPaymentQid: string | null;
	error: string | null;
}
/** What an account has had through Paystack this month (its own payments and its parts of split ones). */
export interface PaystackMonth {
	n: number;
	amount: number;
}
/** A split, looked up on Angaza before it's confirmed. */
export interface PaystackSplitPreview {
	amount: number;
	parts: { qid: string; number: string | null; status: string | null; name: string | null; phone: string | null; amount: number; posted: boolean; thisMonth: PaystackMonth | null }[];
}
export interface PaystackSplitInput {
	account: string;
	amount: number;
}

export interface PaystackPeriod {
	amount: number;
	count: number;
	/** Of amount: in Angaza (recorded or already there). */
	synced: number;
}
export interface PaystackStats {
	days: number;
	today: PaystackPeriod;
	week: PaystackPeriod;
	month: PaystackPeriod;
	byStatus: { status: PaystackPaymentStatus; n: number; amount: number }[];
	byChannel: { channel: PaystackChannel; n: number; amount: number }[];
	daily: { day: string; amount: number; n: number; synced: number }[];
	latest: PaystackPayment[];
	payers: number;
	unmatchedPayers: number;
}
export interface PaystackImport {
	from: string;
	to: string;
	startedAt: string;
	pages?: number;
	seen?: number;
	added?: number;
	done: boolean;
	error?: string | null;
	finishedAt?: string | null;
}
/** An Angaza account a payment could belong to (open: ENABLED or DISABLED, i.e. still being paid). */
export interface PaystackCandidateAccount {
	qid: string;
	number: string | null;
	status: string | null;
	open: boolean;
	thisMonth?: PaystackMonth | null;
}
/** Every Angaza client called the payer's name, each with all their accounts. */
export interface PaystackCandidates {
	payerName: string | null;
	clients: { qid: string | null; name: string | null; phone: string | null; accounts: PaystackCandidateAccount[] }[];
	/** Clients with that name left out (only the first 25 are listed). */
	more?: number;
	why: string | null;
}
export interface PaystackPaymentsQuery {
	status?: PaystackStatusFilter;
	channel?: PaystackChannel;
	search?: string;
	from?: string;
	to?: string;
	/** yes: already in Angaza (posted, Angaza had it, or paid off); no: not yet. */
	posted?: 'yes' | 'no';
	split?: boolean;
	page: number;
	limit: number;
}

const TAG = 'PaystackAngaza' as const;
export const paystackApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (b) => ({
		getPaystackStatus: b.query<{ data: PaystackStatus }, void>({ query: () => '/api/v1/angaza/paystack/status', providesTags: [TAG] }),
		setPaystackEnabled: b.mutation<{ data: PaystackStatus }, boolean>({
			query: (enabled) => ({ url: '/api/v1/angaza/paystack/status', method: 'PUT', body: { enabled } }),
			invalidatesTags: [TAG],
		}),
		setPaystackRetry: b.mutation<{ data: PaystackStatus }, number | null>({
			query: (retryEveryMinutes) => ({ url: '/api/v1/angaza/paystack/status', method: 'PUT', body: { retryEveryMinutes } }),
			invalidatesTags: [TAG],
		}),
		getPaystackAccounts: b.query<{ data: PaystackCustomerAccount[] }, { search?: string }>({
			query: (p) => ({ url: '/api/v1/angaza/paystack/accounts', params: p.search ? p : undefined }),
			providesTags: [TAG],
		}),
		getPaystackAccount: b.query<{ data: PaystackCustomerAccount | null }, string>({
			query: (qid) => `/api/v1/angaza/paystack/accounts/${encodeURIComponent(qid)}`,
			providesTags: [TAG],
		}),
		createPaystackAccount: b.mutation<{ data: PaystackCustomerAccount }, string>({
			query: (angazaAccountQid) => ({ url: '/api/v1/angaza/paystack/accounts', method: 'POST', body: { angazaAccountQid } }),
			invalidatesTags: [TAG],
		}),
		getPaystackPayments: b.query<
			{ data: PaystackPayment[]; meta: { total: number; amount: number; page: number; limit: number; byStatus: { status: PaystackPaymentStatus; n: number; amount: number }[] } },
			PaystackPaymentsQuery
		>({
			query: (p) => ({ url: '/api/v1/angaza/paystack/payments', params: Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== '')) }),
			providesTags: [TAG],
		}),
		retryPaystackPayments: b.mutation<{ data: unknown[] }, string[]>({
			query: (ids) => ({ url: '/api/v1/angaza/paystack/payments/retry', method: 'POST', body: { ids } }),
			invalidatesTags: [TAG],
		}),
		getPaystackCandidates: b.query<{ data: PaystackCandidates }, string>({
			query: (id) => `/api/v1/angaza/paystack/payments/${id}/candidates`,
			keepUnusedDataFor: 30,
		}),
		/** account: the Angaza account's ID (AC…) or number. The payer is remembered: their next payments go there by themselves. */
		matchPaystackPayment: b.mutation<{ data: unknown }, { id: string; account?: string; angazaAccountQid?: string }>({
			query: ({ id, account, angazaAccountQid }) => ({ url: `/api/v1/angaza/paystack/payments/${id}/match`, method: 'POST', body: { account: account ?? angazaAccountQid } }),
			invalidatesTags: [TAG],
		}),
		/** Look the accounts up on Angaza (nothing saved): for the "Do you want to continue?" step. */
		previewPaystackSplit: b.mutation<{ data: PaystackSplitPreview }, { id: string; parts: PaystackSplitInput[] }>({
			query: ({ id, parts }) => ({ url: `/api/v1/angaza/paystack/payments/${id}/split/preview`, method: 'POST', body: { parts } }),
		}),
		/** One payment across several accounts; the amounts come to the payment exactly. The payer isn't remembered. */
		splitPaystackPayment: b.mutation<{ data: unknown }, { id: string; parts: PaystackSplitInput[] }>({
			query: ({ id, parts }) => ({ url: `/api/v1/angaza/paystack/payments/${id}/split`, method: 'POST', body: { parts } }),
			invalidatesTags: [TAG],
		}),
		getPaystackPayers: b.query<{ data: PaystackPayer[]; meta: { total: number; page: number; limit: number } }, { search?: string; state?: PaystackPayerState; page: number; limit: number }>({
			query: (p) => ({ url: '/api/v1/angaza/paystack/payers', params: Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== '')) }),
			providesTags: [TAG],
		}),
		/** Point a payer at another Angaza account (AC… or number); their waiting payments go there. */
		relinkPaystackPayer: b.mutation<{ data: PaystackPayer & { retried: number } }, { id: string; account: string; reason?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/angaza/paystack/payers/${id}`, method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
		unlinkPaystackPayer: b.mutation<{ data: PaystackPayer }, { id: string; reason?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/angaza/paystack/payers/${id}/unlink`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		relinkPaystackAccount: b.mutation<{ data: PaystackCustomerAccount }, { id: string; account: string; reason?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/angaza/paystack/accounts/${id}/link`, method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
		unlinkPaystackAccount: b.mutation<{ data: PaystackCustomerAccount }, { id: string; reason?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/angaza/paystack/accounts/${id}/unlink`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getPaystackPaymentLink: b.query<{ data: PaystackPaymentLink }, string>({
			query: (id) => `/api/v1/angaza/paystack/payments/${id}/link`,
			providesTags: [TAG],
		}),
		getPaystackLinkChanges: b.query<{ data: PaystackLinkChange[] }, { linkId?: string } | void>({
			query: (p) => ({ url: '/api/v1/angaza/paystack/link-changes', params: p && p.linkId ? { linkId: p.linkId } : undefined }),
			providesTags: [TAG],
		}),
		getPaystackCustomerAccounts: b.query<{ data: PaystackCustomerAccounts }, string>({
			query: (id) => `/api/v1/angaza/paystack/payments/${id}/accounts`,
			keepUnusedDataFor: 30,
		}),
		/** Manual: a payment in Angaza posted to the right account(s); the old one flagged to reverse in the Hub. */
		movePaystackPayment: b.mutation<{ data: PaystackMove[] }, { id: string; parts: { account: string; amount: number }[]; reason?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/angaza/paystack/payments/${id}/move`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		retryPaystackMoves: b.mutation<{ data: PaystackMove[] }, string>({
			query: (id) => ({ url: `/api/v1/angaza/paystack/payments/${id}/move/retry`, method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		markPaystackReversed: b.mutation<{ data: PaystackMove[] }, string>({
			query: (id) => ({ url: `/api/v1/angaza/paystack/payments/${id}/reversed`, method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		getPaystackStats: b.query<{ data: PaystackStats }, { days?: number } | void>({
			query: (p) => ({ url: '/api/v1/angaza/paystack/stats', params: p && p.days ? { days: p.days } : undefined }),
			providesTags: [TAG],
		}),
		getPaystackImport: b.query<{ data: PaystackImport | null }, void>({ query: () => '/api/v1/angaza/paystack/import' }),
		syncPaystackNow: b.mutation<{ data: { added?: number; retried?: number; error?: string | null; skipped?: boolean } }, void>({
			query: () => ({ url: '/api/v1/angaza/paystack/sync', method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		startPaystackImport: b.mutation<{ data: PaystackImport }, { from: string; to: string }>({
			query: (body) => ({ url: '/api/v1/angaza/paystack/import', method: 'POST', body }),
		}),
	}),
});

export const {
	useGetPaystackStatusQuery,
	useSetPaystackEnabledMutation,
	useSetPaystackRetryMutation,
	useGetPaystackAccountsQuery,
	useGetPaystackAccountQuery,
	useCreatePaystackAccountMutation,
	useGetPaystackPaymentsQuery,
	useRetryPaystackPaymentsMutation,
	useMatchPaystackPaymentMutation,
	useGetPaystackCandidatesQuery,
	useGetPaystackCustomerAccountsQuery,
	useMovePaystackPaymentMutation,
	useRetryPaystackMovesMutation,
	useMarkPaystackReversedMutation,
	usePreviewPaystackSplitMutation,
	useGetPaystackPayersQuery,
	useRelinkPaystackPayerMutation,
	useUnlinkPaystackPayerMutation,
	useRelinkPaystackAccountMutation,
	useUnlinkPaystackAccountMutation,
	useGetPaystackPaymentLinkQuery,
	useGetPaystackLinkChangesQuery,
	useSplitPaystackPaymentMutation,
	useGetPaystackStatsQuery,
	useGetPaystackImportQuery,
	useStartPaystackImportMutation,
	useSyncPaystackNowMutation,
} = paystackApi;
