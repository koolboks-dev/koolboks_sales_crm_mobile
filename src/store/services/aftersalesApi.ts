import { baseApi } from './baseApi';
import type { TeamMap } from './managerApi';
import type { CsTicket } from './customerSuccessApi';
import { apiBaseUrl } from '@/utils/apiBase';
import { TOKEN_KEY } from '@/utils/storageKeys';
import { SEND_TIMEOUT_MS, UPLOAD_TIMEOUT_MS } from '@/utils/offline';

// After Sales (API: /api/v1/aftersales): field service jobs from assignment
// to closure, the dashboard, and the Google Sheets / Excel / Power BI side.
// Data lives in its own aftersales_* tables, apart from Sales.

export type JobStatus =
	| 'new'
	| 'assigned'
	| 'accepted'
	| 'in_progress'
	| 'awaiting_customer'
	| 'awaiting_payment'
	| 'pending'
	| 'pending_review'
	| 'rework'
	| 'completed'
	| 'closed'
	| 'cancelled';
export type TroubleshootOutcome = 'resolved_remotely' | 'visit_required' | 'awaiting_customer' | 'awaiting_payment' | 'escalated';
export type ReviewOutcome = 'approved' | 'more_info' | 'rework' | 'follow_up';
/** The visit's built-in stages. */
export type BuiltInStep = 'check-in' | 'diagnosis' | 'repair' | 'test' | 'confirm' | 'close';
/** A task type's own stage (Task types and photos → Add a stage): "custom_" and 8 hex characters. */
export type CustomStep = `custom_${string}`;
export type JobStep = BuiltInStep | CustomStep;
export const isCustomStep = (step: string): step is CustomStep => /^custom_[0-9a-f]{8}$/.test(step);
/** A new custom stage's id. */
export const newCustomStep = (): CustomStep => `custom_${Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`;

export interface JobPhoto {
	url: string;
	lat?: number | null;
	lng?: number | null;
	takenAt?: string;
	uploadedAt?: string;
	/** A note's photo: taken just now with the camera, or chosen from the phone's gallery (taken earlier; takenAt is the photo's own time). */
	source?: 'camera' | 'gallery';
	/** Who uploaded it. */
	by?: string | null;
	byName?: string | null;
}

/** A note on the job from its engineer (or its RMC / the desk), with any photos: added at any time, before or after review. */
export interface EngineerNote {
	id: string;
	note: string;
	photos: (JobPhoto & { id: string })[];
	by: string | null;
	byName: string | null;
	at: string | null;
}

export type Availability = 'available' | 'busy' | 'on_leave' | 'off';
/** Someone in the After Sales department, with their engineer profile. */
export interface AfterSalesPerson {
	id: string;
	name: string;
	roleName: string | null;
	phone: string | null;
	openJobs: number;
	lastRegion: string | null;
	skills: string[];
	regions: string[];
	/** Older free text, from before regions came from the RMCs page. */
	territory: string | null;
	availability: Availability;
	availableFrom: string | null;
	profileNote: string | null;
}
/** Ranked for a job (Assign jobs): higher is better placed, with the reasons. */
/** Is this person one of the job's engineers: the lead, or one sent with them? */
export const onJob = (j: Pick<Job, 'engineerId' | 'coEngineers'> | null | undefined, userId: string | null | undefined): boolean =>
	Boolean(j && userId && (j.engineerId === userId || (j.coEngineers ?? []).some((e) => e.id === userId)));

export interface RankedEngineer extends AfterSalesPerson {
	score: number;
	reasons: string[];
}
export interface EngineerProfileInput {
	skills?: string[];
	regions?: string[];
	territory?: string;
	availability?: Availability;
	availableFrom?: string | null;
	note?: string;
}

/** One entry of a job's timeline (After Sales activity). */
export interface JobEventRow {
	id: string;
	jobId: string;
	jobNumber: string;
	contactName: string | null;
	kind: string;
	message: string;
	fromStatus: JobStatus | null;
	toStatus: JobStatus | null;
	actorId: string | null;
	actorName: string | null;
	createdAt: string;
}

/** The role dashboards (Settings → Permission → Dashboard → Dashboards). */
export type DashboardView = 'team' | 'rmc' | 'engineer' | 'admin';

export type DashboardGroup = 'open' | 'new' | 'inProgress' | 'pending' | 'completed';

export type VisitCheckFilter = 'to_check' | 'confirmed' | 'not_confirmed' | 'unreachable' | 'disputed';
export type FollowUp = 'none' | 'callback' | 'revisit' | 'rework' | 'escalate';
/** The After Sales Admin's call to the customer (Visit checks). */
export interface VisitCallInput {
	reached: boolean;
	visitConfirmed?: boolean;
	workDone?: boolean;
	rating?: number;
	dispute?: boolean;
	disputeNote?: string;
	followUp?: FollowUp;
	note?: string;
}

/** An extra evidence photo (several per job). */
export interface EvidencePhoto extends JobPhoto {
	id: string;
	label: string | null;
}

/** One photo per stage of the visit (the first and last are the original standard ones). */
export type PhotoSlot = 'ppe' | 'unit' | 'repair' | 'test' | 'confirm' | 'completion';

/** Off, optional or required: a stage's photo or GPS location. */
export type StageMode = 'off' | 'optional' | 'required';
/**
 * A stage of the engineer's visit as a task type sets it up (Task types and
 * photos): used or skipped, its name, and the photo and location it needs.
 */
export interface JobStage {
	step: JobStep;
	enabled: boolean;
	title: string;
	photo: StageMode;
	photoLabel: string;
	location: StageMode;
	/** A stage of the task type's own: what the engineer does at it, and the built-in stage it comes after. */
	custom?: boolean;
	process?: string;
	after?: Exclude<BuiltInStep, 'close'>;
}
/** Each built-in stage's photo slot. */
export const STAGE_SLOT: Record<BuiltInStep, PhotoSlot> = { 'check-in': 'ppe', diagnosis: 'unit', repair: 'repair', test: 'test', confirm: 'confirm', close: 'completion' };
/** Where a stage's photo is kept: its slot, or (a custom stage) its own id. */
export const slotOf = (step: JobStep): PhotoSlot | CustomStep => (isCustomStep(step) ? step : STAGE_SLOT[step]);

