import React, { useState } from 'react';
import { View } from 'react-native';
import { Award } from 'lucide-react-native';
import { lagosToday } from '@/store/services/visitPlansApi';
import { monthLabel, shiftMonth, useGetMyScorecardQuery } from '@/store/services/scorecardsApi';
import { useApiError } from '@/hooks/useApiError';
import { shortDay } from '@/utils/fieldActivity';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import PeriodStepper from '@/components/ui/PeriodStepper';
import { AttendanceHistory, ScoreBadge, ScoreBreakdown, StatusTag, formatValue } from '@/components/features/scorecards/ScoreUi';

/**
 * My scorecard (web: app/sales/my-scorecard): the person's own month. Each
 * metric against target with what's left, the points it adds, the overall
 * score, and their clock-ins day by day.
 */
export default function MyScorecardScreen() {
	const { colors } = useTheme();
	const today = lagosToday();
	const [month, setMonth] = useState(today.slice(0, 7));
	const { data, isLoading, isFetching, isError, error, refetch } = useGetMyScorecardQuery({ month });
	const notPlaced = isError && (error as { status?: number })?.status === 404;
	useApiError(isError && !notPlaced, error, "Couldn't load your scorecard.");

	const card = data?.data;
	const s = data?.settings;
	const toDo = card?.metrics.filter((m) => m.key !== 'attendance' && !m.noTarget && (m.remaining ?? 0) > 0) ?? [];

	return (
		<Page>
			<PageHeading title="My scorecard" subtitle="Your month against your targets, and the score it adds up to." />
			<View style={{ alignItems: 'center', marginBottom: 12 }}>
				<PeriodStepper label={monthLabel(month)} onPrev={() => setMonth(shiftMonth(month, -1))} onNext={() => setMonth(shiftMonth(month, 1))} canNext={month < today.slice(0, 7)} />
			</View>

			{notPlaced ? (
				<EmptyState icon={Award} title="No scorecard for you yet" message="Scorecards are for staff placed in a sales position with targets. Ask your admin to set your position." />
			) : isError ? (
				<EmptyState icon={Award} title="Your scorecard isn't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
			) : isLoading || !card || !s || !data ? (
				<View style={{ gap: 12 }}>
					<Skeleton style={{ height: 112 }} />
					<Skeleton style={{ height: 320 }} />
				</View>
			) : (
				<View style={{ gap: 20, opacity: isFetching ? 0.7 : 1 }}>
					<Card padded>
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
							<View style={{ gap: 6, flexShrink: 1 }}>
								<Text tone="secondary" size={13}>
									{shortDay(data.period.from)} – {shortDay(data.period.to)}
									{card.pace != null && card.pace < 100 ? ` · ${card.pace}% of your working days gone` : ''}
								</Text>
								<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
									<StatusTag status={card.status} />
									{card.rank != null && s.scoringEnabled ? (
										<Text tone="tertiary" size={12}>
											Rank {card.rank}
										</Text>
									) : null}
								</View>
							</View>
							{s.scoringEnabled ? (
								<ScoreBadge score={card.score} size="lg" />
							) : (
								<Text tone="tertiary" size={13}>
									Overall scoring is off this month
								</Text>
							)}
						</View>
					</Card>

					{!data.scored ? (
						<Text tone="tertiary" size={12}>
							Your position isn&apos;t in the company&apos;s scored roles, so this score is for your own tracking.
						</Text>
					) : null}

					<Card title="How your score adds up">
						<ScoreBreakdown card={card} scoringEnabled={s.scoringEnabled} />
					</Card>

					{toDo.length > 0 ? (
						<Card title="Still to do this month">
							{toDo.map((m, i) => (
								<View key={m.key} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
									<Text size={13}>{m.label}</Text>
									<Text size={13} style={{ color: m.behind ? colors.warning : colors.textSecondary }}>
										{formatValue(m.unit, m.remaining)} to go
									</Text>
								</View>
							))}
						</Card>
					) : null}

					<AttendanceHistory days={card.attendance.days ?? []} deadline={s.attendanceDeadline} />
					<Text tone="tertiary" size={12}>
						On time earns a full day&apos;s attendance credit
						{s.lateDeductionPercent ? `, late loses ${s.lateDeductionPercent}% of it` : ''}, and a missed working day earns none. Clock in by {s.attendanceDeadline}
						{s.attendanceGraceMinutes ? ` (${s.attendanceGraceMinutes} minutes' grace)` : ''}.
					</Text>
				</View>
			)}
		</Page>
	);
}
