import { baseApi } from './baseApi';
import type { InventoryStage, RepoCaseItem, RepoEvidence, RepoReturnStatus } from './repossessionApi';

// Inventory (API: /api/v1/inventory). Repossession returns received into the
// warehouse as the Inventory Officer's process flow sets out: the gate
// check-in (GRN, barcodes, the driver's signature, photos, the waybill or an
// approved exception), routing through cleaning and QC, the tag, and items
// nobody announced. Shares the Repossession tag so a check-in refreshes the case too.

export type { InventoryStage };
export const STAGE_LABEL: Record<InventoryStage, string> = { cleaning: 'Washing and cleaning', qc: 'With QC / Production', stocked_untested: 'In inventory, to be tested', stocked: 'In inventory' };
/** The components whose barcodes the GRN needs. */
export const NEEDS_BARCODE = /freezer|battery/i;

/**
 * Where a repossessed item stands (the requirements' section 4), worked out on
 * the server from the record; Inventory, Repossession and the sheet share it.
 */
export type ItemStatusKey = 'retrieval_requested' | 'on_the_way' | 'awaiting_gate' | 'received' | 'awaiting_cleaning' | 'cleaning' | 'awaiting_qc' | 'qc' | 'pending_test' | 'qc_completed' | 'in_inventory' | 'cancelled';
export interface ItemStatus {
	key: ItemStatusKey;
	label: string;
}

export interface InventoryReturnRow {
	caseId: string;
	caseNumber: string;
	customerName: string;
	product: string | null;
	assetRef: string | null;
	region: string | null;
	officer: string | null;
	status: RepoReturnStatus;
	/** Lines on the checklist, and the total number of pieces expected. */
	items: number;
	expected: number;
	received: number | null;
	waybills: number;
	handoverLocation: string | null;
	since: string;
	receivedAt: string | null;
	receivedBy: string | null;
	grn: string | null;
	/** False when it arrived without notice (logged at the gate). */
	announced: boolean;
	stage: InventoryStage | null;
	waybillException: 'pending' | 'approved' | 'rejected' | null;
	itemStatus: ItemStatus | null;
	/** Repossession raised a retrieval request; the planned date. */
	requested: boolean;
	plannedDate: string | null;
	driverName: string | null;
	vehicleReg: string | null;
	storageLocation: string | null;
	/** Unannounced: Repossession's details still awaited. */
	queryOpen: boolean;
	signatureRefused: boolean;
	acknowledged: boolean;
}

export interface InventoryReturn extends Omit<InventoryReturnRow, 'waybills' | 'acknowledged' | 'signatureRefused'> {
	phone: string | null;
	address: string | null;
	accountRef: string | null;
	note: string | null;
	location: string | null;
	visit: { at: string | null; reviewStatus: string; assetRef: string | null; condition: string | null; conditionNote: string | null; handoverTo: string | null; handoverLocation: string | null } | null;
	checklist: RepoCaseItem[];
	waybills: RepoEvidence[];
	photos: RepoEvidence[];
	verifiedWith: string | null;
	sku: string | null;
	driver: { name: string; phone: string | null; signedAt: string | null } | null;
	signature: RepoEvidence | null;
	/** The signee refused to sign: why (Inventory's supervisors were told). */
	signatureRefused: string | null;
	/** Repossession acknowledged receipt. */
	acknowledged: { by: string | null; at: string } | null;
	inventoryPhotos: RepoEvidence[];
	grnPhotos: RepoEvidence[];
	exception: { reason: string | null; status: 'pending' | 'approved' | 'rejected'; decidedBy: string | null; decidedAt: string | null; note: string | null } | null;
	dirty: boolean | null;
	qcBusy: boolean | null;
	stageAt: string | null;
	/** Where it can go next. */
	next: InventoryStage[];
	stages: { note: string; at: string; by: string | null }[];
	taggedAt: string | null;
	tagPrints: number;
	/** The retrieval request Repossession raised. */
	request: { at: string; by: string | null; reason: string | null; plannedDate: string | null; authorisedBy: string | null } | null;
	retrievedFrom: string | null;
	authorisedBy: string | null;
	accompanyingOfficer: string | null;
	bookletPage: string | null;
	arrivedAt: string | null;
	verified: { at: string; by: string | null } | null;
	driverRole: string | null;
	query: { open: boolean; closedAt: string | null; closedBy: string | null; note: string | null } | null;
	assignee: { id: string; name: string | null } | null;
	cleaningRecord: CleaningRecord | null;
	qcRecord: QcRecord | null;
	/** The process flow's documentation checklist. */
	documents: { key: string; label: string; done: boolean }[];
}

