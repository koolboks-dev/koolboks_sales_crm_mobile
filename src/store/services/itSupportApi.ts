import { baseApi } from './baseApi';

// IT Support (API: /api/v1/it-support): the helpdesk, the IT asset register
// and staff onboarding and offboarding.

const TAG = 'ItSupport' as const;

export type TicketStatus = 'new' | 'assigned' | 'in_progress' | 'waiting_on_staff' | 'escalated' | 'resolved' | 'cannot_fix' | 'closed';
export type TicketPriority = 'critical' | 'high' | 'medium' | 'low';
export type AssetStatus = 'in_stock' | 'assigned' | 'in_repair' | 'lost' | 'retired';

export const STATUS_LABEL: Record<TicketStatus, string> = {
	new: 'New',
	assigned: 'Assigned',
	in_progress: 'In progress',
	waiting_on_staff: 'Waiting on staff',
	escalated: 'Escalated',
	resolved: 'Resolved',
	cannot_fix: 'Cannot fix',
	closed: 'Closed',
};
export const PRIORITY_LABEL: Record<TicketPriority, string> = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };
export const ASSET_STATUS_LABEL: Record<AssetStatus, string> = { in_stock: 'In stock', assigned: 'Assigned', in_repair: 'In repair', lost: 'Lost or stolen', retired: 'Retired' };

export interface ItDashboard {
	tickets: {
		open: number;
		unassigned: number;
		mine: number;
		awaitingConfirmation: number;
		critical: number;
		/** FR-32: open tickets amber (75% of their time used) and red (past their target). */
		atRisk?: number;
		overdue?: number;
		createdThisWeek: number;
		closedThisWeek: number;
		avgResolutionHours: number | null;
		avgFirstResponseHours: number | null;
		byStatus: { status: TicketStatus; count: number }[];
		byPriority: { priority: TicketPriority; count: number }[];
		byCategory: { category: string; count: number }[];
		weekly: { week: string; created: number; closed: number }[];
		recent: { id: string; code: string; subject: string; status: TicketStatus; priority: TicketPriority; category: string | null; requesterName: string | null; assigneeName: string | null; createdAt: string }[];
	};
	assets: { total: number; inStock: number; inRepair: number; renewalsDue: number; byStatus: { status: AssetStatus; count: number }[]; byType: { type: string; count: number }[] };
	people: {
		starters: number;
		leavers: number;
		overdueSteps: number;
		upcoming: { id: string; code: string; kind: 'onboarding' | 'offboarding'; staffName: string; date: string; status: string; steps: number; stepsDone: number }[];
	};
}

