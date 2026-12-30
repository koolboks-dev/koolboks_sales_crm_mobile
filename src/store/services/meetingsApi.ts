import { baseApi } from './baseApi';
import { apiBaseUrl } from '@/utils/apiBase';
import type { Availability, BookingStatus, MeetingConfig, MeetingFieldType, MeetingStatus, MeetingType, PublicMeetingConfig, SystemField } from '@/utils/meetings';

export type { PublicMeetingConfig };

// Meeting Scheduler (/api/v1/meetings): Sales' public meeting forms, their
// submissions (the lead sheet) and the export. The public link's calls
// (/api/v1/public/meetings) need no sign-in, so they're plain fetches below.

const TAG = 'Meetings' as const;
const PATH = 'api/v1/meetings';

/** How a new form starts: standard (one page, details then an optional meeting), forum (steps, meetings at the forum and online) or blank (details only). */
export type MeetingTemplate = 'standard' | 'forum' | 'blank';

export interface MeetingFormSummary {
	id: string;
	slug: string;
	title: string;
	status: MeetingStatus;
	/** '/m/<slug>' on this site. */
	publicPath: string;
	submissions: number;
	bookings: number;
	upcoming: number;
	/** The draft differs from what the link shows. */
	hasDraftChanges: boolean;
	publishedAt: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface MeetingForm extends MeetingFormSummary {
	config: MeetingConfig;
	publishedConfig: MeetingConfig | null;
}

export interface LeadStatusRef {
	id: string;
	name: string;
}

export interface MeetingSubmission {
	id: string;
	formId: string;
	/** 'MS-0001'. */
	number: string;
	fullName: string;
	company: string | null;
	email: string | null;
	phone: string | null;
	meetingType: MeetingType | null;
	meetingLabel: string | null;
	/** The meeting's day and time in the form's timezone. */
	date: string | null;
	time: string | null;
	startsAt: string | null;
	endsAt: string | null;
	timezone: string | null;
	submittedAt: string;
	source: 'link' | 'qr';
	bookingStatus: BookingStatus | null;
	leadStatus: LeadStatusRef | null;
	leadId: string | null;
	answers: Record<string, string>;
}

export interface MeetingSubmissionDetail extends MeetingSubmission {
	/** Every answer, labelled by its question. */
	details: { id: string; label: string; value: string }[];
	fields: { id: string; system: SystemField | null; type: MeetingFieldType; label: string }[];
}

export interface SubmissionQuery {
	id: string;
	search?: string;
	meetingType?: MeetingType | 'none';
	bookingStatus?: BookingStatus | 'none';
	source?: 'link' | 'qr';
	from?: string;
	to?: string;
	/** What from / to filter on: the day it was sent (default) or the meeting's day. */
	dateField?: 'submitted' | 'meeting';
	sort?: 'submittedAt' | 'name' | 'meetingDate' | 'company';
	dir?: 'asc' | 'desc';
	page?: number;
	limit?: number;
}

export interface SubmissionPage {
	data: MeetingSubmission[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
	counts: { total: number; booked: number; upcoming: number };
	fields: { id: string; system: SystemField | null; type: MeetingFieldType; label: string }[];
}

/** A form's live Google Sheet of leads (meetings.sheet.js on the API). */
export type LiveLeadSheet =
	| { live: false }
	| {
			live: true;
			url: string;
			owner: { id: string; name: string | null; googleEmail: string | null };
			paused: boolean;
			rows: number;
			lastSyncedAt: string | null;
			error: { message: string; at: string } | null;
			viewers: { email: string; addedBy: string | null; addedAt: string }[];
	  };
export type ShareResult = { email: string; ok: boolean; already?: boolean; error?: string };

/** Query params without the empty ones. */
const params = (a: object) => Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined && v !== ''));

