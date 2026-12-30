import { baseApi } from './baseApi';
import { apiBaseUrl } from '@/utils/apiBase';
import { TOKEN_KEY } from '@/utils/storageKeys';
import type { TeamMap } from './managerApi';

// Repossession & Field Operations (API: /api/v1/repossession). Its own
// repo_* tables; every answer is already limited to what the person may see
// (every region, their regions, or their own work).

export type RepoOutcome = 'repossessed' | 'client_paid' | 'unable_to_retrieve';
export type RepoAssignmentStatus = 'assigned' | 'in_progress' | 'completed' | 'cancelled';
export type RepoReviewStatus = 'draft' | 'submitted' | 'correction_requested' | 'approved' | 'rejected';

export const OUTCOME_LABEL: Record<RepoOutcome, string> = {
	repossessed: 'Repossessed',
	client_paid: 'Client paid',
	unable_to_retrieve: 'Unable to retrieve',
};
export const REVIEW_LABEL: Record<RepoReviewStatus, string> = {
	draft: 'Draft',
	submitted: 'Awaiting review',
	correction_requested: 'Correction requested',
	approved: 'Approved',
	rejected: 'Rejected',
};
export const ASSIGNMENT_STATUS_LABEL: Record<RepoAssignmentStatus, string> = {
	assigned: 'Assigned',
	in_progress: 'In progress',
	completed: 'Completed',
	cancelled: 'Cancelled',
};

export interface RepoMe {
	department: 'REPOSSESSION';
	allRegions: boolean;
	regionIds: string[];
	own: boolean;
	can: Record<string, { view: boolean; create: boolean; edit: boolean; delete: boolean }>;
	/** The person's own availability (officer profile). */
	availability: RepoAvailability;
}

export interface RepoOptions {
	regions: { id: string; name: string }[];
	officers: { id: string; name: string }[];
	taskTypes: string[];
	own: boolean;
	allRegions: boolean;
	/** The photos each outcome needs before the visit can be submitted. */
	evidenceRules: Partial<Record<RepoOutcome, EvidenceKind[]>>;
	expenseCategories: string[];
	/** Where Finance can say they checked a payment. */
	checkedAgainst: string[];
	/** Components the case checklist suggests (anything else can be typed). */
	itemSuggestions?: string[];
}

export interface RepoDashboardFilters {
	from?: string;
	to?: string;
	regionId?: string;
	officerId?: string;
	taskType?: string;
	status?: RepoAssignmentStatus;
	outcome?: RepoOutcome;
}

export type RepoTrendKey = 'assigned' | 'completed' | 'visits' | 'repossessed' | 'paid' | 'unable';

export interface RepoDashboard {
	period: { from: string; to: string; days: number; bucket: 'day' | 'week' };
	/** For the headline cards: day by day (at least 14 days), and this period's and the previous period's totals. */
	trend: {
		series: Record<RepoTrendKey, number[]>;
		now: Record<RepoTrendKey, number>;
		before: Record<RepoTrendKey, number>;
		previous: { from: string; to: string };
	};
	definitions: Record<string, string>;
	tasks: { assigned: number; completed: number; completionRate: number | null; outstanding: number; overdueTasks: number; overdueCases: number };
	outcomes: {
		attempted: number;
		repossessed: number;
		paidVerified: number;
		paidPending: number;
		unable: number;
		resolved: number;
		repossessionRate: number | null;
		paymentRate: number | null;
		visits: number;
	};
	target: { value: number | null; actual: number; achievement: number | null };
	money: {
		budgetRequested: number;
		budgetApproved: number;
		budgetsPending: number;
		floatIssued: number;
		floatReturned: number;
		floatOutstanding: number;
		floatsOpen: number;
		floatsReconciled: number;
		expensesApproved: number;
		expensesPending: number;
		expensesPendingAmount: number;
		expensesReturned: number;
		budgetUtilisation: number | null;
		variance: number;
	};
	resources: {
		id: string;
		name: string;
		unit: string;
		sensitive: boolean;
		/** Security details hidden from this person: only the count shows. */
		restricted: boolean;
		requested: number;
		approved: number | null;
		deployed: number | null;
		actual: number | null;
		requestedCost: number | null;
		actualCost: number | null;
	}[];
	exceptions: {
		pendingReviews: number;
		corrections: number;
		missingEvidence: number;
		unfinishedVisits: number;
		paymentsToVerify: number;
		paymentsToVerifyAmount: number;
		budgetsToApprove: number;
		expensesToReview: number;
		overdueCases: number;
	};
	byRegion: { id: string; name: string; assigned: number; completed: number; attempted: number; repossessed: number; paid: number; unable: number; resolved: number; target: number | null; achievement: number | null }[];
	byOfficer: {
		id: string;
		name: string;
		regions: string | null;
		assigned: number;
		completed: number;
		completionRate: number | null;
		visits: number;
		repossessed: number;
		paid: number;
		unable: number;
		resolved: number;
		target: number | null;
		achievement: number | null;
	}[];
	byDay: { day: string; visits: number; repossessed: number; paid: number; unable: number }[];
	byTaskType: { label: string; count: number; completed: number }[];
	recent: {
		id: string;
		caseId: string;
		caseNumber: string;
		/** Null for people who may only see totals. */
		customerName: string | null;
		officerName: string | null;
		region: string | null;
		outcome: RepoOutcome | null;
		reviewStatus: RepoReviewStatus;
		at: string;
	}[];
}


export type GpsStatus = 'ok' | 'denied' | 'unavailable' | 'poor';
export interface GpsBody {
	status?: GpsStatus;
	lat?: number;
	lng?: number;
	accuracyM?: number;
}
export type EvidenceKind = 'asset_photo' | 'serial_photo' | 'location_photo' | 'payment_proof' | 'handover_form' | 'receipt' | 'waybill' | 'inventory_photo' | 'grn_photo' | 'driver_signature' | 'other';
export const EVIDENCE_LABEL: Record<EvidenceKind, string> = {
	asset_photo: 'Photo of the asset',
	serial_photo: 'Photo of the serial number',
	location_photo: 'Photo of the location',
	payment_proof: 'Proof of payment',
	handover_form: 'Signed handover form',
	receipt: 'Receipt',
	waybill: 'Waybill',
	inventory_photo: 'Photo at the warehouse',
	grn_photo: 'Signed GRN',
	driver_signature: "Driver's signature",
	other: 'Other',
};
export const CONDITIONS = ['Good', 'Fair', 'Damaged', 'Not working'];
export const UNABLE_REASONS = ['Customer not at the address', 'Address not found', 'Shop or house locked', 'Customer refused', 'Asset not on site', 'Security risk', 'Other'];

