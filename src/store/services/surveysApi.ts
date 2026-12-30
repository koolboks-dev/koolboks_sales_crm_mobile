import { baseApi } from './baseApi';

// Staff feedback surveys (API: /api/v1/surveys). Managers build and read them
// (permission "Surveys"); everyone answers the ones meant for them. Anonymous
// surveys never return who answered: the API doesn't store it.

export type QuestionType = 'single' | 'multiple' | 'rating' | 'short_text' | 'long_text' | 'yes_no';
export type SurveyStatus = 'draft' | 'published' | 'closed';
export type SurveyTrigger = 'on_open' | 'after_task' | 'manual';

export interface SurveyQuestion {
	id?: string;
	type: QuestionType;
	prompt: string;
	help?: string | null;
	required?: boolean;
	options?: string[];
	scaleMax?: number;
}

export interface Survey {
	id: string;
	title: string;
	description: string | null;
	status: SurveyStatus;
	anonymous: boolean;
	collectDepartment: boolean;
	collectRole: boolean;
	audience: { departments: string[]; roleIds: string[] };
	trigger: SurveyTrigger;
	publishedAt: string | null;
	closedAt: string | null;
	createdAt: string;
	updatedAt: string;
	createdBy?: { id: string; name: string } | null;
	responses?: number;
	questions?: SurveyQuestion[];
}

export interface SurveyInput {
	title?: string;
	description?: string | null;
	anonymous?: boolean;
	collectDepartment?: boolean;
	collectRole?: boolean;
	audience?: { departments: string[]; roleIds: string[] };
	trigger?: SurveyTrigger;
	questions?: SurveyQuestion[];
}

export interface PendingSurvey {
	id: string;
	title: string;
	description: string | null;
	anonymous: boolean;
}

export interface SurveyForm extends Survey {
	questions: SurveyQuestion[];
	answered: boolean;
}

export type Answer = string | string[] | number | boolean;

export interface TextAnswer {
	text: string;
	department: string | null;
	role: string | null;
	respondent: { id: string; name: string } | null;
	submittedAt: string;
}

export interface QuestionResult {
	question: SurveyQuestion & { id: string };
	answered: number;
	counts?: Record<string, number>;
	average?: number | null;
	distribution?: number[];
	texts?: TextAnswer[];
}

export interface SurveyResults {
	survey: Survey;
	responses: number;
	eligible: number;
	shown: number;
	completionRate: number | null;
	byRole: Record<string, number>;
	byDepartment: Record<string, number>;
	questions: QuestionResult[];
}

export interface ResultFilters {
	department?: string;
	role?: string;
	from?: string;
	to?: string;
}

export interface AiItem {
	title: string;
	description: string;
	examples: string[];
	mentions?: number | null;
}

export interface AiSuggestion {
	index: number;
	title: string;
	rationale: string;
	priority: 'high' | 'medium' | 'low';
	effort: 'small' | 'medium' | 'large';
}

export type Decision = 'accepted' | 'rejected' | 'deferred';

export interface SurveyAnalysis {
	id: string;
	status: 'ok' | 'failed';
	provider: string | null;
	model: string | null;
	responseCount: number;
	scope: ResultFilters;
	result: {
		summary: string;
		sentiment: 'positive' | 'mixed' | 'negative';
		themes: AiItem[];
		painPoints: AiItem[];
		featureRequests: AiItem[];
		suggestions: AiSuggestion[];
		droppedQuotes: number;
	} | null;
	error: string | null;
	createdAt: string;
	decisions: Record<string, { decision: Decision; note: string | null; decidedAt: string; decidedBy: string | null }>;
	reused?: boolean;
}

export interface AnalysisStatus {
	configured: boolean;
	missing: string[];
	responses: number;
	minResponses: number;
	analysis: SurveyAnalysis | null;
	stale: boolean | null;
}

const qs = (f: object) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
	single: 'One choice',
	multiple: 'Several choices',
	rating: 'Rating',
	short_text: 'Short answer',
	long_text: 'Long answer',
	yes_no: 'Yes / no',
};

export const TRIGGER_LABEL: Record<SurveyTrigger, string> = {
	on_open: 'When they open the CRM',
	after_task: 'After they finish a task',
	manual: 'Only from a link',
};

/** Ask for an "after a task" survey (the prompt in AppShell listens). */
export const SURVEY_TASK_DONE = 'koolboks:task-done';
export const surveyAfterTask = () => {
	if (typeof window !== 'undefined') window.dispatchEvent(new Event(SURVEY_TASK_DONE));
};

const TAG = 'Surveys' as const;

