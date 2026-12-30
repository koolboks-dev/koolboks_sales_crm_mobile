import { baseApi } from './baseApi';

// Mono direct debit → CRM → Angaza: /api/v1/mono (the API's modules/angaza/mono.service.js).

/** initiated: the link is out for the customer to approve; ready: it can be debited. */
export type MonoMandateStatus = 'initiated' | 'approved' | 'ready' | 'rejected' | 'paused' | 'cancelled' | 'expired' | 'other';
export type MonoDebitStatus = 'pending' | 'processing' | 'successful' | 'failed';
export type MonoAngazaStatus = 'waiting' | 'recorded' | 'existing' | 'unlocked' | 'failed';

export interface MonoStatus {
	connected: boolean;
	/** test: Mono's sandbox key; live: real money. */
	mode: 'test' | 'live' | null;
	webhookReady?: boolean;
	webhookUrl?: string;
	/** Instalments due on Angaza are debited by themselves (once a day, from 08:00). */
	autoDebit: boolean;
	/** Debits brought in from other Mono apps are sent to Angaza (else only checked against it). */
	postImported?: boolean;
	updatedByName: string | null;
	updatedAt: string | null;
	lastRunAt: string | null;
	lastRunSummary: string | null;
	/** Bringing in everything on Mono (every app's mandates and debits): hourly for the last days, or Import. */
	lastSyncAt?: string | null;
	lastSyncSummary?: string | null;
	lastSyncError?: string | null;
	syncing?: boolean;
	/** The Mono apps the CRM reads mandates and debits from. */
	apps?: string[];
}
export interface MonoSyncJob {
	from: string;
	to: string;
	startedAt: string;
	done: boolean;
	error: string | null;
	summary: string | null;
	finishedAt: string | null;
}
export interface MonoMandate {
	id: string;
	/** null: brought in from Mono and not matched to an Angaza account yet. */
	angazaAccountQid: string | null;
	angazaAccountNumber: string | null;
	customerName: string | null;
	customerPhone: string | null;
	customerEmail: string | null;
	/** crm: set up from the CRM; mono: brought in from Mono (another app, or Mono's dashboard). */
	source: 'crm' | 'mono';
	/** The Mono app it lives under (CRM, BNPL EMANDATE, Mono Sweep…). */
	monoApp: string | null;
	matchedBy: 'meta' | 'name' | 'manual' | null;
	matchNote: string | null;
	debitType: string | null;
	mandateType: string | null;
	syncedAt: string | null;
	monoMandateId: string | null;
	reference: string;
	status: MonoMandateStatus;
	/** The link the customer opens to approve the mandate. */
	monoUrl: string | null;
	accountNumber: string | null;
	bankCode: string | null;
	bankName: string | null;
	accountName: string | null;
	/** The most to collect over the mandate. */
	totalAmount: number | null;
	startDate: string | null;
	endDate: string | null;
	message: string | null;
	createdByName: string | null;
	createdAt: string;
	readyAt: string | null;
	collected: number;
	inFlight: number;
	lastDebitAt: string | null;
}
export interface MonoDebit {
	id: string;
	mandateId: string;
	reference: string;
	amount: number;
	status: MonoDebitStatus;
	message: string | null;
	/** auto: an instalment due on Angaza; manual: Debit now; import: brought in from Mono. */
	kind: 'auto' | 'manual' | 'import';
	dueFor: string | null;
	attempt: number;
	requestedByName: string | null;
	requestedAt: string;
	settledAt: string | null;
	paidAt: string | null;
	angazaStatus: MonoAngazaStatus;
	angazaPaymentQid: string | null;
	angazaError: string | null;
	recordedAt: string | null;
	angazaAccountQid: string | null;
	angazaAccountNumber: string | null;
	customerName: string | null;
	bankName: string | null;
	accountNumber: string | null;
	accountName?: string | null;
	monoApp?: string | null;
	matchedBy?: 'meta' | 'name' | 'manual' | null;
	matchNote?: string | null;
	source?: 'crm' | 'mono';
}
/** Payments (successful debits) seen like Paystack's. */
export type MonoPaymentView = 'payments' | 'synced' | 'unlocked' | 'waiting' | 'unmatched' | 'failed' | 'debitFailed';
export type MonoViewCounts = Record<MonoPaymentView, number> & Record<`${MonoPaymentView}Amount`, number>;
export interface MonoAngazaAccount {
	qid: string;
	number: string | null;
	status: string | null;
	name: string | null;
	phone: string | null;
	fullPrice: number | null;
	totalPaid: number;
	left: number | null;
	dueDate: string | null;
	perPeriod: number | null;
	periodDays: number | null;
}
export interface MonoMandateInput {
	angazaAccount: string;
	accountNumber: string;
	bankCode: string;
	bankName?: string;
	bvn: string;
	email?: string;
	totalAmount?: number;
	startDate?: string;
	endDate?: string;
}

