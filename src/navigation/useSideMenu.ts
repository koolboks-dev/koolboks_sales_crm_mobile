import { usePathname } from 'expo-router';
import { usePrivilege, type ModuleId } from '@/contexts/PrivilegeContext';
import { DEPARTMENT_HOME, useActiveDepartment, useDepartmentSwitching } from '@/hooks/useActiveDepartment';
import { useGetFormDepartmentCountsQuery, useGetItPeopleQuery, useGetLeaveAccessQuery, type FormDepartment } from '@/store/services/shellApi';
import { moduleByName, moduleForPath, PERMISSION_MODULES, seesServiceRequests, type DepartmentCode } from '@/utils/permissionModules';
import { CHAT_SCREEN_DEPARTMENTS, departmentChatPath, type ScopedDepartment } from './chatShares';
import { DEPARTMENT_LIVE_CHAT_IDS, googleSubItems, navItems, settingsSubItems, type NavItem, type SubNavItem } from './navItems';

// What the side menu shows: the web's DashboardSideNav filtering, rule for rule
// (koolboks_sales_crm_web/components/ui/DashboardSideNav.tsx). One department
// at a time (the header's switch); its screens the role opens; shared ones.

/** Departments whose menu has no Google (Drive screens, storage meter). */
const NO_GOOGLE_DEPARTMENTS: DepartmentCode[] = ['SALES', 'REPOSSESSION', 'CREDIT', 'SCRAP4NEW', 'KOOLSPACE', 'FINANCE', 'KYC', 'IT_SUPPORT', 'INVENTORY', 'KOOLENERGIES', 'DEBIT_MANDATES', 'CHAT_ADMIN'];
/** What else the Forms area's menu shows. */
const FORMS_AREA_SHARED = ['support', 'it-starters-leavers', 'chats', 'settings'];
/** Team chat, Surveys and Announcements share one "Communication" dropdown (when more than one of them shows). */
const COMMS_IDS = ['announcements', 'surveys', 'chats'];
const CUSTOMER_INTEREST_ITEMS = ['customer-interests', 'koolspace-customer-interests'];
const CUSTOMER_INTEREST_MODULES = ['salesSupport', 'assignProspects', 'ksAllOrders', 'ksDashboard', 'ksProcurement'] as const;
/** My day, My progress…: every agent's own screens (the HQ account has none). */
export const PERSONAL_ITEMS = ['home', 'performance', 'my-scorecard', 'add-prospect', 'my-prospects', 'marketplace-customers', 'sales-koolspace-orders', 'leave'];

const subModuleMapping: Record<string, ModuleId> = {
	'general-settings-tab': 'systemSetting',
	'permission-tab': 'permission',
	'company-details-tab': 'systemSetting',
	'roles-tab': 'roles',
	'audit-logs-tab': 'auditLog',
	'departments-tab': 'departments',
	'reporting-lines-tab': 'teamMembers',
	'chat-team-members-tab': 'teamMembers',
	'chat-screen-access-tab': 'chatScreenAccess',
};

export const departmentOf = (item: NavItem): DepartmentCode => {
	if (item.department === 'FORMS') return 'SHARED';
	if (item.department) return item.department;
	if (item.id === 'settings') return 'SHARED';
	if (PERSONAL_ITEMS.includes(item.id)) return 'SALES';
	return moduleForPath(item.path)?.department ?? 'SHARED';
};
const moduleFor = (item: NavItem): ModuleId | undefined => moduleForPath(item.path)?.id;

/** The menu's name for a permission module ("Jobs" → "Service requests"). */
export const navLabelForModule = (moduleName: string): string | undefined => {
	const m = moduleByName(moduleName);
	if (!m) return undefined;
	return navItems.find((i) => moduleFor(i) === m.id)?.label;
};

/** One line of the menu: an item, an item with a dropdown (Settings, Google, Communication, Leave), or a section (Chat Admin's Inbox…). */
export type MenuEntry =
	| { kind: 'item'; item: NavItem }
	| { kind: 'dropdown'; item: NavItem; subItems: SubNavItem[] }
	| { kind: 'section'; name: string; items: NavItem[] }
	| { kind: 'loading'; id: string };

