import { baseApi } from './baseApi';
import type { CoachingSession, ManagerAction } from './managerApi';

export interface TelesalesCriterion {
	id: string;
	name: string;
	description: string;
	sortOrder: number;
}

export const TELESALES_ASSESSMENT_CRITERIA: Omit<TelesalesCriterion, 'id'>[] = [
	{
		name: 'Call Opening & Tone',
		description: 'Greeting, tone, clarity, and pace.',
		sortOrder: 1,
	},
	{
		name: 'Active Listening',
		description: 'Asking questions, avoiding interruptions, and confirming understanding.',
		sortOrder: 2,
	},
	{
		name: 'Overall Call Quality',
		description: 'Professionalism, product explanation, and handling objections.',
		sortOrder: 3,
	},
	{
		name: 'Lead Capture in CRM',
		description: 'Accurate customer details, call outcomes, and follow-up actions.',
		sortOrder: 4,
	},
	{
		name: 'Call Efficiency',
		description: 'Call duration, call volume, and completion of callbacks.',
		sortOrder: 5,
	},
];

export interface TelesalesLeadKpiItem {
	key: string;
	label: string;
	frequency: 'Daily' | 'Weekly';
	target: number;
	actual: number;
	unit: string;
	description: string;
}

export interface TelesalesCallAssessmentInput {
	agentId: string;
	agentName: string;
	callDate: string;
	callDurationMinutes?: number;
	callRecordingRef?: string;
	customerName?: string;
	customerPhone?: string;
	callOutcome?: string;
	scores: {
		criterionName: string;
		criterionId?: string;
		score: number; // 1-5
		comment?: string;
	}[];
	overallScore: number;
	summary?: string;
	strengths?: string;
	gaps?: string;
	actions?: {
		description: string;
		ownerId: string;
		dueDate?: string;
	}[];
	followUpDate?: string;
}

export const telesalesApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getTelesalesAssessmentHistory: builder.query<{ data: CoachingSession[] }, { agentId?: string; weekStart?: string }>({
			query: (params) => ({
				url: 'api/v1/manager/sessions',
				params: {
					kind: 'call_assessment',
					subjectId: params.agentId || undefined,
					from: params.weekStart || undefined,
					limit: 50,
				},
			}),
			providesTags: [{ type: 'Activities' as const, id: 'LIST' }],
		}),
	}),
});

export const { useGetTelesalesAssessmentHistoryQuery } = telesalesApi;
