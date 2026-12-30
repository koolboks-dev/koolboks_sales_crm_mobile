// Time helpers from the web (components/ui/TimePicker.tsx).

const parse = (v: string) => {
	const m = /^(\d{1,2}):(\d{2})/.exec(v ?? '');
	if (!m) return null;
	const h = Number(m[1]);
	const min = Number(m[2]);
	return { h, m: min, h12: h % 12 === 0 ? 12 : h % 12, pm: h >= 12 };
};
const pad = (n: number) => String(n).padStart(2, '0');

/** '14:05' → '2:05 PM'. */
export const formatTime12 = (v: string) => {
	const p = parse(v);
	return p ? `${p.h12}:${pad(p.m)} ${p.pm ? 'PM' : 'AM'}` : v;
};

/** A timestamp as Lagos time of day, e.g. "08:52". */
export const lagosClock = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) : '');
