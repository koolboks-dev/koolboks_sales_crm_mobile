import { API_URL } from '@/config';

// The web's utils/apiBase.ts: on mobile the API's address comes from the app's config (.env).

/** Base URL for API calls (no trailing slash). */
export const apiBaseUrl = () => API_URL;

/** Base URL for the live-update socket. */
export const socketBaseUrl = () => API_URL;
