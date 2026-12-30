// Where the app talks to. Set in .env (see .env.example); EXPO_PUBLIC_* values
// are built into the app, so restart `expo start` after changing them.
//
// API_URL: the same API the web app uses (its NEXT_PUBLIC_API_URL), no trailing slash.
// On a phone, "localhost" is the phone itself: use the computer's LAN address
// (http://192.168.x.x:8000) in development.
// WEB_URL: the web app, for screens not on mobile yet ("Open on the web").

const strip = (s: string | undefined) => (s ?? '').trim().replace(/\/+$/, '');

export const API_URL = strip(process.env.EXPO_PUBLIC_API_URL) || 'http://localhost:8000';
export const WEB_URL = strip(process.env.EXPO_PUBLIC_WEB_URL);
