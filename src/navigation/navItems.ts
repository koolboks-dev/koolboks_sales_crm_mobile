// The side menu's items, copied from the web app
// (koolboks_sales_crm_web/components/ui/DashboardSideNav.tsx) so the phone's
// menu has exactly the same screens, names, icons and order. When the web's
// menu changes, copy the change here.
import type { DepartmentCode } from '@/utils/permissionModules';

export interface NavItem {
 id: string;
 label: string;
 icon: string;
 path: string;
 isRestricted?: boolean;
 /** The department's menu it sits in, when it isn't its module's (each department's own Attendance, Team Members…); FORMS: the Forms area's. */
 department?: DepartmentCode | 'FORMS';
 /** A department's Forms tab: shown once a form is set to show in that department. */
 departmentForms?: boolean;
 /** Whether the person has it isn't known yet (their departments or privileges are still loading): a loading line in its place. */
 loading?: boolean;
 /** A heading it sits under in its department's menu (Chat Admin's: Inbox, Messaging, Setup…); items of a section are listed together. */
 section?: string;
}

export interface SubNavItem {
 id: string;
 label: string;
 icon: string;
 path: string;
 privilege?: { module: string; action: string };
 restrictedToAdmin?: boolean;
 /** Only super admins see it (Settings → MCP). */
 superAdminOnly?: boolean;
 /** Shown only while this department is the one open (the header's switch). */
 onlyIn?: DepartmentCode;
}

/** The departments' own Live chat pages (their share of the chat inbox): in the Inbox group with the chat screens shared with them. */
export const DEPARTMENT_LIVE_CHAT_IDS = ['sales-live-chat', 'customer-success-live-chat', 'credit-live-chat', 'community-managers-live-chat'];

/** The icon of a menu section shown as a dropdown (existing icons). */
export const SECTION_ICONS: Record<string, string> = { Inbox: 'cs-live-chat', Contacts: 'contact', Campaigns: 'megaphone', 'AI agents': 'comms', Insights: 'chart', 'Chat setup': 'network', Payments: 'landmark' };

export const settingsSubItems: SubNavItem[] = [
 { id: 'general-settings-tab', label: 'General', icon: 'configuration', path: '/settings?tab=settings' },
 { id: 'roles-tab', label: 'Roles', icon: 'shield', path: '/settings?tab=roles' },
 { id: 'permission-tab', label: 'Permission', icon: 'key', path: '/settings?tab=permission' },
 // Put people in more than one department (the header's areas included), with a role in each.
 { id: 'departments-tab', label: 'Departments', icon: 'network', path: '/settings?tab=departments' },
 { id: 'company-details-tab', label: 'Company Details', icon: 'landmark', path: '/settings?tab=company-details', restrictedToAdmin: true },
 { id: 'reporting-lines-tab', label: 'Reporting lines', icon: 'network', path: '/settings?tab=reporting-lines' },
 { id: 'audit-logs-tab', label: 'Audit Logs', icon: 'clock', path: '/settings?tab=audit-logs' },
 // AI tools (Claude, ChatGPT, Gemini, Grok…) connected to the CRM: super admins only.
 { id: 'mcp-tab', label: 'MCP', icon: 'comms', path: '/settings?tab=mcp', superAdminOnly: true },
 // Chat Admin's people and the chat screens it shares: in Settings while Chat Admin is open.
 { id: 'chat-team-members-tab', label: 'Chat team members', icon: 'users-round', path: '/chat-admin/team-members', onlyIn: 'CHAT_ADMIN' },
 { id: 'chat-screen-access-tab', label: 'Chat screen access', icon: 'key', path: '/chat-admin/screen-access', onlyIn: 'CHAT_ADMIN' },
 // Last: how the CRM works (reporting lines, what people see, roles), open to everyone.
 { id: 'docs-tab', label: 'Documentation', icon: 'book', path: '/settings?tab=docs' },
];

/** The Google dropdown: Drive's sections (web: components/features/google/driveViews.ts). */
export const DRIVE_VIEWS = [
 { view: 'mine', label: 'My Drive', path: '/google' },
 { view: 'computers', label: 'Computers', path: '/google/computers' },
 { view: 'shared', label: 'Shared with me', path: '/google/shared' },
 { view: 'recent', label: 'Recent', path: '/google/recent' },
 { view: 'starred', label: 'Starred', path: '/google/starred' },
 { view: 'spam', label: 'Spam', path: '/google/spam' },
 { view: 'trash', label: 'Trash', path: '/google/trash' },
 { view: 'team', label: 'Team documents', path: '/google/team' },
 { view: 'sheets', label: 'Sheets', path: '/google/sheets' },
];
export const googleSubItems: SubNavItem[] = DRIVE_VIEWS.map((v) => ({ id: `google-${v.view}`, label: v.label, icon: `g-${v.view}`, path: v.path }));

