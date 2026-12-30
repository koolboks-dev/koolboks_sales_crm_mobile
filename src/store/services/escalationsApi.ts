import { baseApi } from './baseApi';

// The spreadsheet-style sheets: the Escalation sheet (/api/v1/escalations, one
// shared table for Customer Success and After Sales) and After Sales'
// Maintenance sheet (/api/v1/maintenance-sheet). Every call names its sheet. The page keeps its own copy of the rows and merges
// what changes (its own saves, and "escalations:changed" from the others).

const TAG = 'Escalations' as const;

export type EscColumnType = 'text' | 'longtext' | 'number' | 'date' | 'datetime' | 'choice' | 'phone' | 'link';
export type EscColor = 'gray' | 'green' | 'amber' | 'red' | 'blue' | 'purple' | 'teal' | 'pink';
export type EscAccess = 'owner' | 'editor' | 'viewer' | 'none';

export interface EscOption {
	label: string;
	color: EscColor;
}

export interface EscColumn {
	id: string;
	/** The built-in columns' stable name (Transfer reads them); null for added ones. */
	key: string | null;
	name: string;
	type: EscColumnType;
	options: EscOption[];
	width: number;
	hidden: boolean;
	position: number;
}

/** A side of a cell's border (the toolbar's Borders). */
export interface EscBorder {
	style: 'thin' | 'medium' | 'thick' | 'dashed' | 'dotted' | 'double';
	color: string;
}
export type EscNumberFormat = 'auto' | 'text' | 'number' | 'percent' | 'scientific' | 'accounting' | 'financial' | 'currency' | 'currencyRounded' | 'date' | 'time' | 'datetime';
/** One cell's format, from the sheet's toolbar (every key optional). */
export interface EscCellStyle {
	b?: boolean;
	i?: boolean;
	u?: boolean;
	s?: boolean;
	color?: string;
	bg?: string;
	font?: string;
	size?: number;
	h?: 'left' | 'center' | 'right';
	v?: 'top' | 'middle' | 'bottom';
	wrap?: 'overflow' | 'wrap' | 'clip';
	rot?: 'none' | 'up' | 'down' | 'vertical' | 'rotateUp' | 'rotateDown';
	fmt?: EscNumberFormat;
	dec?: number;
	border?: { t?: EscBorder; r?: EscBorder; b?: EscBorder; l?: EscBorder };
	/** On a merged block's top-left cell: how many columns and rows it covers. */
	merge?: { cols: number; rows: number };
}

export interface EscRow {
	id: string;
	rowNo: number;
	/** Column id → text. */
	cells: Record<string, string>;
	/** Column id → that cell's format (left out when none). */
	styles?: Record<string, EscCellStyle>;
	source: 'manual' | 'form' | 'import' | 'transfer' | 'gsheet';
	formId: string | null;
	createdAt: string;
	createdBy: string | null;
	updatedAt: string;
	/**
	 * Escalation sheet: copied to the Maintenance sheet (the row stays) as row
	 * rowNo (rowId; removed: that row was deleted). Rows sent before went to a job (jobId).
	 */
	transfer: { jobId: string | null; jobNumber: string | null; rowId?: string | null; rowNo?: number | null; removed?: boolean; at: string | null; by: string | null } | null;
	/** Maintenance sheet: the escalation row it was copied from. */
	link?: { rowId: string; rowNo: number | null; removed: boolean } | null;
	/** Customer interests sheet: the sales agent it was assigned to, and their KoolSpace deal. */
	assignment?: { memberId: string; name: string | null; dealId: string | null; dealCode: string | null };
	deleted?: boolean;
}

export interface EscSheet {
	access: EscAccess;
	/** The sheet's permission module is off for their role: no sheet, shared or not. */
	blocked?: boolean;
	canTransfer?: boolean;
	taskTypes?: string[];
	columns?: EscColumn[];
	rows?: EscRow[];
	total?: number;
	hasMore?: boolean;
	offset?: number;
	/** Forms whose responses land on the sheet (the "Escalation form" button). */
	forms?: { id: string; title: string; department: string }[];
	syncedAt?: string;
}

