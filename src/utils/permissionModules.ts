// The permission modules, as on Settings → Permission. Mirrors the API's
// src/utils/defaultPermissions.js (same names; the API is the source of truth
// for what a role holds and enforces it). Used by the side menu, the page
// guard in AppShell and the "new role" modal.
//
// Each module belongs to a department (Sales, After Sales) or is shared by
// all of them. A person only uses the modules of departments they're in, and
// the Permission page shows a role its own department's modules plus the
// shared ones.

export type ModuleId =
	| 'myDay'
	| 'calendar'
	| 'leave'
	| 'myProgress'
	| 'dashboard'
	| 'leaderboard'
	| 'scorecards'
	| 'collections'
	| 'commissions'
	| 'commissionPayouts'
	| 'koolPilot'
	| 'reports'
	| 'customers'
	| 'allCustomers'
	| 'assignProspects'
	| 'marketplaceAgents'
	| 'koolspaceCustomers'
	| 'visitLists'
	| 'fieldActivity'
	| 'itinerary'
	| 'coaching'
	| 'meetings'
	| 'teamMap'
	| 'float'
	| 'targets'
	| 'teamMembers'
	| 'structure'
	| 'lists'
	| 'fieldWork'
	| 'logCall'
	| 'systemSetting'
	| 'roles'
	| 'permission'
	| 'announcements'
	| 'salesSupport'
	| 'salesResources'
	| 'surveys'
	| 'forms'
	| 'meetingScheduler'
	| 'meetingLeads'
	| 'meetingLeadExport'
	| 'auditLog'
	| 'departments'
	| 'afterSalesDashboard'
	| 'jobs'
	| 'allJobs'
	| 'myJobs'
	| 'jobSheet'
	| 'afterSalesAttendance'
	| 'repoAttendance'
	| 'repoFieldActivities'
	| 'repoTeamMap'
	| 'repoFloat'
	| 'afterSalesReports'
	| 'visitChecks'
	| 'afterSalesTeamMap'
	| 'assignmentCentre'
	| 'escalationSheet'
	| 'engineerPerformance'
	| 'appearanceRatings'
	| 'liveTracking'
	| 'engineers'
	| 'afterSalesActivity'
	| 'taskTypes'
	| 'storeRoom'
	| 'engineerPayments'
	| 'asFloat'
	| 'deletionApprovals'
	| 'csDeletionApprovals'
	| 'creditAssessment'
	| 'creditParTickets'
	| 'creditCsTickets'
	| 'payoutClosures'
	| 'payoutClosureSheet'
	| 'salesActivity'
	| 'afterSalesTargets'
	| 'csAttendance'
	| 'csDashboard'
	| 'csInquiries'
	| 'csTickets'
	| 'csInvestigations'
	| 'csFollowUps'
	| 'csOnboarding'
	| 'csLiveChat'
	| 'csSla'
	| 'csRmcReminders'
	| 'repoDashboard'
	| 'repoReports'
	| 'repoCases'
	| 'allRepoCases'
	| 'repoAssignments'
	| 'myAssignments'
	| 'caseReview'
	| 'repoOfficers'
	| 'repoBudgets'
	| 'repoExpenses'
	| 'paymentVerification'
	| 'repoResources'
	| 'securityResources'
	| 'repoTargets'
	| 'adverts'
	| 'surveyApp'
	| 'expenseApp'
	| 'inventoryApp'
	| 'analyticsApp'
	| 'switchDepartment'
	| 'afterSalesCalendar'
	| 'csCalendar'
	| 'repoCalendar'
	| 's4nDashboard'
	| 's4nEvaluations'
	| 's4nAllEvaluations'
	| 's4nPipeline'
	| 's4nPriceQueries'
	| 's4nCreditReview'
	| 's4nOrders'
	| 's4nAgents'
	| 's4nReports'
	| 's4nPricing'
	| 's4nBrands'
	| 's4nPricingDesk'
	| 's4nPriceApproval'
	| 's4nSettings'
	| 's4nUnits'
	| 's4nLogistics'
	| 's4nWarehouse'
	| 's4nLots'
	| 's4nMaterials'
	| 's4nObsoleteApproval'
	| 's4nResalePricing'
	| 's4nCatalogue'
	| 'creditCalendar'
	| 's4nCalendar'
	| 'ksCalendar'
	| 'financeCalendar'
	| 'chatCalendar'
	| 'ksDashboard'
	| 'ksOrders'
	| 'ksAllOrders'
	| 'ksCreditReview'
	| 'ksSalesOrders'
	| 'ksRegistration'
	| 'ksStageOverride'
	| 'ksPayments'
	| 'ksReports'
	| 'ksSettings'
	| 'ksProcurement'
	| 'vendorContracts'
	| 'ksInventory'
	| 'ksStocking'
	| 'ksInstallation'
	| 'ksOnboarding'
	| 'ksMargins'
	| 'ksPaymentTracker'
	| 'ksCustomerDashboard'
	| 'ksCustomerOrders'
	| 'financeDashboard'
	| 'financeSales'
	| 'financeRepayments'
	| 'financeExpenses'
	| 'financeFloats'
	| 'procurementPriceReview'
	| 'financeStorePayments'
	| 'financeCollections'
	| 'financeCollectionOfficers'
	| 'financeBankStatements'
	| 'financeOutrightFlex'
	| 'distributorAccounts'
	| 'financeSalesTracking'
	| 'interdivisionalInvoices'
	| 'financePricing'
	| 'financeStock'
	| 'financeCustomers'
	| 'financeReports'
	| 'kycDashboard'
	| 'itDashboard'
	| 'repoReturns'
	| 'inventoryUnits'
	| 'supplyChain'
	| 'supplyChainApprovals'
	| 'outboundOrders'
	| 'orderApprovals'
	| 'swaps'
	| 'debitMandates'
	| 'debitMandatesPayments'
	| 'debitMandatesIntegrations'
	| 'itTickets'
	| 'itTicketAssignment'
	| 'itAssets'
	| 'itAssetCosts'
	| 'itOnboarding'
	| 'staffOnboardingRequests'
	| 'itReports'
	| 'itSettings'
	| 'softwareDashboard'
	| 'softwareBugs'
	| 'softwareRequests'
	| 'itAppRequests'
	| 'kycPortfolio'
	| 'kycCustomers'
	| 'kycVisits'
	| 'kycAgentDashboard'
	| 'kycAssessments'
	| 'customerIntelligence'
	| 'kycReports'
	| 'procurementDashboard'
	| 'logisticsDashboard'
	| 'logisticsDeliveries'
	| 'logisticsDispatch'
	| 'logisticsTasks'
	| 'logisticsLiveTracking'
	| 'logisticsHubs'
	| 'logisticsFreezerDeployments'
	| 'logisticsDeliveryIssues'
	| 'logisticsRiders'
	| 'logisticsRatings'
	| 'logisticsFleet'
	| 'logisticsFinance'
	| 'logisticsReports'
	| 'logisticsSellers'
	| 'mandates'
	| 'collectionsAccounts'
	| 'allCollectionsAccounts'
	| 'collectionsApprovals'
	| 'collectionsSettings'
	| 'procurementRequests'
	| 'procurementApprovals'
	| 'procurementVendors'
	| 'procurementWorkflows'
	| 'floatCenter'
	| 'floatApprovals'
	| 'floatPayments'
	| 'crmLeads'
	| 'crmContacts'
	| 'crmTasks'
	| 'crmSetup'
	| 'automations'
	| 'automationsConnections'
	| 'angazaDetails'
	| 'angazaIdEditing'
	// Chat Admin (the WhatsApp chatbot)
	| 'chatConversations'
	| 'chatAllConversations'
	| 'chatEscalations'
	| 'chatReassignments'
	| 'chatLeads'
	| 'chatContacts'
	| 'chatProducts'
	| 'chatQuickReplies'
	| 'chatTemplates'
	| 'chatBroadcasts'
	| 'chatEmailCampaigns'
	| 'chatAiSettings'
	| 'chatRouting'
	| 'chatAnalytics'
	| 'chatUsage'
	| 'chatSystem'
	| 'chatScreenAccess'
	| 'chatBotKnowledge'
	// KoolEnergies (dedicated solar energy CRM division)
	| 'keDashboard'
	| 'keAttendance'
	| 'keActivities'
	| 'keCustomers'
	| 'kePipeline'
	| 'keFollowUps'
	| 'keTargets'
	| 'keReports'
	| 'keFloat'
	| 'energySupport'
	| 'assignEnergyProspects'
	| 'keLeadRouting'
	| 'keLeadAssignment'
	| 'keIndividualPrivileges';

/** Department codes (the API's departments table). SHARED = every department. */
export type DepartmentCode = 'SALES' | 'AFTER_SALES' | 'CUSTOMER_SUCCESS' | 'COMMUNITY_MANAGERS' | 'REPOSSESSION' | 'CREDIT' | 'SCRAP4NEW' | 'KOOLSPACE' | 'FINANCE' | 'KYC' | 'IT_SUPPORT' | 'SOFTWARE' | 'INVENTORY' | 'PROCUREMENT' | 'LOGISTICS' | 'MANDATES' | 'COLLECTIONS' | 'KOOLENERGIES' | 'DEBIT_MANDATES' | 'CRM_TEAMSPACE' | 'AUTOMATIONS' | 'FORMS' | 'CHAT_ADMIN' | 'BACKEND' | 'SHARED';
/** The header's own areas, which are departments too (people are put in them in Settings → Departments). */
export const AREA_DEPARTMENTS = ['CRM_TEAMSPACE', 'AUTOMATIONS', 'FORMS'] as const;

export interface PermissionModule {
	id: ModuleId;
	/** The name stored on roles (matched without spaces, any case). */
	name: string;
	about: string;
	/** Pages this module opens: a first URL segment ('customers') or two ('aftersales/jobs'). */
	paths: string[];
	department: DepartmentCode;
	/** Other departments that also use it, with their own roles (Credit: Sales Support, the Sales dashboard). */
	alsoIn?: DepartmentCode[];
	/** Sub-heading on the Permission page. */
	group: string;
}

const S = (id: ModuleId, name: string, about: string, paths: string[], group: string): PermissionModule => ({ id, name, about, paths, department: 'SALES', group });
const SH = (id: ModuleId, name: string, about: string, paths: string[]): PermissionModule => ({ id, name, about, paths, department: 'SHARED', group: 'Company and admin' });
const AS = (id: ModuleId, name: string, about: string, paths: string[]): PermissionModule => ({ id, name, about, paths, department: 'AFTER_SALES', group: 'After Sales' });
const CS = (id: ModuleId, name: string, about: string, paths: string[]): PermissionModule => ({ id, name, about, paths, department: 'CUSTOMER_SUCCESS', group: 'Customer Success' });
// The Forms area (the header switch's "Forms"): shared by every department, its own heading on the Permission page.
const FA = (id: ModuleId, name: string, about: string, paths: string[]): PermissionModule => ({ id, name, about, paths, department: 'SHARED', group: 'Forms and adverts' });
const RP = (id: ModuleId, name: string, about: string, paths: string[], group: string): PermissionModule => ({ id, name, about, paths, department: 'REPOSSESSION', group });
const SN = (id: ModuleId, name: string, about: string, paths: string[], group: string): PermissionModule => ({ id, name, about, paths, department: 'SCRAP4NEW', group });
const FN = (id: ModuleId, name: string, about: string, paths: string[]): PermissionModule => ({ id, name, about, paths, department: 'FINANCE', group: 'Finance' });
// Chat Admin: the WhatsApp chatbot's screens (/chat-admin), shareable with other departments by the Chat Admin.
const CH = (id: ModuleId, name: string, about: string, paths: string[], group: string): PermissionModule => ({ id, name, about, paths, department: 'CHAT_ADMIN', group });
const IT = (id: ModuleId, name: string, about: string, paths: string[]): PermissionModule => ({ id, name, about, paths, department: 'IT_SUPPORT', group: 'IT Support' });
const KYC_MOD = (id: ModuleId, name: string, about: string, paths: string[]): PermissionModule => ({ id, name, about, paths, department: 'KYC', group: 'KYC Management' });
const FL = (id: ModuleId, name: string, about: string, paths: string[]): PermissionModule => ({ id, name, about, paths, department: 'FINANCE', group: 'Float app' });
const PR = (id: ModuleId, name: string, about: string, paths: string[]): PermissionModule => ({ id, name, about, paths, department: 'PROCUREMENT', group: 'Procurement' });
const KS = (id: ModuleId, name: string, about: string, paths: string[], group: string, alsoIn?: DepartmentCode[]): PermissionModule => ({ id, name, about, paths, department: 'KOOLSPACE', group, ...(alsoIn ? { alsoIn } : {}) });

