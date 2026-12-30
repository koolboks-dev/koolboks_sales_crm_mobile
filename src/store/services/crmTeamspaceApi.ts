import { baseApi } from './baseApi';

// CRM Teamspace, /api/v1/crm-teamspace on the API (src/modules/crmTeamspace):
// the CRM's own lead list (like Zoho CRM's Leads), where Zaps drop leads, and its
// Contacts and Accounts (saved on the server).

const TAG = 'CrmLeads' as const;
const DEPTS = 'CrmDepartments' as const;

/** A CRM Teamspace department: leads land in one (a Zap's step picks it), people view one at a time. */
export interface CrmDepartment {
	id: string;
	name: string;
	description: string | null;
	color: string | null;
	/** Shown on its leads' owner card while the department owns them. */
	email?: string | null;
	assignMode?: CrmAssignMode;
	agentPosition?: string | null;
	/** Given to the department's leads that arrive without an owner. */
	leadOwnerId?: string | null;
	leadOwnerName?: string | null;
	/** Its leads are rows on the Leads sheet (and its live Google Sheet). */
	onLeadsSheet?: boolean;
	createdByName: string | null;
	createdAt: string;
	updatedAt: string;
	leadCount?: number;
	todayCount?: number;
}
const CONTACTS = 'CrmContacts' as const;
const ACCOUNTS = 'CrmAccounts' as const;
const RECORDS = 'CrmRecords' as const;
const TEAM = 'CrmTeamMembers' as const;

export interface CrmLeadAnswer {
	key: string;
	label: string;
	value: string;
}

export interface CrmLeadEvent {
	id: string;
	kind: 'created' | 'updated' | 'status' | 'owner' | string;
	message: string;
	actorName: string | null;
	at: string;
}

export interface CrmLead {
	id: string;
	fullName: string;
	firstName: string | null;
	lastName: string | null;
	email: string | null;
	phone: string | null;
	mobile: string | null;
	company: string | null;
	title: string | null;
	leadStatus: string;
	leadSource: string | null;
	rating: string | null;
	city: string | null;
	state: string | null;
	address: string | null;
	description: string | null;
	ownerId: string | null;
	ownerName: string | null;
	sourcePageId: string | null;
	sourcePageName: string | null;
	sourceFormId: string | null;
	sourceFormName: string | null;
	metaLeadId: string | null;
	zapId: string | null;
	answers: CrmLeadAnswer[];
	createdByName: string | null;
	createdAt: string;
	updatedAt: string;
	departmentId: string | null;
	departmentName: string | null;
}

export interface CrmLeadDetails extends CrmLead {
	events: CrmLeadEvent[];
	prevId: string | null;
	nextId: string | null;
}

export type CrmLeadView = 'today' | 'recent' | 'all';

export interface CrmLeadQuery {
	view?: CrmLeadView;
	search?: string;
	// The Filter menu: each a comma-separated list (any of them); fields, system filters and Created all together.
	status?: string;
	source?: string;
	ownerId?: string;
	rating?: string;
	fbPage?: string;
	form?: string;
	/** One lead form by its id. */
	formId?: string;
	state?: string;
	system?: string;
	created?: string;
	/** Filter By a letter: names starting with it ("#": with a number or symbol). */
	letter?: string;
	sort?: 'newest' | 'oldest' | 'name';
	/** A department's id, "none" (no department), or empty for all. */
	departmentId?: string;
	/** Sort By: a field (or "answer:<key>") and its direction; left out, the newest first. */
	sortBy?: string;
	sortDir?: 'asc' | 'desc';
	page?: number;
	limit?: number;
}

export interface CrmCount {
	label: string;
	n: number;
}

export interface CrmSummary {
	days: number;
	totals: { total: number; today: number; week: number; notContacted: number; contacted: number; unassigned: number; period: number; periodBefore: number; fromFacebook: number; junk: number };
	byStatus: CrmCount[];
	bySource: CrmCount[];
	byDay: { day: string; n: number }[];
	byOwner: CrmCount[];
	byPage: CrmCount[];
	recent: CrmLead[];
}

