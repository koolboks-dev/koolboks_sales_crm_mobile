import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useAppDispatch, useAppSelector } from '@/store/store';
import { useGetRolesByCompanyIdQuery } from '@/store/services/shellApi';
import { useGetMyDepartmentsQuery, type MyDepartment, type MyDepartments } from '@/store/services/departmentsApi';
import { updateUser } from '@/store/slices/authSlice';
import {
	selectIsAdmin,
	selectIsFullAdmin,
	selectIsPrivilegeLoading,
	selectIsSuperAdmin,
	selectUserPrivileges,
	setPrivileges,
	type PermissionAction,
	type RoleModulePermission,
	type UserPrivileges,
} from '@/store/slices/privilegeSlice';
import { PERMISSION_MODULES, type DepartmentCode, type ModuleId } from '@/utils/permissionModules';
import { DEPARTMENTS_KEY, getJson, setJson } from '@/lib/storage';

// The web's contexts/PrivilegeContext.tsx, rule for rule: departments are the
// first layer (a department's modules open only for people in it), then the
// role they hold in each department (Settings → Permission). The API enforces
// the same rules; this decides what the menus and screens offer.

export type { ModuleId, PermissionAction, RoleModulePermission, UserPrivileges };

export type ModuleActionKey = 'reassign_rmc' | 'assign_engineer' | 'all_engineers' | 'job_filters' | 'customer_visits' | 'download_report' | 'rmc_comments_view' | 'rmc_comments_edit' | 'rate_engineer' | 'components_needed_edit' | 'send_back_cs' | 'clone_job' | 'approve_waybill_exception' | 'approve_amendment' | 'cleaning_work' | 'qc_work' | 'set_qc_workload' | 'all_payments' | 'assign_rmc' | 'request_delete';
/** The roles with Service requests' More filters and a customer's other visits until their ticks are set (the API's SUPERVISOR_ROLE). */
const SUPERVISOR_ROLE = /admin|assistant admin|administrative assistant|installation manager/i;

interface PrivilegeContextType {
	userPrivileges: UserPrivileges | null;
	isLoading: boolean;
	hasPermission: (moduleId: ModuleId) => boolean;
	canAccess: (moduleId: ModuleId, action?: PermissionAction) => boolean;
	canAction: (moduleId: ModuleId, key: ModuleActionKey) => boolean;
	isAdmin: boolean;
	isSuperAdmin: boolean;
	isDepartmentAdmin: boolean;
	seesAllDepartments: boolean;
	allBucketAccess: boolean;
	departments: MyDepartment[];
	hasNoDepartment: boolean;
	departmentsReady: boolean;
	moduleShares: Record<string, string[]>;
}

const PrivilegeContext = createContext<PrivilegeContextType | undefined>(undefined);

