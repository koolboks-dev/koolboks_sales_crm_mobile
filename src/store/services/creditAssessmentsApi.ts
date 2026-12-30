import { baseApi } from './baseApi';

// Credit → Credit assessment (API: /api/v1/credit-assessments): a customer's
// credit check before approval, in four steps (CRC, First Central, Zee Africa,
// Periculum), the calls to the customer and their guarantor (10 before either
// is "not reachable"), the decision and the customer's rating.

export type AssessmentStatus = 'in_progress' | 'awaiting_approval' | 'approved' | 'rejected';
export type Provider = 'crc' | 'first_central' | 'zeeh' | 'periculum';
export type CheckOutcome = 'clear' | 'risk' | 'no_record' | 'match' | 'mismatch';
export type CallParty = 'customer' | 'guarantor';
export type CallOutcome = 'answered' | 'no_answer' | 'busy' | 'switched_off' | 'wrong_number' | 'call_back';

export const STATUS_LABEL: Record<AssessmentStatus, string> = { in_progress: 'In progress', awaiting_approval: 'Awaiting approval', approved: 'Approved', rejected: 'Rejected' };
export const OUTCOME_LABEL: Record<CheckOutcome, string> = { clear: 'Clear', risk: 'Risk found', no_record: 'No record', match: 'BVN matches', mismatch: "BVN doesn't match" };
export const CALL_OUTCOME_LABEL: Record<CallOutcome, string> = {
	answered: 'Answered',
	no_answer: 'No answer',
	busy: 'Busy',
	switched_off: 'Switched off',
	wrong_number: 'Wrong number',
	call_back: 'Asked to call back',
};

export interface Assessment {
	id: string;
	number: string;
	prospectId: string | null;
	customerName: string;
	customerPhone: string;
	bvn: string | null;
	nin: string | null;
	guarantorName: string | null;
	guarantorPhone: string | null;
	guarantorRelationship: string | null;
	consentAt: string | null;
	consentByName: string | null;
	status: AssessmentStatus;
	statusLabel: string;
	decisionReason: string | null;
	decidedByName: string | null;
	decidedAt: string | null;
	/** A decision waiting for an admin's approval (awaiting_approval), or the last one sent back. */
	proposedDecision: 'approved' | 'rejected' | null;
	proposedReason: string | null;
	proposedById: string | null;
	proposedByName: string | null;
	proposedAt: string | null;
	approvedByName: string | null;
	approvedAt: string | null;
	/** The admin's note: why it was sent back, or a note on approving. */
	reviewNote: string | null;
	customerUnreachableAt: string | null;
	guarantorUnreachableAt: string | null;
	guarantorVerifiedAt: string | null;
	rating: number | null;
	feedback: string | null;
	ratedAt: string | null;
	officerId: string;
	officerName: string | null;
	createdAt: string;
	updatedAt: string;
	customerCalls?: number;
	guarantorCalls?: number;
	stepsDone?: number;
	/** On the list: earlier assessments of the same person (phone, BVN or NIN), and how many were rejected. */
	seenBefore?: number;
	rejectedBefore?: number;
}

/** An earlier assessment of the same person (phone, BVN, NIN or their prospect's email). */
export interface PreviousAssessment {
	id: string;
	number: string;
	customerName: string;
	status: AssessmentStatus;
	statusLabel: string;
	decisionReason: string | null;
	decidedByName: string | null;
	decidedAt: string | null;
	officerName: string | null;
	createdAt: string;
	matchedOn: ('phone' | 'BVN' | 'NIN' | 'email' | 'prospect')[];
	/** Theirs, or See all assessments: it opens. Otherwise they're only warned. */
	canOpen: boolean;
}

export interface CheckSummary {
	fullName?: string | null;
	dateOfBirth?: string | null;
	phone?: string | null;
	loans?: number;
	activeLoans?: number;
	closedLoans?: number;
	performingLoans?: number;
	delinquentLoans?: number;
	lenders?: number;
	borrowed?: number;
	outstanding?: number;
	overdue?: number;
	highestLoan?: number;
	lastReported?: string | null;
	reportNumber?: string | null;
	nameMatch?: boolean | null;
	phoneMatch?: boolean | null;
	/** Zee Africa's step: the two credit scores. */
	crcScore?: number | null;
	crcRating?: string | null;
	crcReasons?: string | null;
	firstCentralScore?: number | null;
	firstCentralRating?: string | null;
}

