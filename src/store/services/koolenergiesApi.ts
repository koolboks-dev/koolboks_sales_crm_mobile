import { baseApi } from './baseApi';
import { apiBaseUrl } from '@/utils/apiBase';

// KOOLENERGIES Dedicated CRM RTK Query Slice (/api/v1/koolenergies)
// Completely segregated from KOOLBOKS and KOOLBUY.

export type KeProduct = 'solar_battery' | 'solar_panel' | 'solar_inverter' | 'solar_generator' | 'complete_solar_solution';
export type KeCategory = 'individual' | 'business' | 'sme' | 'corporate' | 'institution' | 'other';
export type KeCallOutcome = 'successfully_engaged' | 'no_response' | 'busy' | 'follow_up_required' | 'not_interested';
export type KeInterestLevel = 'hot' | 'warm' | 'cold';
export type KeActivityType = 'field_visit' | 'telesales_call' | 'follow_up' | 'other';
export type KePipelineStage =
	| 'new_prospect'
	| 'customer_engaged'
	| 'requirement_assessment'
	| 'site_assessment'
	| 'quotation_proposal'
	| 'negotiation'
	| 'sale_won'
	| 'sale_lost';

export const KE_PRODUCT_LABEL: Record<KeProduct, string> = {
	solar_battery: 'Solar battery',
	solar_panel: 'Solar panel',
	solar_inverter: 'Solar inverter',
	solar_generator: 'Solar generator',
	complete_solar_solution: 'Complete solar solution',
};

export const KE_CATEGORY_LABEL: Record<KeCategory, string> = {
	individual: 'Individual',
	business: 'Business',
	sme: 'SME',
	corporate: 'Corporate',
	institution: 'Institution',
	other: 'Other',
};

export const KE_OUTCOME_LABEL: Record<KeCallOutcome, string> = {
	successfully_engaged: 'Successfully engaged',
	no_response: 'No response',
	busy: 'Busy',
	follow_up_required: 'Follow-up required',
	not_interested: 'Not interested',
};

export const KE_STAGE_LABEL: Record<KePipelineStage, string> = {
	new_prospect: 'New prospect',
	customer_engaged: 'Customer engaged',
	requirement_assessment: 'Requirement assessment',
	site_assessment: 'Site assessment',
	quotation_proposal: 'Quotation or proposal',
	negotiation: 'Negotiation',
	sale_won: 'Sale won',
	sale_lost: 'Sale lost',
};

export const KE_INTEREST_LABEL: Record<KeInterestLevel, string> = {
	hot: 'Hot',
	warm: 'Warm',
	cold: 'Cold',
};

export const KE_ACTIVITY_LABEL: Record<KeActivityType, string> = {
	field_visit: 'Field visit',
	telesales_call: 'Call',
	follow_up: 'Follow-up',
	other: 'Other',
};

export const KE_STAGE_ORDER: KePipelineStage[] = [
	'new_prospect',
	'customer_engaged',
	'requirement_assessment',
	'site_assessment',
	'quotation_proposal',
	'negotiation',
	'sale_won',
	'sale_lost',
];

export interface KeSettings {
	workStartTime: string;
	lateGraceMinutes: number;
	telesalesReporting: 'divisional_head' | 'bdm';
	requireSiteAssessment: boolean;
	updatedAt: string | null;
}

export interface KeStaffMember {
	id: string;
	name: string;
	email: string;
	roleName: string;
}

export interface KeAttendanceRecord {
	id: string;
	userId?: string;
	employeeName?: string;
	roleName?: string;
	workDate: string;
	checkedInAt: string;
	status: 'present' | 'late';
	lat: number | null;
	lng: number | null;
	address: string | null;
	/** An upload reference ("repo-upload:<id>"), not an image URL: show it with useKePhotoLink(photoId). */
	photoUrl: string | null;
	photoId?: string | null;
	notes: string | null;
	/** The company clock-in's minutes late (null when on time). */
	minutesLate?: number | null;
}

export interface KeActivity {
	id: string;
	userId: string;
	employeeName: string;
	contactId: string | null;
	activityType: KeActivityType;
	customerName: string;
	phone: string | null;
	email: string | null;
	category: KeCategory | null;
	address: string | null;
	lat: number | null;
	lng: number | null;
	productInterest: KeProduct | null;
	powerRequirements: string | null;
	intendedUsage: string | null;
	estimatedBudget: number | null;
	callOutcome: KeCallOutcome | null;
	interestLevel: KeInterestLevel | null;
	conversationSummary: string;
	challenges: string | null;
	nextAction: string | null;
	followUpDate: string | null;
	/** url is an upload reference, not an image URL: show it with useKePhotoLink(id). */
	photos: { url: string; id?: string | null; kind?: 'arrival' | 'during' | 'departure' }[];
	startedAt: string | null;
	endedAt: string | null;
	durationMinutes: number | null;
	status: string;
	createdAt: string;
}

