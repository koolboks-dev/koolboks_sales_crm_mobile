import React, { createContext, useCallback, useContext, useEffect } from 'react';
import { Alert } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/store/store';
import { login as loginAction, logout as logoutAction, restored, type User } from '@/store/slices/authSlice';
import { clearPrivileges, setPrivileges, type UserPrivileges } from '@/store/slices/privilegeSlice';
import { baseApi, onTokenExpired, resetTokenExpired } from '@/store/services/baseApi';
import { authApi } from '@/store/services/authApi';
import { clearSession, getJson, getToken, PRIVILEGES_KEY, setJson, setToken, USER_KEY } from '@/lib/storage';

interface AuthContextValue {
	user: User | null;
	isAuthenticated: boolean;
	/** The saved session has been read (false: still on the splash). */
	ready: boolean;
	signIn: (user: User, token: string, privileges: UserPrivileges | null) => Promise<void>;
	signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * The web's AuthContext + authSlice on a phone: the session is kept on the
 * device (the token in the keychain) and read back when the app opens.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
	const dispatch = useAppDispatch();
	const { user, token, restored: ready } = useAppSelector((s) => s.auth);
	const userPrivileges = useAppSelector((s) => s.privilege.userPrivileges);

	// Opening the app: the last session, if there is one.
	useEffect(() => {
		(async () => {
			const [t, u, p] = await Promise.all([getToken(), getJson<User>(USER_KEY), getJson<UserPrivileges>(PRIVILEGES_KEY)]);
			if (t && u) {
				if (p) dispatch(setPrivileges(p));
				dispatch(restored({ user: u, token: t }));
			} else dispatch(restored(null));
		})();
	}, [dispatch]);

	// Kept on the phone as they change (a role updated, a profile edit).
	useEffect(() => {
		if (ready && user) void setJson(USER_KEY, user);
	}, [ready, user]);
	useEffect(() => {
		if (ready && userPrivileges) void setJson(PRIVILEGES_KEY, userPrivileges);
	}, [ready, userPrivileges]);

	const signIn = useCallback(
		async (u: User, t: string, privileges: UserPrivileges | null) => {
			// A clean start: nothing cached from whoever used this phone before.
			await clearSession();
			dispatch(baseApi.util.resetApiState());
			await setToken(t);
			await setJson(USER_KEY, u);
			if (privileges) {
				await setJson(PRIVILEGES_KEY, privileges);
				dispatch(setPrivileges(privileges));
			}
			resetTokenExpired();
			dispatch(loginAction({ user: u, token: t }));
		},
		[dispatch],
	);

	const signOut = useCallback(async () => {
		// The server ends the session; signing out on the phone goes ahead even if that fails.
		if (user?.id) {
			const end = user.isTeamMember ? authApi.endpoints.teamMemberLogout : authApi.endpoints.logout;
			try {
				await dispatch(end.initiate({ userId: user.id })).unwrap();
			} catch {
				/* offline or already ended */
			}
		}
		await clearSession();
		dispatch(logoutAction());
		dispatch(clearPrivileges());
		dispatch(baseApi.util.resetApiState());
	}, [dispatch, user]);

	// The API said the session ran out (419): "Token Expired", then sign in again.
	useEffect(
		() =>
			onTokenExpired(() => {
				Alert.alert('Token Expired', 'Your session has expired. Please click OK to log out and sign in again.', [{ text: 'OK', onPress: () => void signOut() }], { cancelable: false });
			}),
		[signOut],
	);

	return (
		<AuthContext.Provider value={{ user, isAuthenticated: Boolean(user && token), ready, signIn, signOut }}>{children}</AuthContext.Provider>
	);
}

export const useAuth = () => {
	const ctx = useContext(AuthContext);
	if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
	return ctx;
};