export interface RepoCaseSummary {
	id: string;
	caseNumber: string;
	customerName: string;
	phone: string | null;
	address: string | null;
	product: string | null;
	assetRef: string | null;
	amountOwed: number | null;
	daysOverdue: number | null;
	status: string;
	outcome: RepoOutcome | null;
	location: { lat: number; lng: number } | null;
	myLastVisit: { id: string; ref: string | null; startedAt: string; endedAt: string | null; outcome: RepoOutcome | null; reviewStatus: RepoReviewStatus; reviewNote: string | null } | null;
}

export interface MyAssignment {
	id: string;
	reference: string;
	date: string;
	region: string | null;
	taskType: string;
	priority: 'low' | 'normal' | 'high' | 'urgent';
	instructions: string | null;
	deadline: string | null;
	target: number | null;
	status: RepoAssignmentStatus;
	officers: { id: string; name: string }[];
	cases: RepoCaseSummary[];
}

export interface RepoEvidence {
	id: string;
	visitId: string | null;
	kind: EvidenceKind;
	label: string;
	fileName: string | null;
	contentType: string | null;
	sizeBytes: number | null;
	takenAt: string | null;
	/** device: chosen from the phone (taken earlier), not with the camera during the visit. Null on older evidence. */
	source?: 'camera' | 'device' | null;
	uploadedBy: string | null;
	uploadedById?: string | null;
	uploadedAt: string;
	/** A private link that works for about five minutes. */
	link: string | null;
}

export interface RepoVisit {
	id: string;
	ref: string | null;
	caseId: string;
	assignmentId: string | null;
	officerId: string;
	officerName: string | null;
	startedAt: string;
	endedAt: string | null;
	start: { gps: GpsStatus; lat: number | null; lng: number | null; accuracyM: number | null };
	end: { gps: GpsStatus | null; lat: number | null; lng: number | null; accuracyM: number | null } | null;
	distanceM: number | null;
	notes: string | null;
	outcome: RepoOutcome | null;
	details: Record<string, string | undefined>;
	reviewStatus: RepoReviewStatus;
	reviewNote: string | null;
	reviewedBy: string | null;
	reviewedAt: string | null;
	submittedAt: string | null;
	resubmissions: number;
	evidence?: RepoEvidence[];
}

export interface RepoCase extends RepoCaseSummary {
	accountRef: string | null;
	region: string | null;
	regionId: string | null;
	source: 'upload' | 'manual';
	resolvedAt: string | null;
	closedAt: string | null;
	closeReason: string | null;
	createdAt: string;
	assignments: { id: string; reference: string; date: string; taskType: string; status: RepoAssignmentStatus; deadline: string | null }[];
	visits: RepoVisit[];
	payments: { id: string; visitId: string | null; reference: string; amount: number; paidOn: string | null; status: 'pending' | 'verified' | 'rejected'; verifiedBy: string | null; verifiedAt: string | null; note: string | null }[];
	history: { id: string; kind: string; from: string | null; to: string | null; note: string | null; actor: string | null; at: string }[];
	/** The checklist: every component expected back, what the officer collected and what Inventory counted. */
	items?: RepoCaseItem[];
	/** The recovered items' trip to the inventory location (null until something is repossessed). */
	return?: RepoReturnInfo | null;
	/** Waybills the officer uploaded on the case, newest first. */
	waybills?: RepoEvidence[];
}

export interface RepoCaseItem {
	id: string;
	name: string;
	quantity: number;
	/** What the officer collected (on the repossessed visit). */
	collected: number | null;
	/** What Inventory counted on arrival, and its state. */
	received: number | null;
	condition: string | null;
	note: string | null;
	/** The barcodes or serials Inventory scanned or typed. */
	barcodes?: string[];
}
/** held: at the warehouse gate without a waybill, waiting for an Inventory Admin. */
export type RepoReturnStatus = 'on_the_way' | 'held' | 'received' | 'short' | 'cancelled';
export const RETURN_STATUS_LABEL: Record<RepoReturnStatus, string> = { on_the_way: 'On the way to Inventory', held: 'Held at the gate (no waybill)', received: 'Received by Inventory', short: 'Items missing', cancelled: 'Cancelled' };
export interface RepoReturnInfo {
	status: RepoReturnStatus;
	receivedBy: string | null;
	receivedAt: string | null;
	location: string | null;
	note: string | null;
	since: string;
	/** The Goods Received Note's number (GRN-00012) and where the item is now. */
	grn?: string | null;
	stage?: InventoryStage | null;
	/** The signee refused to sign at the gate: why. */
	signatureRefused?: string | null;
	/** Repossession acknowledged receipt: who and when. */
	acknowledged?: { by: string | null; at: string } | null;
	/** Where the item stands now (Inventory's statuses), shared with Inventory. */
	itemStatus?: { key: string; label: string } | null;
	announced?: boolean;
	/** The retrieval request Repossession raised before the visit. */
	request?: RetrievalRequestInfo | null;
	storageLocation?: string | null;
	queryOpen?: boolean;
}
export interface RetrievalRequestInfo {
	at: string;
	plannedDate: string | null;
	reason: string | null;
	authorisedBy: string | null;
	driverName: string | null;
	driverPhone: string | null;
	vehicleReg: string | null;
	sku: string | null;
}
export interface RetrievalRequestBody {
	caseId: string;
	plannedDate: string;
	reason: string;
	authorisedBy: string;
	authorisedById?: string;
	driverName?: string;
	driverPhone?: string;
	vehicleReg?: string;
	sku?: string;
	serial?: string;
}
export interface RetrievalRow {
	caseId: string;
	caseNumber: string;
	customerName: string;
	location: string | null;
	product: string | null;
	region: string | null;
	plannedDate: string | null;
	reason: string | null;
	driverName: string | null;
	vehicleReg: string | null;
	authorisedBy: string | null;
	requestedBy: string | null;
	requestedAt: string;
	grn: string | null;
	status: RepoReturnStatus;
	itemStatus: { key: string; label: string } | null;
	acknowledged: boolean;
}
export type InventoryStage = 'cleaning' | 'qc' | 'stocked_untested' | 'stocked';
export interface RepoChecklistLine {
	name: string;
	quantity: number;
}

