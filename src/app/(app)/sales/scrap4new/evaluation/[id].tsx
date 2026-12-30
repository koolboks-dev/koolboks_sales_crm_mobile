import { useLocalSearchParams } from 'expo-router';
import { EvaluationScreen } from '@/components/features/scrap4new/Scrap4New';

/** One Scrap4New evaluation (Sales' copy of Scrap4New's screen). */
export default function SalesS4nEvaluation() {
	const { id } = useLocalSearchParams<{ id: string }>();
	return <EvaluationScreen id={id} />;
}
