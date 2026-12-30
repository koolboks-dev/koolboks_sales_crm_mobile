import { usePathname } from 'expo-router';
import { usePrivilege, type ModuleId } from '@/contexts/PrivilegeContext';
import { useActiveDepartment } from '@/hooks/useActiveDepartment';
import { useCrmAccess } from '@/hooks/useCrmAccess';
import { moduleForPath, seesServiceRequests } from '@/utils/permissionModules';
import { AUTOMATION_SCREENS, AUTOMATION_TABS, crmScreensFor } from './areaMenus';
import { navItems } from './navItems';
import { NO_TAB_BAR } from './routing';

// The phone's bottom tab bar: the web's components/layout/AgentTabBar.tsx and
// tabBarPicks.ts, rule for rule. Each department's preferred tabs (Dashboard
// first), topped up to 4 from its other screens the person can open, at most 5.

export interface Tab {
	href: string;
	label: string;
	/** An icon key of components/ui/NavIcon. */
	icon: string;
	module?: ModuleId;
	id?: string;
}

export const MIN_TABS = 4;
export const MAX_TABS = 5;

export function pickTabs<T extends { href: string }>(preferred: T[], pool: T[], allowed: (t: T) => boolean, min = MIN_TABS, max = MAX_TABS): T[] {
	const out: T[] = [];
	const seen = new Set<string>();
	const add = (t: T) => {
		if (out.length >= max || seen.has(t.href) || !allowed(t)) return;
		seen.add(t.href);
		out.push(t);
	};
	preferred.forEach(add);
	for (const t of pool) {
		if (out.length >= min) break;
		add(t);
	}
	return out;
}

const TABS: Tab[] = [
	{ href: '/sales/home', label: 'Home', icon: 'home', module: 'myDay' },
	{ href: '/sales/customers', label: 'Customers', icon: 'pin' },
	{ href: '/sales/new-lead', label: 'New lead', icon: 'plus-circle' },
	{ href: '/sales/performance', label: 'Progress', icon: 'chart', module: 'myProgress' },
	{ href: '/sales/log', label: 'Log', icon: 'pencil' },
];
const MANAGER_TABS: (Tab & { staffOnly?: boolean })[] = [
	{ href: '/sales/home', label: 'My day', icon: 'home', staffOnly: true },
	{ href: '/sales/dashboard', label: 'Dashboard', icon: 'grid' },
	{ href: '/sales/customers', label: 'Customers', icon: 'pin' },
	{ href: '/sales/reports', label: 'Reports', icon: 'reader' },
	{ href: '/sales/attendance', label: 'Attendance', icon: 'camera' },
];
const AFTER_SALES_TABS: Tab[] = [
	{ href: '/aftersales/dashboard', label: 'Dashboard', icon: 'grid', module: 'afterSalesDashboard' },
	{ href: '/aftersales/my-jobs', label: 'My jobs', icon: 'pencil', module: 'myJobs' },
	{ href: '/aftersales/jobs', label: 'Jobs', icon: 'pin', module: 'jobs' },
];
const REPOSSESSION_TABS: Tab[] = [
	{ href: '/repossession/dashboard', label: 'Dashboard', icon: 'grid', module: 'repoDashboard' },
	{ href: '/repossession/my-assignments', label: 'My work', icon: 'home', module: 'myAssignments' },
	{ href: '/repossession/cases', label: 'Cases', icon: 'pin', module: 'repoCases' },
	{ href: '/repossession/review', label: 'Review', icon: 'support', module: 'caseReview' },
	{ href: '/repossession/expenses', label: 'Expenses', icon: 'reader', module: 'repoExpenses' },
];
const CUSTOMER_SUCCESS_TABS: Tab[] = [
	{ href: '/customer-success/dashboard', label: 'Dashboard', icon: 'grid', module: 'csDashboard' },
	{ href: '/customer-success/inquiries', label: 'Inquiries', icon: 'mail', module: 'csInquiries' },
	{ href: '/customer-success/tickets', label: 'Tickets', icon: 'pin', module: 'csTickets' },
	{ href: '/customer-success/follow-ups', label: 'Follow ups', icon: 'history', module: 'csFollowUps' },
];
const IT_SUPPORT_TABS: Tab[] = [
	{ href: '/it-support/dashboard', label: 'Dashboard', icon: 'grid', module: 'itDashboard' },
	{ href: '/it-support/tickets', label: 'Tickets', icon: 'cs-tickets', module: 'itTickets' },
	{ href: '/it-support/assets', label: 'Assets', icon: 'it-assets', module: 'itAssets' },
	{ href: '/it-support/people', label: 'Starters', icon: 'starters-leavers', module: 'itOnboarding' },
];
const INVENTORY_TABS: Tab[] = [{ href: '/inventory/returns', label: 'Returns', icon: 'boxes', module: 'repoReturns' }];
const DEBIT_MANDATES_TABS: Tab[] = [
	{ href: '/debit-mandates/dashboard', label: 'Dashboard', icon: 'grid', module: 'debitMandates' },
	{ href: '/debit-mandates/payments/paystack', label: 'Payments', icon: 'wallet', module: 'debitMandatesPayments' },
	{ href: '/debit-mandates/integrations', label: 'Integrations', icon: 'network', module: 'debitMandatesIntegrations' },
	{ href: '/debit-mandates/team-members', label: 'Team', icon: 'users-round', module: 'teamMembers' },
];
const FORMS_TABS: Tab[] = [
	{ href: '/forms', label: 'Dashboard', icon: 'grid' },
	{ href: '/forms/all', label: 'Forms', icon: 'pin', module: 'forms' },
	{ href: '/forms/meeting-scheduler', label: 'Meetings', icon: 'calendar', module: 'meetingScheduler' },
	{ href: '/forms/adverts', label: 'Adverts', icon: 'speaker', module: 'adverts' },
];

