import { baseApi } from './baseApi';
import type { Job } from './aftersalesApi';
import { apiBaseUrl } from '@/utils/apiBase';
import { TOKEN_KEY } from '@/utils/storageKeys';

// Customer Success (API: /api/v1/customer-success). The department's own
// tables: tickets (inquiries and complaints) and their history, follow ups and
// attempts, live chats and messages. Screens map these rows to their own
// shapes in components/features/customerSuccess/csAdapters.ts.

export type CsKind = 'inquiry' | 'complaint' | 'request';
export type CsPriority = 'high' | 'medium' | 'low';
export type CsChannel = 'Phone call' | 'Email' | 'Chat' | 'WhatsApp' | 'Walk-in';
export type CsTeam = 'RMCs' | 'Credit' | 'Sales' | 'Logistics' | 'Customer Success';
export type CsStatus = 'new' | 'assigned' | 'investigating' | 'escalated' | 'follow_up' | 'resolved' | 'closed';
export type CsTicketStatus = 'open' | 'investigation' | 'escalated' | 'resolved' | 'closed';
export type CsPerson = { id: string; name: string | null };

export interface CsAttachment {
	index: number;
	name: string;
	size: number;
	contentType: string;
}

/** A ticket's job on After Sales' Maintenance sheet. */
export interface CsMaintenanceJob {
	id: string;
	number: string | null;
	status: string | null;
	/** The engineer on it; null while it waits on the Maintenance sheet. */
	engineer: string | null;
}

export interface CsTicket {
	id: string;
	number: string;
	kind: CsKind;
	category: string;
	title: string;
	message: string;
	impact: string | null;
	resolutionWanted: string | null;
	startedOn: string | null;
	product: string | null;
	productIssue: string | null;
	serial: string | null;
	accountRef: string | null;
	angazaId: string | null;
	/** When the product was registered to the customer; warranty runs from here. */
	registrationDate: string | null;
	warranty: { months: number; until: string; under: boolean } | null;
	reference: string | null;
	/** What the contact was for: short call, customer education, feedback, onboarding… */
	actionPoint: string | null;
	customer: {
		id: string | null;
		name: string;
		title: string | null;
		firstName: string | null;
		lastName: string | null;
		phone: string;
		altPhone: string | null;
		email: string | null;
		state: string | null;
		address: string | null;
	};
	/** The inquiry form's sales questions. */
	leadSource: string | null;
	customerType: string | null;
	productSold: string | null;
	electricityHours: string | null;
	/** The complaint form's Escalation sheet inputs. */
	territory: string | null;
	warrantyStatus: string | null;
	severity: string | null;
	callStatus: string | null;
	productModel: string | null;
	productType: string | null;
	/** A complaint's Task type (its After Sales job starts as it) and Freezer size; null on older tickets. */
	taskType?: string | null;
	freezerSize?: string | null;
	channel: CsChannel;
	preferredContact: string;
	sendConfirmation: boolean;
	priority: CsPriority;
	status: CsStatus;
	ticketStatus: CsTicketStatus;
	team: CsTeam | null;
	assignee: CsPerson | null;
	/** Tickets sent to the RMCs: the RMC (a name from After Sales' RMCs page; id: their team member, when they're one), and when the engineer's visit is due. */
	rmc: { id: string | null; name: string | null } | null;
	engineerDueAt: string | null;
	/** The After Sales job it made on the Maintenance sheet (tickets sent to the engineers). */
	maintenanceJob: CsMaintenanceJob | null;
	investigationStage: number | null;
	slaDueAt: string;
	firstResponseAt: string | null;
	resolvedAt: string | null;
	closedAt: string | null;
	/** FTR: settled on the first contact; NFTR: it took more. Set when it's resolved. */
	resolutionType: CsResolutionType | null;
	/** The customer's rating of the agent, 1 to 5. */
	agentRating: number | null;
	/** 2.8 Structured CS / Regional Consultant diagnosis & conclusion form. */
	diagnosis?: {
		issue: string | null;
		finding: string | null;
		componentRequired: string | null;
		conclusion: 'resolved_by_phone' | 'physical_visitation' | null;
		scheduledVisitAt: string | null;
		diagnosedBy: string | null;
		diagnosedAt: string | null;
	} | null;
	attachments: CsAttachment[];
	createdBy: CsPerson | null;
	createdAt: string;
	updatedAt: string;
	/** The person who logged it can correct it until then. */
	editableUntil: string;
	/** Escalated now or before (moved back since): it can't be edited any more (even in the window). */
	escalated?: boolean;
	/** Who corrected it last, when, and every field corrected (EditableField names). */
	edited: { at: string; by: CsPerson | null; fields: string[] } | null;
	/** Sent for deletion: waiting in Deletion approvals (it stays until approved). */
	deletionPending?: { id: string; requestedBy: string | null; requestedAt: string | null; reason: string | null } | null;
}

export type CsResolutionType = 'FTR' | 'NFTR';