/** A task type and the photos it needs before the report can go to the RMC. */
/** The RMCs page: each RMC's region, who does installation tasks, and the After Sales team to pick from. */
export interface AfterSalesRmc {
	id?: string;
	name: string;
	memberId: string | null;
	/** The first of their regions (for anything that shows one). */
	region: string;
	/** Every region the RMC covers, like an engineer's regions. */
	regions: string[];
}
export interface RmcSettings {
	rmcs: AfterSalesRmc[];
	/** After Sales team member ids: Modified By any of them → Installation Task. */
	installationPeople: string[];
	people: { id: string; name: string }[];
	regions: string[];
	taskTypes: { installation: string; other: string };
}

/** A question on the RMC's troubleshooting call, set per task type (Task types and photos). */
export interface CallField {
	label: string;
	type: 'text' | 'yesno' | 'choice';
	options: string[];
	required: boolean;
}
export interface CallAnswer {
	label: string;
	value: string;
}

export interface TaskTypeRule {
	name: string;
	/** Worked out from the stages' Required photos. */
	requiredPhotos: (PhotoSlot | CustomStep)[];
	minExtraPhotos: number;
	active: boolean;
	isDefault?: boolean;
	/** The engineer's stages for this task type, in order (Submit is always used). */
	stages: JobStage[];
	/** The RMC's troubleshooting call questions for this task type. */
	callFields: CallField[];
}

export interface RmcComment {
	text: string;
	at: string | null;
	by: { id: string; name: string } | null;
}

export interface Job {
	id: string;
	jobNumber: string;
	status: JobStatus;
	statusLabel: string;
	requestCode: string | null;
	contactName: string;
	customerPhone: string | null;
	customerAddress: string | null;
	clientType: string | null;
	deskRequestOwner: string | null;
	/** Who raised it: the Customer Success agent who logged its ticket, else the desk request owner. */
	raisedBy?: string | null;
	requestOwner: string | null;
	productIssue: string | null;
	summary: string | null;
	issueType: string | null;
	productCategory: string | null;
	taskType: string | null;
	territory: string | null;
	region: string | null;
	warrantyStatus: string | null;
	warrantyEndDate: string | null;
	regDate: string | null;
	/** The customer's Angaza account (logged with the job, or from its ticket). */
	angazaId: string | null;
	creditAssessment: string | null;
	rmcId: string | null;
	rmcName: string | null;
	/** The region shown: its own, else the territory its Customer Success ticket came with. */
	regionShown?: string | null;
	/** The last hand-over to another engineer or RMC (from its history). */
	reassignment?: { kind: 'engineer' | 'rmc'; to: string; from: string; at: string | null } | null;
	/** The lead engineer: payments, performance and the rating count the job for them. */
	engineerId: string | null;
	engineerName: string | null;
	/** Engineers sent with the lead: they see the job on My jobs and work it too. */
	coEngineers?: { id: string; name: string }[];
	/** Every engineer on the job, the lead first ("Ada, Tunde"), or null. */
	engineerNames?: string | null;
	engineerPlan: string | null;
	dateAssigned: string | null;
	updates: string | null;
	reasonIncomplete: string | null;
	pendingOn: string | null;
	cost: number | null;
	costStatus: string | null;
	workSummary: string | null;
	customerSuccessComment: string | null;
	completedAt: string | null;
	completedDate: string | null;
	checkedInAt: string | null;
	checkIn: { lat: number; lng: number; accuracyM: number | null } | null;
	checkInLocation: string | null;
	checkedOutAt: string | null;
	diagnosis: string | null;
	diagnosedAt: string | null;
	repairNotes: string | null;
	repairedAt: string | null;
	testResult: 'passed' | 'failed' | null;
	testNotes: string | null;
	testedAt: string | null;
	customerConfirmed: boolean | null;
	customerRating: number | null;
	customerFeedback: string | null;
	customerSignoffName: string | null;
	confirmedAt: string | null;
	parFlag: boolean;
	/** The visit form: who the engineer met and the number to call. */
	productSerial: string | null;
	troubleshoot: { outcome: TroubleshootOutcome; notes: string | null; at: string; answers?: CallAnswer[] } | null;
	escalated: boolean;
	consultationRequired: boolean;
	consultationPaid: boolean;
	consultationNote: string | null;
	acceptedAt: string | null;
	submittedAt: string | null;
	review: { outcome: ReviewOutcome; note: string | null; at: string } | null;
	reworkCount: number;
	parRenewalDate: string | null;
	parNote: string | null;
	draft: Record<string, unknown>;
	visitContactName: string | null;
	visitContactPhone: string | null;
	/** The rest of the visit form, filled at check-in. */
	visitForm: { addressVisited?: string; serialNo?: string; model?: string; powerSource?: string; customerReport?: string; unitCondition?: string; customerAvailability?: string; visitNotes?: string };
	visitFormText: string;
	/** The After Sales admin's call: confirmed | not_confirmed (null = not checked). */
	visitCheck: 'confirmed' | 'not_confirmed' | 'unreachable' | null;
	verification: { visitConfirmed: boolean | null; workDone: boolean | null; rating: number | null; dispute: boolean; disputeNote: string | null; followUp: FollowUp | null; attempts: number };
	visitCheckLabel: string;
	visitCheckNote: string | null;
	visitCheckedAt: string | null;
	photos: Partial<Record<PhotoSlot | CustomStep, JobPhoto>> & { extra?: EvidencePhoto[] };
	/** The task type's own stages done on this job, by stage id. */
	customSteps?: Record<string, { at: string; by: string | null; byName: string | null; notes: string | null }>;
	/** Where the engineer was at each stage. */
	stageGps?: Partial<Record<JobStep, { lat: number; lng: number; accuracy: number | null; at: string }>>;
	/** Its task type's stages (used or skipped, names, photo and location). */
	stages?: JobStage[];
	/** One job only: its task type's RMC call questions. */
	callFields?: CallField[];
	/** Submitted without a required photo: the engineer's reason and the RMC's decision. */
	evidenceException: { status: 'requested' | 'approved' | 'rejected'; reason: string | null; missing: string[]; at: string | null; reviewedAt: string | null } | null;
	/** One job only: the photos its task type needs and what's still missing. */
	evidence?: { required: PhotoSlot[]; minExtraPhotos: number; missing: string[]; labels?: Partial<Record<PhotoSlot, string>> };
	photoLinks: string;
	closedAt: string | null;
	turnaroundHours: number | null;
	componentsText: string | null;
	components?: { id: string; name: string; quantity: number; serialNo: string | null; notes: string | null }[];
	/**
	 * The RMC comment (Service requests' RMC comments column): sent only to those who may see it (the job's RMC
	 * or engineer, or Service requests → See / Write RMC comments); null when there's none yet.
	 */
	rmcComment?: RmcComment | null;
	/** Waiting for Deletion approvals: the ticket itself, and photos asked to be deleted (detail only). */
	/** On the lists: the ticket was sent for deletion and waits for Deletion approvals. */
	deletionPending?: { requestedBy: string | null; requestedAt: string | null } | null;
	pendingDeletion?: { job: { id: string; requestedBy: string | null; requestedAt: string | null; reason: string | null } | null; photoIds: string[] };
	/** The call comment (Call comments column): the same people see and write it as the RMC comment. */
	callComment?: RmcComment | null;
	/** Components needed, picked by the RMC from the options' list (Service requests → Edit components needed). */
	componentsNeeded?: string[];
	/** The engineer's notes and photos, oldest first. */
	engineerNotes?: EngineerNote[];
	/** The engineer's rating on the job, 1–5 (Service requests → Rate engineers). */
	engineerRating?: { value: number; at: string | null; by: { id: string; name: string } | null } | null;
	/** May this person write the RMC comment (the job's RMC or engineer, or Service requests → Write RMC comments)? */
	canWriteRmcComment?: boolean;
	/** From a Customer Success complaint: the ticket as the agent filled it in (the Request card). */
	ticket?: CsTicket | null;
	events?: { id: string; kind: string; message: string; fromStatus: string | null; toStatus: string | null; actorName: string | null; createdAt: string }[];
	source: 'app' | 'sheet' | 'import';
	sheetRow: number | null;
	sheetSyncedAt: string | null;
	sheetPending: boolean;
	modifiedByName: string | null;
	modifiedAt: string | null;
	createdAt: string;
	updatedAt: string;
}

