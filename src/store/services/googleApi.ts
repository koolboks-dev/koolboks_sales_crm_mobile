import { baseApi } from './baseApi';

// The signed-in person's own Google account (API: /api/v1/google): connect
// once, stay connected (the server keeps an encrypted refresh token, like
// ProPDF), then Drive, Docs, Sheets, Slides and Forms work in the CRM.

export interface GoogleStatus {
	/** The server has GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. */
	configured: boolean;
	clientId: string | null;
	scopes: string;
	connected: boolean;
	account: { email: string | null; name: string | null } | null;
	since: string | null;
}

export interface GoogleToken {
	accessToken: string;
	expiresAt: number;
	account: { email: string | null; name: string | null };
}

export interface GoogleStorage {
	account: { email: string | null; name: string | null; photo: string | null };
	/** null = unlimited. */
	limit: number | null;
	usage: number;
	usageInDrive: number | null;
	usageInDriveTrash: number | null;
}

const TAG = 'Google' as const;

export const googleApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (builder) => ({
		getGoogleStatus: builder.query<{ data: GoogleStatus }, void>({
			query: () => 'api/v1/google',
			providesTags: [TAG],
		}),
		connectGoogle: builder.mutation<{ data: GoogleToken }, { code: string }>({
			query: (body) => ({ url: 'api/v1/google/connect', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		/** A fresh access token every time (never cached). */
		getGoogleToken: builder.mutation<{ data: GoogleToken }, void>({
			query: () => ({ url: 'api/v1/google/token', method: 'GET' }),
		}),
		getGoogleStorage: builder.query<{ data: GoogleStorage }, void>({
			query: () => 'api/v1/google/storage',
			providesTags: [TAG],
			keepUnusedDataFor: 300,
		}),
		disconnectGoogle: builder.mutation<{ data: { disconnected: boolean } }, void>({
			query: () => ({ url: 'api/v1/google', method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const { useGetGoogleStatusQuery, useGetGoogleStorageQuery, useConnectGoogleMutation, useGetGoogleTokenMutation, useDisconnectGoogleMutation } = googleApi;
