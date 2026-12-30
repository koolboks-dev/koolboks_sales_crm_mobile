import type { HomeTrip, JobTrip } from '@/store/services/aftersalesTripsApi';

/** What an engineer is doing on Live tracking: each has its own colour on the map (the web's tripActivity.ts). */
export type Activity = 'to_job' | 'at_job' | 'home' | 'duty';

export const ACTIVITY: Record<Activity, { label: string; color: string }> = {
	to_job: { label: 'On the way to a job', color: '#2563EB' },
	at_job: { label: 'At the job', color: '#16A34A' },
	home: { label: 'Return trip', color: '#9333EA' },
	duty: { label: 'On duty, between jobs', color: '#F57E16' },
};

/** The map's legend, in the order the day goes. */
export const ACTIVITY_ORDER: Activity[] = ['to_job', 'at_job', 'home', 'duty'];

const ms = (at: string | null | undefined) => (at ? new Date(at).getTime() : NaN);

/**
 * What the engineer was doing at `at` (a point's time; none: now). A trip home
 * is the return trip throughout; a trip to a job is on the way until they
 * checked in, then at the job; on duty goes by the day's activities, the one
 * that started last winning, and anything outside them is plain duty.
 */
export const activityAt = (t: JobTrip | HomeTrip, at?: string | null): Activity => {
	const when = at ? ms(at) : Date.now();
	if (t.kind === 'home') return 'home';
	if (t.kind !== 'duty') {
		const arrived = ms(t.job?.checkedInAt);
		return arrived >= ms(t.startedAt) && when >= arrived ? 'at_job' : 'to_job';
	}
	let best: { kind: Activity; from: number } | null = null;
	for (const a of t.activities ?? []) {
		const from = ms(a.from);
		const to = a.to ? ms(a.to) : Infinity;
		if (when >= from && when <= to && (!best || from >= best.from)) best = { kind: a.kind, from };
	}
	return best?.kind ?? 'duty';
};

/** What they're doing now (their latest position). */
export const activityNow = (t: JobTrip | HomeTrip): Activity => activityAt(t, t.live ? null : (t.last?.at ?? null));

/** The job behind what they're doing now, if any ("#1027"). */
export const activityJob = (t: JobTrip | HomeTrip): string | null => {
	if (t.kind !== 'duty') return t.jobNumber ? String(t.jobNumber) : null;
	const now = Date.now();
	const a = [...(t.activities ?? [])].reverse().find((x) => now >= ms(x.from) && (!x.to || now <= ms(x.to)));
	return a?.jobNumber != null ? String(a.jobNumber) : null;
};
