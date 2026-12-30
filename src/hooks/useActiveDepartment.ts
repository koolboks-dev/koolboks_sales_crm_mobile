import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'expo-router';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useCrmAccess } from '@/hooks/useCrmAccess';
import { moduleForPath, type DepartmentCode } from '@/utils/permissionModules';
import { ACTIVE_DEPARTMENT_KEY, getString, IN_FORMS_KEY, setString } from '@/lib/storage';

// The web's hooks/useActiveDepartment.ts. The department the menu shows:
// people with "Switch Department" (super admin always), or in two or more
// departments, pick it in the header; everyone else sees the department of the
// page they're on, else their first one. Remembered across pages and launches.

export const DEPARTMENT_ORDER: Exclude<DepartmentCode, 'SHARED'>[] = [
	'SALES', 'AFTER_SALES', 'CUSTOMER_SUCCESS', 'COMMUNITY_MANAGERS', 'REPOSSESSION', 'CREDIT', 'SCRAP4NEW', 'KOOLSPACE', 'FINANCE',
	'KYC', 'IT_SUPPORT', 'INVENTORY', 'KOOLENERGIES', 'DEBIT_MANDATES', 'CRM_TEAMSPACE', 'AUTOMATIONS', 'FORMS', 'CHAT_ADMIN',
];
/** Where each department starts. */
export const DEPARTMENT_HOME: Record<Exclude<DepartmentCode, 'SHARED'>, string> = {
	SALES: '/sales/dashboard', AFTER_SALES: '/aftersales/dashboard', CUSTOMER_SUCCESS: '/customer-success/dashboard', COMMUNITY_MANAGERS: '/community-managers/live-chat',
	REPOSSESSION: '/repossession', CREDIT: '/credit/dashboard', SCRAP4NEW: '/scrap4new/dashboard', KOOLSPACE: '/koolspace/dashboard', FINANCE: '/finance/dashboard',
	KYC: '/kyc/dashboard', IT_SUPPORT: '/it-support/dashboard', INVENTORY: '/inventory/dashboard', SOFTWARE: '/software/dashboard', PROCUREMENT: '/procurement/dashboard', LOGISTICS: '/logistics/dashboard', MANDATES: '/mandates/dashboard', COLLECTIONS: '/collections/dashboard', KOOLENERGIES: '/koolenergies/dashboard',
	DEBIT_MANDATES: '/debit-mandates/dashboard', CRM_TEAMSPACE: '/crm-teamspace', AUTOMATIONS: '/automations', FORMS: '/forms', CHAT_ADMIN: '/chat-admin/conversations', BACKEND: '/it-support/app-requests',
};

export type Workspace = Exclude<DepartmentCode, 'SHARED'> | 'FORMS' | 'AUTOMATIONS' | 'CRM_TEAMSPACE';
export const FORMS_HOME = '/forms';
export const AUTOMATIONS_HOME = '/automations';
export const CRM_TEAMSPACE_HOME = '/crm-teamspace';
export const isFormsPath = (p: string) => p === '/forms' || p.startsWith('/forms/');
export const isAutomationsPath = (p: string) => p === '/automations' || p.startsWith('/automations/');
export const isCrmTeamspacePath = (p: string) => p === '/crm-teamspace' || p.startsWith('/crm-teamspace/');
export const workspaceHome = (w: Workspace) => (w === 'FORMS' ? FORMS_HOME : w === 'AUTOMATIONS' ? AUTOMATIONS_HOME : w === 'CRM_TEAMSPACE' ? CRM_TEAMSPACE_HOME : DEPARTMENT_HOME[w]);

const PREFIXES: [string, Exclude<DepartmentCode, 'SHARED'>][] = [
	['/sales', 'SALES'], ['/aftersales', 'AFTER_SALES'], ['/customer-success', 'CUSTOMER_SUCCESS'], ['/community-managers', 'COMMUNITY_MANAGERS'],
	['/repossession', 'REPOSSESSION'], ['/credit', 'CREDIT'], ['/scrap4new', 'SCRAP4NEW'], ['/koolspace', 'KOOLSPACE'], ['/finance', 'FINANCE'],
	['/kyc', 'KYC'], ['/it-support', 'IT_SUPPORT'], ['/inventory', 'INVENTORY'], ['/koolenergies', 'KOOLENERGIES'], ['/debit-mandates', 'DEBIT_MANDATES'],
	['/chat-admin', 'CHAT_ADMIN'],
];

/** The department a page belongs to, or null for shared pages (Settings…). */
export const departmentOfPath = (pathname: string): Exclude<DepartmentCode, 'SHARED'> | null => {
	if (isFormsPath(pathname) || isAutomationsPath(pathname) || isCrmTeamspacePath(pathname)) return null;
	for (const [prefix, code] of PREFIXES) if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return code;
	const d = moduleForPath(pathname)?.department;
	return d && d !== 'SHARED' ? d : null;
};
export const workspaceOfPath = (pathname: string): Workspace | null =>
	isFormsPath(pathname) ? 'FORMS' : isAutomationsPath(pathname) ? 'AUTOMATIONS' : isCrmTeamspacePath(pathname) ? 'CRM_TEAMSPACE' : departmentOfPath(pathname);

