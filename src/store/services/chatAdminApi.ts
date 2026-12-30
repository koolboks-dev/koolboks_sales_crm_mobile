import { baseApi } from './baseApi';

// Chat Admin (API: /api/v1/chat-admin): the WhatsApp chatbot, its inbox and
// settings, moved in from the old chatbot app. Every list refetches when the
// API says something changed ("chat-admin:changed" on the socket, useChatLive).

const TAG = 'ChatAdmin' as const;
const B = 'api/v1/chat-admin';
/** The bot an AI settings call is for (?bot=); left out, the default bot. */
const botQ = (bot?: string | null) => (bot ? `?bot=${encodeURIComponent(bot)}` : '');
const enc = encodeURIComponent;

export type ChatMode = 'bot' | 'agent' | 'manual';
export interface Person { id: string; name: string | null }
export interface ChatTag { id: string; name: string; color: string; tagged_by?: string | null }
export interface ChatMedia {
	kind: 'image' | 'video' | 'audio' | 'document' | 'sticker' | 'location' | 'template';
	mediaId?: string;
	url?: string;
	filename?: string;
	caption?: string;
	mimeType?: string;
	lat?: number;
	lng?: number;
	label?: string;
	name?: string;
	variables?: string[];
}
export interface ConversationSummary {
	phone: string;
	name: string | null;
	mode: ChatMode;
	handoffBy: string | null;
	owner: Person | null;
	unread: number;
	lastMessage: { body: string | null; direction: 'inbound' | 'outbound' | null; sender: string | null; mediaKind: string | null };
	lastMessageAt: string | null;
	lastInboundAt: string | null;
	tags: ChatTag[];
	score: { quality: number; likelyLost: boolean; issues: string[] } | null;
	/** false: a Credit (manual-only) chat; nothing from the AI is shown or done. */
	ai?: boolean;
	outreach: boolean;
	channel?: ChatChannel;
	/** A website chat: what the visitor gave on the form before chatting. */
	visitor?: WebVisitor | null;
	/** A Facebook chat: the Page it's on (Koolboks Nigeria, KoolBuy…). */
	page?: ChatPage | null;
}
export interface WebVisitor { phone: string | null; email: string | null }
export interface ChatPage { id: string; name: string | null }
/** What the bot learnt from its low-scored chats (AI settings → Learnt). */
/** What AI learning read: the bot's low-scored chats and the escalations our team resolved (older entries: a count of chats). */
export type LearnedFrom = { chats: number; escalations: number };
/** A new fact or lesson that disagrees with the bot's live instructions or knowledge; keep: the Chat Admin's choice. */
export interface LearningConflict { id: string; kind: 'fact' | 'lesson'; item: string; new: string; existing: string; where: string; keep: 'new' | 'existing' | null }
/** One recent chat replayed through the bot as it is and as it would be, each reply scored 1-10. */
export interface LearningReplay { customer: string; before: { reply: string; score: number | null }; after: { reply: string; score: number | null }; why: string }
/** The background check of a review before it goes live. */
export interface LearningTest {
	status: 'running' | 'done' | 'failed';
	startedAt: string; finishedAt: string | null; error: string | null;
	proposal?: { lessons: string[]; facts: { topic: string; question: string; answer: string }[] };
	conflicts?: LearningConflict[]; results?: LearningReplay[];
	before?: number | null; after?: number | null; worse?: number; tested?: number; passed?: boolean; reasons?: string[];
}
export interface BotLearningReview { summary: string; lessons: string[]; facts: { question: string; answer: string }[]; basedOn: LearnedFrom; at: string | null; test: LearningTest | null }
export interface BotLessons {
	enabled: boolean; lessons: string[]; updatedAt: string | null; basedOn: LearnedFrom | number | null;
	history: {
		at: string; lessons: string[]; basedOn?: LearnedFrom | number | null; summary?: string; facts?: number; by?: string | null;
		/** How its check went (forced: gone live without passing; unchecked: without a check). */
		test?: { before?: number | null; after?: number | null; tested?: number; passed?: boolean; forced?: boolean; unchecked?: boolean };
		/** The last change, which can be undone. */
		undoable?: boolean;
		/** An undo, and the change it undid; a change that was undone. */
		undo?: boolean; undid?: string; undoneAt?: string;
	}[];
	learnedFrom: LearnedFrom; lastRunAt: string | null; everyHours: number;
	/** Waiting for the Chat Admin's Accept or Dismiss. */
	review: BotLearningReview | null;
}
export interface ChatScore { quality: number; likelyLost: boolean; issues: string[]; reasoning: string | null; responder: string | null; at: string }
export interface ChatMessage {
	id: string;
	direction: 'inbound' | 'outbound';
	sender: 'customer' | 'bot' | 'agent' | 'system';
	name: string | null;
	body: string;
	media: ChatMedia | null;
	wamid: string | null;
	replyToWamid: string | null;
	deliveryStatus: 'sent' | 'delivered' | 'read' | 'failed' | null;
	deliveryError: string | null;
	at: string;
}
export interface Conversation {
	phone: string;
	name: string | null;
	mode: ChatMode;
	/** false: a Credit (manual-only) chat; nothing from the AI is shown or done. */
	ai?: boolean;
	handoffBy: string | null;
	handoffUntil: string | null;
	owner: Person | null;
	tags: ChatTag[];
	windowOpen: boolean;
	/** A Facebook chat opened from an ad or a post: which one. */
	entry?: ChatEntry | null;
	/** A Facebook chat: the Page it's on. */
	page?: ChatPage | null;
	/** The AI's latest read of the conversation (1-10, the issues it saw and why). */
	score?: ChatScore | null;
	windowClosesAt: string | null;
	/** WhatsApp chats while the CRM only mirrors the old chatbot (CHAT_MODE=mirror): nothing can be sent from here. */
	readOnly?: boolean;
	channel?: ChatChannel;
	visitor?: WebVisitor | null;
	messages: ChatMessage[];
}
/** Where a conversation comes from (the API's CHAT_CHANNELS); more join as they're connected. */
export type ChatChannel = 'whatsapp' | 'web' | 'messenger';
/** Where a Facebook chat came from (Meta's referral): an ad (source ADS), a post, or a link. */
export type ChatEntry = { source: string | null; adId: string | null; postId: string | null; title: string | null; text: string | null; photoUrl: string | null; videoUrl?: string | null; permalink?: string | null; at: string | null };
export type ConversationFilter = 'all' | 'mine' | 'unassigned' | 'agent' | 'bot' | 'unread';
/** A department's Live chat shows only its people's chats (Customer Success: also the unassigned ones it picks up). */
export type ChatDepartment = 'CUSTOMER_SUCCESS' | 'SALES' | 'CREDIT' | 'COMMUNITY_MANAGERS';
export interface ChatLead {
	id: string; name: string | null; phone: string; whatsappPhone: string | null; business: string | null; productInterest: string | null; amount: string | null;
	paymentPlan: string | null; painPoint: string | null; powerType: string | null; address: string | null; activeDuration: string | null;
	status: LeadStatus; source: 'bot' | 'manual' | 'import'; owner: Person | null; createdAt: string;
}
export type LeadStatus = 'new' | 'interested' | 'follow_up' | 'drop_off' | 'converted';
/** What goes to CRM Teamspace's Chat Leads for a chat (sent by hand). */
export interface TeamspaceLeadValues { name: string; phone: string; email: string; address: string; productInterest: string; amount: string; paymentPlan: string; business: string; notes: string }
export interface TeamspaceLeadForm {
	channel: ChatChannel;
	/** "WhatsApp chat" / "Koolbuy website": its Lead Source there. */
	source: string;
	/** Already in CRM Teamspace: sending again updates it. */
	crmLeadId: string | null;
	/** The chat's owner when they're telesales (it's theirs); null: the Telesales Lead assigns it. */
	assignsTo: string | null;
	values: TeamspaceLeadValues;
}
export interface Dropoff { phone: string; name: string | null; lastMessageAt: string; messageCount: number; owner: Person | null }
export interface ChatContact {
	id: string; name: string; phone: string; productInterest: string | null; amount: string | null; paymentPlan: string | null; address: string | null;
	status: LeadStatus; source: 'manual' | 'import'; stage: string; owner: Person | null; createdAt: string; createdBy: string | null;
	lastTemplateName?: string | null;
	updatedAt: string; updatedBy: string | null; lastOutboundAt: string | null; respondedAt: string | null; tags: ChatTag[];
}
export interface Stage { id: string; name: string; color: string; sortOrder: number }
/** botIds: the bots that quote it; empty = every bot. */
export interface Product { id: string; name: string; price: number; imageUrl: string | null; productUrl: string | null; description: string | null; botIds: string[]; createdAt: string }
/** A bot: its own name, welcome, instructions, knowledge base and lessons, answering the channel accounts picked for it. */
/** handles / handsTo: as a specialist, what it handles (the master agent reads it) and who it may hand to (empty: any). */
export interface ChatBot {
	id: string; name: string; description: string; welcomeText: string; isDefault: boolean; active: boolean; handles: string; handsTo: string[];
	/** How it replies: its language (empty: the customer's), and how freely it words replies. */
	language: string; replyStyle: ReplyStyle;
	/** When it's off: from (now or later) until (or until switched back on); offNow says whether it's off right now. */
	offFrom: string | null; offUntil: string | null; offNow: boolean;
	channels: { channel: BotChannel; accountId: string }[]; createdBy: string | null; createdAt: string;
}
export type ReplyStyle = 'precise' | 'balanced' | 'creative';
/** The chat workflow diagram: boxes (the master agent, each bot, a person) and lines between them. */
export interface WorkflowNode { id: string; kind: 'master' | 'bot' | 'person'; botId?: string; x: number; y: number }
export interface Workflow { nodes: WorkflowNode[]; edges: { from: string; to: string }[]; saved: boolean; savedAt: string | null; savedBy: string | null }
/** A model Groq offers: what it does, its prices (US$ per 1M tokens; per hour of audio for voice notes), and whether it's on our list or in use. */
export interface AiModel {
	id: string; type: 'text' | 'vision' | 'speech' | 'guard' | 'voice' | string; use: string; preview: boolean; perHour: boolean; perMillionChars: boolean;
	context: number | null; onGroq: boolean | null; inList: boolean; inUse: boolean;
	price: { input: number | null; output: number | null; cached: number | null };
	last30Days: { calls: number; tokens: number; costUsd: number };
}
/** A job a model does (replies, photos, voice notes), the model doing it, and the types that suit it. */
export interface AiModelJob { job: 'reply' | 'vision' | 'transcription'; label: string; uses: string[]; model: string; chosen: boolean; serverDefault: string; fits: string[] }
/** One of the caller's own leads to start a chat with. */
export interface StartLead { id: string; name: string; phone: string; source: string | null; status: string | null; group: 'koolboks' | 'koolbuy' }
export interface AiModels { provider: string; connected: boolean; reachable: boolean; jobs: AiModelJob[]; models: AiModel[] }
/** The master agent's answer in its test chat: who answered, and whether that changed. */
export interface MasterReply { reply: string; specialist: { id: string; name: string }; switched: boolean; reason: string }
/** The knowledge desk: a department's entry for the bots, with its photos, videos and documents. */
export type KnowledgeKind = 'troubleshooting' | 'procedure' | 'policy' | 'faq';
/** An entry the AI drafted from what someone told it (Bot knowledge → Write with AI); nothing saved yet. */
export type KnowledgeDraft = { title: string; kind: KnowledgeKind; product: string; steps: string; botReply: string };
export type KnowledgeWriterTurn = { role: 'user' | 'assistant'; content: string; draft?: KnowledgeDraft | null };
export type KnowledgeStatus = 'draft' | 'submitted' | 'approved' | 'returned';
export interface KnowledgeMedia { id: string; kind: 'image' | 'video' | 'document'; url: string; name: string; caption: string; size?: number | null }
export interface KnowledgeEntry {
	id: string; department: string; departmentName: string | null; title: string; kind: KnowledgeKind; product: string; steps: string; botReply: string;
	status: KnowledgeStatus; reviewNote: string | null; botId: string | null; botName: string | null; createdBy: string | null; createdByName: string | null;
	submittedAt: string | null; reviewedByName: string | null; reviewedAt: string | null; createdAt: string; updatedAt: string; media: KnowledgeMedia[];
}
export type BotChannel = 'whatsapp' | 'messenger' | 'web' | 'instagram';
/** A channel account a bot can answer: the WhatsApp number, a Facebook Page, the website. */
export interface BotAccount { channel: BotChannel; accountId: string; label: string }
/** A quick reply: someone's own, or shared with everyone (the old chatbot's, and the Chat Admin's shared ones). */
export interface QuickReply { id: string; title: string; body: string; createdBy: string | null; createdAt: string; updatedAt?: string | null; shared?: boolean; mine?: boolean; canChange?: boolean }
/** A request to delete a WhatsApp template (a lead asks; the Chat Admin decides). */
export interface TemplateDeleteRequest { id: string; templateName: string; language: string | null; reason: string; status: 'pending' | 'approved' | 'refused'; requestedBy: Person; decidedBy: Person | null; decidedAt: string | null; note: string | null; createdAt: string }
/** What escalations sort by (and, in order, ascending or descending). */
export type EscalationSort = 'opened' | 'priority' | 'status' | 'customer' | 'channel';
export interface Escalation {
	id: string; number: number; phone: string; customerName: string | null; category: string; priority: 'low' | 'medium' | 'high'; trigger: string;
	status: 'open' | 'assigned' | 'in_progress' | 'resolved' | 'reopened'; summary: string | null; assignedTo: Person | null;
	notifiedAt: string | null; notificationStatus: 'sent' | 'failed' | 'skipped' | null; notificationError: string | null;
	createdAt: string; assignedAt: string | null; firstResponseAt: string | null; resolvedAt: string | null; resolution: string | null; reopenCount: number;
	/** The chat's channel (in the list). */
	channel?: ChatChannel;
	/** In the list: who owns its chat, and who has it (the assigned person, else the chat's owner). */
	chatOwner?: Person | null;
	owner?: Person | null;
	/** Resolved: who handled it (assigned person, else the last team member who replied, else the chat's owner). */
	resolvedBy?: Person | null;
}
export interface Reassignment {
	id: string; phone: string; from: Person | null; to: Person | null; requestedBy: Person; reason: string | null;
	status: 'pending' | 'approved' | 'denied' | 'auto_approved'; decidedBy: Person | null; decisionNote: string | null; createdAt: string; decidedAt: string | null;
}
export interface ChatAgent { id: string; name: string; hasPhone: boolean; inPool: boolean; status: 'online' | 'away' | 'offline' }
export interface WaTemplate { id?: string; name: string; status: string; category?: string; language: string; components?: { type: string; text?: string; format?: string; buttons?: { text: string }[]; example?: { body_text?: string[][]; header_text?: string[] } }[] }
export interface Broadcast {
	id: string; templateName: string; language: string; status: 'running' | 'done'; total: number; processed: number; sent: number; failed: number;
	failures: { phone: string; error: string }[]; delivered?: number; read?: number; responded?: number; createdBy: string | null; createdAt: string; finishedAt: string | null;
}
export interface WinBack { reengagement: { templateName: string; language: string; enabled: boolean }; followUp: { enabled: boolean; message: string }; automationsEnabled?: boolean }
export interface Instruction { id: string; content: string; status: 'draft' | 'live' | 'archived'; version: number; createdBy: string | null; createdAt: string }
export interface KbDoc { id: string; name: string; fileType: string | null; fileSize: number | null; status: 'draft' | 'live' | 'pending_trash' | 'trashed'; createdBy: string | null; createdAt: string; preview: string; content?: string }
export interface RoutingConfig {
	roundRobinEnabled: boolean; stickyEnabled: boolean; capacityEnabled: boolean; maxChats: number; fallbackMemberId: string | null;
	poolRoleIds: string[]; manualOnlyDepartmentIds: string[];
	/** Only these people take new chats (empty: everyone in the roles); then, when none is online: */
	poolMemberIds: string[]; whenChosenOffline: 'wait' | 'roles' | 'fallback';
}
/** Someone who could take chats, with their "Takes chats" switch. */
export interface RoutingPerson { id: string; name: string; departments: string; roles: string; status: 'online' | 'away' | 'offline'; takesChats: boolean }
export interface AssignmentRule { id: string; conditionField: string; conditionOperator: string; conditionValue: string | null; assignTo: Person; priority: number; createdAt: string }
export interface SystemStatus {
	bot: { disabled: boolean; by: string | null; since: string | null; reason: string | null };
	whatsapp: { configured: boolean; phoneNumberIdSet: boolean; wabaIdSet: boolean; webhookSecured: boolean };
	/** The Facebook Page's Messenger (on the same webhook as WhatsApp). */
	messenger?: { configured: boolean; pages?: ChatPage[]; webhookSecured: boolean };
	ai: { configured: boolean; model: string };
	automationsEnabled: boolean; leadWebhook: boolean; botName: string; responseDelaySeconds: number;
	mode?: 'live' | 'mirror';
	mirror?: MirrorStatus;
}
/** Copying the old chatbot in while it still answers (Bot status). */
/** An owner of copied chats in the old chatbot, and who their chats go to here (Bot status → Chat owners). */
export interface MirrorOwner {
	email: string;
	name: string | null;
	chats: number;
	unassigned: number;
	/** Chosen on Bot status (their CRM email differs). */
	mappedTo: { id: string; name: string; email: string } | null;
	/** The CRM account with the same email or name, used when nothing is chosen. */
	matched: { id: string; name: string; email: string } | null;
}
export interface MirrorOwnerPerson { id: string; name: string; email: string; department: string }
export interface MirrorStatus {
	enabled: boolean; configured: boolean; source: string | null; everySeconds: number;
	/** Only chats from this moment on are copied (CHAT_MIRROR_SINCE); null copies the whole history. */
	since?: string | null;
	backfill?: { done: boolean; copied: number; total: number | null }; lastRunAt?: string | null; lastError?: string | null;
}
export interface ScreenShare { moduleName: string; department: { id: string; code: string; name: string }; sharedAt: string; roles: { id: string; name: string; actions: Action[] }[] }
export type Action = 'view' | 'create' | 'edit' | 'delete';
export interface ScreenAccess { screens: { name: string; label: string; about: string; group: string }[]; departments: { id: string; code: string; name: string }[]; shares: ScreenShare[] }
export interface Range { from?: string; to?: string }

