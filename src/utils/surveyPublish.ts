// A survey's links (Survey → Builder → Publish): what each can be set to, and
// what's pasted on a website. The API keeps and checks the same
// (src/modules/surveyApp/surveyApp.links.js).

export type LinkKind = 'public' | 'invite' | 'staff' | 'offline';
export type LinkEvery = 'once' | 'day' | 'week' | 'month' | 'quarter' | 'year';
export type LinkUpdate = 'never' | 'until' | 'always';

export interface PopupSetup {
	/** Pages it shows on (part of their address); none: all. */
	pages: string[];
	data: { from: 'param' | 'cookie' | 'storage' | 'selector'; name: string; variable: string }[];
	timing: 'load' | 'call' | 'seconds' | 'exit' | 'scroll';
	seconds: number;
	scroll: number;
	position: 'bottom-right' | 'bottom-left' | 'top-left' | 'top-right' | 'center';
	height: number;
	auto: boolean;
	minimise: boolean;
	keepMinimised: boolean;
	closeForGood: boolean;
	freeze: boolean;
	button: string;
}
export interface SurveyLink {
	id: string;
	name: string;
	kind: LinkKind;
	open: boolean;
	limit: number;
	slug: string;
	closesAt: string;
	collect: { ip: boolean; agent: boolean; geo: boolean };
	restrict: { ip: boolean; device: boolean; every: LinkEvery; update: LinkUpdate };
	addresses: { mode: 'off' | 'allow' | 'deny'; list: string[] };
	/** `on`: there's a password. It's never sent back; `set` makes a new one and `off` takes it away. */
	lock: { on?: boolean; label: string; button: string; message: string; wrong: string; set?: string; off?: boolean };
	quota: { then: 'end' | 'close' | 'over'; notify: string[] };
	departments: string[];
	invite: { subject: string; message: string; sms: string; button: string; senderName: string; from: string; replyTo: string; remindDays: number; remindTimes: number };
	popup: PopupSetup;
}
export interface SurveyLinks {
	main: SurveyLink;
	list: SurveyLink[];
}
/** What the public page is told about the link it was opened by. */
export interface PublicLink {
	id: string;
	kind: LinkKind;
	geo: boolean;
	device: boolean;
	update: LinkUpdate;
	lock?: { label: string; button: string; message: string; wrong: string };
}

const POPUP: PopupSetup = { pages: [], data: [], timing: 'load', seconds: 10, scroll: 50, position: 'bottom-right', height: 500, auto: false, minimise: true, keepMinimised: false, closeForGood: false, freeze: false, button: '' };
export const newLink = (name: string, kind: LinkKind): SurveyLink => ({
	id: Math.random().toString(36).slice(2, 10),
	name,
	kind,
	open: true,
	limit: 0,
	slug: '',
	closesAt: '',
	collect: { ip: false, agent: false, geo: false },
	restrict: { ip: false, device: false, every: 'once', update: 'never' },
	addresses: { mode: 'off', list: [] },
	lock: { label: '', button: '', message: '', wrong: '' },
	quota: { then: 'end', notify: [] },
	departments: [],
	invite: { subject: '', message: '', sms: '', button: '', senderName: '', from: '', replyTo: '', remindDays: 0, remindTimes: 2 },
	popup: POPUP,
});

export const LINK_KINDS: { value: LinkKind; label: string; about: string }[] = [
	{ value: 'public', label: 'Public link', about: 'Anyone with the link can answer.' },
	{ value: 'invite', label: 'Invited people', about: 'By email, text or a link each. One response a person.' },
	{ value: 'staff', label: 'Koolboks staff', about: 'Only people signed in to the CRM. Their names are kept.' },
	{ value: 'offline', label: 'Offline devices', about: 'For a phone or tablet in the field. Answers wait until it’s online.' },
];

export const SLUG = /^[a-z0-9][a-z0-9-]{2,59}$/;
/** An address, one with stars at its end (102.88.*), or a range (102.88.0.0/16). The API checks again. */
export const addressOk = (a: string) => {
	const t = a.trim();
	const part = (x: string) => /^\d{1,3}$/.test(x) && Number(x) <= 255;
	const [ip, bits] = t.split('/');
	if (bits !== undefined) return /^\d{1,2}$/.test(bits) && Number(bits) <= 32 && ip.split('.').length === 4 && ip.split('.').every(part);
	if (t.includes('*')) return /^\d{1,3}(\.\d{1,3}){0,2}(\.\*){1,3}$/.test(t);
	return (t.split('.').length === 4 && t.split('.').every(part)) || /^[0-9a-f:]{3,39}$/i.test(t);
};