const TAG = 'Mono' as const;
const clean = (p: object) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== ''));
export const monoApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (b) => ({
		getMonoStatus: b.query<{ data: MonoStatus }, void>({ query: () => '/api/v1/mono/status', providesTags: [TAG] }),
		setMonoAutoDebit: b.mutation<{ data: MonoStatus }, boolean>({
			query: (autoDebit) => ({ url: '/api/v1/mono/status', method: 'PUT', body: { autoDebit } }),
			invalidatesTags: [TAG],
		}),
		setMonoPostImported: b.mutation<{ data: MonoStatus }, boolean>({
			query: (postImported) => ({ url: '/api/v1/mono/status', method: 'PUT', body: { postImported } }),
			invalidatesTags: [TAG],
		}),
		runMonoDue: b.mutation<{ data: { summary?: string; skipped?: string } }, void>({
			query: () => ({ url: '/api/v1/mono/run-due', method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		getMonoBanks: b.query<{ data: { code: string; name: string }[] }, void>({ query: () => '/api/v1/mono/banks', keepUnusedDataFor: 3600 }),
		getMonoAngazaAccount: b.query<{ data: MonoAngazaAccount }, string>({ query: (account) => `/api/v1/mono/angaza/${encodeURIComponent(account)}` }),
		getMonoMandates: b.query<
			{ data: MonoMandate[]; meta: { total: number; page: number; limit: number; byStatus: { status: MonoMandateStatus; n: number }[] } },
			{ search?: string; status?: MonoMandateStatus | 'live' | 'unmatched'; page: number; limit: number }
		>({
			query: (p) => ({ url: '/api/v1/mono/mandates', params: clean(p) }),
			providesTags: [TAG],
		}),
		setUpMonoMandate: b.mutation<{ data: MonoMandate }, MonoMandateInput>({
			query: (body) => ({ url: '/api/v1/mono/mandates', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		debitMonoMandate: b.mutation<{ data: MonoDebit }, { id: string; amount: number }>({
			query: ({ id, amount }) => ({ url: `/api/v1/mono/mandates/${id}/debit`, method: 'POST', body: { amount } }),
			invalidatesTags: [TAG],
		}),
		getMonoDebits: b.query<
			{ data: MonoDebit[]; meta: { total: number; amount?: number; collected: number; page: number; limit: number; byView?: MonoViewCounts } },
			{
				mandateId?: string;
				status?: MonoDebitStatus;
				angaza?: MonoAngazaStatus | 'attention';
				view?: MonoPaymentView;
				search?: string;
				from?: string;
				to?: string;
				app?: string;
				page: number;
				limit: number;
			}
		>({
			query: (p) => ({ url: '/api/v1/mono/debits', params: clean(p) }),
			providesTags: [TAG],
		}),
		getMonoSync: b.query<{ data: MonoSyncJob | null }, void>({ query: () => '/api/v1/mono/sync' }),
		startMonoSync: b.mutation<{ data: MonoSyncJob }, { from?: string; to?: string } | void>({
			query: (body) => ({ url: '/api/v1/mono/sync', method: 'POST', body: body ?? {} }),
		}),
		/** Match a mandate brought in from Mono to an Angaza account (AC… or number); its waiting debits go there. */
		linkMonoMandate: b.mutation<{ data: MonoMandate & { retried: number } }, { id: string; account: string }>({
			query: ({ id, account }) => ({ url: `/api/v1/mono/mandates/${id}/link`, method: 'PUT', body: { account } }),
			invalidatesTags: [TAG],
		}),
		recordMonoDebits: b.mutation<{ data: unknown[] }, string[] | void>({
			query: (ids) => ({ url: '/api/v1/mono/debits/record', method: 'POST', body: ids && ids.length ? { ids } : {} }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const {
	useGetMonoStatusQuery,
	useSetMonoAutoDebitMutation,
	useSetMonoPostImportedMutation,
	useRunMonoDueMutation,
	useGetMonoBanksQuery,
	useLazyGetMonoAngazaAccountQuery,
	useGetMonoMandatesQuery,
	useSetUpMonoMandateMutation,
	useDebitMonoMandateMutation,
	useGetMonoDebitsQuery,
	useRecordMonoDebitsMutation,
	useGetMonoSyncQuery,
	useStartMonoSyncMutation,
	useLinkMonoMandateMutation,
} = monoApi;
