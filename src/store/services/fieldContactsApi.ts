import { baseApi } from './baseApi';

// Field contacts (API: /api/v1/field-contacts): DSAs and ambassadors who
// aren't CRM users. Leads, BUHs and RSMs pick them in check-ins and visits.

// Sales: DSAs and ambassadors. After Sales: outside technicians, brazers, service partners.
export type ContactKind = 'DSA' | 'AMBASSADOR' | 'TECHNICIAN' | 'BRAZER' | 'PARTNER';

export interface FieldContact {
	id: string;
	kind: ContactKind;
	kindLabel: string;
	name: string;
	phone: string | null;
	region: { id: string; name: string } | null;
	businessUnit: { id: string; name: string } | null;
	notes: string | null;
	isActive: boolean;
	createdAt: string;
	createdBy: { id: string; name: string } | null;
}

export interface FieldContactInput {
	kind: ContactKind;
	name: string;
	phone?: string | null;
	businessUnitId?: string;
	notes?: string | null;
	/** AFTER_SALES for After Sales' own directory. */
	department?: string;
}

const qs = (args: object) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v !== undefined && v !== '' && v !== false) p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

const TAG = { type: 'FieldContacts' as const, id: 'LIST' };

export const fieldContactsApi = baseApi.enhanceEndpoints({ addTagTypes: ['FieldContacts'] }).injectEndpoints({
	endpoints: (builder) => ({
		getFieldContacts: builder.query<
			{ data: FieldContact[]; pagination: { page: number; limit: number; total: number; totalPages: number }; kinds: ContactKind[] },
			{ kind?: ContactKind; search?: string; page?: number; limit?: number; includeInactive?: boolean; department?: string } | void
		>({
			query: (args) => `api/v1/field-contacts${qs({ limit: 100, ...(args || {}) })}`,
			providesTags: [TAG],
		}),
		createFieldContact: builder.mutation<{ data: FieldContact }, FieldContactInput>({
			query: (body) => ({ url: 'api/v1/field-contacts', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateFieldContact: builder.mutation<{ data: FieldContact }, { id: string } & Partial<Omit<FieldContactInput, 'kind'>> & { isActive?: boolean }>({
			query: ({ id, department, ...body }) => ({ url: `api/v1/field-contacts/${id}${department ? `?department=${department}` : ''}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const { useGetFieldContactsQuery, useCreateFieldContactMutation, useUpdateFieldContactMutation } = fieldContactsApi;
