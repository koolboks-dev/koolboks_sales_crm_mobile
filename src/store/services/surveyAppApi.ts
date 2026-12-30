import type { AppLevel } from '@/components/features/apps/catalog';
import type { FormField, FormSettings, FormStyle } from '@/utils/forms';
import type { Answers } from '@/utils/forms';
import type { Invitee } from '@/utils/surveyPublish';
import type { CrmFormResponse } from './formsApi';
import type { TableFilter, ReportFilter, SetupPart, SurveySetup } from '@/utils/surveySetup';
import { formsApi } from './formsApi';

// The Survey app (API: /api/v1/survey-app). Answering is the Forms public link,
// and the responses come from formsApi (of: 'survey').

export type SurveyStatus = 'draft' | 'published' | 'closed';

export interface Survey {
	id: string;
	title: string;
	description: string;
	fields: FormField[];
	style: FormStyle;
	settings: FormSettings;
	acceptingResponses: boolean;
	closesAt: string | null;
	/** Taking responses now. */
	open: boolean;
	status: SurveyStatus;
	publishedAt: string | null;
	responseCount?: number;
	lastResponseAt: string | null;
	createdBy: { id: string; name: string | null } | null;
	createdAt: string;
	updatedAt: string;
	/** May change, publish and delete it: its maker and the app's admins. */
	canEdit: boolean;
	/** May delete it, and choose who it's shared with. */
	canManage: boolean;
	/** Who else may change it. */
	shared: { id: string; name: string }[];
	/** How the hub's last time went (only for those who may change it). */
	hubLog: Partial<Record<'lead' | 'webhook' | 'notify' | 'ticket' | 'teams' | 'slack' | 'messages', { at: string; ok: boolean; message: string }>>;
	/** The live Google Sheet (only for those who may change it). */
	sheet: { on: false } | { on: true; url: string; by: string; rows: number; at: string | null; error: { message: string; at: string } | null };
	/** How many times its link was opened while it took responses. */
	visits: number;
	setup: SurveySetup;
	/** Only on one survey, not the list. */
	logoUrl?: string | null;
	tags: string[];
	/** Deleted questions, the newest first. */
	trash: FormField[];
}

/** Someone invited to a survey. */
export interface SurveyInvite {
	id: string;
	collector: string;
	channel: 'email' | 'sms' | 'link';
	name: string | null;
	email: string | null;
	phone: string | null;
	status: 'waiting' | 'sending' | 'sent' | 'failed' | 'made' | 'stopped' | 'opened' | 'answered';
	error: string | null;
	sendAt: string;
	sentAt: string | null;
	reminders: number;
	openedAt: string | null;
	answeredAt: string | null;
	responseId: string | null;
	link: string;
}
export type InviteCounts = Record<'all' | 'sent' | 'failed' | 'opened' | 'answered' | 'waiting', number>;

/** A response in the table. */
export interface SurveyRow extends CrmFormResponse {
	/** Partial: saved and not sent yet. */
	status: 'completed' | 'partial' | 'over';
	startedAt: string | null;
	/** How long it took. */
	seconds: number | null;
	link: string;
	tags: string[];
	note: string;
	ip: string | null;
	browser: string | null;
	place: [number, number] | null;
	language: string | null;
	editedBy: { name: string; at: string } | null;
	/** In the trash. */
	deletedAt?: string;
	deletedBy?: string | null;
	/** A link that shows it, when the survey gives them. */
	shareUrl?: string | null;
}
type Paged<T> = { data: T[]; pagination: { page: number; limit: number; total: number; totalPages: number } };

/** A theme of one's own. */
export interface SurveyTheme {
	id: string;
	name: string;
	style: FormStyle;
	createdBy: string | null;
}

export interface SurveyInput {
	title: string;
	description?: string;
	fields?: FormField[];
	style?: FormStyle;
	settings?: FormSettings;
	templateId?: string;
}

