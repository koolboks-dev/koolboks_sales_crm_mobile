import { baseApi } from './baseApi';
import { apiBaseUrl } from '@/utils/apiBase';
import type { Answers, FormField, FormSettings, FormStyle } from '@/utils/forms';
import type { QuestionLook, PublicSurvey, Score, SurveyEnd } from '@/utils/surveySetup';

// Forms (/api/v1/forms): the Forms area's forms (mine, and those shown in my
// departments), a department's Forms tab, their responses and the export. The public link's calls (/api/v1/public/forms) need no sign-in, so
// they're plain fetches below, not part of the signed-in API.

const TAG = 'Forms' as const;
export type FormDepartment = 'SALES' | 'AFTER_SALES' | 'CUSTOMER_SUCCESS' | 'REPOSSESSION';

/** A card on a form's dashboard (components/features/forms/FormDashboard.tsx). */
export type DashboardCardKind = 'kpis' | 'trend' | 'question' | 'latest' | 'bookings' | 'sources' | 'leadStatus';
export interface DashboardCard {
	id: string;
	kind: DashboardCardKind;
	/** The question a 'question' card charts. */
	fieldId?: string;
	title?: string;
	size?: 'half' | 'full';
}
export interface FormDashboard {
	cards: DashboardCard[];
}

export interface CrmForm {
	id: string;
	/** The department it was first made for (null: made in the Forms area). */
	department: FormDepartment | null;
	/** The departments whose Forms tab lists it and its responses. */
	showIn: FormDepartment[];
	/** Its dashboard's cards (null: the default ones). */
	dashboard: FormDashboard | null;
	title: string;
	description: string;
	fields: FormField[];
	style: FormStyle;
	settings: FormSettings;
	acceptingResponses: boolean;
	/** Stops taking responses after this (null: no end). */
	closesAt: string | null;
	/** Taking responses now (accepting and not past closesAt). */
	open: boolean;
	templateId: string | null;
	responseCount?: number;
	lastResponseAt: string | null;
	createdBy: { id: string; name: string | null } | null;
	createdAt: string;
	updatedAt: string;
}

/** Whose responses: a form's, or a survey's of the Survey app (the same shapes, its own address). */
export type ResponsesOf = 'form' | 'survey';
const base = (of: ResponsesOf = 'form') => (of === 'survey' ? '/api/v1/survey-app' : '/api/v1/forms');

export interface FormInput {
	title: string;
	description?: string;
	fields?: FormField[];
	style?: FormStyle;
	settings?: FormSettings;
	acceptingResponses?: boolean;
	closesAt?: string | null;
	showIn?: FormDepartment[];
	dashboard?: FormDashboard | null;
}

export interface FormResponseFile {
	/** A short-lived link (relative ones: prefix with fileUrl). */
	url: string | null;
	name: string;
	type: string;
}

export interface CrmFormResponse {
	id: string;
	formId: string;
	submittedAt: string;
	submitterName: string | null;
	submitterEmail: string | null;
	answers: Answers;
	/** Upload id (the answer of a photo or signature question) → its file. */
	files: Record<string, FormResponseFile>;
	/** A scored survey's. */
	score?: Score | null;
}

