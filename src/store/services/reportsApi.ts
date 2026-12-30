import { baseApi } from './baseApi';
import { apiBaseUrl } from '@/utils/apiBase';

// Reports (API: /api/v1/reports, TODO T7.1, T7.5): target vs actual roll-ups
// and the BI team's exports. Exports download as files (see downloadExport).

export type RollupGroup = 'agent' | 'business_unit' | 'region' | 'position' | 'manager';
export type ReportMetric = 'ENGAGEMENTS' | 'CALLS' | 'LEADS' | 'PROSPECTS' | 'CONVERSIONS' | 'SALES_VALUE';
export type ExportDataset = 'performance' | 'activities' | 'customers' | 'coaching' | 'meetings' | 'staff' | 'all';

export interface RollupLine {
	target: number | null;
	actual: number;
	/** What people WITH a target did: variance and percent use this (like for like). Null without a target. */
	matched?: number | null;
	variance: number | null;
	percent: number | null;
}

/** One day type for a Merchandiser or Ambassador: field days (visits) or store days (store-day entries). */
export interface RollupDayPart {
	/** Days of this type on their schedule in the range. */
	scheduled: number;
	/** Of those, the days the matching activity was logged. */
	active: number;
	/** active / scheduled, as a %. */
	compliance: number | null;
	/** Customers engaged this way in the range. */
	engagements: number;
	/** This day type's daily target times its scheduled days. */
	target: number | null;
	percent: number | null;
}

export type DayPart = 'field' | 'store';

export interface RollupRow {
	key: string;
	label: string;
	code: string | null;
	position?: string;
	businessUnit?: string | null;
	agents: number;
	/** Working days on approved leave in the range: those days carry no target. */
	leaveDays?: number;
	quantity: Record<ReportMetric, RollupLine>;
	quality: {
		verifiedRate: number | null;
		connectRate: number | null;
		avgCoachingScore: number | null;
		coachingSessions: number;
		overdueFollowUps: number;
	};
	/** Merchandisers and Ambassadors only (null for everyone else). */
	days?: Record<DayPart, RollupDayPart> | null;
}

export interface Rollup {
	from: string;
	to: string;
	groupBy: RollupGroup;
	period: 'daily' | 'weekly' | 'monthly' | null;
	metrics: { metric: ReportMetric; label: string }[];
	data: RollupRow[];
}

export interface RollupArgs {
	from: string;
	to: string;
	groupBy: RollupGroup;
	regionId?: string;
	businessUnitId?: string;
	position?: string;
	managerId?: string;
	staffId?: string;
}

const qs = (args: Record<string, string | undefined>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v) p.set(k, v);
	const s = p.toString();
	return s ? `?${s}` : '';
};

export const reportsApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getRollup: builder.query<Rollup, RollupArgs>({
			query: (args) => `api/v1/reports/rollup${qs({ ...args })}`,
			providesTags: [{ type: 'Activities', id: 'LIST' }],
		}),
	}),
});

export const { useGetRollupQuery } = reportsApi;

/**
 * Download an export as a file. The API needs the bearer token, so this
 * fetches the file and saves it rather than linking to it. Throws an Error
 * with the API's message on failure.
 */
export async function downloadExport(
	token: string | null | undefined,
	args: { dataset: ExportDataset; format: 'xlsx' | 'csv'; from: string; to: string },
): Promise<string> {
	const res = await fetch(`${apiBaseUrl()}/api/v1/reports/export${qs(args)}`, {
		headers: token ? { Authorization: `Bearer ${token}` } : {},
	});
	if (!res.ok) {
		let message = "Couldn't create the file.";
		try {
			const body = await res.json();
			message = body?.message || body?.error || message;
		} catch {
			/* not JSON */
		}
		throw new Error(message);
	}
	const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `koolboks-${args.dataset}.${args.format}`;
	const url = URL.createObjectURL(await res.blob());
	const a = document.createElement('a');
	a.href = url;
	a.download = name;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
	return name;
}