export const meetingsApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		getMeetingForms: build.query<{ data: MeetingFormSummary[] }, void>({
			query: () => `${PATH}/forms`,
			providesTags: [TAG],
		}),
		createMeetingForm: build.mutation<{ data: MeetingForm }, { title: string; template: MeetingTemplate }>({
			query: (body) => ({ url: `${PATH}/forms`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getMeetingForm: build.query<{ data: MeetingForm }, string>({
			query: (id) => `${PATH}/forms/${id}`,
			providesTags: (_r, _e, id) => [{ type: TAG, id }],
		}),
		saveMeetingForm: build.mutation<{ data: MeetingForm }, { id: string; title?: string; slug?: string; config?: MeetingConfig }>({
			query: ({ id, ...body }) => ({ url: `${PATH}/forms/${id}`, method: 'PUT', body }),
			invalidatesTags: (_r, _e, { id }) => [TAG, { type: TAG, id }],
		}),
		publishMeetingForm: build.mutation<{ data: MeetingForm }, string>({
			query: (id) => ({ url: `${PATH}/forms/${id}/publish`, method: 'POST' }),
			invalidatesTags: (_r, _e, id) => [TAG, { type: TAG, id }],
		}),
		unpublishMeetingForm: build.mutation<{ data: MeetingForm }, string>({
			query: (id) => ({ url: `${PATH}/forms/${id}/unpublish`, method: 'POST' }),
			invalidatesTags: (_r, _e, id) => [TAG, { type: TAG, id }],
		}),
		deleteMeetingForm: build.mutation<{ data: unknown }, string>({
			query: (id) => ({ url: `${PATH}/forms/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		/** A logo for the form (PNG, JPG or WebP up to 2 MB): its key goes in config.content.logo. */
		uploadMeetingLogo: build.mutation<{ data: { key: string } }, { id: string; file: File }>({
			query: ({ id, file }) => {
				const body = new FormData();
				body.append('file', file, file.name);
				return { url: `${PATH}/forms/${id}/logo`, method: 'POST', body };
			},
		}),
		/** A short-lived link to an uploaded logo (the builder's preview). */
		getMeetingLogoLink: build.query<{ data: { url: string; absolute?: boolean } }, { id: string; key: string }>({
			query: ({ id, key }) => ({ url: `${PATH}/forms/${id}/logo`, params: { key } }),
		}),
		getMeetingSubmissions: build.query<SubmissionPage, SubmissionQuery>({
			query: ({ id, ...q }) => ({ url: `${PATH}/forms/${id}/submissions`, params: params(q) }),
			providesTags: (_r, _e, { id }) => [{ type: TAG, id: `subs-${id}` }],
		}),
		getMeetingSubmission: build.query<{ data: MeetingSubmissionDetail }, { id: string; sid: string }>({
			query: ({ id, sid }) => `${PATH}/forms/${id}/submissions/${sid}`,
			providesTags: (_r, _e, { sid }) => [{ type: TAG, id: `sub-${sid}` }],
		}),
		updateMeetingSubmission: build.mutation<{ data: MeetingSubmission }, { formId: string; sid: string; bookingStatus?: BookingStatus; leadStatusId?: string }>({
			query: ({ sid, bookingStatus, leadStatusId }) => ({ url: `${PATH}/submissions/${sid}`, method: 'PATCH', body: { bookingStatus, leadStatusId } }),
			invalidatesTags: (_r, _e, { formId, sid }) => [TAG, { type: TAG, id: `subs-${formId}` }, { type: TAG, id: `sub-${sid}` }],
		}),
		deleteMeetingSubmission: build.mutation<{ data: unknown }, { formId: string; sid: string }>({
			query: ({ sid }) => ({ url: `${PATH}/submissions/${sid}`, method: 'DELETE' }),
			invalidatesTags: (_r, _e, { formId }) => [TAG, { type: TAG, id: `subs-${formId}` }],
		}),
		/** The sheet as a file (.xlsx or .csv), with the same filters. */
		exportMeetingSubmissions: build.mutation<Blob, Omit<SubmissionQuery, 'page' | 'limit' | 'sort' | 'dir'> & { format: 'xlsx' | 'csv' }>({
			query: ({ id, ...q }) => ({ url: `${PATH}/forms/${id}/export`, params: params(q), responseHandler: (r: Response) => r.blob(), cache: 'no-cache' }),
		}),
		getLiveLeadSheet: build.query<{ data: LiveLeadSheet }, string>({
			query: (id) => `${PATH}/forms/${id}/live-sheet`,
			providesTags: (_r, _e, id) => [{ type: TAG, id: `sheet-${id}` }],
		}),
		/** Makes the sheet in my Google Drive and shares it with `emails` (view only). */
		startLiveLeadSheet: build.mutation<{ data: LiveLeadSheet & { shareResults?: ShareResult[] } }, { id: string; emails: string[]; message?: string }>({
			query: ({ id, ...body }) => ({ url: `${PATH}/forms/${id}/live-sheet`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [{ type: TAG, id: `sheet-${id}` }],
		}),
		shareLiveLeadSheet: build.mutation<{ data: { results: ShareResult[]; sheet: LiveLeadSheet } }, { id: string; emails: string[]; message?: string }>({
			query: ({ id, ...body }) => ({ url: `${PATH}/forms/${id}/live-sheet/viewers`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [{ type: TAG, id: `sheet-${id}` }],
		}),
		unshareLiveLeadSheet: build.mutation<{ data: LiveLeadSheet }, { id: string; email: string }>({
			query: ({ id, email }) => ({ url: `${PATH}/forms/${id}/live-sheet/viewers/${encodeURIComponent(email)}`, method: 'DELETE' }),
			invalidatesTags: (_r, _e, { id }) => [{ type: TAG, id: `sheet-${id}` }],
		}),
		syncLiveLeadSheet: build.mutation<{ data: LiveLeadSheet }, string>({
			query: (id) => ({ url: `${PATH}/forms/${id}/live-sheet/sync`, method: 'POST' }),
			invalidatesTags: (_r, _e, id) => [{ type: TAG, id: `sheet-${id}` }],
		}),
		pauseLiveLeadSheet: build.mutation<{ data: LiveLeadSheet }, { id: string; paused: boolean }>({
			query: ({ id, paused }) => ({ url: `${PATH}/forms/${id}/live-sheet`, method: 'PATCH', body: { paused } }),
			invalidatesTags: (_r, _e, { id }) => [{ type: TAG, id: `sheet-${id}` }],
		}),
		/** Stops updating it; removeAccess also takes everyone's access away. The sheet stays in Drive. */
		stopLiveLeadSheet: build.mutation<{ data: LiveLeadSheet }, { id: string; removeAccess: boolean }>({
			query: ({ id, removeAccess }) => ({ url: `${PATH}/forms/${id}/live-sheet`, method: 'DELETE', params: { removeAccess: String(removeAccess) } }),
			invalidatesTags: (_r, _e, { id }) => [{ type: TAG, id: `sheet-${id}` }],
		}),
		getMeetingLeadStatuses: build.query<{ data: (LeadStatusRef & { stage?: string | null })[] }, void>({
			query: () => `${PATH}/lead-statuses`,
		}),
		getMeetingCalendars: build.query<{ data: string[] }, void>({
			query: () => `${PATH}/calendars`,
			providesTags: [TAG],
		}),
	}),
});

export const {
	useGetMeetingFormsQuery,
	useCreateMeetingFormMutation,
	useGetMeetingFormQuery,
	useSaveMeetingFormMutation,
	usePublishMeetingFormMutation,
	useUnpublishMeetingFormMutation,
	useDeleteMeetingFormMutation,
	useUploadMeetingLogoMutation,
	useGetMeetingLogoLinkQuery,
	useGetMeetingSubmissionsQuery,
	useGetMeetingSubmissionQuery,
	useUpdateMeetingSubmissionMutation,
	useDeleteMeetingSubmissionMutation,
	useExportMeetingSubmissionsMutation,
	useGetMeetingLeadStatusesQuery,
	useGetMeetingCalendarsQuery,
	useGetLiveLeadSheetQuery,
	useStartLiveLeadSheetMutation,
	useShareLiveLeadSheetMutation,
	useUnshareLiveLeadSheetMutation,
	useSyncLiveLeadSheetMutation,
	usePauseLiveLeadSheetMutation,
	useStopLiveLeadSheetMutation,
} = meetingsApi;

// ------------------------------------------------------------------ public

export interface PublicMeeting {
	slug: string;
	title: string;
	/** Closed once unpublished (the config then has only content and design). */
	status: 'open' | 'closed';
	closedMessage?: string;
	/** The uploaded logo, from the API (relative), or null. */
	logoUrl: string | null;
	config: PublicMeetingConfig;
}

export interface MeetingBooking {
	meetingType: MeetingType;
	label: string;
	startsAt: string;
	endsAt: string;
	timezone: string;
	location?: string;
	link?: string;
}

export interface MeetingSubmitResult {
	ref: string;
	booking: MeetingBooking | null;
	successMessage: string;
}

export interface MeetingSubmitBody {
	clientRef: string;
	answers: Record<string, string>;
	meetingType?: MeetingType;
	startsAt?: string;
	source?: 'link' | 'qr';
	/** The honeypot: people leave it empty. */
	website?: string;
}

export class PublicMeetingError extends Error {
	status: number;
	errors: { field: string; message: string }[];
	constructor(message: string, status: number, errors: { field: string; message: string }[] = []) {
		super(message);
		this.status = status;
		this.errors = errors;
	}
}

const apiRoot = () => apiBaseUrl().replace(/\/+$/, '');
const publicUrl = (path: string) => `${apiRoot()}/api/v1/public/meetings/${path}`;
const read = async <T,>(res: Response): Promise<T> => {
	const body = await res.json().catch(() => ({}));
	if (!res.ok) throw new PublicMeetingError(body?.message || 'Something went wrong. Try again.', res.status, body?.errors ?? []);
	return body.data as T;
};

/** The API's address for a path it returned (the public logo). */
export const apiUrl = (path: string) => (/^https?:\/\//.test(path) ? path : `${apiRoot()}${path.startsWith('/') ? '' : '/'}${path}`);

export const fetchPublicMeeting = async (slug: string) => read<PublicMeeting>(await fetch(publicUrl(encodeURIComponent(slug))));

/** A month's free times; includeTaken: the booked ones too, marked available: false (the slot board). */
export const fetchMeetingAvailability = async (slug: string, type: MeetingType, month: string, opts?: { includeTaken?: boolean }) =>
	read<Availability>(await fetch(publicUrl(`${encodeURIComponent(slug)}/availability?type=${type}&month=${month}${opts?.includeTaken ? '&includeTaken=true' : ''}`)));

export const submitPublicMeeting = async (slug: string, body: MeetingSubmitBody) =>
	read<MeetingSubmitResult>(await fetch(publicUrl(`${encodeURIComponent(slug)}/submissions`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
