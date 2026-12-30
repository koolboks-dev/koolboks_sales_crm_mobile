import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

// The signed-in role and its permissions: the web's privilegeSlice, unchanged
// rules (store/slices/privilegeSlice.ts). Storage is done by the AuthProvider.
export type { ModuleId } from '@/utils/permissionModules';

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete';

export interface RoleModulePermission {
	id: string;
	moduleName: string;
	access: boolean;
	/** A module's actions ticked for the role (Service requests: reassign_rmc, download_report). */
	actions?: string[];
	permissions: {
		view: boolean;
		edit: boolean;
		delete: boolean;
		create: boolean;
	};
}

export interface UserRole {
	roleName: string;
	permissions: RoleModulePermission[];
	id?: string;
	description?: string;
	allBucketAccess?: boolean;
}

export interface UserPrivileges {
	userId: string;
	roleId: string;
	role: UserRole | null;
}

interface PrivilegeState {
	userPrivileges: UserPrivileges | null;
	isLoading: boolean;
}

const initialState: PrivilegeState = { userPrivileges: null, isLoading: false };

const privilegeSlice = createSlice({
	name: 'privilege',
	initialState,
	reducers: {
		setPrivileges: (state, action: PayloadAction<UserPrivileges>) => {
			state.userPrivileges = action.payload;
			state.isLoading = false;
		},
		clearPrivileges: (state) => {
			state.userPrivileges = null;
			state.isLoading = false;
		},
		setLoading: (state, action: PayloadAction<boolean>) => {
			state.isLoading = action.payload;
		},
	},
});

export const { setPrivileges, clearPrivileges, setLoading } = privilegeSlice.actions;
export default privilegeSlice.reducer;

type S = { privilege: PrivilegeState };
export const selectUserPrivileges = (state: S) => state.privilege.userPrivileges;
export const selectIsPrivilegeLoading = (state: S) => state.privilege.isLoading;
const MANAGER_ROLES = ['national sales manager', 'regional sales manager', 'business unit head', 'dsa lead'];
const ADMIN_NAMES = ['administrator', 'admin', 'super admin', 'super_admin', 'superadmin'];

export const selectIsAdmin = (state: S) => {
	const privileges = state.privilege.userPrivileges;
	if (!privileges) return false;
	const roleName = (privileges.role?.roleName ?? '').toLowerCase().trim();
	if (MANAGER_ROLES.includes(roleName)) return true;
	return ADMIN_NAMES.includes(roleName) || privileges.roleId === 'administrator';
};

/** Administrator or super admin: every module, whatever the role list says. */
export const selectIsFullAdmin = (state: S) => {
	const privileges = state.privilege.userPrivileges;
	if (!privileges) return false;
	const name = (privileges.role?.roleName ?? '').toLowerCase().trim();
	return ADMIN_NAMES.includes(name) || privileges.roleId === 'administrator';
};

export const selectIsSuperAdmin = (state: S) => {
	const privileges = state.privilege.userPrivileges;
	if (!privileges) return false;
	const roleName = (privileges.role?.roleName || '').toLowerCase().trim();
	return ['super admin', 'super_admin', 'superadmin'].includes(roleName);
};