export interface KeContact {
	id: string;
	division: string;
	recordType: 'lead' | 'customer';
	name: string;
	businessName: string | null;
	phone: string;
	email: string | null;
	category: KeCategory;
	address: string | null;
	city: string | null;
	state: string | null;
	productInterest: KeProduct | null;
	powerRequirements: string | null;
	estimatedBudget: number | null;
	interestLevel: KeInterestLevel;
	source: string;
	ownerId: string | null;
	ownerName: string;
	engagementCount?: number;
	openFollowUps?: number;
	createdAt: string;
	/** The CRM Teamspace lead it came from (CRM Teamspace's KoolEnergies department), if any. */
	crmLeadId?: string | null;
	updatedAt?: string;
}

export interface KeContactDetail extends KeContact {
	activities: { id: string; activityType: KeActivityType; employeeName: string; summary: string; outcome: string | null; createdAt: string }[];
	followUps: { id: string; dueDate: string; purpose: string; status: string; assigneeName: string }[];
	opportunities: { id: string; title: string; stage: KePipelineStage; expectedValue: number | null; ownerName: string }[];
}

export interface KeOpportunity {
	id: string;
	contactId: string | null;
	title: string;
	customerName: string;
	phone: string | null;
	stage: KePipelineStage;
	lostReason: string | null;
	productInterest: KeProduct | null;
	productsRequired: string | null;
	powerRequirements: string | null;
	proposedCapacity: string | null;
	quotationAmount: number | null;
	expectedValue: number | null;
	quotationUrl: string | null;
	ownerId: string;
	ownerName: string;
	stageChangedAt: string;
	closedAt: string | null;
	createdAt: string;
}

export interface KeFollowUp {
	id: string;
	contactId: string | null;
	opportunityId: string | null;
	customerName: string;
	phone: string | null;
	assignedTo: string;
	assigneeName: string;
	dueDate: string;
	purpose: string;
	previousSummary: string | null;
	status: 'pending' | 'completed' | 'cancelled';
	isOverdue: boolean;
	completedAt: string | null;
	completionNote: string | null;
	createdAt: string;
}

export interface KeTargetRow {
	id: string;
	scopeType: 'user' | 'role';
	userId: string | null;
	employeeName: string | null;
	roleName: string | null;
	targets: { engagements: number; fieldVisits: number; telesalesCalls: number; newLeads: number; followUps: number; conversions: number; revenue: number };
	actuals: { engagements: number; fieldVisits: number; telesalesCalls: number; newLeads: number; followUps: number; conversions: number; revenue: number };
	achievement: { engagements: number | null; fieldVisits: number | null; telesalesCalls: number | null; newLeads: number | null; followUps: number | null; conversions: number | null; revenue?: number | null };
	/** How many people the target covers (1 for a person; for a role, targets and actuals are totals: per person × people). */
	people?: number;
	perPerson?: { engagements: number; fieldVisits: number; telesalesCalls: number; newLeads: number; followUps: number; conversions: number; revenue: number };
}

export interface KeDashboardData {
	days: number;
	/** Whose work the figures cover: the whole division, the viewer's team, or only their own. */
	scope?: 'all' | 'team' | 'own';
	settings: KeSettings;
	myAttendance: KeAttendanceRecord | null;
	attendanceToday: { checkedIn: number; present: number; late: number };
	kpis: {
		engagements: number;
		engagementsBefore: number;
		visits: number;
		visitsBefore: number;
		calls: number;
		callsBefore: number;
		newLeads: number;
		newLeadsBefore: number;
		newCustomers: number;
		totalLeads: number;
		totalCustomers: number;
		openOpps: number;
		pipelineValue: number;
		won: number;
		wonBefore: number;
		wonValue: number;
		lost: number;
		pendingFollowUps: number;
		overdueFollowUps: number;
		completedFollowUps: number;
	};
	charts: {
		days: { date: string; visits: number; calls: number; engagements: number }[];
		byProduct: { product: string; count: number }[];
		byStage: { stage: KePipelineStage; count: number; value: number }[];
	};
	leaderboard: { userId: string; name: string; roleName: string; engagements: number; visits: number; calls: number; won: number }[];
}

