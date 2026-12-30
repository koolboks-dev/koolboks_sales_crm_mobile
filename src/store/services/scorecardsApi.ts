import { baseApi } from './baseApi';
import type { PositionCode } from './staffApi';

// Monthly performance scorecards and collections (API: /api/v1/scorecards).
// Five weighted metrics (sales, visits, new productive accounts, collections,
// attendance), each target vs actual, adding up to a score out of 100.

export type ScoreMetricKey = 'sales' | 'visits' | 'newAccounts' | 'collections' | 'attendance';

export interface ScoreLine {
	key: ScoreMetricKey;
	metric: string | null;
	label: string;
	unit: 'currency' | 'count' | 'percent';
	weight: number;
	target: number | null;
	actual: number;
	remaining: number | null;
	percent: number | null;
	contribution: number | null;
	noTarget: boolean;
	behind: boolean;
	targetSource: string | null;
}

export interface AttendanceDay {
	date: string;
	status: 'on_time' | 'late' | 'missed';
	checkInTime: string | null;
	minutesLate: number | null;
	credit: number;
}

export interface AttendanceSummary {
	workingDays: number;
	periodWorkingDays: number;
	onTime: number;
	late: number;
	missed: number;
	credit: number;
	percent: number | null;
	days?: AttendanceDay[];
}

export interface Scorecard {
	staffId: string;
	name: string;
	position: PositionCode;
	positionLabel: string;
	employeeCode: string | null;
	region: { id: string | null; name: string | null } | null;
	businessUnit: { id: string; name: string | null } | null;
	score: number | null;
	rank?: number;
	metrics: ScoreLine[];
	strikeRate: number | null;
	productiveVisits: number;
	collectionsCount: number;
	attendance: AttendanceSummary;
	/** Share of the month's working days gone by. */
	pace: number | null;
	status: 'behind' | 'on_track' | 'no_targets';
	behindOn: ScoreMetricKey[];
}

export interface Period {
	month: string;
	from: string;
	to: string;
}

export interface PublicScoreSettings {
	scoringEnabled: boolean;
	weights: Record<ScoreMetricKey, number>;
	achievementCapPercent: number;
	lateDeductionPercent: number;
	missingTargetRule: 'zero' | 'rescale';
	periodStartDay: number;
	attendanceDeadline: string;
	attendanceGraceMinutes: number;
}

export interface MetricTotal {
	key: ScoreMetricKey;
	target: number;
	actual: number;
	remaining: number;
	percent: number | null;
	withTarget: number;
}

export interface Totals {
	people: number;
	averageScore: number | null;
	behind: number;
	onTrack: number;
	sales: MetricTotal;
	visits: MetricTotal & { strikeRate: number | null };
	newAccounts: MetricTotal;
	collections: MetricTotal;
	attendance: { workingDays: number; onTime: number; late: number; missed: number; onTimePercent: number | null; presentPercent: number | null };
}

export interface GroupTotals extends Totals {
	key: string;
	label: string;
}

export interface ScorecardFilters {
	month?: string;
	position?: string;
	regionId?: string;
	businessUnitId?: string;
	staffId?: string;
	search?: string;
	status?: 'behind' | 'on_track' | 'no_targets';
}

export interface ScorecardList {
	period: Period;
	settings: PublicScoreSettings;
	totals: Totals;
	byPosition: GroupTotals[];
	byRegion: GroupTotals[];
	byBusinessUnit: GroupTotals[];
	data: Scorecard[];
}

export interface OneScorecard {
	period: Period;
	settings: PublicScoreSettings;
	/** Whether the person's position is one the company scores. */
	scored: boolean;
	data: Scorecard;
}

export interface ScoreSettings {
	scoringEnabled: boolean;
	weightSales: number;
	weightVisits: number;
	weightNewAccounts: number;
	weightCollections: number;
	weightAttendance: number;
	achievementCapPercent: number;
	lateDeductionPercent: number;
	missingTargetRule: 'zero' | 'rescale';
	periodStartDay: number;
	scoredPositions: PositionCode[];
	attendanceDeadline: string;
	attendanceGraceMinutes: number;
	scorablePositions: { code: PositionCode; label: string }[];
	updatedAt: string | null;
	isDefault: boolean;
}