export interface EscShare {
	memberId: string;
	name: string;
	email: string | null;
	role: 'viewer' | 'editor';
	addedAt: string;
}

/** Someone asking for View or Edit on a sheet (from a link to it). */
export interface EscAccessRequest {
	id: string;
	memberId: string;
	name: string | null;
	email: string | null;
	role: 'viewer' | 'editor';
	message: string | null;
	status: 'pending' | 'approved' | 'declined';
	decidedRole: 'viewer' | 'editor' | null;
	decidedAt: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface EscTransferResult {
	transferred: { rowId: string; rowNo: number; maintenanceRowId: string; maintenanceRowNo: number }[];
	skipped: { rowId: string; rowNo: number | null; reason: string }[];
}

type Data<T> = { data: T };

/** Which sheet: the Escalation sheet, or After Sales' Maintenance sheet. Each has its own columns, rows and share list. */
/** A sheet's live Google Sheet (both ways): its link, who it's shared with, the last sync. */
export interface LiveSheetPerson {
	memberId: string;
	name: string;
	email: string | null;
	googleEmail: string;
	role: 'viewer' | 'editor';
	addedBy: string | null;
	addedAt: string;
}
export type LiveSheet =
	| { live: false }
	| {
			live: true;
			url: string;
			owner: { id: string; name: string | null; googleEmail: string | null };
			paused: boolean;
			rows: number;
			lastSyncedAt: string | null;
			lastPulledAt: string | null;
			lastPulled: number;
			error: { message: string; at: string } | null;
			warning: string | null;
			/** Shared with me in Google (or I made it). */
			mine: boolean;
			people: LiveSheetPerson[];
	  };
export interface LivePersonInput {
	memberId: string;
	role: 'viewer' | 'editor';
	googleEmail?: string;
}
export interface LiveShareResult {
	memberId: string;
	name?: string;
	googleEmail?: string;
	ok: boolean;
	already?: boolean;
	error?: string;
}

/** One of the Customer interests sheet's other tabs (its bottom tabs): a sheet of its own. */
export type InterestTabKey = `kit_${string}`;
export type SheetKey = 'escalation' | 'maintenance' | 'koolspace_interests' | 'crm_leads' | 'repossessed' | InterestTabKey;
export const isInterestTab = (sheet: string): sheet is InterestTabKey => /^kit_[0-9a-f]{8}$/.test(sheet);
const BASES = { escalation: '/api/v1/escalations', maintenance: '/api/v1/maintenance-sheet', koolspace_interests: '/api/v1/customer-interests', crm_leads: '/api/v1/crm-teamspace/sheet', repossessed: '/api/v1/inventory/repossessed-sheet' } as const;
/** Where a sheet's routes are: a tab's under the Customer interests sheet's. */
const BASE = new Proxy({} as Record<SheetKey, string>, {
	get: (_t, sheet: string) => (isInterestTab(sheet) ? `${BASES.koolspace_interests}/tabs/${sheet}` : BASES[sheet as keyof typeof BASES]),
});

export interface InterestTab {
	sheet: InterestTabKey;
	name: string;
}
export interface InterestTabTemplate {
	key: string;
	name: string;
	columns: string[];
}
export interface InterestAssignee {
	id: string;
	name: string;
	email?: string;
}
export interface InterestAssigned {
	rowId: string;
	rowNo: number;
	reference: string;
	agent: { id: string; name: string };
	deal: { id: string; code: string };
	opened: boolean;
}

/**
 * This browser tab, sent with every change (x-sheet-client). The "<sheet>:changed"
 * event names it, so a page skips only its own changes: a transfer made on the
 * Escalation sheet still reloads the Maintenance sheet open in another tab.
 */
export const SHEET_CLIENT_ID = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const TAB = { 'x-sheet-client': SHEET_CLIENT_ID };
type S = { sheet: SheetKey };

export const escalationsApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		getEscalations: build.query<Data<EscSheet>, SheetKey | (S & { limit?: number; offset?: number; search?: string; focusId?: string })>({
			query: (arg) => {
				const sheet = typeof arg === 'string' ? arg : arg.sheet;
				const params = typeof arg === 'object' ? { limit: arg.limit, offset: arg.offset, search: arg.search || undefined, focusId: arg.focusId || undefined } : undefined;
				return { url: BASE[sheet], params };
			},
			providesTags: (_r, _e, arg) => [{ type: TAG, id: typeof arg === 'string' ? arg : arg.sheet }],
		}),
		getEscalationRows: build.query<Data<{ rows: EscRow[]; total: number; hasMore: boolean; offset: number; syncedAt: string }>, S & { limit?: number; offset?: number; search?: string }>({
			query: ({ sheet, ...params }) => ({ url: `${BASE[sheet]}/rows`, params }),
			keepUnusedDataFor: 0,
		}),
		getEscalationRowsSince: build.query<Data<{ rows: EscRow[]; syncedAt: string }>, S & { since: string }>({
			query: ({ sheet, since }) => ({ url: `${BASE[sheet]}/rows`, params: { since } }),
			keepUnusedDataFor: 0,
		}),
		/** at: in at that row number, the rows from there down moving down; left out, at the end. */
		addEscalationRows: build.mutation<Data<EscRow[]>, S & { rows: { cells: Record<string, string> }[]; at?: number }>({
			query: ({ sheet, ...body }) => ({ url: `${BASE[sheet]}/rows`, headers: TAB, method: 'POST', body }),
		}),
		updateEscalationCells: build.mutation<Data<EscRow[]>, S & { changes: { rowId: string; columnId: string; value: string }[] }>({
			query: ({ sheet, ...body }) => ({ url: `${BASE[sheet]}/cells`, headers: TAB, method: 'PATCH', body }),
		}),
		updateEscalationStyles: build.mutation<Data<EscRow[]>, S & { changes: { rowId: string; columnId: string; style: EscCellStyle | null }[] }>({
			query: ({ sheet, ...body }) => ({ url: `${BASE[sheet]}/styles`, headers: TAB, method: 'PATCH', body }),
		}),
		deleteEscalationRows: build.mutation<Data<{ deleted: number }>, S & { ids: string[] }>({
			query: ({ sheet, ...body }) => ({ url: `${BASE[sheet]}/rows/delete`, headers: TAB, method: 'POST', body }),
		}),
		addEscalationColumn: build.mutation<Data<EscColumn>, S & { name: string; type: EscColumnType; options?: EscOption[]; afterId?: string }>({
			query: ({ sheet, ...body }) => ({ url: `${BASE[sheet]}/columns`, headers: TAB, method: 'POST', body }),
		}),
		updateEscalationColumn: build.mutation<Data<EscColumn>, S & { id: string; name?: string; type?: EscColumnType; options?: EscOption[]; width?: number; hidden?: boolean }>({
			query: ({ sheet, id, ...body }) => ({ url: `${BASE[sheet]}/columns/${id}`, headers: TAB, method: 'PATCH', body }),
		}),
		/** Several columns at once; the sheet's own are left (named in `kept`). */
		deleteEscalationColumns: build.mutation<Data<{ ids: string[]; deleted: number; kept: string[] }>, S & { ids: string[] }>({
			query: ({ sheet, ids }) => ({ url: `${BASE[sheet]}/columns/delete`, headers: TAB, method: 'POST', body: { ids } }),
		}),
		deleteEscalationColumn: build.mutation<Data<{ id: string }>, S & { id: string }>({
			query: ({ sheet, id }) => ({ url: `${BASE[sheet]}/columns/${id}`, headers: TAB, method: 'DELETE' }),
		}),
		orderEscalationColumns: build.mutation<Data<EscColumn[]>, S & { ids: string[] }>({
			query: ({ sheet, ids }) => ({ url: `${BASE[sheet]}/columns/order`, headers: TAB, method: 'PUT', body: { ids } }),
		}),
		/** Rows already on the sheet (same Request ID; on the Escalation sheet the same time and phone) are updated, not added again. */
		importEscalations: build.mutation<Data<{ added: number; updated: number; unchanged: number; columnsAdded: string[] }>, S & { headers: string[]; rows: (string | number | null)[][] }>({
			query: ({ sheet, ...body }) => ({ url: `${BASE[sheet]}/import`, headers: TAB, method: 'POST', body }),
		}),
		/** Takes out rows that are exact copies of another (the first one stays), then numbers the rest again. */
		removeEscalationDuplicates: build.mutation<Data<{ removed: number }>, SheetKey>({
			query: (sheet) => ({ url: `${BASE[sheet]}/rows/remove-duplicates`, headers: TAB, method: 'POST' }),
		}),
		/** Escalation rows → new Maintenance sheet rows, linked both ways (the Escalation sheet only). */
		/** placements: the picked columns and where each pastes (the preview); left out, the built-in mapping. */
		transferEscalations: build.mutation<Data<EscTransferResult>, { ids: string[]; taskType: string; placements?: { from: string; to: string }[] }>({
			query: (body) => ({ url: `${BASE.escalation}/transfer`, headers: TAB, method: 'POST', body }),
			// The Maintenance sheet this tab has loaded (the preview, a visit before) is out of date: load it again.
			invalidatesTags: (r) => (r?.data.transferred.length ? [{ type: TAG, id: 'maintenance' }] : []),
		}),
		getEscalationShares: build.query<Data<EscShare[]>, SheetKey>({
			query: (sheet) => `${BASE[sheet]}/shares`,
			providesTags: (_r, _e, sheet) => [{ type: TAG, id: `shares-${sheet}` }],
		}),
		getEscalationShareCandidates: build.query<Data<{ id: string; name: string; email: string | null }[]>, S & { search: string }>({
			query: ({ sheet, search }) => ({ url: `${BASE[sheet]}/shares/candidates`, params: search ? { search } : {} }),
		}),
		/** Share with someone picked (memberId) or typed (email); notify emails them a link (default on). */
		shareEscalations: build.mutation<
			Data<EscShare[]> & { sharedWith: EscShare | null; notified: boolean },
			S & { memberId?: string; email?: string; role: 'viewer' | 'editor'; message?: string; notify?: boolean }
		>({
			query: ({ sheet, ...body }) => ({ url: `${BASE[sheet]}/shares`, method: 'PUT', body }),
			invalidatesTags: (_r, _e, { sheet }) => [
				{ type: TAG, id: `shares-${sheet}` },
				{ type: TAG, id: `live-sheet-${sheet}` },
			],
		}),
		/** My latest request for the sheet (open, or decided in the last 30 days). */
		getMyEscAccessRequest: build.query<Data<EscAccessRequest | null>, SheetKey>({
			query: (sheet) => `${BASE[sheet]}/access-requests/mine`,
			providesTags: (_r, _e, sheet) => [{ type: TAG, id: `my-request-${sheet}` }],
		}),
		/** Ask for View or Edit; the sheet's admins are told (bell, push and email). Asking again updates it. */
		requestEscAccess: build.mutation<Data<EscAccessRequest>, S & { role: 'viewer' | 'editor'; message?: string }>({
			query: ({ sheet, ...body }) => ({ url: `${BASE[sheet]}/access-requests`, method: 'POST', body }),
			// Refused because they already have access ("You already own this sheet"): the page
			// held an old answer, so the sheet is loaded again and opens.
			invalidatesTags: (_r, e, { sheet }) => [{ type: TAG, id: `my-request-${sheet}` }, ...(e ? [{ type: TAG, id: sheet }] : [])],
		}),
		/** The open requests (admins). */
		getEscAccessRequests: build.query<Data<EscAccessRequest[]>, SheetKey>({
			query: (sheet) => `${BASE[sheet]}/access-requests`,
			providesTags: (_r, _e, sheet) => [{ type: TAG, id: `requests-${sheet}` }],
		}),
		/** Approve (as the role given, else the one asked for) or decline. */
		decideEscAccessRequest: build.mutation<Data<unknown>, S & { id: string; approve: boolean; role?: 'viewer' | 'editor' }>({
			query: ({ sheet, id, approve, role }) => ({ url: `${BASE[sheet]}/access-requests/${id}/${approve ? 'approve' : 'decline'}`, method: 'POST', body: approve ? { role } : {} }),
			invalidatesTags: (_r, _e, { sheet }) => [
				{ type: TAG, id: `requests-${sheet}` },
				{ type: TAG, id: `shares-${sheet}` },
			],
		}),
		unshareEscalations: build.mutation<Data<EscShare[]>, S & { memberId: string }>({
			query: ({ sheet, memberId }) => ({ url: `${BASE[sheet]}/shares/${encodeURIComponent(memberId)}`, method: 'DELETE' }),
			invalidatesTags: (_r, _e, { sheet }) => [
				{ type: TAG, id: `shares-${sheet}` },
				{ type: TAG, id: `live-sheet-${sheet}` },
			],
		}),
		// --- A sheet's live Google Sheet (both ways) ---
		getLiveSheet: build.query<Data<LiveSheet>, SheetKey>({
			query: (sheet) => `${BASE[sheet]}/live-sheet`,
			providesTags: (_r, _e, sheet) => [{ type: TAG, id: `live-sheet-${sheet}` }],
		}),
		startLiveSheet: build.mutation<Data<LiveSheet & { shareResults?: LiveShareResult[] }>, S & { people: LivePersonInput[]; message?: string }>({
			query: ({ sheet, ...body }) => ({ url: `${BASE[sheet]}/live-sheet`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { sheet }) => [
				{ type: TAG, id: `live-sheet-${sheet}` },
				{ type: TAG, id: `shares-${sheet}` },
			],
		}),
		addLiveSheetPeople: build.mutation<Data<{ results: LiveShareResult[]; sheet: LiveSheet }>, S & { people: LivePersonInput[]; message?: string }>({
			query: ({ sheet, ...body }) => ({ url: `${BASE[sheet]}/live-sheet/people`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { sheet }) => [
				{ type: TAG, id: `live-sheet-${sheet}` },
				{ type: TAG, id: `shares-${sheet}` },
			],
		}),
		removeLiveSheetPerson: build.mutation<Data<LiveSheet>, S & { memberId: string }>({
			query: ({ sheet, memberId }) => ({ url: `${BASE[sheet]}/live-sheet/people/${encodeURIComponent(memberId)}`, method: 'DELETE' }),
			invalidatesTags: (_r, _e, { sheet }) => [{ type: TAG, id: `live-sheet-${sheet}` }],
		}),
		syncLiveSheet: build.mutation<Data<LiveSheet>, SheetKey>({
			query: (sheet) => ({ url: `${BASE[sheet]}/live-sheet/sync`, method: 'POST' }),
			invalidatesTags: (_r, _e, sheet) => [{ type: TAG, id: `live-sheet-${sheet}` }],
		}),
		pauseLiveSheet: build.mutation<Data<LiveSheet>, S & { paused: boolean }>({
			query: ({ sheet, paused }) => ({ url: `${BASE[sheet]}/live-sheet`, method: 'PATCH', body: { paused } }),
			invalidatesTags: (_r, _e, { sheet }) => [{ type: TAG, id: `live-sheet-${sheet}` }],
		}),
		// The Customer interests sheet's tabs along the bottom.
		getInterestTabs: build.query<Data<{ tabs: InterestTab[]; templates: InterestTabTemplate[] }>, void>({
			query: () => ({ url: `${BASES.koolspace_interests}/sheet-tabs` }),
			providesTags: [{ type: TAG, id: 'interest-tabs' }],
		}),
		addInterestTab: build.mutation<Data<InterestTab>, { name?: string; template: string }>({
			query: (body) => ({ url: `${BASES.koolspace_interests}/sheet-tabs`, headers: TAB, method: 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'interest-tabs' }],
		}),
		renameInterestTab: build.mutation<Data<InterestTab>, { sheet: InterestTabKey; name: string }>({
			query: ({ sheet, name }) => ({ url: `${BASES.koolspace_interests}/sheet-tabs/${sheet}`, headers: TAB, method: 'PATCH', body: { name } }),
			invalidatesTags: [{ type: TAG, id: 'interest-tabs' }],
		}),
		removeInterestTab: build.mutation<Data<{ sheet: string }>, InterestTabKey>({
			query: (sheet) => ({ url: `${BASES.koolspace_interests}/sheet-tabs/${sheet}`, headers: TAB, method: 'DELETE' }),
			invalidatesTags: [{ type: TAG, id: 'interest-tabs' }],
		}),
		// Right-click → Assign: the Sales people, and the assignment (opens or moves the deal).
		getInterestAssignees: build.query<Data<InterestAssignee[]>, void>({
			query: () => ({ url: `${BASES.koolspace_interests}/assignees` }),
		}),
		assignInterest: build.mutation<Data<InterestAssigned>, { rowId: string; memberId: string }>({
			query: ({ rowId, memberId }) => ({ url: `${BASES.koolspace_interests}/rows/${rowId}/assign`, headers: TAB, method: 'POST', body: { memberId } }),
		}),
		stopLiveSheet: build.mutation<Data<LiveSheet>, S & { removeAccess: boolean }>({
			query: ({ sheet, removeAccess }) => ({ url: `${BASE[sheet]}/live-sheet?removeAccess=${removeAccess}`, method: 'DELETE' }),
			invalidatesTags: (_r, _e, { sheet }) => [{ type: TAG, id: `live-sheet-${sheet}` }],
		}),
	}),
});

