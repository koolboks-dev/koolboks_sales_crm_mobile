import { baseApi } from './baseApi';
import type { StaffMember } from './staffApi';

// Customers and leads (API: /api/v1/customers, TODO T3.1). Everyone signed in
// can read the customers in their scope; the Super Admin, RSMs (their region)
// and BUHs (their BU) can add and change them.

export interface Customer {
	id: string;
	code: string | null;
	name: string;
	category: { id: string; code: string; name: string; other?: string | null } | null;
	/** What the business is when its category is "Other". */
	categoryOther?: string | null;
	contactPerson: string | null;
	phone: string | null;
	email: string | null;
	address: string | null;
	location: { lat: number; lng: number } | null;
	region: { id: string; code: string; name: string } | null;
	businessUnit: { id: string; code: string; name: string } | null;
	assignedAgent: { id: string; name: string; position: string } | null;
	leadStatus: { id: string; name: string; stage: 'open' | 'won' | 'lost' } | null;
	productLine: { id: string; name: string } | null;
	/** Everything they're interested in; productLine is the first of these. */
	productLines?: { id: string; name: string }[];
	photoUrl: string | null;
	/** Every photo, in the order taken; photoUrl is the first. */
	photoUrls?: string[];
	notes: string | null;
	/** From the upload sheet: where the lead came from, state, city / LGA, date first added. */
	leadSource?: string | null;
	state?: string | null;
	/** Local government area (e.g. Alimosho): with state / city / address, decides the region and business unit. */
	lga?: string | null;
	city?: string | null;
	addedOn?: string | null;
	/** The Head of their business unit, else the Regional Manager of their region; null when nobody is yet. */
	responsibleManager?: { id: string; name: string; position: string; positionLabel: string } | null;
	/** In lists: where their location points, when that isn't where they are. */
	locationSuggestion?: { regionId: string; regionName: string | null; businessUnitId: string | null; businessUnitName: string | null } | null;
	source: 'upload' | 'agent' | 'admin';
	isActive: boolean;
	deactivatedAt: string | null;
	hasDuplicates?: boolean;
	createdAt: string;
	updatedAt: string;
	createdBy: string | null;
}

export interface CustomerListArgs {
	search?: string;
	categoryId?: string;
	leadStatusId?: string;
	regionId?: string;
	businessUnitId?: string;
	state?: string;
	lga?: string;
	responsibleManagerId?: string;
	/** Only customers whose location points somewhere other than where they are. */
	mismatch?: boolean;
	/** Only customers with no region yet (Super Admin). */
	noRegion?: boolean;
	assignedAgentId?: string;
	unassigned?: boolean;
	includeInactive?: boolean;
	queue?: 'all' | 'telesales' | 'field';
	hasPhone?: boolean;
	page?: number;
	limit?: number;
}

/** Body for create / update. null clears an optional field. */
export interface CustomerInput {
	name?: string;
	code?: string | null;
	categoryId?: string | null;
	/** Required with an "Other" category: what kind of business it is. */
	categoryOther?: string | null;
	contactPerson?: string | null;
	phone?: string | null;
	email?: string | null;
	address?: string | null;
	state?: string | null;
	lga?: string | null;
	city?: string | null;
	lat?: number | null;
	lng?: number | null;
	regionId?: string | null;
	businessUnitId?: string | null;
	assignedAgentId?: string | null;
	leadStatusId?: string | null;
	productLineId?: string | null;
	productLineIds?: string[];
	notes?: string | null;
	/** Moving them somewhere their location doesn't point to needs this. */
	confirmMismatch?: boolean;
	/** Why they were moved (kept in the move history). */
	placementReason?: string;
}

/** A move between regions / business units. */
export interface PlacementChange {
	id: string;
	at: string;
	source: 'manual' | 'location' | 'bulk';
	againstLocation: boolean;
	reason: string | null;
	by: { id: string; name: string | null } | null;
	from: { region: string | null; businessUnit: string | null };
	to: { region: string | null; businessUnit: string | null };
}