const clean = <T extends object>(p: T) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== '' && v !== null));

export const chatAdminApi = baseApi.injectEndpoints({
	endpoints: (b) => ({
		// ------------------------------------------------------------ inbox
		getConversations: b.query<
			{ data: ConversationSummary[]; total: number; hasMore: boolean },
			{ q?: string; filter?: ConversationFilter; department?: ChatDepartment; channel?: ChatChannel; ownerId?: string; from?: string; to?: string; limit?: number; offset?: number }
		>({
			query: (p) => ({ url: `${B}/conversations`, params: clean(p) }),
			providesTags: [{ type: TAG, id: 'CONVERSATIONS' }],
		}),
		/** Whose chats the caller sees (the Agent filter), with how many each. */
		getConversationOwners: b.query<{ data: { id: string; name: string; chats: number }[] }, { department?: ChatDepartment; channel?: ChatChannel }>({
			query: (p) => ({ url: `${B}/conversations/owners`, params: clean(p) }),
			providesTags: [{ type: TAG, id: 'CONVERSATIONS' }],
		}),
		getConversation: b.query<{ data: Conversation }, string>({
			query: (phone) => `${B}/conversations/${enc(phone)}`,
			providesTags: (_r, _e, phone) => [{ type: TAG, id: `C_${phone}` }],
		}),
		// No refetch here: the server announces the change ("chat-admin:changed"), and every open list refreshes once from that.
		markConversationRead: b.mutation<unknown, string>({ query: (phone) => ({ url: `${B}/conversations/${enc(phone)}/read`, method: 'POST' }) }),
		replyToConversation: b.mutation<unknown, { phone: string; text: string; replyToWamid?: string; imageUrl?: string }>({
			query: ({ phone, ...body }) => ({ url: `${B}/conversations/${enc(phone)}/reply`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { phone }) => [{ type: TAG, id: `C_${phone}` }, { type: TAG, id: 'CONVERSATIONS' }],
		}),
		sendConversationMedia: b.mutation<unknown, { phone: string; form: FormData }>({
			query: ({ phone, form }) => ({ url: `${B}/conversations/${enc(phone)}/media`, method: 'POST', body: form }),
			invalidatesTags: (_r, _e, { phone }) => [{ type: TAG, id: `C_${phone}` }, { type: TAG, id: 'CONVERSATIONS' }],
		}),
		requestLocation: b.mutation<unknown, string>({ query: (phone) => ({ url: `${B}/conversations/${enc(phone)}/request-location`, method: 'POST' }), invalidatesTags: (_r, _e, phone) => [{ type: TAG, id: `C_${phone}` }] }),
		sendTyping: b.mutation<unknown, string>({ query: (phone) => ({ url: `${B}/conversations/${enc(phone)}/typing`, method: 'POST' }) }),
		// Take over / Hand back: the open chat switches at once (and back if the server refuses);
		// the server's announcement then refreshes the lists.
		setHandoff: b.mutation<unknown, { phone: string; mode: 'agent' | 'bot'; by?: string }>({
			query: ({ phone, mode }) => ({ url: `${B}/conversations/${enc(phone)}/handoff`, method: 'POST', body: { mode } }),
			async onQueryStarted({ phone, mode, by }, { dispatch, queryFulfilled }) {
				const patch = dispatch(
					chatAdminApi.util.updateQueryData('getConversation', phone, (draft) => {
						draft.data.mode = mode;
						draft.data.handoffBy = mode === 'agent' ? (by ?? draft.data.handoffBy ?? 'You') : null;
					}),
				);
				try {
					await queryFulfilled;
				} catch {
					patch.undo();
				}
			},
			invalidatesTags: (_r, _e, { phone }) => [{ type: TAG, id: `C_${phone}` }],
		}),
		setConversationOwner: b.mutation<unknown, { phone: string; ownerId: string | null; reason?: string }>({
			query: ({ phone, ...body }) => ({ url: `${B}/conversations/${enc(phone)}/owner`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		sendTemplateTo: b.mutation<unknown, { phone: string; templateName: string; language?: string; variables?: string[]; productInterest?: string }>({
			query: ({ phone, ...body }) => ({ url: `${B}/conversations/${enc(phone)}/template`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { phone }) => [{ type: TAG, id: `C_${phone}` }, { type: TAG, id: 'CONVERSATIONS' }, { type: TAG, id: 'CONTACTS' }],
		}),
		// New chat → Pick from my leads: the caller's own CRM leads with a number (Koolboks, Koolbuy).
		getStartLeads: b.query<{ data: StartLead[] }, string>({ query: (q) => ({ url: `${B}/start-leads`, params: q ? { q } : {} }) }),
		startConversation: b.mutation<{ data: { phone: string } }, { phone: string; name?: string; templateName: string; language?: string; variables?: string[]; crmLeadId?: string }>({
			query: (body) => ({ url: `${B}/conversations`, method: 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'CONVERSATIONS' }, { type: TAG, id: 'CONTACTS' }],
		}),
		getNotes: b.query<{ data: { id: string; body: string; createdBy: string | null; createdAt: string }[] }, string>({ query: (phone) => `${B}/conversations/${enc(phone)}/notes`, providesTags: (_r, _e, phone) => [{ type: TAG, id: `N_${phone}` }] }),
		addNote: b.mutation<unknown, { phone: string; body: string }>({ query: ({ phone, body }) => ({ url: `${B}/conversations/${enc(phone)}/notes`, method: 'POST', body: { body } }), invalidatesTags: (_r, _e, { phone }) => [{ type: TAG, id: `N_${phone}` }] }),
		tagConversation: b.mutation<unknown, { phone: string; tagId: string; on: boolean }>({
			query: ({ phone, tagId, on }) => ({ url: `${B}/conversations/${enc(phone)}/tags/${tagId}`, method: on ? 'POST' : 'DELETE' }),
			invalidatesTags: (_r, _e, { phone }) => [{ type: TAG, id: `C_${phone}` }, { type: TAG, id: 'CONVERSATIONS' }],
		}),
		autoTag: b.mutation<{ data: { applied: string[]; suggested: string[] } }, string>({ query: (phone) => ({ url: `${B}/conversations/${enc(phone)}/auto-tag`, method: 'POST' }), invalidatesTags: (_r, _e, phone) => [{ type: TAG, id: `C_${phone}` }, { type: TAG, id: 'CONVERSATIONS' }] }),
		getConversationLead: b.query<{ data: (Record<string, string | number | boolean | null> & { score?: number; interest?: string; ai?: boolean }) | null; activity: { first: string | null; last: string | null; total: number } }, string>({
			query: (phone) => `${B}/conversations/${enc(phone)}/lead`,
			providesTags: (_r, _e, phone) => [{ type: TAG, id: `C_${phone}` }],
		}),
		/** Send to CRM Teamspace by hand: the form, filled in from what the chat knows. */
		getTeamspaceLeadForm: b.query<{ data: TeamspaceLeadForm }, string>({
			query: (phone) => `${B}/conversations/${enc(phone)}/teamspace-lead`,
			providesTags: (_r, _e, phone) => [{ type: TAG, id: `C_${phone}` }],
		}),
		/** `chatPhone`: the conversation (its number or website id); `phone`: the customer's, as checked on the form. */
		sendLeadToTeamspace: b.mutation<{ data: { crmLeadId: string; created: boolean; assignedTo: string | null } }, { chatPhone: string } & TeamspaceLeadValues>({
			query: ({ chatPhone, ...body }) => ({ url: `${B}/conversations/${enc(chatPhone)}/teamspace-lead`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { chatPhone }) => [{ type: TAG, id: `C_${chatPhone}` }],
		}),
		getConversationReassignments: b.query<{ data: Reassignment[] }, string>({ query: (phone) => `${B}/conversations/${enc(phone)}/reassignments`, providesTags: [{ type: TAG, id: 'REASSIGN' }] }),
		requestReassignment: b.mutation<{ data: Reassignment & { message: string } }, { phone: string; reason: string; toOwnerId?: string }>({
			query: ({ phone, ...body }) => ({ url: `${B}/conversations/${enc(phone)}/reassignments`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getReassignments: b.query<{ data: Reassignment[]; pagination: { total: number } }, { status?: string; page?: number; department?: ChatDepartment }>({ query: (p) => ({ url: `${B}/reassignments`, params: clean(p) }), providesTags: [{ type: TAG, id: 'REASSIGN' }] }),
		decideReassignment: b.mutation<unknown, { id: string; approve: boolean; note?: string }>({
			query: ({ id, approve, note }) => ({ url: `${B}/reassignments/${id}/${approve ? 'approve' : 'deny'}`, method: 'POST', body: { note } }),
			invalidatesTags: [TAG],
		}),
		getChatAgents: b.query<{ data: ChatAgent[] }, { department?: ChatDepartment } | void>({ query: (p) => ({ url: `${B}/agents`, params: p ? clean(p) : undefined }), providesTags: [{ type: TAG, id: 'AGENTS' }] }),
		setAway: b.mutation<unknown, boolean>({ query: (away) => ({ url: `${B}/agents/me/away`, method: 'PUT', body: { away } }), invalidatesTags: [{ type: TAG, id: 'AGENTS' }] }),

		// ---------------------------------------------------------- records
		getChatLeads: b.query<{ data: ChatLead[] }, Range>({ query: (p) => ({ url: `${B}/leads`, params: clean(p) }), providesTags: [{ type: TAG, id: 'LEADS' }] }),
		getDropoffs: b.query<{ data: Dropoff[] }, Range>({ query: (p) => ({ url: `${B}/leads/dropoffs`, params: clean(p) }), providesTags: [{ type: TAG, id: 'LEADS' }] }),
		setChatLeadStatus: b.mutation<unknown, { phone: string; status: LeadStatus }>({ query: ({ phone, status }) => ({ url: `${B}/leads/${enc(phone)}/status`, method: 'PATCH', body: { status } }), invalidatesTags: [{ type: TAG, id: 'LEADS' }] }),
		getChatContacts: b.query<{ data: ChatContact[] }, void>({ query: () => `${B}/contacts`, providesTags: [{ type: TAG, id: 'CONTACTS' }] }),
		addChatContact: b.mutation<unknown, { name: string; phone: string; productInterest?: string; amount?: string; paymentPlan?: string; address?: string; tagId?: string }>({ query: (body) => ({ url: `${B}/contacts`, method: 'POST', body }), invalidatesTags: [{ type: TAG, id: 'CONTACTS' }] }),
		importChatContacts: b.mutation<{ data: { created: number; skipped: number; skippedRows: { row: number; reason: string }[] } }, { contacts: { name: string; phone: string; productInterest?: string; amount?: string; paymentPlan?: string; address?: string }[]; tagId?: string }>({
			query: (body) => ({ url: `${B}/contacts/import`, method: 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'CONTACTS' }],
		}),
		updateChatContact: b.mutation<unknown, { phone: string; name: string; productInterest?: string | null; amount?: string | null; paymentPlan?: string | null; address?: string | null }>({
			query: ({ phone, ...body }) => ({ url: `${B}/contacts/${enc(phone)}`, method: 'PATCH', body }),
			invalidatesTags: [{ type: TAG, id: 'CONTACTS' }],
		}),
		setContactStage: b.mutation<unknown, { phone: string; stage: string }>({ query: ({ phone, stage }) => ({ url: `${B}/contacts/${enc(phone)}/stage`, method: 'PATCH', body: { stage } }), invalidatesTags: [{ type: TAG, id: 'CONTACTS' }] }),
		setContactOwner: b.mutation<unknown, { phone: string; ownerId: string | null }>({ query: ({ phone, ownerId }) => ({ url: `${B}/contacts/${enc(phone)}/owner`, method: 'PATCH', body: { ownerId } }), invalidatesTags: [{ type: TAG, id: 'CONTACTS' }] }),
		deleteChatContacts: b.mutation<unknown, string[]>({ query: (phones) => ({ url: `${B}/contacts/bulk-delete`, method: 'POST', body: { phones } }), invalidatesTags: [{ type: TAG, id: 'CONTACTS' }] }),
		getStages: b.query<{ data: Stage[] }, void>({ query: () => `${B}/stages`, providesTags: [{ type: TAG, id: 'STAGES' }] }),
		saveStage: b.mutation<unknown, { id?: string; name?: string; color?: string; sortOrder?: number }>({
			query: ({ id, ...body }) => ({ url: id ? `${B}/stages/${id}` : `${B}/stages`, method: id ? 'PATCH' : 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'STAGES' }, { type: TAG, id: 'CONTACTS' }],
		}),
		deleteStage: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/stages/${id}`, method: 'DELETE' }), invalidatesTags: [{ type: TAG, id: 'STAGES' }] }),
		getChatTags: b.query<{ data: ChatTag[] }, void>({ query: () => `${B}/tags`, providesTags: [{ type: TAG, id: 'TAGS' }] }),
		saveChatTag: b.mutation<unknown, { id?: string; name: string; color?: string }>({
			query: ({ id, ...body }) => ({ url: id ? `${B}/tags/${id}` : `${B}/tags`, method: id ? 'PATCH' : 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'TAGS' }, { type: TAG, id: 'CONVERSATIONS' }, { type: TAG, id: 'CONTACTS' }],
		}),
		deleteChatTag: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/tags/${id}`, method: 'DELETE' }), invalidatesTags: [{ type: TAG, id: 'TAGS' }, { type: TAG, id: 'CONVERSATIONS' }, { type: TAG, id: 'CONTACTS' }] }),
		getTagContacts: b.query<{ data: { id: string; name: string; phone: string }[] }, string>({ query: (id) => `${B}/tags/${id}/contacts` }),
		getProducts: b.query<{ data: Product[] }, void>({ query: () => `${B}/products`, providesTags: [{ type: TAG, id: 'PRODUCTS' }] }),
		saveProduct: b.mutation<unknown, { id?: string; name: string; price: number; imageUrl?: string | null; productUrl?: string | null; description?: string | null; botIds?: string[] }>({
			query: ({ id, ...body }) => ({ url: id ? `${B}/products/${id}` : `${B}/products`, method: id ? 'PATCH' : 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'PRODUCTS' }],
		}),
		deleteProduct: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/products/${id}`, method: 'DELETE' }), invalidatesTags: [{ type: TAG, id: 'PRODUCTS' }] }),
		bulkProducts: b.mutation<{ data: { created: number; updated: number } }, { name: string; price: number; imageUrl?: string | null; description?: string | null }[]>({
			query: (products) => ({ url: `${B}/products/bulk`, method: 'POST', body: { products } }),
			invalidatesTags: [{ type: TAG, id: 'PRODUCTS' }],
		}),
		getQuickReplies: b.query<{ data: QuickReply[]; canShare?: boolean }, void>({ query: () => `${B}/quick-replies`, providesTags: [{ type: TAG, id: 'QUICK' }] }),
		saveQuickReply: b.mutation<unknown, { id?: string; title: string; body: string; shared?: boolean }>({
			query: ({ id, ...body }) => ({ url: id ? `${B}/quick-replies/${id}` : `${B}/quick-replies`, method: id ? 'PATCH' : 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'QUICK' }],
		}),
		deleteQuickReply: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/quick-replies/${id}`, method: 'DELETE' }), invalidatesTags: [{ type: TAG, id: 'QUICK' }] }),
		// Not "getEscalations": the sheets (escalationsApi) use that name, and one would replace the other.
		getChatEscalations: b.query<
			{ data: Escalation[]; pagination: { page: number; limit: number; total: number; totalPages: number } },
			{ status?: string; priority?: string; category?: string; unassigned?: 'true'; from?: string; to?: string; department?: 'CUSTOMER_SUCCESS' | 'SALES'; channel?: ChatChannel; sort?: EscalationSort; order?: 'asc' | 'desc'; page?: number; limit?: number }
		>({
			query: (p) => ({ url: `${B}/escalations`, params: clean(p) }),
			providesTags: [{ type: TAG, id: 'ESCALATIONS' }],
		}),
		updateEscalation: b.mutation<unknown, { id: string; status?: Escalation['status']; assignedTo?: string; resolution?: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/escalations/${id}`, method: 'PATCH', body }),
			invalidatesTags: [{ type: TAG, id: 'ESCALATIONS' }, { type: TAG, id: 'CONVERSATIONS' }],
		}),
		renotifyEscalation: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/escalations/${id}/notify`, method: 'POST' }), invalidatesTags: [{ type: TAG, id: 'ESCALATIONS' }] }),

		// ------------------------------------------------------------ setup
		getWaTemplates: b.query<{ data: WaTemplate[] }, void>({ query: () => `${B}/templates`, providesTags: [{ type: TAG, id: 'TEMPLATES' }] }),
		createWaTemplate: b.mutation<unknown, { name: string; category: string; language: string; body?: string; header?: string; footer?: string; bodySamples?: string[] }>({
			query: (body) => ({ url: `${B}/templates`, method: 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'TEMPLATES' }],
		}),
		deleteWaTemplate: b.mutation<unknown, string>({ query: (name) => ({ url: `${B}/templates/${enc(name)}`, method: 'DELETE' }), invalidatesTags: [{ type: TAG, id: 'TEMPLATES' }] }),
		/** Change a template's words (Meta allows about one edit a day). */
		editWaTemplate: b.mutation<unknown, { id: string; category: string; body?: string; header?: string; footer?: string; bodySamples?: string[] }>({
			query: ({ id, ...body }) => ({ url: `${B}/templates/${enc(id)}`, method: 'PUT', body }),
			invalidatesTags: [{ type: TAG, id: 'TEMPLATES' }],
		}),
		getTemplateDeleteRequests: b.query<{ data: TemplateDeleteRequest[] }, 'pending' | 'all' | void>({
			query: (status) => ({ url: `${B}/templates/delete-requests`, params: { status: status || 'pending' } }),
			providesTags: [{ type: TAG, id: 'TEMPLATES' }],
		}),
		askToDeleteTemplate: b.mutation<unknown, { name: string; language?: string; reason: string }>({
			query: ({ name, ...body }) => ({ url: `${B}/templates/${enc(name)}/delete-requests`, method: 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'TEMPLATES' }],
		}),
		decideTemplateDelete: b.mutation<unknown, { id: string; decision: 'approve' | 'refuse'; note?: string }>({
			query: ({ id, decision, note }) => ({ url: `${B}/templates/delete-requests/${id}/${decision}`, method: 'POST', body: { note } }),
			invalidatesTags: [{ type: TAG, id: 'TEMPLATES' }],
		}),
		getBroadcasts: b.query<{ data: Broadcast[] }, void>({ query: () => `${B}/broadcasts`, providesTags: [{ type: TAG, id: 'BROADCASTS' }] }),
		getBroadcast: b.query<{ data: Broadcast }, string>({ query: (id) => `${B}/broadcasts/${id}`, providesTags: (_r, _e, id) => [{ type: TAG, id: `BC_${id}` }] }),
		sendBroadcast: b.mutation<{ data: { id: string; total: number; invalid: string[] } }, { templateName: string; language: string; recipients: { phone: string; variables: string[] }[] }>({
			query: (body) => ({ url: `${B}/broadcasts`, method: 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'BROADCASTS' }],
		}),
		getWinBack: b.query<{ data: WinBack }, void>({ query: () => `${B}/win-back`, providesTags: [{ type: TAG, id: 'WINBACK' }] }),
		saveWinBack: b.mutation<unknown, Partial<WinBack>>({ query: (body) => ({ url: `${B}/win-back`, method: 'PUT', body }), invalidatesTags: [{ type: TAG, id: 'WINBACK' }] }),
		getBots: b.query<{ data: { bots: ChatBot[]; accounts: BotAccount[] } }, void>({ query: () => `${B}/bots`, providesTags: [{ type: TAG, id: 'BOTS' }] }),
		createBot: b.mutation<{ data: ChatBot }, { name: string; description?: string; welcomeText?: string; copyFrom?: string }>({
			query: (body) => ({ url: `${B}/bots`, method: 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'BOTS' }],
		}),
		updateBot: b.mutation<{ data: ChatBot }, { id: string; name?: string; description?: string; welcomeText?: string; active?: boolean; handles?: string; handsTo?: string[]; language?: string; replyStyle?: ReplyStyle }>({
			query: ({ id, ...body }) => ({ url: `${B}/bots/${id}`, method: 'PATCH', body }),
			invalidatesTags: [{ type: TAG, id: 'BOTS' }, { type: TAG, id: 'AI' }],
		}),
		makeDefaultBot: b.mutation<{ data: ChatBot }, string>({ query: (id) => ({ url: `${B}/bots/${id}/default`, method: 'POST' }), invalidatesTags: [{ type: TAG, id: 'BOTS' }] }),
		setBotChannels: b.mutation<unknown, { id: string; channels: { channel: BotChannel; accountId: string }[] }>({
			query: ({ id, channels }) => ({ url: `${B}/bots/${id}/channels`, method: 'PUT', body: { channels } }),
			invalidatesTags: [{ type: TAG, id: 'BOTS' }],
		}),
		setBotSchedule: b.mutation<unknown, { id: string; offFrom?: string | null; offUntil?: string | null; clear?: boolean }>({
			query: ({ id, ...body }) => ({ url: `${B}/bots/${id}/schedule`, method: 'PUT', body }),
			invalidatesTags: [{ type: TAG, id: 'BOTS' }],
		}),
		getWorkflow: b.query<{ data: Workflow }, void>({ query: () => `${B}/workflow`, providesTags: [{ type: TAG, id: 'WORKFLOW' }] }),
		saveWorkflow: b.mutation<{ data: Workflow }, { nodes: Omit<WorkflowNode, 'id'>[]; edges: { from: string; to: string }[] }>({
			query: (body) => ({ url: `${B}/workflow`, method: 'PUT', body }),
			invalidatesTags: [{ type: TAG, id: 'WORKFLOW' }],
		}),
		getAiModels: b.query<{ data: AiModels }, void>({ query: () => `${B}/ai/models`, providesTags: [{ type: TAG, id: 'MODELS' }] }),
		saveAiModels: b.mutation<{ data: AiModels }, { use?: Partial<Record<AiModelJob['job'], string | null>>; list?: string[]; prices?: Record<string, { input: number | null; output: number | null; cached: number | null } | null> }>({
			query: (body) => ({ url: `${B}/ai/models`, method: 'PUT', body }),
			invalidatesTags: [{ type: TAG, id: 'MODELS' }, { type: TAG, id: 'SYSTEM' }],
		}),
		// Ask a model one question before switching to it (nothing changes).
		tryAiModel: b.mutation<{ data: { model: string; reply: string; ms: number } }, { model: string }>({ query: (body) => ({ url: `${B}/ai/models/try`, method: 'POST', body }) }),
		masterTestChat: b.mutation<{ data: MasterReply }, { message: string; history: { role: 'user' | 'assistant'; content: string }[]; currentId?: string | null }>({
			query: (body) => ({ url: `${B}/ai/master/test-chat`, method: 'POST', body }),
		}),
		getKnowledge: b.query<{ data: { entries: KnowledgeEntry[]; departments: { code: string; name: string }[]; reviewer: boolean } }, { status?: KnowledgeStatus; department?: string } | void>({
			query: (p) => ({ url: `${B}/knowledge`, params: p ? clean(p) : undefined }),
			providesTags: [{ type: TAG, id: 'KNOWLEDGE' }],
		}),
		saveKnowledge: b.mutation<{ data: KnowledgeEntry }, { id?: string; department?: string; title?: string; kind?: KnowledgeKind; product?: string; steps?: string; botReply?: string }>({
			query: ({ id, ...body }) => ({ url: id ? `${B}/knowledge/${id}` : `${B}/knowledge`, method: id ? 'PATCH' : 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'KNOWLEDGE' }],
		}),
		deleteKnowledge: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/knowledge/${id}`, method: 'DELETE' }), invalidatesTags: [{ type: TAG, id: 'KNOWLEDGE' }] }),
		addKnowledgeFile: b.mutation<{ data: KnowledgeMedia }, { id: string; form: FormData }>({
			query: ({ id, form }) => ({ url: `${B}/knowledge/${id}/media`, method: 'POST', body: form }),
			invalidatesTags: [{ type: TAG, id: 'KNOWLEDGE' }],
		}),
		addKnowledgeLink: b.mutation<{ data: KnowledgeMedia }, { id: string; url: string; kind: KnowledgeMedia['kind']; caption?: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/knowledge/${id}/media/link`, method: 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'KNOWLEDGE' }],
		}),
		removeKnowledgeMedia: b.mutation<unknown, { id: string; mediaId: string }>({
			query: ({ id, mediaId }) => ({ url: `${B}/knowledge/${id}/media/${mediaId}`, method: 'DELETE' }),
			invalidatesTags: [{ type: TAG, id: 'KNOWLEDGE' }],
		}),
		knowledgeStep: b.mutation<{ data: KnowledgeEntry }, { id: string; step: 'submit' | 'approve' | 'return'; botId?: string; note?: string }>({
			query: ({ id, step, ...body }) => ({ url: `${B}/knowledge/${id}/${step}`, method: 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'KNOWLEDGE' }, { type: TAG, id: 'AI' }],
		}),
		knowledgeTestChat: b.mutation<{ data: { reply: string; media: KnowledgeMedia[] } }, { id: string; message: string; history: { role: 'user' | 'assistant'; content: string }[]; botId?: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/knowledge/${id}/test-chat`, method: 'POST', body }),
		}),
		// Write an entry with the AI: its reply and, once it has enough, a draft (nothing is saved).
		writeKnowledge: b.mutation<{ data: { reply: string; draft: KnowledgeDraft | null } }, { messages: KnowledgeWriterTurn[] }>({
			query: (body) => ({ url: `${B}/knowledge/writer`, method: 'POST', body }),
		}),
		// A file added while writing with the AI: a document's text or what a photo shows (nothing kept).
		readKnowledgeFile: b.mutation<{ data: { kind: 'document' | 'image'; text: string; truncated: boolean } }, FormData>({
			query: (form) => ({ url: `${B}/knowledge/writer/read`, method: 'POST', body: form }),
		}),
		deleteBot: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/bots/${id}`, method: 'DELETE' }), invalidatesTags: [{ type: TAG, id: 'BOTS' }, { type: TAG, id: 'PRODUCTS' }] }),
		getWelcomeText: b.query<{ data: { content: string; default: string } }, string | undefined>({ query: (bot) => `${B}/ai/welcome-text${botQ(bot)}`, providesTags: [{ type: TAG, id: 'AI' }] }),
		// What the bot learnt from its low-scored chats.
		getBotLessons: b.query<{ data: BotLessons }, string | undefined>({ query: (bot) => `${B}/ai/lessons${botQ(bot)}`, providesTags: [{ type: TAG, id: 'LESSONS' }] }),
		learnNow: b.mutation<{ data: BotLessons & { skipped: string | null } }, string | undefined>({ query: (bot) => ({ url: `${B}/ai/lessons/refresh${botQ(bot)}`, method: 'POST' }), invalidatesTags: [{ type: TAG, id: 'LESSONS' }] }),
		setBotLessons: b.mutation<{ data: BotLessons }, { enabled?: boolean; clear?: boolean; bot?: string }>({
			query: ({ bot, ...body }) => ({ url: `${B}/ai/lessons${botQ(bot)}`, method: 'PUT', body }),
			invalidatesTags: [{ type: TAG, id: 'LESSONS' }],
		}),
		// Accept goes live once checked and passed; force: "go live anyway".
		decideBotReview: b.mutation<{ data: BotLessons }, { decision: 'accept' | 'dismiss'; bot?: string; force?: boolean }>({
			query: ({ decision, bot, force }) => ({ url: `${B}/ai/lessons/review/${decision}${botQ(bot)}`, method: 'POST', body: { force: Boolean(force) } }),
			invalidatesTags: [{ type: TAG, id: 'LESSONS' }, { type: TAG, id: 'KB' }, { type: TAG, id: 'AI' }],
		}),
		// The background check of the review waiting (merge, conflicts, replayed chats).
		checkBotReview: b.mutation<{ data: BotLessons }, string | undefined>({ query: (bot) => ({ url: `${B}/ai/lessons/review/check${botQ(bot)}`, method: 'POST' }), invalidatesTags: [{ type: TAG, id: 'LESSONS' }] }),
		decideLearningConflicts: b.mutation<{ data: BotLessons }, { bot?: string; choices: { id: string; keep: 'new' | 'existing' }[] }>({
			query: ({ bot, choices }) => ({ url: `${B}/ai/lessons/review/conflicts${botQ(bot)}`, method: 'PUT', body: { choices } }),
			invalidatesTags: [{ type: TAG, id: 'LESSONS' }],
		}),
		undoBotLessons: b.mutation<{ data: BotLessons }, string | undefined>({ query: (bot) => ({ url: `${B}/ai/lessons/undo${botQ(bot)}`, method: 'POST' }), invalidatesTags: [{ type: TAG, id: 'LESSONS' }, { type: TAG, id: 'KB' }, { type: TAG, id: 'AI' }] }),
		saveWelcomeText: b.mutation<unknown, { content: string; bot?: string }>({ query: ({ content, bot }) => ({ url: `${B}/ai/welcome-text${botQ(bot)}`, method: 'PUT', body: { content } }), invalidatesTags: [{ type: TAG, id: 'AI' }, { type: TAG, id: 'BOTS' }] }),
		getInstructions: b.query<{ data: { live: Instruction | null; draft: Instruction | null; history: Instruction[] } }, string | undefined>({ query: (bot) => `${B}/ai/instructions${botQ(bot)}`, providesTags: [{ type: TAG, id: 'AI' }] }),
		saveDraftInstruction: b.mutation<unknown, { content: string; bot?: string }>({ query: ({ content, bot }) => ({ url: `${B}/ai/instructions/draft${botQ(bot)}`, method: 'POST', body: { content } }), invalidatesTags: [{ type: TAG, id: 'AI' }] }),
		restoreInstruction: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/ai/instructions/${id}/restore`, method: 'POST' }), invalidatesTags: [{ type: TAG, id: 'AI' }] }),
		deleteInstruction: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/ai/instructions/${id}`, method: 'DELETE' }), invalidatesTags: [{ type: TAG, id: 'AI' }] }),
		getKb: b.query<{ data: { live: KbDoc[]; draft: KbDoc[]; pendingTrash: KbDoc[]; trashed: KbDoc[]; hasPending: boolean } }, string | undefined>({ query: (bot) => `${B}/ai/kb${botQ(bot)}`, providesTags: [{ type: TAG, id: 'AI' }] }),
		getKbDoc: b.query<{ data: KbDoc }, string>({ query: (id) => `${B}/ai/kb/${id}` }),
		uploadKb: b.mutation<unknown, { form: FormData; bot?: string }>({ query: ({ form, bot }) => ({ url: `${B}/ai/kb/upload${botQ(bot)}`, method: 'POST', body: form }), invalidatesTags: [{ type: TAG, id: 'AI' }] }),
		addKbUrl: b.mutation<unknown, { url: string; bot?: string }>({ query: ({ url, bot }) => ({ url: `${B}/ai/kb/url${botQ(bot)}`, method: 'POST', body: { url } }), invalidatesTags: [{ type: TAG, id: 'AI' }] }),
		crawlKb: b.mutation<{ data: { pagesIngested: number } }, { url: string; maxPages: number; bot?: string }>({
			query: ({ bot, ...body }) => ({ url: `${B}/ai/kb/crawl${botQ(bot)}`, method: 'POST', body }),
			invalidatesTags: [{ type: TAG, id: 'AI' }],
		}),
		setKbStatus: b.mutation<unknown, { id: string; to: 'trash' | 'restore' }>({ query: ({ id, to }) => ({ url: `${B}/ai/kb/${id}/${to}`, method: 'PATCH' }), invalidatesTags: [{ type: TAG, id: 'AI' }] }),
		deleteKb: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/ai/kb/${id}`, method: 'DELETE' }), invalidatesTags: [{ type: TAG, id: 'AI' }] }),
		goLive: b.mutation<{ data: { changes: string[] } }, string | undefined>({ query: (bot) => ({ url: `${B}/ai/go-live${botQ(bot)}`, method: 'POST' }), invalidatesTags: [{ type: TAG, id: 'AI' }] }),
		testChat: b.mutation<{ data: { reply: string } }, { message: string; history: { role: 'user' | 'assistant'; content: string }[]; bot?: string }>({
			query: ({ bot, ...body }) => ({ url: `${B}/ai/test-chat${botQ(bot)}`, method: 'POST', body }),
		}),
		getRouting: b.query<{ data: RoutingConfig }, void>({ query: () => `${B}/routing`, providesTags: [{ type: TAG, id: 'ROUTING' }] }),
		saveRouting: b.mutation<unknown, Partial<RoutingConfig>>({ query: (body) => ({ url: `${B}/routing`, method: 'PUT', body }), invalidatesTags: [{ type: TAG, id: 'ROUTING' }, { type: TAG, id: 'AGENTS' }, { type: TAG, id: 'ROUTING_PEOPLE' }] }),
		getRoutingPeople: b.query<{ data: RoutingPerson[] }, void>({ query: () => `${B}/routing/people`, providesTags: [{ type: TAG, id: 'ROUTING_PEOPLE' }] }),
		setTakesChats: b.mutation<{ data: RoutingConfig }, { memberId: string; takesChats: boolean }>({
			query: ({ memberId, takesChats }) => ({ url: `${B}/routing/people/${encodeURIComponent(memberId)}`, method: 'PUT', body: { takesChats } }),
			invalidatesTags: [{ type: TAG, id: 'ROUTING' }, { type: TAG, id: 'AGENTS' }, { type: TAG, id: 'ROUTING_PEOPLE' }],
		}),
		getRules: b.query<{ data: AssignmentRule[] }, void>({ query: () => `${B}/routing/rules`, providesTags: [{ type: TAG, id: 'RULES' }] }),
		addRule: b.mutation<unknown, { conditionField: string; conditionOperator: string; conditionValue?: string; assignTo: string; priority: number }>({ query: (body) => ({ url: `${B}/routing/rules`, method: 'POST', body }), invalidatesTags: [{ type: TAG, id: 'RULES' }] }),
		deleteRule: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/routing/rules/${id}`, method: 'DELETE' }), invalidatesTags: [{ type: TAG, id: 'RULES' }] }),
		runRules: b.mutation<{ data: { assigned: number; message: string } }, void>({ query: () => ({ url: `${B}/routing/rules/run`, method: 'POST' }), invalidatesTags: [{ type: TAG, id: 'LEADS' }, { type: TAG, id: 'CONTACTS' }] }),
		getChatSystem: b.query<{ data: SystemStatus }, void>({ query: () => `${B}/system`, providesTags: [{ type: TAG, id: 'SYSTEM' }] }),
		setBotDisabled: b.mutation<unknown, { disabled: boolean; reason?: string }>({ query: (body) => ({ url: `${B}/system/bot`, method: 'PUT', body }), invalidatesTags: [{ type: TAG, id: 'SYSTEM' }] }),
		runMirror: b.mutation<{ data: { copied: number; problems: string[] } }, void>({ query: () => ({ url: `${B}/system/mirror/run`, method: 'POST' }), invalidatesTags: [TAG] }),
		getMirrorOwners: b.query<{ data: { owners: MirrorOwner[]; people: MirrorOwnerPerson[] } }, void>({ query: () => `${B}/system/mirror/owners`, providesTags: [{ type: TAG, id: 'MIRROR_OWNERS' }] }),
		setMirrorOwner: b.mutation<{ data: { email: string; memberId: string | null; assigned: number; moved: number } }, { email: string; memberId: string | null }>({
			query: (body) => ({ url: `${B}/system/mirror/owners`, method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),

		// ---------------------------------------------------------- reports
		getChatAnalytics: b.query<{ data: unknown }, { kind: 'agents' | 'handled' | 'funnel' | 'products' | 'quality' | 'escalations' | 'broadcasts' } & Range>({
			query: ({ kind, ...p }) => ({ url: `${B}/analytics/${kind}`, params: clean(p) }),
			providesTags: [{ type: TAG, id: 'ANALYTICS' }],
		}),
		getChatUsage: b.query<{ data: unknown }, { kind: 'ai' | 'whatsapp' } & Range>({ query: ({ kind, ...p }) => ({ url: `${B}/usage/${kind}`, params: clean(p) }), providesTags: [{ type: TAG, id: 'USAGE' }] }),

		// ---------------------------------------------------- screen access
		getScreenAccess: b.query<{ data: ScreenAccess }, void>({ query: () => `${B}/screen-access`, providesTags: [{ type: TAG, id: 'SHARES' }] }),
		getShareRoles: b.query<{ data: { id: string; name: string; actions: Action[] }[] }, { departmentId: string; moduleName: string }>({ query: (p) => ({ url: `${B}/screen-access/roles`, params: p }) }),
		shareScreen: b.mutation<unknown, { moduleName: string; departmentId: string; roles: { roleId: string; actions: Action[] }[] }>({
			query: (body) => ({ url: `${B}/screen-access`, method: 'PUT', body }),
			invalidatesTags: [{ type: TAG, id: 'SHARES' }, 'Roles', { type: 'Departments', id: 'ME' }],
		}),
		unshareScreen: b.mutation<unknown, { moduleName: string; departmentId: string }>({
			query: (params) => ({ url: `${B}/screen-access`, method: 'DELETE', params }),
			invalidatesTags: [{ type: TAG, id: 'SHARES' }, 'Roles', { type: 'Departments', id: 'ME' }],
		}),
	}),
});

