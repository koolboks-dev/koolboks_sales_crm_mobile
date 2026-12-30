import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * The web app's localStorage, on a phone. The session token goes in the
 * keychain / keystore (SecureStore); everything else (the user, privileges,
 * departments, menu choices) in AsyncStorage. Keys match the web's
 * (utils/storageKeys.ts) so the code reads the same.
 */
export const TOKEN_KEY = 'koolboks-token';
export const USER_KEY = 'koolboks-user';
export const PRIVILEGES_KEY = 'userPrivileges';
export const DEPARTMENTS_KEY = (userId: string) => `koolboks-departments:${userId}`;
export const ACTIVE_DEPARTMENT_KEY = 'kb-active-department';
export const IN_FORMS_KEY = 'kb-in-forms';
export const THEME_KEY = 'kb-theme-mode';

const secure = Platform.OS !== 'web';

export const getToken = async (): Promise<string | null> => {
	try {
		return secure ? await SecureStore.getItemAsync(TOKEN_KEY) : await AsyncStorage.getItem(TOKEN_KEY);
	} catch {
		return null;
	}
};

export const setToken = async (token: string | null) => {
	try {
		if (secure) {
			if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
			else await SecureStore.deleteItemAsync(TOKEN_KEY);
		} else if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
		else await AsyncStorage.removeItem(TOKEN_KEY);
	} catch {
		/* storage blocked: the session lasts until the app closes */
	}
};

export const getJson = async <T,>(key: string): Promise<T | null> => {
	try {
		const raw = await AsyncStorage.getItem(key);
		return raw ? (JSON.parse(raw) as T) : null;
	} catch {
		return null;
	}
};

export const setJson = async (key: string, value: unknown) => {
	try {
		if (value === null || value === undefined) await AsyncStorage.removeItem(key);
		else await AsyncStorage.setItem(key, JSON.stringify(value));
	} catch {
		/* storage blocked */
	}
};

export const getString = async (key: string): Promise<string | null> => {
	try {
		return await AsyncStorage.getItem(key);
	} catch {
		return null;
	}
};

export const setString = async (key: string, value: string | null) => {
	try {
		if (value === null) await AsyncStorage.removeItem(key);
		else await AsyncStorage.setItem(key, value);
	} catch {
		/* storage blocked */
	}
};

/** Signing out: nothing of this person stays for the next one (as the web's clearSessionStorage). */
export const clearSession = async () => {
	await setToken(null);
	try {
		const keys = await AsyncStorage.getAllKeys();
		const theirs = keys.filter((k) => k !== THEME_KEY);
		if (theirs.length) await AsyncStorage.multiRemove(theirs);
	} catch {
		/* storage blocked */
	}
};