const B = '/api/v1/survey-app';
// Forms' tag, so deleting a response (formsApi) refreshes these too.
const LIST = { type: 'Forms' as const, id: 'survey-list' };
const one = (id: string) => ({ type: 'Forms' as const, id: `survey-${id}` });
const THEMES = { type: 'Forms' as const, id: 'survey-themes' };
const responsesOf = (id: string) => ({ type: 'Forms' as const, id: `responses-${id}` });
const invitesOf = (id: string) => ({ type: 'Forms' as const, id: `invites-${id}` });
type Made = { data: Survey };

export const surveyAppApi = formsApi.injectEndpoints({
	endpoints: (b) => ({
		getSurveyList: b.query<{ data: Survey[]; counts: Record<SurveyStatus | 'all', number>; level: AppLevel }, void>({ query: () => B, providesTags: [LIST] }),
		getAppSurvey: b.query<Made, string>({ query: (id) => `${B}/${id}`, providesTags: (_r, _e, id) => [one(id)] }),
		createAppSurvey: b.mutation<Made, SurveyInput>({ query: (body) => ({ url: B, method: 'POST', body }), invalidatesTags: [LIST] }),
		surveyFromText: b.mutation<Made, { title?: string; text: string }>({ query: (body) => ({ url: `${B}/from-text`, method: 'POST', body }), invalidatesTags: [LIST] }),
		surveyFromFile: b.mutation<Made, File>({
			query: (file) => {
				const body = new FormData();
				body.append('file', file, file.name);
				return { url: `${B}/from-file`, method: 'POST', body };
			},
			invalidatesTags: [LIST],
		}),
		surveyFromAi: b.mutation<Made, { goal: string; who?: string; size: string; tone: string }>({ query: (body) => ({ url: `${B}/from-ai`, method: 'POST', body }), invalidatesTags: [LIST] }),
		getSurveySummary: b.query<{ data: { survey: Survey; perDay: { date: string; n: number }[]; byCollector: Record<string, number>; today: number } }, string>({ query: (id) => `${B}/${id}/summary`, providesTags: (_r, _e, id) => [one(id)] }),
		getSurveyInvites: b.query<{ data: SurveyInvite[]; counts: InviteCounts; sms: boolean; pagination: { page: number; limit: number; total: number; totalPages: number } }, { id: string; collector: string; status: string; page: number; limit?: number }>({ query: ({ id, ...params }) => ({ url: `${B}/${id}/invites`, params }), providesTags: (_r, _e, { id }) => [invitesOf(id)] }),
		addSurveyInvites: b.mutation<{ data: { added: number; skipped: { who: string; why: string }[] } }, { id: string; collector: string; channel: 'email' | 'sms' | 'link'; people: Invitee[]; at?: string | null }>({ query: ({ id, ...body }) => ({ url: `${B}/${id}/invites`, method: 'POST', body }), invalidatesTags: (_r, _e, { id }) => [invitesOf(id)] }),
		remindSurveyInvites: b.mutation<{ data: { reminded: number } }, { id: string; collector: string }>({ query: ({ id, ...body }) => ({ url: `${B}/${id}/invites/remind`, method: 'POST', body }), invalidatesTags: (_r, _e, { id }) => [invitesOf(id)] }),
		removeSurveyInvite: b.mutation<{ data: { id: string } }, { id: string; inviteId: string }>({ query: ({ id, inviteId }) => ({ url: `${B}/${id}/invites/${inviteId}`, method: 'DELETE' }), invalidatesTags: (_r, _e, { id }) => [invitesOf(id)] }),
		getSurveyDepartments: b.query<{ data: { id: string; name: string }[] }, void>({ query: () => `${B}/departments` }),
		tagSurvey: b.mutation<Made, { id: string; tags: string[] }>({ query: ({ id, tags }) => ({ url: `${B}/${id}/tags`, method: 'PUT', body: { tags } }), invalidatesTags: (_r, _e, { id }) => [LIST, one(id)] }),
		transferSurvey: b.mutation<Made, { id: string; member: string }>({ query: ({ id, member }) => ({ url: `${B}/${id}/transfer`, method: 'POST', body: { member } }), invalidatesTags: (_r, _e, { id }) => [LIST, one(id)] }),
		sendSurveyCopy: b.mutation<{ data: { sent: number } }, { id: string; people: string[] }>({ query: ({ id, people }) => ({ url: `${B}/${id}/send-copy`, method: 'POST', body: { people } }), invalidatesTags: [LIST] }),
		getSurveyThemes: b.query<{ data: SurveyTheme[] }, void>({ query: () => `${B}/themes`, providesTags: [THEMES] }),
		saveSurveyTheme: b.mutation<{ data: SurveyTheme }, { id?: string; name: string; style: FormStyle }>({ query: (body) => ({ url: `${B}/themes`, method: 'POST', body }), invalidatesTags: [THEMES] }),
		deleteSurveyTheme: b.mutation<{ data: { id: string } }, string>({ query: (id) => ({ url: `${B}/themes/${id}`, method: 'DELETE' }), invalidatesTags: [THEMES] }),
		startSurveySheet: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/${id}/sheet`, method: 'POST' }), invalidatesTags: (_r, _e, id) => [one(id)] }),
		syncSurveySheet: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/${id}/sheet/sync`, method: 'POST' }), invalidatesTags: (_r, _e, id) => [one(id)] }),
		stopSurveySheet: b.mutation<unknown, string>({ query: (id) => ({ url: `${B}/${id}/sheet`, method: 'DELETE' }), invalidatesTags: (_r, _e, id) => [one(id)] }),
		getSurveyStats: b.query<{ data: { visits: number; total: number; completed: number; partial: number; seconds: number | null } }, string>({ query: (id) => `${B}/${id}/stats`, providesTags: (_r, _e, id) => [responsesOf(id)] }),
		tellSurveyShare: b.mutation<{ data: { sent: number } }, { id: string; shareId: string }>({ query: ({ id, shareId }) => ({ url: `${B}/${id}/shares/${shareId}/tell`, method: 'POST' }) }),
		sendSurveySchedule: b.mutation<{ data: { sent: number } }, { id: string; scheduleId: string }>({ query: ({ id, scheduleId }) => ({ url: `${B}/${id}/schedules/${scheduleId}/send`, method: 'POST' }) }),
		getSurveyTable: b.query<Paged<SurveyRow> & { tags: string[] }, { id: string; filter: TableFilter; page: number; limit: number; sort: 'newest' | 'oldest' }>({ query: ({ id, ...body }) => ({ url: `${B}/${id}/table`, method: 'POST', body }), keepUnusedDataFor: 30, providesTags: (_r, _e, { id }) => [responsesOf(id)] }),
		markSurveyResponses: b.mutation<{ data: { changed: number } }, { id: string; ids: string[]; tags?: string[]; addTag?: string; note?: string }>({ query: ({ id, ...body }) => ({ url: `${B}/${id}/responses`, method: 'PATCH', body }), invalidatesTags: (_r, _e, { id }) => [responsesOf(id)] }),
		editSurveyResponse: b.mutation<{ data: { id: string } }, { id: string; responseId: string; answers: Answers }>({ query: ({ id, responseId, answers }) => ({ url: `${B}/${id}/responses/${responseId}`, method: 'PUT', body: { answers } }), invalidatesTags: (_r, _e, { id }) => [responsesOf(id)] }),
		trashSurveyResponses: b.mutation<{ data: { trashed: number } }, { id: string; ids: string[] }>({ query: ({ id, ids }) => ({ url: `${B}/${id}/responses/trash`, method: 'POST', body: { ids } }), invalidatesTags: (_r, _e, { id }) => [LIST, one(id), responsesOf(id)] }),
		getSurveyTrash: b.query<Paged<SurveyRow>, { id: string; page: number; limit: number }>({ query: ({ id, ...params }) => ({ url: `${B}/${id}/trash`, params }), providesTags: (_r, _e, { id }) => [responsesOf(id)] }),
		restoreSurveyResponses: b.mutation<{ data: { restored: number } }, { id: string; ids: string[] }>({ query: ({ id, ids }) => ({ url: `${B}/${id}/trash/restore`, method: 'POST', body: { ids } }), invalidatesTags: (_r, _e, { id }) => [LIST, one(id), responsesOf(id)] }),
		emptySurveyTrash: b.mutation<{ data: { deleted: number } }, { id: string; ids?: string[] }>({ query: ({ id, ids }) => ({ url: `${B}/${id}/trash`, method: 'DELETE', body: ids ? { ids } : {} }), invalidatesTags: (_r, _e, { id }) => [responsesOf(id)] }),
		exportSurveyResponses: b.mutation<Blob, { id: string; format: 'xlsx' | 'csv'; filter?: TableFilter; ids?: string[] }>({ query: ({ id, ...body }) => ({ url: `${B}/${id}/responses/export`, method: 'POST', body, responseHandler: (r: Response) => r.blob(), cache: 'no-cache' }) }),
		/** The responses as a PDF: the columns shown, locked with a password when one's given. */
		surveyResponsesPdf: b.mutation<Blob, { id: string; filter?: TableFilter; ids?: string[]; columns: string[]; layout: 'table' | 'each'; orientation: 'portrait' | 'landscape'; paper: 'A4' | 'A3' | 'letter' | 'legal'; sort: 'newest' | 'oldest'; from?: number; to?: number; lock?: string }>({
			query: ({ id, ...body }) => ({ url: `${B}/${id}/responses/pdf`, method: 'POST', body, responseHandler: async (r: Response) => (r.ok ? r.blob() : r.json()), cache: 'no-cache' }),
		}),
		surveyDocumentPdf: b.mutation<Blob, { id: string; responseId: string; documentId: string }>({
			query: ({ id, responseId, documentId }) => ({ url: `${B}/${id}/responses/${responseId}/document/${documentId}/pdf`, responseHandler: async (r: Response) => (r.ok ? r.blob() : r.json()), cache: 'no-cache' }),
		}),
		/** Where my emails can come from. */
		getSurveySenders: b.query<{ data: { usual: string; domains: string[]; mine: string | null; own: boolean; any: boolean } }, void>({ query: () => `${B}/senders` }),
		readSurveyText: b.mutation<{ data: { fields: FormField[] } }, string>({ query: (text) => ({ url: `${B}/read-text`, method: 'POST', body: { text } }) }),
		saveSurveySetup: b.mutation<Made, { id: string; part: SetupPart; value: unknown }>({ query: ({ id, part, value }) => ({ url: `${B}/${id}/setup/${part}`, method: 'PUT', body: value as Record<string, unknown> }), invalidatesTags: (_r, _e, { id }) => [LIST, one(id)] }),
		getSurveyPeople: b.query<{ data: { id: string; name: string; email: string }[] }, 'all' | 'survey'>({ query: (who) => ({ url: `${B}/people`, params: { who } }) }),
		/** null: the person may not add leads. */
		getSurveyLeadDepartments: b.query<{ data: { id: string; name: string }[] | null }, void>({ query: () => `${B}/lead-departments` }),
		shareSurvey: b.mutation<Made, { id: string; people: string[] }>({ query: ({ id, people }) => ({ url: `${B}/${id}/shared`, method: 'PUT', body: { people } }), invalidatesTags: (_r, _e, { id }) => [LIST, one(id)] }),
		addSurveyPicture: b.mutation<{ data: { id: string } }, { id: string; file: File }>({
			query: ({ id, file }) => {
				const body = new FormData();
				body.append('file', file, file.name);
				return { url: `${B}/${id}/pictures`, method: 'POST', body };
			},
		}),
		testSurveyWebhook: b.mutation<{ data: { ok: boolean } }, { id: string; url: string; secret?: string }>({ query: ({ id, ...body }) => ({ url: `${B}/${id}/hub/test`, method: 'POST', body }) }),
		getSurveyReport: b.query<{ total: number; data: { id: string; submittedAt: string; submitterEmail: string | null; answers: Answers }[] }, { id: string; filter: ReportFilter }>({ query: ({ id, filter }) => ({ url: `${B}/${id}/report`, method: 'POST', body: filter }), keepUnusedDataFor: 0, providesTags: (_r, _e, { id }) => [{ type: 'Forms' as const, id: `responses-${id}` }] }),
		translateSurvey: b.mutation<Made, { id: string; language: string }>({ query: ({ id, language }) => ({ url: `${B}/${id}/translate`, method: 'POST', body: { language } }), invalidatesTags: (_r, _e, { id }) => [one(id)] }),
		translateSurveyResponse: b.mutation<{ data: Record<string, string> }, { id: string; responseId: string; language: string }>({ query: ({ id, responseId, language }) => ({ url: `${B}/${id}/responses/${responseId}/translate`, method: 'POST', body: { language } }) }),
		saveSurveyLogo: b.mutation<Made, { id: string; file: File | null }>({
			query: ({ id, file }) => {
				if (!file) return { url: `${B}/${id}/logo`, method: 'DELETE' };
				const body = new FormData();
				body.append('file', file, file.name);
				return { url: `${B}/${id}/logo`, method: 'POST', body };
			},
			invalidatesTags: (_r, _e, { id }) => [one(id)],
		}),
		copyAppSurvey: b.mutation<Made, string>({ query: (id) => ({ url: `${B}/${id}/copy`, method: 'POST' }), invalidatesTags: [LIST] }),
		updateAppSurvey: b.mutation<Made, { id: string; closesAt?: string | null; trash?: FormField[] } & Partial<SurveyInput>>({ query: ({ id, ...body }) => ({ url: `${B}/${id}`, method: 'PATCH', body }), invalidatesTags: (_r, _e, { id }) => [LIST, one(id)] }),
		publishAppSurvey: b.mutation<Made, { id: string; on: boolean }>({ query: ({ id, on }) => ({ url: `${B}/${id}/${on ? 'publish' : 'close'}`, method: 'POST' }), invalidatesTags: (_r, _e, { id }) => [LIST, one(id)] }),
		// Its own page isn't asked for again: it's gone.
		deleteAppSurvey: b.mutation<{ data: { id: string } }, string>({ query: (id) => ({ url: `${B}/${id}`, method: 'DELETE' }), invalidatesTags: [LIST] }),
	}),
});

