import React from 'react';
import { View } from 'react-native';
import { formatNaira, progressWidth, shortDay } from '@/utils/fieldActivity';
import type { AttendanceDay, MetricTotal, ScoreLine, Scorecard } from '@/store/services/scorecardsApi';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import { Card, Tag, type TagTone } from '@/components/ui/kit';

// The web's components/features/scorecards/ScoreUi.tsx.

/** A metric value in its unit: ₦ for money, a plain number otherwise. */
export const formatValue = (unit: ScoreLine['unit'], v: number | null | undefined) => {
	if (v == null) return '—';
	if (unit === 'currency') return formatNaira(v);
	if (unit === 'percent') return `${v}%`;
	return v.toLocaleString('en-NG');
};
export const pct = (v: number | null | undefined) => (v == null ? '—' : `${v}%`);
/** Lagos time of day for a timestamp, e.g. "08:52". */
export const hhmm = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) : '—');

/** Score out of 100, coloured by band. */
export function ScoreBadge({ score, size = 'md' }: { score: number | null; size?: 'md' | 'lg' }) {
	const { colors } = useTheme();
	const tone = score == null ? colors.textTertiary : score >= 80 ? colors.success : score >= 50 ? colors.brandOrangeText : colors.error;
	return (
		<Text weight="semibold" size={size === 'lg' ? 32 : 15} style={{ color: tone, lineHeight: size === 'lg' ? 36 : 20 }}>
			{score == null ? '—' : score.toFixed(score % 1 ? 1 : 0)}
			<Text tone="tertiary" size={size === 'lg' ? 15 : 11}>
				{' '}
				/ 100
			</Text>
		</Text>
	);
}

export function StatusTag({ status }: { status: Scorecard['status'] }) {
	if (status === 'behind') return <Tag text="Behind" tone="warn" />;
	if (status === 'on_track') return <Tag text="On track" tone="ok" />;
	return <Tag text="No targets" />;
}

function Bar({ actual, target, tone }: { actual: number; target: number | null; tone?: string }) {
	const { colors } = useTheme();
	return (
		<View style={{ height: 8, borderRadius: 999, overflow: 'hidden', backgroundColor: colors.border }}>
			<View style={{ width: `${progressWidth(actual, target)}%`, height: '100%', borderRadius: 999, backgroundColor: tone ?? colors.brandOrange }} />
		</View>
	);
}

/** A company or team total: target vs actual for one metric. */
export function TotalTile({ label, unit, total, extra }: { label: string; unit: ScoreLine['unit']; total: MetricTotal; extra?: React.ReactNode }) {
	const { colors } = useTheme();
	return (
		<View style={{ padding: 16, gap: 8, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
			<Text tone="tertiary" weight="medium" size={12}>
				{label}
			</Text>
			<Text weight="semibold" size={20}>
				{formatValue(unit, total.actual)}
			</Text>
			<Bar actual={total.actual} target={total.target || null} />
			<Text tone="secondary" size={12}>
				{total.target ? `${pct(total.percent)} of ${formatValue(unit, total.target)} · ${formatValue(unit, total.remaining)} to go` : 'No targets set'}
			</Text>
			{extra}
		</View>
	);
}

/** One person's five metrics: target, actual, achievement and points. */
export function ScoreBreakdown({ card, scoringEnabled }: { card: Scorecard; scoringEnabled: boolean }) {
	const { colors } = useTheme();
	return (
		<View>
			{card.metrics.map((m, i) => (
				<View key={m.key} style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
						<Text weight="medium" size={14}>
							{m.label}{' '}
							<Text tone="tertiary" size={12}>
								{m.weight}%
							</Text>
						</Text>
						{scoringEnabled ? (
							<Text tone="secondary" size={13}>
								{m.contribution == null ? 'Not counted' : `${m.contribution} of ${m.weight} points`}
							</Text>
						) : null}
					</View>
					<Bar actual={m.actual} target={m.target} tone={m.behind ? colors.warning : undefined} />
					<Text tone="secondary" size={12}>
						{m.key === 'attendance'
							? `${pct(m.percent)} attendance credit · ${card.attendance.onTime} on time, ${card.attendance.late} late, ${card.attendance.missed} missed of ${card.attendance.workingDays} working days so far`
							: m.noTarget
								? `${formatValue(m.unit, m.actual)} · no target set`
								: `${formatValue(m.unit, m.actual)} of ${formatValue(m.unit, m.target)} (${pct(m.percent)})${m.remaining ? ` · ${formatValue(m.unit, m.remaining)} to go` : ' · target reached'}`}
						{m.key === 'visits' && card.strikeRate != null ? ` · strike rate ${card.strikeRate}% (${card.productiveVisits} with a sale)` : ''}
						{m.targetSource === 'from daily' ? ' · target from the daily target' : m.targetSource === 'from weekly' ? ' · target from the weekly target' : ''}
						{m.behind ? ' · behind pace' : ''}
					</Text>
				</View>
			))}
		</View>
	);
}

const DAY_STATUS: Record<AttendanceDay['status'], { label: string; tone?: TagTone }> = {
	on_time: { label: 'On time', tone: 'ok' },
	late: { label: 'Late', tone: 'warn' },
	missed: { label: 'Missed', tone: 'error' },
};

/** Day-by-day clock-ins for one person (newest first). */
export function AttendanceHistory({ days, deadline }: { days: AttendanceDay[]; deadline: string }) {
	const { colors } = useTheme();
	const list = [...days].reverse();
	return (
		<Card
			title="Attendance and punctuality"
			aside={
				<Text tone="tertiary" size={12}>
					Clock in by {deadline}
				</Text>
			}
		>
			{list.length === 0 ? (
				<Text tone="tertiary" size={13} style={{ paddingHorizontal: 16, paddingVertical: 24 }}>
					No working days counted yet this month.
				</Text>
			) : (
				list.map((d, i) => (
					<View key={d.date} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
						<Text size={13}>{shortDay(d.date)}</Text>
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
							<Text tone="secondary" size={12}>
								{d.checkInTime ? `In at ${hhmm(d.checkInTime)}` : 'No clock-in'}
								{d.minutesLate ? ` (${d.minutesLate} min late)` : ''}
							</Text>
							<Tag text={DAY_STATUS[d.status].label} tone={DAY_STATUS[d.status].tone} />
						</View>
					</View>
				))
			)}
		</Card>
	);
}