export const surveysApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG, 'SurveyAnalysis'] }).injectEndpoints({
	endpoints: (builder) => ({
		getSurveys: builder.query<{ data: Survey[]; ai: { configured: boolean } }, { status?: SurveyStatus } | void>({
			query: (f) => `api/v1/surveys${qs(f ?? {})}`,
			providesTags: [TAG],
		}),
		getStarterQuestions: builder.query<{ data: SurveyQuestion[] }, void>({
			query: () => 'api/v1/surveys/starter',
		}),
		getSurvey: builder.query<{ data: Survey & { questions: SurveyQuestion[] } }, string>({
			query: (id) => `api/v1/surveys/${id}`,
			providesTags: (_r, _e, id) => [TAG, { type: TAG, id }],
		}),
		createSurvey: builder.mutation<{ data: Survey }, SurveyInput & { title: string }>({
			query: (body) => ({ url: 'api/v1/surveys', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateSurvey: builder.mutation<{ data: Survey }, SurveyInput & { id: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/surveys/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		setSurveyStatus: builder.mutation<{ data: Survey }, { id: string; action: 'publish' | 'close' }>({
			query: ({ id, action }) => ({ url: `api/v1/surveys/${id}/${action}`, method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		deleteSurvey: builder.mutation<{ data: { id: string } }, string>({
			query: (id) => ({ url: `api/v1/surveys/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		getSurveyResults: builder.query<{ data: SurveyResults }, { id: string } & ResultFilters>({
			query: ({ id, ...f }) => `api/v1/surveys/${id}/results${qs(f)}`,
			providesTags: (_r, _e, a) => [{ type: TAG, id: a.id }],
		}),
		/** The responses as CSV text (anonymous surveys: no names). */
		exportSurveyCsv: builder.mutation<string, { id: string } & ResultFilters>({
			query: ({ id, ...f }) => ({ url: `api/v1/surveys/${id}/export${qs(f)}`, responseHandler: 'text' }),
		}),
		getPendingSurveys: builder.query<{ data: PendingSurvey[] }, { trigger: 'on_open' | 'after_task' }>({
			query: (f) => `api/v1/surveys/pending${qs(f)}`,
			keepUnusedDataFor: 0,
		}),
		getSurveyForm: builder.query<{ data: SurveyForm }, string>({
			query: (id) => `api/v1/surveys/${id}/form`,
			keepUnusedDataFor: 0,
		}),
		submitSurvey: builder.mutation<{ data: { ok: true } }, { id: string; answers: Record<string, Answer> }>({
			query: ({ id, answers }) => ({ url: `api/v1/surveys/${id}/responses`, method: 'POST', body: { answers } }),
			invalidatesTags: [TAG],
		}),
		markSurveySeen: builder.mutation<{ data: { ok: true } }, { id: string; dismissed: boolean }>({
			query: ({ id, dismissed }) => ({ url: `api/v1/surveys/${id}/seen`, method: 'POST', body: { dismissed } }),
		}),
		getSurveyAnalysis: builder.query<{ data: AnalysisStatus }, { id: string } & ResultFilters>({
			query: ({ id, ...f }) => `api/v1/surveys/${id}/analysis${qs(f)}`,
			providesTags: (_r, _e, a) => [{ type: 'SurveyAnalysis', id: a.id }],
		}),
		runSurveyAnalysis: builder.mutation<{ data: SurveyAnalysis }, { id: string; fresh?: boolean } & ResultFilters>({
			query: ({ id, ...body }) => ({ url: `api/v1/surveys/${id}/analysis`, method: 'POST', body }),
			invalidatesTags: (_r, _e, a) => [{ type: 'SurveyAnalysis', id: a.id }],
		}),
		decideSuggestion: builder.mutation<{ data: SurveyAnalysis }, { id: string; analysisId: string; suggestion: number; decision: Decision; note?: string }>({
			query: ({ id, analysisId, ...body }) => ({ url: `api/v1/surveys/${id}/analysis/${analysisId}/decisions`, method: 'POST', body }),
			invalidatesTags: (_r, _e, a) => [{ type: 'SurveyAnalysis', id: a.id }],
		}),
	}),
});

export const {
	useGetSurveysQuery,
	useLazyGetStarterQuestionsQuery,
	useGetSurveyQuery,
	useCreateSurveyMutation,
	useUpdateSurveyMutation,
	useSetSurveyStatusMutation,
	useDeleteSurveyMutation,
	useGetSurveyResultsQuery,
	useExportSurveyCsvMutation,
	useLazyGetPendingSurveysQuery,
	useGetSurveyFormQuery,
	useSubmitSurveyMutation,
	useMarkSurveySeenMutation,
	useGetSurveyAnalysisQuery,
	useRunSurveyAnalysisMutation,
	useDecideSuggestionMutation,
} = surveysApi;
