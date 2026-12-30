import { useLocalSearchParams } from 'expo-router';
import { OrderForCustomer } from '@/components/features/koolspace/CustomerOrders';

/** Order for a KoolSpace customer. */
export default function SalesOrderForCustomer() {
	const { id } = useLocalSearchParams<{ id: string }>();
	return <OrderForCustomer id={id} />;
}
