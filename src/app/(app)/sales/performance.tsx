import React, { useState } from 'react';
import { View } from 'react-native';
import { Target } from 'lucide-react-native';
import { orgErrorMessage } from '@/store/services/orgApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { useGetPerformanceQuery, type PerformancePeriod } from '@/store/services/activitiesApi';
import { useApiError } from '@/hooks/useApiError';
import { addDays, addMonths, dayTypeLabel, shortDay } from '@/utils/fieldActivity';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, Segmented } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import PeriodStepper from '@/components/ui/PeriodStepper';
import TargetProgress from '@/components/features/activity/TargetProgress';

const PERIODS: { value: PerformancePeriod; label: string }[] = [
	{ value: 'day', label: 'Day' },
	{ value: 'week', label: 'Week' },
	{ value: 'month', label: 'Month' },
];

const step = (period: PerformancePeriod, date: string, n: number) => (period === 'day' ? addDays(date, n) : period === 'week' ? addDays(date, 7 * n) : addMonths(date, n));

const rangeText = (period: PerformancePeriod, from: string, to: string) => {
	if (period === 'day') return shortDay(from);
	if (period === 'month') return new Date(`${from}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
	return `${shortDay(from)} – ${shortDay(to)}`;
};

/** My progress (web: app/sales/performance): what I've done against my targets for a day, week or month. */
export default function PerformanceScreen() {
	const { colors } = useTheme();
	const today = lagosToday();
	const [period, setPeriod] = useState<PerformancePeriod>('day');
	const [date, setDate] = useState(today);
	const { data, isLoading, isFetching, isError, error, refetch } = useGetPerformanceQuery({ period, date });
	useApiError(isError, error, "Couldn't load your progress.");

	const next = step(period, date, 1);
	const canGoForward = (data ? data.to : date) < today;
	const shown = data?.metrics.filter((m) => m.target != null || m.actual > 0) ?? [];
	const days = data?.days ?? [];
	const mainMetric = (data?.metrics.find((m) => m.metric === 'CALLS') ? 'CALLS' : 'ENGAGEMENTS') as 'CALLS' | 'ENGAGEMENTS';
	const peak = Math.max(1, ...days.map((d) => d[mainMetric]));

	return (
		<Page>
			<PageHeading title="My progress" subtitle="What you've done against your targets." />
			<View style={{ gap: 12, marginBottom: 16 }}>
				<Segmented label="Period" value={period} onChange={setPeriod} options={PERIODS} stretch />
				<View style={{ alignItems: 'center' }}>
					<PeriodStepper label={data ? rangeText(period, data.from, data.to) : ' '} onPrev={() => setDate(step(period, date, -1))} onNext={() => setDate(next > today ? today : next)} canNext={canGoForward} />
				</View>
			</View>

			{isError ? (
				<EmptyState
					icon={Target}
					title="Progress isn't available"
					message={(error as { status?: number })?.status === 404 ? orgErrorMessage(error) : 'Check your connection and try again.'}
					action={<Button title="Try again" variant="outline" onPress={() => refetch()} />}
				/>
			) : isLoading || !data ? (
				<Skeleton style={{ height: 256 }} />
			) : (
				<View style={{ gap: 20, opacity: isFetching ? 0.7 : 1 }}>
					<Card
						title="Against target"
						aside={
							data.dayType && dayTypeLabel(data.dayType) ? (
								<Text tone="tertiary" size={13}>
									{dayTypeLabel(data.dayType)}
								</Text>
							) : undefined
						}
						padded
					>
						<View style={{ gap: 20 }}>
							{shown.length === 0 ? (
								<Text tone="secondary">No targets and nothing logged for this {period}.</Text>
							) : (
								shown.map((m) => <TargetProgress key={m.metric} m={m} />)
							)}
						</View>
					</Card>

					{days.length > 0 ? (
						<Card title={mainMetric === 'CALLS' ? 'Calls each day' : 'Customers engaged each day'} padded>
							<View
								accessible
								accessibilityRole="image"
								accessibilityLabel={days.map((d) => `${shortDay(d.date)}: ${d[mainMetric]}`).join(', ')}
								style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 128 }}
							>
								{days.map((d) => {
									const v = d[mainMetric];
									return (
										<View key={d.date} style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
											<View
												style={{
													height: `${(v / peak) * 100}%`,
													minHeight: v ? 4 : 1,
													borderTopLeftRadius: 4,
													borderTopRightRadius: 4,
													backgroundColor: d.date > today ? colors.border : colors.brandOrange,
												}}
											/>
										</View>
									);
								})}
							</View>
							{period === 'week' ? (
								<View style={{ flexDirection: 'row', gap: 3, marginTop: 4 }}>
									{days.map((d) => (
										<Text key={d.date} tone="tertiary" size={11} style={{ flex: 1, textAlign: 'center' }}>
											{shortDay(d.date).slice(0, 2)}
										</Text>
									))}
								</View>
							) : null}
						</Card>
					) : null}
				</View>
			)}
		</Page>
	);
}