export interface FinishVisitBody {
	visit: { id?: string; ref?: string };
	gps?: GpsBody;
	notes?: string;
	outcome: RepoOutcome;
	/** items: the officer's collected count per checklist item (repossessed). */
	details?: Record<string, string | undefined | { id: string; collected: number }[]>;
	payment?: { reference?: string; amount?: number; paidOn?: string };
	clientRef?: string;
}


export type RepoCaseStatus = 'open' | 'assigned' | 'in_progress' | 'pending_review' | 'resolved' | 'closed';
export const CASE_STATUS_LABEL: Record<RepoCaseStatus, string> = {
	open: 'Open',
	assigned: 'Assigned',
	in_progress: 'In progress',
	pending_review: 'Waiting for review',
	resolved: 'Resolved',
	closed: 'Closed',
};

export interface RepoCaseRow {
	id: string;
	caseNumber: string;
	customerName: string;
	phone: string | null;
	address: string | null;
	accountRef: string | null;
	product: string | null;
	assetRef: string | null;
	amountOwed: number | null;
	daysOverdue: number | null;
	regionId: string | null;
	region: string | null;
	status: RepoCaseStatus;
	outcome: RepoOutcome | null;
	source: 'upload' | 'manual';
	customerId: string | null;
	officers: { id: string; name: string }[];
	lastVisitAt: string | null;
	visits: number;
	createdAt: string;
	updatedAt: string;
}

