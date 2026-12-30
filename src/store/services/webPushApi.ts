import { baseApi } from './baseApi';

// Browser notifications when the CRM tab isn't open (API: /api/v1/web-push).

export const webPushApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		/** null when the server has no VAPID keys yet (push is off). */
		getPushPublicKey: builder.query<{ data: { publicKey: string | null } }, void>({
			query: () => 'api/v1/web-push/public-key',
			keepUnusedDataFor: 3600,
		}),
		savePushSubscription: builder.mutation<{ data: { id: string } }, { endpoint: string; keys: { p256dh: string; auth: string } }>({
			query: (body) => ({ url: 'api/v1/web-push/subscriptions', method: 'POST', body }),
		}),
		removePushSubscription: builder.mutation<{ data: { ok: boolean } }, { endpoint: string }>({
			query: (body) => ({ url: 'api/v1/web-push/subscriptions', method: 'DELETE', body }),
		}),
	}),
});

export const { useGetPushPublicKeyQuery, useSavePushSubscriptionMutation, useRemovePushSubscriptionMutation } = webPushApi;
