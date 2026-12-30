import { DealsList } from '@/components/features/koolspace/Deals';

/** KoolSpace deals: open a deal for a customer you are prospecting, add their accounts and send it to Credit. */
export default function SalesKoolSpaceDeals() {
	return <DealsList basePath="/sales/koolspace-deals" title="KoolSpace deals" subtitle="Open a deal for a customer you are prospecting, add their accounts and send it to Credit." />;
}