export const formsApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		/** A department's Forms tab (department), or the Forms area (no department: mine and my departments'). */
		getForms: build.query<{ data: CrmForm[] }, { department?: FormDepartment; search?: string; status?: 'open' | 'closed' }>({
			query: (params) => ({ url: '/api/v1/forms', params: Object.fromEntries(Object.entries(params).filter(([, v]) => v)) }),
			providesTags: [TAG],
		}),
		/** How many forms show in each of my departments (a department's Forms tab appears when there are some). */
		getFormDepartmentCounts: build.query<{ data: Partial<Record<FormDepartment, number>> }, void>({
			query: () => '/api/v1/forms/department-counts',
			providesTags: [TAG],
		}),
		getForm: build.query<{ data: CrmForm }, string>({
			query: (id) => `/api/v1/forms/${id}`,
			providesTags: (_r, _e, id) => [{ type: TAG, id }],
		}),
		createForm: build.mutation<{ data: CrmForm }, FormInput & { department?: FormDepartment; templateId?: string }>({
			query: (body) => ({ url: '/api/v1/forms', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateForm: build.mutation<{ data: CrmForm }, { id: string } & Partial<FormInput>>({
			query: ({ id, ...body }) => ({ url: `/api/v1/forms/${id}`, method: 'PATCH', body }),
			invalidatesTags: (_r, _e, { id }) => [TAG, { type: TAG, id }],
		}),
		duplicateForm: build.mutation<{ data: CrmForm }, string>({
			query: (id) => ({ url: `/api/v1/forms/${id}/duplicate`, method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		deleteForm: build.mutation<{ data: { id: string } }, string>({
			query: (id) => ({ url: `/api/v1/forms/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		getFormResponses: build.query<{ data: CrmFormResponse[]; pagination: { page: number; limit: number; total: number; totalPages: number } }, { id: string; page?: number; limit?: number; of?: ResponsesOf }>({
			query: ({ id, page = 1, limit = 100, of }) => ({ url: `${base(of)}/${id}/responses`, params: { page, limit } }),
			providesTags: (_r, _e, { id }) => [{ type: TAG, id: `responses-${id}` }],
		}),
		deleteFormResponse: build.mutation<{ data: { id: string } }, { id: string; responseId: string; of?: ResponsesOf }>({
			query: ({ id, responseId, of }) => ({ url: `${base(of)}/${id}/responses/${responseId}`, method: 'DELETE' }),
			invalidatesTags: (_r, _e, { id }) => [TAG, { type: TAG, id: `responses-${id}` }],
		}),
		/** The responses as a file (.xlsx or .csv), for download or Google Sheets. */
		exportFormResponses: build.mutation<Blob, { id: string; format: 'xlsx' | 'csv'; of?: ResponsesOf }>({
			query: ({ id, format, of }) => ({ url: `${base(of)}/${id}/responses/export`, params: { format }, responseHandler: (r: Response) => r.blob(), cache: 'no-cache' }),
		}),
	}),
});

export const {
	useGetFormsQuery,
	useGetFormDepartmentCountsQuery,
	useGetFormQuery,
	useCreateFormMutation,
	useUpdateFormMutation,
	useDuplicateFormMutation,
	useDeleteFormMutation,
	useGetFormResponsesQuery,
	useDeleteFormResponseMutation,
	useExportFormResponsesMutation,
} = formsApi;

// ------------------------------------------------------------------ public

export interface PublicForm {
	id: string;
	title: string;
	description: string;
	/** Empty once the form is closed. */
	fields: FormField[];
	style: FormStyle;
	settings: FormSettings;
	open: boolean;
	/** A survey (the Survey app). */
	survey?: PublicSurvey;
}

export class PublicFormError extends Error {
	status: number;
	errors: { field: string; message: string }[];
	constructor(message: string, status: number, errors: { field: string; message: string }[] = []) {
		super(message);
		this.status = status;
		this.errors = errors;
	}
}

const publicUrl = (path: string) => `${apiBaseUrl().replace(/\/+$/, '')}/api/v1/public/forms/${path}`;
const read = async <T,>(res: Response): Promise<T> => {
	const body = await res.json().catch(() => ({}));
	if (!res.ok) throw new PublicFormError(body?.message || "Something went wrong. Try again.", res.status, body?.errors ?? []);
	return body.data as T;
};

/** What a survey's links go by: the link of its own it was opened by, and who's answering. */
export interface Answerer {
	collector?: string | null;
	pass?: string | null;
	device?: string | null;
	token?: string | null;
	invite?: string | null;
}
export const fetchPublicForm = async (id: string, who: Answerer = {}) => {
	const headers = Object.fromEntries(
		[
			['x-survey-pass', who.pass],
			['x-survey-device', who.device],
			['x-survey-token', who.token],
			['x-survey-invite', who.invite],
		].filter((h): h is [string, string] => Boolean(h[1])),
	);
	return read<PublicForm>(await fetch(publicUrl(`${encodeURIComponent(id)}${who.collector ? `?c=${encodeURIComponent(who.collector)}` : ''}`), { headers, cache: 'no-store' }));
};
/** A survey link with a name of its own (/f/april-survey). */
export const fetchSurveyLink = async (slug: string) => read<{ id: string; collector: string | null }>(await fetch(surveyUrl(`link/${encodeURIComponent(slug)}`), { cache: 'no-store' }));
/** The password of a survey's link: a pass to it. */
export const unlockSurvey = async (id: string, collector: string | null, password: string) =>
	(await read<{ pass: string }>(await fetch(surveyUrl(`${encodeURIComponent(id)}/unlock`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password, ...(collector ? { collector } : {}) }) }))).pass;
/** A pass to a survey for staff, for someone signed in to the CRM. */
export const staffSurveyPass = async (id: string, collector: string, accessToken: string) =>
	(await read<{ pass: string }>(await fetch(`${apiBaseUrl().replace(/\/+$/, '')}/api/v1/survey-app/${encodeURIComponent(id)}/staff-pass`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ collector }) }))).pass;
/** A survey's report shared by a link. */
export interface SharedReport {
	name: string;
	title: string;
	accent: FormStyle['accentColor'];
	summary: boolean;
	individual: boolean;
	fields: FormField[];
	look: Record<string, QuestionLook>;
	total: number;
	rows: { id: string; submittedAt: string | null; answers: Answers }[];
}
export const fetchSharedReport = async (token: string, { key, accessToken }: { key?: string | null; accessToken?: string }) =>
	read<SharedReport>(
		accessToken
			? await fetch(`${apiBaseUrl().replace(/\/+$/, '')}/api/v1/survey-app/shared/${encodeURIComponent(token)}`, { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' })
			: await fetch(surveyUrl(`shared/${encodeURIComponent(token)}`), { headers: key ? { 'x-survey-key': key } : {}, cache: 'no-store' }),
	);
/** A sum to answer before sending. */
export const fetchCaptcha = async (id: string) => read<{ question: string; token: string }>(await fetch(surveyUrl(`${encodeURIComponent(id)}/captcha`), { cache: 'no-store' }));
/** A response by a link of its own. */
export const fetchSharedResponse = async (id: string, key: string) => read<{ title: string; submittedAt: string; fields: FormField[]; answers: Answers }>(await fetch(surveyUrl(`response/${encodeURIComponent(id)}`), { headers: { 'x-survey-key': key }, cache: 'no-store' }));
/** Don't write to them about this survey again. */
export const stopSurveyInvite = async (id: string, invite: string) => read<{ ok: boolean }>(await fetch(surveyUrl(`${encodeURIComponent(id)}/stop`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invite }) }));

/** Counts one visit to a survey (its Summary); never in the way of answering. */
export const countSurveyVisit = (id: string) => {
	fetch(publicUrl(`${encodeURIComponent(id)}/visit`), { method: 'POST' }).catch(() => {});
};

/** A photo or signature for the form, before submitting: its id is the answer. */
export const uploadPublicFormFile = async (id: string, file: Blob, name: string) => {
	const body = new FormData();
	body.append('file', file, name);
	return read<{ id: string; name: string; type: string }>(await fetch(publicUrl(`${encodeURIComponent(id)}/uploads`), { method: 'POST', body }));
};

export const submitPublicForm = async (id: string, body: { answers: Answers; submitterName?: string; submitterEmail?: string; token?: string; vars?: Record<string, string>; language?: string; collector?: string; pass?: string; device?: string; invite?: string; geo?: [number, number]; startedAt?: string; key?: string; captcha?: { token: string; answer: string } }) =>
	read<{ id: string; confirmation: string; end?: SurveyEnd }>(await fetch(publicUrl(`${encodeURIComponent(id)}/responses`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));

function surveyUrl(path: string) {
	return `${apiBaseUrl().replace(/\/+$/, '')}/api/v1/public/surveys/${path}`;
}
/** Save and continue later: keeps their place (and emails the link). */
export const saveSurveyProgress = async (id: string, body: { token?: string; answers: Answers; page: number; email?: string; collector?: string }) =>
	read<{ token: string; emailed: boolean }>(await fetch(surveyUrl(`${encodeURIComponent(id)}/progress`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
export const fetchSurveyProgress = async (id: string, token: string) => read<{ sent: boolean; canEdit: boolean; answers: Answers; page: number }>(await fetch(surveyUrl(`${encodeURIComponent(id)}/progress/${encodeURIComponent(token)}`), { cache: 'no-store' }));
