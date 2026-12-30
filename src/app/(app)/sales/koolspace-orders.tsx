import CustomerOrders from '@/components/features/koolspace/CustomerOrders';

/** Sales → KoolSpace orders: the agent's KoolSpace customers' orders (and their team's, for a manager). */
export default function SalesKoolSpaceOrders() {
	return <CustomerOrders scope="sales" />;
}
