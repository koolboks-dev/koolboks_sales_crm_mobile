import { baseApi } from './baseApi';

// Regions and business units (API: /api/v1/regions, /api/v1/business-units).

export interface Region {
	id: string;
	code: string;
	name: string;
	isActive: boolean;
	deactivatedAt: string | null;
	createdAt: string;
	updatedAt: string;
	businessUnitCount?: number;
	activeBusinessUnitCount?: number;
}

export interface BusinessUnit {
	id: string;
	code: string;
	name: string;
	regionId: string;
	region?: { id: string; code: string; name: string; isActive: boolean };
	isActive: boolean;
	deactivatedAt: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface Page<T> {
	data: T[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface OrgListArgs {
	search?: string;
	includeInactive?: boolean;
	page?: number;
	limit?: number;
}

/** API error body: { message, errors?: [{ field, message }] } */
export interface OrgApiError {
	status?: number;
	data?: { message?: string; errors?: { field: string; message: string }[] };
}

const qs = (args: Record<string, string | number | boolean | undefined>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v !== undefined && v !== '') p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

export const orgApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getRegions: builder.query<Page<Region>, OrgListArgs | void>({
			query: (args) => `api/v1/regions${qs({ limit: 100, ...(args || {}) })}`,
			providesTags: [{ type: 'Org', id: 'REGIONS' }],
		}),
		createRegion: builder.mutation<{ data: Region }, { code: string; name: string }>({
			query: (body) => ({ url: 'api/v1/regions', method: 'POST', body }),
			invalidatesTags: [{ type: 'Org', id: 'REGIONS' }],
		}),
		updateRegion: builder.mutation<{ data: Region }, { id: string; code?: string; name?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/regions/${id}`, method: 'PATCH', body }),
			invalidatesTags: [{ type: 'Org', id: 'REGIONS' }, { type: 'Org', id: 'BUS' }],
		}),
		setRegionActive: builder.mutation<{ data: Region }, { id: string; active: boolean; cascade?: boolean }>({
			query: ({ id, active, cascade = true }) => ({
				url: `api/v1/regions/${id}/${active ? 'activate' : 'deactivate'}${cascade ? '?cascade=true' : ''}`,
				method: 'POST',
				body: { cascade },
			}),
			invalidatesTags: [{ type: 'Org', id: 'REGIONS' }, { type: 'Org', id: 'BUS' }],
		}),
		deleteRegion: builder.mutation<void, { id: string; cascade?: boolean } | string>({
			query: (arg) => {
				const id = typeof arg === 'string' ? arg : arg.id;
				const cascade = typeof arg === 'object' ? arg.cascade ?? true : true;
				return {
					url: `api/v1/regions/${id}${cascade ? '?cascade=true' : ''}`,
					method: 'DELETE',
				};
			},
			invalidatesTags: [{ type: 'Org', id: 'REGIONS' }, { type: 'Org', id: 'BUS' }],
		}),

		getBusinessUnits: builder.query<Page<BusinessUnit>, (OrgListArgs & { regionId?: string }) | void>({
			query: (args) => `api/v1/business-units${qs({ limit: 100, ...(args || {}) })}`,
			providesTags: [{ type: 'Org', id: 'BUS' }],
		}),
		createBusinessUnit: builder.mutation<{ data: BusinessUnit }, { code: string; name: string; regionId: string }>({
			query: (body) => ({ url: 'api/v1/business-units', method: 'POST', body }),
			invalidatesTags: [{ type: 'Org', id: 'BUS' }, { type: 'Org', id: 'REGIONS' }],
		}),
		updateBusinessUnit: builder.mutation<
			{ data: BusinessUnit },
			{ id: string; code?: string; name?: string; regionId?: string }
		>({
			query: ({ id, ...body }) => ({ url: `api/v1/business-units/${id}`, method: 'PATCH', body }),
			invalidatesTags: [{ type: 'Org', id: 'BUS' }, { type: 'Org', id: 'REGIONS' }],
		}),
		setBusinessUnitActive: builder.mutation<{ data: BusinessUnit }, { id: string; active: boolean }>({
			query: ({ id, active }) => ({
				url: `api/v1/business-units/${id}/${active ? 'activate' : 'deactivate'}`,
				method: 'POST',
			}),
			invalidatesTags: [{ type: 'Org', id: 'BUS' }, { type: 'Org', id: 'REGIONS' }],
		}),
		deleteBusinessUnit: builder.mutation<void, string>({
			query: (id) => ({ url: `api/v1/business-units/${id}`, method: 'DELETE' }),
			invalidatesTags: [{ type: 'Org', id: 'BUS' }, { type: 'Org', id: 'REGIONS' }],
		}),
		getRegionImportTemplate: builder.mutation<string, void>({
			query: () => ({ url: 'api/v1/regions/import/template', responseHandler: 'text' }),
		}),
		importRegions: builder.mutation<
			RegionImportResult,
			{ file: File; mode: 'preview' | 'apply'; onDuplicate: DuplicateMode }
		>({
			query: ({ file, mode, onDuplicate }) => {
				const body = new FormData();
				body.append('file', file);
				return {
					url: `api/v1/regions/import?mode=${mode}&onDuplicate=${onDuplicate}`,
					method: 'POST',
					body,
				};
			},
			invalidatesTags: (_r, _e, { mode }) =>
				mode === 'apply' ? [{ type: 'Org', id: 'REGIONS' }, { type: 'Org', id: 'BUS' }] : [],
		}),
	}),
});

export type DuplicateMode = 'skip' | 'update';

export interface RegionImportRow {
	rowNumber: number;
	code: string;
	name: string;
	businessUnits: string[];
	action: 'create' | 'update' | 'skip';
	errors: string[];
	isDuplicate?: boolean;
	duplicateReason?: string;
	existing?: { id: string; code: string; name: string };
}

export interface RegionImportSummary {
	total: number;
	create: number;
	update: number;
	skip: number;
	invalid: number;
	businessUnits: number;
}

export interface RegionImportResult {
	summary: RegionImportSummary;
	rows: RegionImportRow[];
	data?: {
		totalProcessed: number;
		created: number;
		updated: number;
		skipped: number;
		businessUnitsCreated: number;
	};
}

export const {
	useGetRegionsQuery,
	useCreateRegionMutation,
	useUpdateRegionMutation,
	useSetRegionActiveMutation,
	useDeleteRegionMutation,
	useGetBusinessUnitsQuery,
	useCreateBusinessUnitMutation,
	useUpdateBusinessUnitMutation,
	useSetBusinessUnitActiveMutation,
	useDeleteBusinessUnitMutation,
	useGetRegionImportTemplateMutation,
	useImportRegionsMutation,
} = orgApi;

/** The message to show for a failed org request. */
export const orgErrorMessage = (error: unknown, fallback = 'Something went wrong. Please try again.') => {
	const e = error as OrgApiError;
	const msg = e?.data?.message || fallback;
	// "Invalid request" alone doesn't say what: name the field and why.
	const first = e?.data?.errors?.[0];
	return msg === 'Invalid request' && first ? `${msg}: ${String(first.field).replace(/^(body|query|params)\./, '')} ${first.message}` : msg;
};

/** Field errors keyed by field name without the "body." prefix. */
export const orgFieldErrors = (error: unknown): Record<string, string> => {
	const e = error as OrgApiError;
	const out: Record<string, string> = {};
	for (const fe of e?.data?.errors || []) out[fe.field.replace(/^body\./, '')] = fe.message;
	return out;
};

