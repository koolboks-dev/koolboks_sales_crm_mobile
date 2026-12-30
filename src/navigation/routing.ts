import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useCrmAccess } from '@/hooks/useCrmAccess';
import { moduleForPath, seesServiceRequests, type DepartmentCode } from '@/utils/permissionModules';

// The web's components/layout/AppShell.tsx: which menu item a page highlights,
// which pages fill the screen, which page a role can't open ("Access
// Restricted"), and where someone lands when Sales' home isn't theirs.

/** The menu item to highlight, from the URL. */
export const activeItemFor = (pathname: string) => {
	const [, first = '', second = '', third = ''] = pathname.split('/');
	if (second === 'chat' && third && first !== 'chat-admin') return `chat-admin-${third}`;
	if (first === 'sales' && second === 'scrap4new') return third === 'price-queries' ? 'sales-scrap4new-price-queries' : 'sales-scrap4new';
	if (first === 'sales') return second === 'live-chat' || second === 'koolspace-deals' ? `sales-${second}` : second || 'dashboard';
	if (first === 'forms') return second === 'all' ? 'forms-all' : second ? `forms-${second}` : 'forms-dashboard';
	// Assign jobs opens from the Maintenance sheet (no menu item of its own): Maintenance stays lit.
	if (first === 'aftersales' && second === 'assign') return 'aftersales-maintenance';
	if (first === 'aftersales' && second) return `aftersales-${second === 'job' ? 'jobs' : second}`;
	if (first === 'customer-success' && second) return `customer-success-${second}`;
	if (first === 'community-managers' && (second === 'live-chat' || second === 'team-members')) return `community-managers-${second}`;
	if (first === 'repossession' && second) return `repossession-${second === 'case' ? 'cases' : second === 'assignment' ? 'assignments' : second}`;
	if (first === 'credit' && second) return `credit-${second}`;
	if (first === 'koolspace' && second) return `koolspace-${second}`;
	if (first === 'finance') return `finance-${second || 'dashboard'}`;
	if (first === 'kyc') return `kyc-${second || 'dashboard'}`;
	if (first === 'it-support') return `it-support-${second || 'dashboard'}`;
	if (first === 'inventory') return `inventory-${second || 'returns'}`;
	if (first === 'koolenergies') return `ke-${second || 'dashboard'}`;
	if (first === 'it-help' && second === 'people') return 'it-starters-leavers';
	if (first === 'chat-admin') return `chat-admin-${second || 'conversations'}`;
	if (first === 'debit-mandates') {
		if (second === 'payments') return `debit-mandates-${third || 'paystack'}`;
		if (second === 'settings') return 'debit-mandates-integrations';
		return `debit-mandates-${second || 'dashboard'}`;
	}
	if (first === 'scrap4new' && second) return `scrap4new-${second === 'evaluation' ? 'evaluations' : second}`;
	return first || 'dashboard';
};

/** Chat screens: the whole phone screen, with their own box at the bottom (no tab bar). */
export const NO_TAB_BAR = ['/chats', '/customer-success/live-chat', '/sales/live-chat', '/credit/live-chat', '/community-managers/live-chat', '/chat-admin/conversations'];

/** The sheets shared like Google Sheets (a share list, not a department). */
const SHARED_SHEETS = ['/aftersales/maintenance', '/aftersales/escalations', '/customer-success/escalations'];

/** Department-only areas: [first URL segment, department code, name]. */
const DEPARTMENT_AREAS: [string, DepartmentCode, string][] = [
	['aftersales', 'AFTER_SALES', 'After Sales'],
	['customer-success', 'CUSTOMER_SUCCESS', 'Customer Success'],
	['community-managers', 'COMMUNITY_MANAGERS', 'Community Managers'],
	['repossession', 'REPOSSESSION', 'Repossession'],
	['credit', 'CREDIT', 'Credit'],
	['scrap4new', 'SCRAP4NEW', 'Scrap4New'],
	['koolspace', 'KOOLSPACE', 'KoolSpace Operations'],
	['finance', 'FINANCE', 'Finance'],
	['kyc', 'KYC', 'Customer KYC'],
	['it-support', 'IT_SUPPORT', 'IT Support'],
	['inventory', 'INVENTORY', 'Inventory'],
	['koolenergies', 'KOOLENERGIES', 'Kool Energies'],
];

export type Blocked = { name: string; department: DepartmentCode; alsoIn?: DepartmentCode[] } | null;

