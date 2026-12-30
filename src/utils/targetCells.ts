// Lay out the target "cells" for one position in Settings → Targets: one per
// metric × period (× field/store day for Merchandisers and Ambassadors), plus
// the daily split by customer category where the metric allows it.
import type { DayType, Metric, Period, TargetPosition, TargetSummary } from '@/store/services/targetsApi';

export interface TargetCell {
	metric: string;
	period: Period;
	dayType: DayType;
	categoryId: string | null;
	/** Position default (or, in the per-person view, the override). */
	summary: TargetSummary | null;
}

export interface MetricGroup {
	metric: Metric;
	cells: TargetCell[];
	/** Daily split by customer category (empty if the metric doesn't split). */
	categoryCells: (TargetCell & { categoryName: string })[];
}

export const cellKey = (c: { metric: string; period: Period; dayType: DayType; categoryId?: string | null }) =>
	`${c.metric}|${c.period}|${c.dayType}|${c.categoryId ?? ''}`;

export function buildTargetGroups(
	position: TargetPosition,
	metrics: Metric[],
	summaries: TargetSummary[],
	categories: { id: string; name: string }[],
): MetricGroup[] {
	const byKey = new Map(summaries.map((s) => [cellKey(s), s]));
	const cell = (metric: string, period: Period, dayType: DayType, categoryId: string | null = null): TargetCell => ({
		metric,
		period,
		dayType,
		categoryId,
		summary: byKey.get(cellKey({ metric, period, dayType, categoryId })) ?? null,
	});
	const dayTypes = (period: Period): DayType[] => (period === 'daily' ? position.dailyDayTypes : ['any']);

	return position.metrics
		.map((code) => metrics.find((m) => m.code === code))
		.filter((m): m is Metric => !!m)
		.map((metric) => ({
			metric,
			cells: metric.periods.flatMap((p) => dayTypes(p).map((d) => cell(metric.code, p, d))),
			categoryCells:
				metric.byCategory && metric.periods.includes('daily')
					? categories.flatMap((c) =>
							dayTypes('daily').map((d) => ({ ...cell(metric.code, 'daily', d, c.id), categoryName: c.name })),
						)
					: [],
		}));
}

/** Sum of today's category targets for one day type (to compare with the total). */
export const categoryTotal = (group: MetricGroup, dayType: DayType) =>
	group.categoryCells
		.filter((c) => c.dayType === dayType && c.summary?.current?.value != null)
		.reduce((sum, c) => sum + (c.summary!.current!.value as number), 0);

export const formatTarget = (value: number | null | undefined, unit: Metric['unit']) => {
	if (value == null) return '—';
	if (unit === 'currency') return `₦${value.toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
	return value.toLocaleString('en-NG', { maximumFractionDigits: 2 });
};