/** A Facebook lead form a department gets leads from (its Zap). */
export interface CrmLeadForm {
	zapId: string;
	zapName: string;
	kind: 'zap' | 'next_gen';
	status: 'on' | 'off';
	formId: string | null;
	formName: string;
	pageName: string | null;
	departmentId: string | null;
	leads: number;
	today: number;
	lastLeadAt: string | null;
	lastRunAt: string | null;
	/** Reconciling with Facebook: leads the form sent = added (new) + updated + failed + notDropped. */
	facebook: number;
	added: number;
	updated: number;
	failed: number;
	notDropped: number;
}
export interface CrmLeadFormGroup {
	id: string | null;
	name: string;
	leadOwnerName?: string | null;
	forms: number;
	on: number;
	off: number;
	leads: number;
	facebook: number;
	added: number;
	updated: number;
	items: CrmLeadForm[];
}
export type CrmAssignMode = 'manual' | 'round_robin' | 'least_busy';
/** One agent of a department: who its leads go to. */
export interface CrmAgent {
	id: string;
	name: string;
	email: string | null;
	/** "position": everyone with the department's staff position; "added": by hand. */
	via: 'position' | 'added';
	available: boolean;
	lastAssignedAt: string | null;
	openLeads: number;
	allLeads: number;
	today: number;
}
export interface CrmDepartmentAgents {
	department: { id: string; name: string; assignMode: CrmAssignMode; agentPosition: string | null };
	agents: CrmAgent[];
	unassigned: number;
	candidates: { id: string; name: string; email: string | null; position: string | null }[];
	modes: CrmAssignMode[];
	positions: string[];
}
/** Who's using CRM Teamspace: an admin, or an agent of some departments (their own leads only). */
export interface CrmMe {
	id: string;
	admin: boolean;
	departments: { id: string; name: string }[];
	/** KoolEnergies' people on its CRM Teamspace leads (the same screens, inside KoolEnergies). */
	ke?: { departmentIds: string[]; seesAll: boolean; manager: boolean; canCreate: boolean; canEdit: boolean } | null;
}
export interface CrmAssignResult {
	assigned: number;
	byAgent: { id: string; name: string; leads: number }[];
}

/** A lead owner's hover card. */
export interface CrmOwnerCard {
	id: string;
	name: string;
	email: string | null;
	phone: string | null;
	role: string | null;
}

export interface CrmLeadOwner { id: string; name: string; email: string | null; koolEnergies?: boolean; telesales?: boolean }

export interface CrmOptions {
	statuses: string[];
	ratings: string[];
	duplicateChecks: string[];
	owners: CrmLeadOwner[];
	departments: CrmDepartment[];
	/** The Filter menu: system filters, Created ranges, and the values the leads have. */
	systemFilters: { value: string; label: string }[];
	created: { value: string; label: string }[];
	sources: string[];
	pages: string[];
	forms: string[];
	states: string[];
	/** Sort By's fields: the lead's, then its form answers' questions, A–Z. */
	sortFields: { value: string; label: string }[];
}

/** The fields a person can set on a lead (create or edit). */
export type CrmLeadInput = Partial<Pick<CrmLead, 'fullName' | 'firstName' | 'lastName' | 'email' | 'phone' | 'mobile' | 'company' | 'title' | 'leadStatus' | 'leadSource' | 'rating' | 'city' | 'state' | 'address' | 'description' | 'ownerId' | 'departmentId'>>;

