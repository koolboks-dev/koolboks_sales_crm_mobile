import { baseApi } from './baseApi';

// Announcements (API: /api/v1/announcements) and the once-only feature tours
// (API: /api/v1/feature-tours).

export type AnnouncementStyle = 'banner' | 'modal' | 'marquee';
export type AnnouncementSound = 'none' | 'chime' | 'bell' | 'ding' | 'alert' | 'fanfare';
export type AnnouncementStatus = 'live' | 'scheduled' | 'ended';

export interface Announcement {
	id: string;
	title: string;
	message: string;
	style: AnnouncementStyle;
	color: string;
	sound: AnnouncementSound;
	displaySeconds: number;
	audienceRoleIds: string[];
	audienceRegionIds: string[];
	startsAt: string;
	endsAt: string | null;
	endedAt: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface AnnouncementDetails extends Announcement {
	status: AnnouncementStatus;
	createdBy: { id: string; name: string | null } | null;
	audience: { everyone: boolean; roles: { id: string; name: string }[]; regions: { id: string; name: string }[] };
	stats: { audience: number; seen: number; dismissed: number };
}

export interface AnnouncementList {
	data: AnnouncementDetails[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
	counts: { live: number; scheduled: number; ended: number; all: number };
}

export interface MyAnnouncement extends Announcement {
	status: AnnouncementStatus;
	seenAt: string | null;
	dismissedAt: string | null;
}

export interface MyAnnouncementList {
	data: MyAnnouncement[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
	/** Running now. */
	live: number;
}

export interface AnnouncementOptions {
	roles: { id: string; name: string }[];
	regions: { id: string; name: string }[];
	styles: AnnouncementStyle[];
	sounds: AnnouncementSound[];
	defaultColor: string;
}

export interface AnnouncementView {
	id: string;
	name: string;
	role: string | null;
	region: string | null;
	seenAt: string | null;
	dismissedAt: string | null;
}

export interface AnnouncementInput {
	title: string;
	message: string;
	style: AnnouncementStyle;
	color: string;
	sound: AnnouncementSound;
	displaySeconds: number;
	audienceRoleIds: string[];
	audienceRegionIds: string[];
	startsAt?: string;
	endsAt?: string | null;
	/** The department it's for (each department has its own announcements). */
	department?: string;
}

export interface AnnouncementFilters {
	/** SALES | AFTER_SALES: only that department's announcements. */
	department?: string;
	status?: AnnouncementStatus;
	style?: AnnouncementStyle;
	search?: string;
	page?: number;
	limit?: number;
}

export type TourOutcome = 'done' | 'skipped';

const TAG = 'Announcements' as const;
const TOURS = 'FeatureTours' as const;

const qs = (f: object) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '') p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

export const announcementsApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG, TOURS] }).injectEndpoints({
	endpoints: (builder) => ({
		// department: the one open in the app; only its announcements come back.
		getActiveAnnouncements: builder.query<{ data: Announcement[]; nextStartsAt: string | null }, { department?: string }>({
			query: (f) => `api/v1/announcements/active${qs(f)}`,
		}),
		markAnnouncementViewed: builder.mutation<unknown, { id: string; dismissed?: boolean }>({
			query: ({ id, dismissed = false }) => ({ url: `api/v1/announcements/${id}/view`, method: 'POST', body: { dismissed } }),
			// Take it out of the cached list straight away (a banner once seen, anything
			// closed), so the next page doesn't show it again from the cache.
			async onQueryStarted({ id, dismissed }, { dispatch, getState, queryFulfilled }) {
				const args = announcementsApi.util.selectCachedArgsForQuery(getState() as never, 'getActiveAnnouncements');
				const patches = args.map((arg) =>
					dispatch(
						announcementsApi.util.updateQueryData('getActiveAnnouncements', arg, (draft) => {
							draft.data = draft.data.filter((a) => a.id !== id || (!dismissed && a.style !== 'banner'));
						}),
					),
				);
				queryFulfilled.catch(() => patches.forEach((p) => p.undo()));
			},
		}),
		getMyAnnouncements: builder.query<MyAnnouncementList, { page?: number; limit?: number; department?: string }>({
			query: (f) => `api/v1/announcements/mine${qs(f)}`,
			providesTags: [TAG],
		}),
		// department: only that department's roles in the audience picker.
		getAnnouncementOptions: builder.query<{ data: AnnouncementOptions }, { department?: string }>({
			query: (f) => `api/v1/announcements/options${qs(f)}`,
		}),
		getAnnouncements: builder.query<AnnouncementList, AnnouncementFilters>({
			query: (f) => `api/v1/announcements${qs(f)}`,
			providesTags: [TAG],
		}),
		getAnnouncementViews: builder.query<{ data: AnnouncementView[] }, string>({
			query: (id) => `api/v1/announcements/${id}/views`,
			providesTags: [TAG],
		}),
		createAnnouncement: builder.mutation<{ data: AnnouncementDetails }, AnnouncementInput>({
			query: (body) => ({ url: 'api/v1/announcements', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateAnnouncement: builder.mutation<{ data: AnnouncementDetails }, Partial<AnnouncementInput> & { id: string; showAgain?: boolean }>({
			query: ({ id, ...body }) => ({ url: `api/v1/announcements/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		endAnnouncement: builder.mutation<{ data: AnnouncementDetails }, string>({
			query: (id) => ({ url: `api/v1/announcements/${id}/end`, method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		deleteAnnouncement: builder.mutation<unknown, string>({
			query: (id) => ({ url: `api/v1/announcements/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		getMyFeatureTours: builder.query<{ data: Record<string, TourOutcome> }, void>({
			query: () => 'api/v1/feature-tours/me',
			providesTags: [TOURS],
		}),
		saveFeatureTour: builder.mutation<unknown, { key: string; outcome: TourOutcome }>({
			query: ({ key, outcome }) => ({ url: `api/v1/feature-tours/${key}`, method: 'POST', body: { outcome } }),
			// Hide the "New" badge at once, before the server answers.
			async onQueryStarted({ key, outcome }, { dispatch, queryFulfilled }) {
				const patch = dispatch(
					announcementsApi.util.updateQueryData('getMyFeatureTours', undefined, (draft) => {
						draft.data[key] = draft.data[key] === 'done' ? 'done' : outcome;
					}),
				);
				queryFulfilled.catch(patch.undo);
			},
		}),
	}),
});

export const {
	useGetActiveAnnouncementsQuery,
	useMarkAnnouncementViewedMutation,
	useGetMyAnnouncementsQuery,
	useGetAnnouncementOptionsQuery,
	useGetAnnouncementsQuery,
	useGetAnnouncementViewsQuery,
	useCreateAnnouncementMutation,
	useUpdateAnnouncementMutation,
	useEndAnnouncementMutation,
	useDeleteAnnouncementMutation,
	useGetMyFeatureToursQuery,
	useSaveFeatureTourMutation,
} = announcementsApi;

export const STYLE_LABELS: Record<AnnouncementStyle, { label: string; about: string }> = {
	banner: { label: 'Banner', about: 'Slides in at the top and goes away by itself after a few seconds.' },
	modal: { label: 'Must click', about: 'A pop-up that stays on screen until the person clicks "Got it".' },
	marquee: { label: 'Marquee', about: 'Scrolls across the top of every page until it ends. Hovering pauses it.' },
};

export const SOUND_LABELS: Record<AnnouncementSound, string> = {
	none: 'No sound',
	chime: 'Chime',
	bell: 'Bell',
	ding: 'Ding',
	alert: 'Alert',
	fanfare: 'Fanfare',
};

/** Charcoal or white, whichever reads better on the announcement's colour. */
export const textOn = (hex: string) => {
	const n = parseInt(hex.replace('#', ''), 16);
	if (Number.isNaN(n)) return '#FFFFFF';
	const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
		const v = c / 255;
		return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
	// Contrast against white vs against charcoal (#050711); orange gets white, as on the brand.
	return (1.05 / (lum + 0.05)) >= 2.6 ? '#FFFFFF' : '#050711';
};
