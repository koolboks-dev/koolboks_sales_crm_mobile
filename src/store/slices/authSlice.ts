import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

// The signed-in person, as the web's authSlice (store/slices/authSlice.ts).
export interface User {
	_id: string;
	id: string;
	email: string;
	name: string;
	firstName?: string;
	lastName?: string;
	avatar?: string;
	role?: string | { _id?: string; id?: string; roleName: string; permissions: unknown[]; allBucketAccess?: boolean };
	isTeamMember?: boolean;
	isSupervisor?: boolean;
	userId?: string;
	companyId?: string;
	companyName?: string;
	company?: { _id?: string; companyName?: string; [key: string]: unknown };
	phone?: string;
	[key: string]: unknown;
}

interface AuthState {
	user: User | null;
	token: string | null;
	/** The saved session has been read from the phone (until then: the splash). */
	restored: boolean;
}

const initialState: AuthState = { user: null, token: null, restored: false };

const authSlice = createSlice({
	name: 'auth',
	initialState,
	reducers: {
		login: (state, action: PayloadAction<{ user: User; token: string }>) => {
			state.user = action.payload.user;
			state.token = action.payload.token;
			state.restored = true;
		},
		restored: (state, action: PayloadAction<{ user: User; token: string } | null>) => {
			state.user = action.payload?.user ?? null;
			state.token = action.payload?.token ?? null;
			state.restored = true;
		},
		updateUser: (state, action: PayloadAction<Partial<User>>) => {
			if (state.user) state.user = { ...state.user, ...action.payload };
		},
		logout: (state) => {
			state.user = null;
			state.token = null;
			state.restored = true;
		},
	},
});

export const { login, restored, updateUser, logout } = authSlice.actions;
export default authSlice.reducer;
