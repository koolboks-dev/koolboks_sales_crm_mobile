import { baseApi } from './baseApi';

// Credit (API: /api/v1/credit). Credit's own dashboard: Sales Support reviews,
// the KoolSpace credit queue and decisions, sales orders and registrations
// waiting, and Paystack. A block is null when the person can't open its page.

export interface CreditProspectWaiting {
	id: string;
	customerName: string;
	status: string;
	statusLabel: string;
	source: 'crm' | 'koolspace';
	since: string | null;
	agentName: string | null;
	officerName: string | null;
}

export interface CreditSalesSupport {
	waiting: number;
	toReview: number;
	inReview: number;
	documentsVerified: number;
	withAgent: number;
	oldestWaitingSince: string | null;
	reviewed: number;
	reviewedBefore: number;
	approved: number;
	approvedBefore: number;
	rejected: number;
	rejectedBefore: number;
	sentBack: number;
	sentBackBefore: number;
	submitted: number;
	submittedBefore: number;
	approvalRate: number | null;
	approvalRateBefore: number | null;
	turnaroundHours: number | null;
	turnaroundHoursBefore: number | null;
	oldest: CreditProspectWaiting[];
}

export interface CreditDealWaiting {
	id: string;
	code: string;
	customerName: string;
	orderType: string;
	since: string | null;
	dueAt: string | null;
	late: boolean;
	agentName: string | null;
}

export type CreditQueueStage = 'credit' | 'sales_order' | 'freezer_registration' | 'stock_registration';

export interface CreditQueue {
	stage: CreditQueueStage;
	label: string;
	href: string;
	waiting: number;
	atRisk: number;
	breached: number;
	oldestWaitingSince: string | null;
	oldest: CreditDealWaiting[];
}

export interface CreditKoolspace extends CreditQueue {
	approved: number;
	approvedBefore: number;
	rejected: number;
	rejectedBefore: number;
	decided: number;
	decidedBefore: number;
	decidedLate: number;
	approvalRate: number | null;
	decideHours: number | null;
	decideHoursBefore: number | null;
}

export interface CreditPaystack {
	collected: number;
	collectedBefore: number;
	payments: number;
	paymentsBefore: number;
	toMatch: number;
	toMatchAmount: number;
	failed: number;
}

export interface CreditDailyPoint {
	date: string;
	reviewsApproved: number;
	reviewsRejected: number;
	reviewsSentBack: number;
	koolspaceApproved: number;
	koolspaceRejected: number;
	collected: number;
}

export interface CreditDashboardData {
	days: 7 | 30 | 90;
	salesSupport: CreditSalesSupport | null;
	koolspace: CreditKoolspace | null;
	salesOrders: CreditQueue | null;
	registrations: { freezer: CreditQueue; stock: CreditQueue } | null;
	paystack: CreditPaystack | null;
	/** Credit assessment (its module, view): theirs, or everyone's with See all assessments. */
	assessments: import('./creditAssessmentsApi').AssessmentFigures | null;
	charts: {
		daily: CreditDailyPoint[];
		queue: { key: string; label: string; href: string; waiting: number }[];
		outcomes: { key: string; label: string; count: number }[];
	};
}

export const creditApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getCreditDashboard: builder.query<{ data: CreditDashboardData }, { days: 7 | 30 | 90 }>({
			query: ({ days }) => `api/v1/credit/dashboard?days=${days}`,
			providesTags: [{ type: 'Prospects', id: 'CREDIT_DASHBOARD' }, { type: 'KoolSpace', id: 'CREDIT_DASHBOARD' }, { type: 'CreditAssessments', id: 'FIGURES' }],
		}),
	}),
});

export const { useGetCreditDashboardQuery } = creditApi;
