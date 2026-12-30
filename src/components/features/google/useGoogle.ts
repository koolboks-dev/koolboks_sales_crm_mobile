import { useCallback, useRef } from 'react';
import { useGetGoogleStatusQuery, useGetGoogleTokenMutation } from '@/store/services/googleApi';
import { connectGoogle } from './connectGoogle';

/**
 * The signed-in person's Google connection (web: google/useGoogle): whether it's set up and
 * connected, connect(), and token() for Drive calls, cached until a minute before it expires.
 */
export const useGoogle = () => {
	const status = useGetGoogleStatusQuery();
	const [getToken] = useGetGoogleTokenMutation();
	const cache = useRef<{ token: string; expiresAt: number } | null>(null);
	const s = status.data?.data;
	const token = useCallback(async () => {
		if (cache.current && cache.current.expiresAt - 60_000 > Date.now()) return cache.current.token;
		const r = await getToken().unwrap();
		cache.current = { token: r.data.accessToken, expiresAt: r.data.expiresAt };
		return r.data.accessToken;
	}, [getToken]);
	const connect = useCallback(async () => {
		if (!(await connectGoogle())) return false;
		const now = (await status.refetch()).data?.data;
		return Boolean(now?.connected);
	}, [status]);
	return { configured: Boolean(s?.configured), connected: Boolean(s?.connected), account: s?.account ?? null, loading: status.isLoading, token, connect, refetch: status.refetch };
};