export function useSideMenu() {
	const pathname = usePathname() ?? '';
	const { canAccess, isAdmin, isSuperAdmin, seesAllDepartments, departments, departmentsReady, isLoading: privilegesLoading, moduleShares } = usePrivilege();
	const { active: activeDept, canSwitchAll, workspace, formsAccess } = useActiveDepartment();
	const switching = useDepartmentSwitching();
	const inFormsArea = workspace === 'FORMS';
	const leaveAccess = useGetLeaveAccessQuery(undefined, { skip: activeDept !== 'SALES' }).data?.data;
	const formCountsQuery = useGetFormDepartmentCountsQuery(undefined, { skip: !canAccess('forms', 'view') });
	const formCounts = formCountsQuery.data?.data;
	const showGoogle = Boolean(activeDept) && !NO_GOOGLE_DEPARTMENTS.includes(activeDept as DepartmentCode);
	const itPeople = useGetItPeopleQuery({ state: 'open' }).data;
	const showStartersLeavers = activeDept !== 'IT_SUPPORT' && Boolean(itPeople?.can.raise || itPeople?.can.seeAll || (itPeople?.data.length ?? 0) > 0);
	const inDepartment = (code: DepartmentCode) => code === 'SHARED' || (departmentsReady && (seesAllDepartments || canSwitchAll || departments.some((d) => d.code === code)));
	const sharedInto = (moduleId: ModuleId | undefined, code: string | undefined) => {
		const m = moduleId ? PERMISSION_MODULES.find((x) => x.id === moduleId) : undefined;
		return Boolean(m && code && m.department === 'CHAT_ADMIN' && code !== 'CHAT_ADMIN' && moduleShares[m.name]?.includes(code));
	};

	const getVisibleSubItems = (items: SubNavItem[]) =>
		items.filter((s) => {
			if (s.restrictedToAdmin && !isAdmin) return false;
			if (s.superAdminOnly && !isSuperAdmin) return false;
			if (s.onlyIn && activeDept !== s.onlyIn) return false;
			const moduleId = subModuleMapping[s.id];
			return moduleId ? canAccess(moduleId, 'view') : true;
		});

	const visible: NavItem[] = [];
	let hasRestricted = false;
	navItems.forEach((item) => {
		let isRestricted = false;
		if (isSuperAdmin && PERSONAL_ITEMS.includes(item.id) && item.id !== 'leave') return;
		const moduleId = moduleFor(item);
		if (inFormsArea ? item.department !== 'FORMS' && !FORMS_AREA_SHARED.includes(item.id) : item.department === 'FORMS') return;
		if (item.id === 'forms-dashboard' && !formsAccess) return;
		if (item.departmentForms && formCountsQuery.isLoading) return void visible.push({ ...item, loading: true });
		if (item.departmentForms && !(formCounts?.[item.department as FormDepartment] ?? 0)) return;
		const itemDept = departmentOf(item);
		const sharedHere = itemDept === 'CHAT_ADMIN' && sharedInto(moduleId, activeDept);
		if (itemDept !== 'SHARED' && activeDept && itemDept !== activeDept && !sharedHere) return;
		if (item.id === 'chat-admin-conversations' && activeDept && ['CUSTOMER_SUCCESS', 'SALES', 'CREDIT', 'COMMUNITY_MANAGERS'].includes(activeDept)) return;
		if (item.id === 'google' && !showGoogle) return;
		if (item.id === 'it-starters-leavers' && !showStartersLeavers) return;
		if (item.id === 'support' && activeDept === 'IT_SUPPORT') return;
		if (activeDept && activeDept !== 'SALES' && item.id === 'surveys') return;
		const dependsOnPrivileges = Boolean(moduleId) || CUSTOMER_INTEREST_ITEMS.includes(item.id) || item.id === 'settings' || item.id === 'aftersales-jobs';
		const unsure = (!departmentsReady && itemDept !== 'SHARED') || (privilegesLoading && dependsOnPrivileges && !(moduleId && canAccess(moduleId, 'view')));
		if (unsure) return void visible.push({ ...item, loading: true });
		if (!inDepartment(itemDept) && !sharedHere) isRestricted = true;
		else if (item.id === 'attendance' && !isAdmin && !isSuperAdmin) isRestricted = true;
		else if (CUSTOMER_INTEREST_ITEMS.includes(item.id) && !isAdmin && !isSuperAdmin && !CUSTOMER_INTEREST_MODULES.some((m) => canAccess(m, 'view'))) isRestricted = true;
		else if (item.id === 'aftersales-jobs' && !seesServiceRequests(canAccess)) isRestricted = true;
		else if (item.id === 'settings') {
			if (!getVisibleSubItems(settingsSubItems).length) isRestricted = true;
		} else if (moduleId && !canAccess(moduleId, 'view')) isRestricted = true;
		if (!isRestricted && sharedHere && activeDept && CHAT_SCREEN_DEPARTMENTS.includes(activeDept as ScopedDepartment)) {
			visible.push({ ...item, path: departmentChatPath(activeDept as ScopedDepartment, item.path) });
		} else if (!isRestricted) visible.push(item);
		else hasRestricted = true;
	});

	// A department's own Live chat joins the Inbox section of its shared chat screens; sections sit together.
	if (visible.some((i) => i.section === 'Inbox')) {
		visible.forEach((it, k) => {
			if (DEPARTMENT_LIVE_CHAT_IDS.includes(it.id) && !it.section) visible[k] = { ...it, section: 'Inbox' };
		});
	}
	const sectioned = visible.filter((i) => i.section);
	if (sectioned.length) {
		const at = visible.findIndex((i) => i.section);
		const order = [...new Set(sectioned.map((i) => i.section))];
		const rest = visible.filter((i) => !i.section);
		rest.splice(at, 0, ...order.flatMap((name) => sectioned.filter((i) => i.section === name)));
		visible.splice(0, visible.length, ...rest);
	}
	if (inFormsArea) visible.sort((x, y) => Number(x.department !== 'FORMS') - Number(y.department !== 'FORMS'));

	// Team chat, Surveys and Announcements: one "Communication" dropdown where the first of them was.
	const commsLoading = visible.some((i) => COMMS_IDS.includes(i.id) && i.loading);
	const commsItems = visible.filter((i) => COMMS_IDS.includes(i.id) && !i.loading);
	if (commsLoading || commsItems.length > 1) {
		const at = visible.findIndex((i) => COMMS_IDS.includes(i.id));
		const rest = visible.filter((i) => !COMMS_IDS.includes(i.id));
		rest.splice(at, 0, { id: 'comms', label: 'Communication', icon: 'comms', path: commsLoading ? '' : commsItems[0]!.path, loading: commsLoading || undefined });
		visible.splice(0, visible.length, ...rest);
	}
	const commsSubItems: SubNavItem[] = commsItems.length > 1 ? commsItems.map((i) => ({ id: i.id, label: i.label, icon: i.icon, path: i.path })) : [];

	// Leave: its tabs as a dropdown (each shown to whoever has it: /leave/access).
	const leaveSubItems: SubNavItem[] = leaveAccess
		? [
				...(leaveAccess.self !== false ? [{ id: 'leave-mine', label: 'My leave', icon: 'leave', path: '/sales/leave' }] : []),
				...(leaveAccess.approver || leaveAccess.edit ? [{ id: 'leave-team', label: 'Team leave', icon: 'leave-team', path: '/sales/leave?tab=team' }] : []),
				...(leaveAccess.view ? [{ id: 'leave-all', label: 'All leave', icon: 'leave-all', path: '/sales/leave?tab=all' }] : []),
				...(leaveAccess.edit ? [{ id: 'leave-types', label: 'Leave types', icon: 'leave-types', path: '/sales/leave?tab=settings' }] : []),
			]
		: [];
	const visibleSettingsSubItems = getVisibleSubItems(settingsSubItems);

	if (visible.length === 0 && hasRestricted) visible.push({ id: 'access-restricted', label: 'Access Restricted', icon: 'lock', path: '#', isRestricted: true });

	const menuLoading = switching || visible.some((i) => i.loading);
	const entries: MenuEntry[] = [];
	for (let i = 0; i < visible.length; i++) {
		const item = visible[i]!;
		if (item.loading) {
			entries.push({ kind: 'loading', id: item.id });
			continue;
		}
		if (item.section) {
			const members: NavItem[] = [];
			while (i < visible.length && visible[i]!.section === item.section) members.push(visible[i++]!);
			i--;
			entries.push({ kind: 'section', name: item.section, items: members });
			continue;
		}
		const sub =
			item.id === 'settings' ? visibleSettingsSubItems : item.id === 'google' ? googleSubItems : item.id === 'comms' ? commsSubItems : item.id === 'leave' && leaveSubItems.length > 1 ? leaveSubItems : null;
		entries.push(sub ? { kind: 'dropdown', item, subItems: sub } : { kind: 'item', item });
	}

	// On a department's start page their role doesn't open: the first page of their menu instead.
	const firstOpenPath = visible.find((i) => !i.loading && !i.isRestricted && i.path !== '#')?.path;
	const startPage = activeDept ? (DEPARTMENT_HOME as Record<string, string>)[activeDept] : undefined;
	const redirectTo =
		!menuLoading && pathname === startPage && firstOpenPath && firstOpenPath !== pathname && !visible.some((i) => i.path === pathname) ? firstOpenPath : null;

	return { entries, loading: menuLoading, redirectTo, settingsSubItems: visibleSettingsSubItems };
}
