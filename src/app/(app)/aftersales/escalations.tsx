import SheetCards from '@/components/features/escalations/SheetCards';

/** The Escalation sheet Customer Success and After Sales share, as a spreadsheet (or cards). */
export default function AfterSalesEscalations() {
	return <SheetCards initialSheet="escalation" webPath="/aftersales/escalations" title="Escalation sheet" subtitle="The escalations Customer Success and After Sales share. Tap a cell to select it, tap again to edit; tap a row number to open the row." />;
}