const DEPARTMENT_PATHS: Record<string, string> = {
	SALES: '/sales/', AFTER_SALES: '/aftersales/', REPOSSESSION: '/repossession', CUSTOMER_SUCCESS: '/customer-success/', CREDIT: '/credit/',
	SCRAP4NEW: '/scrap4new/', KOOLSPACE: '/koolspace/', FINANCE: '/finance', KYC: '/kyc', IT_SUPPORT: '/it-support/', INVENTORY: '/inventory/',
	DEBIT_MANDATES: '/debit-mandates/', CHAT_ADMIN: '/chat-admin/', FORMS: '/forms',
};
const NOT_TABS = ['team-members', 'task-types', 'settings', 'rmcs', 'field-contacts'];
const PERSONAL = ['home', 'performance', 'my-scorecard', 'add-prospect', 'my-prospects', 'leave'];
const SHORT: Record<string, string> = {
	Automations: 'Zaps', 'App connections': 'Apps', 'Zap history': 'History', 'Team members': 'Team', 'Service requests': 'Requests',
	'Maintenance sheet': 'Maintenance', 'Escalation sheet': 'Escalations', 'Customer verification': 'Verification', 'Sales activity': 'Sales',
	'Payment monitoring': 'Payments', 'Customer interests': 'Interests', 'KoolSpace customers': 'Customers',
};
/** Menu icons that make a good tab icon; anything else gets a grid (as the web). */
const TAB_ICONS = new Set(['clipboard', 'sheet', 'escalation', 'hardhat', 'briefcase', 'calendar-days', 'calendar-check', 'map-pinned', 'phone-call', 'history', 'package', 'trend', 'file-chart', 'book-user', 'rmc', 'wallet', 'receipt', 'boxes', 'cs-inquiries', 'cs-tickets', 'cs-sla', 'cs-investigating', 'cs-follow-ups', 'it-assets', 'starters-leavers', 'it-help', 'grid', 'as-dashboard', 'home', 'pin']);

const poolFor = (code: string): Tab[] => {
	const prefix = DEPARTMENT_PATHS[code];
	if (!prefix) return [];
	return navItems
		.filter((i) => i.path.startsWith(prefix) && !i.departmentForms && !NOT_TABS.some((n) => i.id.endsWith(n)))
		.map((i) => ({ id: i.id, href: i.path, label: SHORT[i.label] ?? i.label, icon: TAB_ICONS.has(i.icon) ? i.icon : 'layout-grid' }));
};

