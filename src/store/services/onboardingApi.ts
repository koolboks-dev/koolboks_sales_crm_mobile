import { baseApi } from './baseApi';

// Customer onboarding (/api/v1/onboarding-tasks): Customer Success's task once
// Credit completes a customer's verification (documents + Angaza). Customer
// Success works it; Credit sees it. The "Customer Onboarding" privilege.

const TAG = 'OnboardingTasks' as const;

export type OnboardingStatus = 'pending' | 'in_progress' | 'completed';
export type OnboardingView = 'open' | 'pending' | 'in_progress' | 'follow_up' | 'completed' | 'all';
export type CallResult = 'reached' | 'no_answer' | 'line_busy' | 'wrong_number' | 'call_back';
export const CALL_RESULTS: { value: CallResult; label: string }[] = [
	{ value: 'reached', label: 'Reached the customer' },
	{ value: 'no_answer', label: 'No answer' },
	{ value: 'line_busy', label: 'Line busy' },
	{ value: 'wrong_number', label: 'Wrong number' },
	{ value: 'call_back', label: 'Asked to call back later' },
];
export const STATUS_LABEL: Record<OnboardingStatus, string> = { pending: 'Pending', in_progress: 'In progress', completed: 'Completed' };

interface Person {
	id: string;
	name: string | null;
}

export interface OnboardingTask {
	id: string;
	number: string;
	prospectId: string | null;
	customer: { name: string; phone: string | null; email: string | null; address: string | null };
	product: string | null;
	angazaReference: string | null;
	agent: Person | null;
	raisedBy: Person | null;
	assignee: Person | null;
	status: OnboardingStatus;
	statusLabel: string;
	description: string | null;
	outcome: string | null;
	understood: boolean | null;
	logisticsRating: number | null;
	installationRating: number | null;
	satisfactionRating: number | null;
	attachments: { index: number; name: string; size: number; contentType: string; addedAt: string | null }[];
	attempts: number;
	failedAttempts: number;
	contactedAt: string | null;
	lastAttemptAt: string | null;
	followUpDueAt: string | null;
	completedAt: string | null;
	completedBy: Person | null;
	createdAt: string;
	updatedAt: string;
}

export interface OnboardingEvent {
	id: string;
	kind: 'created' | 'assigned' | 'status' | 'attempt' | 'update' | 'attachment' | 'completed' | 'reopened';
	note: string | null;
	data: { result?: CallResult; label?: string; nextDueAt?: string | null; fields?: string[]; logistics?: number; installation?: number; satisfaction?: number | null };
	at: string;
	actor: Person | null;
}

export interface OnboardingTaskDetail extends OnboardingTask {
	talkingPoints: string[];
	history: OnboardingEvent[];
}

export type OnboardingCounts = Record<OnboardingView, number>;

export interface OnboardingSummary {
	days: number;
	raised: number;
	contacted: number;
	onboarded: number;
	pending: number;
	follow_up: number;
	unsuccessfulAttempts: number;
	satisfaction: number | null;
	logistics: number | null;
	installation: number | null;
	understood: number;
}

export interface OnboardingSettings {
	assigneeId: string | null;
	assigneeName: string | null;
	overdueDays: number;
	/** work: Edit; lead: Create; raise: the Raise onboarding tasks action (Credit). */
	can?: { work: boolean; lead: boolean; raise?: boolean };
}

/** A task Credit raises by hand and sends to Customer Success. */
export interface NewOnboardingTask {
	customerName: string;
	phone: string;
	email?: string;
	address?: string;
	product?: string;
	angazaReference?: string;
	description: string;
	assigneeId?: string;
}

export interface OnboardingUpdate {
	description?: string | null;
	outcome?: string | null;
	understood?: boolean | null;
	logisticsRating?: number | null;
	installationRating?: number | null;
	satisfactionRating?: number | null;
	followUpDueAt?: string | null;
	status?: 'pending' | 'in_progress';
	assigneeId?: string | null;
}

