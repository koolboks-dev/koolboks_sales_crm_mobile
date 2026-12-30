/**
 * Which department a notification belongs to, so each department's bell
 * shows only its own (an After Sales job never rings in Sales, a Sales
 * clock-in never shows in After Sales).
 *
 * - data.department, when the API set it (null = meant for every department,
 *   e.g. the clock-in of someone in both).
 * - Otherwise from where it opens: /aftersales/… is After Sales.
 * - About the person themselves (their role changed, a support reply), the CRM
 *   itself (department "CRM") or the Forms area (/forms…): every department.
 * - Anything else came from the Sales app.
 */
const EVERY_DEPARTMENT = new Set(['role_updated', 'support_ticket', 'ticket_message', 'welcome', 'user_created', 'app_approved', 'app_declined', 'app_changed', 'app_removed']);

export const departmentOfNotification = (n: { type?: string; data?: unknown }): string | null => {
	const data = (n.data && typeof n.data === 'object' ? n.data : {}) as { department?: unknown; link?: unknown };
	// "CRM": the CRM itself (a support ticket, a meeting booked, a form of the Forms area): every department.
	if ('department' in data) return typeof data.department === 'string' && data.department !== 'CRM' ? data.department : null;
	const link = typeof data.link === 'string' ? data.link : '';
	if (link === '/aftersales' || link.startsWith('/aftersales/') || link.startsWith('/aftersales?')) return 'AFTER_SALES';
	if (link === '/customer-success' || link.startsWith('/customer-success/') || link.startsWith('/customer-success?')) return 'CUSTOMER_SUCCESS';
	if (link === '/credit' || link.startsWith('/credit/') || link.startsWith('/credit?')) return 'CREDIT';
	if (link === '/scrap4new' || link.startsWith('/scrap4new/') || link.startsWith('/scrap4new?')) return 'SCRAP4NEW';
	if (link === '/koolspace' || link.startsWith('/koolspace/') || link.startsWith('/koolspace?')) return 'KOOLSPACE';
	if (link === '/finance' || link.startsWith('/finance/') || link.startsWith('/finance?')) return 'FINANCE';
	if (link === '/kyc' || link.startsWith('/kyc/') || link.startsWith('/kyc?')) return 'KYC';
	if (link === '/it-support' || link.startsWith('/it-support/') || link.startsWith('/it-support?')) return 'IT_SUPPORT';
	if (link === '/inventory' || link.startsWith('/inventory/') || link.startsWith('/inventory?')) return 'INVENTORY';
	if (link === '/koolenergies' || link.startsWith('/koolenergies/') || link.startsWith('/koolenergies?')) return 'KOOLENERGIES';
	if (link === '/debit-mandates' || link.startsWith('/debit-mandates/') || link.startsWith('/debit-mandates?')) return 'DEBIT_MANDATES';
	// The Forms area (forms, meeting forms, adverts) isn't a department's.
	if (link === '/forms' || link.startsWith('/forms/') || link.startsWith('/forms?')) return null;
	if (link === '/repossession' || link.startsWith('/repossession/') || link.startsWith('/repossession?')) return 'REPOSSESSION';
	if (n.type && EVERY_DEPARTMENT.has(n.type)) return null;
	return 'SALES';
};

/**
 * Departments whose bell shows only their own notifications (and the ones
 * about the person themselves): nothing the CRM sends "to every department"
 * (a meeting sheet's sync, a clock-in), which isn't their business.
 */
const OWN_ONLY = new Set(['DEBIT_MANDATES']);

/** True when the notification belongs in `department`'s bell (no department open yet: all of them). */
export const showsInDepartment = (n: { type?: string; data?: unknown }, department: string | undefined) => {
	if (!department) return true;
	const d = departmentOfNotification(n);
	if (OWN_ONLY.has(department)) return d === department || Boolean(n.type && EVERY_DEPARTMENT.has(n.type));
	if (d === null || d === department) return true;
	// Credit works on Sales' prospects: their notifications ring in Credit's bell too.
	const link = String((n.data as { link?: unknown } | undefined)?.link ?? '');
	return department === 'CREDIT' && d === 'SALES' && (link.startsWith('/sales/sales-support') || Boolean(n.type?.startsWith('prospect')));
};
