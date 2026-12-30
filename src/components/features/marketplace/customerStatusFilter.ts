/**
 * The KoolSpace customer status filter: its options and what each customer
 * matches (their Sales Support prospect, Angaza's decision, their KoolSpace deal).
 */
import type { MarketplaceCustomer } from '@/store/services/marketplaceApi';

export const angazaRejected = (c: MarketplaceCustomer) => {
	const s = c.salesSupport;
	return !!s && (String(s.angazaDecision ?? '').toUpperCase() === 'REJECTED' || /^Rejected on Angaza/i.test(s.rejectionReason ?? ''));
};
export const angazaApproved = (c: MarketplaceCustomer) => ['APPROVED', 'APPROVAL_UNNECESSARY'].includes(String(c.salesSupport?.angazaDecision ?? '').toUpperCase());
export const angazaRegistered = (c: MarketplaceCustomer) => c.salesSupport?.angazaStatus === 'registered' || !!c.salesSupport?.angazaReference;
export const dealRejected = (c: MarketplaceCustomer) => c.assignment?.status === 'rejected';

export const STATUS_FILTERS: { value: string; label: string }[] = [
	{ value: 'all', label: 'All statuses' },
	{ value: 'any_rejected', label: 'Rejected anywhere' },
	{ value: 'none', label: 'No Sales Support record' },
	{ value: 'ss:pending_review', label: 'Sales Support · Submitted' },
	{ value: 'ss:under_review', label: 'Sales Support · Under review' },
	{ value: 'ss:needs_revision', label: 'Sales Support · Correction required' },
	{ value: 'ss:resubmitted', label: 'Sales Support · Resubmitted' },
	{ value: 'ss:documentation_verified', label: 'Sales Support · Documents verified' },
	{ value: 'ss:approved', label: 'Sales Support · Verification complete' },
	{ value: 'ss:converted', label: 'Sales Support · Converted' },
	{ value: 'ss:rejected', label: 'Sales Support · Rejected' },
	{ value: 'angaza:not_registered', label: 'Angaza · Not registered yet' },
	{ value: 'angaza:pending', label: 'Angaza · Registered, awaiting decision' },
	{ value: 'angaza:approved', label: 'Angaza · Approved' },
	{ value: 'angaza:rejected', label: 'Angaza · Rejected' },
];

/** Whether a customer matches a status filter value. */
export function matchesStatus(c: MarketplaceCustomer, filter: string): boolean {
	const s = c.salesSupport;
	if (filter === 'all') return true;
	if (filter === 'none') return !s;
	if (filter === 'any_rejected') return s?.status === 'rejected' || angazaRejected(c) || dealRejected(c);
	if (filter.startsWith('ss:')) return s?.status === filter.slice(3);
	if (!s) return false;
	switch (filter) {
		case 'angaza:not_registered':
			return !angazaRegistered(c);
		case 'angaza:pending':
			return angazaRegistered(c) && !angazaApproved(c) && !angazaRejected(c);
		case 'angaza:approved':
			return angazaApproved(c);
		case 'angaza:rejected':
			return angazaRejected(c);
		default:
			return true;
	}
}
