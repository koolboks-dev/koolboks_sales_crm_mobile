import { baseApi } from './baseApi';
import type { PositionCode } from './staffApi';

// Movement float (API: /api/v1/float, TODO Phase 6).

export interface FloatAllocation {
	id: string;
	staff: { id: string; name: string; position: PositionCode; positionLabel: string };
	region: { id: string; name: string } | null;
	businessUnit: { id: string; name: string } | null;
	amount: number;
	spent: number;
	remaining: number;
	overspent: boolean;
	expenseCount: number;
	periodStart: string;
	periodEnd: string;
	note: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface FloatExpense {
	id: string;
	allocationId: string;
	staff: { id: string; name: string; position: PositionCode };
	amount: number;
	date: string;
	description: string;
	receiptUrl: string | null;
	loggedBy: { id: string; name: string };
	voided: boolean;
	voidedAt: string | null;
	voidReason: string | null;
	createdAt: string;
}

export interface MyFloat {
	date: string;
	current: FloatAllocation | null;
	next: FloatAllocation | null;
	expenses: FloatExpense[];
}

export type FloatGroupBy = 'person' | 'businessUnit' | 'region';

export interface FloatReportRow {
	id: string | null;
	name: string;
	detail: string | null;
	allocated: number;
	spent: number;
	remaining: number;
	verifiedVisits: number;
	visits: number;
	floats: number;
	people: number;
	costPerVerifiedVisit: number | null;
	usedPct: number | null;
}

export interface FloatReport {
	from: string;
	to: string;
	groupBy: FloatGroupBy;
	totals: {
		allocated: number;
		spent: number;
		remaining: number;
		verifiedVisits: number;
		visits: number;
		floats: number;
		costPerVerifiedVisit: number | null;
	};
	data: FloatReportRow[];
	truncated: boolean;
}

export type DailyFloatClaimStatus =
	/** With the line manager. */
	| 'pending_buh'
	/** With the final approver. */
	| 'pending_nsm'
	| 'pending_reconcile'
	| 'approved_for_payment'
	| 'paid'
	| 'rejected';

/** The step the signed-in person may take on a claim. */
export type DailyFloatStep = 'buh_approve' | 'nsm_approve' | 'reconcile' | 'pay';

/** Sales' rate and approvers. missing: default names with no matching account. people: for a Super Admin's pickers. */
export interface FloatSettings {
	ratePerKm: number;
	finalApprovers: { id: string; name: string }[];
	reconcilers: { id: string; name: string }[];
	missing: string[];
	approver: boolean;
	people?: { id: string; name: string; email?: string | null }[];
}

export interface LocationVisited {
	id?: string;
	type?: string;
	title?: string;
	address?: string | null;
	time?: string;
	lat?: number | null;
	lng?: number | null;
	hasGps?: boolean;
	legDistanceKm?: number;
}

export interface DailyFloatClaim {
	id: string;
	staff: {
		id: string;
		name: string;
		email?: string;
		position: PositionCode;
		positionLabel: string;
	};
	region: { id: string; name: string } | null;
	businessUnit: { id: string; name: string } | null;
	claimDate: string;
	kilometers: number;
	ratePerKm: number;
	calculatedAmount: number;
	claimedAmount: number;
	locationsVisited: LocationVisited[];
	visitCount: number;
	bankDetails: {
		accountNumber?: string | null;
		accountName?: string | null;
		bankName?: string | null;
	};
	receiptUrl?: string | null;
	requisitionUrl?: string | null;
	notes?: string | null;
	status: DailyFloatClaimStatus;
	waitingFor?: string[];
	myStep?: DailyFloatStep | null;
	approvals: {
		buh?: { id: string; name: string; at: string; notes?: string } | null;
		rsm?: { id: string; name: string; at: string; notes?: string } | null;
		nsm?: { id: string; name: string; at: string; notes?: string } | null;
		reconciliation?: { id: string; name: string; at: string; notes?: string } | null;
		payment?: { paidBy: string; paidByName?: string; at: string; ref?: string } | null;
		rejection?: { rejectedBy: string; at: string; reason: string } | null;
	};
	createdAt: string;
	updatedAt: string;
}

export interface DailyFloatCalculation {
	staffId: string;
	staffName: string;
	position: PositionCode;
	isTelesales: boolean;
	eligible: boolean;
	date: string;
	ratePerKm: number;
	kilometers: number;
	calculatedAmount: number;
	visitCount: number;
	locations: LocationVisited[];
	message?: string;
}

export interface DailyFloatStats {
	pendingBuh: number;
	pendingReconcile: number;
	pendingNsm: number;
	readyForPayment: number;
	readyForPaymentAmount: number;
	paidThisMonthAmount: number;
	ratePerKm: number;
}

interface Page<T> {
	data: T[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
}

const qs = (args: Record<string, string | number | boolean | undefined>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v !== undefined && v !== '') p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

const TAG = { type: 'Float' as const, id: 'ALL' };

/** Whose daily float: Sales' (default) or After Sales' (kilometres from the engineers' job trips). */
export type FloatDepartment = 'SALES' | 'AFTER_SALES' | 'REPOSSESSION' | 'KOOLENERGIES';

export const floatApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getMyFloat: builder.query<MyFloat, void>({
			query: () => 'api/v1/float/me',
			providesTags: [TAG],
		}),
		getFloatAllocations: builder.query<
			Page<FloatAllocation>,
			{ from?: string; to?: string; staffId?: string; page?: number; limit?: number }
		>({
			query: (args) => `api/v1/float/allocations${qs({ limit: 50, ...args })}`,
			providesTags: [TAG],
		}),
		getFloatExpenses: builder.query<
			Page<FloatExpense>,
			{ allocationId?: string; staffId?: string; includeVoided?: boolean; page?: number; limit?: number }
		>({
			query: (args) => `api/v1/float/expenses${qs({ limit: 100, ...args })}`,
			providesTags: [TAG],
		}),
		getFloatReport: builder.query<FloatReport, { from?: string; to?: string; groupBy?: FloatGroupBy }>({
			query: (args) => `api/v1/float/report${qs(args)}`,
			providesTags: [TAG],
		}),
		createFloatAllocation: builder.mutation<
			{ data: FloatAllocation },
			{ staffId: string; amount: number; periodStart: string; periodEnd: string; note?: string }
		>({
			query: (body) => ({ url: 'api/v1/float/allocations', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateFloatAllocation: builder.mutation<
			{ data: FloatAllocation },
			{ id: string; amount?: number; periodStart?: string; periodEnd?: string; note?: string | null }
		>({
			query: ({ id, ...body }) => ({ url: `api/v1/float/allocations/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		deleteFloatAllocation: builder.mutation<void, string>({
			query: (id) => ({ url: `api/v1/float/allocations/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		logFloatExpense: builder.mutation<
			{ data: FloatExpense },
			{ staffId?: string; amount: number; date?: string; description: string; clientRef?: string }
		>({
			query: (body) => ({ url: 'api/v1/float/expenses', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		voidFloatExpense: builder.mutation<{ data: FloatExpense }, { id: string; reason: string }>({
			query: ({ id, reason }) => ({ url: `api/v1/float/expenses/${id}/void`, method: 'POST', body: { reason } }),
			invalidatesTags: [TAG],
		}),
		uploadFloatReceipt: builder.mutation<{ data: FloatExpense }, { id: string; file: File }>({
			query: ({ id, file }) => {
				const body = new FormData();
				body.append('receipt', file);
				return { url: `api/v1/float/expenses/${id}/receipt`, method: 'POST', body };
			},
			invalidatesTags: [TAG],
		}),

		// --- Daily Float KM Calculation & Approval Flow ---
		// department: Sales' (default) or After Sales' daily float (the same steps, each its own settings).
		getFloatSettings: builder.query<{ data: FloatSettings }, FloatDepartment | void>({
			query: (department) => `api/v1/float/settings${department && department !== 'SALES' ? `?department=${department}` : ''}`,
			providesTags: [TAG],
		}),
		updateFloatSettings: builder.mutation<{ data: FloatSettings }, { ratePerKm?: number; finalApproverIds?: string[]; reconcilerIds?: string[]; department?: FloatDepartment }>({
			query: ({ department, ...body }) => ({ url: `api/v1/float/settings${department && department !== 'SALES' ? `?department=${department}` : ''}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		calculateDailyFloat: builder.query<{ data: DailyFloatCalculation }, { date?: string; staffId?: string; department?: FloatDepartment }>({
			query: (args) => `api/v1/float/calculate${qs(args)}`,
			providesTags: [TAG],
		}),
		submitDailyFloatClaim: builder.mutation<
			{ data: DailyFloatClaim },
			{
				claimDate?: string;
				kilometers?: number;
				claimedAmount?: number;
				accountNumber?: string;
				accountName?: string;
				bankName?: string;
				receiptUrl?: string;
				requisitionUrl?: string;
				notes?: string;
				department?: FloatDepartment;
			}
		>({
			query: (body) => ({ url: 'api/v1/float/claims', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getDailyFloatClaims: builder.query<
			Page<DailyFloatClaim>,
			{
				mine?: boolean;
				staffId?: string;
				status?: DailyFloatClaimStatus;
				date?: string;
				from?: string;
				to?: string;
				regionId?: string;
				businessUnitId?: string;
				page?: number;
				limit?: number;
				department?: FloatDepartment;
			}
		>({
			query: (args) => `api/v1/float/claims${qs({ limit: 50, ...args })}`,
			providesTags: [TAG],
		}),
		getDailyFloatStats: builder.query<{ data: DailyFloatStats }, { date?: string; department?: FloatDepartment } | void>({
			query: (args) => `api/v1/float/claims/stats${qs(args || {})}`,
			providesTags: [TAG],
		}),
		getDailyFloatClaim: builder.query<{ data: DailyFloatClaim }, string>({
			query: (id) => `api/v1/float/claims/${id}`,
			providesTags: [TAG],
		}),
		actionDailyFloatClaim: builder.mutation<
			{ data: DailyFloatClaim },
			{
				id: string;
				action: DailyFloatStep | 'reject';
				notes?: string;
				paymentRef?: string;
				rejectionReason?: string;
			}
		>({
			query: ({ id, ...body }) => ({ url: `api/v1/float/claims/${id}/action`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		uploadClaimDocument: builder.mutation<{ data: { url: string } }, File>({
			query: (file) => {
				const body = new FormData();
				body.append('file', file);
				return { url: 'api/v1/float/claims/upload', method: 'POST', body };
			},
		}),
	}),
});

export const {
	useGetMyFloatQuery,
	useGetFloatAllocationsQuery,
	useGetFloatExpensesQuery,
	useGetFloatReportQuery,
	useCreateFloatAllocationMutation,
	useUpdateFloatAllocationMutation,
	useDeleteFloatAllocationMutation,
	useLogFloatExpenseMutation,
	useVoidFloatExpenseMutation,
	useUploadFloatReceiptMutation,
	useGetFloatSettingsQuery,
	useUpdateFloatSettingsMutation,
	useCalculateDailyFloatQuery,
	useSubmitDailyFloatClaimMutation,
	useGetDailyFloatClaimsQuery,
	useGetDailyFloatStatsQuery,
	useGetDailyFloatClaimQuery,
	useActionDailyFloatClaimMutation,
	useUploadClaimDocumentMutation,
} = floatApi;


