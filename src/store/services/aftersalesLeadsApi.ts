import { baseApi } from './baseApi';

// After Sales → Sales activity (API: /api/v1/aftersales-leads). Anyone in
// After Sales logs leads they find on jobs for Sales and sees their progress
// against their lead target; Sales Activity (View) shows the team, (Edit) sets
// targets per After Sales role or person. Sales sees "Leads from After Sales"
// for its area and takes each one (it becomes a customer in Sales) or closes it.

const TAG = 'AftersalesLeads' as const;

/** new: waiting for Sales; taken: Sales has it; converted: it became a sale; lost: closed by Sales. */
export type AsLeadStatus = 'new' | 'taken' | 'converted' | 'lost';
export type LeadPeriod = 'day' | 'week' | 'month';
export type TargetPeriod = 'daily' | 'weekly' | 'monthly';

/** The kind of business a lead is: an engineer's sales engagement. */
export type BusinessType = 'Hotel' | 'Restaurant' | 'Bar' | 'Other';
export const BUSINESS_TYPES: BusinessType[] = ['Hotel', 'Restaurant', 'Bar', 'Other'];

export interface AsLead {
	id: string;
	customerName: string;
	phone: string;
	address: string | null;
	businessUnit: { id: string; name: string } | null;
	interest: string | null;
	notes: string | null;
	jobId: string | null;
	status: AsLeadStatus;
	/** The customer's lead status in Sales, once taken. */
	customerStatus: string | null;
	createdBy: { id: string; name: string };
	takenBy: { id: string; name: string } | null;
	takenAt: string | null;
	customerId: string | null;
	lostReason: string | null;
	lostAt: string | null;
	createdAt: string;
}

export interface LeadPage {
	data: AsLead[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
	counts?: Partial<Record<AsLeadStatus, number>>;
}

export interface LeadTarget {
	value: number;
	source: 'personal' | 'role';
	/** Lowered for approved leave: the target as set, before leave was taken off. */
	setValue?: number;
	lessLeave?: boolean;
}

/** Approved leave in the period: working days away, and whether the whole period is. */
export interface LeaveInPeriod {
	leaveDays: number;
	onLeave: boolean;
}

export interface LeadCounts {
	logged: number;
	taken: number;
	converted: number;
	lost: number;
	waiting: number;
}

export interface LeadProgress extends LeadCounts, LeaveInPeriod {
	period: LeadPeriod;
	from: string;
	to: string;
	target: LeadTarget | null;
	byDay: { day: string; n: number }[];
}

export interface TeamProgress {
	period: LeadPeriod;
	from: string;
	to: string;
	totals: Omit<LeadCounts, 'waiting'> & { target: number };
	people: (LeadCounts & LeaveInPeriod & { id: string; name: string; roleName: string | null; target: LeadTarget | null })[];
}

export interface LeadTargetRow {
	id: string;
	roleId: string | null;
	roleName: string | null;
	staffId: string | null;
	staffName: string | null;
	period: TargetPeriod;
	value: number;
	effectiveFrom: string;
	note: string | null;
	setByName: string | null;
	upcoming: boolean;
}

export interface NewAsLead {
	customerName: string;
	phone: string;
	address?: string;
	businessUnitId: string;
	interest?: string;
	/** The sales engagement's kind (the week's target: 2 hotels, 2 restaurants, 1 bar). */
	businessType?: BusinessType;
	notes?: string;
	jobId?: string;
	clientRef?: string;
}

export interface LeadListArgs {
	status?: AsLeadStatus;
	search?: string;
	page?: number;
	limit?: number;
	createdById?: string;
}

const qs = (o: object) => {
	const p = new URLSearchParams();
	Object.entries(o).forEach(([k, v]) => v !== undefined && v !== '' && p.set(k, String(v)));
	const s = p.toString();
	return s ? `?${s}` : '';
};

export const aftersalesLeadsApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (builder) => ({
		getLeadBusinessUnits: builder.query<{ data: { id: string; name: string; regionName: string | null }[] }, void>({
			query: () => '/api/v1/aftersales-leads/business-units',
		}),
		getMyLeads: builder.query<LeadPage, LeadListArgs>({
			query: (a) => `/api/v1/aftersales-leads/mine${qs(a)}`,
			providesTags: [TAG],
		}),
		getMyLeadProgress: builder.query<{ data: LeadProgress }, { period: LeadPeriod; date?: string }>({
			query: (a) => `/api/v1/aftersales-leads/progress${qs(a)}`,
			providesTags: [TAG],
		}),
		getTeamLeadProgress: builder.query<{ data: TeamProgress }, { period: LeadPeriod; date?: string }>({
			query: (a) => `/api/v1/aftersales-leads/team${qs(a)}`,
			providesTags: [TAG],
		}),
		getTeamLeads: builder.query<LeadPage, LeadListArgs>({
			query: (a) => `/api/v1/aftersales-leads${qs(a)}`,
			providesTags: [TAG],
		}),
		getLeadTargets: builder.query<{ data: LeadTargetRow[]; roles: { id: string; name: string }[]; people: { id: string; name: string; roleId: string | null }[]; canEdit: boolean }, void>({
			query: () => '/api/v1/aftersales-leads/targets',
			providesTags: [TAG],
		}),
		setLeadTarget: builder.mutation<{ data: { id: string } }, { roleId?: string; staffId?: string; period: TargetPeriod; value: number; effectiveFrom?: string; note?: string }>({
			query: (body) => ({ url: '/api/v1/aftersales-leads/targets', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		removeLeadTarget: builder.mutation<unknown, string>({
			query: (id) => ({ url: `/api/v1/aftersales-leads/targets/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		createAsLead: builder.mutation<{ data: AsLead }, NewAsLead>({
			query: (body) => ({ url: '/api/v1/aftersales-leads', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getAsLead: builder.query<{ data: AsLead }, string>({
			query: (id) => `/api/v1/aftersales-leads/${id}`,
			providesTags: (_r, _e, id) => [TAG, { type: TAG, id }],
		}),
		// Sales
		getSalesLeadsFromAfterSales: builder.query<LeadPage, LeadListArgs>({
			query: (a) => `/api/v1/aftersales-leads/sales${qs(a)}`,
			providesTags: [TAG],
		}),
		takeAsLead: builder.mutation<{ data: AsLead; linkedToExisting: boolean; customerId: string }, string>({
			query: (id) => ({ url: `/api/v1/aftersales-leads/${id}/take`, method: 'POST' }),
			invalidatesTags: [TAG, 'Customers' as never],
		}),
		closeAsLead: builder.mutation<{ data: AsLead }, { id: string; reason: string }>({
			query: ({ id, reason }) => ({ url: `/api/v1/aftersales-leads/${id}/lost`, method: 'POST', body: { reason } }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const {
	useGetLeadBusinessUnitsQuery,
	useGetMyLeadsQuery,
	useGetMyLeadProgressQuery,
	useGetTeamLeadProgressQuery,
	useGetTeamLeadsQuery,
	useGetLeadTargetsQuery,
	useSetLeadTargetMutation,
	useRemoveLeadTargetMutation,
	useCreateAsLeadMutation,
	useGetAsLeadQuery,
	useGetSalesLeadsFromAfterSalesQuery,
	useTakeAsLeadMutation,
	useCloseAsLeadMutation,
} = aftersalesLeadsApi;
