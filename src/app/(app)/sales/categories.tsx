import Lists from '@/components/features/settings/Lists';

// The customer categories on their own page (same list and permissions as Lists → Customer categories).
export default function SalesCategories() {
	return <Lists only="customer-categories" title="Categories" subtitle="The kinds of customer your team visits. Agents pick one when they add a lead, and customers, targets and reports are grouped by them." />;
}