export const {
	useGetEscalationsQuery,
	useGetEscalationRowsQuery,
	useLazyGetEscalationRowsQuery,
	useLazyGetEscalationRowsSinceQuery,
	useAddEscalationRowsMutation,
	useUpdateEscalationCellsMutation,
	useUpdateEscalationStylesMutation,
	useDeleteEscalationRowsMutation,
	useAddEscalationColumnMutation,
	useUpdateEscalationColumnMutation,
	useDeleteEscalationColumnMutation, useDeleteEscalationColumnsMutation,
	useOrderEscalationColumnsMutation,
	useImportEscalationsMutation,
	useRemoveEscalationDuplicatesMutation,
	useTransferEscalationsMutation,
	useGetEscalationSharesQuery,
	useGetEscalationShareCandidatesQuery,
	useShareEscalationsMutation,
	useUnshareEscalationsMutation,
	useGetMyEscAccessRequestQuery,
	useRequestEscAccessMutation,
	useGetEscAccessRequestsQuery,
	useDecideEscAccessRequestMutation,
	useGetLiveSheetQuery,
	useStartLiveSheetMutation,
	useAddLiveSheetPeopleMutation,
	useRemoveLiveSheetPersonMutation,
	useSyncLiveSheetMutation,
	usePauseLiveSheetMutation,
	useStopLiveSheetMutation,
	useGetInterestTabsQuery,
	useAddInterestTabMutation,
	useRenameInterestTabMutation,
	useRemoveInterestTabMutation,
	useGetInterestAssigneesQuery,
	useAssignInterestMutation,
} = escalationsApi;
