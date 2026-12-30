import SheetCards from '@/components/features/escalations/SheetCards';

/**
 * KoolSpace Customer interests: every marketplace "Register your interest"
 * form drops in as a row. The marketplace fills its columns; Status and
 * Follow-up Notes are the team's.
 */
export default function SalesCustomerInterests() {
	return <SheetCards interests title="Customer interests" subtitle="Everyone who registered their interest on the marketplace. Follow them up, note what happened and assign them to a sales agent." />;
}