export const PERMISSION_MODULES: PermissionModule[] = [
	S('myDay', 'My Day', "The My day page: today's targets, list and follow-ups", ['home'], 'Overview'),
	S(
		'calendar',
		'Calendar',
		"The calendar: appointments and meetings with reminders, plus follow-ups, visit lists and team meetings (View = your own; managers also their team's. Create = add, Edit = change, Delete = cancel)",
		['calendar'],
		'Overview',
	),
	S(
		'leave',
		'Leave',
		"Leave admin: everyone's leave on one calendar (View), record leave for someone, approved straight away (Create), approve any leave and set up leave types and their approval flow (Edit), cancel anyone's leave (Delete). Everyone applies for their own leave, and approvers see their team's, without this",
		[],
		'Overview',
	),
	S('myProgress', 'My Progress', 'The My progress page: own targets against what was done', ['performance', 'my-scorecard'], 'Overview'),
	{ ...S('dashboard', 'Dashboard', "Team numbers and charts (in Credit: Credit's own reviews, KoolSpace credit, orders, registrations and payments)", ['dashboard', 'credit/dashboard'], 'Overview'), alsoIn: ['CREDIT'] },
	S('leaderboard', 'Leaderboard', 'Rankings, and who needs support', ['leaderboard'], 'Overview'),
	S('scorecards', 'Scorecards', 'Monthly performance scores and target vs actual for the team (Edit = change the scoring rules, Super Admin level only)', ['scorecards'], 'Overview'),
	S('collections', 'Collections', 'Payments received from customers, credited to agents (Create = record or import, Edit = void)', [], 'Overview'),
	// Commission on each weekly freezer-plan payment; Finance uses it too (alsoIn), and pays with Commission Payouts.
	{ ...S('commissions', 'Commissions', "Agents' commission on their customers' weekly payments (View = your own; Edit = everyone's, approve them and sync)", ['commissions', 'finance/commissions'], 'Overview'), alsoIn: ['FINANCE'] },
	FN('commissionPayouts', 'Commission Payouts', 'Mark approved commissions paid, with the payout reference (Edit)', []),
	S('koolPilot', 'KoolPilot', "KoolPilot, the AI assistant in the Sales header: ask about people's performance, visits and leads (only those you can already see), get charts and PDFs", [], 'Overview'),
	S('reports', 'Reports', 'Excel / CSV exports for the BI team (everyone sees their own target vs actual)', [], 'Overview'),
	S('customers', 'Customers', 'Customer records, import, lead status', ['customers'], 'Customers and field work'),
	S(
		'allCustomers',
		'All Customers',
		"See every customer in the company, including the unassigned Telesales and Field queues (otherwise: your own and your team's)",
		[],
		'Customers and field work',
	),
	S('visitLists', 'Visit Lists', 'Who visits or calls which customers', ['visit-lists'], 'Customers and field work'),
	S('fieldActivity', 'Field Activity', "The team's visits, calls and check-ins", ['activity'], 'Customers and field work'),
	S('itinerary', 'Itinerary', "Managers' weekly plans", ['itinerary'], 'Customers and field work'),
	S('coaching', 'Coaching', 'Coaching sessions and scores', ['coaching', 'telesales'], 'Coaching and targets'),
	S('meetings', 'Meetings', 'Team meetings and trainings', ['meetings'], 'Coaching and targets'),
	S('teamMap', 'Team Map', 'Where the team checked in', ['team-map'], 'Customers and field work'),
	S('float', 'Float', 'Float allocations and expenses', ['float'], 'Customers and field work'),
	S('targets', 'Targets', 'Daily and weekly targets', ['targets'], 'Coaching and targets'),
	SH('teamMembers', 'Team Members', 'Staff, logins, org chart', ['team-members', 'org-chart', 'field-contacts', 'aftersales/team-members', 'aftersales/field-contacts', 'customer-success/team-members', 'customer-success/org-chart', 'credit/team-members', 'credit/sales-team-members', 'credit/field-contacts', 'scrap4new/team-members', 'koolspace/team-members', 'finance/team-members', 'community-managers/team-members', 'it-support/team-members', 'software/team-members', 'inventory/team-members', 'procurement/team-members', 'logistics/team-members', 'mandates/team-members', 'debit-mandates/team-members', 'koolenergies/team-members']),
	S('structure', 'Structure', 'Regions and business units', ['structure'], 'Sales setup'),
	S('lists', 'Lists', 'Categories, lead statuses, product lines, criteria', ['lists', 'categories'], 'Sales setup'),
	S('fieldWork', 'Field Work', 'Check-in radius, work days, Angaza link', ['field-work'], 'Sales setup'),
	S('logCall', 'Log a Call', 'Log phone calls with customers (Create = may log calls)', [], 'Customers and field work'),
	SH('systemSetting', 'System Setting', 'General settings, company details and documentation', ['settings']),
	SH('roles', 'Roles', 'Create, rename and delete roles (Settings → Roles)', []),
	SH('permission', 'Permission', 'Change what each role can see and do (Settings → Permission)', []),
	SH('announcements', 'Announcements', 'Create, edit, end and delete announcements (everyone still sees the announcements meant for them)', ['announcements', 'aftersales/announcements', 'customer-success/announcements', 'community-managers/announcements', 'repossession/announcements', 'credit/announcements', 'scrap4new/announcements', 'koolspace/announcements', 'finance/announcements', 'it-support/announcements', 'software/announcements', 'inventory/announcements', 'koolenergies/announcements', 'debit-mandates/announcements', 'chat-admin/announcements']),
	S('salesResources', 'Sales Resources', 'Pricing, brochures, presentations and other approved materials (View = browse and download, Create = upload, Edit = change, replace, archive and manage categories, Delete = delete)', ['sales-resources'], 'Customers and field work'),
	{ ...S('salesSupport', 'Sales Support', 'Sales support dashboard: prospect documentation review, verification, and direct prospecting', ['sales-support', 'prospects', 'credit/sales-support'], 'Customers and field work'), alsoIn: ['CREDIT'] },
	S('assignProspects', 'Assign Prospects', 'Sales Support Team Lead: assign or reassign each prospect to an officer, and work any prospect (officers work only those assigned to them)', [], 'Customers and field work'),
	S('marketplaceAgents', 'Marketplace Agents', "Every agent's KoolBuy marketplace customers: each agent, the customers who joined through their link, and each customer's purchases, freezer plan, weekly spend and weeks left (View)", ['marketplace-agents'], 'Customers and field work'),
	// Sales' own KoolSpace customers screen: Sales only, on for every Sales role (an admin can take it off).
	S('koolspaceCustomers', 'KoolSpace Customers', "The KoolSpace (KoolBuy marketplace) customers who joined through the agent's own link: their purchases, freezer plan, weekly payments and receipts (View)", ['marketplace-customers', 'koolspace-orders'], 'Customers and field work'),
	{ id: 'surveys', name: 'Surveys', about: 'Staff feedback surveys (View = results, Create = new surveys, Edit = change, publish, close and run AI analysis, Delete = delete). Everyone still answers the surveys meant for them', paths: ['surveys'], department: 'SALES', group: 'Company and admin' },
	// The Forms area (/forms): forms for your own use (shown in departments' Forms tabs when set), meeting forms and adverts.
	FA('forms', 'Forms', "Forms with a public link anyone can fill in, and their responses (View = forms and responses, Create = new forms, Edit = change, open and close, show in departments, arrange the dashboard, Delete = delete forms and responses). Your own forms, and those shown in your departments", ['forms', 'forms/all', 'customer-success/forms', 'repossession/forms', 'aftersales/forms']),
	// Meeting Scheduler: public meeting forms for a forum or virtual meetings (app/forms/meeting-scheduler). The lead sheet
	// (/forms/meeting-scheduler/<id>/leads) also needs Meeting Scheduler → View to be reached; it checks Meeting Leads itself.
	FA('meetingScheduler', 'Meeting Scheduler', 'Public meeting forms with a link and QR code (View = forms, Create = new forms, Edit = customise, publish, unpublish, share and arrange the dashboard, Delete = delete forms)', ['meeting-scheduler', 'forms/meeting-scheduler']),
	FA('meetingLeads', 'Meeting Leads', "The lead sheet of each meeting form's submissions (View = the sheet, Edit = change booking and lead status, Delete = delete submissions)", []),
	FA('meetingLeadExport', 'Meeting Lead Export', 'Download a meeting form\'s lead sheet as Excel or CSV (View = may export)', []),
	// The Marketplace's apps as privileges: the level someone gets when their request is approved (the API's apps.catalog.js).
	{ id: 'surveyApp', name: 'Survey App', about: 'The Survey app: the level someone gets when their request is approved (View = see surveys and responses, Create = make and send surveys, Delete = admin: everyone’s surveys). Customers answering a survey link need nothing', paths: [], department: 'SALES', group: 'Apps' },
	{ id: 'expenseApp', name: 'Expense App', about: 'The Expense app: the level someone gets when their request is approved (View = see their own, Create = record expenses and submit reports, Delete = admin: everyone’s, reimbursements and settings). Without it ticked, staff get Create. Line managers approve without it', paths: [], department: 'FINANCE', group: 'Apps' },
	{ id: 'inventoryApp', name: 'Inventory App', about: 'The Inventory app (items, stock, sales orders, invoices, purchases, as in Zoho Inventory): the level someone gets when their request is approved (View = see them, Create = make and change sales orders, invoices and the rest, Delete = admin: delete, and settings). Without it ticked, View', paths: [], department: 'INVENTORY', group: 'Apps' },
	{ id: 'analyticsApp', name: 'Analytics App', about: 'The Analytics app (the call centre dashboard from HoduCC: calls, agents, log-in and break time, the call log): the level someone gets when their request is approved (View or Create = the dashboards, Delete = admin: also Sync now). Without it ticked, View', paths: [], department: 'SHARED', group: 'Apps' },
	FA('adverts', 'Adverts', 'Image and video adverts that pop up in the departments you pick, when and where you set (View = adverts and their views, Create = new ones, Edit = change, pause and resume, Delete = delete). Everyone still sees the adverts meant for them', ['forms/adverts']),
	SH('auditLog', 'Audit Log', 'Who changed what', []),
	// Finance Operations module 2: every division takes part; Finance reviews and posts (the API's "314").
	SH('interdivisionalInvoices', 'Interdivisional Invoices', "One division asks another for a service, and bills it: View = what your divisions are part of; Create = raise service requests and invoices for your division; Edit = head of division (accept requests, accept, query or reject each charge, sign off); Finance's people with Edit review, approve and record the Xero posting", ['interdivisional']),
	{ id: 'departments', name: 'Departments', about: "Settings → Departments: put people in departments, with a role in each (View = see your departments' people, Edit = change them). Super admins always have it", paths: [], department: 'SALES', group: 'Company and admin' },
	{ id: 'switchDepartment', name: 'Switch Department', about: 'The department switch at the top of the header: open any department, with what this role allows there (super admin always has it)', paths: [], department: 'SALES', group: 'Company and admin' },
	AS('afterSalesDashboard', 'After Sales Dashboard', 'Job totals, engineers, regions and pending reasons', ['aftersales/dashboard']),
	AS('afterSalesCalendar', 'After Sales Calendar', "Appointments with reminders, and the jobs and site visits on each day (View = your own; the department's admins and managers also their team's. Create = add, Edit = change, Delete = cancel)", ['aftersales/calendar']),
	AS('jobs', 'Jobs', 'Service requests: the job list for the desk, RMCs and admins (shown with All Jobs or Assignment Centre). Create = log a job, also from My jobs; Edit = change and assign', ['aftersales/jobs']),
	AS('allJobs', 'All Jobs', 'See every job, not just your own', []),
	AS('myJobs', 'My Jobs', "Your jobs, as the engineer or the RMC, with each job's details and visit steps on the same page; an engineer needs only this (Edit = do the work, and an RMC assigns their engineers; Delete = ask to delete a visit photo they took, sent to Deletion approvals)", ['aftersales/my-jobs']),
	AS('jobSheet', 'Job Sheet', 'The jobs spreadsheet, Google Sheets, Excel and Power BI', ['aftersales/sheet']),
	AS('afterSalesAttendance', 'After Sales Attendance', 'The After Sales team\'s clock-ins', ['aftersales/attendance']),
	AS('afterSalesReports', 'After Sales Reports', 'Job reports by day, week, month and year', ['aftersales/reports']),
	AS('visitChecks', 'Visit Checks', 'Review field visits and confirm with customers', ['aftersales/visits']),
	AS('afterSalesTeamMap', 'After Sales Team Map', 'Where the engineers were on a day', ['aftersales/team-map']),
	// Shown as "Maintenance sheet"; the name stays "Assignment Centre" so roles keep their settings.
	AS('assignmentCentre', 'Assignment Centre', "The Maintenance sheet tab, and jobs waiting for an engineer (Edit = assign them). Off: the tab is hidden and the sheet won't open, even if it's shared with them; on: its share list decides view or edit", ['aftersales/maintenance', 'aftersales/assign']),
	// The Escalation sheet After Sales and Customer Success share (its tab in each).
	{
		...AS('escalationSheet', 'Escalation Sheet', "The Escalation sheet tab (After Sales and Customer Success). Off: the tab is hidden and the sheet won't open, even if it's shared with them; on: its share list decides view or edit", ['aftersales/escalations', 'customer-success/escalations']),
		alsoIn: ['CUSTOMER_SUCCESS'],
	},
	AS('engineers', 'Engineers', "Engineers' skills, regions and availability, and the RMCs page: each RMC's region (Edit = change them)", ['aftersales/engineers', 'aftersales/rmcs']),
	AS('afterSalesActivity', 'After Sales Activity', 'Everything that happened on jobs', ['aftersales/activity']),
	AS('taskTypes', 'Task Types', 'Task types and the photos each needs (Edit = change them)', ['aftersales/task-types']),
	AS('storeRoom', 'Store Room', 'Parts and units engineers collect from or return to the store, with photos (View = see every record, Edit = confirm or query them). Engineers record their own from My jobs', ['aftersales/store']),
	// The API's id 260: amounts RMCs put on their engineers' jobs (one job or several joined), Paid / Not paid. Engineers see their own on My jobs.
	AS('deletionApprovals', 'Deletion Approvals', "Tickets the RMCs asked to delete (Service requests → Delete tickets (with approval)) and evidence photos engineers deleted: they stay until approved here. View = see the queue, with a count on the menu and a notification for each request; Edit = approve (deleted) or reject (it stays)", ['aftersales/deletions']),
	AS('asFloat', 'After Sales Float', "Engineers' kilometres from their job trips (On my way) at After Sales' rate per km, claimed per day: every engineer's kilometres, amounts and claims (View); approve, reject and mark paid, and set the rate per km (Edit). Engineers see and claim their own without it", []),
	AS('engineerPayments', 'Engineer Payments', "Amounts for engineers' jobs: the RMC puts an amount on the jobs they gave an engineer, one job or several of the same engineer's joined (Create), marks them Paid or Not paid (Edit), removes an unpaid one (Delete). View = payments on their own tasks; See all payments = everyone's. Engineers see their own on My jobs", ['aftersales/payments']),
	// The page itself is every After Sales person's (their own leads and target); this module adds the team and the targets.
	AS('salesActivity', 'Sales Activity', 'Leads the After Sales team finds for Sales, and their lead targets. Everyone in After Sales logs their own leads and sees their own progress; View = the whole team\'s leads and progress, Edit = set the lead targets per role or person', []),
	// The page itself is every After Sales person's (their own progress); this module adds the team and setting targets.
	AS('afterSalesTargets', 'After Sales Targets', "Targets for every After Sales activity: jobs completed (all, or one task type such as Installation or Brazing), leads logged and leads that became sales, per role with a per-person override. Everyone in After Sales sees their own progress; View = the whole team's progress and the targets, Edit = set them", []),
	AS('engineerPerformance', 'Engineer Performance', "Every Field Engineer's six measures (maintenance resolution, installation completion, sales engagements, customer rating, appearance, punctuality), the team summary and each engineer's day-by-day report (View); set the goals, the deadlines and the sales waiver (Edit). Engineers see their own without it", []),
	AS('appearanceRatings', 'Appearance Ratings', "The engineers' clock-in pictures each day (View), and rating their professional appearance: dressing, attire, neatness (Edit)", ['aftersales/appearance']),
	// The API's id 162: following the engineers live on their way to a job ("On my way", before check-in).
	AS('liveTracking', 'Live Tracking', 'Follow the engineers live on the map: everyone on duty (clock-in to clock-out) and on the way to a job or heading home, their position and trail as they move (View). All service requests: every engineer; otherwise the jobs they are the RMC on', ['aftersales/live-tracking']),
	CS('csAttendance', 'Customer Success Attendance', "The Customer Success team's clock-ins", ['customer-success/attendance']),
	// Which dashboard (team or agent) is chosen per role, under this module in Settings → Permission.
	CS('csDashboard', 'Customer Success Dashboard', "The team dashboard (tickets, charts, follow ups, activity) or the role's own agent dashboard", ['customer-success/dashboard', 'customer-success/agent-dashboard']),
	CS('csCalendar', 'Customer Success Calendar', "Appointments with reminders, and follow-ups due and tickets' SLA deadlines (View = your own; the department's admins and managers also their team's. Create = add, Edit = change, Delete = cancel)", ['customer-success/calendar']),
	CS('csInquiries', 'Inquiries & Complaints', 'New inquiries and complaints (Create = log one, Edit = assign a team or person, add notes)', ['customer-success/inquiries', 'customer-success/reminders']),
	CS('csTickets', 'Support Tickets', 'Every ticket and its history (Edit = assign, escalate, resolve, close or reopen)', ['customer-success/tickets']),
	CS('csInvestigations', 'Investigations', 'Tickets under investigation and their findings (Edit = add findings, move the stage on)', ['customer-success/investigating']),
	CS('csFollowUps', 'Customer Follow Ups', 'Calling customers back after a fix (Create = set one, Edit = record attempts and outcomes)', ['customer-success/follow-ups']),
	CS('csLiveChat', 'Live Chat', 'Conversations with customers (Create = start one, Edit = reply, assign, link to a ticket, close)', ['customer-success/live-chat']),
	CS('csSla', 'Customer Success SLA', 'Response times for new tickets, engineer visits and follow-up calls (Edit = change them)', ['customer-success/sla']),
	// The Reminders page's "Reminders sent" tab (the page itself is the agents', under Inquiries & Complaints).
	CS('csDeletionApprovals', 'CS Deletion Approvals', "Tickets someone asked to delete (Inquiries & complaints or All support tickets → Delete, on a ticket they logged): they're marked Sent for deletion and stay until approved here. View = see the queue, with a count on the menu and a notification for each request; Edit = approve (the ticket is deleted) or reject (it stays). With Edit, deleting a ticket yourself happens at once", ['customer-success/deletions']),
	CS('csRmcReminders', 'RMC Reminders', 'Every reminder agents sent on escalated or unattended tickets (to the RMC, or whoever has the ticket): the ticket, who it went to, who sent it, when and how many (View). Admins have it; give it to whoever else should monitor them', []),
	{ ...CS('csOnboarding', 'Customer Onboarding', "Onboarding tasks raised when Credit completes a customer's verification: call the customer, explain how the product works, confirm they understand, rate logistics and installation, add pictures or documents, then complete it or set a follow-up. View sees them; Edit works them; Create also reassigns them and sets who gets new tasks", ['customer-success/onboarding', 'credit/onboarding']), alsoIn: ['CREDIT'] },
	// Repossession & Field Operations: /repossession is its home (anyone in the department); each area has its own page.
	// Finance sees Repossession too (Finance → Repossession, read-only): alsoIn.
	{ ...RP('repoDashboard', 'Repossession Dashboard', 'Cases, outcomes, officers, regions, money and exceptions', ['repossession/dashboard', 'repossession/repossessed-by-state', 'repossession/reconciliation', 'repossession/change-log', 'finance/repossession'], 'Overview'), alsoIn: ['FINANCE'] },
	RP('repoCalendar', 'Repossession Calendar', "Appointments with reminders, and assignments, deadlines and field visits (View = your own; the department's admins and managers also their team's. Create = add, Edit = change, Delete = cancel)", ['repossession/calendar'], 'Overview'),
	RP('repoReports', 'Repossession Reports', 'Daily, weekly and monthly reports and exports (Create = schedule them)', ['repossession/reports'], 'Overview'),
	{ ...RP('repoCases', 'Repossession Cases', 'Repossession cases (Create = add or upload the defaulters list, Edit = change, Delete = close by mistake)', ['repossession/cases', 'repossession/repossessed-freezers', 'finance/repossession-cases', 'finance/repossession-case'], 'Cases and field work'), alsoIn: ['FINANCE'] },
	{ ...RP('allRepoCases', 'All Repossession Cases', 'See cases, visits and money in every region (otherwise: your own regions, or your own work)', [], 'Cases and field work'), alsoIn: ['FINANCE'] },
	RP('repoAssignments', 'Repossession Assignments', 'Daily assignments to officers (Create = assign, Edit = reassign or cancel)', ['repossession/assignments'], 'Cases and field work'),
	RP('myAssignments', 'My Assignments', "The officer's own assignments and visits (Edit = record visits, outcomes and evidence)", ['repossession/my-assignments'], 'Cases and field work'),
	RP('caseReview', 'Case Review', 'Check visits: send back for correction, approve, close cases', ['repossession/review'], 'Cases and field work'),
	RP('repoOfficers', 'Repossession Officers', "Officers' regions, supervisors and availability (Edit = change them)", ['repossession/officers'], 'Cases and field work'),
	RP('repoBudgets', 'Repossession Budgets', 'Budget requests and field floats (Create = request, Edit = approve, Delete = cancel)', ['repossession/budgets'], 'Money and resources'),
	{ ...RP('repoExpenses', 'Repossession Expenses', 'Expense claims, receipts and reconciliation (Create = claim, Edit = approve or return)', ['repossession/expenses'], 'Money and resources'), alsoIn: ['FINANCE'] },
	RP('paymentVerification', 'Payment Verification', 'Confirm or reject a customer payment an officer reported', ['repossession/payments'], 'Money and resources'),
	RP('repoResources', 'Repossession Resources', 'Vehicles, ad hoc staff and other resources (Create = request, Edit = approve and record use)', ['repossession/resources'], 'Money and resources'),
	RP('securityResources', 'Security Resources', 'Armed or uniformed personnel: see and approve deployment details (others see only a count)', [], 'Money and resources'),
	RP('repoTargets', 'Repossession Targets', 'Targets, task types, evidence rules, resource categories and approval limits (Edit = change them)', ['repossession/settings'], 'Reports and setup'),
	RP('repoAttendance', 'Repossession Attendance', "The team's morning clock-ins: time, photo and location (View). Clocking in yourself needs nothing", ['repossession/attendance'], 'Cases and field work'),
	RP('repoFieldActivities', 'Repossession Field Activities', 'What each officer did in the field: every visit with its case, times, GPS, outcome and evidence, and a line per officer (View)', ['repossession/field-activities'], 'Cases and field work'),
	RP('repoTeamMap', 'Repossession Team Map', "Where the team was on a day: each officer's clock-in and visits on the map, and the route they took (View)", ['repossession/team-map'], 'Cases and field work'),
	RP('repoFloat', 'Repossession Float', "Daily float worked out from each officer's kilometres (clock-in and visits, by GPS) at Repossession's rate per km, the same as Sales' and After Sales': claims go to the line manager, the final approver, reconciliation, then payment. View = the Float page and your own claims; Create = claim your day; Edit = see every Repossession claim and set its rate and approvers", ['repossession/float'], 'Money and resources'),
	// Scrap4New (the API's defaultPermissions.js, ids 97-107, 149-151). Sales has evaluations and price queries too (alsoIn), at /sales/scrap4new/….
	SN('s4nDashboard', 'Scrap4New Dashboard', 'Evaluations, offers, decisions, price queries, credit and deliveries at a glance', ['scrap4new/dashboard'], 'Overview'),
	{ ...SN('s4nEvaluations', 'Scrap4New Evaluations', 'Trade-in evaluations (Create = new evaluation, Edit = record the customer\'s decision, the new freezer and the steps to delivery, Delete = close one)', ['scrap4new/evaluations', 'scrap4new/evaluation'], 'Evaluations'), alsoIn: ['SALES'] },
	{ ...SN('s4nAllEvaluations', 'All Scrap4New Evaluations', "See every agent's evaluations, price queries and orders (otherwise: your own)", [], 'Evaluations'), alsoIn: ['SALES'] },
	SN('s4nPipeline', 'Scrap4New Pipeline', 'Customers by stage (Edit = move them between stages)', ['scrap4new/pipeline'], 'Evaluations'),
	{ ...SN('s4nPriceQueries', 'Scrap4New Price Queries', 'Customers who reject the offer (Create = submit a query, Edit = approve with a revised price or reject)', ['scrap4new/price-queries'], 'Evaluations'), alsoIn: ['SALES'] },
	SN('s4nCreditReview', 'Scrap4New Credit Review', 'Approve or reject the credit assessment of instalment customers, and mark debit mandates done (Edit)', [], 'Evaluations'),
	SN('s4nOrders', 'Scrap4New Orders', 'Sales orders for the new freezers', ['scrap4new/orders'], 'Evaluations'),
	SN('s4nAgents', 'Scrap4New Agent Performance', 'Agents ranked by evaluations, acceptance and value', ['scrap4new/agents'], 'Reports and setup'),
	SN('s4nReports', 'Scrap4New Reports', 'Operations reports and exports', ['scrap4new/reports'], 'Reports and setup'),
	SN('s4nPricing', 'Scrap4New Pricing Rules', 'What each old freezer, refrigerator, solar panel and battery is worth (Create = add, Edit = change, Delete = remove)', ['scrap4new/pricing'], 'Reports and setup'),
	SN('s4nBrands', 'Equipment Brands', 'The brands agents pick from (Create = add, Edit = rename or switch off, Delete = remove)', ['scrap4new/brands'], 'Reports and setup'),
	// Scrap Department BRD, Flow 1 (the API's ids 149-151).
	SN('s4nPricingDesk', 'Scrap4New Pricing Desk', 'Evaluations waiting for a price (View sees the queue and everyone\'s evaluations; Edit = evaluate and issue the Price Confirmation)', ['scrap4new/pricing-desk'], 'Evaluations'),
	SN('s4nPriceApproval', 'Scrap4New Price Approval', 'Prices above the approval threshold (View sees them; Edit = approve or send back)', [], 'Evaluations'),
	// BRD Flow 2 (the API's ids 152-154): old units from the customer to the warehouse.
	SN('s4nUnits', 'Scrap4New Units', 'Every old unit collected, where it is and its history (View; Edit = schedule pickups from aggregation points and resolve units received with no request)', ['scrap4new/units', 'scrap4new/repossessed-units'], 'Units and warehouse'),
	SN('s4nLogistics', 'Scrap4New Logistics', 'Units to pick up and at aggregation points (View; Edit = record the pickup and drop-off, confirm transfers to the warehouse)', [], 'Units and warehouse'),
	SN('s4nWarehouse', 'Scrap4New Warehouse', 'Inventory: units in stock by region and place (View; Edit = register units received at a warehouse or application point, move them between places, confirm receipt, start processing, ask for obsolete approval, log units that arrive with no request)', ['scrap4new/inventory'], 'Units and warehouse'),
	// BRD Flow 2, C1-C5 (the API's id 155): selling units to scrap vendors in lots.
	SN('s4nLots', 'Scrap4New Lots', 'Scrap vendors and lots of warehouse units (View; Edit = add vendors, make lots, ask for and record offers, choose the vendor, record payment and close the lot)', ['scrap4new/lots', 'scrap4new/vendors'], 'Units and warehouse'),
	// BRD Flow 3 (the API's id 156): bad or obsolete warehouse components.
	SN('s4nMaterials', 'Scrap4New Materials', 'Material notices for bad or obsolete warehouse components (View; Create = raise a notice (Inventory); Edit = verify and classify, reject, put up for sale (Scrap Team). The write-off needs Warehouse intake: edit)', ['scrap4new/materials'], 'Units and warehouse'),
	// Revamp stage 2 (the API's id 223): no unit is obsolete without the Operations Lead.
	SN('s4nResalePricing', 'Scrap4New Resale Pricing', "Repossessed products' resale prices worked out by the formula (View sees every step; Edit = approve, override with a reason, reject, work out again, change the margin, threshold, allowance and redemption days; approve redemptions below the policy)", ['scrap4new/resale-pricing'], 'Units and warehouse'),
	SN('s4nCatalogue', 'Scrap4New Product Catalogue', 'Products ready to sell: checked in, inspected and priced (View; Create = record a sale or a customer\'s redemption)', ['scrap4new/catalogue'], 'Units and warehouse'),
	SN('s4nObsoleteApproval', 'Scrap4New Obsolete Approval', 'Units Inventory asks to mark obsolete (View sees them; Edit = approve or reject). No unit is obsolete without this approval', [], 'Units and warehouse'),
	SN('s4nSettings', 'Scrap4New Settings', 'Team pricing on or off, the scrap tag, approval thresholds, price validity and response times (Edit = change them; every change is logged)', ['scrap4new/settings'], 'Reports and setup'),
	// Every department's calendar (the API's ids 217-222): your own always; View lets managers open their team's.
	// Credit → Credit assessment (API: Credit Assessment): a Sales module shared into Credit, like Sales Support; agents can be given it to see their own customers' checks.
	{ id: 'creditAssessment', name: 'Credit Assessment', about: "A customer's credit check before approval: CRC, First Central, Zee Africa and Periculum, one step each (pulled from the bureau, or entered from its report), the calls to the customer and their guarantor (10 calls before either is marked not reachable), approve or reject, and the customer's rating. View = their own assessments; Create = start one; Edit = run checks, log calls, decide; Delete = remove one in progress; See all assessments = everyone's", paths: ['credit/assessments'], department: 'SALES', alsoIn: ['CREDIT'], group: 'Customers and field work' },
	// Credit → Escalation tickets (API module: Credit PAR Tickets, its old name): any complaint for a customer, PAR included, sent to After Sales' RMCs as jobs. Assign to RMCs is its action.
	{ id: 'creditParTickets', name: 'Credit PAR Tickets', about: "Escalation tickets: any complaint Credit raises for a customer (PAR, Not Cooling, Battery Issue and the rest), sent to After Sales' RMCs: each becomes a job on the RMC's My jobs, Service requests and the Maintenance sheet (PAR ones PAR flagged). View = see them and their job; Create = raise one; Edit = correct one, add notes, close or cancel it; Assign to RMCs = send one to an RMC, or move it to another before work starts", paths: ['credit/par-tickets'], department: 'CREDIT', group: 'Customers and field work' },
	// Credit → Customer Success tickets: tickets Customer Success sends to Credit; completing one sends it back to their Follow-ups.
	{ id: 'creditCsTickets', name: 'Credit CS Tickets', about: "Tickets Customer Success sends to Credit (escalated or assigned to the Credit team): View = see them, with a notification for each new one; Edit = log calls and follow ups with the customer and complete one, which sends it back to Customer Success as a follow up (their Follow-ups tab) to confirm with the customer", paths: ['credit/cs-tickets'], department: 'CREDIT', group: 'Customers and field work' },
	// Credit → Payout closure: the post-payout closure form (PayGo removal and/or debit mandate cancellation), sent to Debit Mandates' Cancellation requests.
	{ id: 'payoutClosureSheet', name: 'Payout Closure Sheet', about: 'The Payout closure sheet: every payout closure request as a row, like the Escalation sheet (View = see it, Edit = change it, add columns and share it). Credit, Debit Mandates, Credit Payment Operations and Collections', paths: ['credit/payout-closure-sheet', 'mandates/payout-closure-sheet', 'debit-mandates/payout-closure-sheet', 'collections/payout-closure-sheet'], department: 'CREDIT', alsoIn: ['MANDATES', 'DEBIT_MANDATES', 'COLLECTIONS'], group: 'Customers and field work' },
	{ id: 'payoutClosures', name: 'Payout Closures', about: "The post-payout closure form for a customer who has fully paid out: PayGo removal and/or debit mandate cancellation, sent to Debit Mandates' Cancellation requests (the team is told). View = see their own requests and what became of them; Create = raise one; Edit = see everyone's, and be told of each new request and when it's done. Credit and Collections", paths: ['credit/payout-closures', 'collections/payout-closures'], department: 'CREDIT', alsoIn: ['COLLECTIONS'], group: 'Customers and field work' },
	{ id: 'creditCalendar', name: 'Credit Calendar', about: "Appointments with reminders, public holidays, and alerts on the day (View = your own; the department's admins and managers also their team's)", paths: [], department: 'SALES', alsoIn: ['CREDIT'], group: 'Calendar' },
	{ id: 's4nCalendar', name: 'Scrap4New Calendar', about: "Appointments with reminders, public holidays, and alerts on the day (View = your own; the department's admins and managers also their team's)", paths: [], department: 'SCRAP4NEW', group: 'Calendar' },
	{ id: 'ksCalendar', name: 'KoolSpace Calendar', about: "Appointments with reminders, public holidays, and alerts on the day (View = your own; the department's admins and managers also their team's)", paths: [], department: 'KOOLSPACE', group: 'Calendar' },
	{ id: 'financeCalendar', name: 'Finance Calendar', about: "Appointments with reminders, public holidays, and alerts on the day (View = your own; the department's admins and managers also their team's)", paths: [], department: 'FINANCE', group: 'Calendar' },
	{ id: 'chatCalendar', name: 'Chat Admin Calendar', about: "Appointments with reminders, public holidays, and alerts on the day (View = your own; the department's admins and managers also their team's)", paths: [], department: 'CHAT_ADMIN', group: 'Calendar' },
	// KoolSpace Operations (the API's defaultPermissions.js, ids 108-117). Sales opens deals at /sales/koolspace-deals, Credit reviews them at /credit/koolspace.
	KS('ksDashboard', 'KoolSpace Dashboard', 'Deals by stage, SLA breaches and order types at a glance', ['koolspace/dashboard'], 'Overview'),
	KS('ksOrders', 'KoolSpace Orders', 'KoolSpace deals and their accounts (Create = open a deal, Edit = change it and send it to Credit, Delete = cancel it)', ['koolspace/deals', 'koolspace-deals', 'koolspace/delivery'], 'Deals', ['SALES']),
	KS('ksAllOrders', 'All KoolSpace Orders', "See every agent's KoolSpace deals (otherwise: your own)", [], 'Deals', ['SALES', 'CREDIT']),
	KS('ksCreditReview', 'KoolSpace Credit Review', "Approve or reject a KoolSpace deal's credit and KYC (Edit)", ['credit/koolspace', 'koolspace/credit-kyc'], 'Deals', ['CREDIT']),
	KS('ksSalesOrders', 'KoolSpace Sales Orders', 'Raise the sales order once Credit approves (Edit); Credit has it as its own Sales order tab too', ['koolspace/sales-orders', 'credit/sales-orders'], 'Deals', ['CREDIT']),
	KS('ksRegistration', 'KoolSpace Registration', 'Freezer registration (after installation, or after delivery when no installation is needed) and stock registration (after the stock purchase): Edit registers them. Credit has them as its own Freezer registration and Stock registration tabs', ['credit/freezer-registration', 'credit/stock-registration', 'koolspace/freezer-registration', 'koolspace/stock-registration'], 'Deals', ['CREDIT']),
	// KoolSpace process step 6 (the API's id 160): After Sales installs the delivered freezer, in its own Installation tab.
	KS('ksInstallation', 'KoolSpace Installation', 'KoolSpace deals waiting for their freezer to be installed after delivery (View); confirm the installation with notes, which sends it to freezer registration (Edit). After Sales has it as its own Installation tab', ['aftersales/installation', 'koolspace/installation'], 'Deals', ['AFTER_SALES']),
	KS('ksStageOverride', 'KoolSpace Stage Override', 'Confirm Marketplace stages (inventory, delivery, installation, stocking) by hand, reassign stages, put deals on hold (Edit)', [], 'Deals'),
	KS('ksPayments', 'KoolSpace Payment Monitoring', "Customers' payments and the KoolSpace Relationship Officer's follow-ups (Create = log a follow-up, Edit = escalate and record restocks)", ['koolspace/payments'], 'Payments'),
	KS('ksReports', 'KoolSpace Reports', 'Stage times, SLA performance and exports', [], 'Reports and setup'),
	KS('ksSettings', 'KoolSpace Settings', 'Charges, SLA hours, restock window, price-list markups and credit terms (Edit = change them)', ['koolspace/settings'], 'Reports and setup'),
	KS('ksProcurement', 'KoolSpace Procurement', 'Procurement: the marketplace’s paid orders on their way to Kool Logistics, item issues, and the procurement sheets (Excel). View sees them; Edit moves orders, enters vendor costs and margins, resolves issues and changes sheets; Delete removes a sheet. Sheets hold BVN / NIN, so give it with care', ['koolspace/procurement'], 'Reports and setup'),
	KS('vendorContracts', 'Vendor Contracts', 'The contracts marketplace vendors and suppliers sign at the last step of onboarding: View sees the contracts and every signed copy (with the signature); Edit changes the drafts, attaches a PDF and publishes a new version, which sellers then sign', ['koolspace/vendor-contracts'], 'Reports and setup'),
	KS('ksInventory', 'KoolSpace Inventory', 'Freezer deployments, stock units and depots on the marketplace: allocate a unit, prepare it (checklist), mark it ready for Kool Logistics, set the PAYGO (Angaza) ids. View sees them; Edit does the work', ['koolspace/inventory'], 'Deals'),
	KS('ksStocking', 'KoolSpace Stocking', 'Deals waiting for the customer’s stock purchase: follow it up and confirm it (Edit). A delivered stock order on the marketplace confirms it by itself; then the stock account is registered', ['koolspace/stocking'], 'Deals'),
	KS('ksOnboarding', 'KoolSpace Onboarding', 'Customers who just passed credit assessment: call them to explain the KoolSpace marketplace (their profile, buying from onboarded vendors, selling to other vendors once their freezer is installed). Edit = get the alert at once and log the calls', ['koolspace/onboarding'], 'Deals'),
	KS('ksPaymentTracker', 'KoolSpace Payment Tracker', 'Invoices, payments registered (with receipts), customer summary (linked to their deals), stock allocation and vendor reconciliation. View sees them; Edit changes invoices and payments, uploads receipts, links customers to deals and uploads the workbook', ['koolspace/payment-tracker', 'koolspace/freezer-repayments'], 'Customers'),
	KS('ksMargins', 'KoolSpace Margin Splits', "Each freezer configuration's unlock price and weekly split (freezer account, commission, stock account) on the Retail and Restaurants / Bars / Family tabs, 3 and 5 years. View sees them; Edit changes figures, settings and uploads", ['koolspace/margin-splits'], 'Reports and setup'),
	// KoolSpace Operations → Customers, and the customers part of its dashboard (was its own department, KoolSpace Customers, until 2026-11-30).
	{ id: 'ksCustomerDashboard', name: 'KoolSpace Customer Dashboard', about: "KoolSpace Operations → Customers: every KoolSpace customer's repayment history and rating (1 to 5), freezer door openings, freezer location, KYC (their deal) and signed agreements. View sees them; Edit links freezers and adds signed agreements", paths: ['koolspace/customers'], department: 'KOOLSPACE', group: 'Customers' },
	// Returning KoolSpace customers order on the marketplace (or their agent orders for them): the API's id 263.
	KS('ksCustomerOrders', 'KoolSpace Customer Orders', 'Orders from returning KoolSpace customers (on the marketplace, or placed by their agent): every order and its invoice (View); move them on, received, being prepared, out for delivery, delivered, or cancel (Edit); order for any customer (Create)', ['koolspace/customer-orders'], 'Deals'),
	// Finance: revenue, margins, expenses and profit, from the price list Finance approves.
	FN('financeDashboard', 'Finance Dashboard', 'Revenue, repayments received, outstanding, cost of goods, gross margin, expenses and net profit or loss, by day, week and month', ['finance/dashboard', 'finance/overview']),
	FN('financeSales', 'Finance Sales', 'Sales and the revenue they bring (Create = record a sale or bring in a converted prospect, Edit = void one)', ['finance/sales']),
	FN('financeRepayments', 'Finance Repayments', 'Customer repayments received and what customers still owe (Create = record a repayment)', ['finance/repayments']),
	FN('financeCollections', 'Finance Collections', 'Installment (KoolKredit / PAYGO) collections by day, week or month: by channel (Paystack, Mono, Cyberpay) and, from Angaza\'s daily portfolio, every channel; and the portfolio at risk (PAR 1, 7, 30, 60, 90 and the days-late buckets)', ['finance/collections']),
	FN('financeCollectionOfficers', 'Finance Collection Officers', "What the officers chasing customers behind on their installments did (calls, customers reached, visits, cases) and the promises to pay they got: kept, paid late, broken or still due, against Angaza's latest payment", ['finance/collection-officers']),
	FN('financeBankStatements', 'Finance Bank Statements', "Money paid straight into the company's banks: upload a bank statement (any bank's Excel or CSV), and put each credit on the customer's Angaza account or set it aside (View = see them, Create = upload, Edit = allocate, set aside, reopen)", ['finance/bank-statements']),
	FN('financeOutrightFlex', 'Finance Outright Flex', "Outright Flex sales (an Angaza pricing group named Flex, paid within 30 days): amount due, paid, outstanding and due date, flagged and aged when not paid off in time (View = see them, Edit = set which pricing groups are Flex and the days to pay)", ['finance/outright-flex']),
	{ ...FN('distributorAccounts', 'Distributor Accounts', "Each distributor's stock (opening, received, sold on Angaza, returned, picked up, approved adjustments, counts) and balance (stock received at its price, payments, credits), with overdue and negative stock flagged (View = see, Create = register distributors and record moves and payments, Edit = change them and approve adjustments)", ['finance/distributors']), alsoIn: ['INVENTORY', 'CREDIT'] },
	FN('financeSalesTracking', 'Finance Sales Tracking', "Each sale from its prospect to its Angaza registration and the payments on it (Paystack, Mono, Cyberpay), flagged when approved but not registered or registered with no payment; and every payment not on a customer's account. Read-only", ['finance/sales-tracking']),
	FN('financeFloats', 'Finance Floats', "Every float and advance across the teams, read-only: Sales floats and km claims, Repossession floats and km claims, and the Expense app's advances and trips (After Sales and the rest); overdue retirements flagged; the float dashboard and the float page", ['finance/floats', 'finance/floats-dashboard']),
	FN('procurementPriceReview', 'Procurement Price Review', "Finance's review of each purchase request's prices before its final approval: every item against the last price paid for it, the variance flagged over 10%, reasons for accepted rises, a recommendation (View = see the reviews and the price variance report; Edit = record a review)", ['finance/price-review']),
	FN('financeStorePayments', 'Finance Store Payments', 'Every store payment (CRM Teamspace Store Payments tasks) and whether what was paid for got registered on Angaza within the deadline: units paid and registered, awaiting, overdue (View); set the deadline and the units paid on a bulk order (Edit)', ['finance/store-payments']),
	FN('financeExpenses', 'Finance Expenses', 'Company expenses, plus the float, travel claims and repossession costs other modules record (Create = record one, Edit = void one)', ['finance/expenses']),
	FN('financePricing', 'Finance Pricing', "The price list Finance approves: each product's purchase cost and selling price, and so its margin (Edit = add products and approve prices)", ['finance/pricing']),
	FN('financeStock', 'Finance Stock', "Stock purchased and sold, and what's on hand (Create = record a purchase, Edit = void one)", ['finance/stock']),
	FN('financeCustomers', 'Finance Customers', "Revenue from each customer, what they've paid and what they owe", ['finance/customers']),
	FN('financeReports', 'Finance Reports', 'Download profit and loss, sales, repayments, expenses, stock and customer reports (Excel or CSV)', ['finance/reports']),
	// IT Support: the helpdesk, the IT asset register, and staff onboarding and offboarding.
	IT('itDashboard', 'IT Dashboard', 'Open IT tickets by status and priority, tickets created and closed each week, IT assets by status, and starters and leavers coming up', ['it-support/dashboard']),
	IT('itTickets', 'IT Tickets', 'The IT ticket queue: every ticket staff log (View); work them: take one, change status, priority and category, comment and add internal notes (Edit)', ['it-support/tickets']),
	IT('itTicketAssignment', 'IT Ticket Assignment', 'Give or move an IT ticket to anyone in IT, and confirm or reopen a resolved ticket for staff (Edit; IT Admin)', []),
	IT('itAssets', 'IT Assets', 'The IT asset register: every laptop, phone, printer, network device and licence, who has it and its history (View); add or import them (Create); edit, assign, return, send for repair, mark lost (Edit)', ['it-support/assets']),
	IT('itAssetCosts', 'IT Asset Costs', 'See what each IT asset cost (View); set the cost, and retire or dispose of an asset (Edit; IT Admin)', []),
	IT('itOnboarding', 'IT Onboarding', "Staff onboarding and offboarding: every request and its checklist (View); work IT's steps, issue the starter's devices and recover the leaver's, cancel (Edit)", ['it-support/people']),
	IT('itReports', 'IT Reports', 'Response and resolution times against the targets, missed targets, satisfaction, tickets by category, department, location and person, and asset reports; download them as Excel or CSV (View)', ['it-support/reports']),
	{ ...IT('itAppRequests', 'IT App Requests', 'Who asked for an app in the Marketplace (View); give it at a level, decline it, change it or take it away (Edit)', ['it-support/app-requests']), alsoIn: ['BACKEND', 'SOFTWARE'] },
	IT('itSettings', 'IT Settings', "IT Support's settings: ticket categories, response targets and business hours, and the onboarding and offboarding checklists (View; Edit = change them)", ['it-support/settings']),
	{ id: 'softwareDashboard', name: 'Backend Dashboard', about: 'Open bugs, automatic errors, requests, how long fixes take, and what was fixed each week', paths: ['software/dashboard'], department: 'SOFTWARE', group: 'Backend' },
	{ id: 'softwareBugs', name: 'Backend Bugs', about: 'Every bug: reported by staff, sent from IT help, and errors caught by themselves (View); take one, change its priority, reply, mark it fixed or close it (Edit)', paths: ['software/bugs', 'software/fixed'], department: 'SOFTWARE', group: 'Backend' },
	{ id: 'softwareRequests', name: 'Backend Requests', about: 'What staff asked to be built (View); take one, reply, mark it released or decline it (Edit)', paths: ['software/app-requests', 'software/businesses'], department: 'SOFTWARE', group: 'Backend' },
	// Inventory: repossession & retrieval operations (dashboard, gate check-in, work queues, register, reports).
	{ id: 'repoReturns', name: 'Repossession Returns', about: "Recovered items repossession officers bring to the inventory location: each case's checklist, what the officer collected, the waybill and photos (View); count what arrived and check it in, received or short (Edit)", paths: ['inventory/dashboard', 'inventory/returns', 'inventory/work-queues', 'inventory/work-items', 'inventory/repossessed-sheet', 'inventory/reports'], department: 'INVENTORY', group: 'Inventory' },
	{ id: 'inventoryUnits', name: 'Inventory Units', about: 'Every serialised unit (freezer, battery, solar panel) by Product ID, serial and barcode: where it is and its history (View); register new or opening stock and correct a unit\'s details (Create, Edit); remove one registered by mistake (Delete)', paths: ['inventory/units', 'inventory/counts', 'inventory/change-log', 'inventory/insights'], department: 'INVENTORY', group: 'Inventory' },
	{ id: 'supplyChain', name: 'Supply Chain', about: 'Buying stock and bringing it in: requisitions, the forecast, inbound shipments from the factory to the warehouse (production, export documents, freight, customs), receiving them by serial, and supplier performance (View; Create = raise a requisition or a shipment, receive one; Edit = move a shipment on, its documents, ETA and customs; Delete = cancel)', paths: ['inventory/supply'], department: 'INVENTORY', group: 'Inventory' },
	{ id: 'supplyChainApprovals', name: 'Supply Chain Approvals', about: "Approve or reject requisitions before stock is ordered, and approve the factory's release of a shipment (View sees them; Edit decides)", paths: [], department: 'INVENTORY', group: 'Inventory' },
	{ id: 'outboundOrders', name: 'Outbound Orders', about: 'Orders going out of the warehouse (B2B and B2C): quotation, confirmed, units allocated from the register, picked by scanning, packed, the waybill, dispatched, delivered with proof, invoiced and paid (View; Create = raise and confirm an order; Edit = allocate, pick, pack, dispatch, deliver, record the invoice and payment; Delete = cancel, its units released)', paths: ['inventory/orders'], department: 'INVENTORY', group: 'Inventory' },
	{ id: 'orderApprovals', name: 'Order Approvals', about: "Check an order's credit before its units are allocated, and approve sending an order short when there isn't enough stock (View sees them; Edit decides)", paths: [], department: 'INVENTORY', group: 'Inventory' },
	{ id: 'swaps', name: 'Swaps', about: "A customer's faulty unit swapped for another: raised (After Sales, Customer Success), technically verified, checked against the warranty, approved (Order Approvals), the replacement sent as an order, the faulty unit retrieved; both serials linked for good (View; Create = raise one; Edit = verify, check, retrieve; Delete = cancel)", paths: ['inventory/swaps'], department: 'INVENTORY', group: 'Inventory' },
	// Credit Payment Operations (code DEBIT_MANDATES; module names keep "Debit Mandates" so roles keep them): customers' card and transfer payments (Paystack; Mono next) and their recording in Angaza.
	{ id: 'debitMandates', name: 'Debit Mandates', about: 'The payments dashboard: collected today, this week and month, how much is in Angaza, the charts, payers to match and the latest payments (View)', paths: ['debit-mandates/dashboard'], department: 'DEBIT_MANDATES', group: 'Credit Payment Operations' },
	{ id: 'debitMandatesPayments', name: 'Debit Mandates Payments', about: "Every payment from Paystack, card and transfer, with whether it's in Angaza (View); try again, match a payer to their Angaza account and import from Paystack (Edit). The people told when payments need attention", paths: ['debit-mandates/payments', 'mandates/payments', 'debit-mandates/cancellations'], department: 'DEBIT_MANDATES', alsoIn: ['MANDATES'], group: 'Credit Payment Operations' },
	{ id: 'debitMandatesIntegrations', name: 'Debit Mandates Integrations', about: "The payment providers (Paystack, Mono): whether they're connected and the webhook (View); switch recording in Angaza on or off, how often failed payments are tried again, Sync now and import (Edit)", paths: ['debit-mandates/integrations', 'debit-mandates/settings'], department: 'DEBIT_MANDATES', group: 'Credit Payment Operations' },
	// Line managers and HR in any department: raise a starter's or leaver's request for IT (no page of its own: IT help).
	{ id: 'staffOnboardingRequests', name: 'Staff Onboarding Requests', about: 'Tell IT about a new starter (at least 5 working days before they start) or a leaver, and follow the checklist (Create)', paths: [], department: 'IT_SUPPORT', group: 'IT Support' },
	// Customer KYC: assessments, audit history, customer ratings, IoT telemetry and agreements.
	KYC_MOD('kycDashboard', 'KYC Dashboard', 'KYC and Customer overview: total assessments, approvals, rejections, pending cases, repayment rates; and KYC\'s team members (whoever has the KYC app)', ['kyc/dashboard', 'kyc/team-members', 'kyc/settings']),
	KYC_MOD('kycPortfolio', 'KYC Portfolio', 'Accounts awaiting pre-verification or assignment, loan details and known places (Create = add new account, Edit = edit account and places)', ['kyc/portfolio']),
	KYC_MOD('kycCustomers', 'KYC Customers', 'People and businesses linked to KYC requests, full profiles, addresses, requests and visits (Edit = update customer profile)', ['kyc/customers']),
	KYC_MOD('kycVisits', 'KYC Visits', 'All verification and recovery visits across the organization, automated QA, evidence gallery, map check-in and review decisions (Create = create visit, Edit = assign, accept, reject or flag)', ['kyc/visits', 'kyc/my-day']),
	KYC_MOD('kycAgentDashboard', 'KYC Agent Dashboard', 'Daily, weekly, monthly and yearly submission totals and per-agent breakdowns', ['kyc/agent-dashboard']),
	KYC_MOD('kycAssessments', 'KYC Assessments', 'Customer KYC records, investigation, pass/fail/pending status, decisions, reasons and documents (Create = new assessment, Edit = update decision)', ['kyc/assessments']),
	KYC_MOD('customerIntelligence', 'Customer Dashboard', 'Historical customer information: repayments & rating, IoT door openings, location, signed agreements', ['kyc/customer-dashboard']),
	KYC_MOD('kycReports', 'KYC Reports', 'Download KYC assessments and audit trail reports (Excel or CSV)', ['kyc/reports']),
	// CRM Teamspace (its own area): no page paths here, the area checks these itself (and lets a department's agents in for their own leads).
	{ id: 'crmLeads', name: 'CRM Teamspace Leads', about: "CRM Teamspace's dashboard and every lead (View), adding leads (Create), editing and assigning them to agents (Edit), deleting them (Delete). Agents without this see only the leads given to them", paths: [], department: 'CRM_TEAMSPACE', group: 'CRM Teamspace' },
	{ id: 'crmContacts', name: 'CRM Teamspace Contacts', about: "CRM Teamspace's Contacts and Accounts: see (View), add (Create), change (Edit), delete (Delete)", paths: [], department: 'CRM_TEAMSPACE', group: 'CRM Teamspace' },
	{ id: 'crmTasks', name: 'CRM Teamspace Tasks', about: "CRM Teamspace's Tasks: see them (View), raise them (Create), work and change them (Edit), delete them and change many at once (Delete). Give it only to the people who use Tasks", paths: [], department: 'CRM_TEAMSPACE', group: 'CRM Teamspace' },
	{ id: 'crmSetup', name: 'CRM Teamspace Setup', about: "CRM Teamspace's departments and their lead forms, agents and how leads are given out (View sees them; Edit changes them), and its team members (Create = add someone to CRM Teamspace)", paths: [], department: 'CRM_TEAMSPACE', group: 'CRM Teamspace' },
	// Automations (its own area).
	{ id: 'automations', name: 'Automations', about: "Automations' Zaps and Next Gen Zaps, their history and usage (View), making them (Create), changing, publishing and turning them on or off (Edit), deleting them (Delete)", paths: [], department: 'AUTOMATIONS', group: 'Automations' },
	{ id: 'automationsConnections', name: 'Automations Connections', about: "The accounts connected to Automations (Facebook…) (View sees them; Edit connects and removes them). MCP servers and SDK credentials stay the super admin's", paths: [], department: 'AUTOMATIONS', group: 'Automations' },
	// Angaza (PAYG): an Angaza ID in the CRM opens the account from Angaza (components/features/angaza).
	{ id: 'angazaDetails', name: 'Angaza Details', about: "Click an Angaza ID anywhere in the CRM to see the account from Angaza: status, price and paid, plan, the client and their answers, product, responsible agent and payments (View); Credit's Paystack payments: see them (View), make customers' Paystack accounts, retry and link payments, and switch recording in Angaza on or off (Edit)", paths: ['/credit/paystack-payments'], department: 'DEBIT_MANDATES', alsoIn: ['MANDATES'], group: 'Credit Payment Operations' },
	// Changing which Angaza account Paystack money goes to (payers, customers' bank accounts): no page of its own.
	{ id: 'angazaIdEditing', name: 'Angaza ID Editing', about: "Change which Angaza account a Paystack payer or a customer's Paystack bank account pays into, unlink it and link it again; every change is kept with who and why (Edit). Seeing the links comes with Payments (View)", paths: [], department: 'DEBIT_MANDATES', alsoIn: ['MANDATES'], group: 'Credit Payment Operations' },
	// Chat Admin (the WhatsApp chatbot moved in from its own app). Same names as the API (defaultPermissions.js).
	CH('chatConversations', 'Chat Conversations', 'The WhatsApp inbox: your own conversations (team leads: their team\'s and unassigned ones). Create = start a conversation with a template; Edit = reply, send files, take over from the bot and hand back, tag, add notes and reassign', ['chat-admin/conversations', 'live-chat', 'credit/live-chat', 'community-managers/live-chat'], 'Chat inbox'),
	CH('chatAllConversations', 'All Chat Conversations', 'Every WhatsApp conversation and every analytic, whoever owns them (View); reassign any of them (Edit)', [], 'Chat inbox'),
	CH('chatEscalations', 'Chat Escalations', 'Conversations the bot handed to a person: who has them, priority and SLA (View); assign, resolve, reopen and resend the alert (Edit)', ['chat-admin/escalations'], 'Chat inbox'),
	CH('chatReassignments', 'Chat Reassignments', 'Requests to move a conversation to someone else: see them (View), approve or deny them (Edit)', ['chat-admin/reassignments'], 'Chat inbox'),
	CH('chatLeads', 'Chat Leads', 'Leads the bot captured (phone and delivery address) and the conversations that dropped off: see them (View), change their status (Edit)', ['chat-admin/leads'], 'Chat contacts'),
	CH('chatContacts', 'Chat Contacts', 'Contacts for outreach and their stages and tags: see them (View), add and import (Create), edit, move stage, tag and reassign (Edit), delete (Delete)', ['chat-admin/contacts'], 'Chat contacts'),
	CH('chatProducts', 'Chat Products', 'The catalog the bot quotes from: names, prices, photos and descriptions (View); add and import (Create), change (Edit), remove (Delete)', ['chat-admin/products'], 'Chat setup'),
	CH('chatQuickReplies', 'Chat Quick Replies', 'Saved replies agents can send in one tap: use them (View); add (Create), change (Edit), remove (Delete)', ['chat-admin/quick-replies'], 'Chat setup'),
	CH('chatTemplates', 'Chat Templates', 'WhatsApp message templates approved by Meta: see them and send one to a contact (View); make new ones (Create), delete them (Delete)', ['chat-admin/templates'], 'Chat outreach'),
	CH('chatEmailCampaigns', 'Chat Email Campaigns', 'Email campaigns: adverts, newsletters and investor updates by email, from a chosen sender, to mailing lists, platform people and typed-in addresses, with open and click results (View); make templates, lists and campaigns, send tests, send and schedule (Create); manage the senders (Edit); delete campaigns, templates and lists (Delete)', ['chat-admin/email-campaigns'], 'Chat outreach'),
	CH('chatBroadcasts', 'Chat Broadcasts', 'Send a template to many contacts and follow delivery, reads and replies (View; Create = send); set up re-engagement and follow-up messages (Edit)', ['chat-admin/broadcasts'], 'Chat outreach'),
	CH('chatAiSettings', 'Chat AI Settings', 'The bot\'s instructions, knowledge base and welcome text, with drafts, go-live and earlier versions, and a test chat; the bots and what each answers; AI learning\'s nightly review (View; Edit = change and publish, accept or dismiss what it learnt)', ['chat-admin/ai-settings', 'chat-admin/ai-learning', 'chat-admin/bots', 'chat-admin/workflow', 'chat-admin/ai-models'], 'Chat setup'),
	CH('chatBotKnowledge', 'Chat Bot Knowledge', 'A department teaches the bots how it handles things, with photos, videos and documents: see your departments\' entries and try them (View), add them (Create), change them, add files and send them for review (Edit), delete drafts (Delete). Approving them is for whoever can change the bots (AI settings: Edit)', ['chat-admin/knowledge'], 'Chat setup'),
	CH('chatRouting', 'Chat Routing', 'How new conversations are given out (round robin, back to the same agent, capacity, fallback person), assignment rules and bot-free departments (View; Edit = change)', ['chat-admin/routing'], 'Chat setup'),
	CH('chatAnalytics', 'Chat Analytics', 'Conversations handled, handoffs, lead funnel, conversation quality, broadcasts, escalations and agents\' performance (your own; with All chat conversations, everyone\'s)', ['chat-admin/analytics'], 'Chat reports'),
	CH('chatUsage', 'Chat Usage', 'AI requests, tokens and estimated cost, and WhatsApp messages sent and received', ['chat-admin/usage'], 'Chat reports'),
	CH('chatSystem', 'Chat System', 'Whether WhatsApp and the AI are connected (View); switch the bot off everywhere and back on (Edit)', ['chat-admin/system'], 'Chat setup'),
	CH('chatScreenAccess', 'Chat Screen Access', 'Give other departments the chat screens: pick a screen, a department and what its roles can do there (View sees what\'s shared; Edit shares and stops sharing)', ['chat-admin/screen-access'], 'Chat setup'),
	// KoolEnergies: dedicated solar sales, field visits, telesales, customers/leads, pipeline, follow-ups, targets & reports.
	{ id: 'keDashboard', name: 'KoolEnergies Dashboard', about: 'KoolEnergies management dashboard: attendance, field visits, telesales calls, engagements, leads, pipeline conversions and team leaderboard (View; Edit = divisional settings)', paths: ['koolenergies/dashboard'], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	{ id: 'keAttendance', name: 'KoolEnergies Attendance', about: 'Morning check-in with GPS location and photo, Present/Late status and daily attendance log for KoolEnergies (Create = check in, View = attendance register)', paths: ['koolenergies/attendance'], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	{ id: 'keActivities', name: 'KoolEnergies Activities', about: 'BDM field visits with photos/GPS/duration and Telesales call logs for KoolEnergies (Create = log visit or call, View = engagement history)', paths: ['koolenergies/activities'], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	{ id: 'keCustomers', name: 'KoolEnergies Customers', about: 'KoolEnergies customers and leads (separate from Koolboks & KoolBuy): add, bulk CSV upload, convert lead ↔ customer, assign/reassign owners', paths: ['koolenergies/customers', 'koolenergies/leads'], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	{ id: 'kePipeline', name: 'KoolEnergies Pipeline', about: '8-stage Solar Sales Opportunity Pipeline from New Prospect to Sale Won / Sale Lost with power requirements, capacity, quotation and stage history', paths: ['koolenergies/pipeline'], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	{ id: 'keFollowUps', name: 'KoolEnergies Follow-ups', about: 'Scheduled customer follow-ups with due dates, overdue alerts, completion tracking and manager visibility', paths: ['koolenergies/follow-ups'], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	{ id: 'keTargets', name: 'KoolEnergies Targets', about: 'Daily and monthly KoolEnergies targets (engagements, field visits, calls, leads, follow-ups, conversions) and achievement percentages (Edit = configure targets)', paths: ['koolenergies/targets'], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	{ id: 'keFloat', name: 'KoolEnergies Float', about: "Field agents' kilometres from their clock-in and field visits (GPS) at KoolEnergies' rate per km, claimed per day: every agent's kilometres, routes, amounts and claims (View); approve, reject and mark paid, and set the rate and approvers (Edit). Agents see and claim their own without it", paths: [], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	{ id: 'keReports', name: 'KoolEnergies Reports', about: 'Filterable KoolEnergies management reports by date, employee, role, product, activity type and pipeline stage with CSV & Print/PDF export', paths: ['koolenergies/reports'], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	// Energy Support: Sales Support for KoolEnergies (the same screen and steps, its own prospects and team).
	{ id: 'energySupport', name: 'Energy Support', about: "Energy Support: KoolEnergies prospects' documentation review, verification, creating them on Angaza, and direct prospecting (View = every KoolEnergies prospect and the report; Edit = review, verify, Angaza, complete, reject and make customers)", paths: ['koolenergies/energy-support'], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	{ id: 'assignEnergyProspects', name: 'Assign Energy Prospects', about: 'Energy Support Team Lead: assign or reassign each KoolEnergies prospect to an officer, and work any prospect (officers work only those assigned to them)', paths: [], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	// Who KoolEnergies' leads are given to: any role can have it ticked (never just for being an admin).
	{ id: 'keLeadRouting', name: 'KoolEnergies Lead Routing', about: 'New KoolEnergies leads are given to people whose role has this ticked, in turns or to the least busy, as CRM Teamspace\'s KoolEnergies department is set (View). Any role can have it; untick it and they get no new KoolEnergies leads (the ones they have stay theirs)', paths: [], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	// KoolEnergies → Lead assignment and Individual privileges: privileges of their own (the Divisional Head's by default).
	{ id: 'keLeadAssignment', name: 'KoolEnergies Lead Assignment', about: "KoolEnergies → Lead assignment: who gets KoolEnergies' new leads (View); turn people off so they get no new leads, choose how leads are given out and set the lead hours (Edit)", paths: ['koolenergies/lead-assignment'], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	{ id: 'keIndividualPrivileges', name: 'KoolEnergies Individual Privileges', about: 'KoolEnergies → Individual privileges: see the KoolEnergies privileges given to individual people (View); give a person a KoolEnergies privilege on top of their role, or take it away (Edit)', paths: ['koolenergies/privileges'], department: 'KOOLENERGIES', group: 'KoolEnergies' },
	// The Float app (given by IT to heads of department and admins): every department's field float, its approval; Finance pays it.
	FL('floatCenter', 'Float Center', "Every department's field float in one place: each person's days, activities, kilometres from check-ins and trips, the amount per km, the checks, and job, approval and payment status (View)", ['apps/float/dashboard', 'apps/float/all', 'apps/float/sales', 'apps/float/after-sales', 'apps/float/repossession']),
	FL('floatApprovals', 'Float Approvals', 'Float days waiting for approval, with the checks that compare kilometres with activities, places and times (View); approve or reject them, which sends them to Finance (Edit). Never your own', ['apps/float/approvals']),
	FN('floatPayments', 'Float Payments', 'Approved floats for Finance, by department (View); mark them processed and paid to the BUJETI account with the reference (Edit)', []),
	// Procurement: purchase requests, configurable multi-tier visual approval workflows, and vendor directory.
	PR('procurementDashboard', 'Procurement Dashboard', 'Procurement overview and every purchase request: spend in NGN and USD, what waits for approval, spend by division and track, top vendors and the monthly trend (View)', ['procurement/dashboard']),
	PR('procurementRequests', 'Procurement Requests', 'Your own purchase requests (View) and raising one (Create): divisional purchases, Bujeti / petty cash, Koolboks SAS (USD). Each follows the approval flow that covers its track and amount', ['procurement/requests']),
	PR('procurementApprovals', 'Procurement Approvals', 'Every purchase request (View). The people named on a step decide it; Edit also decides the steps nobody is named on', ['procurement/approvals']),
	PR('procurementVendors', 'Procurement Vendors', 'The vendor directory: suppliers, what they sell, prices and payment terms, and uploading the vendor sheet (View; Create = add or upload; Edit = change; Delete = remove)', ['procurement/vendors']),
	PR('procurementWorkflows', 'Procurement Workflows', 'The approval flows: who approves and pays which track and amount (View; Edit = change them and name the approvers; Delete = remove a flow)', ['procurement/settings']),
	// Logistics: one module per tab (the API's defaultPermissions.js, ids 301, 329-343). Tabs split out of an older
	// module (Dispatch, Riders, Dashboard) started with its settings on every saved role.
	{ id: 'logisticsDashboard', name: 'Logistics Dashboard', about: 'The KoolLogistics dashboard (live from the logistics app) and KoolSpace deliveries against their SLA at a glance: in delivery, at risk, overdue, delivered and on time, by day and by region (View)', paths: ['logistics/dashboard'], department: 'LOGISTICS', group: 'Logistics' },
	{ id: 'logisticsDeliveries', name: 'Logistics Deliveries', about: 'KoolSpace deals in delivery against their SLA, those coming up next from Inventory / PAYGO setup, and those delivered, with each deal read only (View)', paths: ['logistics/deliveries', 'logistics/coming-up', 'logistics/delivered'], department: 'LOGISTICS', group: 'Logistics' },
	// The KoolLogistics app's admin screens, worked from the CRM (api/v1/logistics/app → the logistics app as the person).
	{ id: 'logisticsDispatch', name: 'Logistics Dispatch', about: 'KoolLogistics: the dispatch board and each delivery, and KoolSpace deals waiting for Logistics (View); assign and reassign riders, move deliveries on, cancel them, send KoolSpace deals to dispatch (Edit)', paths: ['logistics/dispatch'], department: 'LOGISTICS', group: 'KoolLogistics' },
	{ id: 'logisticsTasks', name: 'Logistics Delivery Tasks', about: 'CRM Teamspace tasks raised to Logistics for a delivery (View); book them as deliveries and assign them to riders (Edit)', paths: ['logistics/tasks'], department: 'LOGISTICS', group: 'KoolLogistics' },
	{ id: 'logisticsLiveTracking', name: 'Logistics Live Tracking', about: 'KoolLogistics riders and active deliveries live on the map (View)', paths: ['logistics/live-tracking'], department: 'LOGISTICS', group: 'KoolLogistics' },
	{ id: 'logisticsHubs', name: 'Logistics Hubs', about: 'Hubs, dropping orders, vendor addresses and delivery prices (View); add, change and remove them, move dropping orders on (Edit)', paths: ['logistics/hubs'], department: 'LOGISTICS', group: 'KoolLogistics' },
	{ id: 'logisticsFreezerDeployments', name: 'Logistics Freezer Deployments', about: 'Freezers Inventory has prepared for delivery and where each one is (View); send one to the dispatch board, mark it delivered, confirm its installation (Edit)', paths: ['logistics/freezer-deployments'], department: 'LOGISTICS', group: 'KoolLogistics' },
	{ id: 'logisticsDeliveryIssues', name: 'Logistics Delivery Issues', about: 'Problems riders and customers report on deliveries (View); assign and resolve them with a note (Edit)', paths: ['logistics/delivery-issues'], department: 'LOGISTICS', group: 'KoolLogistics' },
	// The Riders dropdown: All riders, Driver ratings, Fleet.
	{ id: 'logisticsRiders', name: 'Logistics Riders', about: "KoolLogistics riders (View); onboard a rider, bulk upload riders, change, suspend or reset a rider's password (Edit)", paths: ['logistics/riders'], department: 'LOGISTICS', group: 'KoolLogistics' },
	{ id: 'logisticsRatings', name: 'Logistics Driver Ratings', about: "Customers' ratings of riders and their complaints (View); record ratings and resolve complaints (Edit)", paths: ['logistics/ratings'], department: 'LOGISTICS', group: 'KoolLogistics' },
	{ id: 'logisticsFleet', name: 'Logistics Fleet', about: 'KoolLogistics vehicles and who drives them (View); add and change vehicles (Edit)', paths: ['logistics/fleet'], department: 'LOGISTICS', group: 'KoolLogistics' },
	{ id: 'logisticsFinance', name: 'Logistics Finance', about: 'KoolLogistics finance: shipment payments and the finance summary (View); record and settle payments on a shipment (Edit)', paths: ['logistics/finance'], department: 'LOGISTICS', group: 'KoolLogistics' },
	{ id: 'logisticsReports', name: 'Logistics Reports', about: 'KoolLogistics reports, on screen and exported (View)', paths: ['logistics/reports'], department: 'LOGISTICS', group: 'KoolLogistics' },
	// The Vendors dropdown. Stored as "Logistics Sellers" (the API's name), so roles' ticks match.
	{ id: 'logisticsSellers', name: 'Logistics Sellers', about: 'Logistics vendors KoolLogistics works with, their KYC and trip payments (View); onboard, bulk upload, change, activate and remove vendors, send them to KYC, update trip payments (Edit)', paths: ['logistics/vendors'], department: 'LOGISTICS', group: 'KoolLogistics' },
	// Debit Mandates: Mono's e-mandates and their debits (modules/mandates, angaza/mono).
	{ id: 'mandates', name: 'Mandates', about: 'Customers\' direct debit mandates (Mono) and their debits: the dashboard, mandates waiting for approval, and every mandate and debit (View); set one up, debit now, send to Angaza again, link to an Angaza account (Edit)', paths: ['mandates/dashboard', 'mandates/awaiting', 'mandates/mandates', 'mandates/cancellations'], department: 'MANDATES', group: 'Debit Mandates' },
	// Collections: the CROs' action plan (modules/collections): their accounts each month and day, calls, outcomes and promises.
	{ id: 'collectionsAccounts', name: 'Collections Accounts', about: 'The accounts assigned to you on the collections action plan, each with its Angaza figures (View); log calls, outcomes, promises to pay and escalations on them (Edit)', paths: ['collections/my-accounts', 'collections/dashboard', 'collections/overview', 'collections/calls', 'collections/promises', 'collections/targets'], department: 'COLLECTIONS', group: 'Collections' },
	{ id: 'allCollectionsAccounts', name: 'All Collections Accounts', about: "Every CRO's accounts on the collections action plan (View); assign accounts to a CRO and import the action plan sheet (Create); change anyone's account (Edit); take an account off the plan (Delete)", paths: ['collections/action-plan', 'collections/verification'], department: 'COLLECTIONS', group: 'Collections' },
	{ id: 'collectionsApprovals', name: 'Collections Approvals', about: 'Payment adjustments and repossession recommendations waiting for approval (View); approve or reject them (Edit). Never your own', paths: ['collections/adjustments', 'collections/repossession'], department: 'COLLECTIONS', group: 'Collections' },
	{ id: 'collectionsSettings', name: 'Collections Settings', about: "Collections' rules (call frequency, cut-off, promise and payment rules, targets, repossession threshold), targets and the audit log (View); change the rules and set targets (Edit)", paths: ['collections/settings'], department: 'COLLECTIONS', group: 'Collections' },
];

/** Departments as they appear in menus and on the Permission page. */
export const DEPARTMENT_LABEL: Record<DepartmentCode, string> = { SALES: 'Sales', AFTER_SALES: 'After Sales', CUSTOMER_SUCCESS: 'Customer Success', COMMUNITY_MANAGERS: 'Community Managers', REPOSSESSION: 'Repossession', CREDIT: 'Credit', SCRAP4NEW: 'Scrap4New', KOOLSPACE: 'KoolSpace Operations', FINANCE: 'Finance', KYC: 'KYC', IT_SUPPORT: 'IT Support', SOFTWARE: 'Backend', INVENTORY: 'Inventory', PROCUREMENT: 'Procurement', LOGISTICS: 'Logistics', MANDATES: 'Debit Mandates', COLLECTIONS: 'Collections', KOOLENERGIES: 'Kool Energies', DEBIT_MANDATES: 'Credit Payment Operations', CRM_TEAMSPACE: 'CRM Teamspace', AUTOMATIONS: 'Automations', FORMS: 'Forms', CHAT_ADMIN: 'Chat Admin', BACKEND: 'Backend (full access)', SHARED: 'Shared' };
/** Where each department's own screens live. */
export const DEPARTMENT_PREFIX: Record<Exclude<DepartmentCode, 'SHARED'>, string> = { SALES: '/sales', AFTER_SALES: '/aftersales', CUSTOMER_SUCCESS: '/customer-success', COMMUNITY_MANAGERS: '/community-managers', REPOSSESSION: '/repossession', CREDIT: '/credit', SCRAP4NEW: '/scrap4new', KOOLSPACE: '/koolspace', FINANCE: '/finance', KYC: '/kyc', IT_SUPPORT: '/it-support', SOFTWARE: '/software', INVENTORY: '/inventory', PROCUREMENT: '/procurement', LOGISTICS: '/logistics', MANDATES: '/mandates', COLLECTIONS: '/collections', KOOLENERGIES: '/koolenergies', DEBIT_MANDATES: '/debit-mandates', CRM_TEAMSPACE: '/crm-teamspace', AUTOMATIONS: '/automations', FORMS: '/forms', CHAT_ADMIN: '/chat-admin', BACKEND: '/backend' };

/**
 * Departments with their own Announcements screen: Sales' at /sales/announcements,
 * every other one at <its prefix>/announcements (the page wraps Sales' in DepartmentScope).
 * Each department's announcements reach only its own people.
 */
export const ANNOUNCEMENT_DEPARTMENTS = (Object.keys(DEPARTMENT_PREFIX) as Exclude<DepartmentCode, 'SHARED'>[]).filter(
	(code) => code === 'SALES' || PERMISSION_MODULES.find((m) => m.id === 'announcements')!.paths.includes(`${DEPARTMENT_PREFIX[code].slice(1)}/announcements`),
);
/** The menu item id of a department's Announcements ('announcements' in Sales). */
export const announcementsNavId = (code: Exclude<DepartmentCode, 'SHARED'>) => (code === 'SALES' ? 'announcements' : `announcements-${code}`);

/**
 * Pages everyone keeps whatever their role says: logging, new leads, their own
 * reports and settings. Every other page, My day and My progress included, follows the
 * role (Settings → Permission), for agents and managers alike.
 */
export const PERSONAL_PATHS = ['log', 'new-lead', 'reports', 'usersettings', 'offline', 'my-tasks'];

/**
 * The module guarding a page (its first one or two URL segments), if any.
 * Sales' screens live under /sales; their modules list them without it
 * ('customers' is /sales/customers).
 */
export const moduleForPath = (pathname: string, underSales = false): PermissionModule | undefined => {
	const [, first = '', second = '', ...rest] = pathname.split('/');
	// A Chat Admin screen shared with a department, opened inside it (/credit/chat/reassignments): that screen's module.
	if (!underSales && second === 'chat' && rest[0] && first !== 'chat-admin' && Object.values(DEPARTMENT_PREFIX).includes(`/${first}`)) {
		return PERMISSION_MODULES.find((m) => m.paths.includes(`chat-admin/${rest[0]}`));
	}
	// The Forms area: /forms is its dashboard (the page checks Forms, Meeting Scheduler or Adverts itself).
	if (first === 'forms' && !underSales) {
		if (!second) return undefined;
		if (second === 'meeting-scheduler' && rest[rest.length - 1] === 'leads') return PERMISSION_MODULES.find((m) => m.id === 'meetingLeads');
		return PERMISSION_MODULES.find((m) => m.paths.includes(`forms/${second}`));
	}
	if (first === 'sales') return second ? moduleForPath(`/${[second, ...rest].join('/')}`, true) : undefined;
	if (PERSONAL_PATHS.includes(first)) return undefined;
	// A meeting form's lead sheet (/meeting-scheduler/<id>/leads) is Meeting Leads, not the form builder.
	if (first === 'meeting-scheduler' && rest[rest.length - 1] === 'leads') return PERMISSION_MODULES.find((m) => m.id === 'meetingLeads');
	// A department's KoolSpace stages waiting for it: for everyone in the department (the API checks they are).
	if (second === 'koolspace-waiting') return undefined;
	// Backend → Staff access: for the Backend department (the API checks they are).
	if (first === 'software' && second === 'staff-access') return undefined;
	if (second) {
		const deep = PERMISSION_MODULES.find((m) => m.paths.includes(`${first}/${second}`));
		if (deep) return deep;
		// A job opened from the job list or My jobs follows either.
		if (first === 'aftersales' && second && !['jobs', 'my-jobs', 'sheet'].includes(second)) return undefined;
		// Repossession pages without their own module check access themselves.
		if (first === 'repossession') return undefined;
	}
	// The Repossession home is open to everyone in the department (AppShell checks that).
	if (first === 'repossession') return undefined;
	return PERMISSION_MODULES.find((m) => m.paths.includes(first));
};

/** The module a name on a role refers to (spaces and case ignored). */
export const moduleByName = (name?: string) => {
	const key = (name ?? '').replace(/\s+/g, '').toLowerCase();
	return PERMISSION_MODULES.find((m) => m.name.replace(/\s+/g, '').toLowerCase() === key);
};

/**
 * Service requests (After Sales' full job list) is for the desk, RMCs, RTEs and
 * admins: Jobs plus All Jobs or the Assignment Centre. Anyone else with My Jobs
 * (an engineer) works from My jobs alone, which lists the same jobs of theirs
 * and opens each one's details in place.
 */
export const seesServiceRequests = (canAccess: (moduleId: ModuleId, action?: 'view' | 'create' | 'edit' | 'delete') => boolean) =>
	canAccess('jobs', 'view') && (canAccess('allJobs', 'view') || canAccess('assignmentCentre', 'view'));

/** The KYC app's modules (the API's apps.catalog.js kyc grants): any of them opens the KYC app's screens. */
export const KYC_APP_MODULES: ModuleId[] = ['kycDashboard', 'kycPortfolio', 'kycCustomers', 'kycVisits', 'kycAgentDashboard', 'kycAssessments', 'customerIntelligence', 'kycReports'];
