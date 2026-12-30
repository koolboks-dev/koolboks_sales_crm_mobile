export const naira = (n: number | null | undefined) => `₦${Math.round(Number(n) || 0).toLocaleString('en-NG')}`;

export const shortDate = (iso: string | null | undefined) =>
	iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' }) : '—';

export const weeksText = (n: number | null | undefined) => `${Number(n) || 0} week${Number(n) === 1 ? '' : 's'}`;