/** A spreadsheet column (API: aftersales.columns.js). */
export interface JobColumn {
	key: keyof Job;
	header: string;
	type: 'text' | 'longtext' | 'number' | 'money' | 'date' | 'datetime' | 'status' | 'choice' | 'bool';
	options?: string[];
	edit?: false;
	extra?: boolean;
}

export interface AfterSalesOptions {
	columns: JobColumn[];
	statuses: { value: JobStatus; label: string }[];
	taskTypes: string[];
	regions: string[];
	warranty: string[];
	clientTypes: string[];
	pendingReasons: string[];
	/** The departments that escalate jobs to After Sales (Service requests' Escalated by filter). */
	escalatedFrom?: { value: string; label: string }[];
	/** Service requests' Components needed: the list the RMC picks from. */
	componentsNeeded?: string[];
	costStatuses: string[];
	staff: AfterSalesPerson[];
	parts: string[];
}

/** The list's views (anyOf): unassigned is open jobs with no engineer. */
export type JobListView = 'open' | 'unassigned' | 'overdue' | 'escalated' | 'parOpen';

export interface JobListArgs {
	status?: JobStatus | JobStatus[];
	engineerId?: string;
	region?: string;
	taskType?: string;
	from?: string;
	to?: string;
	search?: string;
	mine?: boolean;
	/** My jobs, every engineer's (My jobs → See every engineer's jobs); engineerId narrows it to one. */
	team?: boolean;
	/** One day (yyyy-mm-dd, Lagos): jobs logged, assigned, checked in or completed that day. */
	day?: string;
	/** Service requests → More filters: the job's reason for an incomplete task (any of these). */
	pendingReason?: string[];
	/** Components needed: jobs needing any of these. */
	component?: string[];
	/** The department that escalated the job (any of these): customer_success, credit, after_sales, sheet. */
	escalatedFrom?: string[];
	/** The dashboard's status group (a tile opened from a dashboard narrowed to one). */
	group?: DashboardGroup;
	par?: boolean;
	/** Open jobs with no engineer yet (the RMC's Assign board); never completed, closed or cancelled ones. */
	unassigned?: boolean;
	rmcId?: string;
	overdue?: boolean;
	escalated?: boolean;
	parOpen?: boolean;
	/** Service requests' status filter, several at once: jobs matching any of these statuses or views. */
	anyOf?: (JobStatus | JobListView)[];
	/** Service requests' date filter, several at once: 'YYYY-MM-DD' or 'YYYY-MM-DD..YYYY-MM-DD' (Lagos days, date logged); any of them. */
	dates?: string[];
	sort?: 'newest' | 'oldest' | 'updated' | 'status';
	page?: number;
	limit?: number;
}