export interface TimelineEvent {
	id: string;
	kind: string;
	label: string;
	note: string | null;
	at: string;
	by: string | null;
}

export interface VerifyBody {
	caseId: string;
	retrievedFrom: string;
	authorisedBy: string;
	driverName: string;
	driverPhone?: string;
	vehicleReg?: string;
	accompanyingOfficer?: string;
	verifiedWith: string;
}

export interface InventoryReturnList {
	data: InventoryReturnRow[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
	counts: { on_the_way: number; held: number; received: number; short: number; in_progress: number; expected_today: number; open_queries: number; all: number };
}

export interface ReturnsFilter {
	status?: RepoReturnStatus | 'all';
	stage?: InventoryStage;
	search?: string;
	/** Expected on this date (YYYY-MM-DD). */
	expected?: string;
	from?: string;
	to?: string;
	driver?: string;
	storage?: string;
	query?: 'open';
	page?: number;
	limit?: number;
}

export interface FileRef {
	url: string;
}

export type ReturnFileKind = 'photos' | 'grn' | 'waybill' | 'signature';

export interface ReceiveBody {
	caseId: string;
	items: { id: string; received: number; condition?: string | null; note?: string | null; barcodes?: string[] }[];
	location: string;
	note?: string;
	verifiedWith?: string;
	sku?: string;
	driverName: string;
	driverPhone?: string;
	signature?: FileRef;
	/** No signature: why the signee refused. */
	signatureRefused?: string;
	photos: FileRef[];
	grnPhoto?: FileRef;
	waybill?: FileRef & { number?: string };
	waybillException?: string;
	dirty: boolean;
	qcBusy: boolean;
	bookletPage?: string;
	vehicleReg?: string;
	driverRole?: string;
	accompanyingOfficer?: string;
	authorisedBy?: string;
	retrievedFrom?: string;
}

export interface GateCase {
	caseId: string;
	caseNumber: string;
	customerName: string;
	phone: string | null;
	product: string | null;
	assetRef: string | null;
	accountRef: string | null;
	address: string | null;
	region: string | null;
	returnStatus: RepoReturnStatus | null;
}

export interface InventorySettings {
	qcWorkload: 'low' | 'high';
	pendingTestAlertDays: number;
	keyOfficerEmails: string[];
	/** The warehouse's bays and racks to pick from. */
	storageLocations: string[];
	updatedAt: string | null;
}

export interface InventoryDashboardData {
	days: number;
	settings: InventorySettings;
	totals: {
		requestedOpen: number;
		openQueries: number;
		receivedThisWeek: number;
		expectedToday: number;
		onTheWay: number;
		awaitingGate: number;
		receivedTotal: number;
		shortTotal: number;
		awaitingCleaning: number;
		awaitingQc: number;
		pendingTest: number;
		stocked: number;
		unannouncedTotal: number;
		missingWaybillTotal: number;
		refusedSignatureTotal: number;
		pendingAmendments: number;
	};
	period: {
		received: number;
		receivedBefore: number;
		unannounced: number;
		unannouncedBefore: number;
		missingWaybill: number;
		missingWaybillBefore: number;
		total: number;
		totalBefore: number;
	};
	charts: {
		days: { date: string; received: number; unannounced: number; missingWaybill: number }[];
		byStage: { stage: InventoryStage; label: string; count: number }[];
		compliance: {
			clean: number;
			dirty: number;
			signed: number;
			refused: number;
			withWaybill: number;
			missingWaybill: number;
		};
		byRegion: { region: string; total: number; received: number; held: number; unannounced: number; missingWaybill: number }[];
	};
	pendingTestQueue: {
		caseId: string;
		caseNumber: string;
		grn: string | null;
		customerName: string;
		product: string | null;
		storageLocation: string | null;
		daysWaiting: number;
		overThreshold: boolean;
		since: string | null;
	}[];
	recentArrivals: {
		caseId: string;
		caseNumber: string;
		grn: string | null;
		customerName: string;
		product: string | null;
		status: RepoReturnStatus;
		stage: InventoryStage | null;
		announced: boolean;
		missingWaybill: boolean;
		signatureRefused: boolean;
		driverName: string | null;
		at: string | null;
	}[];
}

export interface CleaningRecord {
	washed?: boolean;
	dried?: boolean;
	shrinkWrapped?: boolean;
	notes?: string;
	completedBy?: string | null;
	completedAt?: string | null;
}

export interface QcRecord {
	diagnostics?: string;
	repairsDone?: string;
	partsUsed?: string;
	outcome?: string;
	notes?: string;
	testedBy?: string | null;
	completedAt?: string | null;
}

export interface WorkQueueItem {
	caseId: string;
	caseNumber: string;
	grn: string | null;
	customerName: string;
	product: string | null;
	status: RepoReturnStatus;
	stage: InventoryStage;
	stageLabel: string;
	stageAt: string | null;
	receivedAt: string | null;
	daysInStage: number;
	overThreshold: boolean;
	dirty: boolean | null;
	qcBusy: boolean | null;
	storageLocation: string | null;
	assigneeId: string | null;
	assigneeName: string | null;
	cleaningRecord: CleaningRecord | null;
	qcRecord: QcRecord | null;
	announced: boolean;
	taggedAt: string | null;
	tagReprints: number;
	itemStatus: ItemStatus | null;
}

export interface WorkQueuesResponse {
	settings: InventorySettings;
	counts: { cleaning: number; qc: number; stocked_untested: number; stocked: number; all: number };
	staff: { id: string; name: string }[];
	data: WorkQueueItem[];
}

export interface WorkOrderBody {
	caseId: string;
	assigneeId?: string | null;
	storageLocation?: string | null;
	pullToQc?: boolean;
	cleaning?: { washed?: boolean; dried?: boolean; shrinkWrapped?: boolean; notes?: string; complete?: boolean };
	qc?: { diagnostics?: string; repairsDone?: string; partsUsed?: string; outcome?: string; notes?: string; complete?: boolean };
}

export interface InventoryReportsData {
	days: number;
	pendingTestAlertDays: number;
	dailyReceiving: { day: string; caseId: string; caseNumber: string; grn: string | null; customerName: string; sku: string | null; status: string; stage: string; storageLocation: string }[];
	retrievalsVsReceived: { plannedRetrievals: number; plannedReceived: number; unannouncedTotal: number; stillOnTheWay: number; heldAtGate: number; totalReceived: number };
	unannouncedArrivals: { caseId: string; caseNumber: string; grn: string | null; customerName: string; sku: string | null; driverName: string | null; verifiedWith: string | null; authorisedBy: string | null; status: string; at: string | null }[];
	missingWaybills: { caseId: string; caseNumber: string; grn: string | null; customerName: string; sku: string | null; driverName: string | null; reason: string | null; exceptionStatus: string | null; decisionNote: string | null; at: string | null }[];
	signatureCompliance: { driver: string; signed: number; refused: number; total: number; compliancePct: number }[];
	pendingTestAgeing: { caseId: string; caseNumber: string; grn: string | null; customerName: string; sku: string | null; storageLocation: string; daysWaiting: number; overThreshold: boolean; since: string | null }[];
	turnaround: {
		avgHoursToReceive: number | null;
		avgCleaningHours: number | null;
		avgTotalQcHours: number | null;
		items: { caseId: string; caseNumber: string; grn: string | null; customerName: string; sku: string | null; stage: string; hoursToReceive: number | null; cleaningHours: number | null; totalQcHours: number | null }[];
	};
}

export interface InventoryAmendment {
	id: string;
	field: string;
	oldValue: string | null;
	newValue: string;
	reason: string;
	status: 'pending' | 'approved' | 'rejected';
	requestedBy: string | null;
	requestedAt: string | null;
	decidedBy: string | null;
	decidedAt: string | null;
	decisionNote: string | null;
}

const TAG = { type: 'Repossession' as const, id: 'LIST' };
const qs = (o: Record<string, string | number | undefined>) => {
	const p = Object.entries(o).filter(([, v]) => v !== undefined && v !== '');
	return p.length ? `?${new URLSearchParams(p.map(([k, v]) => [k, String(v)])).toString()}` : '';
};

export const inventoryApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getInventoryDashboard: builder.query<{ data: InventoryDashboardData }, { days?: 7 | 30 | 90 } | void>({
			query: (args) => `api/v1/inventory/dashboard${qs(args ?? {})}`,
			providesTags: [TAG],
		}),
		getInventorySettings: builder.query<{ data: InventorySettings }, void>({
			query: () => 'api/v1/inventory/settings',
			providesTags: [TAG],
		}),
		updateInventorySettings: builder.mutation<{ data: InventorySettings }, Partial<Pick<InventorySettings, 'qcWorkload' | 'pendingTestAlertDays' | 'keyOfficerEmails' | 'storageLocations'>>>({
			query: (body) => ({ url: 'api/v1/inventory/settings', method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		getInventoryWorkQueues: builder.query<WorkQueuesResponse, { queue?: 'all' | InventoryStage; search?: string } | void>({
			query: (args) => `api/v1/inventory/work-queues${qs(args ?? {})}`,
			providesTags: [TAG],
		}),
		updateInventoryWorkOrder: builder.mutation<{ data: { caseId: string; caseNumber: string; from: string | null; to: string | null; stageChanged: boolean; storageLocation: string | null } }, WorkOrderBody>({
			query: ({ caseId, ...body }) => ({ url: `api/v1/inventory/returns/${caseId}/work-order`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		checkInventoryBarcode: builder.query<{ data: { exists: boolean; matches: { caseId: string; caseNumber: string; grn: string | null; customerName: string; itemName: string }[] } }, { code: string; caseId?: string }>({
			query: ({ code, caseId }) => `api/v1/inventory/barcodes/check${qs({ code, caseId })}`,
		}),
		getInventoryReports: builder.query<{ data: InventoryReportsData }, { days?: 7 | 30 | 90 | 365 } | void>({
			query: (args) => `api/v1/inventory/reports${qs(args ?? {})}`,
			providesTags: [TAG],
		}),
		getInventoryAmendments: builder.query<{ data: InventoryAmendment[] }, string>({
			query: (caseId) => `api/v1/inventory/returns/${caseId}/amendments`,
			providesTags: [TAG],
		}),
		requestInventoryAmendment: builder.mutation<{ data: InventoryAmendment }, { caseId: string; field: string; newValue: string; reason: string }>({
			query: ({ caseId, ...body }) => ({ url: `api/v1/inventory/returns/${caseId}/amendments`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		decideInventoryAmendment: builder.mutation<{ data: { id: string; caseId: string; status: string } }, { id: string; approve: boolean; note?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/inventory/amendments/${id}/decide`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getInventoryReturns: builder.query<InventoryReturnList, ReturnsFilter>({
			query: (args) => `api/v1/inventory/returns${qs({ ...args } as Record<string, string | number | undefined>)}`,
			providesTags: [TAG],
		}),
		getInventoryReturn: builder.query<{ data: InventoryReturn; conditions: string[]; canApprove: boolean; canApproveAmendment: boolean }, string>({
			query: (caseId) => `api/v1/inventory/returns/${caseId}`,
			providesTags: [TAG],
		}),
		/** A photo, PDF or signature into private storage; attach the reference with the check-in. */
		uploadInventoryFile: builder.mutation<{ data: { url: string; id: string; contentType: string; size: number } }, File | Blob>({
			query: (file) => {
				const body = new FormData();
				body.append('photo', file, typeof File !== 'undefined' && file instanceof File && file.name ? file.name : 'signature.png');
				return { url: 'api/v1/inventory/uploads', method: 'POST', body };
			},
		}),
		/** The files a Repossessed sheet link opens (photos, GRN, waybill, signature), with fresh links. */
		getReturnFiles: builder.query<{ data: RepoEvidence[] }, { caseId: string; kind: ReturnFileKind }>({
			query: ({ caseId, kind }) => `api/v1/inventory/returns/${caseId}/files/${kind}`,
		}),
		receiveInventoryReturn: builder.mutation<{ data: InventoryReturn }, ReceiveBody>({
			query: ({ caseId, ...body }) => ({ url: `api/v1/inventory/returns/${caseId}/receive`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		decideWaybillException: builder.mutation<{ data: InventoryReturn }, { caseId: string; approve: boolean; note?: string }>({
			query: ({ caseId, ...body }) => ({ url: `api/v1/inventory/returns/${caseId}/exception`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		moveInventoryStage: builder.mutation<{ data: InventoryReturn }, { caseId: string; to: InventoryStage; note?: string; storageLocation?: string }>({
			query: ({ caseId, ...body }) => ({ url: `api/v1/inventory/returns/${caseId}/stage`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		/** It's at the gate: Awaiting Gate Verification. */
		markInventoryArrived: builder.mutation<{ data: InventoryReturn }, string>({
			query: (caseId) => ({ url: `api/v1/inventory/returns/${caseId}/arrived`, method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		/** Verified for Entry: origin, who authorised it, who brought it, who it was confirmed with. */
		verifyInventoryReturn: builder.mutation<{ data: InventoryReturn }, VerifyBody>({
			query: ({ caseId, ...body }) => ({ url: `api/v1/inventory/returns/${caseId}/verify`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		/** A tag print, counted and kept in the history. */
		inventoryTagPrinted: builder.mutation<{ data: { prints: number } }, { caseId: string; copies: number }>({
			query: ({ caseId, copies }) => ({ url: `api/v1/inventory/returns/${caseId}/tag-printed`, method: 'POST', body: { copies } }),
			invalidatesTags: [TAG],
		}),
		closeInventoryQuery: builder.mutation<{ data: InventoryReturn }, { caseId: string; note?: string }>({
			query: ({ caseId, note }) => ({ url: `api/v1/inventory/returns/${caseId}/query/close`, method: 'POST', body: { note } }),
			invalidatesTags: [TAG],
		}),
		/** The item's whole history, request to now, with its files. */
		getInventoryTimeline: builder.query<{ data: { events: TimelineEvent[]; files: RepoEvidence[] } }, string>({
			query: (caseId) => `api/v1/inventory/returns/${caseId}/timeline`,
			providesTags: [TAG],
		}),
		markInventoryTagged: builder.mutation<{ data: { taggedAt: string } }, string>({
			query: (caseId) => ({ url: `api/v1/inventory/returns/${caseId}/tagged`, method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		findGateCases: builder.query<{ data: GateCase[] }, string>({
			query: (search) => `api/v1/inventory/cases${qs({ search })}`,
		}),
		logUnannouncedArrival: builder.mutation<{ data: { caseId: string; already: boolean } }, { caseId: string; verifiedWith?: string; authorisedBy?: string; note?: string }>({
			query: (body) => ({ url: 'api/v1/inventory/arrivals', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		reportUnknownArrival: builder.mutation<{ data: { told: number } }, { customerName?: string; phone?: string; accountRef?: string; product?: string; driverName?: string; note?: string }>({
			query: (body) => ({ url: 'api/v1/inventory/arrivals/unknown', method: 'POST', body }),
		}),
	}),
});

export const {
	useGetInventoryDashboardQuery,
	useGetInventorySettingsQuery,
	useUpdateInventorySettingsMutation,
	useGetInventoryWorkQueuesQuery,
	useUpdateInventoryWorkOrderMutation,
	useLazyCheckInventoryBarcodeQuery,
	useGetInventoryReportsQuery,
	useGetInventoryAmendmentsQuery,
	useRequestInventoryAmendmentMutation,
	useDecideInventoryAmendmentMutation,
	useGetInventoryReturnsQuery,
	useLazyGetInventoryReturnsQuery,
	useGetInventoryReturnQuery,
	useUploadInventoryFileMutation,
	useGetReturnFilesQuery,
	useReceiveInventoryReturnMutation,
	useDecideWaybillExceptionMutation,
	useMoveInventoryStageMutation,
	useMarkInventoryTaggedMutation,
	useMarkInventoryArrivedMutation,
	useVerifyInventoryReturnMutation,
	useInventoryTagPrintedMutation,
	useCloseInventoryQueryMutation,
	useGetInventoryTimelineQuery,
	useFindGateCasesQuery,
	useLogUnannouncedArrivalMutation,
	useReportUnknownArrivalMutation,
} = inventoryApi;
