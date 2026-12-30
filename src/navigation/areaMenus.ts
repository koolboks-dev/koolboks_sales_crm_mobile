// The two areas with their own menu instead of a department's (web:
// components/features/crmTeamspace/CrmTeamspaceSideNav.tsx and
// components/features/automations/screens.ts + AutomationsSideNav.tsx).

export const CRM_TEAMSPACE_HOME = '/crm-teamspace';

export interface AreaScreen {
	label: string;
	href: string;
	/** An icon key of components/ui/NavIcon. */
	icon: string;
	group?: string;
}

/** CRM Teamspace's modules, in Zoho CRM's order. */
export const CRM_SCREENS: AreaScreen[] = [
	{ label: 'Dashboard', href: CRM_TEAMSPACE_HOME, icon: 'as-dashboard' },
	{ label: 'Leads', href: `${CRM_TEAMSPACE_HOME}/leads`, icon: 'target' },
	{ label: 'Leads sheet', href: `${CRM_TEAMSPACE_HOME}/sheet`, icon: 'escalation' },
	{ label: 'Departments', href: `${CRM_TEAMSPACE_HOME}/departments`, icon: 'network' },
	{ label: 'Agents', href: `${CRM_TEAMSPACE_HOME}/agents`, icon: 'dept-AFTER_SALES' },
	{ label: 'Contacts', href: `${CRM_TEAMSPACE_HOME}/contacts`, icon: 'contact' },
	{ label: 'Accounts', href: `${CRM_TEAMSPACE_HOME}/accounts`, icon: 'department' },
	{ label: 'Deals', href: `${CRM_TEAMSPACE_HOME}/deals`, icon: 'coins' },
	{ label: 'Tasks', href: `${CRM_TEAMSPACE_HOME}/tasks`, icon: 'list-checks' },
	{ label: 'Meetings', href: `${CRM_TEAMSPACE_HOME}/meetings`, icon: 'calendar-days' },
	{ label: 'Calendar', href: `${CRM_TEAMSPACE_HOME}/calendar`, icon: 'calendar' },
	{ label: 'Calls', href: `${CRM_TEAMSPACE_HOME}/calls`, icon: 'phone-call' },
	{ label: 'Campaigns', href: `${CRM_TEAMSPACE_HOME}/campaigns`, icon: 'megaphone' },
	{ label: 'Reports', href: `${CRM_TEAMSPACE_HOME}/reports`, icon: 'chart' },
	{ label: 'Team members', href: `${CRM_TEAMSPACE_HOME}/team-members`, icon: 'users-round' },
];

/** The CRM Teamspace screens a person's role there opens, in menu order (the menu and the phone's tab bar). */
export const crmScreensFor = (crm: { admin: boolean; agent: boolean; setup: boolean; contacts: boolean; superAdmin: boolean }): AreaScreen[] => {
	const LEADS = ['Dashboard', 'Leads', 'Leads sheet'];
	const SETUP = ['Departments', 'Agents', 'Team members'];
	const CONTACTS = ['Contacts', 'Accounts', 'Deals', 'Calls', 'Campaigns', 'Calendar'];
	const allowed = CRM_SCREENS.filter((s) => (LEADS.includes(s.label) ? crm.admin : SETUP.includes(s.label) ? crm.setup : CONTACTS.includes(s.label) ? crm.contacts : crm.superAdmin));
	return crm.admin ? allowed : [...(crm.agent ? [{ label: 'My leads', href: `${CRM_TEAMSPACE_HOME}/leads`, icon: 'target' }] : []), ...allowed];
};

export const AUTOMATIONS_BASE = '/automations';
export const automationsHref = (slug: string) => (slug ? `${AUTOMATIONS_BASE}/${slug}` : AUTOMATIONS_BASE);

/** Automations' menu: Home, Automations (Folders, Favorites, Templates), then tools and "more". */
export const AUTOMATION_SCREENS: (AreaScreen & { slug: string })[] = [
	{ slug: '', label: 'Home', href: automationsHref(''), icon: 'home', group: 'main' },
	{ slug: 'zaps', label: 'Automations', href: automationsHref('zaps'), icon: 'zap', group: 'main' },
	{ slug: 'folders', label: 'Folders', href: automationsHref('folders'), icon: 'folder', group: 'main' },
	{ slug: 'favorites', label: 'Favorites', href: automationsHref('favorites'), icon: 'star', group: 'main' },
	{ slug: 'templates', label: 'Templates', href: automationsHref('templates'), icon: 'template', group: 'main' },
	{ slug: 'connections', label: 'App connections', href: automationsHref('connections'), icon: 'plug', group: 'tools' },
	{ slug: 'mcp', label: 'MCP servers', href: automationsHref('mcp'), icon: 'server', group: 'tools' },
	{ slug: 'history', label: 'Zap history', href: automationsHref('history'), icon: 'history', group: 'tools' },
];
/** Automations on a phone's tab bar: home, the Zaps, templates, run history and app connections. */
export const AUTOMATION_TABS = ['', 'zaps', 'templates', 'history', 'connections'];
