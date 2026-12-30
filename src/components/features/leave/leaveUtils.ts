// Small date helpers for the leave screens (dates are YYYY-MM-DD, Lagos days).

const at = (d: string) => new Date(`${d}T12:00:00Z`);
export const ymd = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => {
	const x = at(d);
	x.setUTCDate(x.getUTCDate() + n);
	return ymd(x);
};
export const todayYmd = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });
export const monthStart = (d: string) => `${d.slice(0, 7)}-01`;
export const addMonths = (d: string, n: number) => {
	const x = at(monthStart(d));
	x.setUTCMonth(x.getUTCMonth() + n);
	return ymd(x);
};
export const monthEnd = (d: string) => addDays(addMonths(d, 1), -1);
/** ISO weekday, Monday 1 … Sunday 7. */
export const weekday = (d: string) => at(d).getUTCDay() || 7;

export const niceDay = (d: string) => at(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const niceRange = (s: string, e: string) => (s === e ? niceDay(s) : `${niceDay(s)} – ${niceDay(e)}`);
export const monthLabel = (d: string) => at(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Monday-first weeks covering the month: 5 or 6 rows of 7 dates. */
export const monthGrid = (d: string) => {
	const first = monthStart(d);
	const start = addDays(first, 1 - weekday(first));
	const last = monthEnd(d);
	const weeks: string[][] = [];
	for (let w = start; w <= last; w = addDays(w, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(w, i)));
	return weeks;
};

/** Days counted like the API: Sundays off (Merchandisers and Ambassadors: the API uses their schedule). */
export const roughWorkingDays = (s: string, e: string) => {
	if (!s || !e || e < s) return 0;
	let n = 0;
	for (let d = s; d <= e; d = addDays(d, 1)) if (weekday(d) !== 7) n++;
	return n;
};

export const initials = (name: string) =>
	name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((w) => w[0]!.toUpperCase())
		.join('');
