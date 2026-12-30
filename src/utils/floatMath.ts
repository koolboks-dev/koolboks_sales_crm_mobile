// Pure helpers for the movement float screens (TODO Phase 6).

/** First and last day of the month containing a YYYY-MM-DD date. */
export const monthRange = (ymd: string) => {
	const from = `${ymd.slice(0, 7)}-01`;
	const d = new Date(`${from}T00:00:00Z`);
	d.setUTCMonth(d.getUTCMonth() + 1);
	d.setUTCDate(0);
	return { from, to: d.toISOString().slice(0, 10) };
};

/** The month before / after the one containing `ymd`. */
export const shiftMonth = (ymd: string, by: number) => {
	const d = new Date(`${ymd.slice(0, 7)}-01T00:00:00Z`);
	d.setUTCMonth(d.getUTCMonth() + by);
	return monthRange(d.toISOString().slice(0, 10));
};

/** "October 2026" for a YYYY-MM-DD date. */
export const monthLabel = (ymd: string) =>
	new Date(`${ymd.slice(0, 7)}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Share of the float used, for a bar: 0–100, never NaN. */
export const usedWidth = (spent: number, amount: number) => (amount > 0 ? Math.max(0, Math.min(100, (spent / amount) * 100)) : 0);

/** Parse a typed amount like "1,500" or "1500.5"; null if it isn't a valid positive amount to the kobo. */
export const parseAmount = (s: string): number | null => {
	const clean = s.replace(/[,\s₦]/g, '');
	if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
	const n = Number(clean);
	return n > 0 ? n : null;
};
