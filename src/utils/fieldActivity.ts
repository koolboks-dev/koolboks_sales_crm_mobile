import { Linking } from "react-native";
// Small helpers for the agent screens (TODO Phase 4). Pure, so they're tested
// in utils/fieldActivity.test.ts.

export type Point = { lat: number; lng: number };
export type GeofenceStatus = 'verified' | 'outside' | 'no_gps' | 'pinned';

/** Great-circle distance in metres (same formula as the API's src/lib/geo.js). */
export const distanceMeters = (a: Point, b: Point) => {
	const toRad = (d: number) => (d * Math.PI) / 180;
	const dLat = toRad(b.lat - a.lat);
	const dLng = toRad(b.lng - a.lng);
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
	return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
};

const medianOf = (xs: number[]) => {
	const s = [...xs].sort((a, b) => a - b);
	const m = Math.floor(s.length / 2);
	return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * The points a map zooms to: all of them except strays far from the rest (a
 * customer saved with a location in another country, a phone's GPS glitch),
 * which would otherwise zoom the map out to half the globe. A stray is more
 * than 1,500 km (so all of Nigeria always fits), and more than 4× the typical
 * distance, from the middle of the points; a point by (0,0) is a phone with no
 * GPS fix. Strays are still drawn; the map just doesn't zoom out for them.
 */
export const focusPoints = <T extends Point>(pts: T[]): T[] => {
	const valid = pts.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 && !(Math.abs(p.lat) < 1 && Math.abs(p.lng) < 1));
	// Two points or fewer: no way to tell which one is the stray.
	if (valid.length < 3) return valid.length ? valid : pts;
	const mid = { lat: medianOf(valid.map((p) => p.lat)), lng: medianOf(valid.map((p) => p.lng)) };
	const away = valid.map((p) => distanceMeters(mid, p));
	const limit = Math.max(1_500_000, 4 * medianOf(away));
	const kept = valid.filter((_, i) => away[i] <= limit);
	return kept.length ? kept : valid;
};

/** "40 m", "1.2 km", "15 km". */
export const formatDistance = (m: number) => {
	if (m < 1000) return `${Math.round(m)} m`;
	const km = m / 1000;
	return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
};

/** Items with a location first, nearest first; the rest keep their order at the end. */
export const nearestFirst = <T>(items: T[], me: Point | null, where: (item: T) => Point | null) => {
	if (!me) return items.map((item) => ({ item, distanceM: null as number | null }));
	const withDistance = items.map((item, i) => {
		const p = where(item);
		return { item, i, distanceM: p ? distanceMeters(me, p) : null };
	});
	return withDistance
		.sort((a, b) => {
			if (a.distanceM == null && b.distanceM == null) return a.i - b.i;
			if (a.distanceM == null) return 1;
			if (b.distanceM == null) return -1;
			return a.distanceM - b.distanceM;
		})
		.map(({ item, distanceM }) => ({ item, distanceM }));
};

/** Google Maps directions to a point (opens the Maps app on phones). */
export const directionsUrl = (to: Point) => `https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}`;

/** A WhatsApp link that opens a chat with this text (to share a brochure or price list). */
export const whatsappShareUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** ₦ with thousands separators, no kobo unless there are some. */
export const formatNaira = (n: number) =>
	`₦${n.toLocaleString('en-NG', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

/** Bar width for progress: 0–100, never NaN. */
export const progressWidth = (actual: number, target: number | null) => {
	if (!target || target <= 0) return actual > 0 ? 100 : 0;
	return Math.max(0, Math.min(100, (actual / target) * 100));
};

export const GEOFENCE_TEXT: Record<GeofenceStatus, { label: string; help: string; tone: 'ok' | 'warn' | 'info' }> = {
	verified: { label: 'Location verified', help: "You're at the customer.", tone: 'ok' },
	outside: { label: 'Outside location', help: 'Saved, but flagged for your manager because you seem to be away from the customer.', tone: 'warn' },
	no_gps: { label: 'No location', help: "Saved without a location check because the phone didn't share one.", tone: 'info' },
	pinned: { label: 'Location saved', help: 'This customer had no location, so this spot is now saved as theirs.', tone: 'info' },
};

/** "Field day", "Store day", "Day off", or null for positions without day types. */
export const dayTypeLabel = (t: string | null | undefined) =>
	t === 'field' ? 'Field day' : t === 'store' ? 'Store day' : t === 'off' ? 'Day off' : null;

/** YYYY-MM-DD plus n days (calendar arithmetic). */
export const addDays = (ymd: string, n: number) => {
	const d = new Date(`${ymd}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + n);
	return d.toISOString().slice(0, 10);
};

