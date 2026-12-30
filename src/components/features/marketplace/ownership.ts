// How far a customer is towards owning the freezer from the weekly payments
// entered on "Weeks to own it" (marketplace.weekpay.js on the API): the
// amount paid of the plan's price, else the weeks paid of the plan's weeks.
import type { MarketplacePlan, WeekPayments } from '@/store/services/marketplaceApi';

export interface Ownership {
	/** Paid in weekly payments for this plan. */
	paid: number;
	weeks: number;
	/** Percent of the plan paid (0–100), or null with nothing to measure against. */
	pct: number | null;
	paidOff: boolean;
}

export function ownershipOf(p: MarketplacePlan, data: WeekPayments | undefined, upToWeekStart?: string): Ownership {
	const ofPlan = (pid: string | null) => !p.id || !pid || pid === p.id;
	const mine = (data?.payments ?? []).filter((x) => ofPlan(x.planId) && (!upToWeekStart || x.weekStart <= upToWeekStart));
	const paid = mine.reduce((s, x) => s + x.amount, 0);
	const weeks = mine.length;
	const total = p.plan_total ?? 0;
	const planWeeks = p.plan_weeks ?? 0;
	const pct = total > 0 ? Math.min(100, (paid / total) * 100) : planWeeks > 0 ? Math.min(100, (weeks / planWeeks) * 100) : null;
	const paidOff = (data?.unlocks ?? []).some((u) => ofPlan(u.planId));
	return { paid, weeks, pct: paidOff ? 100 : pct, paidOff };
}

/** A percent for people: one decimal under 10% (so week 1 shows), whole above. */
export const pctLabel = (v: number) => (v > 0 && v < 10 ? v.toFixed(1).replace(/\.0$/, '') : String(Math.round(v)));
