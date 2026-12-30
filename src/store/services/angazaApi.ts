import { baseApi } from './baseApi';

// Angaza (PAYG) accounts behind the CRM's Angaza IDs: /api/v1/angaza (modules/angaza in the API).

export interface AngazaAccount {
	/** null: an Angaza prospect (PP…) with no account yet. */
	account: {
		qid: string;
		number: number | null;
		status: string | null;
		billingModel: string | null;
		currency: string | null;
		fullPrice: number | null;
		totalPaid: number;
		paidPercent: number | null;
		downPayment: number | null;
		paymentPerPeriod: number | null;
		periodDays: number | null;
		installments: number | null;
		nextDue: string | null;
		registeredAt: string | null;
		latestPaymentAt: string | null;
		daysDisabled: number | null;
		repaymentRisk: number | null;
		isTesting: boolean;
		location: { lat: number; lng: number; source: string | null; at: string | null } | null;
	} | null;
	client: { qid: string; name: string | null; primaryPhone: string | null; phones: string[]; photo: string | null; externalRef: string | null; answers: { name: string; value: string; type: string | null }[] } | null;
	product: { pricingGroup: string | null; pricingGroupQid: string | null; unitNumber: number | null };
	agent: { qid: string | null; name: string | null; phone: string | null } | null;
	payments: { qid: string; amount: number | null; currency: string | null; date: string | null; phone: string | null; reversed: boolean; transaction: string | null; recorder: string | null }[];
	paymentsTotal: number;
	/** For a prospect ID (PP…): where it stands on Angaza (e.g. REJECTED, APPROVED). */
	prospect?: { qid: string; status: string | null; submittedAt: string | null };
	fetchedAt: string;
}

/** For "Create on Angaza" (Sales Support): Angaza's agents and pricing groups. */
export interface AngazaProspectOptions {
	agents: { qid: string; name: string; phone: string | null; role: string | null; angazaRole: string | null; businessUnit: string | null }[];
	pricingGroups: { qid: string; name: string; requiresApproval: boolean }[];
}

export const angazaApi = baseApi.injectEndpoints({
	endpoints: (build) => ({
		// phone: for a prospect (PP…) Angaza hasn't linked an account to, the customer's account by their phone.
		getAngazaAccount: build.query<{ data: AngazaAccount }, { id: string; phone?: string }>({
			query: ({ id, phone }) => ({ url: `/api/v1/angaza/accounts/${encodeURIComponent(id)}`, params: phone ? { phone } : undefined }),
			keepUnusedDataFor: 120,
		}),
		getAngazaProspectOptions: build.query<{ data: AngazaProspectOptions }, void>({
			query: () => '/api/v1/angaza/prospect-options',
			keepUnusedDataFor: 600,
		}),
	}),
});

export const { useGetAngazaAccountQuery, useGetAngazaProspectOptionsQuery } = angazaApi;