/** Same day a month later or earlier (clamped to the month's last day). */
export const addMonths = (ymd: string, n: number) => {
	const [y, m, d] = ymd.split('-').map(Number);
	const target = new Date(Date.UTC(y, m - 1 + n, 1));
	const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
	target.setUTCDate(Math.min(d, last));
	return target.toISOString().slice(0, 10);
};

/** "Mon 6 Oct" for a YYYY-MM-DD. */
export const shortDay = (ymd: string) =>
	new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** The person opening a product site: their marketplace agent link and name. */
export interface SiteAgent {
	/** Their agent link (…/agent?ref=CODE): its host marks the marketplace. */
	linkUrl?: string | null;
	code?: string | null;
	name?: string | null;
	/** A fresh single-use sign-in token for the marketplace (seamless agent sign-in). */
	ssoToken?: () => Promise<string | null>;
}

/**
 * The product's website, with the agent's ID (?ref=CODE) and name
 * (?agent_name=) when it is the KoolBuy marketplace, so its "Register your
 * interest" form opens with them filled in and the customer is credited to
 * the agent. Other sites are opened as they are.
 */
export const productSiteUrl = (websiteUrl: string, agent?: SiteAgent | null): string => {
	if (!agent?.code) return websiteUrl;
	let u: URL;
	try {
		u = new URL(websiteUrl);
	} catch {
		return websiteUrl;
	}
	let linkHost = '';
	try {
		linkHost = agent.linkUrl ? new URL(agent.linkUrl).host.replace(/^www\./, '') : '';
	} catch {
		/* no link */
	}
	const host = u.host.replace(/^www\./, '');
	if (host !== linkHost && !/koolbuy/i.test(host)) return websiteUrl;
	u.searchParams.set('ref', agent.code);
	if (agent.name) u.searchParams.set('agent_name', agent.name);
	// Opened from the CRM: the marketplace asks the agent to authenticate with their CRM login.
	u.searchParams.set('as', 'agent');
	// The offers (Stock & Own, Stock Now, Full Package, Flex and Own) first; choosing one leads to the interest form.
	if (!u.hash && (u.pathname === '/' || u.pathname.startsWith('/agent'))) u.hash = 'offers';
	return u.toString();
};

/**
 * "Interested in": ticking a product that has a website (Lists, Super Admin)
 * also opens the site in a new tab (the marketplace with the agent's ID and
 * name); the tick stays and is saved with the report. Unticking opens nothing.
 */
export const openProductSite = (product: { websiteUrl?: string | null }, ticking: boolean, agent?: SiteAgent | null) => {
	if (!ticking || !product.websiteUrl) return;
	const url = productSiteUrl(product.websiteUrl, agent);
	if (url === product.websiteUrl || !agent?.ssoToken) {
		void Linking.openURL(url);
		return;
	}
	openWithSignIn(url, agent.ssoToken);
};

/**
 * Opens a marketplace link with a fresh sign-in token (…&sso=TOKEN), so the
 * agent lands signed in; without a token it still opens, and the marketplace
 * asks for the CRM password. (Mobile: in the phone browser.)
 */
export const openWithSignIn = (url: string, ssoToken: () => Promise<string | null>) => {
	ssoToken()
		.then((token) => {
			const u = new URL(url);
			if (token) u.searchParams.set("sso", token);
			void Linking.openURL(u.toString());
		})
		.catch(() => void Linking.openURL(url));
};