export const {
	useGetSurveyListQuery,
	useGetAppSurveyQuery,
	useCreateAppSurveyMutation,
	useSurveyFromTextMutation,
	useSurveyFromFileMutation,
	useSurveyFromAiMutation,
	useGetSurveySummaryQuery,
	useGetSurveyInvitesQuery,
	useLazyGetSurveyInvitesQuery,
	useAddSurveyInvitesMutation,
	useRemindSurveyInvitesMutation,
	useRemoveSurveyInviteMutation,
	useGetSurveyDepartmentsQuery,
	useTagSurveyMutation,
	useTransferSurveyMutation,
	useSendSurveyCopyMutation,
	useGetSurveyThemesQuery,
	useSaveSurveyThemeMutation,
	useDeleteSurveyThemeMutation,
	useStartSurveySheetMutation,
	useSyncSurveySheetMutation,
	useStopSurveySheetMutation,
	useGetSurveyStatsQuery,
	useTellSurveyShareMutation,
	useSendSurveyScheduleMutation,
	useGetSurveyTableQuery,
	useLazyGetSurveyTableQuery,
	useMarkSurveyResponsesMutation,
	useEditSurveyResponseMutation,
	useTrashSurveyResponsesMutation,
	useGetSurveyTrashQuery,
	useRestoreSurveyResponsesMutation,
	useEmptySurveyTrashMutation,
	useExportSurveyResponsesMutation,
	useSurveyResponsesPdfMutation,
	useSurveyDocumentPdfMutation,
	useGetSurveySendersQuery,
	useReadSurveyTextMutation,
	useSaveSurveySetupMutation,
	useGetSurveyPeopleQuery,
	useGetSurveyLeadDepartmentsQuery,
	useShareSurveyMutation,
	useAddSurveyPictureMutation,
	useTestSurveyWebhookMutation,
	useGetSurveyReportQuery,
	useTranslateSurveyMutation,
	useTranslateSurveyResponseMutation,
	useSaveSurveyLogoMutation,
	useCopyAppSurveyMutation,
	useUpdateAppSurveyMutation,
	usePublishAppSurveyMutation,
	useDeleteAppSurveyMutation,
} = surveyAppApi;
