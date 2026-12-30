import type { AppId, AppLevel } from '@/components/features/apps/catalog';
import { baseApi } from './baseApi';

// The in-app marketplace (API: /api/v1/apps): my apps, asking IT for one, where
// I keep them, and IT's requests.

/** Where an app the person has opens from. */
export type AppPlace = 'switch' | 'header' | 'menu';
export type AppStatus = 'none' | 'requested' | 'approved' | 'declined';

export interface MyAppRow {
	id: AppId;
	status: AppStatus;
	level: AppLevel | null;
	/** They have it by their role (or as a super admin), without asking. */
	byRole: boolean;
	place: AppPlace | null;
	sort: number;
	/** Waiting, or declined with IT's reason. */
	request: { level: AppLevel; reason: string; note: string | null; requestedAt: string; decidedAt: string | null } | null;
}

export type RequestStatus = 'requested' | 'approved' | 'declined';
export interface AppRequest {
	id: string;
	appId: AppId;
	memberId: string;
	userName: string;
	department: string;
	level: AppLevel;
	reason: string;
	status: RequestStatus;
	requestedAt: string;
	decidedAt: string | null;
	/** What their role gives (Settings → Permission): approving gives this unless another is picked. */
	roleLevel: AppLevel | null;
	/** What IT gave (may differ from what was asked). */
	given: AppLevel | null;
	note: string | null;
	decidedBy: string | null;
	/** What they have now: null once taken away. */
	hasLevel: AppLevel | null;
}

const B = '/api/v1/apps';
const MINE = { type: 'Apps' as const, id: 'MINE' };
const REQUESTS = { type: 'Apps' as const, id: 'REQUESTS' };

export const appsApi = baseApi.injectEndpoints({
	endpoints: (b) => ({
		getMyApps: b.query<{ data: MyAppRow[] }, void>({ query: () => B, providesTags: [MINE] }),
		askForApp: b.mutation<{ data: MyAppRow }, { app: AppId; level: AppLevel; reason: string }>({ query: ({ app, ...body }) => ({ url: `${B}/${app}/request`, method: 'POST', body }), invalidatesTags: [MINE, REQUESTS] }),
		withdrawAppRequest: b.mutation<{ data: MyAppRow }, AppId>({ query: (app) => ({ url: `${B}/${app}/request`, method: 'DELETE' }), invalidatesTags: [MINE, REQUESTS] }),
		// Moved on screen at once; put back if the server says no.
		placeApp: b.mutation<{ data: MyAppRow[] }, { app: AppId; place: AppPlace }>({
			query: ({ app, place }) => ({ url: `${B}/${app}/place`, method: 'PUT', body: { place } }),
			async onQueryStarted({ app, place }, { dispatch, queryFulfilled }) {
				const undo = dispatch(
					appsApi.util.updateQueryData('getMyApps', undefined, (d) => {
						const row = d.data.find((a) => a.id === app);
						if (!row) return;
						row.place = place;
						row.sort = Math.max(0, ...d.data.map((a) => a.sort)) + 1;
					}),
				);
				try {
					const { data } = await queryFulfilled;
					dispatch(appsApi.util.updateQueryData('getMyApps', undefined, () => data));
				} catch {
					undo.undo();
				}
			},
		}),
		orderApps: b.mutation<{ data: MyAppRow[] }, AppId[]>({
			query: (apps) => ({ url: `${B}/order`, method: 'PUT', body: { apps } }),
			async onQueryStarted(ids, { dispatch, queryFulfilled }) {
				const undo = dispatch(
					appsApi.util.updateQueryData('getMyApps', undefined, (d) => {
						d.data.forEach((a) => {
							if (ids.includes(a.id)) a.sort = ids.indexOf(a.id) + 1;
						});
					}),
				);
				queryFulfilled.catch(undo.undo);
			},
		}),
		getAppRequests: b.query<{ data: AppRequest[]; counts: Partial<Record<RequestStatus | 'withdrawn', number>> }, RequestStatus>({ query: (status) => ({ url: `${B}/requests`, params: { status } }), providesTags: [REQUESTS] }),
		approveApp: b.mutation<unknown, { id: string; level: AppLevel; note?: string }>({ query: ({ id, ...body }) => ({ url: `${B}/requests/${id}/approve`, method: 'POST', body }), invalidatesTags: [MINE, REQUESTS] }),
		declineApp: b.mutation<unknown, { id: string; note: string }>({ query: ({ id, ...body }) => ({ url: `${B}/requests/${id}/decline`, method: 'POST', body }), invalidatesTags: [MINE, REQUESTS] }),
		changeAppAccess: b.mutation<unknown, { memberId: string; app: AppId; level: AppLevel }>({ query: ({ memberId, app, level }) => ({ url: `${B}/access/${memberId}/${app}`, method: 'PUT', body: { level } }), invalidatesTags: [MINE, REQUESTS] }),
		removeAppAccess: b.mutation<unknown, { memberId: string; app: AppId }>({ query: ({ memberId, app }) => ({ url: `${B}/access/${memberId}/${app}`, method: 'DELETE' }), invalidatesTags: [MINE, REQUESTS] }),
	}),
});

export const {
	useGetMyAppsQuery,
	useAskForAppMutation,
	useWithdrawAppRequestMutation,
	usePlaceAppMutation,
	useOrderAppsMutation,
	useGetAppRequestsQuery,
	useApproveAppMutation,
	useDeclineAppMutation,
	useChangeAppAccessMutation,
	useRemoveAppAccessMutation,
} = appsApi;
