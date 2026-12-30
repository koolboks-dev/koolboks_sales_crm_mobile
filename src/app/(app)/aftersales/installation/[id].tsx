import { useLocalSearchParams } from 'expo-router';
import { DealDetail } from '@/components/features/koolspace/Deals';

/** One KoolSpace deal, opened from Installation. */
export default function AfterSalesInstallationDeal() {
	const { id } = useLocalSearchParams<{ id: string }>();
	return <DealDetail id={String(id)} backPath="/aftersales/installation" />;
}
