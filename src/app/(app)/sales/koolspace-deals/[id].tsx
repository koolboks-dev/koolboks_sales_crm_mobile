import { useLocalSearchParams } from 'expo-router';
import { DealDetail } from '@/components/features/koolspace/Deals';

/** One KoolSpace deal. */
export default function SalesKoolSpaceDeal() {
	const { id } = useLocalSearchParams<{ id: string }>();
	return <DealDetail id={id} backPath="/sales/koolspace-deals" />;
}
