import React from 'react';
import { View } from 'react-native';
import type { PerformanceMetric } from '@/store/services/activitiesApi';
import { formatNaira, progressWidth } from '@/utils/fieldActivity';
import { useTheme } from '@/theme/ThemeContext';
import Text from '@/components/ui/Text';

// The web's components/features/activity/TargetProgress.tsx.

const fmt = (unit: 'count' | 'currency', n: number) => (unit === 'currency' ? formatNaira(n) : n.toLocaleString('en-NG'));

/** One bar: actual against target. */
function Bar({ actual, target, small }: { actual: number; target: number | null; small?: boolean }) {
	const { colors } = useTheme();
	const done = target != null && target > 0 && actual >= target;
	return (
		<View
			accessibilityRole="progressbar"
			accessibilityValue={{ min: 0, max: target ?? undefined, now: actual }}
			style={{ height: small ? 6 : 10, borderRadius: 999, overflow: 'hidden', backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border }}
		>
			<View style={{ width: `${progressWidth(actual, target)}%`, height: '100%', borderRadius: 999, backgroundColor: done ? colors.success : colors.brandOrange }} />
		</View>
	);
}

function Percent({ percent, small }: { percent: number; small?: boolean }) {
	const { colors } = useTheme();
	const done = percent >= 100;
	return (
		<View
			style={{
				paddingHorizontal: small ? 6 : 8,
				paddingVertical: small ? 0 : 2,
				borderRadius: 999,
				backgroundColor: done ? 'rgba(108,139,125,0.15)' : colors.brandOrangeSoft,
				borderWidth: small ? 0 : 1,
				borderColor: done ? colors.success : 'rgba(245,126,22,0.25)',
			}}
		>
			<Text weight={small ? 'medium' : 'semibold'} size={small ? 10 : 11} style={{ color: done ? colors.success : colors.brandOrangeText, lineHeight: 15 }}>
				{percent}%
			</Text>
		</View>
	);
}

/** A metric's progress: actual of target with a bar, and for Field Reps the split by customer category. */
export default function TargetProgress({ m }: { m: PerformanceMetric }) {
	const { colors } = useTheme();
	const percent = m.percent ?? (m.target != null && m.target > 0 ? Math.round((m.actual / m.target) * 100) : null);
	const notes = [
		m.target != null && m.actual < m.target ? `${fmt(m.unit, m.target - m.actual)} to go` : null,
		m.targetSource === 'from daily' ? 'Target adds up your daily targets' : null,
		m.targetSource === 'set, less leave' ? 'Less your days on approved leave' : null,
		m.connected != null ? `${m.connected} got through` : null,
	].filter(Boolean) as string[];
	return (
		<View style={{ gap: 8 }}>
			<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
					<Text weight="medium" size={14} style={{ flexShrink: 1 }}>
						{m.label}
					</Text>
					{percent != null ? <Percent percent={percent} /> : null}
				</View>
				<Text tone="secondary" size={14}>
					<Text weight="semibold" size={18}>
						{fmt(m.unit, m.actual)}
					</Text>
					{m.target != null ? ` of ${fmt(m.unit, m.target)}` : ''}
				</Text>
			</View>
			{m.target != null ? (
				<Bar actual={m.actual} target={m.target} />
			) : (
				<Text tone="tertiary" size={12}>
					No target set
				</Text>
			)}
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 }}>
				{percent != null ? (
					<Text weight="semibold" size={12} style={{ color: percent >= 100 ? colors.success : colors.brandOrangeText }}>
						{percent}% achieved
					</Text>
				) : null}
				{notes.map((n) => (
					<Text key={n} tone="tertiary" size={12}>
						{n}
					</Text>
				))}
			</View>
			{m.byCategory && m.byCategory.length > 0 ? (
				<View style={{ marginTop: 8, gap: 8, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: colors.border }}>
					{m.byCategory.map((c) => (
						<View key={c.category.id} style={{ gap: 4 }}>
							<View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
								<Text tone="secondary" size={13}>
									{c.category.name}
								</Text>
								<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
									<Text tone="secondary" size={13}>
										{c.actual}
										{c.target != null ? ` of ${c.target}` : ''}
									</Text>
									{c.target != null && c.target > 0 ? <Percent small percent={Math.round((c.actual / c.target) * 100)} /> : null}
								</View>
							</View>
							{c.target != null ? <Bar small actual={c.actual} target={c.target} /> : null}
						</View>
					))}
				</View>
			) : null}
		</View>
	);
}
