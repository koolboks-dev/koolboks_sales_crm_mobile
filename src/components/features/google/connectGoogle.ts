import * as WebBrowser from 'expo-web-browser';
import { WEB_URL } from '@/config';
import { toastError } from '@/lib/toast';

/**
 * Connect (or reconnect) the signed-in person's Google account. The connection lives on the server
 * (an encrypted refresh token), so it's made once on the web's Google page (Google's sign-in screen
 * needs a browser) and works here from then on. Resolves when they come back to the app.
 */
export async function connectGoogle(): Promise<boolean> {
	if (!WEB_URL) {
		toastError('Set EXPO_PUBLIC_WEB_URL to connect Google.');
		return false;
	}
	await WebBrowser.openBrowserAsync(`${WEB_URL}/google`);
	return true;
}