export interface Check {
	id: string;
	provider: Provider;
	providerName: string;
	source: 'api' | 'manual' | 'reused';
	via: Via | null;
	status: 'done' | 'failed';
	outcome: CheckOutcome | null;
	score: number | null;
	summary: CheckSummary;
	reportUrl: string | null;
	note: string | null;
	error: string | null;
	ranByName: string | null;
	ranAt: string;
}

export interface Call {
	id: string;
	party: CallParty;
	phone: string | null;
	outcome: CallOutcome;
	outcomeLabel: string;
	note: string | null;
	calledByName: string | null;
	calledAt: string;
}

export type Via = 'direct' | 'zeeh' | 'periculum';
export const VIA_LABEL: Record<Via, string> = { direct: 'Connected directly', zeeh: 'Connected via Zee Africa', periculum: 'Connected via Periculum' };

export interface ProviderStatus {
	provider: Provider;
	name: string;
	connected: boolean;
	/** The connection the step uses now (the first one with its keys in Render). */
	via: Via | null;
	/** Every connection the step can use, best first, with the Render keys each needs. */
	options: { via: Via; keys: string[] }[];
	keys: string[];
	about: string;
}

export interface AssessmentDetail extends Assessment {
	steps: { provider: Provider; name: string; latest: Check | null; history: Check[] }[];
	calls: { customer: Call[]; guarantor: Call[] };
	/** Earlier assessments of the same person. */
	previous: PreviousAssessment[];
	minCalls: number;
	providers: ProviderStatus[];
	canEdit: boolean;
	canDelete: boolean;
	/** An admin of the module (See all assessments): decides at once and approves others' decisions. */
	canApprove: boolean;
}

export interface AssessmentList {
	data: Assessment[];
	total: number;
	page: number;
	limit: number;
	counts: Record<AssessmentStatus, number>;
	seeAll: boolean;
	canCreate: boolean;
	canEdit: boolean;
	canDelete: boolean;
}

export interface AssessmentFigures {
	days: number;
	inProgress: number;
	awaitingApproval: number;
	started: number;
	approved: number;
	rejected: number;
	approvalRate: number | null;
	guarantorsWaiting: number;
	unreachable: number;
	awaitingConsent: number;
	averageRating: number | null;
	ratings: number;
	calls: number;
	callsAnswered: number;
	checks: { provider: Provider; name: string; total: number; clear: number; risk: number; noRecord: number }[];
}

export interface NewAssessment {
	prospectId?: string;
	customerName?: string;
	customerPhone?: string;
	bvn?: string;
	nin?: string;
	guarantorName?: string;
	guarantorPhone?: string;
	guarantorRelationship?: string;
}

export interface ManualCheck {
	outcome: CheckOutcome;
	score?: number;
	loans?: number;
	activeLoans?: number;
	delinquentLoans?: number;
	lenders?: number;
	outstanding?: number;
	overdue?: number;
	reportUrl?: string;
	note?: string;
}

