import { baseApi } from './baseApi';

// Support: the staff help desk for everyone (API: /api/v1/support). A ticket
// goes to your line manager or the colleagues you pick, you talk it through
// on the ticket, and it can be escalated up the line.

const TAG = 'Support' as const;
const PATH = 'api/v1/support';

export type SupportStatus = 'todo' | 'open' | 'pending' | 'accepted' | 'in_progress' | 'blocked' | 'completed' | 'resolved' | 'rejected' | 'closed';
export type SupportPriority = 'low' | 'medium' | 'high' | 'urgent';
export type SupportLevel = 'colleague' | 'line_manager' | 'department_admin' | 'super_admin';
export type SupportView = 'mine' | 'raised' | 'assigned' | 'team' | 'all';

export interface SupportPerson {
	id: string;
	name: string;
	role: string | null;
	department?: string | null;
}

export interface SupportFile {
	key: string;
	name: string;
	size: number;
	contentType: string;
	/** A voice note recorded on the ticket, and its length in seconds. */
	kind?: 'image' | 'file' | 'voice';
	duration?: number;
}

export interface SupportTicket {
	id: string;
	number: string;
	title: string;
	description: string;
	category: string;
	priority: SupportPriority;
	status: SupportStatus;
	statusLabel: string;
	department: string | null;
	requester: SupportPerson;
	assignees: SupportPerson[];
	escalationLevel: SupportLevel;
	escalationLabel: string;
	followUpOn: string | null;
	resolvedAt: string | null;
	closedAt: string | null;
	lastMessageAt: string;
	createdAt: string;
	updatedAt: string;
	messageCount?: number;
}

export interface SupportMessage {
	id: string;
	kind: 'message' | 'event';
	body: string;
	attachments: SupportFile[];
	sender: SupportPerson | null;
	mine: boolean;
	/** Your own messages: sent (one tick) or read by everyone else on the ticket (two). */
	tick?: 'sent' | 'read';
	createdAt: string;
}

export interface SupportTicketDetail extends SupportTicket {
	can: { act: boolean; reply: boolean; escalate: boolean };
	messages: SupportMessage[];
}

export interface SupportOptions {
	categories: string[];
	priorities: SupportPriority[];
	statuses: SupportStatus[];
	statusLabels: Record<SupportStatus, string>;
	levels: Record<SupportLevel, string>;
	views: ('mine' | 'team' | 'all')[];
	lineManager: SupportPerson | null;
	teamSize: number;
	userId: string;
}

export type SupportCounts = Record<'all' | 'active' | SupportStatus | 'followUps', number>;

export interface SupportListArgs {
	view: SupportView;
	status?: SupportStatus | 'active';
	priority?: SupportPriority;
	search?: string;
	followUps?: boolean;
	page?: number;
	limit?: number;
}

export interface NewSupportTicket {
	title: string;
	description: string;
	category: string;
	priority: SupportPriority;
	assignTo: 'line_manager' | 'people';
	assigneeIds?: string[];
	followUpOn?: string | null;
	attachments?: SupportFile[];
	/** The department it's raised in (the one being worked in); a new category typed in is saved for it. */
	departmentCode?: string;
}

const params = (a: object) => Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined && v !== '' && v !== false));

export const supportApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		/** department: whose categories (their own typed ones as well as the built-in ones). */
		getSupportOptions: build.query<{ data: SupportOptions }, string | void>({
			query: (department) => `${PATH}/options${department ? `?department=${encodeURIComponent(department)}` : ''}`,
			providesTags: [TAG],
		}),
		searchSupportPeople: build.query<{ data: SupportPerson[] }, string>({
			query: (search) => ({ url: `${PATH}/people`, params: { search } }),
		}),
		getSupportTickets: build.query<{ data: SupportTicket[]; pagination: { page: number; limit: number; total: number; totalPages: number } }, SupportListArgs>({
			query: (args) => ({ url: `${PATH}/tickets`, params: params(args) }),
			providesTags: [TAG],
		}),
		getSupportCounts: build.query<{ data: SupportCounts }, SupportView>({
			query: (view) => ({ url: `${PATH}/tickets/counts`, params: { view } }),
			providesTags: [TAG],
		}),
		getSupportTicket: build.query<{ data: SupportTicketDetail }, string>({
			query: (id) => `${PATH}/tickets/${id}`,
			providesTags: (_r, _e, id) => [{ type: TAG, id }],
		}),
		createSupportTicket: build.mutation<{ data: SupportTicketDetail }, NewSupportTicket>({
			query: (body) => ({ url: `${PATH}/tickets`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		replySupportTicket: build.mutation<{ data: SupportTicketDetail }, { id: string; body: string; attachments?: SupportFile[] }>({
			query: ({ id, ...body }) => ({ url: `${PATH}/tickets/${id}/messages`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateSupportTicket: build.mutation<
			{ data: SupportTicketDetail },
			{ id: string; status?: SupportStatus; note?: string; priority?: SupportPriority; followUpOn?: string | null; assigneeIds?: string[] }
		>({
			query: ({ id, ...body }) => ({ url: `${PATH}/tickets/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		escalateSupportTicket: build.mutation<{ data: SupportTicketDetail }, { id: string; reason?: string }>({
			query: ({ id, ...body }) => ({ url: `${PATH}/tickets/${id}/escalate`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		uploadSupportFile: build.mutation<{ data: SupportFile }, File>({
			query: (file) => {
				const body = new FormData();
				body.append('file', file);
				return { url: `${PATH}/uploads`, method: 'POST', body };
			},
		}),
		/** A voice note recorded on the ticket (the API checks it's a real recording). */
		uploadSupportVoice: build.mutation<{ data: SupportFile }, File>({
			query: (file) => {
				const body = new FormData();
				body.append('file', file, file.name);
				return { url: `${PATH}/uploads?for=voice`, method: 'POST', body };
			},
		}),
		/** They have the ticket open: the others' ticks turn to read (no refetch here; the others' screens refresh live). */
		markSupportRead: build.mutation<{ data: { ok: true } }, string>({
			query: (id) => ({ url: `${PATH}/tickets/${id}/read`, method: 'POST' }),
		}),
		getSupportFileLink: build.query<{ data: { url: string; absolute: boolean } }, { id: string; messageId: string; index: number }>({
			query: ({ id, messageId, index }) => `${PATH}/tickets/${id}/messages/${messageId}/files/${index}`,
		}),
	}),
});

export const {
	useGetSupportOptionsQuery,
	useSearchSupportPeopleQuery,
	useGetSupportTicketsQuery,
	useGetSupportCountsQuery,
	useGetSupportTicketQuery,
	useCreateSupportTicketMutation,
	useReplySupportTicketMutation,
	useUpdateSupportTicketMutation,
	useEscalateSupportTicketMutation,
	useUploadSupportFileMutation,
	useUploadSupportVoiceMutation,
	useMarkSupportReadMutation,
	useLazyGetSupportFileLinkQuery,
} = supportApi;