export interface ItPerson {
	id: string;
	name: string | null;
}
export interface ItFile {
	key: string;
	name: string;
	size: number;
	contentType: string;
}
export interface ItCategory {
	id: string;
	name: string;
}
export type SlaState = 'on_track' | 'at_risk' | 'overdue' | 'met' | 'missed';
export interface SlaClock {
	target: number;
	used: number;
	left: number;
	state: SlaState;
}
export interface ItSla {
	paused: boolean;
	firstResponse: SlaClock;
	resolution: SlaClock;
}
export interface ItReportGroup {
	name: string;
	tickets: number;
	open: number;
	closed: number;
	avgFirstResponseHours: number | null;
	avgResolutionHours: number | null;
	missedFirstResponse: number;
	missedResolution: number;
	missedPct: number | null;
	avgRating: number | null;
	ratings: number;
}
export interface ItReport {
	from: string;
	to: string;
	totals: Omit<ItReportGroup, 'name'>;
	weekly: { week: string; created: number; closed: number }[];
	byCategory: ItReportGroup[];
	byDepartment: ItReportGroup[];
	byLocation: ItReportGroup[];
	byAgent: ItReportGroup[];
	byPriority: ItReportGroup[];
	tickets: { code: string; subject: string; requester: string | null; department: string | null; location: string | null; category: string | null; priority: TicketPriority; status: TicketStatus; assignee: string | null; createdAt: string; firstResponseHours: number | null; resolutionHours: number | null; firstResponseTarget: SlaState; resolutionTarget: SlaState; rating: number | null }[];
	assets: {
		byType: { name: string; count: number }[];
		byStatus: { name: string; count: number }[];
		byLocation: { name: string; count: number }[];
		inStock: { id: string; tag: string; type: string; name: string | null; serialNumber: string | null; location: string | null }[];
		inRepair: { id: string; tag: string; type: string; name: string | null; serialNumber: string | null; location: string | null; holder: string | null; since: string }[];
		renewalsDue: { id: string; tag: string; type: string; name: string | null; serialNumber: string | null; location: string | null; renewalDate: string }[];
	};
}
export interface ItTicket {
	sla?: ItSla;
	id: string;
	code: string;
	subject: string;
	description: string;
	status: TicketStatus;
	priority: TicketPriority;
	suggestedPriority: TicketPriority | null;
	category: ItCategory | null;
	requester: ItPerson;
	department: string | null;
	location: string | null;
	assignee: ItPerson | null;
	asset: { id: string; tag: string; type: string; name: string | null } | null;
	linkedTicket: { id: string; code: string } | null;
	attachments: ItFile[];
	resolutionNotes: string | null;
	rating: number | null;
	ratingComment: string | null;
	createdAt: string;
	firstResponseAt: string | null;
	resolvedAt: string | null;
	closedAt: string | null;
	updatedAt: string;
}
export type ItUpdateKind = 'created' | 'comment' | 'internal_note' | 'status' | 'assignment' | 'priority' | 'category' | 'asset' | 'rating';
export interface ItTicketDetail extends ItTicket {
	timeline: { id: string; author: ItPerson; kind: ItUpdateKind; oldValue: string | null; newValue: string | null; body: string | null; attachments: ItFile[]; createdAt: string }[];
	can: { comment: boolean; internalNote: boolean; work: boolean; moves: TicketStatus[]; assignSelf: boolean; assignAnyone: boolean; confirm: boolean; reopen: boolean; rate: boolean; followUp: boolean };
}
export interface ItOptions {
	categories: ItCategory[];
	myAssets: { id: string; tag: string; type: string; name: string | null }[];
	priorities: TicketPriority[];
	can: { seeAll: boolean; work: boolean; assignAnyone: boolean };
}
export interface ItQueueQuery {
	state?: 'open' | 'closed' | 'all';
	status?: string;
	priority?: string;
	categoryId?: string;
	assignee?: string;
	search?: string;
	sort?: 'recent' | 'oldest' | 'priority';
	page?: number;
	limit?: number;
}
export type AssetCondition = 'good' | 'fair' | 'faulty';
export interface ItAsset {
	id: string;
	tag: string;
	type: string;
	make: string | null;
	model: string | null;
	serialNumber: string | null;
	location: string | null;
	assignee: ItPerson | null;
	status: AssetStatus;
	condition: AssetCondition;
	purchaseDate: string | null;
	supplier: string | null;
	/** Only with IT Asset Costs: view. */
	cost?: number | null;
	renewalDate: string | null;
	notes: string | null;
	createdAt: string;
	updatedAt: string;
}
export interface ItAssetDetail extends ItAsset {
	history: { id: string; kind: string; oldValue: string | null; newValue: string | null; note: string | null; ticketId: string | null; by: string | null; at: string }[];
	tickets: { id: string; code: string; subject: string; status: TicketStatus; createdAt: string }[];
}
export interface ItAssetOptions {
	types: { value: string; label: string }[];
	statuses: AssetStatus[];
	conditions: AssetCondition[];
	locations: string[];
	can: { create: boolean; edit: boolean; seeCost: boolean; setCost: boolean; retire: boolean };
}
export type ItAssetInput = Partial<Pick<ItAsset, 'tag' | 'make' | 'model' | 'serialNumber' | 'location' | 'condition' | 'purchaseDate' | 'supplier' | 'renewalDate' | 'notes'>> & { type?: string; cost?: number | null; assigneeId?: string };
export interface ItAssetImport {
	rows: number;
	ready: number;
	created: number;
	problems: { rowNumber: number; problems: string[] }[];
}
export const CONDITION_LABEL: Record<AssetCondition, string> = { good: 'Good', fair: 'Fair', faulty: 'Faulty' };