/** A contact (CRM Teamspace → Contacts): a person the team works with. */
export interface CrmContact {
	id: string;
	fullName: string;
	firstName: string | null;
	lastName: string | null;
	email: string | null;
	phone: string | null;
	mobile: string | null;
	accountName: string | null;
	title: string | null;
	department: string | null;
	leadSource: string | null;
	city: string | null;
	state: string | null;
	address: string | null;
	description: string | null;
	ownerId: string | null;
	ownerName: string | null;
	leadId: string | null;
	createdByName: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface CrmContactDetails extends CrmContact {
	events: CrmLeadEvent[];
	/** The account it belongs to, if Accounts has one by its account name. */
	accountId: string | null;
	prevId: string | null;
	nextId: string | null;
}

export interface CrmContactQuery {
	search?: string;
	// The Filter menu: each a comma-separated list (any of them).
	source?: string;
	account?: string;
	title?: string;
	department?: string;
	state?: string;
	ownerId?: string;
	system?: string;
	created?: string;
	letter?: string;
	sortBy?: string;
	sortDir?: 'asc' | 'desc';
	page?: number;
	limit?: number;
}

export interface CrmContactOptions {
	owners: { id: string; name: string; email: string | null }[];
	systemFilters: { value: string; label: string }[];
	created: { value: string; label: string }[];
	sortFields: { value: string; label: string }[];
	sources: string[];
	accounts: string[];
	titles: string[];
	departments: string[];
	states: string[];
}

/** The fields a person can set on a contact (create or edit). */
export type CrmContactInput = Partial<Pick<CrmContact, 'fullName' | 'firstName' | 'lastName' | 'email' | 'phone' | 'mobile' | 'accountName' | 'title' | 'department' | 'leadSource' | 'city' | 'state' | 'address' | 'description' | 'ownerId'>>;

/** An account (CRM Teamspace → Accounts): a company the team works with. */
export interface CrmAccount {
	id: string;
	accountName: string;
	accountNumber: string | null;
	phone: string | null;
	website: string | null;
	accountType: string | null;
	industry: string | null;
	ownership: string | null;
	rating: string | null;
	employees: number | null;
	annualRevenue: number | null;
	billingCity: string | null;
	billingState: string | null;
	billingAddress: string | null;
	description: string | null;
	ownerId: string | null;
	ownerName: string | null;
	createdByName: string | null;
	createdAt: string;
	updatedAt: string;
	/** Contacts whose account name is this account's. */
	contactCount: number;
}

export interface CrmAccountDetails extends CrmAccount {
	events: CrmLeadEvent[];
	contacts: Pick<CrmContact, 'id' | 'fullName' | 'email' | 'phone' | 'mobile' | 'title' | 'ownerName' | 'createdAt'>[];
	prevId: string | null;
	nextId: string | null;
}

export interface CrmAccountQuery {
	search?: string;
	// The Filter menu: each a comma-separated list (any of them).
	type?: string;
	industry?: string;
	rating?: string;
	ownership?: string;
	state?: string;
	ownerId?: string;
	system?: string;
	created?: string;
	letter?: string;
	sortBy?: string;
	sortDir?: 'asc' | 'desc';
	page?: number;
	limit?: number;
}

export interface CrmAccountOptions {
	owners: { id: string; name: string; email: string | null }[];
	systemFilters: { value: string; label: string }[];
	created: { value: string; label: string }[];
	sortFields: { value: string; label: string }[];
	types: string[];
	ratings: string[];
	ownerships: string[];
	industries: string[];
	states: string[];
	/** Every account's name (the contact form suggests them). */
	names: string[];
}

/** The fields a person can set on an account (numbers may come as typed text; blank clears). */
export type CrmAccountInput = Partial<Omit<CrmAccount, 'id' | 'ownerName' | 'createdByName' | 'createdAt' | 'updatedAt' | 'contactCount' | 'employees' | 'annualRevenue'>> & {
	employees?: number | string | null;
	annualRevenue?: number | string | null;
};

// ------------------------------------------------------------------ Deals, Calls and Campaigns (like Zoho CRM's)

export type CrmRecordKind = 'deal' | 'call' | 'campaign';
/** What the record API serves: the three record pages, and Meetings (its own page). */
export type CrmApiKind = CrmRecordKind | 'meeting' | 'task';
interface CrmRecordBase {
	id: string;
	ownerId: string | null;
	ownerName: string | null;
	createdByName: string | null;
	createdAt: string;
	updatedAt: string;
	description: string | null;
}
export interface CrmDeal extends CrmRecordBase {
	dealName: string;
	accountName: string | null;
	contactName: string | null;
	amount: number | null;
	stage: string;
	probability: number | null;
	expectedRevenue: number | null;
	closingDate: string | null;
	dealType: string | null;
	leadSource: string | null;
	campaignSource: string | null;
	nextStep: string | null;
	lostReason: string | null;
	stageChangedAt: string;
}
export interface CrmCall extends CrmRecordBase {
	subject: string;
	callType: string;
	callStatus: string;
	callPurpose: string | null;
	callResult: string | null;
	relatedType: 'lead' | 'contact' | 'account' | 'deal' | null;
	relatedName: string | null;
	phone: string | null;
	callStart: string | null;
	durationSeconds: number | null;
	agenda: string | null;
	overdue: boolean;
}
export interface CrmCampaign extends CrmRecordBase {
	campaignName: string;
	campaignType: string | null;
	status: string;
	startDate: string | null;
	endDate: string | null;
	expectedRevenue: number | null;
	budgetedCost: number | null;
	actualCost: number | null;
	expectedResponse: number | null;
	numSent: number | null;
	parentCampaign: string | null;
	dealCount: number;
	wonCount: number;
	wonAmount: number;
	pipelineAmount: number;
}
export type CrmRecordOf<K extends CrmRecordKind> = K extends 'deal' ? CrmDeal : K extends 'call' ? CrmCall : CrmCampaign;
export type CrmAnyRecord = CrmDeal | CrmCall | CrmCampaign;
type RelatedDeal = Pick<CrmDeal, 'id' | 'dealName' | 'amount' | 'stage' | 'closingDate' | 'accountName' | 'ownerName'>;
type RelatedCall = Pick<CrmCall, 'id' | 'subject' | 'callType' | 'callStatus' | 'callStart' | 'durationSeconds' | 'ownerName'>;
/** A task's notes and attachments, and what it's about (its contact, deals, sales orders and other activities). */
export type CrmTaskNote = { id: string; body: string; authorId: string | null; authorName: string | null; createdAt: string; updatedAt: string };
export type CrmTaskFile = { id: string; name: string; type: string; size: number; uploadedById: string | null; uploadedByName: string | null; createdAt: string };
export type CrmTaskActivity = { id: string; subject: string; status: string; priority: string | null; dueDate: string | null; ownerName: string | null; closedAt: string | null; taskType: string | null };
export type CrmTaskRelated = {
	contact: { id: string | null; fullName: string; email: string | null; phone: string | null; mobile: string | null; accountName?: string | null; leadSource?: string | null; city?: string | null; state?: string | null; address?: string | null; ownerName?: string | null; territory: string | null } | null;
	deals: { id: string; dealName: string; amount: number | null; stage: string; probability: number | null; closingDate: string | null; dealType: string | null; ownerName: string | null }[];
	salesOrders: { id: string; code: string; status: string; stage: string; customerName: string; phone: string | null; email: string | null; region: string | null; angazaId: string | null; prospectId: string | null; freezerModel: string | null; package: string | null; createdAt: string; closedAt: string | null }[];
	open: { tasks: CrmTaskActivity[]; calls: { id: string; subject: string; callType: string | null; callStatus: string | null; callStart: string | null; ownerName: string | null }[]; meetings: { id: string; title: string; startsAt: string | null; endsAt: string | null; ownerName: string | null }[] };
	closed: CrmTaskRelated['open'];
	notes: CrmTaskNote[];
	files: CrmTaskFile[];
};
/** A record's details page: its history, the records either side, and what's linked to it. */
export type CrmRecordDetails<K extends CrmRecordKind = CrmRecordKind> = CrmRecordOf<K> & {
	events: CrmLeadEvent[];
	prevId: string | null;
	nextId: string | null;
	accountId?: string | null;
	contactId?: string | null;
	campaignId?: string | null;
	relatedId?: string | null;
	deals?: RelatedDeal[];
	calls?: RelatedCall[];
	roi?: number | null;
};
export interface CrmStageTotal {
	stage: string;
	count: number;
	amount: number;
	expectedRevenue: number;
}
type Option = { value: string; label: string };
export interface CrmRecordOptions {
	owners: { id: string; name: string; email: string | null }[];
	systemFilters: Option[];
	created: Option[];
	sortFields: Option[];
	types?: string[];
	statuses?: string[];
	stages?: { name: string; probability: number; closed: boolean }[];
	sources?: string[];
	accounts?: string[];
	contacts?: string[];
	campaigns?: string[];
	purposes?: string[];
	results?: string[];
	related?: Record<'lead' | 'contact' | 'account' | 'deal', string[]>;
	names?: string[];
	/** Tasks: who (Contact, Lead) and what (Account, Deal) they can be about. */
	priorities?: string[];
	taskTypes?: string[];
	channels?: string[];
	who?: Record<'Contact' | 'Lead', string[]>;
	what?: Record<'Account' | 'Deal', string[]>;
}
export type CrmRecordQuery = Record<string, string | number | undefined>;
export type CrmRecordInput = Record<string, string | number | boolean | null | undefined>;
export interface CrmTeamMember {
	id: string;
	name: string;
	email: string | null;
	phone: string | null;
	roleName: string | null;
	/** Their CRM Teamspace role's id (one of the list's roles). */
	roleId: string | null;
	managerId: string | null;
	agentOf: string[];
	openLeads: number;
	openDeals: number;
	pipeline: number;
	contacts: number;
	scheduledCalls: number;
}

const params = (q: object) => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== ''));

