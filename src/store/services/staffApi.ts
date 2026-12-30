import { baseApi } from './baseApi';
import type { OrgPerson } from '@/utils/orgTree';

// Staff positions and reporting lines (API: /api/v1/staff).

export type PositionCode =
	| 'CRO' | 'NSM' | 'RSM' | 'BUH' | 'TELESALES_LEAD' | 'DSA_LEAD' | 'MERCH_LEAD' | 'AMB_LEAD' | 'CHANNEL_COORD' | 'CHANNEL_MANAGER'
	| 'FIELD_REP' | 'MERCHANDISER' | 'AMBASSADOR' | 'TELESALES' | 'DSA';

/** How far a created position sees: as its base position, every region, or chosen regions. */
export type PositionCoverage = 'base' | 'national' | 'regions' | 'team';

export interface Position {
	code: PositionCode;
	label: string;
	placement: 'national' | 'region' | 'businessUnit';
	access: 'super_admin' | 'admin' | 'user';
	group: 'management' | 'agent';
	defaultEmploymentType: 'payroll' | 'commission';
	/** Set for positions the company created; code is then the built-in one it works like. */
	customPositionId?: string;
	custom?: boolean;
	/** Built-in position it works like (created positions). */
	basedOn?: string;
	roleId?: string | null;
	roleName?: string | null;
	/** Created positions: how far they see (Settings → Roles → Positions). */
	coverage?: PositionCoverage;
	regionIds?: string[];
	/** Created positions: the channel they look after (their dashboard follows it). */
	productLine?: { id: string; name: string | null } | null;
}

/** A position in a picker: created positions by id, built-in ones by code. */
export const positionKey = (p: Pick<Position, 'code' | 'customPositionId'>) => p.customPositionId ?? p.code;

/** A position on Settings → Roles → Positions, with how many active staff hold it. */
export interface ManagedPosition extends Position {
	isActive: boolean;
	staffCount: number;
}

export interface CreatePositionArgs {
	label: string;
	basePosition: PositionCode;
	/** An existing role; left out = a new role with the position's name. */
	roleId?: string;
	coverage?: PositionCoverage;
	regionIds?: string[];
	productLineId?: string | null;
}

export interface StaffProfile {
	position: PositionCode;
	positionLabel: string;
	/** Set when they're in a position the company created. */
	customPositionId?: string | null;
	employeeCode: string | null;
	employmentType: 'payroll' | 'commission';
	assignedStore: string | null;
	region: { id: string; code: string; name: string } | null;
	businessUnit: { id: string; code: string; name: string } | null;
	manager: { id: string; name: string; position: PositionCode | null } | null;
	/** Second reporting line: the channel lead who also sees their reports. */
	functionalLead?: { id: string; name: string; position: PositionCode | null; positionLabel: string | null } | null;
	updatedAt: string;
}

export interface StaffMember {
	id: string;
	name: string;
	email: string | null;
	loginId: string | null;
	phone: string | null;
	isActive: boolean;
	/** Their web role (Settings → Roles): the position's role, or a custom one picked for them. */
	role?: { id: string; name: string } | null;
	/** Departments they're in (roleId null = their main role there). */
	departments?: { id: string; code: string; name: string; roleId: string | null }[];
	profile: StaffProfile | null;
}

export interface StaffListArgs {
	search?: string;
	position?: PositionCode;
	regionId?: string;
	businessUnitId?: string;
	managerId?: string;
	unplaced?: boolean;
	departmentId?: string;
	noDepartment?: boolean;
	includeInactive?: boolean;
	page?: number;
	limit?: number;
}