export function PrivilegeProvider({ children }: { children: React.ReactNode }) {
	const dispatch = useAppDispatch();
	const userPrivileges = useAppSelector(selectUserPrivileges);
	const isLoading = useAppSelector(selectIsPrivilegeLoading);
	const isAdmin = useAppSelector(selectIsAdmin);
	const isSuperAdminByRole = useAppSelector(selectIsSuperAdmin);
	const isFullAdmin = useAppSelector(selectIsFullAdmin);
	const { user } = useAuth();
	const companyId = user?.companyId || user?.company?._id || '';

	const { data: rolesData } = useGetRolesByCompanyIdQuery(companyId, { skip: !companyId });

	// Departments: always asked again for whoever is signed in; offline, this person's own last answer.
	const userKey = String(user?.id ?? user?._id ?? '');
	const { data: myDepartmentsData, isError: departmentsFailed, isFetching: departmentsFetching } = useGetMyDepartmentsQuery(undefined, { skip: !user, refetchOnMountOrArgChange: true });
	// Kept per person: someone else signing in on this phone never gets it.
	const [cache, setCache] = useState<{ key: string; data: MyDepartments } | null>(null);
	const cachedDepartments = cache && cache.key === userKey ? cache.data : null;
	useEffect(() => {
		if (!userKey) return;
		getJson<MyDepartments>(DEPARTMENTS_KEY(userKey)).then((data) => data && setCache({ key: userKey, data }));
	}, [userKey]);
	useEffect(() => {
		const data = myDepartmentsData?.data;
		if (!data || !userKey) return;
		void setJson(DEPARTMENTS_KEY(userKey), data).then(() => setCache({ key: userKey, data }));
	}, [myDepartmentsData, userKey]);
	const deptInfo = (!departmentsFetching ? myDepartmentsData?.data : null) ?? (departmentsFailed ? cachedDepartments : null);

	const isDepartmentAdmin = Boolean(deptInfo?.departmentAdmin);
	const isSuperAdmin = isSuperAdminByRole || Boolean(deptInfo?.superAdmin) || deptInfo?.departmentAdmin === 'SALES';
	const seesAllDepartments = (isSuperAdminByRole || Boolean(deptInfo?.superAdmin) || isFullAdmin || Boolean(deptInfo?.bypass)) && !isDepartmentAdmin;
	const mainRoleId = userPrivileges?.roleId || userPrivileges?.role?.id || (userPrivileges?.role as { _id?: string } | null)?._id;

	// The role's permissions as they are now (an admin changed them since sign-in).
	useEffect(() => {
		if (!rolesData?.roles || !userPrivileges?.role) return;
		const currentRoleId = userPrivileges.roleId || userPrivileges.role.id || (userPrivileges.role as { _id?: string })._id;
		const currentRoleName = (userPrivileges.role.roleName || (userPrivileges.role as { name?: string }).name || '').trim().toLowerCase();
		const matchingRole = currentRoleId
			? rolesData.roles.find((r) => (r._id && r._id === currentRoleId) || (r.id && r.id === currentRoleId))
			: rolesData.roles.find((r) => Boolean(currentRoleName) && (r.roleName || (r as { name?: string }).name || '').trim().toLowerCase() === currentRoleName);
		if (
			matchingRole &&
			(JSON.stringify(matchingRole.permissions) !== JSON.stringify(userPrivileges.role.permissions) || matchingRole.allBucketAccess !== userPrivileges.role.allBucketAccess)
		) {
			dispatch(
				setPrivileges({
					...userPrivileges,
					roleId: matchingRole._id || matchingRole.id || userPrivileges.roleId,
					role: { ...userPrivileges.role, roleName: userPrivileges.role.roleName, permissions: matchingRole.permissions, allBucketAccess: matchingRole.allBucketAccess },
				}),
			);
			if (user && typeof user.role === 'object') dispatch(updateUser({ role: { ...user.role, permissions: matchingRole.permissions, allBucketAccess: matchingRole.allBucketAccess } }));
		}
	}, [rolesData, userPrivileges, user, dispatch]);

	const normalize = (str?: string) => (str ?? '').replace(/\s+/g, '').toLowerCase();
	const findIn = (permissions: RoleModulePermission[] | undefined, moduleId: ModuleId) => {
		const target = normalize(PERMISSION_MODULES.find((m) => m.id === moduleId)?.name ?? moduleId);
		return permissions?.find((p) => normalize(p.moduleName) === target);
	};
	const findModulePermission = (moduleId: ModuleId) => findIn(userPrivileges?.role?.permissions, moduleId);

	/** The permissions of their role in one department: live from the roles list when it has it. */
	const permissionsIn = (d: MyDepartment): RoleModulePermission[] | undefined => {
		if (d.roleId && d.roleId === mainRoleId) return userPrivileges?.role?.permissions;
		const live = rolesData?.roles?.find((r) => (r._id ?? r.id) === d.roleId);
		return live?.permissions ?? d.permissions;
	};

	const allows = (p: RoleModulePermission, action?: PermissionAction) =>
		!action || action === 'view' ? Boolean(p.access || p.permissions?.view) : Boolean(p.permissions?.[action]);

	/** The entries that apply to a module: their role's, in every department of theirs it belongs to. */
	const entriesFor = (moduleId: ModuleId): RoleModulePermission[] => {
		const mod = PERMISSION_MODULES.find((m) => m.id === moduleId);
		if (!deptInfo || !mod) {
			const p = findModulePermission(moduleId);
			return p ? [p] : [];
		}
		const shared = deptInfo.moduleShares?.[mod.name] ?? [];
		const memberships = deptInfo.departments.filter(
			(d) => mod.department === 'SHARED' || d.code === mod.department || Boolean(mod.alsoIn?.includes(d.code as DepartmentCode)) || shared.includes(d.code),
		);
		if (!memberships.length) {
			// "Switch Department": any department, with what the person's own role allows there (as the API).
			const own = findModulePermission('switchDepartment');
			if (own && allows(own)) {
				const p = findModulePermission(moduleId);
				return p ? [p] : [];
			}
		}
		return memberships.map((d) => findIn(permissionsIn(d), moduleId)).filter((p): p is RoleModulePermission => Boolean(p));
	};

	const hasPermission = (moduleId: ModuleId) => {
		if (!userPrivileges) return false;
		if (isFullAdmin || deptInfo?.bypass) return true;
		return entriesFor(moduleId).some((p) => allows(p));
	};

	const canAccess = (moduleId: ModuleId, action?: PermissionAction) => {
		if (!userPrivileges) return false;
		if (isFullAdmin || deptInfo?.bypass) return true;
		return entriesFor(moduleId).some((p) => allows(p, action));
	};

	const canAction = (moduleId: ModuleId, key: ModuleActionKey): boolean => {
		if (!userPrivileges) return false;
		if (isFullAdmin || deptInfo?.bypass) return true;
		return entriesFor(moduleId).some((p) => {
			if (!allows(p)) return false;
			if (Array.isArray(p.actions)) return p.actions.includes(key);
			if (moduleId === 'repoReturns') return Boolean(p.permissions?.delete) || (Boolean(p.permissions?.edit) && (key === 'cleaning_work' || key === 'qc_work'));
			if (moduleId !== 'jobs') return false;
			const edit = Boolean(p.permissions?.edit);
			if (key === 'job_filters' || key === 'customer_visits') return SUPERVISOR_ROLE.test(userPrivileges.role?.roleName || '');
			return key === 'reassign_rmc' || key === 'assign_engineer'
				? edit || canAccess('assignmentCentre', 'edit')
				: key === 'download_report'
					? edit || canAccess('allJobs', 'view') || canAccess('assignmentCentre', 'edit')
					: false;
		});
	};

	const value: PrivilegeContextType = {
		userPrivileges,
		isLoading,
		hasPermission,
		canAccess,
		canAction,
		isAdmin: isAdmin || isDepartmentAdmin,
		isSuperAdmin,
		isDepartmentAdmin,
		seesAllDepartments,
		allBucketAccess: Boolean(userPrivileges?.role?.allBucketAccess),
		departments: deptInfo?.departments ?? [],
		hasNoDepartment: Boolean(user && deptInfo && !deptInfo.bypass && !isFullAdmin && !isSuperAdmin && deptInfo.departments.length === 0),
		departmentsReady: Boolean(deptInfo),
		moduleShares: deptInfo?.moduleShares ?? {},
	};

	return <PrivilegeContext.Provider value={value}>{children}</PrivilegeContext.Provider>;
}

export const usePrivilege = () => {
	const ctx = useContext(PrivilegeContext);
	if (!ctx) throw new Error('usePrivilege must be used within a PrivilegeProvider');
	return ctx;
};

/** What the signed-in role allows on one module: const can = useCan('customers'); can.create && … */
export const useCan = (moduleId: ModuleId) => {
	const { canAccess } = usePrivilege();
	return { view: canAccess(moduleId, 'view'), create: canAccess(moduleId, 'create'), edit: canAccess(moduleId, 'edit'), delete: canAccess(moduleId, 'delete') };
};