export const crmTeamspaceApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG, DEPTS, CONTACTS, ACCOUNTS, RECORDS, TEAM, 'Zaps'] }).injectEndpoints({
	endpoints: (build) => ({
		getCrmSummary: build.query<{ data: CrmSummary }, { departmentId?: string; days?: number } | void>({
			query: (a) => ({ url: '/api/v1/crm-teamspace/summary', params: Object.fromEntries(Object.entries(a ?? {}).filter(([, v]) => v !== undefined && v !== '')) }),
			providesTags: [TAG],
		}),
		getCrmDepartments: build.query<{ data: CrmDepartment[] }, void>({
			query: () => ({ url: '/api/v1/crm-teamspace/departments' }),
			providesTags: [DEPTS],
		}),
		createCrmDepartment: build.mutation<{ data: CrmDepartment }, { name: string; description?: string | null; color?: string | null; email?: string | null; onLeadsSheet?: boolean }>({
			query: (body) => ({ url: '/api/v1/crm-teamspace/departments', method: 'POST', body }),
			invalidatesTags: [DEPTS],
		}),
		getCrmMe: build.query<{ data: CrmMe }, void>({
			query: () => ({ url: '/api/v1/crm-teamspace/me' }),
			keepUnusedDataFor: 300,
		}),
		getCrmDepartmentAgents: build.query<{ data: CrmDepartmentAgents }, string>({
			query: (id) => ({ url: `/api/v1/crm-teamspace/departments/${id}/agents` }),
			providesTags: [DEPTS, TAG],
		}),
		setCrmDepartmentAssignment: build.mutation<{ data: { assignMode: CrmAssignMode; agentPosition: string | null } }, { id: string; assignMode?: CrmAssignMode; agentPosition?: string | null }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/crm-teamspace/departments/${id}/assignment`, method: 'PATCH', body }),
			invalidatesTags: [DEPTS],
		}),
		addCrmAgent: build.mutation<{ data: { id: string; name: string } }, { id: string; teamMemberId: string }>({
			query: ({ id, teamMemberId }) => ({ url: `/api/v1/crm-teamspace/departments/${id}/agents`, method: 'POST', body: { teamMemberId } }),
			invalidatesTags: [DEPTS],
		}),
		removeCrmAgent: build.mutation<{ data: { removed: boolean } }, { id: string; memberId: string }>({
			query: ({ id, memberId }) => ({ url: `/api/v1/crm-teamspace/departments/${id}/agents/${memberId}`, method: 'DELETE' }),
			invalidatesTags: [DEPTS],
		}),
		setCrmAgentAvailable: build.mutation<{ data: CrmAgent }, { id: string; memberId: string; available: boolean }>({
			query: ({ id, memberId, available }) => ({ url: `/api/v1/crm-teamspace/departments/${id}/agents/${memberId}`, method: 'PATCH', body: { available } }),
			invalidatesTags: [DEPTS],
		}),
		/** Several agents on or off at once (the Agents page's ticks). */
		setCrmAgentsAvailable: build.mutation<{ data: { changed: { id: string; name: string; available: boolean }[]; skipped: number } }, { id: string; memberIds: string[]; available: boolean }>({
			query: ({ id, memberIds, available }) => ({ url: `/api/v1/crm-teamspace/departments/${id}/agents`, method: 'PATCH', body: { memberIds, available } }),
			invalidatesTags: [DEPTS],
		}),
		assignCrmUnowned: build.mutation<{ data: CrmAssignResult }, string>({
			query: (id) => ({ url: `/api/v1/crm-teamspace/departments/${id}/assign-unowned`, method: 'POST' }),
			invalidatesTags: [DEPTS, TAG],
		}),
		assignCrmLeads: build.mutation<{ data: CrmAssignResult }, { leadIds: string[]; agentId?: string; share?: boolean }>({
			query: (body) => ({ url: '/api/v1/crm-teamspace/leads/assign', method: 'POST', body }),
			invalidatesTags: [DEPTS, TAG],
		}),
		getCrmLeadForms: build.query<{ data: CrmLeadFormGroup[] }, void>({
			query: () => ({ url: '/api/v1/crm-teamspace/lead-forms' }),
			providesTags: [TAG, DEPTS, 'Zaps'],
		}),
		getCrmOwnerCard: build.query<{ data: CrmOwnerCard }, string>({
			query: (id) => ({ url: `/api/v1/crm-teamspace/owners/${encodeURIComponent(id)}` }),
			keepUnusedDataFor: 600,
		}),
		updateCrmDepartment: build.mutation<{ data: CrmDepartment }, { id: string; name?: string; description?: string | null; color?: string | null; email?: string | null; leadOwnerId?: string | null; applyToLeads?: boolean; onLeadsSheet?: boolean }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/crm-teamspace/departments/${id}`, method: 'PATCH', body }),
			invalidatesTags: [DEPTS, TAG],
		}),
		deleteCrmDepartment: build.mutation<{ data: { removed: boolean } }, string>({
			query: (id) => ({ url: `/api/v1/crm-teamspace/departments/${id}`, method: 'DELETE' }),
			invalidatesTags: [DEPTS, TAG],
		}),
		getCrmOptions: build.query<{ data: CrmOptions }, void>({
			query: () => ({ url: '/api/v1/crm-teamspace/options' }),
			providesTags: [DEPTS],
			keepUnusedDataFor: 600,
		}),
		/** "+ Add" on a lead status dropdown: a new status for everyone (one already there comes back as it is). */
		addCrmLeadStatus: build.mutation<{ data: { name: string; created: boolean; statuses: string[] } }, { name: string }>({
			query: (body) => ({ url: '/api/v1/crm-teamspace/lead-statuses', method: 'POST', body }),
			invalidatesTags: [DEPTS],
		}),
		getCrmLeads: build.query<{ data: CrmLead[]; meta: { total: number; page: number; limit: number } }, CrmLeadQuery>({
			query: (params) => ({ url: '/api/v1/crm-teamspace/leads', params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')) }),
			providesTags: [TAG],
		}),
		getCrmLead: build.query<{ data: CrmLeadDetails }, string>({
			query: (id) => ({ url: `/api/v1/crm-teamspace/leads/${id}` }),
			providesTags: (_r, _e, id) => [{ type: TAG, id }],
		}),
		createCrmLead: build.mutation<{ data: CrmLeadDetails }, CrmLeadInput>({
			query: (body) => ({ url: '/api/v1/crm-teamspace/leads', method: 'POST', body }),
			invalidatesTags: [TAG, DEPTS],
		}),
		updateCrmLead: build.mutation<{ data: CrmLeadDetails }, { id: string } & CrmLeadInput>({
			query: ({ id, ...body }) => ({ url: `/api/v1/crm-teamspace/leads/${id}`, method: 'PATCH', body }),
			invalidatesTags: (_r, _e, { id }) => [TAG, DEPTS, { type: TAG, id }],
		}),
		// Contacts and Accounts (the API's crmTeamspace.records.js).
		getCrmContactOptions: build.query<{ data: CrmContactOptions }, void>({
			query: () => ({ url: '/api/v1/crm-teamspace/contacts/options' }),
			providesTags: [CONTACTS],
		}),
		getCrmContacts: build.query<{ data: CrmContact[]; meta: { total: number; page: number; limit: number } }, CrmContactQuery>({
			query: (q) => ({ url: '/api/v1/crm-teamspace/contacts', params: params(q) }),
			providesTags: [CONTACTS],
		}),
		getCrmContact: build.query<{ data: CrmContactDetails }, string>({
			query: (id) => ({ url: `/api/v1/crm-teamspace/contacts/${id}` }),
			providesTags: (_r, _e, id) => [{ type: CONTACTS, id }],
		}),
		createCrmContact: build.mutation<{ data: CrmContactDetails }, CrmContactInput>({
			query: (body) => ({ url: '/api/v1/crm-teamspace/contacts', method: 'POST', body }),
			invalidatesTags: [CONTACTS, ACCOUNTS],
		}),
		updateCrmContact: build.mutation<{ data: CrmContactDetails }, { id: string } & CrmContactInput>({
			query: ({ id, ...body }) => ({ url: `/api/v1/crm-teamspace/contacts/${id}`, method: 'PATCH', body }),
			invalidatesTags: (_r, _e, { id }) => [CONTACTS, ACCOUNTS, { type: CONTACTS, id }],
		}),
		getCrmAccountOptions: build.query<{ data: CrmAccountOptions }, void>({
			query: () => ({ url: '/api/v1/crm-teamspace/accounts/options' }),
			providesTags: [ACCOUNTS],
		}),
		getCrmAccounts: build.query<{ data: CrmAccount[]; meta: { total: number; page: number; limit: number } }, CrmAccountQuery>({
			query: (q) => ({ url: '/api/v1/crm-teamspace/accounts', params: params(q) }),
			providesTags: [ACCOUNTS],
		}),
		getCrmAccount: build.query<{ data: CrmAccountDetails }, string>({
			query: (id) => ({ url: `/api/v1/crm-teamspace/accounts/${id}` }),
			providesTags: (_r, _e, id) => [{ type: ACCOUNTS, id }],
		}),
		createCrmAccount: build.mutation<{ data: CrmAccountDetails }, CrmAccountInput>({
			query: (body) => ({ url: '/api/v1/crm-teamspace/accounts', method: 'POST', body }),
			invalidatesTags: [ACCOUNTS, CONTACTS],
		}),
		updateCrmAccount: build.mutation<{ data: CrmAccountDetails }, { id: string } & CrmAccountInput>({
			query: ({ id, ...body }) => ({ url: `/api/v1/crm-teamspace/accounts/${id}`, method: 'PATCH', body }),
			// A rename moves its contacts too.
			invalidatesTags: (_r, _e, { id }) => [ACCOUNTS, CONTACTS, RECORDS, { type: ACCOUNTS, id }],
		}),
		// Deals, Calls and Campaigns (the API's crmTeamspace.records.js): one set of calls, by kind.
		getCrmRecordOptions: build.query<{ data: CrmRecordOptions }, CrmApiKind>({
			query: (kind) => ({ url: `/api/v1/crm-teamspace/${kind}s/options` }),
			providesTags: [RECORDS],
		}),
		getCrmRecords: build.query<{ data: CrmAnyRecord[]; meta: { total: number; page: number; limit: number; stages?: CrmStageTotal[] } }, { kind: CrmApiKind; q: CrmRecordQuery }>({
			query: ({ kind, q }) => ({ url: `/api/v1/crm-teamspace/${kind}s`, params: params(q) }),
			providesTags: [RECORDS],
		}),
		getCrmRecord: build.query<{ data: CrmRecordDetails }, { kind: CrmApiKind; id: string }>({
			query: ({ kind, id }) => ({ url: `/api/v1/crm-teamspace/${kind}s/${id}` }),
			providesTags: (_r, _e, { id }) => [{ type: RECORDS, id }],
		}),
		createCrmRecord: build.mutation<{ data: CrmRecordDetails }, { kind: CrmApiKind; body: CrmRecordInput }>({
			query: ({ kind, body }) => ({ url: `/api/v1/crm-teamspace/${kind}s`, method: 'POST', body }),
			invalidatesTags: [RECORDS, TEAM],
		}),
		updateCrmRecord: build.mutation<{ data: CrmRecordDetails }, { kind: CrmApiKind; id: string; body: CrmRecordInput }>({
			query: ({ kind, id, body }) => ({ url: `/api/v1/crm-teamspace/${kind}s/${id}`, method: 'PATCH', body }),
			invalidatesTags: (_r, _e, { id }) => [RECORDS, TEAM, { type: RECORDS, id }],
		}),
		// Tasks, as Zoho's list does them: Mass Transfer / Mass Update, and Mass Delete.
		bulkCrmTasks: build.mutation<{ data: { changed: number; failed: { id: string; message: string }[] } }, { ids: string[]; set: { ownerId?: string; status?: string; priority?: string } }>({
			query: (body) => ({ url: '/api/v1/crm-teamspace/tasks/bulk', method: 'POST', body }),
			invalidatesTags: [RECORDS, TEAM],
		}),
		// A task's Angaza and Prospect IDs: what the CRM knows as someone types, and one checked with Angaza.
		getCrmTaskIds: build.query<{ data: { id: string; name: string | null }[] }, { kind: 'angaza' | 'prospect'; q: string }>({
			query: (params) => ({ url: '/api/v1/crm-teamspace/tasks/ids', params }),
			keepUnusedDataFor: 30,
		}),
		checkCrmTaskId: build.query<{ data: { checked: boolean; found?: boolean; name?: string | null; status?: string | null } }, string>({
			query: (id) => ({ url: '/api/v1/crm-teamspace/tasks/check-id', params: { id } }),
			keepUnusedDataFor: 300,
		}),
		recallCrmTask: build.mutation<{ data: { ok: boolean } }, string>({
			query: (id) => ({ url: `/api/v1/crm-teamspace/tasks/${id}/recall`, method: 'POST' }),
			invalidatesTags: [RECORDS, TEAM],
		}),
		getCrmTaskRelated: build.query<{ data: CrmTaskRelated }, string>({
			query: (id) => ({ url: `/api/v1/crm-teamspace/tasks/${id}/related` }),
			providesTags: (_r, _e, id) => [{ type: RECORDS, id: `related:${id}` }],
		}),
		addCrmTaskNote: build.mutation<{ data: CrmTaskNote }, { id: string; body: string }>({
			query: ({ id, body }) => ({ url: `/api/v1/crm-teamspace/tasks/${id}/notes`, method: 'POST', body: { body } }),
			invalidatesTags: (_r, _e, { id }) => [{ type: RECORDS, id: `related:${id}` }, { type: RECORDS, id }],
		}),
		editCrmTaskNote: build.mutation<{ data: CrmTaskNote }, { id: string; noteId: string; body: string }>({
			query: ({ id, noteId, body }) => ({ url: `/api/v1/crm-teamspace/tasks/${id}/notes/${noteId}`, method: 'PATCH', body: { body } }),
			invalidatesTags: (_r, _e, { id }) => [{ type: RECORDS, id: `related:${id}` }],
		}),
		removeCrmTaskNote: build.mutation<{ data: { ok: boolean } }, { id: string; noteId: string }>({
			query: ({ id, noteId }) => ({ url: `/api/v1/crm-teamspace/tasks/${id}/notes/${noteId}`, method: 'DELETE' }),
			invalidatesTags: (_r, _e, { id }) => [{ type: RECORDS, id: `related:${id}` }, { type: RECORDS, id }],
		}),
		addCrmTaskFile: build.mutation<{ data: CrmTaskFile }, { id: string; file: File }>({
			query: ({ id, file }) => {
				const body = new FormData();
				body.append('file', file);
				return { url: `/api/v1/crm-teamspace/tasks/${id}/files`, method: 'POST', body };
			},
			invalidatesTags: (_r, _e, { id }) => [{ type: RECORDS, id: `related:${id}` }, { type: RECORDS, id }],
		}),
		removeCrmTaskFile: build.mutation<{ data: { ok: boolean } }, { id: string; fileId: string }>({
			query: ({ id, fileId }) => ({ url: `/api/v1/crm-teamspace/tasks/${id}/files/${fileId}`, method: 'DELETE' }),
			invalidatesTags: (_r, _e, { id }) => [{ type: RECORDS, id: `related:${id}` }, { type: RECORDS, id }],
		}),
		/** An attachment's bytes, as a link the page can open (signed in, so not a plain href). */
		getCrmTaskFile: build.query<string, { id: string; fileId: string }>({
			query: ({ id, fileId }) => ({ url: `/api/v1/crm-teamspace/tasks/${id}/files/${fileId}`, responseHandler: async (r: Response) => (r.ok ? URL.createObjectURL(await r.blob()) : r.json()), cache: 'no-cache' }),
			keepUnusedDataFor: 0,
		}),
		deleteCrmTasks: build.mutation<{ data: { deleted: number } }, { ids: string[] }>({
			query: (body) => ({ url: '/api/v1/crm-teamspace/tasks/delete', method: 'POST', body }),
			invalidatesTags: [RECORDS, TEAM],
		}),
		importCrmMeetings: build.mutation<{ data: { created: number; failed: { row: number; title: string | null; message: string }[] } }, { rows: CrmRecordInput[] }>({
			query: (body) => ({ url: '/api/v1/crm-teamspace/meetings/import', method: 'POST', body }),
			invalidatesTags: [RECORDS],
		}),
		// Team members: CRM Teamspace's people and what's theirs.
		getCrmTeamMembers: build.query<{ data: CrmTeamMember[]; roles: { id: string; name: string }[] }, void>({
			query: () => ({ url: '/api/v1/crm-teamspace/team-members' }),
			providesTags: [TEAM],
		}),
		addCrmTeamMember: build.mutation<{ data: { id: string; name: string; email: string; role: string } }, { name: string; email: string; phone?: string; password: string; role: 'agent' | 'admin'; agentOf?: string }>({
			query: (body) => ({ url: '/api/v1/crm-teamspace/team-members', method: 'POST', body }),
			invalidatesTags: [TEAM, DEPTS],
		}),
		/** Edit someone in CRM Teamspace: name, phone, role there (they're emailed a new role). */
		updateCrmTeamMember: build.mutation<{ data: CrmTeamMember }, { id: string; name?: string; phone?: string; roleId?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/crm-teamspace/team-members/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TEAM, DEPTS],
		}),
	}),
});