export type PeopleKind = 'onboarding' | 'offboarding';
export type PeopleStatus = 'requested' | 'in_progress' | 'completed' | 'cancelled';
export const PEOPLE_STATUS_LABEL: Record<PeopleStatus, string> = { requested: 'Requested', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled' };
export interface ItPeopleRequest {
	id: string;
	code: string;
	kind: PeopleKind;
	staff: { id: string | null; name: string };
	department: string | null;
	location: string | null;
	jobTitle: string | null;
	lineManager: ItPerson | null;
	date: string;
	status: PeopleStatus;
	note: string | null;
	requestedBy: ItPerson;
	cancelReason: string | null;
	steps: number;
	stepsDone: number;
	stepsOverdue: number;
	completedAt: string | null;
	createdAt: string;
}
export interface ItPeopleAsset {
	id: string;
	tag: string;
	type: string;
	name: string | null;
	serialNumber: string | null;
	status: AssetStatus;
	condition: AssetCondition;
}
export interface ItPeopleDetail extends ItPeopleRequest {
	checklist: { id: string; title: string; owner: 'it' | 'manager' | 'staff'; dueOn: string | null; done: boolean; doneBy: string | null; doneAt: string | null; note: string | null; action: string | null; canTick: boolean }[];
	assets: ItPeopleAsset[];
	can: { work: boolean; edit: boolean; cancel: boolean };
}
export interface ItMyOnboarding extends ItPeopleRequest {
	mySteps: { id: string; title: string; done: boolean }[];
	assets: ItPeopleAsset[];
}

export interface ItCategoryAdmin {
	id: string;
	name: string;
	sort: number;
	isActive: boolean;
	tickets: number;
}
export interface ItTemplateStep {
	id: string;
	kind: PeopleKind;
	sort: number;
	title: string;
	owner: 'it' | 'manager' | 'staff';
	dueOffsetDays: number;
	action: string | null;
	isActive: boolean;
}
export type ItSlaTargets = Record<TicketPriority, { firstResponse: number; resolution: number }>;
export interface ItHours {
	start: string;
	end: string;
	days: number[];
	utcOffsetMinutes: number;
	label: string;
}

const qs = (o: object) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};
const B = '/api/v1/it-support';