export const useShowTabs = () => {
	const { userPrivileges } = usePrivilege();
	const pathname = usePathname() ?? '';
	return Boolean(userPrivileges) && !NO_TAB_BAR.some((p) => pathname === p || pathname.startsWith(`${p}/`));
};

/** The tabs to show (empty: no bar) and which one is open. */
export function useTabs(): { tabs: Tab[]; activeIndex: number } {
	const pathname = usePathname() ?? '';
	const { canAccess, isAdmin, isSuperAdmin, departments, departmentsReady } = usePrivilege();
	const { active, workspace, formsAccess } = useActiveDepartment();
	const show = useShowTabs();
	const crm = useCrmAccess();
	if (!show) return { tabs: [], activeIndex: -1 };

	const manager = isAdmin || isSuperAdmin;
	const allowed = (t: Tab) => (t.href === '/aftersales/jobs' ? seesServiceRequests(canAccess) : !t.module || canAccess(t.module, 'view'));
	const salesTabs = manager
		? MANAGER_TABS.filter((t) => {
				if (t.staffOnly) return !isSuperAdmin && canAccess('myDay', 'view');
				const mod = moduleForPath(t.href);
				return isSuperAdmin || !mod || canAccess(mod.id as ModuleId, 'view');
			})
		: TABS.filter(allowed);
	const byDepartment: Record<string, Tab[]> = {
		SALES: salesTabs,
		AFTER_SALES: AFTER_SALES_TABS.filter(allowed),
		REPOSSESSION: REPOSSESSION_TABS.filter(allowed),
		CUSTOMER_SUCCESS: CUSTOMER_SUCCESS_TABS.filter(allowed),
		IT_SUPPORT: IT_SUPPORT_TABS.filter(allowed),
		INVENTORY: INVENTORY_TABS.filter(allowed),
		DEBIT_MANDATES: DEBIT_MANDATES_TABS.filter(allowed),
		FORMS: FORMS_TABS.filter((t) => (t.module ? allowed(t) : formsAccess)),
		CRM_TEAMSPACE: crm.loading ? [] : crmScreensFor(crm).map((c) => ({ href: c.href, label: SHORT[c.label] ?? c.label, icon: c.icon })),
		AUTOMATIONS: AUTOMATION_TABS.flatMap((slug) => {
			const sc = AUTOMATION_SCREENS.find((x) => x.slug === slug);
			return sc ? [{ href: sc.href, label: SHORT[sc.label] ?? sc.label, icon: sc.icon }] : [];
		}),
	};
	const ownMenuArea = workspace === 'FORMS' || workspace === 'CRM_TEAMSPACE' || workspace === 'AUTOMATIONS';
	if (!departmentsReady && !ownMenuArea) return { tabs: [], activeIndex: -1 };
	const open = ownMenuArea ? workspace! : (active ?? (departments.length === 0 ? 'SALES' : departments[0]!.code));
	const canOpen = (t: Tab) => {
		if (isSuperAdmin) return !(t.id && PERSONAL.includes(t.id));
		if (t.href === '/aftersales/jobs') return seesServiceRequests(canAccess);
		if (t.module) return canAccess(t.module, 'view');
		const mod = moduleForPath(t.href);
		return Boolean(mod) && canAccess(mod!.id as ModuleId, 'view');
	};
	const tabs =
		open === 'IT_SUPPORT' || open === 'INVENTORY' || open === 'DEBIT_MANDATES'
			? (byDepartment[open] ?? [])
			: pickTabs<Tab>(byDepartment[open] ?? [], poolFor(open), (t) => (t.id ? canOpen(t) : true));
	const matches = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
	const activeIndex = tabs.reduce((best, t, i) => (matches(t.href) && (best < 0 || t.href.length > tabs[best]!.href.length) ? i : best), -1);
	return { tabs, activeIndex };
}