export const {
	useGetCrmTaskRelatedQuery,
	useAddCrmTaskNoteMutation,
	useEditCrmTaskNoteMutation,
	useRemoveCrmTaskNoteMutation,
	useAddCrmTaskFileMutation,
	useRemoveCrmTaskFileMutation,
	useLazyGetCrmTaskFileQuery,
	useAddCrmLeadStatusMutation,
	useGetCrmMeQuery,
	useGetCrmDepartmentAgentsQuery,
	useSetCrmDepartmentAssignmentMutation,
	useAddCrmAgentMutation,
	useRemoveCrmAgentMutation,
	useSetCrmAgentAvailableMutation,
	useSetCrmAgentsAvailableMutation,
	useAssignCrmUnownedMutation,
	useAssignCrmLeadsMutation,
	useGetCrmLeadFormsQuery,
	useGetCrmOwnerCardQuery,
	useGetCrmDepartmentsQuery,
	useCreateCrmDepartmentMutation,
	useUpdateCrmDepartmentMutation,
	useDeleteCrmDepartmentMutation,
	useGetCrmSummaryQuery,
	useGetCrmOptionsQuery,
	useGetCrmLeadsQuery,
	useGetCrmLeadQuery,
	useCreateCrmLeadMutation,
	useUpdateCrmLeadMutation,
	useGetCrmContactOptionsQuery,
	useGetCrmContactsQuery,
	useGetCrmContactQuery,
	useCreateCrmContactMutation,
	useUpdateCrmContactMutation,
	useGetCrmAccountOptionsQuery,
	useGetCrmAccountsQuery,
	useGetCrmAccountQuery,
	useCreateCrmAccountMutation,
	useUpdateCrmAccountMutation,
	useGetCrmRecordOptionsQuery,
	useGetCrmRecordsQuery,
	useGetCrmRecordQuery,
	useCreateCrmRecordMutation,
	useUpdateCrmRecordMutation,
	useGetCrmTeamMembersQuery,
	useUpdateCrmTeamMemberMutation,
	useAddCrmTeamMemberMutation,
	useImportCrmMeetingsMutation,
	useBulkCrmTasksMutation,
	useDeleteCrmTasksMutation,
	useLazyGetCrmTaskIdsQuery,
	useLazyCheckCrmTaskIdQuery,
	useRecallCrmTaskMutation,
} = crmTeamspaceApi;
