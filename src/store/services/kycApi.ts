import { baseApi } from './baseApi';

// Customer KYC (API: /api/v1/kyc). Every assessment is a permanent record and
// every decision on it is kept. Nothing is invented: a figure nobody recorded
// comes back null and the pages say "no data".

const TAG = 'KYC' as const;

export type KycStatus = 'pending' | 'passed' | 'failed' | 'requires_update';
export type CustomerRating = 'A+' | 'A' | 'B' | 'C' | 'D';
export const KYC_STATUS_LABEL: Record<KycStatus, string> = { pending: 'Pending', passed: 'Passed', failed: 'Failed', requires_update: 'Needs an update' };
export const RATINGS: CustomerRating[] = ['A+', 'A', 'B', 'C', 'D'];

export interface KycDocument {
	id?: string;
	name: string;
	type: string;
	url: string;
	uploadedAt?: string;
	size?: string;
	verified?: boolean;
}

export interface SignedAgreementInfo {
	signed: boolean;
	signedAt?: string | null;
	signatoryName?: string;
	documentRef?: string;
	agreementUrl?: string;
}

export interface FreezerLocation {
	lat: number;
	lng: number;
	address?: string | null;
	city?: string | null;
	state?: string | null;
	verified?: boolean;
	googleMapsUrl?: string;
}

export interface KycDecision {
	id: string;
	assessmentId: string;
	status: KycStatus;
	reason: string | null;
	decidedById: string;
	decidedByName: string;
	decidedAt: string;
}

export interface KycAssessment {
	id: string;
	assessmentNumber: string;
	customerId: string;
	customerName: string;
	customerCode: string | null;
	customerPhone: string | null;
	customerEmail: string | null;
	customerAddress: string | null;
	customerState: string | null;
	customerCity: string | null;
	status: KycStatus;
	decisionReason: string | null;
	officerId: string;
	officerName: string;
	officerEmail: string | null;
	assessedAt: string;
	decidedByName: string | null;
	decidedAt: string | null;
	repaymentRate: number | null;
	totalExpectedRepayments: number | null;
	totalPaidRepayments: number | null;
	customerRating: CustomerRating | null;
	doorOpeningsPerDay: number | null;
	freezerLocation: FreezerLocation | null;
	freezerSerialNumber: string | null;
	freezerModel: string | null;
	documents: KycDocument[];
	signedAgreement: SignedAgreementInfo | null;
	hasSignedAgreement: boolean;
	riskScore: number | null;
	employmentStatus: string | null;
	monthlyIncome: number | null;
	residentialStatus: string | null;
	guarantorName: string | null;
	guarantorPhone: string | null;
	guarantorVerified: boolean;
	bvnNinVerified: boolean;
	notes: string | null;
	createdAt: string;
	updatedAt?: string;
	decisions?: KycDecision[];
}

export interface KycDashboardData {
	totalAssessments: number;
	passedCount: number;
	failedCount: number;
	pendingCount: number;
	requiresUpdateCount: number;
	approvalRate: number | null;
	avgRepaymentRate: number | null;
	signedAgreementsCount: number;
	ratingsDistribution: Record<CustomerRating, number>;
	recentAssessments: KycAssessment[];
}

export interface KycPage {
	items: KycAssessment[];
	total: number;
	page: number;
	limit: number;
	totalPages: number;
}