export interface Paged<T> {
	data: T[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface AfterSalesDashboard {
	view?: DashboardView;
	/** The After Sales admin's dashboard: the customer calls. */
	verification?: { toCheck: number; confirmed: number; notConfirmed: number; unreachable: number; disputed: number };
	totals: {
		total: number;
		completed: number;
		incomplete: number;
		new: number;
		inProgress: number;
		pending: number;
		cancelled: number;
		par: number;
		confirmed: number;
		unassigned: number;
		assigned: number;
		activeVisits: number;
		awaitingReview: number;
		rework: number;
		overdue: number;
		overdueDays: number;
		verificationRate: number | null;
		parOpen: number;
		completionRate: number;
		avgTurnaroundHours: number | null;
		avgRating: number | null;
	};
	byRmc: { name: string; completed: number; inProgress: number; pending: number; new: number; total: number }[];
	byEngineer: { id: string | null; name: string; completed: number; inProgress: number; pending: number; new: number; total: number; avgTurnaroundHours: number | null }[];
	byMonth: { month: string; total: number; completed: number; incomplete: number; inProgress: number; pending: number }[];
	byDay: {
		day: string;
		total: number;
		completed: number;
		incomplete?: number;
		new?: number;
		inProgress?: number;
		pending?: number;
		assigned?: number;
		activeVisits?: number;
		awaitingReview?: number;
		rework?: number;
		overdue?: number;
		confirmed?: number;
		parOpen?: number;
		unassigned?: number;
	}[];
	assignedEngineers: { name: string; open: number }[];
	pendingReasons: { label: string; count: number }[];
	byTaskType: { label: string; count: number }[];
	byRegion: { label: string; count: number; completed: number }[];
	byWarranty: { label: string; count: number }[];
	/** The latest changed tasks; from the Maintenance sheet, each has its row (sheetRow) and opens there. */
	recent: (Job & { sheetRow?: number })[];
	/** Where the numbers come from: the Maintenance sheet's rows. */
	source?: 'maintenance_sheet';
}

export interface SheetStatus {
	configured: boolean;
	/** account = synced with the Google account that linked the sheet in the app; service = the .env service account. */
	mode?: 'account' | 'service';
	linkedBy?: { id: string; name: string | null } | null;
	spreadsheetName?: string | null;
	/** Settings present but the key can't sign in to Google (what's wrong). */
	keyProblem?: string | null;
	enabled: boolean;
	serviceAccountEmail: string | null;
	spreadsheetUrl: string | null;
	tab: string;
	intervalSeconds: number;
	lastPullAt: string | null;
	lastPushAt: string | null;
	rowsInSheet: number | null;
	lastPulled: number | null;
	lastPushed: number | null;
	lastError: string | null;
	lastErrorAt: string | null;
	waitingToPush: number;
}

/** A job changed in both the app and the Google Sheet since the last sync. */
export interface SheetConflict {
	id: string;
	jobId: string;
	jobNumber: string;
	contactName: string | null;
	fields: Record<string, { sheet: unknown; app: unknown }>;
	detectedAt: string;
}

export interface JobImportResult {
	applied?: boolean;
	message?: string;
	summary: { rows: number; create: number; update: number; unchanged: number; invalid: number };
	rows: { rowNumber: number; action: 'create' | 'update' | 'unchanged' | 'error'; job?: string; changes?: string[]; message?: string }[];
}

export type JobInput = Partial<Omit<Job, 'id' | 'jobNumber' | 'statusLabel' | 'events' | 'components' | 'photos'>> & {
	engineerId?: string | null;
	/** Others sent with the lead engineer ([] sends the lead alone; left out, the team stays as it is). */
	coEngineerIds?: string[];
	rmcId?: string | null;
};

const qs = (args: Record<string, unknown>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) {
		if (v === undefined || v === null || v === '' || v === false) continue;
		if (Array.isArray(v)) v.forEach((x) => p.append(k, String(x)));
		else p.append(k, String(v));
	}
	const s = p.toString();
	return s ? `?${s}` : '';
};

const LIST = { type: 'AfterSales' as const, id: 'LIST' };

/** A ticket or photo someone asked to delete (Deletion approvals). */
export interface DeletionRequest {
	id: string;
	kind: 'job' | 'photo';
	status: 'pending' | 'approved' | 'rejected';
	reason: string | null;
	job: { id: string; jobNumber: string | null; customer: string | null; status: string | null; rmc: string | null; engineer: string | null; deleted: boolean };
	photo: { id: string; url: string | null; label: string | null; addedBy: string | null } | null;
	requestedBy: { id: string; name: string | null };
	requestedAt: string;
	decidedBy: { id: string; name: string | null } | null;
	decidedAt: string | null;
	decisionNote: string | null;
}
const DELETIONS = { type: 'AfterSales' as const, id: 'DELETIONS' };

export const aftersalesApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getAfterSalesOptions: builder.query<{ data: AfterSalesOptions }, void>({
			query: () => 'api/v1/aftersales/options',
			providesTags: [{ type: 'AfterSales', id: 'OPTIONS' }],
		}),
		getAfterSalesDashboardViews: builder.query<{ data: { key: string; view: DashboardView; name: string; about: string }[] }, void>({
			query: () => 'api/v1/aftersales/dashboard/views',
			providesTags: ['PermissionTemplates'],
		}),
		getAfterSalesDashboard: builder.query<{ data: AfterSalesDashboard }, { from?: string; to?: string; region?: string; engineerId?: string; rmcId?: string; taskType?: string; group?: DashboardGroup; view?: DashboardView }>({
			query: (args) => `api/v1/aftersales/dashboard${qs(args)}`,
			providesTags: [LIST],
		}),
		getJobs: builder.query<Paged<Job>, JobListArgs>({
			query: (args) => `api/v1/aftersales/jobs${qs({ ...args })}`,
			providesTags: [LIST],
		}),
		getJob: builder.query<{ data: Job }, string>({
			query: (id) => `api/v1/aftersales/jobs/${id}`,
			providesTags: (_r, _e, id) => [{ type: 'AfterSales', id }],
		}),
		/** The same customer's other visits (Service requests → See a customer's other visits): by Angaza ID, else phone. */
		getCustomerVisits: builder.query<{ data: { matchedBy: 'angazaId' | 'phone' | null; visits: Job[] } }, string>({
			query: (id) => `api/v1/aftersales/jobs/${id}/customer-visits`,
			providesTags: [LIST],
		}),
		/** A short-lived link to a file the Customer Success agent attached to the job's ticket. */
		getJobTicketAttachmentLink: builder.mutation<{ data: { url: string; absolute: boolean } }, { id: string; index: number }>({
			query: ({ id, index }) => ({ url: `api/v1/aftersales/jobs/${id}/ticket-attachments/${index}` }),
		}),
		createJob: builder.mutation<{ data: Job }, JobInput>({
			query: (body) => ({ url: 'api/v1/aftersales/jobs', method: 'POST', body }),
			invalidatesTags: [LIST, { type: 'AfterSales', id: 'OPTIONS' }],
		}),
		updateJob: builder.mutation<{ data: Job }, { id: string } & JobInput>({
			query: ({ id, ...body }) => ({ url: `api/v1/aftersales/jobs/${id}`, method: 'PATCH', body }),
			invalidatesTags: (_r, _e, { id }) => [LIST, { type: 'AfterSales', id }, { type: 'AfterSales', id: 'ENGINEERS' }],
		}),
		deleteJob: builder.mutation<void, string>({
			query: (id) => ({ url: `api/v1/aftersales/jobs/${id}`, method: 'DELETE' }),
			invalidatesTags: [LIST],
		}),
		/** One step of the engineer's visit (check-in, diagnosis, repair, test, confirm, close). */
		recordJobStep: builder.mutation<{ data: Job }, { id: string; step: JobStep; body: Record<string, unknown> }>({
			query: ({ id, step, body }) => ({ url: `api/v1/aftersales/jobs/${id}/steps/${step}`, method: 'POST', body, timeout: SEND_TIMEOUT_MS }),
			invalidatesTags: (_r, _e, { id }) => [LIST, { type: 'AfterSales', id }, { type: 'AfterSales', id: 'OPTIONS' }],
		}),
		uploadJobPhoto: builder.mutation<{ data: { url: string } }, File>({
			query: (file) => {
				const body = new FormData();
				body.append('photo', file);
				// A time limit: on a weak signal the upload can stall; it then counts as no signal and the photo is kept on the phone.
				return { url: 'api/v1/aftersales/upload-photo', method: 'POST', body, timeout: UPLOAD_TIMEOUT_MS };
			},
		}),
		importJobsLink: builder.mutation<JobImportResult, { url: string; mode: 'preview' | 'apply' }>({
			query: ({ url, mode }) => ({ url: `api/v1/aftersales/jobs/import-link?mode=${mode}`, method: 'POST', body: { url } }),
			invalidatesTags: (_r, _e, { mode }) => (mode === 'apply' ? [LIST] : []),
		}),
		getSheetConflicts: builder.query<{ data: SheetConflict[] }, void>({
			query: () => 'api/v1/aftersales/sheet/conflicts',
			providesTags: [{ type: 'AfterSales', id: 'CONFLICTS' }],
		}),
		resolveSheetConflict: builder.mutation<{ data: { id: string; kept: 'app' | 'sheet' } }, { id: string; keep: 'app' | 'sheet' }>({
			query: ({ id, keep }) => ({ url: `api/v1/aftersales/sheet/conflicts/${id}/resolve`, method: 'POST', body: { keep } }),
			invalidatesTags: [{ type: 'AfterSales', id: 'CONFLICTS' }, LIST],
		}),
		importJobs: builder.mutation<JobImportResult, { file: File; mode: 'preview' | 'apply' }>({
			query: ({ file, mode }) => {
				const body = new FormData();
				body.append('file', file);
				return { url: `api/v1/aftersales/jobs/import?mode=${mode}`, method: 'POST', body };
			},
			invalidatesTags: (_r, _e, { mode }) => (mode === 'apply' ? [LIST] : []),
		}),
		/** Field visits for the After Sales admin to call and confirm. */
		getVisits: builder.query<Paged<Job> & { counts: { toCheck: number; confirmed: number; notConfirmed: number; unreachable: number; disputed: number } }, { check?: VisitCheckFilter; engineerId?: string; search?: string; page?: number; limit?: number }>({
			query: (args) => `api/v1/aftersales/visits${qs({ ...args })}`,
			providesTags: [LIST],
		}),
		checkVisit: builder.mutation<{ data: Job }, { id: string } & VisitCallInput>({
			query: ({ id, ...body }) => ({ url: `api/v1/aftersales/jobs/${id}/visit-check`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [LIST, { type: 'AfterSales', id }],
		}),
		/** Where the After Sales team was on a day (same shape as the Sales team map). */
		getAfterSalesTeamMap: builder.query<TeamMap, { date: string; region?: string }>({
			query: (args) => `api/v1/aftersales/team-map${qs({ ...args })}`,
			providesTags: [LIST],
		}),
		troubleshootJob: builder.mutation<{ data: Job }, { id: string; outcome: TroubleshootOutcome; notes?: string; consultationRequired?: boolean; answers?: CallAnswer[] }>({
			query: ({ id, ...body }) => ({ url: `api/v1/aftersales/jobs/${id}/troubleshoot`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [LIST, { type: 'AfterSales', id }],
		}),
		acceptJob: builder.mutation<{ data: Job }, string>({
			query: (id) => ({ url: `api/v1/aftersales/jobs/${id}/accept`, method: 'POST' }),
			invalidatesTags: (_r, _e, id) => [LIST, { type: 'AfterSales', id }],
		}),
		saveJobDraft: builder.mutation<{ data: { savedAt: string } }, { id: string; draft: Record<string, unknown> }>({
			query: ({ id, draft }) => ({ url: `api/v1/aftersales/jobs/${id}/draft`, method: 'PUT', body: { draft } }),
		}),
		addJobPhoto: builder.mutation<{ data: Job }, { id: string; photo: JobPhoto; label?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/aftersales/jobs/${id}/photos`, method: 'POST', body, timeout: SEND_TIMEOUT_MS }),
			invalidatesTags: (_r, _e, { id }) => [{ type: 'AfterSales', id }],
		}),
		/** A note with up to 10 photos (the job's engineer, its RMC or the desk). */
		addEngineerNote: builder.mutation<{ data: Job }, { id: string; note?: string; photos?: JobPhoto[] }>({
			query: ({ id, ...body }) => ({ url: `api/v1/aftersales/jobs/${id}/notes`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [{ type: 'AfterSales', id }],
		}),
		removeEngineerNote: builder.mutation<{ data: Job }, { id: string; noteId: string }>({
			query: ({ id, noteId }) => ({ url: `api/v1/aftersales/jobs/${id}/notes/${noteId}`, method: 'DELETE' }),
			invalidatesTags: (_r, _e, { id }) => [{ type: 'AfterSales', id }],
		}),
		// Deletion approvals → Edit: removed at once; anyone else: a request (pendingApproval), the photo stays until approved.
		// reason: why (shown to the approver on Deletion approvals, and on the job's timeline).
		removeJobPhoto: builder.mutation<{ data: Job; pendingApproval?: boolean }, { id: string; photoId: string; reason?: string }>({
			query: ({ id, photoId, reason }) => ({ url: `api/v1/aftersales/jobs/${id}/photos/${photoId}`, method: 'DELETE', params: reason ? { reason } : undefined }),
			invalidatesTags: (_r, _e, { id }) => [{ type: 'AfterSales', id }, DELETIONS],
		}),
		/** Ask to delete a ticket (Service requests → Delete tickets (with approval)). */
		requestJobDeletion: builder.mutation<{ data: DeletionRequest }, { id: string; reason?: string }>({
			query: ({ id, reason }) => ({ url: `api/v1/aftersales/jobs/${id}/deletion-request`, method: 'POST', body: { reason } }),
			invalidatesTags: (_r, _e, { id }) => [{ type: 'AfterSales', id }, DELETIONS],
		}),
		/** Deletion approvals: the queue (pending by default). */
		getDeletionRequests: builder.query<{ data: DeletionRequest[]; canDecide: boolean }, { status?: 'pending' | 'approved' | 'rejected' | 'all' } | void>({
			query: (args) => ({ url: 'api/v1/aftersales/deletion-requests', params: { status: args?.status ?? 'pending' } }),
			providesTags: [DELETIONS],
		}),
		/** How many are waiting (the count on the After Sales menu). */
		getDeletionCount: builder.query<{ data: { pending: number } }, void>({
			query: () => 'api/v1/aftersales/deletion-requests/count',
			providesTags: [DELETIONS],
		}),
		decideDeletion: builder.mutation<{ data: DeletionRequest }, { id: string; approve: boolean; note?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/aftersales/deletion-requests/${id}/decide`, method: 'POST', body }),
			invalidatesTags: (r) => [DELETIONS, LIST, ...(r ? [{ type: 'AfterSales' as const, id: r.data.job.id }] : [])],
		}),
		getJobEvents: builder.query<Paged<JobEventRow> & { kinds: string[] }, { actorId?: string; kind?: string; from?: string; to?: string; search?: string; page?: number; limit?: number }>({
			query: (params) => ({ url: 'api/v1/aftersales/events', params }),
			providesTags: [LIST],
		}),
		getVisitLog: builder.query<Paged<VisitLogRow> & { totals: VisitLogTotals }, VisitLogArgs & { page?: number; limit?: number }>({
			query: (params) => ({ url: 'api/v1/aftersales/activity/visits', params }),
			providesTags: [LIST],
		}),
		getEngineers: builder.query<{ data: RankedEngineer[] }, { jobId?: string } | void>({
			query: (a) => ({ url: 'api/v1/aftersales/engineers', params: a && a.jobId ? { jobId: a.jobId } : undefined }),
			providesTags: [{ type: 'AfterSales', id: 'ENGINEERS' }],
		}),
		/**
		 * The job's RMC: engineers covering their regions (RMCs page), ranked for the job. With Service requests →
		 * Assign to engineers (anyRegion): every After Sales engineer, the job's region's first.
		 */
		// self: the person asking, when they're on the After Sales team ("Assign to me").
		getRmcEngineers: builder.query<{ data: { regions: string[]; engineers: RankedEngineer[]; anyRegion?: boolean; self?: RankedEngineer | null } }, string>({
			query: (id) => `api/v1/aftersales/jobs/${id}/rmc-engineers`,
			providesTags: [{ type: 'AfterSales', id: 'ENGINEERS' }],
		}),
		/** coEngineerIds: others to go with the lead; left out, the team stays as it is; [] sends the lead alone. */
		assignAsRmc: builder.mutation<{ data: Job }, { id: string; engineerId: string; coEngineerIds?: string[] }>({
			query: ({ id, engineerId, coEngineerIds }) => ({ url: `api/v1/aftersales/jobs/${id}/assign`, method: 'POST', body: { engineerId, coEngineerIds } }),
			invalidatesTags: (_r, _e, { id }) => [LIST, { type: 'AfterSales', id }, { type: 'AfterSales', id: 'ENGINEERS' }],
		}),
		/** The RMC comment: the job's RMC or engineer, or Service requests → Write RMC comments. An empty one clears it. */
		setRmcComment: builder.mutation<{ data: { id: string; rmcComment: RmcComment | null } }, { id: string; comment: string }>({
			query: ({ id, comment }) => ({ url: `api/v1/aftersales/jobs/${id}/rmc-comment`, method: 'PUT', body: { comment } }),
			invalidatesTags: (_r, _e, { id }) => [LIST, { type: 'AfterSales', id }],
		}),
		/** The call comment (Call comments column): same writers as the RMC comment. An empty one clears it. */
		setCallComment: builder.mutation<{ data: { id: string; callComment: RmcComment | null } }, { id: string; comment: string }>({
			query: ({ id, comment }) => ({ url: `api/v1/aftersales/jobs/${id}/call-comment`, method: 'PUT', body: { comment } }),
			invalidatesTags: (_r, _e, { id }) => [LIST, { type: 'AfterSales', id }],
		}),
		/** Components needed (Service requests → Edit components needed): any of the options' list; [] clears it. */
		setComponentsNeeded: builder.mutation<{ data: { id: string; componentsNeeded: string[] } }, { id: string; components: string[] }>({
			query: ({ id, components }) => ({ url: `api/v1/aftersales/jobs/${id}/components-needed`, method: 'PUT', body: { components } }),
			invalidatesTags: (_r, _e, { id }) => [LIST, { type: 'AfterSales', id }, { type: 'AfterSales', id: 'OPTIONS' }],
		}),
		/** Rate the job's engineer 1–5 (Service requests → Rate engineers); null clears it. */
		rateEngineer: builder.mutation<{ data: { id: string; engineerRating: Job['engineerRating'] } }, { id: string; rating: number | null }>({
			query: ({ id, rating }) => ({ url: `api/v1/aftersales/jobs/${id}/engineer-rating`, method: 'PUT', body: { rating } }),
			invalidatesTags: (_r, _e, { id }) => [LIST, { type: 'AfterSales', id }],
		}),
		/** An admin moves a job to another RMC (it went to the wrong one); its ticket follows, and the old RMC's engineer comes off it. */
		// left: the RMC who moved it no longer sees it (it's the new RMC's now).
		reassignJobRmc: builder.mutation<{ data: Job; left?: boolean }, { id: string; rmc: string; note?: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/aftersales/jobs/${id}/reassign-rmc`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [LIST, { type: 'AfterSales', id }, { type: 'AfterSales', id: 'ENGINEERS' }],
		}),
		// A job escalated by Customer Success back to them for more information (Service requests → Send back to Customer Success).
		sendJobBackToCs: builder.mutation<{ data: Job; ticket: { id: string; number: string; status: string } }, { id: string; reason: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/aftersales/jobs/${id}/send-back`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [LIST, { type: 'AfterSales', id }],
		}),
		// A new job for today with this one's customer, product and issue (Service requests → Clone tickets).
		cloneJob: builder.mutation<{ data: Job }, { id: string }>({
			query: ({ id }) => ({ url: `api/v1/aftersales/jobs/${id}/clone`, method: 'POST' }),
			invalidatesTags: (_r, _e, { id }) => [LIST, { type: 'AfterSales', id }],
		}),
		saveEngineerProfile: builder.mutation<{ data: AfterSalesPerson }, { memberId: string } & EngineerProfileInput>({
			query: ({ memberId, ...body }) => ({ url: `api/v1/aftersales/engineers/${memberId}`, method: 'PUT', body }),
			invalidatesTags: [{ type: 'AfterSales', id: 'ENGINEERS' }, { type: 'AfterSales', id: 'OPTIONS' }],
		}),
		getTaskTypes: builder.query<{ data: { taskTypes: TaskTypeRule[]; photoSlots: { value: PhotoSlot; label: string }[] } }, void>({
			query: () => 'api/v1/aftersales/task-types',
			providesTags: [{ type: 'AfterSales', id: 'TASK_TYPES' }],
		}),
		saveTaskTypes: builder.mutation<{ data: { taskTypes: TaskTypeRule[] } }, TaskTypeRule[]>({
			query: (taskTypes) => ({ url: 'api/v1/aftersales/task-types', method: 'PUT', body: { taskTypes } }),
			invalidatesTags: [{ type: 'AfterSales', id: 'TASK_TYPES' }, { type: 'AfterSales', id: 'OPTIONS' }],
		}),
		getRmcs: builder.query<{ data: RmcSettings }, void>({
			query: () => 'api/v1/aftersales/rmcs',
			providesTags: [{ type: 'AfterSales', id: 'RMCS' }],
		}),
		/** The RMCs page's Save: the regions (every region dropdown lists them), the RMCs and the installation people. */
		saveRmcs: builder.mutation<{ data: RmcSettings }, { rmcs: { name: string; memberId: string | null; regions: string[] }[]; installationPeople: string[]; regions?: string[] }>({
			query: (body) => ({ url: 'api/v1/aftersales/rmcs', method: 'PUT', body }),
			invalidatesTags: [{ type: 'AfterSales', id: 'RMCS' }, { type: 'AfterSales', id: 'OPTIONS' }],
		}),
		reviewJob: builder.mutation<{ data: Job }, { id: string; outcome: ReviewOutcome; note?: string; approveException?: boolean; rmcComment: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/aftersales/jobs/${id}/review`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [LIST, { type: 'AfterSales', id }],
		}),
		getSheetStatus: builder.query<{ data: SheetStatus }, void>({
			query: () => 'api/v1/aftersales/sheet/status',
			providesTags: [{ type: 'AfterSales', id: 'SHEET' }],
		}),
		/** A Google Sheet's tabs, read with your own Google account. */
		getSheetTabs: builder.mutation<{ data: { spreadsheetId: string; name: string; tabs: { id: number; title: string; rows: number | null }[] } }, string>({
			query: (url) => ({ url: `api/v1/aftersales/sheet/tabs?url=${encodeURIComponent(url)}`, method: 'GET' }),
		}),
		linkSheet: builder.mutation<{ data: SheetStatus }, { spreadsheetId: string; tab: string }>({
			query: (body) => ({ url: 'api/v1/aftersales/sheet/link', method: 'PUT', body }),
			invalidatesTags: [{ type: 'AfterSales', id: 'SHEET' }],
		}),
		unlinkSheet: builder.mutation<{ data: SheetStatus }, void>({
			query: () => ({ url: 'api/v1/aftersales/sheet/link', method: 'DELETE' }),
			invalidatesTags: [{ type: 'AfterSales', id: 'SHEET' }],
		}),
		syncSheet: builder.mutation<{ data: { pulled: number; created: number; pushed: number; appended: number; status: SheetStatus } }, void>({
			query: () => ({ url: 'api/v1/aftersales/sheet/sync', method: 'POST' }),
			invalidatesTags: [LIST, { type: 'AfterSales', id: 'SHEET' }],
		}),
	}),
});

export const {
	useGetAfterSalesOptionsQuery,
	useGetAfterSalesDashboardQuery,
	useGetJobsQuery,
	useGetJobQuery,
	useGetCustomerVisitsQuery,
	useGetJobTicketAttachmentLinkMutation,
	useCreateJobMutation,
	useUpdateJobMutation,
	useDeleteJobMutation,
	useRecordJobStepMutation,
	useUploadJobPhotoMutation,
	useAddJobPhotoMutation,
	useRemoveJobPhotoMutation,
	useRequestJobDeletionMutation,
	useGetDeletionRequestsQuery,
	useGetDeletionCountQuery,
	useDecideDeletionMutation,
	useGetTaskTypesQuery,
	useGetEngineersQuery,
	useGetRmcEngineersQuery,
	useSetRmcCommentMutation,
	useSetCallCommentMutation,
	useRateEngineerMutation,
	useAddEngineerNoteMutation,
	useRemoveEngineerNoteMutation,
	useSetComponentsNeededMutation,
	useAssignAsRmcMutation,
	useReassignJobRmcMutation,
	useSendJobBackToCsMutation,
	useCloneJobMutation,
	useGetAfterSalesDashboardViewsQuery,
	useGetJobEventsQuery,
	useGetVisitLogQuery,
	useImportJobsLinkMutation,
	useGetSheetConflictsQuery,
	useResolveSheetConflictMutation,
	useSaveEngineerProfileMutation,
	useSaveTaskTypesMutation,
	useGetRmcsQuery,
	useSaveRmcsMutation,
	useImportJobsMutation,
	useGetSheetStatusQuery,
	useSyncSheetMutation,
	useGetSheetTabsMutation,
	useLinkSheetMutation,
	useUnlinkSheetMutation,
	useGetVisitsQuery,
	useCheckVisitMutation,
	useGetAfterSalesTeamMapQuery,
	useTroubleshootJobMutation,
	useAcceptJobMutation,
	useSaveJobDraftMutation,
	useReviewJobMutation,
} = aftersalesApi;

/** Download the jobs as Excel or CSV (signed in), with the list's filters. */
export const downloadJobs = async (format: 'xlsx' | 'csv', args: JobListArgs = {}) => {
	const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
	const res = await fetch(`${apiBaseUrl()}/api/v1/aftersales/jobs/export${qs({ ...args, page: undefined, limit: undefined, format })}`, {
		headers: token ? { Authorization: `Bearer ${token}` } : {},
	});
	if (!res.ok) {
		const body = await res.json().catch(() => ({}));
		throw new Error((body as { message?: string }).message || "Couldn't download the jobs");
	}
	const blob = await res.blob();
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = `aftersales-jobs-${new Date().toISOString().slice(0, 10)}.${format}`;
	document.body.appendChild(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
};

/** The kinds of photo Service requests → Download photos offers (the API's PHOTO_KINDS). */
export const PHOTO_KINDS = [
	{ value: 'ppe', label: 'Engineer / PPE photo' },
	{ value: 'unit', label: 'Before-work photo' },
	{ value: 'repair', label: 'Repair photo' },
	{ value: 'test', label: 'Test photo' },
	{ value: 'confirm', label: 'Customer sign-off photo' },
	{ value: 'completion', label: 'After-work photo' },
	{ value: 'stages', label: "The task type's own stage photos" },
	{ value: 'extra', label: "Extra photos and the engineer's note photos" },
] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number]['value'];

/**
 * Download tasks with their photos as Excel (Service requests → Download photos):
 * the customer and the task's details, the photos in the cells. kinds: none = all.
 */
export const downloadJobPhotos = async (args: JobListArgs & { kinds?: PhotoKind[]; withPhotos?: boolean }) => {
	const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
	const { withPhotos, ...rest } = args;
	const res = await fetch(`${apiBaseUrl()}/api/v1/aftersales/jobs/photos-export${qs({ ...rest, page: undefined, limit: undefined, withPhotos: withPhotos === false ? 'false' : undefined })}`, {
		headers: token ? { Authorization: `Bearer ${token}` } : {},
	});
	if (!res.ok) {
		const body = await res.json().catch(() => ({}));
		throw new Error((body as { message?: string }).message || "Couldn't download the photos");
	}
	const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? `aftersales-photos-${new Date().toISOString().slice(0, 10)}.xlsx`;
	const blob = await res.blob();
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = name;
	document.body.appendChild(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
};

/**
 * Service requests → Download report: one row a job (customer, issue, raised by, engineer, region,
 * status, components, RMC and call comments, ratings), filtered as picked; Excel or CSV.
 */
export const downloadJobReport = async (args: JobListArgs & { format: 'xlsx' | 'csv'; rated?: 'yes' | 'no' }) => {
	const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
	const res = await fetch(`${apiBaseUrl()}/api/v1/aftersales/jobs/report${qs({ ...args, page: undefined, limit: undefined })}`, {
		headers: token ? { Authorization: `Bearer ${token}` } : {},
	});
	if (!res.ok) {
		const body = await res.json().catch(() => ({}));
		throw new Error((body as { message?: string }).message || "Couldn't download the report");
	}
	const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? `service-requests-${new Date().toISOString().slice(0, 10)}.${args.format}`;
	const url = URL.createObjectURL(await res.blob());
	const link = document.createElement('a');
	link.href = url;
	link.download = name;
	document.body.appendChild(link);
	link.click();
	link.remove();
	URL.revokeObjectURL(url);
};

/** Status colours: distinct badge colours for each service request status. */
export const STATUS_TONE: Record<JobStatus, { bg: string; fg: string }> = {
	new: { bg: 'var(--brand-orange-soft)', fg: 'var(--brand-orange-text)' },
	assigned: { bg: 'rgba(79,70,229,0.12)', fg: '#4338ca' },
	accepted: { bg: 'rgba(2,132,199,0.12)', fg: '#0369a1' },
	in_progress: { bg: 'rgba(37,99,235,0.13)', fg: '#1d4ed8' },
	pending_review: { bg: 'rgba(124,58,237,0.12)', fg: '#6d28d9' },
	awaiting_customer: { bg: 'rgba(202,138,4,0.14)', fg: '#a16207' },
	awaiting_payment: { bg: 'rgba(219,39,119,0.12)', fg: '#be185d' },
	pending: { bg: 'rgba(217,119,6,0.14)', fg: '#b45309' },
	rework: { bg: 'rgba(220,53,69,0.12)', fg: 'var(--status-error)' },
	completed: { bg: 'rgba(16,185,129,0.14)', fg: '#047857' },
	closed: { bg: 'rgba(13,148,136,0.14)', fg: '#0f766e' },
	cancelled: { bg: 'var(--light-gray)', fg: 'var(--text-tertiary)' },
};

/** The statuses as people say them. */
export const STATUS_TEXT: Record<JobStatus, string> = {
	new: 'New',
	assigned: 'Assigned',
	accepted: 'Accepted',
	in_progress: 'In progress',
	awaiting_customer: 'Awaiting customer',
	awaiting_payment: 'Awaiting payment',
	pending: 'Pending',
	pending_review: 'Pending review',
	rework: 'Rework',
	completed: 'Completed',
	// Customer Success closes a completed job: it still shows as Completed.
	closed: 'Completed',
	cancelled: 'Cancelled',
};

/** Open jobs (not completed, closed or cancelled). */
export const OPEN_STATUSES: JobStatus[] = ['new', 'assigned', 'accepted', 'in_progress', 'awaiting_customer', 'awaiting_payment', 'pending', 'pending_review', 'rework'];

export type AfterSalesReport = 'jobs' | 'visits' | 'engineers' | 'rmc' | 'regions' | 'months' | 'reasons';

/** Download an After Sales report for a period (daily, weekly, monthly, annual). */
export const downloadAfterSalesReport = async (dataset: AfterSalesReport, format: 'xlsx' | 'csv', args: { from?: string; to?: string; region?: string }) => {
	const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
	const res = await fetch(`${apiBaseUrl()}/api/v1/aftersales/reports/export${qs({ dataset, format, ...args })}`, {
		headers: token ? { Authorization: `Bearer ${token}` } : {},
	});
	if (!res.ok) {
		const body = await res.json().catch(() => ({}));
		throw new Error((body as { message?: string }).message || "Couldn't create the report");
	}
	const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `aftersales-${dataset}.${format}`;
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

/** After Sales → Activity → Visits: an engineer's visit (a job checked in to) with its details. */
export interface VisitLogArgs {
	engineerId?: string;
	region?: string;
	taskType?: string;
	from?: string;
	to?: string;
	search?: string;
	review?: 'waiting' | 'approved' | 'sent_back' | 'none';
	verify?: 'to_check' | 'confirmed' | 'not_confirmed' | 'unreachable' | 'disputed';
}
export interface VisitLogRow {
	id: string;
	jobNumber: string;
	status: JobStatus;
	statusLabel: string;
	customer: string | null;
	phone: string | null;
	metWith: string | null;
	address: string | null;
	taskType: string | null;
	productIssue: string | null;
	region: string | null;
	rmcName: string | null;
	engineer: string | null;
	checkedInAt: string;
	checkedOutAt: string | null;
	minutesOnSite: number | null;
	photos: number;
	diagnosis: string | null;
	repairNotes: string | null;
	testResult: string | null;
	workSummary: string | null;
	customerConfirmed: boolean | null;
	customerRating: number | null;
	customerFeedback: string | null;
	customerSignoffName: string | null;
	review: { state: string; label: string; note?: string | null; at?: string | null } | null;
	verification: { state: string; label: string; note?: string | null; at?: string | null; dispute?: boolean; rating?: number | null };
}
export interface VisitLogTotals {
	visits: number;
	waitingReview: number;
	toVerify: number;
	disputed: number;
	avgMinutesOnSite: number | null;
	engineers: number;
}

/** The detailed visits export (one row a visit, every detail), as Excel or CSV. */
export const downloadVisitLog = async (format: 'xlsx' | 'csv', args: VisitLogArgs) => {
	const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
	const res = await fetch(`${apiBaseUrl()}/api/v1/aftersales/activity/visits/export${qs({ format, ...args })}`, {
		headers: token ? { Authorization: `Bearer ${token}` } : {},
	});
	if (!res.ok) {
		const body = await res.json().catch(() => ({}));
		throw new Error((body as { message?: string }).message || "Couldn't create the export");
	}
	const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `aftersales-visits.${format}`;
	const url = URL.createObjectURL(await res.blob());
	const a = document.createElement('a');
	a.href = url;
	a.download = name;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
};