/** A page whose module the signed-in role doesn't have: "Access Restricted" instead (as AppShell's useBlockedModule). */
export function useBlockedModule(pathname: string): Blocked {
	const { canAccess, userPrivileges, departments, departmentsReady, seesAllDepartments, isSuperAdmin } = usePrivilege();
	const crm = useCrmAccess();
	const first = pathname.split('/')[1] ?? '';
	const mod = moduleForPath(pathname);
	if (!userPrivileges || first === 'settings') return null;
	if (first === 'automations' && !isSuperAdmin && !canAccess('automations', 'view') && !canAccess('automationsConnections', 'view')) return { name: 'Automations', department: 'SHARED' };
	if (first === 'crm-teamspace') {
		if (isSuperAdmin || crm.loading) return null;
		const second = pathname.split('/')[2] ?? '';
		if (second === 'sheet') return null;
		if (!crm.access) return { name: 'CRM Teamspace', department: 'CRM_TEAMSPACE' };
		if (crm.agent && (second === 'leads' || !second)) return null;
		if (second === 'leads' && !crm.admin && !crm.agent) return { name: 'CRM Teamspace Leads', department: 'CRM_TEAMSPACE' };
		if (['departments', 'agents', 'team-members'].includes(second) && !crm.setup) return { name: 'CRM Teamspace Setup', department: 'CRM_TEAMSPACE' };
		if (['contacts', 'accounts', 'deals', 'calls', 'campaigns', 'calendar'].includes(second) && !crm.contacts) return { name: 'CRM Teamspace Contacts', department: 'CRM_TEAMSPACE' };
		return null;
	}
	if (SHARED_SHEETS.includes(pathname)) return mod && !isSuperAdmin && !canAccess(mod.id, 'view') ? mod : null;
	const inIt = (code: DepartmentCode) => departments.some((d) => d.code === code);
	for (const [seg, code, name] of DEPARTMENT_AREAS) {
		if (first === seg && departmentsReady && !seesAllDepartments && !inIt(code)) return { name, department: code };
	}
	if (first === 'chat-admin' && !mod && departmentsReady && !seesAllDepartments && !inIt('CHAT_ADMIN')) return { name: 'Chat Admin', department: 'CHAT_ADMIN' };
	if (!mod) return null;
	return canAccess(mod.id, 'view') ? null : mod;
}

/** Someone not in Sales opening Sales' home: their own department's start page (AppShell's landing rules). */
export function useLandingRedirect(pathname: string): string | null {
	const { departmentsReady, isSuperAdmin, departments, canAccess } = usePrivilege();
	const inIt = (code: string) => departments.some((d) => d.code === code);
	if (!departmentsReady || isSuperAdmin) return null;
	if (pathname === '/sales/sales-support' && !inIt('SALES') && inIt('CREDIT')) return '/credit/sales-support';
	if (/^\/scrap4new\/(evaluations?|price-queries)(\/|$)/.test(pathname) && !inIt('SCRAP4NEW') && inIt('SALES')) return `/sales${pathname}`;
	if (!['/sales/home', '/sales/dashboard'].includes(pathname) || inIt('SALES')) return null;
	if (!inIt('AFTER_SALES')) {
		if (inIt('CUSTOMER_SUCCESS')) return '/customer-success/dashboard';
		if (inIt('REPOSSESSION')) return '/repossession';
		if (inIt('CREDIT')) return '/credit/dashboard';
		const HOMES: [string, string][] = [
			['COMMUNITY_MANAGERS', '/community-managers/live-chat'], ['SCRAP4NEW', '/scrap4new/dashboard'], ['KOOLSPACE', '/koolspace/dashboard'],
			['FINANCE', '/finance/dashboard'], ['KYC', '/kyc/dashboard'], ['IT_SUPPORT', '/it-support/dashboard'], ['INVENTORY', '/inventory/returns'],
			['KOOLENERGIES', '/koolenergies/dashboard'], ['DEBIT_MANDATES', '/debit-mandates/dashboard'], ['CHAT_ADMIN', '/chat-admin/conversations'],
			['CRM_TEAMSPACE', '/crm-teamspace'], ['AUTOMATIONS', '/automations'], ['FORMS', '/forms'],
		];
		return HOMES.find(([code]) => inIt(code))?.[1] ?? null;
	}
	return canAccess('afterSalesDashboard', 'view') ? '/aftersales/dashboard' : canAccess('myJobs', 'view') ? '/aftersales/my-jobs' : seesServiceRequests(canAccess) ? '/aftersales/jobs' : null;
}

/** Where someone lands after signing in: agents on My day, managers and HQ on the dashboard (the web's login page). */
export const homeAfterLogin = (isTeamMember: boolean, roleName: string) =>
	isTeamMember && !['administrator', 'admin', 'super admin'].includes(roleName.toLowerCase()) ? '/sales/home' : '/sales/dashboard';