export const {
	useGetConversationsQuery, useGetConversationOwnersQuery, useGetConversationQuery, useMarkConversationReadMutation, useReplyToConversationMutation, useSendConversationMediaMutation, useRequestLocationMutation,
	useSendTypingMutation, useSetHandoffMutation, useSetConversationOwnerMutation, useSendTemplateToMutation, useStartConversationMutation, useGetStartLeadsQuery, useGetNotesQuery, useAddNoteMutation,
	useTagConversationMutation, useAutoTagMutation, useGetConversationLeadQuery, useGetTeamspaceLeadFormQuery, useSendLeadToTeamspaceMutation, useGetConversationReassignmentsQuery, useRequestReassignmentMutation, useGetReassignmentsQuery,
	useDecideReassignmentMutation, useGetChatAgentsQuery, useSetAwayMutation,
	useGetChatLeadsQuery, useGetDropoffsQuery, useSetChatLeadStatusMutation, useGetChatContactsQuery, useAddChatContactMutation, useImportChatContactsMutation, useUpdateChatContactMutation,
	useSetContactStageMutation, useSetContactOwnerMutation, useDeleteChatContactsMutation, useGetStagesQuery, useSaveStageMutation, useDeleteStageMutation, useGetChatTagsQuery,
	useSaveChatTagMutation, useDeleteChatTagMutation, useLazyGetTagContactsQuery, useGetProductsQuery, useSaveProductMutation, useDeleteProductMutation, useBulkProductsMutation,
	useGetQuickRepliesQuery, useSaveQuickReplyMutation, useDeleteQuickReplyMutation, useGetChatEscalationsQuery, useUpdateEscalationMutation, useRenotifyEscalationMutation,
	useGetWaTemplatesQuery, useCreateWaTemplateMutation, useDeleteWaTemplateMutation, useEditWaTemplateMutation, useGetTemplateDeleteRequestsQuery, useAskToDeleteTemplateMutation, useDecideTemplateDeleteMutation, useGetBroadcastsQuery, useGetBroadcastQuery, useSendBroadcastMutation, useGetWinBackQuery,
	useSaveWinBackMutation, useGetWelcomeTextQuery, useSaveWelcomeTextMutation, useGetBotLessonsQuery, useLearnNowMutation, useSetBotLessonsMutation, useDecideBotReviewMutation, useCheckBotReviewMutation, useDecideLearningConflictsMutation, useUndoBotLessonsMutation, useGetRoutingPeopleQuery, useSetTakesChatsMutation, useGetInstructionsQuery, useSaveDraftInstructionMutation, useRestoreInstructionMutation,
	useDeleteInstructionMutation, useGetKbQuery, useLazyGetKbDocQuery, useUploadKbMutation, useAddKbUrlMutation, useCrawlKbMutation, useSetKbStatusMutation, useDeleteKbMutation,
	useGoLiveMutation, useTestChatMutation, useGetBotsQuery, useCreateBotMutation, useUpdateBotMutation, useMakeDefaultBotMutation, useSetBotChannelsMutation, useDeleteBotMutation, useMasterTestChatMutation, useSetBotScheduleMutation, useGetWorkflowQuery, useSaveWorkflowMutation, useGetAiModelsQuery, useSaveAiModelsMutation, useTryAiModelMutation, useGetKnowledgeQuery, useSaveKnowledgeMutation, useDeleteKnowledgeMutation,
	useAddKnowledgeFileMutation, useAddKnowledgeLinkMutation, useRemoveKnowledgeMediaMutation, useKnowledgeStepMutation, useKnowledgeTestChatMutation, useWriteKnowledgeMutation, useReadKnowledgeFileMutation, useGetRoutingQuery, useSaveRoutingMutation, useGetRulesQuery, useAddRuleMutation, useDeleteRuleMutation, useRunRulesMutation,
	useGetChatSystemQuery, useSetBotDisabledMutation, useRunMirrorMutation, useGetMirrorOwnersQuery, useSetMirrorOwnerMutation, useGetChatAnalyticsQuery, useGetChatUsageQuery, useGetScreenAccessQuery, useLazyGetShareRolesQuery, useShareScreenMutation,
	useUnshareScreenMutation,
} = chatAdminApi;

/** A WhatsApp file from the API (it needs the sign-in header, so it's fetched, not linked). */
export const chatMediaPath = (mediaId: string) => `${B}/media/${encodeURIComponent(mediaId)}`;