const TAG = 'CreditAssessments' as const;
const LIST = { type: TAG, id: 'LIST' } as const;
const FIGURES = { type: TAG, id: 'FIGURES' } as const;
const qs = (o: Record<string, unknown>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

export const creditAssessmentsApi = baseApi.injectEndpoints({
	endpoints: (build) => ({
		getCreditAssessments: build.query<AssessmentList, { status?: AssessmentStatus; search?: string; page?: number; limit?: number }>({
			query: (f) => `api/v1/credit-assessments${qs(f)}`,
			providesTags: [LIST],
		}),
		getCreditAssessment: build.query<AssessmentDetail, string>({
			query: (id) => `api/v1/credit-assessments/${id}`,
			transformResponse: (r: { data: AssessmentDetail }) => r.data,
			providesTags: (_r, _e, id) => [{ type: TAG, id }],
		}),
		getCreditAssessmentFigures: build.query<AssessmentFigures, { days: number }>({
			query: ({ days }) => `api/v1/credit-assessments/figures?days=${days}`,
			transformResponse: (r: { data: AssessmentFigures }) => r.data,
			providesTags: [FIGURES],
		}),
		getCreditPrevious: build.query<PreviousAssessment[], { phone?: string; bvn?: string; nin?: string; prospectId?: string }>({
			query: (f) => `api/v1/credit-assessments/previous${qs(f)}`,
			transformResponse: (r: { data: PreviousAssessment[] }) => r.data,
		}),
		getCreditProviders: build.query<ProviderStatus[], void>({
			query: () => 'api/v1/credit-assessments/providers',
			transformResponse: (r: { data: ProviderStatus[] }) => r.data,
		}),
		getCreditProspectOptions: build.query<{ id: string; name: string; phone: string; status: string; openAssessment: string | null }[], string>({
			query: (search) => `api/v1/credit-assessments/prospect-options${qs({ search })}`,
			transformResponse: (r: { data: { id: string; name: string; phone: string; status: string; openAssessment: string | null }[] }) => r.data,
		}),
		createCreditAssessment: build.mutation<Assessment, NewAssessment>({
			query: (body) => ({ url: 'api/v1/credit-assessments', method: 'POST', body }),
			transformResponse: (r: { data: Assessment }) => r.data,
			invalidatesTags: [LIST, FIGURES],
		}),
		updateCreditAssessment: build.mutation<Assessment, { id: string } & Partial<NewAssessment> & { rating?: number; feedback?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/credit-assessments/${id}`, method: 'PATCH', body }),
			invalidatesTags: (_r, _e, { id }) => [{ type: TAG, id }, LIST, FIGURES],
		}),
		recordCreditConsent: build.mutation<Assessment, string>({
			query: (id) => ({ url: `api/v1/credit-assessments/${id}/consent`, method: 'POST' }),
			invalidatesTags: (_r, _e, id) => [{ type: TAG, id }, LIST, FIGURES],
		}),
		runCreditCheck: build.mutation<Check, { id: string; provider: Provider; fresh?: boolean }>({
			query: ({ id, provider, fresh }) => ({ url: `api/v1/credit-assessments/${id}/checks/${provider}/run`, method: 'POST', body: { fresh } }),
			transformResponse: (r: { data: Check }) => r.data,
			invalidatesTags: (_r, _e, { id }) => [{ type: TAG, id }, LIST, FIGURES],
		}),
		enterCreditCheck: build.mutation<Check, { id: string; provider: Provider } & ManualCheck>({
			query: ({ id, provider, ...body }) => ({ url: `api/v1/credit-assessments/${id}/checks/${provider}/manual`, method: 'POST', body }),
			transformResponse: (r: { data: Check }) => r.data,
			invalidatesTags: (_r, _e, { id }) => [{ type: TAG, id }, LIST, FIGURES],
		}),
		logCreditCall: build.mutation<{ call: Call; calls: number }, { id: string; party: CallParty; outcome: CallOutcome; note?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/credit-assessments/${id}/calls`, method: 'POST', body }),
			transformResponse: (r: { data: { call: Call; calls: number } }) => r.data,
			invalidatesTags: (_r, _e, { id }) => [{ type: TAG, id }, LIST, FIGURES],
		}),
		markCreditUnreachable: build.mutation<Assessment, { id: string; party: CallParty }>({
			query: ({ id, party }) => ({ url: `api/v1/credit-assessments/${id}/unreachable`, method: 'POST', body: { party } }),
			invalidatesTags: (_r, _e, { id }) => [{ type: TAG, id }, LIST, FIGURES],
		}),
		decideCreditAssessment: build.mutation<{ data: Assessment; pending: boolean }, { id: string; decision: 'approved' | 'rejected'; reason: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/credit-assessments/${id}/decision`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [{ type: TAG, id }, LIST, FIGURES],
		}),
		reviewCreditDecision: build.mutation<Assessment, { id: string; approve: boolean; note?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/credit-assessments/${id}/approval`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [{ type: TAG, id }, LIST, FIGURES],
		}),
		deleteCreditAssessment: build.mutation<{ id: string }, string>({
			query: (id) => ({ url: `api/v1/credit-assessments/${id}`, method: 'DELETE' }),
			invalidatesTags: [LIST, FIGURES],
		}),
	}),
});

export const {
	useGetCreditAssessmentsQuery,
	useGetCreditAssessmentQuery,
	useGetCreditAssessmentFiguresQuery,
	useGetCreditProvidersQuery,
	useGetCreditPreviousQuery,
	useGetCreditProspectOptionsQuery,
	useCreateCreditAssessmentMutation,
	useUpdateCreditAssessmentMutation,
	useRecordCreditConsentMutation,
	useRunCreditCheckMutation,
	useEnterCreditCheckMutation,
	useLogCreditCallMutation,
	useMarkCreditUnreachableMutation,
	useDecideCreditAssessmentMutation,
	useReviewCreditDecisionMutation,
	useDeleteCreditAssessmentMutation,
} = creditAssessmentsApi;