/** GET /customer-success/search: newest first, up to 50 of each. */
export interface CsSearchResults {
	q: string;
	tickets: {
		id: string;
		number: string;
		kind: CsKind;
		title: string;
		category: string | null;
		status: CsStatus;
		priority: CsPriority;
		team: CsTeam | null;
		customer: { name: string; phone: string | null };
		angazaId: string | null;
		/** Investigating or escalated: it's on Investigations too. */
		investigating: boolean;
		createdAt: string;
		updatedAt: string;
	}[] | null;
	followUps: {
		id: string;
		ticketNumber: string;
		title: string;
		status: 'open' | 'closed';
		overdue: boolean;
		outcome: string | null;
		dueAt: string | null;
		closedAt: string | null;
		customer: { name: string; phone: string | null };
	}[] | null;
	onboarding: {
		id: string;
		number: string;
		status: string;
		statusLabel: string;
		product: string | null;
		followUpDueAt: string | null;
		customer: { name: string; phone: string | null };
		createdAt: string;
	}[] | null;
}

export interface CsEvent {
	id: string;
	kind: 'created' | 'assigned' | 'status' | 'priority' | 'finding' | 'note' | 'follow_up' | 'chat' | 'edited' | 'tagged' | 'tag_reply' | 'rmc_reminder' | 'credit_call' | 'credit_done';
	from: CsStatus | null;
	to: CsStatus | null;
	stage: number | null;
	stageLabel: string | null;
	note: string | null;
	data: Record<string, unknown> | null;
	by: CsPerson | null;
	at: string;
}

export interface CsTicketDetail extends CsTicket {
	timeline: { label: string; by: string | null; at: string | null }[];
	events: CsEvent[];
	findings: CsEvent[];
	followUps: { id: string; status: 'open' | 'closed'; outcome: string | null; dueAt: string; attempts: number; closedAt: string | null }[];
	chats: { id: string; source: string; lastMessageAt: string }[];
	/** People tagged with @ while it wasn't resolved, and their replies. */
	tags?: CsTag[];
	/** Reminders to whoever has it (its RMC, the person or department it's with, else the leads). */
	rmcReminder?: CsRmcReminderState;
	/** Phone system call recordings (HoduCC) matched by the customer's phone number. */
	callRecordings?: {
		callId: string;
		direction: string;
		agentName: string | null;
		startedAt: string | null;
		talkS: number;
		hasRecording: boolean;
		playbackUrl: string | null;
	}[];
}

/** Whether a reminder can be sent on the ticket, who it goes to, its response period (SLA) and the reminders so far. */
export interface CsRmcReminderState {
	canSend: boolean;
	/** Why not, when canSend is false. */
	blocked: string | null;
	/** Who a reminder goes to: its RMC (or the RMC desk), the person who has it, the department's admin, or the Customer Success leads. */
	to: { kind: 'rmc' | 'desk' | 'assignee' | 'department' | 'leads'; name: string };
	team: CsTeam | null;
	responseHours: number;
	/** When the ticket reached its team, and when the response period ends (nobody has it: its first-response time). */
	since: string | null;
	dueAt: string | null;
	/** The response period is over. A reminder before then is allowed, but early. */
	overdue: boolean;
	count: number;
	lastAt: string | null;
}

/** One reminder sent (RMC Reminders page). */
export interface CsRmcReminder {
	id: string;
	at: string;
	note: string | null;
	early: boolean;
	/** Which reminder it was on its ticket (1st, 2nd…). */
	number: number | null;
	/** The ticket's RMC isn't a CRM user, so it went to the RMC desk. */
	desk: boolean;
	sender: CsPerson | null;
	/** Who it went to (the RMC, the person, "the Credit admin", "the Customer Success leads"). */
	sentTo: string | null;
	team: CsTeam | null;
	ticket: { id: string; number: string; title: string; status: CsStatus; customer: string | null; phone: string | null; reminders: number };
}

export interface CsRmcReminderFilters {
	from?: string;
	to?: string;
	sentTo?: string;
	senderId?: string;
	early?: 'true' | 'false';
	search?: string;
	page?: number;
	limit?: number;
}

/** One person tagged on a ticket: what they were asked and their reply (why it isn't resolved). */
export interface CsTag {
	id: string;
	member: { id: string; name: string | null };
	askedBy: { id: string; name: string | null } | null;
	ask: string;
	reply: string | null;
	repliedAt: string | null;
	at: string;
}

/** Someone who can be tagged: After Sales (engineers first) and Customer Success; onTicket: the job's engineer or RMC. */
export interface CsTaggable {
	id: string;
	name: string;
	roleName: string | null;
	group: 'Engineers' | 'After Sales' | 'Customer Success';
	onTicket: string | null;
}