export interface StaffListResult {
	data: StaffMember[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface SetProfileArgs {
	id: string;
	position: PositionCode;
	/** A created position (its base goes in position); null = none. */
	customPositionId?: string | null;
	employeeCode?: string | null;
	regionId?: string | null;
	businessUnitId?: string | null;
	managerId?: string | null;
	/** Second reporting line (a channel lead); null clears it. */
	functionalLeadId?: string | null;
	employmentType?: 'payroll' | 'commission';
	assignedStore?: string | null;
}

/** Add a person: login and profile together. */
export interface CreateStaffArgs extends Omit<SetProfileArgs, 'id' | 'position'> {
	position?: PositionCode;
	name: string;
	email?: string;
	loginId?: string;
	phone?: string;
	password: string;
	/** A role from Settings → Roles; left out = the role that goes with the position. */
	roleId?: string;
	/** The departments they work in, each with a role there (left out = roleId). */
	departments?: { departmentId: string; roleId?: string | null }[];
}

export interface AccountArgs {
	id: string;
	name?: string;
	email?: string | null;
	loginId?: string | null;
	phone?: string | null;
	isActive?: boolean;
	password?: string;
	/** null = back to the role that goes with their position. */
	roleId?: string | null;
}

export interface StaffImportRow {
	row: number;
	person: string | null;
	position: PositionCode | null;
	positionLabel: string | null;
	/** The role picked in the sheet (other departments need only this). */
	role?: string | null;
	/** A department they're added to besides their role's own. */
	department?: string | null;
	region: string | null;
	businessUnit: string | null;
	manager: string | null;
	functionalLead?: string | null;
	employeeCode: string | null;
	employmentType: 'payroll' | 'commission';
	/** role: a login and role only, no position (not Sales). */
	action: 'create' | 'update' | 'role' | null;
	/** A new login will be made for this person. */
	newAccount?: boolean;
	errors: string[];
}

export interface StaffImportResult {
	applied?: boolean;
	message?: string;
	summary: { rows: number; valid: number; invalid: number; create: number; update: number; newAccounts?: number; roleOnly?: number };
	rows: StaffImportRow[];
}

const qs = (args: Record<string, string | number | boolean | undefined>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v !== undefined && v !== '') p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

export const staffApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getPositions: builder.query<{ data: Position[] }, void>({
			query: () => 'api/v1/staff/positions',
			keepUnusedDataFor: 3600,
			providesTags: [{ type: 'Staff', id: 'POSITIONS' }],
		}),
		createPosition: builder.mutation<{ data: Position }, CreatePositionArgs>({
			query: (body) => ({ url: 'api/v1/staff/positions', method: 'POST', body }),
			invalidatesTags: [{ type: 'Staff', id: 'POSITIONS' }],
		}),
		getManagedPositions: builder.query<{ data: ManagedPosition[] }, { includeInactive?: boolean } | void>({
			query: (args) => `api/v1/staff/positions/manage${args?.includeInactive ? '?includeInactive=true' : ''}`,
			providesTags: [{ type: 'Staff', id: 'POSITIONS' }],
		}),
		updatePosition: builder.mutation<
			{ data: ManagedPosition },
			{ id: string; label?: string; basePosition?: PositionCode; roleId?: string | null; isActive?: boolean; coverage?: PositionCoverage; regionIds?: string[]; productLineId?: string | null }
		>({
			query: ({ id, ...body }) => ({ url: `api/v1/staff/positions/${id}`, method: 'PATCH', body }),
			invalidatesTags: [{ type: 'Staff', id: 'POSITIONS' }, { type: 'Staff', id: 'LIST' }],
		}),
		getStaffList: builder.query<StaffListResult, StaffListArgs | void>({
			// With a page: that page. Without (pickers): everyone who matches,
			// fetched a page at a time, since the API serves at most 100 a page
			// and a single page cut the list off alphabetically.
			async queryFn(args, _api, _extra, fetchWithBQ) {
				const a = args || {};
				if (a.page) {
					const r = await fetchWithBQ(`api/v1/staff${qs({ limit: 100, ...a })}`);
					return 'error' in r && r.error ? { error: r.error } : { data: r.data as StaffListResult };
				}
				const rows: StaffMember[] = [];
				for (let page = 1; page <= 50; page++) {
					const r = await fetchWithBQ(`api/v1/staff${qs({ ...a, limit: 100, page })}`);
					if ('error' in r && r.error) return { error: r.error };
					const d = r.data as StaffListResult;
					rows.push(...d.data);
					if (page >= d.pagination.totalPages) break;
				}
				return { data: { data: rows, pagination: { page: 1, limit: rows.length, total: rows.length, totalPages: 1 } } };
			},
			providesTags: [{ type: 'Staff', id: 'LIST' }],
		}),
		getOrgChart: builder.query<
			{ data: OrgPerson[]; truncated: boolean; unplaced: number | null },
			{ regionId?: string; businessUnitId?: string; includeInactive?: boolean } | void
		>({
			query: (args) => `api/v1/staff/org-chart${qs({ ...(args || {}) })}`,
			providesTags: [{ type: 'Staff', id: 'LIST' }],
		}),
		getStaffMember: builder.query<{ data: StaffMember }, string>({
			query: (id) => `api/v1/staff/${id}`,
			providesTags: (_r, _e, id) => [{ type: 'Staff', id }],
		}),
		setStaffProfile: builder.mutation<{ data: StaffMember }, SetProfileArgs>({
			query: ({ id, ...body }) => ({ url: `api/v1/staff/${id}/profile`, method: 'PUT', body }),
			invalidatesTags: (_r, _e, { id }) => [{ type: 'Staff', id }, { type: 'Staff', id: 'LIST' }],
		}),
		/** Check (mode=preview) or apply (mode=apply) a staff sheet. */
		importStaff: builder.mutation<StaffImportResult, { file: File; mode: 'preview' | 'apply' }>({
			query: ({ file, mode }) => {
				const body = new FormData();
				body.append('file', file);
				return { url: `api/v1/staff/import?mode=${mode}`, method: 'POST', body };
			},
			invalidatesTags: (_r, _e, { mode }) => (mode === 'apply' ? [{ type: 'Staff', id: 'LIST' }, 'Staff'] : []),
		}),
		getStaffImportTemplate: builder.mutation<string, void>({
			query: () => ({ url: 'api/v1/staff/import/template', responseHandler: 'text' }),
		}),
		suggestLoginId: builder.query<{ data: { loginId: string } }, { name?: string; email?: string; departmentId?: string }>({
			query: (p) => ({ url: 'api/v1/staff/login-id-suggestion', params: Object.fromEntries(Object.entries(p).filter(([, v]) => v)) }),
			keepUnusedDataFor: 0,
		}),
		createStaff: builder.mutation<{ data: StaffMember }, CreateStaffArgs>({
			query: (body) => ({ url: 'api/v1/staff', method: 'POST', body }),
			invalidatesTags: [{ type: 'Staff', id: 'LIST' }],
		}),
		updateStaffAccount: builder.mutation<{ data: StaffMember }, AccountArgs>({
			query: ({ id, ...body }) => ({ url: `api/v1/staff/${id}/account`, method: 'PATCH', body }),
			invalidatesTags: (_r, _e, { id }) => [{ type: 'Staff', id }, { type: 'Staff', id: 'LIST' }],
		}),
		/** Settings → Reporting lines: everyone with who they report to and what they see. */
		getReportingLines: builder.query<{ data: ReportingLine[] }, { includeInactive?: boolean } | void>({
			query: (args) => ({ url: 'api/v1/staff/reporting-lines', params: args && args.includeInactive ? { includeInactive: 'true' } : undefined }),
			providesTags: [{ type: 'Staff', id: 'LIST' }],
		}),
		/** One person's line: who they report to (null: nobody), and whether they see their team (CRM admin only). */
		setReportingLine: builder.mutation<{ data: ReportingLine | null }, { id: string; managerId?: string | null; seesOnlyTeam?: boolean }>({
			query: ({ id, ...body }) => ({ url: `api/v1/staff/${id}/reporting`, method: 'PATCH', body }),
			invalidatesTags: ['Staff'],
		}),
		/** Everyone who reports to `fromId` now reports to `toId` (null: nobody). CRM admin only. */
		moveTeam: builder.mutation<{ data: { moved: number; failed: { id: string; name: string | null; message: string }[] } }, { fromId: string; toId: string | null }>({
			query: (body) => ({ url: 'api/v1/staff/reporting-lines/move-team', method: 'POST', body }),
			invalidatesTags: ['Staff'],
		}),
		moveStaff: builder.mutation<
			{ data: { moved: number; failed: { id: string; name: string | null; message: string }[] } },
			{ ids: string[]; regionId?: string; businessUnitId?: string; managerId?: string | null }
		>({
			query: (body) => ({ url: 'api/v1/staff/move', method: 'POST', body }),
			invalidatesTags: ['Staff'],
		}),
		clearStaffProfile: builder.mutation<void, string>({
			query: (id) => ({ url: `api/v1/staff/${id}/profile`, method: 'DELETE' }),
			invalidatesTags: (_r, _e, id) => [{ type: 'Staff', id }, { type: 'Staff', id: 'LIST' }],
		}),
	}),
});