export const onboardingApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		getOnboardingTasks: build.query<{ data: OnboardingTask[]; meta: { total: number; page: number; limit: number }; counts: OnboardingCounts }, { view: OnboardingView; mine?: boolean; q?: string; page?: number; limit?: number }>({
			query: ({ mine, q, ...rest }) => ({ url: '/api/v1/onboarding-tasks', params: { ...rest, ...(mine ? { mine: 'true' } : {}), ...(q ? { q } : {}) } }),
			providesTags: [TAG],
		}),
		createOnboardingTask: build.mutation<{ data: OnboardingTaskDetail }, NewOnboardingTask>({
			query: (body) => ({ url: '/api/v1/onboarding-tasks', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getOnboardingSummary: build.query<{ data: OnboardingSummary }, number>({
			query: (days) => ({ url: '/api/v1/onboarding-tasks/summary', params: { days } }),
			providesTags: [TAG],
		}),
		getOnboardingSettings: build.query<{ data: OnboardingSettings }, void>({
			query: () => ({ url: '/api/v1/onboarding-tasks/settings' }),
			providesTags: [TAG],
		}),
		saveOnboardingSettings: build.mutation<{ data: OnboardingSettings }, { assigneeId?: string | null; overdueDays?: number }>({
			query: (body) => ({ url: '/api/v1/onboarding-tasks/settings', method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
		getOnboardingPeople: build.query<{ data: { id: string; name: string; roleName: string | null }[] }, void>({
			query: () => ({ url: '/api/v1/onboarding-tasks/people' }),
		}),
		getOnboardingTask: build.query<{ data: OnboardingTaskDetail }, string>({
			query: (id) => ({ url: `/api/v1/onboarding-tasks/${id}` }),
			providesTags: [TAG],
		}),
		updateOnboardingTask: build.mutation<{ data: OnboardingTask }, { id: string } & OnboardingUpdate>({
			query: ({ id, ...body }) => ({ url: `/api/v1/onboarding-tasks/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		logOnboardingAttempt: build.mutation<{ data: OnboardingTask }, { id: string; result: CallResult; notes?: string; nextDueAt?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/onboarding-tasks/${id}/attempts`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		completeOnboardingTask: build.mutation<{ data: OnboardingTask }, { id: string; outcome?: string; understood?: boolean; logisticsRating?: number; installationRating?: number; satisfactionRating?: number; description?: string; note?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/onboarding-tasks/${id}/complete`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		reopenOnboardingTask: build.mutation<{ data: OnboardingTask }, { id: string; note?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/onboarding-tasks/${id}/reopen`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		addOnboardingAttachment: build.mutation<{ data: OnboardingTask }, { id: string; form: FormData }>({
			query: ({ id, form }) => ({ url: `/api/v1/onboarding-tasks/${id}/attachments`, method: 'POST', body: form }),
			invalidatesTags: [TAG],
		}),
		getOnboardingAttachmentLink: build.mutation<{ data: { url: string; absolute?: boolean } }, { id: string; index: number; download?: boolean }>({
			query: ({ id, index, download }) => ({ url: `/api/v1/onboarding-tasks/${id}/attachments/${index}`, params: download ? { download: 'true' } : undefined }),
		}),
	}),
});

export const {
	useGetOnboardingTasksQuery,
	useCreateOnboardingTaskMutation,
	useGetOnboardingSummaryQuery,
	useGetOnboardingSettingsQuery,
	useSaveOnboardingSettingsMutation,
	useGetOnboardingPeopleQuery,
	useGetOnboardingTaskQuery,
	useUpdateOnboardingTaskMutation,
	useLogOnboardingAttemptMutation,
	useCompleteOnboardingTaskMutation,
	useReopenOnboardingTaskMutation,
	useAddOnboardingAttachmentMutation,
	useGetOnboardingAttachmentLinkMutation,
} = onboardingApi;