export interface RepoCaseList {
	data: RepoCaseRow[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
	counts: { active: number; open: number; pending_review: number; resolved: number; closed: number; all: number };
}

export interface RepoCaseInput {
	customerName?: string;
	phone?: string | null;
	address?: string | null;
	accountRef?: string | null;
	product?: string | null;
	assetRef?: string | null;
	amountOwed?: number | null;
	daysOverdue?: number | null;
	regionId?: string;
	/** Replaces the case's checklist. */
	items?: RepoChecklistLine[];
}

export interface CaseImportResult {
	summary: { rows: number; create: number; update: number; skip: number; invalid: number };
	rows: {
		rowNumber: number;
		action: 'create' | 'update' | 'skip' | 'invalid';
		errors: string[];
		caseNumber: string | null;
		note: string | null;
		values: { accountRef: string; customerName: string; phone: string; region: string; regionName: string | null; amountOwed: number | null; daysOverdue: number | null };
	}[];
	applied?: boolean;
	result?: { created: number; updated: number };
}


export type RepoPriority = 'low' | 'normal' | 'high' | 'urgent';
export const PRIORITY_LABEL: Record<RepoPriority, string> = { urgent: 'Urgent', high: 'High', normal: 'Normal', low: 'Low' };

export interface RepoAssignmentRow {
	id: string;
	reference: string;
	date: string;
	regionId: string;
	region: string | null;
	taskType: string;
	priority: RepoPriority;
	instructions: string | null;
	deadline: string | null;
	target: number | null;
	status: RepoAssignmentStatus;
	officers: { id: string; name: string }[];
	caseCount: number;
	visitedCount: number;
	completedAt: string | null;
	cancelledAt: string | null;
	cancelReason: string | null;
	createdBy: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface RepoAssignmentList {
	data: RepoAssignmentRow[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
	counts: { open: number; assigned: number; in_progress: number; completed: number; cancelled: number; all: number };
}

export interface RepoAssignmentDetail extends RepoAssignmentRow {
	cases: {
		id: string;
		caseNumber: string;
		customerName: string;
		phone: string | null;
		address: string | null;
		amountOwed: number | null;
		daysOverdue: number | null;
		status: RepoCaseStatus;
		outcome: RepoOutcome | null;
		lastVisit: { officer: string | null; endedAt: string | null; outcome: RepoOutcome | null; reviewStatus: RepoReviewStatus } | null;
	}[];
	history: { id: string; kind: string; from: string | null; to: string | null; note: string | null; actor: string | null; caseNumber: string | null; at: string }[];
}

export interface RepoOfficerLoad {
	id: string;
	name: string;
	regionIds: string[];
	availability: 'available' | 'busy' | 'on_leave' | 'off';
	employmentStatus: 'active' | 'probation' | 'suspended' | 'exited';
	canAssign: boolean;
	openCases: number;
	todayAssignments: number;
}

export interface RepoAssignmentInput {
	date: string;
	regionId: string;
	taskType: string;
	priority?: RepoPriority;
	instructions?: string | null;
	deadline?: string | null;
	target?: number | null;
	caseIds: string[];
	officerIds: string[];
	clientRef?: string;
}


export interface RepoReviewItem extends RepoVisit {
	caseNumber: string;
	customerName: string;
	amountOwed: number | null;
	region: string | null;
	officerName: string | null;
	reviewedByName: string | null;
	evidenceCount: number;
	missingEvidence: string[];
	payment: { reference: string; amount: number; status: 'pending' | 'verified' | 'rejected' } | null;
}

export interface RepoReviewList {
	data: RepoReviewItem[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
	counts: Record<'submitted' | 'correction_requested' | 'approved' | 'rejected', number>;
}

export type ReviewDecision = 'approve' | 'correct' | 'reject';


export type RepoAvailability = 'available' | 'busy' | 'on_leave' | 'off';
export type RepoEmployment = 'active' | 'probation' | 'suspended' | 'exited';
export const AVAILABILITY_LABEL: Record<RepoAvailability, string> = { available: 'Available', busy: 'Busy', on_leave: 'On leave', off: 'Off duty' };
export const EMPLOYMENT_LABEL: Record<RepoEmployment, string> = { active: 'Active', probation: 'On probation', suspended: 'Suspended', exited: 'Left' };

export interface RepoOfficer {
	id: string;
	name: string;
	email: string | null;
	roleName: string | null;
	hasProfile: boolean;
	regionIds: string[];
	regions: string[];
	supervisorId: string | null;
	supervisor: string | null;
	availability: RepoAvailability;
	employmentStatus: RepoEmployment;
	phone: string | null;
	notes: string | null;
	openCases: number;
	visits30: number;
	resolved30: number;
	lastVisitAt: string | null;
	updatedAt: string | null;
}

export interface RepoOfficerDetail extends RepoOfficer {
	assignments: { id: string; reference: string; date: string; taskType: string; status: RepoAssignmentStatus; priority: RepoPriority; region: string | null; cases: number }[];
	visits: { id: string; caseId: string; caseNumber: string; customerName: string; endedAt: string; outcome: RepoOutcome | null; reviewStatus: RepoReviewStatus; gps: GpsStatus }[];
}

export interface RepoOfficerInput {
	regionIds?: string[];
	supervisorId?: string | null;
	availability?: RepoAvailability;
	employmentStatus?: RepoEmployment;
	phone?: string | null;
	notes?: string | null;
}


export type RepoBudgetStatus = 'pending_manager' | 'pending_finance' | 'approved' | 'rejected' | 'cancelled';
export const BUDGET_STATUS_LABEL: Record<RepoBudgetStatus, string> = {
	pending_manager: 'Waiting for the manager',
	pending_finance: 'Waiting for Finance',
	approved: 'Approved',
	rejected: 'Rejected',
	cancelled: 'Cancelled',
};

export interface RepoFloat {
	id: string;
	budgetId: string;
	budgetPurpose: string | null;
	region: string | null;
	officerId: string;
	officer: string | null;
	amount: number;
	issuedAt: string;
	issuedBy: string | null;
	disbursementRef: string | null;
	spent: number;
	pending: number;
	pendingCount: number;
	returned: number;
	/** Issued − approved expenses − returned. Negative: the company owes the officer. */
	outstanding: number;
	status: 'open' | 'reconciled';
	reconciledBy: string | null;
	reconciledAt: string | null;
	reconcileNote: string | null;
}

export interface RepoBudget {
	id: string;
	reference: string;
	regionId: string;
	region: string | null;
	assignmentId: string | null;
	assignment: string | null;
	purpose: string;
	periodStart: string;
	periodEnd: string;
	requestedAmount: number;
	approvedAmount: number | null;
	status: RepoBudgetStatus;
	requestedBy: string | null;
	requestedById: string;
	managerBy: string | null;
	managerAt: string | null;
	financeBy: string | null;
	financeAt: string | null;
	rejectReason: string | null;
	floatsIssued: number;
	spent: number;
	leftToIssue: number | null;
	variance: number | null;
	utilisation: number | null;
	createdAt: string;
	can: { decide: boolean; stage: 'manager' | 'finance' | null; cancel: boolean; issueFloat: boolean };
	floats?: RepoFloat[];
}

export type RepoBudgetView = 'mine' | 'pending' | 'approved' | 'closed' | 'all';
export interface RepoBudgetList {
	data: RepoBudget[];
	totals: { requested: number; approved: number; issued: number; spent: number };
	waitingForMe: number;
}


export type RepoExpenseStatus = 'submitted' | 'approved' | 'rejected' | 'returned';
export const EXPENSE_STATUS_LABEL: Record<RepoExpenseStatus, string> = { submitted: 'Waiting for a decision', approved: 'Approved', rejected: 'Rejected', returned: 'Returned for correction' };

export interface RepoExpense {
	id: string;
	officerId: string;
	officer: string | null;
	floatId: string | null;
	floatAmount: number | null;
	budgetPurpose: string | null;
	region: string | null;
	assignmentId: string | null;
	assignment: string | null;
	caseId: string | null;
	caseNumber: string | null;
	category: string;
	amount: number;
	expenseDate: string;
	description: string;
	status: RepoExpenseStatus;
	reviewNote: string | null;
	decidedBy: string | null;
	decidedAt: string | null;
	/** With links (5 minutes) on the detail; names only in the list. */
	receipts: { id: string; fileName: string | null; contentType: string | null; link?: string | null }[];
	createdAt: string;
	updatedAt: string;
	can: { decide: boolean; fix: boolean };
}

export interface RepoExpenseList {
	data: RepoExpense[];
	totals: Record<RepoExpenseStatus, { count: number; amount: number }>;
}

export interface RepoExpenseInput {
	floatId?: string | null;
	category: string;
	amount: number;
	expenseDate: string;
	description: string;
	assignmentId?: string;
	caseId?: string;
	receipt: { url: string };
	clientRef?: string;
}


export type RepoPaymentStatus = 'pending' | 'verified' | 'rejected';
export interface RepoPayment {
	id: string;
	caseId: string;
	caseNumber: string;
	customerName: string;
	accountRef: string | null;
	amountOwed: number | null;
	region: string | null;
	visitId: string | null;
	visitReview: RepoReviewStatus | null;
	visitAt: string | null;
	reference: string;
	amount: number;
	paidOn: string | null;
	status: RepoPaymentStatus;
	reportedBy: string | null;
	reportedAt: string;
	proofs: number;
	verifiedBy: string | null;
	verifiedAt: string | null;
	checkedAgainst: string | null;
	note: string | null;
	can: { decide: boolean };
}
export interface RepoPaymentList {
	data: RepoPayment[];
	totals: Record<RepoPaymentStatus, { count: number; amount: number }>;
}


export type RepoResourceStatus = 'requested' | 'approved' | 'deployed' | 'completed' | 'rejected';
export const RESOURCE_STATUS_LABEL: Record<RepoResourceStatus, string> = { requested: 'Requested', approved: 'Approved', deployed: 'Deployed', completed: 'Completed', rejected: 'Rejected' };
export interface RepoResourceCategory {
	id: string;
	name: string;
	unit: string;
	sensitive: boolean;
	active: boolean;
}
export interface RepoResource {
	id: string;
	categoryId: string | null;
	category: string;
	unit: string;
	sensitive: boolean;
	/** A security request this person may not see the details of: only that it exists and how many. */
	restricted: boolean;
	region: string | null;
	assignmentId: string | null;
	assignment: string | null;
	requestedQty: number;
	approvedQty: number | null;
	deployedQty: number | null;
	actualQty: number | null;
	requestedCost: number | null;
	actualCost: number | null;
	status: RepoResourceStatus;
	neededOn: string | null;
	details: string | null;
	requestedBy: string | null;
	approvedBy: string | null;
	approvedAt: string | null;
	createdAt: string;
	can: { approve: boolean; deploy: boolean; complete: boolean };
}


export type RepoReportDataset = 'summary' | 'regions' | 'officers' | 'visits' | 'overdue' | 'money' | 'expenses' | 'resources' | 'exceptions' | 'adamson';
export interface RepoReport {
	dataset: RepoReportDataset;
	name: string;
	about: string;
	period: { from: string; to: string };
	columns: { key: string; label: string }[];
	rows: Record<string, string | number>[];
}


export interface RepoTarget {
	id: string;
	scope: 'company' | 'region' | 'officer';
	regionId: string | null;
	region: string | null;
	officerId: string | null;
	officer: string | null;
	period: 'daily' | 'weekly' | 'monthly';
	value: number;
	effectiveFrom: string;
	setBy: string | null;
}
export interface RepoSettings {
	settings: { financeApprovalOver: number; overdueDays: number; evidenceRules: Partial<Record<RepoOutcome, EvidenceKind[]>>; updatedAt: string | null; updatedBy: string | null };
	evidenceKinds: { value: EvidenceKind; label: string }[];
	taskTypes: { id: string; name: string; active: boolean; sort: number; used: number }[];
	resourceCategories: (RepoResourceCategory & { used: number })[];
	targets: { current: RepoTarget[]; upcoming: RepoTarget[] };
}

// ---- Field activities, team map and the daily float (km claims), for the Leads.

export interface RepoFieldVisit {
	id: string;
	officer: { id: string; name: string };
	case: { id: string; number: string; customerName: string; address: string | null };
	assignment: { id: string; reference: string; taskType: string } | null;
	startedAt: string;
	endedAt: string | null;
	startGps: GpsStatus;
	endGps: GpsStatus | null;
	/** How far the start was from the customer's saved location. */
	distanceM: number | null;
	outcome: RepoOutcome | null;
	reviewStatus: RepoReviewStatus;
	evidence: number;
	notes: string | null;
}
export interface RepoOfficerDay {
	officer: { id: string; name: string };
	/** Only when the range is one day. */
	clockInAt: string | null;
	visits: number;
	finished: number;
	open: number;
	repossessed: number;
	clientPaid: number;
	unable: number;
	approved: number;
	withoutGps: number;
	firstAt: string | null;
	lastAt: string | null;
}
export interface RepoFieldActivities {
	from: string;
	to: string;
	summary: RepoOfficerDay[];
	data: RepoFieldVisit[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
}

export type RepoFloatStatus = 'submitted' | 'approved' | 'rejected' | 'paid';
export const FLOAT_STATUS_LABEL: Record<RepoFloatStatus, string> = { submitted: 'Waiting for approval', approved: 'Approved, to pay', rejected: 'Rejected', paid: 'Paid' };
export interface RepoFloatStop {
	type: 'clock_in' | 'visit' | 'visit_end';
	title: string;
	address: string | null;
	time: string;
	lat: number | null;
	lng: number | null;
	hasGps: boolean;
	legKm: number;
}
export interface RepoFloatClaim {
	id: string;
	officer: { id: string; name: string | null };
	region: { id: string; name: string | null } | null;
	date: string;
	kilometers: number;
	ratePerKm: number;
	calculatedAmount: number;
	claimedAmount: number;
	visitCount: number;
	stops: RepoFloatStop[];
	account: { number: string | null; name: string | null; bank: string | null };
	notes: string | null;
	status: RepoFloatStatus;
	approval: { by: string | null; at: string; note: string | null } | null;
	rejection: { by: string | null; at: string; reason: string | null } | null;
	payment: { by: string | null; at: string; reference: string | null } | null;
	createdAt: string;
}
export interface RepoFloatDay {
	date: string;
	ratePerKm: number;
	kilometers: number;
	calculatedAmount: number;
	visitCount: number;
	clockedIn: boolean;
	stops: RepoFloatStop[];
	claim: RepoFloatClaim | null;
}
export interface RepoFloatClaims {
	data: RepoFloatClaim[];
	totals: { claims: number; kilometers: number; amount: number; waiting: number };
	pagination: { page: number; limit: number; total: number; totalPages: number };
}

const qs = (args: Record<string, unknown>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) {
		if (v === undefined || v === null || v === '' || v === false) continue;
		p.append(k, String(v));
	}
	const s = p.toString();
	return s ? `?${s}` : '';
};

const TAG = { type: 'Repossession' as const, id: 'LIST' };
const FLOAT = { type: 'Repossession' as const, id: 'FLOAT' };

export const repossessionApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getRepoMe: builder.query<{ data: RepoMe }, void>({
			query: () => 'api/v1/repossession/me',
			providesTags: [TAG],
		}),
		getRepoOptions: builder.query<{ data: RepoOptions }, void>({
			query: () => 'api/v1/repossession/options',
			providesTags: [TAG],
		}),
		getRepoDashboard: builder.query<{ data: RepoDashboard }, RepoDashboardFilters>({
			query: (args) => `api/v1/repossession/dashboard${qs({ ...args })}`,
			providesTags: [TAG],
		}),
		getMyAssignments: builder.query<{ data: MyAssignment[] }, { view?: 'today' | 'open' | 'done' }>({
			query: (args) => `api/v1/repossession/my/assignments${qs({ ...args })}`,
			providesTags: [TAG],
		}),
		getRepoCase: builder.query<{ data: RepoCase }, string>({
			query: (id) => `api/v1/repossession/cases/${id}`,
			providesTags: (_r, _e, id) => [TAG, { type: 'Repossession' as const, id }],
		}),
		startRepoVisit: builder.mutation<{ data: RepoVisit }, { caseId: string; assignmentId?: string | null; gps?: GpsBody; clientRef?: string }>({
			query: (body) => ({ url: 'api/v1/repossession/visits/start', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		uploadRepoFile: builder.mutation<{ data: { url: string; id: string; contentType: string; size: number } }, File>({
			query: (file) => {
				const body = new FormData();
				body.append('photo', file, file.name || 'photo.jpg');
				return { url: 'api/v1/repossession/uploads', method: 'POST', body };
			},
		}),
		attachRepoEvidence: builder.mutation<{ data: RepoEvidence }, { visit: { id?: string; ref?: string }; kind: EvidenceKind; file: { url: string }; takenAt?: string; source?: 'camera' | 'device'; lat?: number; lng?: number; clientRef?: string }>({
			query: (body) => ({ url: 'api/v1/repossession/visits/evidence', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		removeRepoEvidence: builder.mutation<{ data: { removed: boolean } }, string>({
			query: (id) => ({ url: `api/v1/repossession/evidence/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		finishRepoVisit: builder.mutation<{ data: RepoVisit }, FinishVisitBody>({
			query: (body) => ({ url: 'api/v1/repossession/visits/finish', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getRepoCases: builder.query<RepoCaseList, { page?: number; limit?: number; search?: string; status?: RepoCaseStatus | 'active'; regionId?: string; outcome?: RepoOutcome; unassigned?: boolean; ids?: string[] }>({
			query: (args) => `api/v1/repossession/cases${qs({ ...args, unassigned: args.unassigned ? 'true' : undefined, ids: args.ids?.length ? args.ids.join(',') : undefined })}`,
			providesTags: [TAG],
		}),
		createRepoCase: builder.mutation<{ data: RepoCaseRow }, RepoCaseInput>({
			query: (body) => ({ url: 'api/v1/repossession/cases', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateRepoCase: builder.mutation<{ data: RepoCaseRow }, { id: string } & RepoCaseInput>({
			query: ({ id, ...body }) => ({ url: `api/v1/repossession/cases/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		addRepoWaybill: builder.mutation<{ data: RepoEvidence }, { caseId: string; file: { url: string }; number?: string }>({
			query: ({ caseId, ...body }) => ({ url: `api/v1/repossession/cases/${caseId}/waybills`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		/** Repossession acknowledges that Inventory received the return; Inventory is told. */
		/** Tell the warehouse before a retrieval (Inventory is told at once). Raised again, it's changed. */
		requestRepoRetrieval: builder.mutation<{ data: RepoReturnInfo }, RetrievalRequestBody>({
			query: ({ caseId, ...body }) => ({ url: `api/v1/repossession/cases/${caseId}/retrieval-request`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		cancelRepoRetrieval: builder.mutation<{ data: RepoReturnInfo }, { caseId: string; reason: string }>({
			query: ({ caseId, reason }) => ({ url: `api/v1/repossession/cases/${caseId}/retrieval-request`, method: 'DELETE', body: { reason } }),
			invalidatesTags: [TAG],
		}),
		getRepoRetrievals: builder.query<{ data: RetrievalRow[] }, { status?: 'open' | 'all'; search?: string }>({
			query: ({ status, search }) => `api/v1/repossession/retrievals?${new URLSearchParams(Object.entries({ status, search }).filter(([, v]) => v) as [string, string][]).toString()}`,
			providesTags: [TAG],
		}),
		acknowledgeRepoReturn: builder.mutation<{ data: unknown }, string>({
			query: (caseId) => ({ url: `api/v1/repossession/cases/${caseId}/return/acknowledge`, method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		removeRepoWaybill: builder.mutation<{ data: { removed: boolean } }, string>({
			query: (id) => ({ url: `api/v1/repossession/waybills/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		closeRepoCase: builder.mutation<{ data: RepoCaseRow }, { id: string; reason: string }>({
			query: ({ id, reason }) => ({ url: `api/v1/repossession/cases/${id}/close`, method: 'POST', body: { reason } }),
			invalidatesTags: [TAG],
		}),
		reopenRepoCase: builder.mutation<{ data: RepoCaseRow }, string>({
			query: (id) => ({ url: `api/v1/repossession/cases/${id}/reopen`, method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		getRepoAssignments: builder.query<RepoAssignmentList, { page?: number; limit?: number; search?: string; status?: RepoAssignmentStatus | 'open'; regionId?: string; officerId?: string; from?: string; to?: string }>({
			query: (args) => `api/v1/repossession/assignments${qs(args)}`,
			providesTags: [TAG],
		}),
		getRepoAssignment: builder.query<{ data: RepoAssignmentDetail }, string>({
			query: (id) => `api/v1/repossession/assignments/${id}`,
			providesTags: [TAG],
		}),
		getRepoOfficerLoad: builder.query<{ data: RepoOfficerLoad[] }, void>({
			query: () => 'api/v1/repossession/assignments/officers',
			providesTags: [TAG],
		}),
		createRepoAssignment: builder.mutation<{ data: RepoAssignmentDetail }, RepoAssignmentInput>({
			query: (body) => ({ url: 'api/v1/repossession/assignments', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateRepoAssignment: builder.mutation<{ data: RepoAssignmentDetail }, { id: string } & Partial<Omit<RepoAssignmentInput, 'regionId' | 'officerIds' | 'clientRef'>>>({
			query: ({ id, ...body }) => ({ url: `api/v1/repossession/assignments/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		reassignRepoAssignment: builder.mutation<{ data: RepoAssignmentDetail }, { id: string; officerIds: string[]; reason?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/repossession/assignments/${id}/reassign`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		cancelRepoAssignment: builder.mutation<{ data: RepoAssignmentDetail }, { id: string; reason: string }>({
			query: ({ id, reason }) => ({ url: `api/v1/repossession/assignments/${id}/cancel`, method: 'POST', body: { reason } }),
			invalidatesTags: [TAG],
		}),
		getRepoReviews: builder.query<RepoReviewList, { status?: 'submitted' | 'correction_requested' | 'approved' | 'rejected'; regionId?: string; officerId?: string; outcome?: RepoOutcome; search?: string; page?: number; limit?: number }>({
			query: (args) => `api/v1/repossession/reviews${qs(args)}`,
			providesTags: [TAG],
		}),
		reviewRepoVisit: builder.mutation<{ data: { visit: RepoVisit; caseStatus: RepoCaseStatus } }, { id: string; decision: ReviewDecision; note?: string; override?: boolean }>({
			query: ({ id, ...body }) => ({ url: `api/v1/repossession/visits/${id}/review`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getRepoOfficers: builder.query<{ data: RepoOfficer[] }, void>({
			query: () => 'api/v1/repossession/officers',
			providesTags: [TAG],
		}),
		getRepoOfficer: builder.query<{ data: RepoOfficerDetail }, string>({
			query: (id) => `api/v1/repossession/officers/${id}`,
			providesTags: [TAG],
		}),
		saveRepoOfficer: builder.mutation<{ data: RepoOfficerDetail }, { id: string } & RepoOfficerInput>({
			query: ({ id, ...body }) => ({ url: `api/v1/repossession/officers/${id}`, method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
		setMyRepoAvailability: builder.mutation<{ data: { availability: RepoAvailability } }, RepoAvailability>({
			query: (availability) => ({ url: 'api/v1/repossession/me/availability', method: 'PATCH', body: { availability } }),
			invalidatesTags: [TAG],
		}),
		getRepoBudgets: builder.query<RepoBudgetList, { view?: RepoBudgetView; regionId?: string; from?: string; to?: string }>({
			query: (args) => `api/v1/repossession/budgets${qs(args)}`,
			providesTags: [TAG],
		}),
		getRepoBudget: builder.query<{ data: RepoBudget }, string>({
			query: (id) => `api/v1/repossession/budgets/${id}`,
			providesTags: [TAG],
		}),
		requestRepoBudget: builder.mutation<{ data: RepoBudget }, { regionId: string; purpose: string; periodStart: string; periodEnd: string; requestedAmount: number; assignmentId?: string }>({
			query: (body) => ({ url: 'api/v1/repossession/budgets', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		decideRepoBudget: builder.mutation<{ data: RepoBudget }, { id: string; decision: 'approve' | 'reject'; amount?: number; note?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/repossession/budgets/${id}/decide`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		cancelRepoBudget: builder.mutation<{ data: RepoBudget }, string>({
			query: (id) => ({ url: `api/v1/repossession/budgets/${id}/cancel`, method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		getRepoFloats: builder.query<{ data: RepoFloat[] }, { officerId?: string; status?: 'open' | 'reconciled' }>({
			query: (args) => `api/v1/repossession/floats${qs(args)}`,
			providesTags: [TAG],
		}),
		issueRepoFloat: builder.mutation<{ data: RepoFloat }, { budgetId: string; officerId: string; amount: number; disbursementRef?: string }>({
			query: (body) => ({ url: 'api/v1/repossession/floats', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		reconcileRepoFloat: builder.mutation<{ data: RepoFloat }, { id: string; returnedAmount: number; note?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/repossession/floats/${id}/reconcile`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getRepoExpenses: builder.query<RepoExpenseList, { status?: RepoExpenseStatus | 'waiting'; officerId?: string; floatId?: string; from?: string; to?: string; mine?: boolean }>({
			query: (args) => `api/v1/repossession/expenses${qs({ ...args, mine: args.mine ? 'true' : undefined })}`,
			providesTags: [TAG],
		}),
		getRepoExpense: builder.query<{ data: RepoExpense }, string>({
			query: (id) => `api/v1/repossession/expenses/${id}`,
			providesTags: [TAG],
		}),
		submitRepoExpense: builder.mutation<{ data: RepoExpense }, RepoExpenseInput>({
			query: (body) => ({ url: 'api/v1/repossession/expenses', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		fixRepoExpense: builder.mutation<{ data: RepoExpense }, { id: string } & Partial<RepoExpenseInput>>({
			query: ({ id, ...body }) => ({ url: `api/v1/repossession/expenses/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		decideRepoExpense: builder.mutation<{ data: RepoExpense }, { id: string; decision: 'approve' | 'reject' | 'return'; note?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/repossession/expenses/${id}/decide`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getRepoPayments: builder.query<RepoPaymentList, { status?: RepoPaymentStatus; regionId?: string; from?: string; to?: string; search?: string }>({
			query: (args) => `api/v1/repossession/payments${qs(args)}`,
			providesTags: [TAG],
		}),
		decideRepoPayment: builder.mutation<{ data: RepoPayment & { caseStatus: RepoCaseStatus } }, { id: string; decision: 'verify' | 'reject'; checkedAgainst?: string; note?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/repossession/payments/${id}/decide`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getRepoResources: builder.query<{ data: RepoResource[]; categories: RepoResourceCategory[]; can: { edit: boolean; securityView: boolean; securityEdit: boolean } }, { status?: RepoResourceStatus | 'open'; regionId?: string; assignmentId?: string }>({
			query: (args) => `api/v1/repossession/resources${qs(args)}`,
			providesTags: [TAG],
		}),
		requestRepoResource: builder.mutation<{ data: RepoResource }, { categoryId: string; quantity: number; cost?: number; neededOn?: string; details?: string; regionId?: string; assignmentId?: string }>({
			query: (body) => ({ url: 'api/v1/repossession/resources', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		actOnRepoResource: builder.mutation<{ data: RepoResource }, { id: string; action: 'approve' | 'reject' | 'deploy' | 'complete'; quantity?: number; cost?: number; note?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/repossession/resources/${id}/act`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getRepoReport: builder.query<{ data: RepoReport }, { dataset: RepoReportDataset; from?: string; to?: string; regionId?: string }>({
			query: (args) => `api/v1/repossession/reports${qs(args)}`,
			providesTags: [TAG],
		}),
		getRepoSettings: builder.query<{ data: RepoSettings }, void>({
			query: () => 'api/v1/repossession/settings',
			providesTags: [TAG],
		}),
		saveRepoSettings: builder.mutation<{ data: RepoSettings }, { financeApprovalOver?: number; overdueDays?: number; evidenceRules?: Partial<Record<RepoOutcome, EvidenceKind[]>> }>({
			query: (body) => ({ url: 'api/v1/repossession/settings', method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
		saveRepoTaskTypes: builder.mutation<{ data: RepoSettings }, { id?: string; name: string; active: boolean }[]>({
			query: (items) => ({ url: 'api/v1/repossession/settings/task-types', method: 'PUT', body: { items } }),
			invalidatesTags: [TAG],
		}),
		saveRepoResourceCategories: builder.mutation<{ data: RepoSettings }, { id?: string; name: string; unit: string; sensitive: boolean; active: boolean }[]>({
			query: (items) => ({ url: 'api/v1/repossession/settings/resource-categories', method: 'PUT', body: { items } }),
			invalidatesTags: [TAG],
		}),
		setRepoTarget: builder.mutation<{ data: RepoSettings['targets'] }, { period: RepoTarget['period']; value: number; effectiveFrom: string; regionId?: string; officerId?: string }>({
			query: (body) => ({ url: 'api/v1/repossession/targets', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		importRepoCases: builder.mutation<CaseImportResult, { file: File; mode: 'preview' | 'apply'; ignoreErrors?: boolean }>({
			query: ({ file, mode, ignoreErrors }) => {
				const body = new FormData();
				body.append('file', file, file.name);
				return { url: `api/v1/repossession/cases/import${qs({ mode, ignoreErrors: ignoreErrors ? 'true' : undefined })}`, method: 'POST', body };
			},
			invalidatesTags: (r) => (r?.applied ? [TAG] : []),
		}),
		getRepoFieldActivities: builder.query<RepoFieldActivities, { from?: string; to?: string; officerId?: string; outcome?: string; page?: number }>({
			query: (args) => `api/v1/repossession/field-activities${qs(args)}`,
			providesTags: [TAG],
		}),
		getRepoTeamMap: builder.query<TeamMap, { date: string; regionId?: string }>({
			query: (args) => `api/v1/repossession/team-map${qs(args)}`,
			providesTags: [TAG],
		}),
		getRepoFloatDay: builder.query<{ data: RepoFloatDay }, { date: string }>({
			query: (args) => `api/v1/repossession/float/day${qs(args)}`,
			providesTags: [FLOAT],
		}),
		getRepoFloatClaims: builder.query<RepoFloatClaims, { mine?: boolean; status?: RepoFloatStatus; from?: string; to?: string; officerId?: string; page?: number }>({
			query: ({ mine, ...args }) => `api/v1/repossession/float/claims${qs({ ...args, mine: mine ? '1' : undefined })}`,
			providesTags: [FLOAT],
		}),
		claimRepoFloat: builder.mutation<{ data: RepoFloatClaim }, { date: string; claimedAmount?: number; accountNumber?: string; accountName?: string; bankName?: string; notes?: string }>({
			query: (body) => ({ url: 'api/v1/repossession/float/claims', method: 'POST', body }),
			invalidatesTags: [FLOAT],
		}),
		decideRepoFloat: builder.mutation<{ data: RepoFloatClaim }, { id: string; action: 'approve' | 'reject' | 'pay'; note?: string; reference?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/repossession/float/claims/${id}/decision`, method: 'POST', body }),
			invalidatesTags: [FLOAT],
		}),
	}),
});

export const {
	useGetRepoFieldActivitiesQuery,
	useGetRepoTeamMapQuery,
	useGetRepoFloatDayQuery,
	useGetRepoFloatClaimsQuery,
	useClaimRepoFloatMutation,
	useDecideRepoFloatMutation,
	useGetRepoMeQuery,
	useGetRepoOptionsQuery,
	useGetRepoDashboardQuery,
	useGetMyAssignmentsQuery,
	useGetRepoCaseQuery,
	useStartRepoVisitMutation,
	useUploadRepoFileMutation,
	useRequestRepoRetrievalMutation,
	useCancelRepoRetrievalMutation,
	useGetRepoRetrievalsQuery,
	useAcknowledgeRepoReturnMutation,
	useAddRepoWaybillMutation,
	useRemoveRepoWaybillMutation,
	useAttachRepoEvidenceMutation,
	useRemoveRepoEvidenceMutation,
	useFinishRepoVisitMutation,
	useGetRepoCasesQuery,
	useCreateRepoCaseMutation,
	useUpdateRepoCaseMutation,
	useCloseRepoCaseMutation,
	useReopenRepoCaseMutation,
	useImportRepoCasesMutation,
	useGetRepoAssignmentsQuery,
	useGetRepoAssignmentQuery,
	useGetRepoOfficerLoadQuery,
	useCreateRepoAssignmentMutation,
	useUpdateRepoAssignmentMutation,
	useReassignRepoAssignmentMutation,
	useCancelRepoAssignmentMutation,
	useGetRepoReviewsQuery,
	useReviewRepoVisitMutation,
	useGetRepoOfficersQuery,
	useGetRepoOfficerQuery,
	useSaveRepoOfficerMutation,
	useSetMyRepoAvailabilityMutation,
	useGetRepoBudgetsQuery,
	useGetRepoBudgetQuery,
	useRequestRepoBudgetMutation,
	useDecideRepoBudgetMutation,
	useCancelRepoBudgetMutation,
	useGetRepoFloatsQuery,
	useIssueRepoFloatMutation,
	useReconcileRepoFloatMutation,
	useGetRepoExpensesQuery,
	useGetRepoExpenseQuery,
	useSubmitRepoExpenseMutation,
	useFixRepoExpenseMutation,
	useDecideRepoExpenseMutation,
	useGetRepoPaymentsQuery,
	useDecideRepoPaymentMutation,
	useGetRepoResourcesQuery,
	useRequestRepoResourceMutation,
	useActOnRepoResourceMutation,
	useGetRepoReportQuery,
	useGetRepoSettingsQuery,
	useSaveRepoSettingsMutation,
	useSaveRepoTaskTypesMutation,
	useSaveRepoResourceCategoriesMutation,
	useSetRepoTargetMutation,
} = repossessionApi;

/** Download a Repossession file (template, export) with the person's login. */
export const downloadRepoFile = async (path: string, fallbackName: string) => {
	const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
	const res = await fetch(`${apiBaseUrl()}/${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
	if (!res.ok) {
		const body = await res.json().catch(() => ({}));
		throw new Error((body as { message?: string }).message || "Couldn't download the file");
	}
	const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? fallbackName;
	const url = URL.createObjectURL(await res.blob());
	const a = document.createElement('a');
	a.href = url;
	a.download = name;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
	return name;
};