export interface AttendanceView {
	period: Period;
	deadline: string;
	graceMinutes: number;
	lateDeductionPercent: number;
	totals: Totals['attendance'];
	people: (AttendanceSummary & { staffId: string; name: string; positionLabel: string; businessUnit: string | null })[];
	days: {
		date: string;
		late: { staffId: string; name: string; positionLabel: string; businessUnit: string | null; checkInTime: string; minutesLate: number }[];
		missed: { staffId: string; name: string; positionLabel: string; businessUnit: string | null }[];
	}[];
}

export interface Collection {
	id: string;
	agent: { id: string; name: string; position: string | null; positionLabel: string | null };
	customer: { id: string; name: string } | null;
	activity: { id: string; kind: 'visit' | 'call'; date: string } | null;
	amount: number;
	paidOn: string;
	reference: string | null;
	note: string | null;
	/** How it was recorded: by hand, a sheet, with a visit or call, or from the customer's page. */
	source: 'manual' | 'import' | 'visit' | 'customer';
	voided: { at: string; by: string; reason: string } | null;
	createdAt: string;
	createdByName?: string | null;
	/** Its receipts (open one with useLazyGetReceiptLinkQuery). */
	receipts: { index: number; name: string; type: string; size: number | null }[];
}

/** A receipt just uploaded, to send with a payment. */
export interface ReceiptRef {
	key: string;
	name: string;
	type: string;
	size?: number;
}

/** A payment collected on a visit or call, sent with its report. */
export interface VisitPayment {
	amount: number;
	reference?: string;
	receipts?: ReceiptRef[];
}

/** A customer's payments, newest first, and the totals (voided ones listed, not counted). */
export interface CustomerPayments {
	items: Collection[];
	summary: { totalPaid: number; payments: number; withReceipt: number; firstPaidOn: string | null; lastPaidOn: string | null };
}

export interface CollectionImportRow {
	row: number;
	agent: { id: string; name: string } | null;
	customer: { id: string; name: string } | null;
	amount: number | null;
	paidOn: string | null;
	reference: string | null;
	errors: string[];
}

export interface CollectionImportResult {
	applied?: boolean;
	summary: { rows: number; valid: number; invalid: number; amount: number };
	rows: CollectionImportRow[];
}

const qs = (args: object) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

const TAG = { type: 'Scorecards' as const, id: 'LIST' };