export interface CustomerPage {
	data: Customer[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
}

export type DuplicateMode = 'skip' | 'update' | 'create';

export interface CustomerImportRow {
	rowNumber: number;
	name: string;
	phone: string;
	code?: string | null;
	action: 'create' | 'update' | 'skip' | 'error';
	existing: { id: string; name: string } | null;
	errors: string[];
	warnings?: string[];
	isDuplicate?: boolean;
	duplicateReason?: string | null;
	assignedAgent?: { id: string; name: string; position: string; employeeCode: string | null; isAutoSpread?: boolean } | null;
	location?: string | null;
}

export interface CustomerImportResult {
	applied?: boolean;
	message?: string;
	summary: { rows: number; valid: number; invalid: number; create: number; update: number; skip: number; duplicates?: number; autoSpread?: number };
	rows: CustomerImportRow[];
}

const qs = (args: Record<string, string | number | boolean | undefined>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v !== undefined && v !== '' && v !== false) p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

const LIST_TAG = { type: 'Org' as const, id: 'CUSTOMERS' };

export const customersApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getCustomers: builder.query<CustomerPage, CustomerListArgs | void>({
			query: (args) => `api/v1/customers${qs({ limit: 25, ...(args || {}) })}`,
			providesTags: [LIST_TAG],
		}),
		getCustomer: builder.query<{ data: Customer }, string>({
			query: (id) => `api/v1/customers/${id}`,
			providesTags: (_r, _e, id) => [LIST_TAG, { type: 'Org' as const, id: `CUSTOMER_${id}` }],
		}),
		createCustomer: builder.mutation<{ data: Customer }, CustomerInput & { name: string }>({
			query: (body) => ({ url: 'api/v1/customers', method: 'POST', body }),
			invalidatesTags: [LIST_TAG],
		}),
		updateCustomer: builder.mutation<{ data: Customer }, { id: string } & CustomerInput>({
			query: ({ id, ...body }) => ({ url: `api/v1/customers/${id}`, method: 'PATCH', body }),
			invalidatesTags: (_r, _e, { id }) => [LIST_TAG, { type: 'Org' as const, id: `CUSTOMER_${id}` }, { type: 'Org' as const, id: `HISTORY_${id}` }],
		}),
		/** Check (mode=preview) or save (mode=apply) a customer sheet (TODO T3.2). */
		importCustomers: builder.mutation<
			CustomerImportResult,
			{ file: File; mode: 'preview' | 'apply'; onDuplicate: DuplicateMode; spreadByLocation?: boolean; createMissing?: boolean; ignoreErrors?: boolean }
		>({
			query: ({ file, mode, onDuplicate, spreadByLocation = false, createMissing = true, ignoreErrors = true }) => {
				const body = new FormData();
				body.append('file', file);
				return {
					url: `api/v1/customers/import?mode=${mode}&onDuplicate=${onDuplicate}&spreadByLocation=${spreadByLocation}&createMissing=${createMissing}&ignoreErrors=${ignoreErrors}`,
					method: 'POST',
					body,
				};
			},
			invalidatesTags: (_r, _e, { mode }) => (mode === 'apply' ? [LIST_TAG] : []),
		}),
		getCustomerImportTemplate: builder.mutation<string, void>({
			query: () => ({ url: 'api/v1/customers/import/template', responseHandler: 'text' }),
		}),
		/** An agent adds a lead from the phone (TODO T3.4). 409s carry duplicates or nearby customers. */
		createLead: builder.mutation<
			{ data: Customer },
			{
				name: string;
				categoryId: string;
				categoryOther?: string;
				phone: string;
				contactPerson?: string | null;
				email?: string | null;
				address?: string | null;
				lat?: number | null;
				lng?: number | null;
				productLineId?: string | null;
				productLineIds?: string[];
				notes?: string | null;
				photoUrl?: string;
				photoUrls?: string[];
				confirmNearby?: boolean;
				/** Id made on the phone so a retry is saved once (T8.5). */
				clientRef?: string;
			}
		>({
			query: (body) => ({ url: 'api/v1/customers/leads', method: 'POST', body }),
			invalidatesTags: [LIST_TAG],
		}),
		uploadCustomerPhotoDirect: builder.mutation<{ data: { url: string; name: string; size: number } }, FormData | File>({
			query: (arg) => {
				const body = arg instanceof FormData ? arg : new FormData();
				if (typeof File !== 'undefined' && arg instanceof File) body.append('photo', arg);
				return { url: 'api/v1/customers/upload-photo', method: 'POST', body };
			},
		}),
		uploadCustomerPhoto: builder.mutation<{ data: Customer }, { id: string; file: File }>({
			query: ({ id, file }) => {
				const body = new FormData();
				body.append('photo', file);
				return { url: `api/v1/customers/${id}/photo`, method: 'POST', body };
			},
			invalidatesTags: [LIST_TAG],
		}),
		/** Customers per lead status in the caller's scope (TODO T3.5). */
		getPipeline: builder.query<
			{ data: { id: string; name: string; stage: 'open' | 'won' | 'lost'; count: number }[]; withoutStatus: number },
			{ categoryId?: string; businessUnitId?: string; assignedAgentId?: string } | void
		>({
			query: (args) => `api/v1/customers/pipeline${qs({ ...(args || {}) })}`,
			providesTags: [LIST_TAG],
		}),
		setLeadStatus: builder.mutation<{ data: Customer }, { id: string; leadStatusId: string; note?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/customers/${id}/status`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [LIST_TAG, { type: 'Org' as const, id: `CUSTOMER_${id}` }, { type: 'Org' as const, id: `HISTORY_${id}` }],
		}),
		getPlacementHistory: builder.query<{ data: PlacementChange[] }, string>({
			query: (id) => `api/v1/customers/${id}/placement-history`,
			providesTags: (_r, _e, id) => [{ type: 'Org' as const, id: `CUSTOMER_${id}` }],
		}),
		getStatusHistory: builder.query<{ data: StatusChange[] }, string>({
			query: (id) => `api/v1/customers/${id}/history`,
			providesTags: (_r, _e, id) => [{ type: 'Org' as const, id: `HISTORY_${id}` }],
		}),
		/** The signed-in person's staff profile (position, region, BU): decides what they can change. */
		getMyStaff: builder.query<{ data: StaffMember }, void>({
			query: () => 'api/v1/staff/me',
			providesTags: [{ type: 'Staff', id: 'ME' }],
		}),
		setCustomerActive: builder.mutation<{ data: Customer }, { id: string; active: boolean }>({
			query: ({ id, active }) => ({ url: `api/v1/customers/${id}/${active ? 'activate' : 'deactivate'}`, method: 'POST' }),
			invalidatesTags: (_r, _e, { id }) => [LIST_TAG, { type: 'Org' as const, id: `CUSTOMER_${id}` }, { type: 'Org' as const, id: `DUPLICATES_${id}` }],
		}),
		getCustomerDuplicates: builder.query<{ data: { customer: Customer; duplicates: Customer[] } }, string>({
			query: (id) => `api/v1/customers/${id}/duplicates`,
			providesTags: (_r, _e, id) => [LIST_TAG, { type: 'Org' as const, id: `DUPLICATES_${id}` }],
		}),
		getAllocationSummary: builder.query<{ data: AllocationSummary }, void>({
			query: () => 'api/v1/customers/allocate/summary',
			providesTags: [LIST_TAG],
		}),
		autoAllocateTelesales: builder.mutation<
			{ data: AutoAllocateTelesalesResult },
			{ batchSize?: number; agentIds?: string[] } | void
		>({
			query: (body) => ({
				url: 'api/v1/customers/allocate/auto-telesales',
				method: 'POST',
				body: body || {},
			}),
			invalidatesTags: [LIST_TAG],
		}),
		autoCategorizeRegions: builder.mutation<{ data: AutoCategorizeRegionsResult }, void>({
			query: () => ({
				url: 'api/v1/customers/allocate/auto-regions',
				method: 'POST',
			}),
			invalidatesTags: [LIST_TAG],
		}),
		batchAssignCustomers: builder.mutation<
			{ data: BatchAssignCustomersResult },
			{ customerIds: string[]; agentId?: string | null; businessUnitId?: string | null; regionId?: string | null }
		>({
			query: (body) => ({
				url: 'api/v1/customers/allocate/assign-batch',
				method: 'POST',
				body,
			}),
			invalidatesTags: [LIST_TAG],
		}),
	}),
});

export const {
	useGetCustomersQuery,
	useGetCustomerQuery,
	useCreateCustomerMutation,
	useUpdateCustomerMutation,
	useSetCustomerActiveMutation,
	useGetMyStaffQuery,
	useImportCustomersMutation,
	useGetCustomerImportTemplateMutation,
	useCreateLeadMutation,
	useUploadCustomerPhotoDirectMutation,
	useUploadCustomerPhotoMutation,
	useGetPipelineQuery,
	useSetLeadStatusMutation,
	useGetStatusHistoryQuery,
	useGetPlacementHistoryQuery,
	useGetCustomerDuplicatesQuery,
	useGetAllocationSummaryQuery,
	useAutoAllocateTelesalesMutation,
	useAutoCategorizeRegionsMutation,
	useBatchAssignCustomersMutation,
} = customersApi;

export interface NearbyCustomer {
	id: string;
	name: string;
	address: string | null;
	category: string | null;
	distanceM: number;
}

export interface StatusChange {
	id: string;
	at: string;
	from: { id: string; name: string; stage: 'open' | 'won' | 'lost' } | null;
	to: { id: string; name: string; stage: 'open' | 'won' | 'lost' };
	note: string | null;
	source: 'manual' | 'upload' | 'visit' | 'lead';
	by: { id: string; name: string } | null;
}

export interface AllocationSummary {
	telesales: {
		totalWithPhone: number;
		unassigned: number;
		assigned: number;
		agentsCount: number;
		targetPerAgent: number;
		agents: {
			id: string;
			name: string;
			email: string;
			phone: string | null;
			active: boolean;
			assignedLeadsCount: number;
		}[];
	};
	field: {
		totalWithoutPhone: number;
		unassigned: number;
		unassignedWithoutRegion: number;
		assigned: number;
		regionsBreakdown: {
			regionId: string;
			regionCode: string;
			regionName: string;
			totalWithoutPhone: number;
			unassigned: number;
		}[];
	};
}

export interface AutoAllocateTelesalesResult {
	allocatedCount: number;
	agentsCount: number;
	targetPerAgent: number;
	unassignedRemaining: number;
	allocations: {
		agentId: string;
		agentName: string;
		count: number;
	}[];
}

/** "Auto-categorize by location": customers with no region placed by the state → region mapping (Structure). */
export interface AutoCategorizeRegionsResult {
	totalChecked: number;
	updatedCount: number;
	/** Customers whose state / area no region covers. */
	unmapped: number;
	/** Region name → customers placed there. */
	summary: Record<string, number>;
}

export interface BatchAssignCustomersResult {
	assignedCount: number;
	message: string;
}