export const itSupportApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getItDashboard: builder.query<{ data: ItDashboard }, { weeks?: number } | void>({
			query: (a) => `/api/v1/it-support/dashboard${a?.weeks ? `?weeks=${a.weeks}` : ''}`,
			providesTags: [TAG],
		}),
		getItOptions: builder.query<{ data: ItOptions }, void>({ query: () => `${B}/options`, providesTags: [TAG] }),
		getMyItTickets: builder.query<{ data: ItTicket[] }, 'open' | 'closed' | 'all'>({ query: (state) => `${B}/my-tickets?state=${state}`, providesTags: [TAG] }),
		getItTickets: builder.query<{ data: ItTicket[]; pagination: { page: number; limit: number; total: number } }, ItQueueQuery>({ query: (q) => `${B}/tickets${qs(q)}`, providesTags: [TAG] }),
		getItAgents: builder.query<{ data: ItPerson[] }, void>({ query: () => `${B}/agents` }),
		getItTicket: builder.query<{ data: ItTicketDetail }, string>({ query: (id) => `${B}/tickets/${id}`, providesTags: [TAG] }),
		getItFileLink: builder.query<{ data: { url: string; absolute: boolean } }, { id: string; update: string; index: number }>({
			query: ({ id, update, index }) => `${B}/tickets/${id}/files?update=${update}&index=${index}`,
		}),
		uploadItFile: builder.mutation<{ data: ItFile }, File>({
			query: (file) => {
				const body = new FormData();
				body.append('file', file);
				return { url: `${B}/uploads`, method: 'POST', body };
			},
		}),
		createItTicket: builder.mutation<{ data: ItTicket }, { categoryId: string; subject: string; description: string; priority?: TicketPriority; assetId?: string; linkedTicketId?: string; attachments?: ItFile[] }>({
			query: (body) => ({ url: `${B}/tickets`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		commentItTicket: builder.mutation<{ data: ItTicketDetail }, { id: string; body: string; attachments?: ItFile[]; internal?: boolean }>({
			query: ({ id, ...body }) => ({ url: `${B}/tickets/${id}/comments`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		assignItTicket: builder.mutation<{ data: ItTicketDetail }, { id: string; assigneeId: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/tickets/${id}/assign`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		moveItTicket: builder.mutation<{ data: ItTicketDetail }, { id: string; status: TicketStatus; note?: string; resolutionNotes?: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/tickets/${id}/status`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateItTicket: builder.mutation<{ data: ItTicketDetail }, { id: string; priority?: TicketPriority; categoryId?: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/tickets/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		confirmItTicket: builder.mutation<{ data: ItTicketDetail }, string>({ query: (id) => ({ url: `${B}/tickets/${id}/confirm`, method: 'POST' }), invalidatesTags: [TAG] }),
		reopenItTicket: builder.mutation<{ data: ItTicketDetail }, { id: string; reason: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/tickets/${id}/reopen`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getMyItAssets: builder.query<{ data: ItAsset[] }, void>({ query: () => `${B}/my-assets`, providesTags: [TAG] }),
		getItAssets: builder.query<{ data: ItAsset[]; pagination: { page: number; limit: number; total: number } }, { search?: string; type?: string; status?: string; location?: string; assignee?: string; includeRetired?: boolean; page?: number; limit?: number }>({
			query: (q) => `${B}/assets${qs(q)}`,
			providesTags: [TAG],
		}),
		getItAssetOptions: builder.query<{ data: ItAssetOptions }, void>({ query: () => `${B}/assets/options`, providesTags: [TAG] }),
		getItAssetPeople: builder.query<{ data: ItPerson[] }, string>({ query: (search) => `${B}/assets/people${qs({ search })}` }),
		getItAsset: builder.query<{ data: ItAssetDetail }, string>({ query: (id) => `${B}/assets/${id}`, providesTags: [TAG] }),
		createItAsset: builder.mutation<{ data: ItAssetDetail }, ItAssetInput & { type: string }>({ query: (body) => ({ url: `${B}/assets`, method: 'POST', body }), invalidatesTags: [TAG] }),
		updateItAsset: builder.mutation<{ data: ItAssetDetail }, ItAssetInput & { id: string }>({ query: ({ id, ...body }) => ({ url: `${B}/assets/${id}`, method: 'PATCH', body }), invalidatesTags: [TAG] }),
		assignItAsset: builder.mutation<{ data: ItAssetDetail }, { id: string; assigneeId?: string; location?: string; note?: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/assets/${id}/assign`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		returnItAsset: builder.mutation<{ data: ItAssetDetail }, { id: string; condition?: AssetCondition; note?: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/assets/${id}/return`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		setItAssetStatus: builder.mutation<{ data: ItAssetDetail }, { id: string; status: 'in_stock' | 'in_repair' | 'lost' | 'retired'; note?: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/assets/${id}/status`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		importItAssets: builder.mutation<{ data: ItAssetImport }, { file: File; commit: boolean }>({
			query: ({ file, commit }) => {
				const body = new FormData();
				body.append('file', file);
				return { url: `${B}/assets/import${commit ? '?commit=1' : ''}`, method: 'POST', body };
			},
			invalidatesTags: [TAG],
		}),
		getItPeople: builder.query<{ data: ItPeopleRequest[]; can: { raise: boolean; seeAll: boolean; work: boolean } }, { kind?: PeopleKind; state?: 'open' | 'done' | 'all'; search?: string }>({
			query: (q) => `${B}/people${qs(q)}`,
			providesTags: [TAG],
		}),
		getItPeopleStaff: builder.query<{ data: ItPerson[] }, string>({ query: (search) => `${B}/people/staff${qs({ search })}` }),
		getMyItOnboarding: builder.query<{ data: ItMyOnboarding[] }, void>({ query: () => `${B}/my-onboarding`, providesTags: [TAG] }),
		getItPeopleRequest: builder.query<{ data: ItPeopleDetail }, string>({ query: (id) => `${B}/people/${id}`, providesTags: [TAG] }),
		createItPeopleRequest: builder.mutation<{ data: ItPeopleDetail }, { kind: PeopleKind; date: string; staffId?: string; staffName?: string; department?: string; location?: string; jobTitle?: string; lineManagerId?: string; note?: string }>({
			query: (body) => ({ url: `${B}/people`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateItPeopleRequest: builder.mutation<{ data: ItPeopleDetail }, { id: string; staffId?: string; jobTitle?: string; date?: string; lineManagerId?: string; note?: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/people/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		tickItPeopleStep: builder.mutation<{ data: ItPeopleDetail }, { id: string; stepId: string; done: boolean; note?: string }>({
			query: ({ id, stepId, ...body }) => ({ url: `${B}/people/${id}/steps/${stepId}`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		issueItPeopleAsset: builder.mutation<{ data: ItPeopleDetail }, { id: string; assetId: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/people/${id}/issue`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		recoverItPeopleAsset: builder.mutation<{ data: ItPeopleDetail }, { id: string; assetId: string; condition?: AssetCondition; lost?: boolean; note?: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/people/${id}/recover`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		cancelItPeopleRequest: builder.mutation<{ data: ItPeopleDetail }, { id: string; reason: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/people/${id}/cancel`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getItReport: builder.query<{ data: ItReport }, { from: string; to: string }>({ query: (q) => `${B}/reports${qs(q)}`, providesTags: [TAG] }),
		getItSettings: builder.query<{ data: { sla: ItSlaTargets; hours: ItHours } }, void>({
			query: () => `${B}/settings`,
			providesTags: [TAG],
		}),
		saveItSettings: builder.mutation<{ data: { sla: ItSlaTargets; hours: ItHours } }, { sla?: ItSlaTargets; hours?: ItHours }>({
			query: (body) => ({ url: `${B}/settings`, method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
		getItAdminCategories: builder.query<{ data: ItCategoryAdmin[] }, void>({ query: () => `${B}/admin/categories`, providesTags: [TAG] }),
		addItCategory: builder.mutation<{ data: ItCategoryAdmin[] }, string>({ query: (name) => ({ url: `${B}/admin/categories`, method: 'POST', body: { name } }), invalidatesTags: [TAG] }),
		updateItCategory: builder.mutation<{ data: ItCategoryAdmin[] }, { id: string; name?: string; isActive?: boolean; sort?: number }>({
			query: ({ id, ...body }) => ({ url: `${B}/admin/categories/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		getItTemplates: builder.query<{ data: ItTemplateStep[] }, PeopleKind>({ query: (kind) => `${B}/admin/templates?kind=${kind}`, providesTags: [TAG] }),
		addItTemplateStep: builder.mutation<{ data: ItTemplateStep[] }, { kind: PeopleKind; title: string; owner: 'it' | 'manager' | 'staff'; dueOffsetDays: number }>({
			query: (body) => ({ url: `${B}/admin/templates`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateItTemplateStep: builder.mutation<{ data: ItTemplateStep[] }, { id: string; title?: string; owner?: 'it' | 'manager' | 'staff'; dueOffsetDays?: number; isActive?: boolean; sort?: number }>({
			query: ({ id, ...body }) => ({ url: `${B}/admin/templates/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		mergeItTicket: builder.mutation<{ data: ItTicketDetail }, { id: string; intoId: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/tickets/${id}/merge`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		rateItTicket: builder.mutation<{ data: ItTicketDetail }, { id: string; rating: number; comment?: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/tickets/${id}/rating`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const {
	useGetItDashboardQuery,
	useGetItOptionsQuery,
	useGetMyItTicketsQuery,
	useGetItTicketsQuery,
	useLazyGetItTicketsQuery,
	useGetItAgentsQuery,
	useGetItTicketQuery,
	useLazyGetItFileLinkQuery,
	useUploadItFileMutation,
	useCreateItTicketMutation,
	useCommentItTicketMutation,
	useAssignItTicketMutation,
	useMoveItTicketMutation,
	useUpdateItTicketMutation,
	useConfirmItTicketMutation,
	useReopenItTicketMutation,
	useRateItTicketMutation,
	useGetMyItAssetsQuery,
	useGetItAssetsQuery,
	useGetItAssetOptionsQuery,
	useGetItAssetPeopleQuery,
	useGetItAssetQuery,
	useCreateItAssetMutation,
	useUpdateItAssetMutation,
	useAssignItAssetMutation,
	useReturnItAssetMutation,
	useSetItAssetStatusMutation,
	useImportItAssetsMutation,
	useGetItPeopleQuery,
	useGetItPeopleStaffQuery,
	useGetMyItOnboardingQuery,
	useGetItPeopleRequestQuery,
	useCreateItPeopleRequestMutation,
	useUpdateItPeopleRequestMutation,
	useTickItPeopleStepMutation,
	useIssueItPeopleAssetMutation,
	useRecoverItPeopleAssetMutation,
	useCancelItPeopleRequestMutation,
	useGetItReportQuery,
	useGetItSettingsQuery,
	useSaveItSettingsMutation,
	useGetItAdminCategoriesQuery,
	useAddItCategoryMutation,
	useUpdateItCategoryMutation,
	useGetItTemplatesQuery,
	useAddItTemplateStepMutation,
	useUpdateItTemplateStepMutation,
	useMergeItTicketMutation,
} = itSupportApi;