// ------------------------------------------- the remembered choice (in memory + on the phone)

type Snapshot = { stored: DepartmentCode | null; inForms: boolean };
let snapshot: Snapshot = { stored: null, inForms: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
	listeners.add(l);
	return () => {
		listeners.delete(l);
	};
};
let loaded = false;
const loadOnce = () => {
	if (loaded) return;
	loaded = true;
	Promise.all([getString(ACTIVE_DEPARTMENT_KEY), getString(IN_FORMS_KEY)]).then(([d, f]) => {
		snapshot = { stored: (d as DepartmentCode | null) ?? null, inForms: f === '1' };
		emit();
	});
};
/** Signing out forgets the choice (the next person starts on their own department). */
export const resetActiveDepartment = () => {
	snapshot = { stored: null, inForms: false };
	loaded = false;
	emit();
};
const setStored = (code: DepartmentCode) => {
	if (snapshot.stored === code) return;
	snapshot = { ...snapshot, stored: code };
	void setString(ACTIVE_DEPARTMENT_KEY, code);
	emit();
};
const setInForms = (v: boolean) => {
	if (snapshot.inForms === v) return;
	snapshot = { ...snapshot, inForms: v };
	void setString(IN_FORMS_KEY, v ? '1' : '0');
	emit();
};

export function useActiveDepartment() {
	const { canAccess, seesAllDepartments, isSuperAdmin, departments, departmentsReady } = usePrivilege();
	const pathname = usePathname() ?? '';
	useEffect(loadOnce, []);
	const { stored, inForms: lastInForms } = useSyncExternalStore(subscribe, () => snapshot);
	const canSwitchAll = seesAllDepartments || canAccess('switchDepartment', 'view');
	const canSwitch = canSwitchAll || departments.length > 1;
	const available = departmentsReady ? DEPARTMENT_ORDER.filter((c) => canSwitchAll || departments.some((d) => d.code === c)) : [];
	const formsAccess = canAccess('forms', 'view') || canAccess('meetingScheduler', 'view') || canAccess('adverts', 'view');
	const automationsAccess = isSuperAdmin || canAccess('automations', 'view') || canAccess('automationsConnections', 'view');
	const crmTeamspaceAccess = useCrmAccess().access;
	const inForms = isFormsPath(pathname);
	const inAutomations = isAutomationsPath(pathname);
	const inCrmTeamspace = isCrmTeamspacePath(pathname);
	const fromPath = departmentOfPath(pathname);
	const active: Exclude<DepartmentCode, 'SHARED'> | undefined =
		(fromPath && available.includes(fromPath) ? fromPath : undefined) ??
		(stored && (available as DepartmentCode[]).includes(stored) ? (stored as Exclude<DepartmentCode, 'SHARED'>) : undefined) ??
		available[0];

	const setActive = useCallback((code: DepartmentCode) => setStored(code), []);

	// Opening a page of another department makes it the active one.
	useEffect(() => {
		if (fromPath && fromPath !== stored && available.includes(fromPath)) setStored(fromPath);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [fromPath]);

	// Remembered as you move: in the Forms area, or in a department; a shared page keeps the last one.
	useEffect(() => {
		const shared = !inForms && !inAutomations && !inCrmTeamspace && !fromPath;
		setInForms(inForms || (shared && snapshot.inForms));
	}, [inForms, inAutomations, inCrmTeamspace, fromPath]);
	const staysInForms = inForms || (!fromPath && lastInForms);
	const workspace: Workspace | undefined =
		inAutomations && automationsAccess ? 'AUTOMATIONS' : inCrmTeamspace && crmTeamspaceAccess ? 'CRM_TEAMSPACE' : staysInForms && formsAccess ? 'FORMS' : active;
	return { active, available, canSwitch, canSwitchAll, setActive, formsAccess, automationsAccess, crmTeamspaceAccess, workspace };
}

// ------------------------------------------------- switching (the loader)

// While the header switch moves to another department, the menu and the page
// show skeletons until that department's page has opened: at least MIN_MS so
// it doesn't flash, never longer than MAX_MS.
const MIN_MS = 450;
const MAX_MS = 10000;
let switching: { to: Workspace; at: number; navigates: boolean } | null = null;
const switchListeners = new Set<() => void>();
const setSwitching = (next: typeof switching) => {
	switching = next;
	switchListeners.forEach((l) => l());
};
export const startDepartmentSwitch = (to: Workspace, navigates: boolean) => setSwitching({ to, at: Date.now(), navigates });

export function useDepartmentSwitching() {
	const pathname = usePathname() ?? '';
	const [current, setCurrent] = useState(switching);
	useEffect(() => {
		const sync = () => setCurrent(switching);
		switchListeners.add(sync);
		return () => {
			switchListeners.delete(sync);
		};
	}, []);
	useEffect(() => {
		if (!current) return;
		const arrived = !current.navigates || workspaceOfPath(pathname) === current.to;
		const wait = arrived ? Math.max(0, MIN_MS - (Date.now() - current.at)) : MAX_MS - (Date.now() - current.at);
		const t = setTimeout(() => switching === current && setSwitching(null), Math.max(0, wait));
		return () => clearTimeout(t);
	}, [current, pathname]);
	return Boolean(current);
}