/** The address of a link: by its name if it has one. */
export const linkUrl = (origin: string, surveyId: string, link: Pick<SurveyLink, 'id' | 'slug'>) => `${origin}/f/${link.slug || surveyId}${!link.slug && link.id !== 'main' ? `?c=${link.id}` : ''}`;
const withEmbed = (url: string) => `${url}${url.includes('?') ? '&' : '?'}embed=1`;
const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const hyperlinkCode = (url: string, words = 'Click here to take the survey') => `<a href="${attr(url)}" target="_blank" rel="noopener">${attr(words)}</a>`;
export const iframeCode = (url: string, title: string, geo: boolean) => `<iframe src="${attr(withEmbed(url))}" title="${attr(title)}" style="width:100%;height:700px;border:0" loading="lazy"${geo ? ' allow="geolocation"' : ''}></iframe>`;
/** The script that shows the survey as a pop-up on a website (public/survey-popup.js reads its settings). */
export const popupCode = (origin: string, url: string, title: string, p: PopupSetup, geo: boolean) =>
	`<script async src="${attr(origin)}/survey-popup.js" data-koolboks-survey="${attr(JSON.stringify({ url: withEmbed(url), title, ...p, geo }))}"></script>`;

// ------------------------------------------------------------- invitations

export interface Invitee {
	name?: string;
	email?: string;
	phone?: string;
	vars?: Record<string, string>;
}
const cells = (line: string) => {
	const sep = line.includes('\t') ? '\t' : line.includes(';') && !line.includes(',') ? ';' : ',';
	const out: string[] = [];
	let cur = '';
	let quoted = false;
	for (let i = 0; i < line.length; i++) {
		const c = line[i];
		if (c === '"') {
			if (quoted && line[i + 1] === '"') {
				cur += '"';
				i++;
			} else quoted = !quoted;
		} else if (c === sep && !quoted) {
			out.push(cur.trim());
			cur = '';
		} else cur += c;
	}
	return [...out, cur.trim()];
};
const isEmail = (s: string) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s);
const isPhone = (s: string) => /^\+?[\d\s()-]{10,20}$/.test(s) && s.replace(/\D/g, '').length >= 10;

/** People in pasted lines or a CSV: with a heading row (name, email, phone, and anything else as a variable), or worked out from each line. */
export const readPeople = (text: string): Invitee[] => {
	const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
	if (!lines.length) return [];
	const head = cells(lines[0]).map((h) => h.toLowerCase());
	const kind = (h: string) => (/^(full )?name$|^customer( name)?$/.test(h) ? 'name' : /^first ?name$/.test(h) ? 'first' : /^(last ?name|surname)$/.test(h) ? 'last' : /^e-?mail/.test(h) ? 'email' : /^(phone|mobile|tel|number|whatsapp)/.test(h) ? 'phone' : null);
	if (head.some(kind) && !head.some((h) => isEmail(h) || isPhone(h))) {
		return lines.slice(1).map((l) => {
			const c = cells(l);
			const p: Invitee & { first?: string; last?: string } = {};
			const vars: Record<string, string> = {};
			head.forEach((h, i) => {
				const v = c[i]?.trim();
				if (!v) return;
				const k = kind(h);
				if (k) p[k] = v;
				else if (h) vars[h.slice(0, 40)] = v;
			});
			const { first, last, ...rest } = p;
			return { ...rest, name: rest.name || [first, last].filter(Boolean).join(' ') || undefined, ...(Object.keys(vars).length ? { vars } : {}) };
		});
	}
	return lines.map((l) => {
		const angled = /^(.*)<([^<>]+)>\s*$/.exec(l.trim());
		const c = angled ? [angled[1].trim().replace(/^"+|[",]+$/g, ''), angled[2]] : cells(l);
		const email = c.find(isEmail);
		const phone = c.find((x) => x !== email && isPhone(x));
		const name = c.find((x) => x && x !== email && x !== phone);
		return { ...(name ? { name } : {}), ...(email ? { email } : {}), ...(phone ? { phone } : {}) };
	});
};