export interface CustomerDashboardData {
	customer: {
		id: string;
		code: string | null;
		name: string;
		phone: string | null;
		email: string | null;
		address: string | null;
		state: string | null;
		city: string | null;
		lga: string | null;
		lat: number | null;
		lng: number | null;
		categoryName: string | null;
		regionName: string | null;
		businessUnitName: string | null;
		leadStatusName: string | null;
		assignedAgentName: string | null;
		addedOn: string | null;
		isActive: boolean | null;
		notes: string | null;
	};
	repayments: {
		/** From Finance's sales to the customer; null when Finance hasn't recorded one. */
		expectedTotal: number | null;
		totalPaid: number;
		outstanding: number | null;
		repaymentRate: number | null;
		customerRating: CustomerRating | null;
		items: { id: string; amount: number; paidOn: string; reference: string | null; note: string | null }[];
	};
	/** Only when a freezer device has reported (none yet). */
	iotTelemetry: {
		serialNumber: string;
		model: string | null;
		status: string | null;
		doorOpeningsToday: number | null;
		doorOpeningsWeeklyAvg: number | null;
		avgOpenDurationSecs: number | null;
		currentTempCelsius: number | null;
		batterySocPercent: number | null;
		solarWatts: number | null;
		lastTelemetryAt: string | null;
	} | null;
	freezerLocation: FreezerLocation | null;
	kyc: { currentStatus: KycStatus | null; latestAssessment: KycAssessment | null; history: KycAssessment[]; totalAssessments: number };
	signedAgreement: SignedAgreementInfo | null;
}

export interface KycCustomerOption {
	id: string;
	name: string;
	code: string | null;
	phone: string | null;
	city: string | null;
	state: string | null;
	kycStatus: KycStatus | null;
	lastAssessedAt: string | null;
	assessments: number;
}

export interface CreateAssessmentPayload {
	customerId: string;
	status?: KycStatus;
	decisionReason?: string;
	employmentStatus?: string;
	monthlyIncome?: number;
	residentialStatus?: string;
	guarantorName?: string;
	guarantorPhone?: string;
	guarantorVerified?: boolean;
	bvnNinVerified?: boolean;
	freezerSerialNumber?: string;
	freezerModel?: string;
	documents?: KycDocument[];
	signedAgreement?: SignedAgreementInfo;
	notes?: string;
}

export const kycApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (builder) => ({
		getKycDashboard: builder.query<{ data: KycDashboardData }, void>({
			query: () => '/api/v1/kyc/dashboard',
			providesTags: [TAG],
		}),
		getKycAssessments: builder.query<{ data: KycPage }, { search?: string; status?: string; rating?: string; page?: number; limit?: number }>({
			query: (params) => ({ url: '/api/v1/kyc/assessments', params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')) }),
			providesTags: [TAG],
		}),
		getKycAssessmentById: builder.query<{ data: KycAssessment }, string>({
			query: (id) => `/api/v1/kyc/assessments/${id}`,
			providesTags: [TAG],
		}),
		createKycAssessment: builder.mutation<{ data: KycAssessment }, CreateAssessmentPayload>({
			query: (body) => ({ url: '/api/v1/kyc/assessments', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateKycAssessment: builder.mutation<{ data: KycAssessment }, { id: string; status?: KycStatus; decisionReason?: string | null; notes?: string; documents?: KycDocument[]; signedAgreement?: SignedAgreementInfo }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/kyc/assessments/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		getCustomerKycHistory: builder.query<{ data: KycAssessment[] }, string>({
			query: (customerId) => `/api/v1/kyc/customers/${customerId}/history`,
			providesTags: [TAG],
		}),
		getCustomerDashboard: builder.query<{ data: CustomerDashboardData }, string>({
			query: (customerId) => `/api/v1/kyc/customers/${customerId}/dashboard`,
			providesTags: [TAG],
		}),
		getKycCustomerOptions: builder.query<{ data: KycCustomerOption[] }, { search?: string; limit?: number }>({
			query: (params) => ({ url: '/api/v1/kyc/customer-options', params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')) }),
			providesTags: [TAG],
		}),
		/** The KYC report as CSV text (downloaded with the login, not opened as a bare link). */
		exportKycReport: builder.mutation<string, { status?: string; from?: string; to?: string }>({
			query: (params) => ({ url: '/api/v1/kyc/reports/export', params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')), responseHandler: 'text' }),
		}),
	}),
});

export const {
	useGetKycDashboardQuery,
	useGetKycAssessmentsQuery,
	useGetKycAssessmentByIdQuery,
	useCreateKycAssessmentMutation,
	useUpdateKycAssessmentMutation,
	useGetCustomerKycHistoryQuery,
	useGetCustomerDashboardQuery,
	useGetKycCustomerOptionsQuery,
	useExportKycReportMutation,
} = kycApi;