export interface KeReportsData {
	summary: { engagements: number; visits: number; calls: number; opportunities: number; won: number; lost: number; pipelineValue: number; wonValue: number };
	employeePerformance: { userId: string; employeeName: string; roleName: string; engagements: number; visits: number; calls: number }[];
	activities: { id: string; date: string; activityType: string; employeeName: string; roleName?: string | null; customerName: string; phone: string | null; category: string | null; productInterest: string | null; callOutcome: string | null; interestLevel: string | null; durationMinutes: number | null; summary: string }[];
	opportunities: { id: string; title: string; customerName: string; ownerName: string; stage: KePipelineStage; productInterest: string | null; proposedCapacity: string | null; quotationAmount: number | null; expectedValue: number | null; lostReason: string | null; createdAt: string }[];
}

const TAG = { type: 'KoolEnergies' as const, id: 'LIST' };
const qs = (o: Record<string, string | number | undefined>) => {
	const p = Object.entries(o).filter(([, v]) => v !== undefined && v !== '');
	return p.length ? `?${new URLSearchParams(p.map(([k, v]) => [k, String(v)])).toString()}` : '';
};

export const koolenergiesApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		uploadKePhoto: builder.mutation<{ data: { url: string; id: string } }, File | Blob>({
			query: (file) => {
				const body = new FormData();
				body.append('photo', file, typeof File !== 'undefined' && file instanceof File && file.name ? file.name : 'photo.jpg');
				return { url: 'api/v1/koolenergies/uploads', method: 'POST', body };
			},
		}),
		/** A fresh private link (about 5 minutes) to a check-in or visit photo. */
		getKePhotoLink: builder.query<{ data: { url: string; absolute: boolean } }, string>({
			query: (id) => `api/v1/koolenergies/photos/${id}`,
			keepUnusedDataFor: 120,
		}),
		getKeDashboard: builder.query<{ data: KeDashboardData }, { days?: 7 | 30 | 90 } | void>({
			query: (args) => `api/v1/koolenergies/dashboard${qs(args ?? {})}`,
			providesTags: [TAG],
		}),
		getKeStaff: builder.query<{ data: KeStaffMember[] }, void>({
			query: () => 'api/v1/koolenergies/staff',
			providesTags: [TAG],
		}),
		getKeSettings: builder.query<{ data: KeSettings }, void>({
			query: () => 'api/v1/koolenergies/settings',
			providesTags: [TAG],
		}),
		updateKeSettings: builder.mutation<{ data: KeSettings }, Partial<KeSettings>>({
			query: (body) => ({ url: 'api/v1/koolenergies/settings', method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		getKeMyAttendance: builder.query<{ data: KeAttendanceRecord | null }, void>({
			query: () => 'api/v1/koolenergies/attendance/me',
			providesTags: [TAG],
		}),
		keCheckIn: builder.mutation<{ data: KeAttendanceRecord }, { lat?: number; lng?: number; address?: string; photoUrl?: string; notes?: string }>({
			query: (body) => ({ url: 'api/v1/koolenergies/attendance/check-in', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getKeAttendance: builder.query<{ summary: { total: number; present: number; late: number }; data: KeAttendanceRecord[] }, { date?: string; from?: string; to?: string; userId?: string; status?: string } | void>({
			query: (args) => `api/v1/koolenergies/attendance${qs(args ?? {})}`,
			providesTags: [TAG],
		}),
		getKeActivities: builder.query<{ counts: { all: number; field_visit: number; telesales_call: number; follow_up: number }; data: KeActivity[] }, { type?: string; userId?: string; product?: string; search?: string; from?: string; to?: string } | void>({
			query: (args) => `api/v1/koolenergies/activities${qs(args ?? {})}`,
			providesTags: [TAG],
		}),
		createKeActivity: builder.mutation<{ data: { id: string; contactId: string | null; status: string } }, Record<string, unknown>>({
			query: (body) => ({ url: 'api/v1/koolenergies/activities', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getKeContacts: builder.query<{ counts: { all: number; leads: number; customers: number }; data: KeContact[] }, { type?: string; ownerId?: string; category?: string; product?: string; search?: string; from?: string; to?: string; source?: 'crm_teamspace' } | void>({
			query: (args) => `api/v1/koolenergies/contacts${qs(args ?? {})}`,
			providesTags: [TAG],
		}),
		getKeContact: builder.query<{ data: KeContactDetail }, string>({
			query: (id) => `api/v1/koolenergies/contacts/${id}`,
			providesTags: [TAG],
		}),
		createKeContact: builder.mutation<{ data: { id: string; recordType: string } }, Record<string, unknown>>({
			query: (body) => ({ url: 'api/v1/koolenergies/contacts', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateKeContact: builder.mutation<{ data: { id: string } }, { id: string; body: Record<string, unknown> }>({
			query: ({ id, body }) => ({ url: `api/v1/koolenergies/contacts/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		bulkUploadKeContacts: builder.mutation<{ data: { inserted: number; skipped: number; duplicates?: number; given?: number; errors?: { row: number; message: string }[] } }, { rows: Record<string, unknown>[] }>({
			query: (body) => ({ url: 'api/v1/koolenergies/contacts/bulk', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getKeOpportunities: builder.query<{ stageSummary: { stage: KePipelineStage; count: number; value: number }[]; data: KeOpportunity[] }, { stage?: string; ownerId?: string; product?: string; search?: string } | void>({
			query: (args) => `api/v1/koolenergies/opportunities${qs(args ?? {})}`,
			providesTags: [TAG],
		}),
		getKeOpportunityHistory: builder.query<{ data: { id: string; fromStage: string | null; toStage: string; note: string | null; actorName: string; changedAt: string }[] }, string>({
			query: (id) => `api/v1/koolenergies/opportunities/${id}/history`,
			providesTags: [TAG],
		}),
		createKeOpportunity: builder.mutation<{ data: { id: string; stage: KePipelineStage } }, Record<string, unknown>>({
			query: (body) => ({ url: 'api/v1/koolenergies/opportunities', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateKeOpportunity: builder.mutation<{ data: { id: string } }, { id: string; body: Record<string, unknown> }>({
			query: ({ id, body }) => ({ url: `api/v1/koolenergies/opportunities/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		moveKeOpportunityStage: builder.mutation<{ data: { id: string; from: string; to: string } }, { id: string; body: Record<string, unknown> }>({
			query: ({ id, body }) => ({ url: `api/v1/koolenergies/opportunities/${id}/stage`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getKeFollowUps: builder.query<{ counts: { pending: number; overdue: number; due_today: number; completed: number }; data: KeFollowUp[] }, { status?: string; assignedTo?: string } | void>({
			query: (args) => `api/v1/koolenergies/follow-ups${qs(args ?? {})}`,
			providesTags: [TAG],
		}),
		createKeFollowUp: builder.mutation<{ data: { id: string } }, Record<string, unknown>>({
			query: (body) => ({ url: 'api/v1/koolenergies/follow-ups', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateKeFollowUp: builder.mutation<{ data: { id: string; status: string } }, { id: string; body: Record<string, unknown> }>({
			query: ({ id, body }) => ({ url: `api/v1/koolenergies/follow-ups/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		getKeTargets: builder.query<{ periodType: 'daily' | 'monthly'; periodKey: string; data: KeTargetRow[] }, { periodType?: 'daily' | 'monthly'; periodKey?: string } | void>({
			query: (args) => `api/v1/koolenergies/targets${qs(args ?? {})}`,
			providesTags: [TAG],
		}),
		upsertKeTarget: builder.mutation<{ data: { id: string } }, Record<string, unknown>>({
			query: (body) => ({ url: 'api/v1/koolenergies/targets', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getKeReports: builder.query<{ data: KeReportsData }, { from?: string; to?: string; userId?: string; role?: string; product?: string; activityType?: string; stage?: string } | void>({
			query: (args) => `api/v1/koolenergies/reports${qs(args ?? {})}`,
			providesTags: [TAG],
		}),
	}),
});

export const {
	useUploadKePhotoMutation,
	useGetKePhotoLinkQuery,
	useLazyGetKePhotoLinkQuery,
	useUpdateKeOpportunityMutation,
	useGetKeDashboardQuery,
	useGetKeStaffQuery,
	useGetKeSettingsQuery,
	useUpdateKeSettingsMutation,
	useGetKeMyAttendanceQuery,
	useKeCheckInMutation,
	useGetKeAttendanceQuery,
	useGetKeActivitiesQuery,
	useCreateKeActivityMutation,
	useGetKeContactsQuery,
	useGetKeContactQuery,
	useCreateKeContactMutation,
	useUpdateKeContactMutation,
	useBulkUploadKeContactsMutation,
	useGetKeOpportunitiesQuery,
	useGetKeOpportunityHistoryQuery,
	useCreateKeOpportunityMutation,
	useMoveKeOpportunityStageMutation,
	useGetKeFollowUpsQuery,
	useCreateKeFollowUpMutation,
	useUpdateKeFollowUpMutation,
	useGetKeTargetsQuery,
	useUpsertKeTargetMutation,
	useGetKeReportsQuery,
} = koolenergiesApi;

/** An upload id from a photo reference ("repo-upload:<id>"). */
export const kePhotoId = (ref?: string | null) => /^repo-upload:([0-9a-f-]{36})$/i.exec(String(ref ?? ''))?.[1] ?? null;
export const kePhotoUrl = (l: { url: string; absolute: boolean }) => (l.absolute ? l.url : `${apiBaseUrl().replace(/\/+$/, '')}/${l.url}`);
