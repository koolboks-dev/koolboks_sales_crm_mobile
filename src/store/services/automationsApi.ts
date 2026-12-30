import { baseApi } from './baseApi';

// Automations (our own Zapier), /api/v1/automations on the API
// (src/modules/automations). For now: App connections, starting with
// Facebook Lead Ads (connect through Facebook's own login page, like Zapier).

const TAG = 'AutomationConnections' as const;
const MCP = 'McpServers' as const;
const SDK = 'SdkCredentials' as const;
const SETTINGS = 'AutomationSettings' as const;

/** A connected account. The token stays on the API; nothing secret comes here. */
/** One field of a trigger's test record: {{1.key}} in later steps. */
export interface SampleField {
	key: string;
	label: string;
	value: string;
}

/** A trigger's test record (Zapier's "Lead A"): a recent real item and its fields. */
export interface TriggerSample {
	id: string;
	label: string;
	receivedAt?: string;
	fields: SampleField[];
	data: Record<string, string>;
}

/** A saved Zap. Only Zaps that are on run. */
/** One thing an AI agent did while building a Next Gen Zap over MCP. */
export interface AgentLogEntry {
	at: string;
	kind: 'find' | 'build' | 'publish' | 'save' | 'backfill' | string;
	by: string;
	text: string;
}