export const scorecardsApi = baseApi.enhanceEndpoints({ addTagTypes: ['Scorecards', 'CustomerPayments'] }).injectEndpoints({
	endpoints: (builder) => ({
		getScorecards: builder.query<ScorecardList, ScorecardFilters>({
			query: (f) => `api/v1/scorecards${qs(f)}`,
			providesTags: [TAG],
		}),
		getScoreTrend: builder.query<{ data: (Totals & { month: string; from: string; to: string })[] }, ScorecardFilters & { months?: number }>({
			query: (f) => `api/v1/scorecards/trend${qs(f)}`,
			providesTags: [TAG],
		}),
		getScoreAttendance: builder.query<AttendanceView, ScorecardFilters>({
			query: (f) => `api/v1/scorecards/attendance${qs(f)}`,
			providesTags: [TAG],
		}),
		getMyScorecard: builder.query<OneScorecard, { month?: string }>({
			query: (f) => `api/v1/scorecards/me${qs(f)}`,
			providesTags: [TAG],
		}),
		getStaffScorecard: builder.query<OneScorecard, { id: string; month?: string }>({
			query: ({ id, ...f }) => `api/v1/scorecards/staff/${id}${qs(f)}`,
			providesTags: [TAG],
		}),
		getScoreSettings: builder.query<{ data: ScoreSettings }, void>({
			query: () => 'api/v1/scorecards/settings',
			providesTags: [TAG],
		}),
		updateScoreSettings: builder.mutation<{ data: ScoreSettings }, Partial<Omit<ScoreSettings, 'attendanceDeadline' | 'attendanceGraceMinutes' | 'scorablePositions' | 'updatedAt' | 'isDefault'>>>({
			query: (body) => ({ url: 'api/v1/scorecards/settings', method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
		getCollections: builder.query<
			{ data: Collection[]; pagination: { page: number; limit: number; total: number; totalPages: number }; totalAmount: number },
			{ page?: number; limit?: number; from?: string; to?: string; agentId?: string; includeVoided?: boolean }
		>({
			query: (f) => `api/v1/scorecards/collections${qs(f)}`,
			providesTags: [TAG],
		}),
		createCollection: builder.mutation<{ data: Collection }, { agentId: string; customerId?: string; amount: number; paidOn: string; reference?: string; note?: string; receipts?: ReceiptRef[] }>({
			query: (body) => ({ url: 'api/v1/scorecards/collections', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		voidCollection: builder.mutation<{ data: Collection }, { id: string; reason: string }>({
			query: ({ id, reason }) => ({ url: `api/v1/scorecards/collections/${id}/void`, method: 'POST', body: { reason } }),
			invalidatesTags: [TAG],
		}),
		/** Upload one receipt (photo or PDF); attach what comes back to a payment. */
		uploadReceipt: builder.mutation<{ data: ReceiptRef }, File>({
			query: (file) => {
				const body = new FormData();
				body.append('file', file);
				return { url: 'api/v1/scorecards/collections/receipts', method: 'POST', body };
			},
		}),
		/** A short-lived link to open one receipt. */
		getReceiptLink: builder.query<{ data: { url: string; absolute: boolean } }, { id: string; index: number }>({
			query: ({ id, index }) => `api/v1/scorecards/collections/${id}/receipts/${index}`,
			keepUnusedDataFor: 0,
		}),
		addReceipts: builder.mutation<{ data: Collection }, { id: string; receipts: ReceiptRef[] }>({
			query: ({ id, receipts }) => ({ url: `api/v1/scorecards/collections/${id}/receipts`, method: 'POST', body: { receipts } }),
			invalidatesTags: [TAG, 'CustomerPayments'],
		}),
		getCustomerPayments: builder.query<{ data: CustomerPayments }, string>({
			query: (customerId) => `api/v1/customers/${customerId}/payments`,
			providesTags: (_r, _e, id) => [{ type: 'CustomerPayments', id }],
		}),
		addCustomerPayment: builder.mutation<{ data: Collection }, { customerId: string; amount: number; paidOn?: string; reference?: string; note?: string; receipts?: ReceiptRef[] }>({
			query: ({ customerId, ...body }) => ({ url: `api/v1/customers/${customerId}/payments`, method: 'POST', body }),
			invalidatesTags: (_r, _e, a) => [TAG, { type: 'CustomerPayments', id: a.customerId }],
		}),
		importCollections: builder.mutation<CollectionImportResult, { file: File; mode: 'preview' | 'apply' }>({
			query: ({ file, mode }) => {
				const body = new FormData();
				body.append('file', file);
				return { url: `api/v1/scorecards/collections/import?mode=${mode}`, method: 'POST', body };
			},
			invalidatesTags: (_r, _e, { mode }) => (mode === 'apply' ? [TAG] : []),
		}),
	}),
});

export const {
	useGetScorecardsQuery,
	useGetScoreTrendQuery,
	useGetScoreAttendanceQuery,
	useGetMyScorecardQuery,
	useGetStaffScorecardQuery,
	useGetScoreSettingsQuery,
	useUpdateScoreSettingsMutation,
	useGetCollectionsQuery,
	useCreateCollectionMutation,
	useVoidCollectionMutation,
	useImportCollectionsMutation,
	useUploadReceiptMutation,
	useLazyGetReceiptLinkQuery,
	useAddReceiptsMutation,
	useGetCustomerPaymentsQuery,
	useAddCustomerPaymentMutation,
} = scorecardsApi;

/** "2026-10" → "October 2026" */
export const monthLabel = (month: string) =>
	new Date(`${month}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The month n months from `month`. */
export const shiftMonth = (month: string, n: number) => {
	const d = new Date(`${month}-01T00:00:00Z`);
	d.setUTCMonth(d.getUTCMonth() + n);
	return d.toISOString().slice(0, 7);
};
