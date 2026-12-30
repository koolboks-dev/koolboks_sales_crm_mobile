import { baseApi } from './baseApi';
import { apiBaseUrl } from '@/utils/apiBase';

// Team chat (api/v1/chat): staff of the company messaging each other. Changes
// also arrive over the socket (chat:message, chat:updated, chat:receipt,
// chat:typing, chat:presence, chat:threads); the chat page patches these
// caches with them.

export type ChatStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export interface ChatPerson {
	id: string;
	name: string;
	email?: string | null;
	role?: string | null;
	online: boolean;
	lastSeenAt: string | null;
	/** In Focus mode until then (busy). */
	busyUntil?: string | null;
}

export interface ChatThread {
	id: string;
	kind: 'direct' | 'group';
	title: string;
	other: { id: string; name: string; online: boolean; lastSeenAt: string | null; busyUntil?: string | null } | null;
	members: { id: string; name: string; role: 'admin' | 'member' }[];
	pinned: boolean;
	muted: boolean;
	archived: boolean;
	unread: number;
	lastMessage: { id: string; mine: boolean; text: string | null; at: string; kind: string; status?: ChatStatus } | null;
	lastMessageAt: string;
}

export interface ChatMessage {
	id: string;
	threadId: string;
	kind: 'text' | 'image' | 'file' | 'voice' | 'system';
	senderId: string | null;
	senderName: string | null;
	mine: boolean;
	text: string;
	deleted: boolean;
	forwarded: boolean;
	editedAt: string | null;
	at: string;
	status?: ChatStatus;
	replyTo: { id: string; senderName: string | null; mine: boolean; text: string | null } | null;
	/** duration: a voice note's length in seconds. */
	file: { name: string; type: string; size: number; link: string | null; duration?: number | null } | null;
	reactions: { emoji: string; count: number; mine: boolean; names: string[] }[];
	starred: boolean;
	canEdit: boolean;
	canDeleteForEveryone: boolean;
	/** Only on the sender's screen while it's on its way. */
	clientRef?: string;
	localPreview?: string;
}

/** Another member's delivered / read marks, for working out the ticks. */
export interface ChatMark {
	memberId: string;
	name: string;
	deliveredAt: string | null;
	readAt: string | null;
	online: boolean;
	lastSeenAt: string | null;
	/** In Focus mode until then (busy). */
	busyUntil?: string | null;
}

export interface ChatReceipt {
	threadId: string;
	memberId: string;
	deliveredAt: string | null;
	readAt: string | null;
}

/** What a message says in a quote or a preview: its text, else what it carries. */
export const messageLabel = (m: Pick<ChatMessage, 'kind' | 'text' | 'file' | 'deleted'>) => {
	if (m.deleted) return 'This message was deleted';
	if (m.kind === 'voice') return 'Voice message';
	return m.text || m.file?.name || 'Photo';
};

/** A file link from the API: storage links are absolute; local ones are relative to the API. */
export const fileUrl = (link: string | null | undefined) => (!link ? null : /^https?:\/\//.test(link) ? link : `${apiBaseUrl()}/${link.replace(/^\//, '')}`);

const TAG = 'TeamChat' as const;

export const chatApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (builder) => ({
		getChatPeople: builder.query<{ data: ChatPerson[] }, string | void>({
			query: (search) => `api/v1/chat/people${search ? `?search=${encodeURIComponent(search)}` : ''}`,
		}),
		getChatThreads: builder.query<{ data: ChatThread[] }, void>({
			query: () => 'api/v1/chat/threads',
			providesTags: [TAG],
		}),
		getChatUnread: builder.query<{ data: { unread: number } }, void>({
			query: () => 'api/v1/chat/unread',
			providesTags: [TAG],
		}),
		getChatMessages: builder.query<{ data: ChatMessage[]; hasMore: boolean; marks: ChatMark[] }, { threadId: string; before?: string }>({
			query: ({ threadId, before }) => `api/v1/chat/threads/${threadId}/messages${before ? `?before=${before}` : ''}`,
		}),
		openDirectChat: builder.mutation<{ data: ChatThread }, string>({
			query: (memberId) => ({ url: 'api/v1/chat/threads/direct', method: 'POST', body: { memberId } }),
			invalidatesTags: [TAG],
		}),
		createChatGroup: builder.mutation<{ data: ChatThread }, { title: string; memberIds: string[] }>({
			query: (body) => ({ url: 'api/v1/chat/threads/group', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateChatThread: builder.mutation<{ data: ChatThread }, { id: string; pinned?: boolean; muted?: boolean; archived?: boolean; clear?: boolean }>({
			query: ({ id, ...body }) => ({ url: `api/v1/chat/threads/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		sendChatMessage: builder.mutation<{ data: ChatMessage }, { threadId: string; text?: string; replyToId?: string; forwardId?: string; clientRef: string; file?: File; duration?: number }>({
			query: ({ threadId, file, ...b }) => {
				if (!file) return { url: `api/v1/chat/threads/${threadId}/messages`, method: 'POST', body: b };
				const body = new FormData();
				body.append('file', file, file.name);
				for (const [k, v] of Object.entries(b)) if (v) body.append(k, String(v));
				return { url: `api/v1/chat/threads/${threadId}/messages`, method: 'POST', body };
			},
		}),
		markChatRead: builder.mutation<{ data: ChatReceipt }, string>({
			query: (threadId) => ({ url: `api/v1/chat/threads/${threadId}/read`, method: 'POST' }),
		}),
		editChatMessage: builder.mutation<{ data: ChatMessage }, { id: string; text: string }>({
			query: ({ id, text }) => ({ url: `api/v1/chat/messages/${id}`, method: 'PATCH', body: { text } }),
		}),
		deleteChatMessage: builder.mutation<{ data: { id: string; forEveryone: boolean } }, { id: string; forEveryone: boolean }>({
			query: ({ id, forEveryone }) => ({ url: `api/v1/chat/messages/${id}?for=${forEveryone ? 'everyone' : 'me'}`, method: 'DELETE' }),
		}),
		reactToChatMessage: builder.mutation<{ data: ChatMessage }, { id: string; emoji: string | null }>({
			query: ({ id, emoji }) => ({ url: `api/v1/chat/messages/${id}/react`, method: 'POST', body: { emoji } }),
		}),
		starChatMessage: builder.mutation<{ data: ChatMessage }, { id: string; on: boolean }>({
			query: ({ id, on }) => ({ url: `api/v1/chat/messages/${id}/star`, method: 'POST', body: { on } }),
		}),
		getChatMessageInfo: builder.query<{ data: { id: string; name: string; deliveredAt: string | null; readAt: string | null }[] }, string>({
			query: (id) => `api/v1/chat/messages/${id}/info`,
		}),
	}),
});

export const {
	useGetChatPeopleQuery,
	useGetChatThreadsQuery,
	useGetChatUnreadQuery,
	useGetChatMessagesQuery,
	useLazyGetChatMessagesQuery,
	useOpenDirectChatMutation,
	useCreateChatGroupMutation,
	useUpdateChatThreadMutation,
	useSendChatMessageMutation,
	useMarkChatReadMutation,
	useEditChatMessageMutation,
	useDeleteChatMessageMutation,
	useReactToChatMessageMutation,
	useStarChatMessageMutation,
	useGetChatMessageInfoQuery,
} = chatApi;