export interface SavedZap {
	id: string;
	name: string;
	status: 'on' | 'off';
	/** "zap": made in the Zap editor; "next_gen": built by an AI agent over MCP (Next Gen Zaps). */
	kind?: 'zap' | 'next_gen';
	agentLog?: AgentLogEntry[];
	/** How many times it has run (Zap history); only in the lists. */
	runs?: number;
	steps: { kind: 'trigger' | 'action'; appId: string | null; eventId: string | null; accountId: string | null; config: Record<string, string> }[];
	triggerApp: string | null;
	triggerEvent: string | null;
	ownerId: string | null;
	ownerName: string | null;
	publishedAt: string | null;
	/** When it last ran (Zap history); only in the Zaps list. */
	lastRunAt?: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface SaveZapBody {
	id?: string;
	name: string;
	status: 'on' | 'off';
	steps: { kind: string; appId?: string; eventId?: string; accountId?: string; config: Record<string, string> }[];
}

/** A Facebook Page the connected account manages. */
export interface MetaPage {
	id: string;
	name: string;
}

/** One of a Page's lead forms. */
export interface MetaLeadForm {
	id: string;
	name: string;
	status: string | null;
	createdAt: string | null;
}

export interface AutomationConnection {
	id: string;
	app: string;
	accountId: string;
	accountName: string | null;
	email: string | null;
	label: string | null;
	kind: string | null;
	scopes: string[];
	details: { pages?: { id: string; name: string }[]; missing?: string[] };
	status: 'ok' | 'expired' | 'error';
	expiresAt: string | null;
	connectedByName: string | null;
	createdAt: string;
	updatedAt: string;
	zapCount: number;
}

/** Which model answers chatbots (Groq for now, Claude later). Never the key. */
export interface ChatbotConfig {
	configured: boolean;
	provider: 'groq' | 'anthropic';
	model: string;
	label: string;
}
/** A Zap's AI step (AI by Koolboks), run on Groq by the API. */
export type AiStepAction = 'write' | 'summarize' | 'classify' | 'extract';
export interface AiStepResult {
	output: Record<string, string>;
	model: string;
}
/** KoolPilot (Next Gen Zaps): what it's told and what it answers. */
export interface KoolpilotStep {
	kind: string;
	appId?: string;
	eventId?: string;
	title?: string;
	description?: string;
	config?: Record<string, string>;
	/** kind 'paths': each path's name, rule (or fallback) and steps. */
	paths?: { name: string; fallback?: boolean; rule?: { field: string; operator: string; value: string }; steps: KoolpilotStep[] }[];
}
export interface KoolpilotCatalogEvent {
	id: string;
	label: string;
	fields?: string[];
	/** A dropdown field's allowed values. */
	choices?: Record<string, string[]>;
}
export interface KoolpilotCatalogApp {
	id: string;
	name: string;
	triggers: KoolpilotCatalogEvent[];
	actions: KoolpilotCatalogEvent[];
}
export interface KoolpilotAnswer {
	reply: string;
	name: string | null;
	steps: KoolpilotStep[] | null;
	model: string;
}
export interface ChatMessage {
	role: 'user' | 'assistant';
	content: string;
}

/** A skill an MCP server can offer (API mcpTools.js). */
export interface McpTool {
	name: string;
	app: string;
	title: string;
	description: string;
	/** It changes the CRM (hidden on read-only servers). */
	write: boolean;
}
/** An MCP server. Its URL's secret is only ever in the create/rotate answer. */
export type McpMode = 'agentic' | 'read_only';

export interface McpServer {
	id: string;
	name: string;
	isDefault: boolean;
	/** agentic: its skills may make changes; read_only: the skills that change the CRM are hidden. */
	mode: McpMode;
	/** Every skill, including ones added later. */
	allSkills: boolean;
	skills: string[];
	apps: number;
	secretHint: string;
	clients: { name: string; version?: string; lastSeenAt?: string }[];
	ownerId: string;
	ownerName: string | null;
	lastUsedAt: string | null;
	createdAt: string;
	updatedAt: string;
}
export interface SdkCredential {
	id: string;
	name: string;
	clientId: string;
	secretHint: string;
	status: 'active' | 'pending';
	ownerId: string;
	ownerName: string | null;
	approvedByName: string | null;
	lastUsedAt: string | null;
	createdAt: string;
}

export type ZapRunStatus = 'success' | 'error' | 'held' | 'filtered' | 'scheduled' | 'running' | 'stopped';
/** One run of a Zap (Zap history). */
export interface ZapRun {
	id: string;
	zapId: string;
	zapName: string;
	folder: string | null;
	apps: string[];
	status: ZapRunStatus;
	tasks: number;
	summary: string | null;
	error: string | null;
	ownerId: string | null;
	ownerName: string | null;
	startedAt: string;
	finishedAt: string | null;
	replayOf: string | null;
}
export interface ZapRunsArgs {
	from: string;
	to: string;
	q?: string;
	status?: ZapRunStatus;
	zap?: string;
	app?: string;
	folder?: string;
	page?: number;
	limit?: number;
}
export interface ZapRunsResult {
	data: ZapRun[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
	counts: Partial<Record<ZapRunStatus, number>>;
	facets: { zaps: { id: string; name: string }[]; apps: string[]; folders: string[] };
}
export interface TaskUsage {
	tasks: number;
	runs: number;
	byDay: { day: string; tasks: number; runs: number }[];
	byZap: { zapId: string; zapName: string; tasks: number; runs: number }[];
}
export type NotifyWho = 'owner' | 'super_admins' | 'off';
export interface AutomationSettings {
	autoreplay: boolean;
	notifyErrors: NotifyWho;
	notifyHeld: NotifyWho;
	updatedByName: string | null;
	updatedAt: string | null;
}

export const automationsApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG, MCP, SDK, SETTINGS, 'Zaps'] }).injectEndpoints({
	endpoints: (build) => ({
		getAutomationConnections: build.query<{ data: AutomationConnection[]; meta: { metaConfigured: boolean; zohoConfigured?: boolean } }, string | void>({
			query: (app) => ({ url: '/api/v1/automations/connections', params: app ? { app } : undefined }),
			providesTags: [TAG],
		}),
		/** Saved Zaps; publishing saves the editor's Zap here (on), and it runs. */
		getZaps: build.query<{ data: SavedZap[] }, { kind?: 'zap' | 'next_gen' } | void>({
			query: (a) => ({ url: '/api/v1/automations/zaps', params: a && a.kind ? { kind: a.kind } : undefined }),
			providesTags: ['Zaps'],
		}),
		getZap: build.query<{ data: SavedZap }, string>({
			query: (id) => ({ url: `/api/v1/automations/zaps/${id}` }),
			providesTags: ['Zaps'],
		}),
		deleteZap: build.mutation<{ data: { removed: boolean } }, string>({
			query: (id) => ({ url: `/api/v1/automations/zaps/${id}`, method: 'DELETE' }),
			invalidatesTags: ['Zaps'],
		}),
		saveZap: build.mutation<{ data: SavedZap }, SaveZapBody>({
			query: ({ id, ...body }) => ({ url: id ? `/api/v1/automations/zaps/${id}` : '/api/v1/automations/zaps', method: id ? 'PUT' : 'POST', body }),
			invalidatesTags: ['Zaps'],
		}),
		setZapStatus: build.mutation<{ data: SavedZap }, { id: string; status: 'on' | 'off' }>({
			query: ({ id, status }) => ({ url: `/api/v1/automations/zaps/${id}/status`, method: 'PATCH', body: { status } }),
			invalidatesTags: ['Zaps'],
		}),
		/** "Send earlier leads": run a published Zap on the leads its Page sent before it was on (each once). */
		runZapOnEarlierLeads: build.mutation<{ data: { leads: number; ran: number; alreadyRan: number; errors: number } }, string>({
			query: (id) => ({ url: `/api/v1/automations/zaps/${id}/run-earlier-leads`, method: 'POST' }),
		}),
		/** Facebook Lead Ads → New Lead's Test step: up to 3 recent leads of the Page (and form). */
		getMetaLeadSamples: build.query<{ data: TriggerSample[] }, { page: string; form?: string }>({
			query: (params) => ({ url: '/api/v1/automations/triggers/meta-lead-ads/new-lead/samples', params }),
		}),
		/** The surveys a Zap can start with (people with the Survey app). */
		getAutomationSurveys: build.query<{ data: { id: string; name: string }[] }, void>({ query: () => '/api/v1/automations/surveys' }),
		/** Survey → New Response → Test: its last responses. */
		getSurveySamples: build.query<{ data: TriggerSample[] }, string>({ query: (survey) => ({ url: '/api/v1/automations/triggers/survey/new-response/samples', params: { survey } }), keepUnusedDataFor: 0 }),
		/** HubSpot: a private app's token, checked with HubSpot; never shown again. */
		connectHubspot: build.mutation<{ data: { id: string; name: string } }, string>({ query: (token) => ({ url: '/api/v1/automations/connections/hubspot', method: 'POST', body: { token } }) }),
		/** An action's Test step: runs it for real with the trigger's test record. */
		testZapAction: build.mutation<{ data: { id?: string; created?: boolean; summary: string } }, { appId: string; eventId: string; accountId?: string; config: Record<string, string>; data: Record<string, string>; fields: SampleField[] }>({
			query: (body) => ({ url: '/api/v1/automations/actions/test', method: 'POST', body }),
		}),
		/** The connected Facebook account's Pages (the Zap editor's Page list), read live from Facebook. */
		getMetaPages: build.query<{ data: MetaPage[] }, string>({
			query: (accountId) => ({ url: `/api/v1/automations/connections/${accountId}/meta/pages` }),
			keepUnusedDataFor: 300,
		}),
		/** A Page's lead forms (the Form list), newest first. */
		getMetaForms: build.query<{ data: MetaLeadForm[] }, { accountId: string; pageId: string }>({
			query: ({ accountId, pageId }) => ({ url: `/api/v1/automations/connections/${accountId}/meta/pages/${pageId}/forms` }),
			keepUnusedDataFor: 300,
		}),
		/** Facebook's login link for connecting a Facebook Lead Ads account. */
		startMetaConnect: build.mutation<{ data: { url: string } }, void>({
			query: () => ({ url: '/api/v1/automations/connections/meta/start', method: 'POST' }),
		}),
		/** Zoho's sign-in link for connecting a Zoho CRM account (its own region). */
		startZohoConnect: build.mutation<{ data: { url: string } }, void>({
			query: () => ({ url: '/api/v1/automations/connections/zoho/start', method: 'POST' }),
		}),
		getChatbotConfig: build.query<{ data: ChatbotConfig }, void>({
			query: () => ({ url: '/api/v1/automations/chatbots/config' }),
		}),
		/** The chatbot's next reply to a test conversation. */
		chatbotReply: build.mutation<{ data: { reply: string; model: string } }, { name: string; instructions: string; messages: ChatMessage[] }>({
			query: (body) => ({ url: '/api/v1/automations/chatbots/reply', method: 'POST', body }),
		}),
		/** Which model runs AI steps (Groq). Never the key. */
		getAiStepConfig: build.query<{ data: ChatbotConfig }, void>({
			query: () => ({ url: '/api/v1/automations/ai/config' }),
		}),
		/** Runs one AI step for real (the editor's Test). */
		runAiStep: build.mutation<{ data: AiStepResult }, { action: AiStepAction; fields: Record<string, string> }>({
			query: (body) => ({ url: '/api/v1/automations/ai/run', method: 'POST', body }),
		}),
		getKoolpilotConfig: build.query<{ data: ChatbotConfig }, void>({
			query: () => ({ url: '/api/v1/automations/koolpilot/config' }),
		}),
		/** KoolPilot's answer (on Groq), with the whole new workflow when it changed it. */
		koolpilotChat: build.mutation<{ data: KoolpilotAnswer }, { name: string; steps: KoolpilotStep[]; catalog: KoolpilotCatalogApp[]; messages: ChatMessage[] }>({
			query: (body) => ({ url: '/api/v1/automations/koolpilot/chat', method: 'POST', body }),
		}),
		getMcpTools: build.query<{ data: McpTool[] }, void>({
			query: () => ({ url: '/api/v1/automations/mcp/tools' }),
		}),
		getMcpServers: build.query<{ data: McpServer[] }, void>({
			query: () => ({ url: '/api/v1/automations/mcp/servers' }),
			providesTags: [MCP],
		}),
		/** A new server and its URL: shown once. */
		createMcpServer: build.mutation<{ data: { server: McpServer; url: string } }, { name: string; skills?: string[]; allSkills?: boolean; mode?: McpMode }>({
			query: (body) => ({ url: '/api/v1/automations/mcp/servers', method: 'POST', body }),
			invalidatesTags: [MCP],
		}),
		updateMcpServer: build.mutation<{ data: McpServer }, { id: string; name?: string; skills?: string[]; allSkills?: boolean; mode?: McpMode; isDefault?: true }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/automations/mcp/servers/${id}`, method: 'PATCH', body }),
			invalidatesTags: [MCP],
		}),
		/** A new URL; the old one stops working. */
		rotateMcpServer: build.mutation<{ data: { server: McpServer; url: string } }, string>({
			query: (id) => ({ url: `/api/v1/automations/mcp/servers/${id}/rotate`, method: 'POST' }),
			invalidatesTags: [MCP],
		}),
		deleteMcpServer: build.mutation<{ data: { removed: boolean } }, string>({
			query: (id) => ({ url: `/api/v1/automations/mcp/servers/${id}`, method: 'DELETE' }),
			invalidatesTags: [MCP],
		}),
		getSdkCredentials: build.query<{ data: SdkCredential[] }, 'active' | 'pending' | void>({
			query: (status) => ({ url: '/api/v1/automations/sdk-credentials', params: status ? { status } : undefined }),
			providesTags: [SDK],
		}),
		/** A new credential: its secret is shown once. */
		createSdkCredential: build.mutation<{ data: { credential: SdkCredential; clientSecret: string; mcpUrl: string } }, { name: string }>({
			query: (body) => ({ url: '/api/v1/automations/sdk-credentials', method: 'POST', body }),
			invalidatesTags: [SDK],
		}),
		approveSdkCredential: build.mutation<{ data: SdkCredential }, string>({
			query: (id) => ({ url: `/api/v1/automations/sdk-credentials/${id}/approve`, method: 'POST' }),
			invalidatesTags: [SDK],
		}),
		deleteSdkCredential: build.mutation<{ data: { removed: boolean } }, string>({
			query: (id) => ({ url: `/api/v1/automations/sdk-credentials/${id}`, method: 'DELETE' }),
			invalidatesTags: [SDK],
		}),
		getZapRuns: build.query<ZapRunsResult, ZapRunsArgs>({
			query: (params) => ({ url: '/api/v1/automations/zap-runs', params }),
		}),
		getTaskUsage: build.query<{ data: TaskUsage }, Pick<ZapRunsArgs, 'from' | 'to' | 'zap' | 'app' | 'folder'>>({
			query: (params) => ({ url: '/api/v1/automations/zap-runs/usage', params }),
		}),
		getAutomationSettings: build.query<{ data: AutomationSettings }, void>({
			query: () => ({ url: '/api/v1/automations/settings' }),
			providesTags: [SETTINGS],
		}),
		saveAutomationSettings: build.mutation<{ data: AutomationSettings }, Partial<Pick<AutomationSettings, 'autoreplay' | 'notifyErrors' | 'notifyHeld'>>>({
			query: (body) => ({ url: '/api/v1/automations/settings', method: 'PATCH', body }),
			invalidatesTags: [SETTINGS],
		}),
		removeAutomationConnection: build.mutation<{ data: { removed: boolean } }, string>({
			query: (id) => ({ url: `/api/v1/automations/connections/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const { useGetAutomationConnectionsQuery, useGetMetaPagesQuery, useGetMetaFormsQuery, useGetZapsQuery, useGetZapQuery, useDeleteZapMutation, useSaveZapMutation, useSetZapStatusMutation, useRunZapOnEarlierLeadsMutation, useGetMetaLeadSamplesQuery, useLazyGetMetaLeadSamplesQuery, useTestZapActionMutation, useGetAutomationSurveysQuery, useGetSurveySamplesQuery, useLazyGetSurveySamplesQuery, useConnectHubspotMutation, useStartMetaConnectMutation, useStartZohoConnectMutation, useRemoveAutomationConnectionMutation, useGetChatbotConfigQuery, useChatbotReplyMutation, useGetAiStepConfigQuery, useRunAiStepMutation, useGetKoolpilotConfigQuery, useKoolpilotChatMutation,
	useGetMcpToolsQuery, useGetMcpServersQuery, useCreateMcpServerMutation, useUpdateMcpServerMutation, useRotateMcpServerMutation, useDeleteMcpServerMutation,
	useGetSdkCredentialsQuery, useCreateSdkCredentialMutation, useApproveSdkCredentialMutation, useDeleteSdkCredentialMutation,
	useGetZapRunsQuery, useGetTaskUsageQuery, useGetAutomationSettingsQuery, useSaveAutomationSettingsMutation } = automationsApi;