export const navItems: NavItem[] = [
 { id: 'dashboard', label: 'Dashboard', icon: 'grid', path: '/sales/dashboard' },
 { id: 'home', label: 'My day', icon: 'home', path: '/sales/home' },
 { id: 'performance', label: 'My progress', icon: 'trend', path: '/sales/performance' },
 { id: 'my-scorecard', label: 'My scorecard', icon: 'award', path: '/sales/my-scorecard' },
 { id: 'commissions', label: 'Commissions', icon: 'coins', path: '/sales/commissions', department: 'SALES' },
 // Telesales' own WhatsApp chats (the Chat Admin's inbox, shared with the telesales roles only).
 { id: 'sales-live-chat', label: 'Live chat', icon: 'cs-live-chat', path: '/sales/live-chat', department: 'SALES' },
 { id: 'customers', label: 'Customers', icon: 'pin', path: '/sales/customers' },
 { id: 'sales-support', label: 'Sales Support', icon: 'support', path: '/sales/sales-support' },
 // Every marketplace "Register your interest" form, live, as a sheet (Sales Support and KoolSpace; admins share it with others).
 { id: 'customer-interests', label: 'Customer interests', icon: 'sheet', path: '/sales/customer-interests', department: 'SALES' },
 { id: 'calendar', label: 'Calendar', icon: 'calendar-days', path: '/sales/calendar' },
 // Everyone's own leave (apply, balances); Team leave for approvers; All leave and settings with Leave → View / Edit.
 { id: 'leave', label: 'Leave', icon: 'leave', path: '/sales/leave', department: 'SALES' },
 { id: 'sales-resources', label: 'Sales Resources', icon: 'folder', path: '/sales/sales-resources' },
 { id: 'add-prospect', label: 'Add prospect', icon: 'clipboard-plus', path: '/sales/add-prospect', department: 'SALES' },
 { id: 'my-prospects', label: 'My prospects', icon: 'clipboard', path: '/sales/my-prospects', department: 'SALES' },
 // Customers After Sales met on jobs who might buy, for Sales in their business unit to pick up.
 { id: 'aftersales-leads', label: 'Leads from After Sales', icon: 'wrench', path: '/sales/aftersales-leads', department: 'SALES' },
 // Sales' KoolSpace customers (the ones who joined through the agent's own link): Sales only, with the KoolSpace Customers privilege.
 { id: 'marketplace-customers', label: 'KoolSpace customers', icon: 'nav-koolspace', path: '/sales/marketplace-customers', department: 'SALES' },
 // Orders the agent's KoolSpace customers (and their team's) placed, or the agent placed for them.
 { id: 'sales-koolspace-orders', label: 'KoolSpace orders', icon: 'receipt', path: '/sales/koolspace-orders', department: 'SALES' },
 { id: 'marketplace-agents', label: 'KoolSpace', icon: 'nav-koolspace', path: '/sales/marketplace-agents', department: 'SALES' },
 // Scrap4New in Sales: salespeople evaluate customers' old products and trade them in (Scrap4New Evaluations, Price Queries).
 { id: 'sales-scrap4new', label: 'Scrap4New', icon: 'recycle', path: '/sales/scrap4new/evaluations', department: 'SALES' },
 { id: 'sales-scrap4new-price-queries', label: 'Scrap4New price queries', icon: 'chat', path: '/sales/scrap4new/price-queries', department: 'SALES' },
 { id: 'attendance', label: 'Attendance', icon: 'camera', path: '/sales/attendance', department: 'SALES' },
 { id: 'visit-lists', label: 'Visit lists', icon: 'list', path: '/sales/visit-lists' },
 { id: 'activity', label: 'Field activity', icon: 'activity', path: '/sales/activity' },
 { id: 'itinerary', label: 'Itinerary', icon: 'calendar', path: '/sales/itinerary' },
 { id: 'telesales', label: 'Telesales', icon: 'nav-telesales', path: '/sales/telesales' },
 { id: 'coaching', label: 'Coaching', icon: 'reader', path: '/sales/coaching' },
 { id: 'meetings', label: 'Meetings', icon: 'chat', path: '/sales/meetings' },
 { id: 'team-map', label: 'Team map', icon: 'globe', path: '/sales/team-map' },
 { id: 'float', label: 'Float', icon: 'nav-float', path: '/sales/float' },
 { id: 'leaderboard', label: 'Leaderboard', icon: 'star', path: '/sales/leaderboard' },
 { id: 'scorecards', label: 'Scorecards', icon: 'gauge', path: '/sales/scorecards' },
 { id: 'reports', label: 'Reports', icon: 'book', path: '/sales/reports', department: 'SALES' },
 { id: 'team-members', label: 'Team Members', icon: 'group', path: '/sales/team-members', department: 'SALES' },
 { id: 'field-contacts', label: 'Field contacts', icon: 'contact', path: '/sales/field-contacts', department: 'SALES' },
 { id: 'org-chart', label: 'Reporting & Org Chart', icon: 'nav-org-chart', path: '/sales/org-chart', department: 'SALES' },
 { id: 'structure', label: 'Structure', icon: 'nav-structure', path: '/sales/structure' },
 { id: 'categories', label: 'Categories', icon: 'tag', path: '/sales/categories' },
 { id: 'lists', label: 'Lists', icon: 'nav-lists', path: '/sales/lists' },
 { id: 'targets', label: 'Targets', icon: 'nav-targets', path: '/sales/targets' },
 { id: 'field-work', label: 'Field Work', icon: 'nav-field-work', path: '/sales/field-work' },
 { id: 'announcements', label: 'Announcements', icon: 'megaphone', path: '/sales/announcements', department: 'SALES' },
 // The forms shown in Sales (made in the Forms area, "Show in" Sales); the Meeting scheduler moved to the Forms area.
 { id: 'forms', label: 'Forms', icon: 'form', path: '/sales/forms', department: 'SALES', departmentForms: true },
 // After Sales (its own department, screens and privileges), in the order of
 // the master spec's sections: requests, RMC assignment, field operations,
 // verification, live sheet and reports, analytics, administration.
 { id: 'aftersales-dashboard', label: 'Dashboard', icon: 'as-dashboard', path: '/aftersales/dashboard' },
 { id: 'aftersales-jobs', label: 'Service requests', icon: 'clipboard', path: '/aftersales/jobs' },
 // Tickets the RMCs asked to delete and photos engineers deleted, waiting for approval: a bell with the count.
 { id: 'aftersales-deletions', label: 'Deletion approvals', icon: 'bell-ring', path: '/aftersales/deletions', department: 'AFTER_SALES' },
 { id: 'aftersales-maintenance', label: 'Maintenance sheet', icon: 'sheet', path: '/aftersales/maintenance', department: 'AFTER_SALES' },
 // The Escalation sheet Customer Success and After Sales share (access: admins, and who it's shared with).
 { id: 'aftersales-escalations', label: 'Escalation sheet', icon: 'escalation', path: '/aftersales/escalations', department: 'AFTER_SALES' },
 { id: 'aftersales-engineers', label: 'Engineers', icon: 'hardhat', path: '/aftersales/engineers' },
 // Each RMC's region (picking an RMC on the Maintenance sheet fills Region), and who does installation tasks.
 { id: 'aftersales-rmcs', label: 'RMCs and regions', icon: 'rmc', path: '/aftersales/rmcs', department: 'AFTER_SALES' },
 { id: 'aftersales-my-jobs', label: 'My jobs', icon: 'briefcase', path: '/aftersales/my-jobs' },
 { id: 'aftersales-calendar', label: 'Calendar', icon: 'calendar-days', path: '/aftersales/calendar' },
 { id: 'aftersales-team-map', label: 'Team map', icon: 'map-pinned', path: '/aftersales/team-map', department: 'AFTER_SALES' },
 // Engineers on duty and on their way to jobs, live on the map (Live Tracking).
 { id: 'aftersales-live-tracking', label: 'Live tracking', icon: 'map-pinned', path: '/aftersales/live-tracking', department: 'AFTER_SALES' },
 { id: 'aftersales-visits', label: 'Customer verification', icon: 'phone-call', path: '/aftersales/visits' },
 { id: 'aftersales-sheet', label: 'Live sheet', icon: 'sheet', path: '/aftersales/sheet' },
 { id: 'aftersales-activity', label: 'Activity', icon: 'history', path: '/aftersales/activity' },
 { id: 'aftersales-store', label: 'Store room', icon: 'package', path: '/aftersales/store' },
 // Amounts RMCs put on the jobs they gave engineers, Paid / Not paid (Engineer Payments; engineers see theirs on My jobs).
 { id: 'aftersales-payments', label: 'Engineer payments', icon: 'wallet', path: '/aftersales/payments', department: 'AFTER_SALES' },
 { id: 'aftersales-float', label: 'Float', icon: 'nav-float', path: '/aftersales/float', department: 'AFTER_SALES' },
 // Leads the team finds on jobs for Sales, against their lead targets (everyone in After Sales; Sales Activity adds the team and targets).
 { id: 'aftersales-sales-activity', label: 'Sales activity', icon: 'trend', path: '/aftersales/sales-activity', department: 'AFTER_SALES' },
 // Targets for jobs (by task type) and sales activity (everyone in After Sales sees their own; After Sales Targets adds the team and setting them).
 { id: 'aftersales-targets', label: 'Targets', icon: 'nav-targets', path: '/aftersales/targets', department: 'AFTER_SALES' },
 // The performance brief's six measures per Field Engineer (everyone sees their own; Engineer Performance: the team).
 { id: 'aftersales-performance', label: 'Engineer performance', icon: 'gauge', path: '/aftersales/performance', department: 'AFTER_SALES' },
 // The backend team rates the engineers' clock-in pictures (Appearance Ratings).
 { id: 'aftersales-appearance', label: 'Appearance review', icon: 'camera', path: '/aftersales/appearance', department: 'AFTER_SALES' },
 // KoolSpace deals waiting for their freezer to be installed (KoolSpace Installation).
 { id: 'aftersales-installation', label: 'Installation', icon: 'wrench', path: '/aftersales/installation', department: 'AFTER_SALES' },
 { id: 'aftersales-task-types', label: 'Task types & photos', icon: 'list-checks', path: '/aftersales/task-types' },
 // After Sales' own copies of the people screens (its people only)
 { id: 'aftersales-attendance', label: 'Attendance', icon: 'calendar-check', path: '/aftersales/attendance', department: 'AFTER_SALES' },
 { id: 'aftersales-reports', label: 'Reports', icon: 'file-chart', path: '/aftersales/reports', department: 'AFTER_SALES' },
 { id: 'aftersales-team-members', label: 'Team Members', icon: 'users-round', path: '/aftersales/team-members', department: 'AFTER_SALES' },
 { id: 'aftersales-field-contacts', label: 'Field contacts', icon: 'book-user', path: '/aftersales/field-contacts', department: 'AFTER_SALES' },
 { id: 'aftersales-forms', label: 'Forms', icon: 'form', path: '/aftersales/forms', department: 'AFTER_SALES', departmentForms: true },
 // Customer Success: its own department, with its own screens.
 { id: 'customer-success-dashboard', label: 'Dashboard', icon: 'as-dashboard', path: '/customer-success/dashboard', department: 'CUSTOMER_SUCCESS' },
 // Only for people without the team Dashboard (who reach it from the Dashboard's tabs).
 { id: 'customer-success-inquiries', label: 'Inquiries & Complaints', icon: 'cs-inquiries', path: '/customer-success/inquiries', department: 'CUSTOMER_SUCCESS' },
 { id: 'customer-success-tickets', label: 'All Support Tickets', icon: 'cs-tickets', path: '/customer-success/tickets', department: 'CUSTOMER_SUCCESS' },
 { id: 'customer-success-escalations', label: 'Escalation sheet', icon: 'escalation', path: '/customer-success/escalations', department: 'CUSTOMER_SUCCESS' },
 { id: 'customer-success-follow-ups', label: 'Follow ups', icon: 'cs-follow-ups', path: '/customer-success/follow-ups', department: 'CUSTOMER_SUCCESS' },
 // Customers Credit verified and registered on Angaza: call, educate, rate, complete (Customer Onboarding).
 { id: 'customer-success-onboarding', label: 'Onboarding', icon: 'phone-call', path: '/customer-success/onboarding', department: 'CUSTOMER_SUCCESS' },
 { id: 'customer-success-calendar', label: 'Calendar', icon: 'calendar-days', path: '/customer-success/calendar' },
 { id: 'customer-success-investigating', label: 'Investigating reports', icon: 'cs-investigating', path: '/customer-success/investigating', department: 'CUSTOMER_SUCCESS' },
 { id: 'customer-success-live-chat', label: 'Live chats', icon: 'cs-live-chat', path: '/customer-success/live-chat', department: 'CUSTOMER_SUCCESS' },
 // Tickets escalated or not attended to: send whoever has them a reminder (the sent ones: RMC Reminders, admins).
 { id: 'customer-success-reminders', label: 'Reminders', icon: 'cs-reminders', path: '/customer-success/reminders', department: 'CUSTOMER_SUCCESS' },
 { id: 'customer-success-sla', label: 'SLA settings', icon: 'cs-sla', path: '/customer-success/sla', department: 'CUSTOMER_SUCCESS' },
 // Customer Success' own people (its people only).
 { id: 'customer-success-team-members', label: 'Team Members', icon: 'users-round', path: '/customer-success/team-members', department: 'CUSTOMER_SUCCESS' },
 { id: 'customer-success-forms', label: 'Forms', icon: 'form', path: '/customer-success/forms', department: 'CUSTOMER_SUCCESS', departmentForms: true },
 // Repossession & Field Operations: each phase adds its screens here (REPOSSESSION_INTEGRATION.md).
 { id: 'repossession-dashboard', label: 'Dashboard', icon: 'as-dashboard', path: '/repossession/dashboard', department: 'REPOSSESSION' },
 { id: 'repossession-my-assignments', label: 'My assignments', icon: 'map-pinned', path: '/repossession/my-assignments', department: 'REPOSSESSION' },
 { id: 'repossession-calendar', label: 'Calendar', icon: 'calendar-days', path: '/repossession/calendar' },
 { id: 'repossession-cases', label: 'Cases', icon: 'briefcase', path: '/repossession/cases', department: 'REPOSSESSION' },
 { id: 'repossession-assignments', label: 'Assignments', icon: 'clipboard', path: '/repossession/assignments', department: 'REPOSSESSION' },
 // Retrieval requests: the warehouse told before each retrieval (Inventory interface requirements 5.1).
 { id: 'repossession-retrievals', label: 'Retrieval requests', icon: 'clipboard-plus', path: '/repossession/retrievals', department: 'REPOSSESSION' },
 { id: 'repossession-review', label: 'Case review', icon: 'list-checks', path: '/repossession/review', department: 'REPOSSESSION' },
 { id: 'repossession-officers', label: 'Officers', icon: 'users-round', path: '/repossession/officers', department: 'REPOSSESSION' },
 // The Leads following their team: clock-ins, what each officer did, where they were.
 { id: 'repossession-attendance', label: 'Attendance', icon: 'calendar-check', path: '/repossession/attendance', department: 'REPOSSESSION' },
 { id: 'repossession-field-activities', label: 'Field activities', icon: 'activity', path: '/repossession/field-activities', department: 'REPOSSESSION' },
 { id: 'repossession-team-map', label: 'Team map', icon: 'globe', path: '/repossession/team-map', department: 'REPOSSESSION' },
 // Daily float: kilometres from the clock-in and visits, claimed and approved (like Sales' Float).
 { id: 'repossession-float', label: 'Float', icon: 'nav-float', path: '/repossession/float', department: 'REPOSSESSION' },
 { id: 'repossession-budgets', label: 'Budgets & floats', icon: 'wallet', path: '/repossession/budgets', department: 'REPOSSESSION' },
 { id: 'repossession-expenses', label: 'Expenses', icon: 'receipt', path: '/repossession/expenses', department: 'REPOSSESSION' },
 { id: 'repossession-payments', label: 'Payment verification', icon: 'landmark', path: '/repossession/payments', department: 'REPOSSESSION' },
 { id: 'repossession-resources', label: 'Resources', icon: 'boxes', path: '/repossession/resources', department: 'REPOSSESSION' },
 { id: 'repossession-reports', label: 'Reports', icon: 'file-chart', path: '/repossession/reports', department: 'REPOSSESSION' },
 { id: 'repossession-settings', label: 'Targets & settings', icon: 'settings', path: '/repossession/settings', department: 'REPOSSESSION' },
 { id: 'repossession-forms', label: 'Forms', icon: 'form', path: '/repossession/forms', department: 'REPOSSESSION', departmentForms: true },
 // Credit: Sales' dashboard (all of Sales), prospects (Sales Support), people and field
 // contacts, from Sales' own data; plus Credit's own team.
 { id: 'credit-dashboard', label: 'Dashboard', icon: 'credit-dashboard', path: '/credit/dashboard', department: 'CREDIT' },
 // Credit's own WhatsApp chats (the Chat Admin's inbox, shared with Credit).
 { id: 'credit-live-chat', label: 'Live chat', icon: 'credit-chat', path: '/credit/live-chat', department: 'CREDIT' },
 { id: 'community-managers-live-chat', label: 'Facebook inbox', icon: 'cs-live-chat', path: '/community-managers/live-chat', department: 'COMMUNITY_MANAGERS' },
 { id: 'community-managers-team-members', label: 'Team members', icon: 'users-round', path: '/community-managers/team-members', department: 'COMMUNITY_MANAGERS' },
 { id: 'credit-sales-support', label: 'Sales Support', icon: 'credit-support', path: '/credit/sales-support', department: 'CREDIT' },
 // Credit's checks before approval: CRC, First Central, Zee Africa, Periculum; calls to the customer and guarantor.
 { id: 'credit-assessments', label: 'Credit assessment', icon: 'credit-assessment', path: '/credit/assessments', department: 'CREDIT' },
 // The onboarding Customer Success does once Credit completes verification (read only here).
 { id: 'credit-onboarding', label: 'Onboarding', icon: 'credit-onboarding', path: '/credit/onboarding', department: 'CREDIT' },
 { id: 'credit-koolspace', label: 'KoolSpace credit', icon: 'credit-koolspace', path: '/credit/koolspace', department: 'CREDIT' },
 // KoolSpace deals Credit approved, waiting for their sales order (KoolSpace Sales Orders).
 { id: 'credit-sales-orders', label: 'Sales order', icon: 'credit-sales-order', path: '/credit/sales-orders', department: 'CREDIT' },
 // KoolSpace registrations (KoolSpace Registration): the freezer after installation, the stock account after the stock purchase.
 { id: 'credit-freezer-registration', label: 'Freezer registration', icon: 'credit-freezer', path: '/credit/freezer-registration', department: 'CREDIT' },
 { id: 'credit-stock-registration', label: 'Stock registration', icon: 'credit-stock', path: '/credit/stock-registration', department: 'CREDIT' },
 { id: 'credit-sales-team-members', label: 'Sales team members', icon: 'credit-sales-team', path: '/credit/sales-team-members', department: 'CREDIT' },
 { id: 'credit-field-contacts', label: 'Field contacts', icon: 'credit-contact', path: '/credit/field-contacts', department: 'CREDIT' },
 { id: 'credit-team-members', label: 'Team members', icon: 'credit-team', path: '/credit/team-members', department: 'CREDIT' },
 { id: 'credit-paystack-payments', label: 'Paystack payments', icon: 'paystack', path: '/credit/paystack-payments', department: 'CREDIT' },
 // Scrap4New: trade-in evaluations of old freezers, solar panels and batteries for a new Koolboks freezer.
 { id: 'scrap4new-dashboard', label: 'Dashboard', icon: 'grid', path: '/scrap4new/dashboard', department: 'SCRAP4NEW' },
 { id: 'scrap4new-evaluations', label: 'Evaluations', icon: 'clipboard', path: '/scrap4new/evaluations', department: 'SCRAP4NEW' },
 // The Scrap Team prices evaluations; the Lead approves prices above the limit (BRD Flow 1).
 { id: 'scrap4new-pricing-desk', label: 'Pricing desk', icon: 'tag', path: '/scrap4new/pricing-desk', department: 'SCRAP4NEW' },
 // Old units from the customer to the warehouse (BRD Flow 2).
 { id: 'scrap4new-units', label: 'Scrap units', icon: 'package', path: '/scrap4new/units', department: 'SCRAP4NEW' },
 // Units held in each region and place (revamp stage 2).
 { id: 'scrap4new-inventory', label: 'Inventory', icon: 'boxes', path: '/scrap4new/inventory', department: 'SCRAP4NEW' },
 // Units sold to scrap vendors in lots (BRD C1-C5).
 // Every department's calendar (appointments, public holidays, alerts on the day).
 { id: 'credit-calendar', label: 'Calendar', icon: 'credit-calendar', path: '/credit/calendar', department: 'CREDIT' },
 { id: 'scrap4new-calendar', label: 'Calendar', icon: 'calendar-days', path: '/scrap4new/calendar', department: 'SCRAP4NEW' },
 { id: 'scrap4new-lots', label: 'Lots', icon: 'boxes', path: '/scrap4new/lots', department: 'SCRAP4NEW' },
 { id: 'scrap4new-vendors', label: 'Scrap vendors', icon: 'contact', path: '/scrap4new/vendors', department: 'SCRAP4NEW' },
 // Bad or obsolete warehouse components (BRD Flow 3).
 { id: 'scrap4new-materials', label: 'Obsolete materials', icon: 'clipboard', path: '/scrap4new/materials', department: 'SCRAP4NEW' },
 { id: 'scrap4new-orders', label: 'Orders', icon: 'package', path: '/scrap4new/orders', department: 'SCRAP4NEW' },
 { id: 'scrap4new-pipeline', label: 'Pipeline', icon: 'list-checks', path: '/scrap4new/pipeline', department: 'SCRAP4NEW' },
 { id: 'scrap4new-price-queries', label: 'Price queries', icon: 'chat', path: '/scrap4new/price-queries', department: 'SCRAP4NEW' },
 { id: 'scrap4new-agents', label: 'Agent performance', icon: 'trend', path: '/scrap4new/agents', department: 'SCRAP4NEW' },
 { id: 'scrap4new-reports', label: 'Reports', icon: 'file-chart', path: '/scrap4new/reports', department: 'SCRAP4NEW' },
 { id: 'scrap4new-pricing', label: 'Pricing rules', icon: 'tag', path: '/scrap4new/pricing', department: 'SCRAP4NEW' },
 { id: 'scrap4new-brands', label: 'Equipment brands', icon: 'boxes', path: '/scrap4new/brands', department: 'SCRAP4NEW' },
 { id: 'scrap4new-settings', label: 'Scrap settings', icon: 'settings', path: '/scrap4new/settings', department: 'SCRAP4NEW' },
 { id: 'scrap4new-team-members', label: 'Team members', icon: 'users-round', path: '/scrap4new/team-members', department: 'SCRAP4NEW' },
 // KoolSpace Operations: KoolSpace deals from prospecting to payment monitoring.
 { id: 'koolspace-dashboard', label: 'Dashboard', icon: 'grid', path: '/koolspace/dashboard', department: 'KOOLSPACE' },
 { id: 'koolspace-deals', label: 'Deals', icon: 'clipboard', path: '/koolspace/deals', department: 'KOOLSPACE' },
 // Orders from returning KoolSpace customers (marketplace, or their agent): invoices, and moving them on to delivered.
 { id: 'koolspace-customer-orders', label: 'Customer orders', icon: 'receipt', path: '/koolspace/customer-orders', department: 'KOOLSPACE' },
 // Step 3 of the KoolSpace process: deals Credit approved, waiting for their sales order.
 { id: 'koolspace-sales-orders', label: 'Sales orders', icon: 'clipboard', path: '/koolspace/sales-orders', department: 'KOOLSPACE' },
 // Step 4 of the KoolSpace process, worked here on the marketplace's freezer inventory.
 { id: 'koolspace-inventory', label: 'Inventory / PAYGO', icon: 'boxes', path: '/koolspace/inventory', department: 'KOOLSPACE' },
 // Step 8: the customer's stock purchase (Stock Now: step 3).
 { id: 'koolspace-stocking', label: 'Stocking', icon: 'package', path: '/koolspace/stocking', department: 'KOOLSPACE' },
 // Customers who just passed credit: the onboarding officer calls them to explain the KoolSpace marketplace.
 { id: 'koolspace-onboarding', label: 'Onboarding calls', icon: 'phone-call', path: '/koolspace/onboarding', department: 'KOOLSPACE' },
 // Step 10: payment & stock monitoring / reordering (KoolSpace CRO and Accounts).
 { id: 'koolspace-payments', label: 'Payment monitoring', icon: 'wallet', path: '/koolspace/payments', department: 'KOOLSPACE' },
 // Every KoolSpace customer: rating from their repayments, money owed, freezer door activity, agreements (was the KoolSpace Customers department).
 { id: 'koolspace-customers', label: 'Customers', icon: 'users-round', path: '/koolspace/customers', department: 'KOOLSPACE' },
 { id: 'koolspace-customer-interests', label: 'Customer interests', icon: 'sheet', path: '/koolspace/customer-interests', department: 'KOOLSPACE' },
 { id: 'koolspace-procurement', label: 'Procurement', icon: 'sheet', path: '/koolspace/procurement', department: 'KOOLSPACE' },
 // The contracts marketplace vendors and suppliers sign at the end of onboarding, and the signed copies.
 { id: 'koolspace-vendor-contracts', label: 'Vendor contracts', icon: 'reader', path: '/koolspace/vendor-contracts', department: 'KOOLSPACE' },
 // Each configuration's unlock price and weekly split (freezer, commission, stock); deals use it for the agent's commission.
 { id: 'koolspace-margin-splits', label: 'Margin splits', icon: 'trend', path: '/koolspace/margin-splits', department: 'KOOLSPACE' },
 { id: 'koolspace-calendar', label: 'Calendar', icon: 'calendar-days', path: '/koolspace/calendar', department: 'KOOLSPACE' },
 { id: 'koolspace-settings', label: 'Settings', icon: 'tag', path: '/koolspace/settings', department: 'KOOLSPACE' },
 { id: 'koolspace-team-members', label: 'Team members', icon: 'users-round', path: '/koolspace/team-members', department: 'KOOLSPACE' },
 // Finance: revenue, margins, expenses and profit from the price list Finance approves.
 { id: 'finance-dashboard', label: 'Dashboard', icon: 'grid', path: '/finance/dashboard', department: 'FINANCE' },
 { id: 'finance-sales', label: 'Sales', icon: 'receipt', path: '/finance/sales', department: 'FINANCE' },
 { id: 'finance-repayments', label: 'Repayments', icon: 'wallet', path: '/finance/repayments', department: 'FINANCE' },
 { id: 'finance-expenses', label: 'Expenses', icon: 'nav-float', path: '/finance/expenses', department: 'FINANCE' },
 { id: 'finance-customers', label: 'Customers', icon: 'users', path: '/finance/customers', department: 'FINANCE' },
 { id: 'finance-stock', label: 'Stock', icon: 'boxes', path: '/finance/stock', department: 'FINANCE' },
 { id: 'finance-commissions', label: 'Commissions', icon: 'coins', path: '/finance/commissions', department: 'FINANCE' },
 { id: 'finance-pricing', label: 'Price list', icon: 'tag', path: '/finance/pricing', department: 'FINANCE' },
 { id: 'finance-reports', label: 'Reports', icon: 'file-chart', path: '/finance/reports', department: 'FINANCE' },
 { id: 'finance-calendar', label: 'Calendar', icon: 'calendar-days', path: '/finance/calendar', department: 'FINANCE' },
 { id: 'finance-team-members', label: 'Team members', icon: 'users-round', path: '/finance/team-members', department: 'FINANCE' },
 // Customer KYC: assessments, audit history, customer ratings, IoT telemetry and agreements.
 { id: 'kyc-dashboard', label: 'Dashboard', icon: 'grid', path: '/kyc/dashboard', department: 'KYC' },
 { id: 'kyc-assessments', label: 'KYC Assessments', icon: 'shield', path: '/kyc/assessments', department: 'KYC' },
 { id: 'kyc-customer-dashboard', label: 'Customer Dashboard', icon: 'gauge', path: '/kyc/customer-dashboard', department: 'KYC' },
 { id: 'kyc-reports', label: 'Reports', icon: 'file-chart', path: '/kyc/reports', department: 'KYC' },
 { id: 'kyc-calendar', label: 'Calendar', icon: 'calendar-days', path: '/kyc/calendar', department: 'KYC' },
 { id: 'kyc-team-members', label: 'Team members', icon: 'users-round', path: '/kyc/team-members', department: 'KYC' },
 // IT Support: the helpdesk, the IT asset register, and staff onboarding and offboarding.
 { id: 'it-support-dashboard', label: 'Dashboard', icon: 'grid', path: '/it-support/dashboard', department: 'IT_SUPPORT' },
 // IT tickets: the IT help desk (/support), opened on All tickets. It's called IT help everywhere else.
 { id: 'it-support-tickets', label: 'IT tickets', icon: 'cs-tickets', path: '/it-support/tickets', department: 'IT_SUPPORT' },
 { id: 'it-support-assets', label: 'Assets', icon: 'it-assets', path: '/it-support/assets', department: 'IT_SUPPORT' },
 { id: 'it-support-people', label: 'Starters and leavers', icon: 'starters-leavers', path: '/it-support/people', department: 'IT_SUPPORT' },
 { id: 'it-support-app-requests', label: 'App requests', icon: 'it-app-requests', path: '/it-support/app-requests', department: 'IT_SUPPORT' },
 { id: 'it-support-reports', label: 'Reports', icon: 'file-chart', path: '/it-support/reports', department: 'IT_SUPPORT' },
 { id: 'it-support-settings', label: 'Settings', icon: 'configuration', path: '/it-support/settings', department: 'IT_SUPPORT' },
 { id: 'it-support-team-members', label: 'Team members', icon: 'users-round', path: '/it-support/team-members', department: 'IT_SUPPORT' },
 // Debit Mandates: the payments dashboard, payments by provider (a dropdown: Paystack, Mono, then Payers and Angaza IDs) and settings.
 { id: 'debit-mandates-dashboard', label: 'Dashboard', icon: 'grid', path: '/debit-mandates/dashboard', department: 'DEBIT_MANDATES' },
 { id: 'debit-mandates-paystack', label: 'Paystack', icon: 'paystack', path: '/debit-mandates/payments/paystack', department: 'DEBIT_MANDATES', section: 'Payments' },
 { id: 'debit-mandates-mono', label: 'Mono', icon: 'mono', path: '/debit-mandates/payments/mono', department: 'DEBIT_MANDATES', section: 'Payments' },
 { id: 'debit-mandates-payers', label: 'Payers and Angaza IDs', icon: 'key', path: '/debit-mandates/payments/payers', department: 'DEBIT_MANDATES', section: 'Payments' },
 { id: 'debit-mandates-integrations', label: 'Integrations', icon: 'network', path: '/debit-mandates/integrations', department: 'DEBIT_MANDATES' },
 { id: 'debit-mandates-team-members', label: 'Team members', icon: 'users-round', path: '/debit-mandates/team-members', department: 'DEBIT_MANDATES' },
 // Inventory: repossession & retrieval operations (dashboard, returns, work queues, register, reports).
 { id: 'inventory-dashboard', label: 'Dashboard', icon: 'grid', path: '/inventory/dashboard', department: 'INVENTORY' },
 { id: 'inventory-returns', label: 'Repossession returns', icon: 'inventory-returns', path: '/inventory/returns', department: 'INVENTORY' },
 { id: 'inventory-work-queues', label: 'Work queues', icon: 'list-checks', path: '/inventory/work-queues', department: 'INVENTORY' },
 { id: 'inventory-repossessed-sheet', label: 'Repossessed sheet', icon: 'sheet', path: '/inventory/repossessed-sheet', department: 'INVENTORY' },
 { id: 'inventory-reports', label: 'Reports', icon: 'file-chart', path: '/inventory/reports', department: 'INVENTORY' },
 { id: 'inventory-team-members', label: 'Team members', icon: 'users-round', path: '/inventory/team-members', department: 'INVENTORY' },
 // KoolEnergies: dedicated solar energy CRM (separate from Koolboks & KoolBuy).
 { id: 'ke-dashboard', label: 'Dashboard', icon: 'grid', path: '/koolenergies/dashboard', department: 'KOOLENERGIES' },
 // Its leads right under the dashboard: CRM Teamspace's Leads screens for its KoolEnergies leads (Today's, All, Create, Bulk assign, chat).
 { id: 'ke-leads', label: 'Leads', icon: 'list-checks', path: '/koolenergies/leads', department: 'KOOLENERGIES' },
 { id: 'ke-customers', label: 'Customers', icon: 'contact', path: '/koolenergies/customers', department: 'KOOLENERGIES' },
 { id: 'ke-attendance', label: 'Attendance', icon: 'clock', path: '/koolenergies/attendance', department: 'KOOLENERGIES' },
 { id: 'ke-activities', label: 'Field visits & calls', icon: 'activity', path: '/koolenergies/activities', department: 'KOOLENERGIES' },
 { id: 'ke-pipeline', label: 'Sales pipeline', icon: 'trend', path: '/koolenergies/pipeline', department: 'KOOLENERGIES' },
 { id: 'ke-follow-ups', label: 'Follow-ups', icon: 'calendar-days', path: '/koolenergies/follow-ups', department: 'KOOLENERGIES' },
 { id: 'ke-targets', label: 'Targets', icon: 'gauge', path: '/koolenergies/targets', department: 'KOOLENERGIES' },
 { id: 'ke-reports', label: 'Reports', icon: 'file-chart', path: '/koolenergies/reports', department: 'KOOLENERGIES' },
 { id: 'ke-team-members', label: 'Team members', icon: 'users-round', path: '/koolenergies/team-members', department: 'KOOLENERGIES' },
 // Chat Admin: the WhatsApp chatbot (moved in from its own app). The Chat Admin can share these screens with other
 // departments (Screen access); a shared one shows in that department's menu too (sharedHere below).
 { id: 'chat-admin-conversations', label: 'Conversations', icon: 'cs-live-chat', path: '/chat-admin/conversations', department: 'CHAT_ADMIN', section: 'Inbox' },
 { id: 'chat-admin-escalations', label: 'AI escalations', icon: 'escalation', path: '/chat-admin/escalations', department: 'CHAT_ADMIN', section: 'Inbox' },
 { id: 'chat-admin-reassignments', label: 'Reassignments', icon: 'history', path: '/chat-admin/reassignments', department: 'CHAT_ADMIN', section: 'Inbox' },
 { id: 'chat-admin-contacts', label: 'Contacts', icon: 'contact', path: '/chat-admin/contacts', department: 'CHAT_ADMIN', section: 'Contacts' },
 { id: 'chat-admin-leads', label: 'Leads', icon: 'list-checks', path: '/chat-admin/leads', department: 'CHAT_ADMIN', section: 'Contacts' },
 { id: 'chat-admin-broadcasts', label: 'Broadcasts', icon: 'megaphone', path: '/chat-admin/broadcasts', department: 'CHAT_ADMIN', section: 'Campaigns' },
 { id: 'chat-admin-templates', label: 'Templates', icon: 'form', path: '/chat-admin/templates', department: 'CHAT_ADMIN', section: 'Campaigns' },
 { id: 'chat-admin-quick-replies', label: 'Quick replies', icon: 'chat', path: '/chat-admin/quick-replies', department: 'CHAT_ADMIN', section: 'Campaigns' },
 // The AI agents: the bots (each set up on its Configure, where its AI settings are), how they pass chats, what they know.
 { id: 'chat-admin-bots', label: 'Bots', icon: 'comms', path: '/chat-admin/bots', department: 'CHAT_ADMIN', section: 'AI agents' },
 { id: 'chat-admin-workflow', label: 'Workflow', icon: 'activity', path: '/chat-admin/workflow', department: 'CHAT_ADMIN', section: 'AI agents' },
 { id: 'chat-admin-knowledge', label: 'Bot knowledge', icon: 'book', path: '/chat-admin/knowledge', department: 'CHAT_ADMIN', section: 'AI agents' },
 { id: 'chat-admin-ai-learning', label: 'AI learning', icon: 'trend', path: '/chat-admin/ai-learning', department: 'CHAT_ADMIN', section: 'AI agents' },
 { id: 'chat-admin-products', label: 'Products', icon: 'package', path: '/chat-admin/products', department: 'CHAT_ADMIN', section: 'AI agents' },
 { id: 'chat-admin-ai-models', label: 'AI models', icon: 'configuration', path: '/chat-admin/ai-models', department: 'CHAT_ADMIN', section: 'AI agents' },
 { id: 'chat-admin-analytics', label: 'Analytics', icon: 'chart', path: '/chat-admin/analytics', department: 'CHAT_ADMIN', section: 'Insights' },
 { id: 'chat-admin-usage', label: 'Usage', icon: 'gauge', path: '/chat-admin/usage', department: 'CHAT_ADMIN', section: 'Insights' },
 { id: 'chat-admin-system', label: 'Channels & bot status', icon: 'settings', path: '/chat-admin/system', department: 'CHAT_ADMIN', section: 'Chat setup' },
 { id: 'chat-admin-routing', label: 'Routing', icon: 'network', path: '/chat-admin/routing', department: 'CHAT_ADMIN', section: 'Chat setup' },
 // Chat Admin's calendar: under Chat setup (after its sections).
 { id: 'chat-admin-calendar', label: 'Calendar', icon: 'calendar-days', path: '/chat-admin/calendar', department: 'CHAT_ADMIN' },
 // Sales opens KoolSpace deals; Credit reviews them (KoolSpace Orders / Credit Review, shared with those departments: Credit's is under Sales Support).
 { id: 'sales-koolspace-deals', label: 'KoolSpace deals', icon: 'clipboard', path: '/sales/koolspace-deals', department: 'SALES' },
 // The Forms area (the header switch's "Forms"): for anyone whose role allows its screens, whatever their department.
 { id: 'forms-dashboard', label: 'Dashboard', icon: 'grid', path: '/forms', department: 'FORMS' },
 { id: 'forms-all', label: 'Forms', icon: 'form', path: '/forms/all', department: 'FORMS' },
 { id: 'forms-meeting-scheduler', label: 'Meeting scheduler', icon: 'meeting-scheduler', path: '/forms/meeting-scheduler', department: 'FORMS' },
 { id: 'forms-adverts', label: 'Adverts', icon: 'megaphone', path: '/forms/adverts', department: 'FORMS' },
 // Shared by every department: last, after each department's Announcements.
 { id: 'surveys', label: 'Surveys', icon: 'survey', path: '/surveys' },
 // Team chat: staff messaging each other, in every department.
 { id: 'chats', label: 'Team chat', icon: 'team-chat', path: '/chats' },
 // Google Drive screens, in their own dropdown (googleSubItems), for everyone.
 { id: 'google', label: 'Google', icon: 'google', path: '/google' },
 // Support (for everyone, every department), at the bottom above Settings. "New" badge: utils/featureTours.ts.
 // IT help (was Support): the staff help desk, for everyone in every department; IT Support gets every ticket.
 { id: 'support', label: 'IT help', icon: 'it-help', path: '/support' },
 // Starters and leavers: line managers and HR tell IT about a new starter or a leaver (shown to them only).
 { id: 'it-starters-leavers', label: 'Starters and leavers', icon: 'starters-leavers', path: '/it-help/people' },
 { id: 'settings', label: 'Settings', icon: 'settings', path: '/settings' }
];