/** A person on Settings → Reporting lines. */
export interface ReportingLine {
	id: string;
	name: string;
	email: string | null;
	isActive: boolean;
	position: PositionCode;
	positionLabel: string;
	/** Their business unit or region. */
	area: string | null;
	manager: { id: string; name: string; positionLabel: string | null } | null;
	functionalLead: { id: string; name: string } | null;
	directReports: number;
	/** Set on the person: they see the people who report to them, whatever their position. */
	seesOnlyTeam: boolean;
	/** What they see, in words, and where it comes from (their own setting or their position). */
	sees: { kind: 'team' | 'national' | 'regions' | 'company' | 'own' | 'area'; label: string; from: 'person' | 'position' };
}

export const {
	useLazySuggestLoginIdQuery,
	useGetPositionsQuery,
	useCreatePositionMutation,
	useGetManagedPositionsQuery,
	useUpdatePositionMutation,
	useGetStaffListQuery,
	useGetStaffMemberQuery,
	useSetStaffProfileMutation,
	useClearStaffProfileMutation,
	useImportStaffMutation,
	useGetStaffImportTemplateMutation,
	useGetOrgChartQuery,
	useCreateStaffMutation,
	useUpdateStaffAccountMutation,
	useMoveStaffMutation,
	useGetReportingLinesQuery,
	useSetReportingLineMutation,
	useMoveTeamMutation,
} = staffApi;
