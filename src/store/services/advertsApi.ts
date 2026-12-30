import { baseApi } from './baseApi';
import type { FormDepartment } from './formsApi';

// Adverts (/api/v1/adverts): images and videos that pop up in the app for the
// departments picked (components/features/adverts). Made in the Forms area.

const TAG = 'Adverts' as const;

export type AdvertTrigger = 'open' | 'delay' | 'page';
export type AdvertPosition = 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'top-banner' | 'bottom-banner';
export type AdvertFrequency = 'once' | 'daily' | 'session';
export type AdvertState = 'scheduled' | 'running' | 'ended' | 'paused';

export interface AdvertMedia {
	kind: 'image' | 'video';
	key: string;
	name?: string | null;
	type: string;
}
export interface MediaLink {
	url: string;
	absolute: boolean;
}

export interface Advert {
	id: string;
	title: string;
	headline: string | null;
	body: string | null;
	media: AdvertMedia;
	link: { url: string; label: string } | null;
	/** Empty: every department. */
	departments: FormDepartment[];
	startsAt: string;
	endsAt: string | null;
	trigger: AdvertTrigger;
	delaySeconds: number;
	pagePath: string | null;
	position: AdvertPosition;
	/** 0: until closed. */
	displaySeconds: number;
	frequency: AdvertFrequency;
	status: 'active' | 'paused';
	state: AdvertState;
	stats?: { views: number; people: number; clicks: number };
	createdBy?: { id: string; name: string | null } | null;
	createdAt?: string;
	updatedAt?: string;
	/** /active only: where to load the image or video from (a short-lived link). */
	mediaUrl?: MediaLink;
}

export interface AdvertDetail extends Advert {
	byDay: { date: string; views: number; clicks: number }[];
	byDepartment: { department: string; views: number; clicks: number }[];
}

export interface AdvertInput {
	title: string;
	headline?: string;
	body?: string;
	media: AdvertMedia;
	link?: { url: string; label?: string } | null;
	departments: FormDepartment[];
	startsAt?: string;
	endsAt?: string | null;
	trigger: AdvertTrigger;
	delaySeconds?: number;
	pagePath?: string;
	position: AdvertPosition;
	displaySeconds: number;
	frequency: AdvertFrequency;
	status?: 'active' | 'paused';
}

export const advertsApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		getActiveAdverts: build.query<{ data: Advert[] }, { department?: string }>({
			query: ({ department }) => ({ url: '/api/v1/adverts/active', params: department ? { department } : {} }),
			keepUnusedDataFor: 30,
		}),
		recordAdvertEvent: build.mutation<{ data: { counted: boolean } }, { id: string; kind: 'view' | 'click' | 'close'; department?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/adverts/${id}/events`, method: 'POST', body }),
		}),
		getAdverts: build.query<{ data: Advert[] }, { state?: AdvertState; search?: string }>({
			query: (params) => ({ url: '/api/v1/adverts', params: Object.fromEntries(Object.entries(params).filter(([, v]) => v)) }),
			providesTags: [TAG],
		}),
		getAdvert: build.query<{ data: AdvertDetail }, string>({
			query: (id) => `/api/v1/adverts/${id}`,
			providesTags: (_r, _e, id) => [{ type: TAG, id }],
		}),
		getAdvertMedia: build.query<{ data: MediaLink }, string>({
			query: (id) => `/api/v1/adverts/${id}/media`,
			keepUnusedDataFor: 120,
		}),
		uploadAdvertMedia: build.mutation<{ data: AdvertMedia & { size: number; url: MediaLink } }, File>({
			query: (file) => {
				const body = new FormData();
				body.append('file', file);
				return { url: '/api/v1/adverts/uploads', method: 'POST', body };
			},
		}),
		createAdvert: build.mutation<{ data: Advert }, AdvertInput>({
			query: (body) => ({ url: '/api/v1/adverts', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateAdvert: build.mutation<{ data: Advert }, { id: string } & Partial<AdvertInput>>({
			query: ({ id, ...body }) => ({ url: `/api/v1/adverts/${id}`, method: 'PATCH', body }),
			invalidatesTags: (_r, _e, { id }) => [TAG, { type: TAG, id }],
		}),
		deleteAdvert: build.mutation<{ data: { id: string } }, string>({
			query: (id) => ({ url: `/api/v1/adverts/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const {
	useGetActiveAdvertsQuery,
	useRecordAdvertEventMutation,
	useGetAdvertsQuery,
	useGetAdvertQuery,
	useGetAdvertMediaQuery,
	useUploadAdvertMediaMutation,
	useCreateAdvertMutation,
	useUpdateAdvertMutation,
	useDeleteAdvertMutation,
} = advertsApi;