export interface Paged<T> {
	data: T[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface CsTicketFilters {
	kind?: CsKind;
	status?: CsStatus | 'open';
	statuses?: string;
	priority?: CsPriority;
	/** 'none': no team picked yet. */
	team?: CsTeam | 'none';
	channel?: CsChannel;
	mine?: boolean;
	/** Whose tickets: assigned to the signed-in person, or to someone else. */
	owner?: CsTicketOwner;
	assigneeId?: string;
	unassigned?: boolean;
	overdue?: boolean;
	from?: string;
	to?: string;
	/** More filters: FTR / NFTR, territory, product, category and who logged it. */
	resolutionType?: CsResolutionType;
	territory?: string;
	product?: string;
	category?: string;
	createdById?: string;
	search?: string;
	sort?: 'newest' | 'oldest' | 'priority' | 'updated';
	page?: number;
	/** Up to 10,000: the lists show every ticket on one page. */
	limit?: number;
}

export type CsTicketOwner = 'mine' | 'others' | 'all';

export interface NewCsTicket {
	kind: CsKind;
	/** Left out for an inquiry (logged as "General inquiry"). */
	category?: string;
	subject: string;
	description: string;
	impact?: string;
	resolutionWanted?: string;
	startedOn?: string;
	product?: string;
	productIssue?: string;
	serial?: string;
	accountRef?: string;
	angazaId?: string;
	registrationDate?: string;
	reference?: string;
	actionPoint?: string;
	leadSource?: string;
	customerType?: string;
	productSold?: string;
	electricityHours?: string;
	territory?: string;
	warrantyStatus?: string;
	severity?: string;
	callStatus?: string;
	productModel?: string;
	productType?: string;
	taskType?: string;
	freezerSize?: string;
	/** An inquiry sends a first and last name (the full name is made from them) and the state. */
	customer: { name?: string; title?: string; firstName?: string; lastName?: string; phone: string; altPhone?: string; email?: string; state?: string; address?: string };
	channel: CsChannel;
	preferredContact?: string;
	sendConfirmation?: boolean;
	priority: CsPriority;
	/** null: no department yet (a complaint, routed from Inquiries & Complaints). */
	team?: CsTeam | null;
	assigneeId?: string;
	resolutionType?: CsResolutionType;
	agentRating?: number;
	/** FTR (resolved on the first contact): closed as it's logged, with no escalating. */
	close?: boolean;
	attachments?: CsUpload[];
	clientRef?: string;
}

export interface CsUpload {
	key: string;
	name: string;
	size: number;
	contentType: string;
}

export interface CsInvestigation {
	ticket: CsTicket;
	stage: 1 | 2 | 3 | 4;
	stageLabel: string;
	findings: { id: string; text: string; stage: number | null; by: string | null; at: string }[];
	daysOpen: number;
}

export interface CsFollowUp {
	id: string;
	ticketId: string;
	ticketNumber: string;
	title: string;
	complaintVia: CsChannel;
	customer: { name: string; phone: string; location: string | null };
	preferredChannel: string;
	priority: CsPriority;
	product: string | null;
	serial: string | null;
	assignee: CsPerson | null;
	assignedAt: string;
	/** When the ticket was logged. */
	ticketCreatedAt?: string | null;
	dueAt: string;
	dueNote: string | null;
	investigationNote: string | null;
	/** From After Sales when its job is completed: the job, RMC, engineer, diagnosis and parts too. */
	repair: { by?: string; team?: string; at?: string; work?: string; jobId?: string; jobNumber?: string; rmc?: string | null; engineer?: string | null; diagnosis?: string | null; parts?: string | null; /** Why the job had been pending before it was completed (e.g. Component), and on whom. */ pendingReason?: string | null; pendingOn?: string | null } | null;
	attempts: number;
	status: 'open' | 'closed';
	outcome: 'confirmed' | 'unresolved' | 'closed' | null;
	closedAt: string | null;
	overdue: boolean;
	/** The customer's latest ratings on a call, 1–5 each (null: not asked). */
	ratings?: { engineer: number | null; koolboks: number | null; at: string } | null;
	history?: { id: string; channel: string; result: string; cooling: string | null; notes: string; outcome: string; engineerRating?: number | null; koolboksRating?: number | null; nextDueAt: string | null; by: CsPerson | null; at: string }[];
}

export interface CsAttempt {
	channel: string;
	result: string;
	cooling?: 'yes' | 'no' | 'other';
	notes: string;
	/** closed: "Close the ticket" (reached or not): the ticket is closed with it. */
	outcome: 'confirmed' | 'unresolved' | 'unsuccessful' | 'closed';
	nextDueAt?: string;
	/** The customer's ratings, 1–5 (only when they were reached). */
	engineerRating?: number;
	koolboksRating?: number;
}

export interface CsChatMessage {
	id: string;
	from: 'customer' | 'agent' | 'system';
	text: string;
	at: string;
	status?: 'sent' | 'delivered' | 'read';
	by?: string;
	/** url: a link that works for about five minutes (to show the photo or open the file). */
	attachment?: { name: string; kind: 'image' | 'file' | 'voice'; size?: number; contentType?: string; url?: string; duration?: number };
	clientRef?: string;
}

export interface CsConversation {
	id: string;
	customer: { id: string | null; name: string; phone: string | null; account: string | null; location: string | null; product: string | null; serial: string | null };
	source: 'WhatsApp' | 'Web chat' | 'App';
	status: 'open' | 'closed';
	waiting: boolean;
	assignee: CsPerson | null;
	ticket: { id: string; number: string } | null;
	unread: number;
	pinned: boolean;
	lastMessage: { from: CsChatMessage['from']; text: string | null; attachment: boolean; attachmentKind?: 'image' | 'file' | 'voice' | null; attachmentName?: string | null; at: string } | null;
	lastMessageAt: string;
	lastCustomerAt: string | null;
	createdAt: string;
	messages?: CsChatMessage[];
}

export interface CsStat {
	value: number;
	previous: number;
	versus: string;
	trend: number[];
	overdue?: number;
}

/** Every ticket matching a list's filters (not just its page), counted on the server: Inquiries & Complaints' cards. */
export interface CsTicketSummary {
	all: number;
	inquiry: number;
	complaint: number;
	request: number;
	highComplaints: number;
	/** Not with a team yet (and not closed). */
	unassigned: number;
	/** Of those, within 30 minutes of the first-response deadline (or past it). */
	nearSla: number;
}

export interface CsDashboard {
	today: string;
	stats: { total: CsStat; newToday: CsStat; investigating: CsStat; followUps: CsStat; resolved: CsStat };
	open: number;
	replyOverdue: number;
	/** 2.6 / 2.9 Resolution split: resolved by phone vs sent to field (physical visitation). */
	resolutionSplit?: { resolvedByPhone: number; sentToField: number };
	/** Follow-up calls set this month: closed, confirmed by the customer, and the closure rate (%, null with none). */
	followUpClosure?: { made: number; closed: number; confirmed: number; rate: number | null; lastMonthRate: number | null };
	/** The customer's average ratings (1–5) on follow-up calls this month. */
	ratings?: { engineer: number | null; engineerCount: number; koolboks: number | null; koolboksCount: number };
	avgFirstResponseMins: number | null;
	daily: { day: string; created: number; resolved: number }[];
	byStatus: Partial<Record<CsStatus, number>>;
	topIssues: { label: string; kind: CsKind; count: number }[];
	channels: { label: string; count: number }[];
	followUpQueue: {
		id: string;
		dueAt: string;
		overdue: boolean;
		attempts: number;
		assignee: CsPerson | null;
		ticket: { id: string; number: string; kind: CsKind; title: string; priority: CsPriority; team: CsTeam | null; channel: string };
		customer: { name: string; phone: string };
	}[];
	pendingReplies: { id: string; number: string; kind: CsKind; title: string; customer: { name: string; phone: string }; priority: CsPriority; team: CsTeam | null; channel: CsChannel; slaDueAt: string; createdAt: string }[];
	activity: { id: string; kind: CsEvent['kind']; from: CsStatus | null; to: CsStatus | null; stage: number | null; note: string | null; data: { team?: string; changes?: { label: string }[] } | null; by: string | null; at: string; ticket: { id: string; number: string; title: string } }[];
}

export interface CsSla {
	firstResponse: Record<CsPriority, number>;
	engineerVisitHours: number;
	callbackHours: number;
	/** A ticket sent to the RMCs: hours for the RMC to attend to it before a reminder is due. */
	rmcResponseHours: number;
	updatedAt?: string | null;
	updatedBy?: string | null;
}

export interface CsOptions {
	/** Built-in categories, then the ones the department added by typing them (`custom`; team may be unset). */
	categories: Record<CsKind, { value: string; team: CsTeam | null; custom?: boolean }[]>;
	/** Products, product issues and action points: built-in, then the ones the department typed in. */
	lists: { product: string[]; productType: string[]; issue: string[]; action: string[]; leadSource: string[]; customerType: string[]; productSold: string[]; electricityHours: string[]; freezerSize?: string[] };
	resolutionTypes: CsResolutionType[];
	titles: string[];
	/** The complaint form's Escalation sheet inputs. */
	territories: string[];
	warrantyStatuses: string[];
	/** After Sales' active task types, for a complaint's Task type. */
	taskTypes?: string[];
	severities: string[];
	callStatuses: string[];
	states: string[];
	warrantyMonths: number;
	editWindowMins: number;
	teams: CsTeam[];
	channels: CsChannel[];
	contactPreferences: string[];
	priorities: CsPriority[];
	firstResponse: Record<CsPriority, string>;
	/** The SLAs in minutes (first reply) and hours (engineer visit, follow-up call), from the SLA screen. */
	sla: CsSla;
	/** Inquiries always go to this team (Sales). */
	inquiryTeam: CsTeam;
	/** The RMCs on After Sales' RMCs page, with the region each covers. */
	/** region: all the RMC's regions in one label ("Lagos, Ibadan"); regions: each of them. */
	rmcs: { name: string; region: string; regions: string[]; memberId: string | null }[];
	engineers?: { id: string; name: string; roleName?: string | null }[];
	components?: string[];
	stages: string[];
	followUpChannels: string[];
	contactResults: string[];
	chatSources: string[];
	people: { id: string; name: string; roleName: string | null }[];
}

/** One of a customer's open tickets, shown while a new one is logged for them (GET /customers/open-tickets). */
export interface CsOpenTicket {
	id: string;
	number: string;
	kind: CsKind;
	title: string;
	status: CsStatus;
	/** "New", "Escalated", "Follow up"… */
	statusLabel: string;
	/** FTR / NFTR: the form warns when an NFTR ticket is already open (another can still be logged). */
	resolutionType?: CsResolutionType | null;
	/** Its Angaza account: the warning is for an open NFTR ticket on the same one. */
	angazaId?: string | null;
	team: CsTeam | null;
	assignee: CsPerson | null;
	rmc: { id: string | null; name: string | null } | null;
	createdAt: string;
	/** Who a reminder on it goes to, and whether this person can send one now. */
	reminder: CsRmcReminderState;
}

export interface CsCustomerMatch {
	customerId: string | null;
	name: string;
	phone: string;
	email: string | null;
	accountId: string | null;
	address: string | null;
	product: string | null;
	serial: string | null;
	source: 'crm' | 'tickets' | 'onboarding';
}

export const CS_PATH = 'api/v1/customer-success';

/** Follow ups list filters: the tab (view) and the queue's filters. counts cover every match, not just the page. */
export interface CsFollowUpFilters {
	view?: 'due' | 'overdue' | 'open' | 'closed' | 'all';
	mine?: boolean;
	/** Ticket number, title, customer, phone or serial. */
	search?: string;
	priority?: CsPriority;
	/** A Customer Success person, or "none" for follow ups not given out yet. */
	assigneeId?: string;
	outcome?: 'confirmed' | 'unresolved' | 'closed';
	rated?: 'yes' | 'no';
	/** Whether from / to are the days it was due or closed. */
	dateBy?: 'due' | 'closed';
	from?: string;
	to?: string;
	/** The Closed tab: closed in the last N days. */
	closedDays?: number;
	sort?: 'due' | 'priority';
}

/** Download the follow ups report (Excel or CSV, signed in): a view's follow ups with their outcome, last contact and ratings. */
/** Follow ups → Download report's filters (the API's follow-ups/export). */
export interface FollowUpReportFilters {
	view?: 'due' | 'overdue' | 'open' | 'closed' | 'all';
	search?: string;
	outcome?: 'confirmed' | 'unresolved' | 'closed';
	rated?: 'yes' | 'no';
	priority?: string;
	assigneeId?: string;
	/** Whether from / to are the days it was due or closed. */
	dateBy?: 'due' | 'closed';
	from?: string;
	to?: string;
}

export const downloadCsFollowUps = async (format: 'xlsx' | 'csv', args: FollowUpReportFilters = {}) => {
	const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
	const params = new URLSearchParams({ format });
	for (const [k, v] of Object.entries({ ...args, search: args.search?.trim() })) if (v) params.set(k, String(v));
	const res = await fetch(`${apiBaseUrl()}/${CS_PATH}/follow-ups/export?${params}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
	if (!res.ok) {
		const body = await res.json().catch(() => ({}));
		throw new Error((body as { message?: string }).message || "Couldn't download the report");
	}
	const url = URL.createObjectURL(await res.blob());
	const a = document.createElement('a');
	a.href = url;
	a.download = `follow-ups-${args.view ?? 'all'}-${new Date().toISOString().slice(0, 10)}.${format}`;
	document.body.appendChild(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
};
const TAG = 'CustomerSuccess' as const;

const qs = (f: object) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '' && v !== null && v !== false) p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

export const customerSuccessApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (builder) => ({
		getCsMe: builder.query<{ data: { department: string; userId: string; can: Record<string, Record<'view' | 'create' | 'edit' | 'delete', boolean>> } }, void>({
			query: () => `${CS_PATH}/me`,
			providesTags: [TAG],
		}),
		getCsOptions: builder.query<{ data: CsOptions }, void>({
			query: () => `${CS_PATH}/options`,
			// A new ticket can add a category, so it refreshes with the tickets.
			providesTags: [TAG],
		}),
		getCsAgentDashboard: builder.query<{ data: CsAgentDashboard }, string | void>({
			query: (memberId) => `${CS_PATH}/dashboard/agent${memberId ? `?memberId=${encodeURIComponent(memberId)}` : ''}`,
			providesTags: [TAG],
		}),
		/** Which dashboard this person gets (Settings → Permission → Dashboard): team or agent. */
		getCsDashboardViews: builder.query<{ data: { key: string; view: 'team' | 'agent'; name: string; about?: string }[] }, void>({
			query: () => `${CS_PATH}/dashboard/views`,
			providesTags: [TAG],
		}),
		getCsDashboard: builder.query<{ data: CsDashboard }, void>({
			query: () => `${CS_PATH}/dashboard`,
			providesTags: [TAG],
		}),
		searchCsCustomers: builder.query<{ data: CsCustomerMatch[] }, string>({
			query: (search) => `${CS_PATH}/customers${qs({ search })}`,
		}),
		/** The header's quick search in Customer Success: one customer's name or phone in every ticket, follow-up and onboarding task (null: a part you can't open). */
		searchCsEverywhere: builder.query<{ data: CsSearchResults }, string>({
			query: (q) => `${CS_PATH}/search${qs({ q })}`,
			providesTags: [TAG],
			keepUnusedDataFor: 30,
		}),
		/** A customer's open tickets, by phone: the new-ticket form warns with them (another can still be logged). */
		getCsCustomerOpenTickets: builder.query<{ data: CsOpenTicket[]; canRemind: boolean }, { phone: string }>({
			query: ({ phone }) => `${CS_PATH}/customers/open-tickets${qs({ phone })}`,
			providesTags: [TAG],
		}),
		getCsTickets: builder.query<Paged<CsTicket> & { counts: Partial<Record<CsStatus, number>>; summary?: CsTicketSummary }, CsTicketFilters>({
			query: (f) => `${CS_PATH}/tickets${qs(f)}`,
			providesTags: [TAG],
		}),
		getCsTicket: builder.query<{ data: CsTicketDetail }, string>({
			query: (ref) => `${CS_PATH}/tickets/${encodeURIComponent(ref)}`,
			providesTags: (_r, _e, ref) => [TAG, { type: TAG, id: ref }],
		}),
		/** Delete a ticket: CS Deletion approvals → Edit deletes at once (204); anyone else (Delete, their own ticket) sends it for approval. */
		deleteCsTicket: builder.mutation<{ data: CsDeletionRequest; pendingApproval: true } | null, { ref: string; reason?: string }>({
			query: ({ ref, reason }) => ({ url: `${CS_PATH}/tickets/${encodeURIComponent(ref)}${qs({ reason: reason || undefined })}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		/** Deletion approvals: the queue (pending by default). */
		getCsDeletionRequests: builder.query<{ data: CsDeletionRequest[]; canDecide: boolean }, { status?: 'pending' | 'approved' | 'rejected' | 'all' } | void>({
			query: (args) => `${CS_PATH}/deletion-requests${qs({ status: args?.status ?? 'pending' })}`,
			providesTags: [TAG],
		}),
		getCsDeletionCount: builder.query<{ data: { pending: number } }, void>({
			query: () => `${CS_PATH}/deletion-requests/count`,
			providesTags: [TAG],
		}),
		decideCsDeletion: builder.mutation<{ data: CsDeletionRequest }, { id: string; approve: boolean; note?: string }>({
			query: ({ id, ...body }) => ({ url: `${CS_PATH}/deletion-requests/${id}/decide`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		createCsTicket: builder.mutation<{ data: CsTicket }, NewCsTicket>({
			query: (body) => ({ url: `${CS_PATH}/tickets`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getCsSla: builder.query<{ data: CsSla }, void>({
			query: () => `${CS_PATH}/sla`,
			providesTags: [TAG],
		}),
		saveCsSla: builder.mutation<{ data: CsSla }, Partial<Pick<CsSla, 'engineerVisitHours' | 'callbackHours' | 'rmcResponseHours'>> & { firstResponse?: Partial<Record<CsPriority, number>> }>({
			query: (body) => ({ url: `${CS_PATH}/sla`, method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
		updateCsTicket: builder.mutation<{ data: CsTicket }, { ref: string; team?: CsTeam | null; assigneeId?: string | null; rmc?: string | null; priority?: CsPriority; note?: string }>({
			query: ({ ref, ...body }) => ({ url: `${CS_PATH}/tickets/${encodeURIComponent(ref)}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		// The person who logged it corrects it, in its first editWindowMins (fields as on a new ticket; '' clears one).
		editCsTicket: builder.mutation<{ data: CsTicket; changes: { field: string; label: string; from: string | null; to: string | null }[] }, { ref: string } & Partial<Omit<NewCsTicket, 'kind' | 'priority' | 'team' | 'assigneeId' | 'attachments' | 'clientRef' | 'sendConfirmation' | 'customer' | 'startedOn' | 'registrationDate'>> & { startedOn?: string | null; registrationDate?: string | null; customer?: Partial<NewCsTicket['customer']> }>({
			query: ({ ref, ...body }) => ({ url: `${CS_PATH}/tickets/${encodeURIComponent(ref)}/details`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		// Escalating needs the serial or account number (send one when the ticket has neither); resolving needs the resolution type.
		setCsTicketStatus: builder.mutation<
			{ data: CsTicket },
			{ ref: string; status: Exclude<CsStatus, 'follow_up'>; note?: string; serial?: string; accountRef?: string; resolutionType?: CsResolutionType; agentRating?: number }
		>({
			query: ({ ref, ...body }) => ({ url: `${CS_PATH}/tickets/${encodeURIComponent(ref)}/status`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		addCsNote: builder.mutation<{ data: CsTicketDetail }, { ref: string; text: string }>({
			query: ({ ref, ...body }) => ({ url: `${CS_PATH}/tickets/${encodeURIComponent(ref)}/notes`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getCsTaggable: builder.query<{ data: CsTaggable[] }, string>({
			query: (ref) => `${CS_PATH}/tickets/${encodeURIComponent(ref)}/taggable`,
		}),
		tagCsPeople: builder.mutation<{ data: CsTag[] }, { ref: string; text: string; memberIds: string[] }>({
			query: ({ ref, ...body }) => ({ url: `${CS_PATH}/tickets/${encodeURIComponent(ref)}/tags`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		/** Remind the ticket's RMC they're yet to attend to it (notified and emailed; on the ticket's history). */
		sendCsRmcReminder: builder.mutation<{ data: { state: CsRmcReminderState; reminder: { id: string; at: string; count: number; early: boolean } } }, { ref: string; note?: string }>({
			query: ({ ref, ...body }) => ({ url: `${CS_PATH}/tickets/${encodeURIComponent(ref)}/rmc-reminders`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		/** Tickets waiting for someone: escalated, with the RMCs, or not attended to (overdue first). */
		getCsWaitingReminders: builder.query<
			Paged<{ ticket: { id: string; number: string; kind: CsKind; title: string; status: CsStatus; priority: CsPriority; customer: string | null; phone: string | null }; reminder: CsRmcReminderState }> & { totals: { waiting: number; overdue: number } },
			{ team?: CsTeam | 'none'; overdue?: boolean; search?: string; page?: number; limit?: number }
		>({
			query: (f) => `${CS_PATH}/reminders/waiting${qs(f)}`,
			providesTags: [TAG],
		}),
		/** Every reminder sent (RMC Reminders). */
		getCsRmcReminders: builder.query<
			Paged<CsRmcReminder> & { totals: { reminders: number; tickets: number; early: number }; filters: { sentTo: string[]; senders: { id: string; name: string }[] } },
			CsRmcReminderFilters
		>({
			query: (f) => `${CS_PATH}/rmc-reminders${qs(f)}`,
			providesTags: [TAG],
		}),
		addCsFinding: builder.mutation<{ data: CsTicketDetail }, { ref: string; text: string; stage?: number }>({
			query: ({ ref, ...body }) => ({ url: `${CS_PATH}/tickets/${encodeURIComponent(ref)}/findings`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getCsAttachmentLink: builder.mutation<{ data: { url: string; absolute: boolean } }, { ref: string; index: number }>({
			query: ({ ref, index }) => ({ url: `${CS_PATH}/tickets/${encodeURIComponent(ref)}/attachments/${index}` }),
		}),
		getCsInvestigations: builder.query<
			Paged<CsInvestigation> & { counts: { all: number; investigation: number; escalated: number; overdue: number } },
			{ tab?: 'all' | 'investigation' | 'escalated' | 'overdue'; team?: CsTeam; search?: string; page?: number; limit?: number }
		>({
			query: (f) => `${CS_PATH}/investigations${qs(f)}`,
			providesTags: [TAG],
		}),
		getCsFollowUps: builder.query<
			Paged<CsFollowUp> & { counts: { due: number; overdue: number; closed: number; all: number } },
			CsFollowUpFilters & { page?: number; limit?: number }
		>({
			query: (f) => `${CS_PATH}/follow-ups${qs(f)}`,
			providesTags: [TAG],
		}),
		getCsFollowUp: builder.query<{ data: CsFollowUp }, string>({
			query: (id) => `${CS_PATH}/follow-ups/${id}`,
			providesTags: [TAG],
		}),
		/** The engineer's report behind a follow up: its After Sales job, read only. */
		getCsFollowUpReport: builder.query<{ data: Job }, string>({
			query: (id) => `${CS_PATH}/follow-ups/${id}/report`,
			providesTags: [TAG],
		}),
		createCsFollowUp: builder.mutation<{ data: CsFollowUp }, { ref: string; dueAt: string; dueNote?: string; assigneeId?: string; preferredChannel?: CsChannel; investigationNote?: string; repair?: CsFollowUp['repair'] }>({
			query: ({ ref, ...body }) => ({ url: `${CS_PATH}/tickets/${encodeURIComponent(ref)}/follow-ups`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		recordCsAttempt: builder.mutation<{ data: CsFollowUp; ticketStatus: CsStatus }, CsAttempt & { id: string }>({
			query: ({ id, ...body }) => ({ url: `${CS_PATH}/follow-ups/${id}/attempts`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getCsChats: builder.query<{ data: CsConversation[]; counts: { all: number; unread: number; waiting: number; mine: number; closed: number } }, { filter?: 'all' | 'unread' | 'waiting' | 'mine' | 'closed'; search?: string }>({
			query: (f) => `${CS_PATH}/chats${qs(f)}`,
			providesTags: [TAG],
		}),
		getCsChat: builder.query<{ data: CsConversation }, string>({
			query: (id) => `${CS_PATH}/chats/${id}`,
			providesTags: (_r, _e, id) => [{ type: TAG, id: `chat-${id}` }],
		}),
		startCsChat: builder.mutation<{ data: CsConversation }, { customer: { name: string; phone?: string; account?: string; location?: string; product?: string; serial?: string }; source: CsConversation['source']; text?: string; ticketId?: string; clientRef?: string }>({
			query: (body) => ({ url: `${CS_PATH}/chats`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateCsChat: builder.mutation<{ data: CsConversation }, { id: string; assigneeId?: string | null; pinned?: boolean; ticketId?: string | null; status?: 'open' | 'closed' }>({
			query: ({ id, ...body }) => ({ url: `${CS_PATH}/chats/${id}`, method: 'PATCH', body }),
			invalidatesTags: (_r, _e, { id }) => [TAG, { type: TAG, id: `chat-${id}` }],
		}),
		sendCsMessage: builder.mutation<{ data: CsConversation }, { id: string; text?: string; attachment?: CsUpload & { kind: 'image' | 'file' | 'voice'; duration?: number }; clientRef?: string }>({
			query: ({ id, ...body }) => ({ url: `${CS_PATH}/chats/${id}/messages`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [TAG, { type: TAG, id: `chat-${id}` }],
		}),
		logCsCustomerMessage: builder.mutation<{ data: CsConversation }, { id: string; text?: string; attachment?: CsUpload & { kind: 'image' | 'file' | 'voice'; duration?: number }; clientRef?: string }>({
			query: ({ id, ...body }) => ({ url: `${CS_PATH}/chats/${id}/customer-messages`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [TAG, { type: TAG, id: `chat-${id}` }],
		}),
		uploadCsFile: builder.mutation<{ data: CsUpload }, { file: File; for?: 'tickets' | 'chats' }>({
			query: ({ file, for: target = 'tickets' }) => {
				const body = new FormData();
				body.append('file', file);
				return { url: `${CS_PATH}/uploads?for=${target}`, method: 'POST', body };
			},
		}),
		submitCsDiagnosis: builder.mutation<
			{ data: CsTicketDetail; job?: { id: string; jobNumber?: string } | null },
			{
				ref: string;
				customerIssue?: string;
				diagnosis: string;
				componentRequired?: string;
				conclusion: 'resolved_by_phone' | 'physical_visitation';
				resolutionType?: CsResolutionType;
				engineerId?: string;
				scheduledVisitAt?: string;
			}
		>({
			query: ({ ref, ...body }) => ({ url: `${CS_PATH}/tickets/${encodeURIComponent(ref)}/diagnosis`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const {
	useGetCsMeQuery,
	useGetCsOptionsQuery,
	useGetCsAgentDashboardQuery,
	useGetCsDashboardViewsQuery,
	useGetCsDashboardQuery,
	useSearchCsCustomersQuery,
	useSearchCsEverywhereQuery,
	useGetCsCustomerOpenTicketsQuery,
	useGetCsTicketsQuery,
	useGetCsTicketQuery,
	useCreateCsTicketMutation,
	useDeleteCsTicketMutation,
	useGetCsDeletionRequestsQuery,
	useGetCsDeletionCountQuery,
	useDecideCsDeletionMutation,
	useUpdateCsTicketMutation,
	useEditCsTicketMutation,
	useSetCsTicketStatusMutation,
	useAddCsNoteMutation,
	useGetCsTaggableQuery,
	useTagCsPeopleMutation,
	useAddCsFindingMutation,
	useSendCsRmcReminderMutation,
	useGetCsRmcRemindersQuery,
	useGetCsWaitingRemindersQuery,
	useGetCsAttachmentLinkMutation,
	useGetCsInvestigationsQuery,
	useGetCsFollowUpsQuery,
	useGetCsFollowUpQuery,
	useGetCsFollowUpReportQuery,
	useCreateCsFollowUpMutation,
	useRecordCsAttemptMutation,
	useGetCsChatsQuery,
	useGetCsChatQuery,
	useStartCsChatMutation,
	useUpdateCsChatMutation,
	useSendCsMessageMutation,
	useLogCsCustomerMessageMutation,
	useUploadCsFileMutation,
	useSubmitCsDiagnosisMutation,
	useGetCsSlaQuery,
	useSaveCsSlaMutation,
} = customerSuccessApi;

/** A ticket someone asked to delete (Deletion approvals). */
export interface CsDeletionRequest {
	id: string;
	status: 'pending' | 'approved' | 'rejected';
	reason: string | null;
	ticket: { id: string | null; number: string | null; kind: CsKind | null; title: string | null; customer: string | null; status: CsStatus | null; escalated: boolean; deleted: boolean };
	requestedBy: { id: string; name: string | null };
	requestedAt: string | null;
	decidedBy: { id: string; name: string | null } | null;
	decidedAt: string | null;
	decisionNote: string | null;
}

/** One agent's own work (GET /customer-success/dashboard/agent). */
export interface CsAgentDashboard {
	agent: { id: string; name: string | null };
	today: string;
	tickets: {
		open: number;
		awaitingReply: number;
		replyOverdue: number;
		openHigh: number;
		newToday: number;
		resolvedToday: number;
		monthResolved: number;
		avgFirstResponseMins: number | null;
		/** % of this month's first replies within the SLA (null: none yet). */
		onTimeRate: number | null;
		loggedToday: number;
		loggedThisMonth: number;
	};
	followUps: { due: number; overdue: number; monthClosed: number; monthConfirmed: number };
	chats: { open: number; waiting: number };
	trend: { day: string; new: number; resolved: number }[];
	byStatus: Partial<Record<CsStatus, number>>;
	queue: { id: string; number: string; kind: CsKind; title: string; customer: { name: string; phone: string }; priority: CsPriority; status: CsStatus; slaDueAt: string; firstResponseAt: string | null; createdAt: string }[];
	nextFollowUps: { id: string; dueAt: string; dueNote: string | null; attempts: number; ticketNumber: string; title: string; customer: { name: string; phone: string } }[];
	/** Their open high-priority tickets, waiting longest first. */
	attention: { id: string; number: string; kind: CsKind; title: string; customer: { name: string; phone: string }; priority: CsPriority; status: CsStatus; createdAt: string }[];
	/** The latest events on tickets given to them or logged by them. */
	activity: CsDashboard['activity'];
}
