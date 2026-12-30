import { baseApi } from './baseApi';
import type { MarketplacePlan, MarketplaceOrder, WeekPayments } from './marketplaceApi';

// KoolSpace Customers (the customer dashboard): /api/v1/koolspace-customers
// (src/modules/koolspaceCustomers). Every KoolSpace (marketplace) customer:
// repayments and a 1-5 rating, freezer door openings, location, KYC, agreements.

const TAG = 'KoolspaceCustomers' as const;

export interface KsCustomerRow {
	id: string;
	name: string;
	businessName: string | null;
	phone: string | null;
	email: string | null;
	referredAt: string | null;
	agent: { id: string | null; name: string | null; code: string | null };
	freezer: string | null;
	weeklyTarget: number | null;
	weeksDone: number | null;
	weeksLeft: number | null;
	owing: number;
	repaymentRate: number | null;
	rating: number | null;
	freezers: number;
	doorOpenings7d: number;
	agreements: number;
	dealCode: string | null;
	lastEvent: string | null;
	lastEventAt: string | null;
}

export interface KsTotals {
	customers: number;
	rated: number;
	averageRating: number | null;
	onTrack: number;
	atRisk: number;
	owing: number;
	byRating: { rating: number; customers: number }[];
}

export interface KsFreezer {
	id: string;
	serial: string;
	model: string | null;
	lat: number | null;
	lng: number | null;
	accuracyM: number | null;
	address: string | null;
	batteryPercent: number | null;
	tempC: number | null;
	lastSeenAt: string | null;
	locatedAt: string | null;
	linkedByName: string | null;
}

export interface KsDoor {
	days: number;
	openings: number;
	avgSecs: number | null;
	lastOpenedAt: string | null;
	today: number;
	longOpenings: number;
	perDayAvg: number;
	byDay: { day: string; openings: number; avgSecs: number | null }[];
	byHour: { hour: number; openings: number }[];
	events: { id: string; serial: string; openedAt: string; closedAt: string | null; durationSecs: number | null }[];
}

export interface KsDeal {
	id: string;
	code: string;
	orderType: string;
	status: string;
	stage: string;
	customerName: string;
	businessName: string | null;
	phone: string;
	email: string | null;
	address: string | null;
	region: string | null;
	freezerModel: string | null;
	package: string | null;
	angazaId: string | null;
	creditDecision: 'approved' | 'rejected' | null;
	affordabilityNote: string | null;
	otherLoansNote: string | null;
	openedAt: string;
	registeredAt: string | null;
	agentName: string | null;
}

export interface KsAgreement {
	id: string;
	title: string;
	fileName: string;
	fileSize: number | null;
	signedAt: string | null;
	signedByName: string | null;
	source: 'upload' | 'marketplace';
	uploadedByName: string | null;
	createdAt: string;
}

export interface KsCustomer {
	customer: { id: string; name: string; businessName: string | null; phone: string | null; email: string | null; address: string | null; joinedAt: string | null; referredAt: string | null; agent: { id: string | null; name: string | null; code: string | null } };
	live: boolean;
	notice: string | null;
	repayments: {
		rate: number | null;
		rating: number | null;
		ratingWord: string | null;
		weeksMet: number;
		weeksMissed: number;
		weeksDue: number;
		financing: { has_credit: boolean; credit_limit: number; owing: number; access: string; blocked?: boolean } | null;
		owing: number;
		plans: MarketplacePlan[];
		summary: Record<string, unknown>;
		recorded: WeekPayments | null;
		orders: MarketplaceOrder[];
	};
	freezers: KsFreezer[];
	door: KsDoor;
	location: { source: 'device' | 'address'; lat: number | null; lng: number | null; accuracyM?: number | null; at?: string | null; serial?: string; address: string | null } | null;
	kyc: { deals: KsDeal[]; latest: KsDeal | null };
	agreements: KsAgreement[];
	activity: { event: string; payload: Record<string, unknown>; received_at: string }[];
}

export interface KsBrief {
	id: string;
	name: string;
	businessName: string | null;
	rating: number | null;
	repaymentRate: number | null;
	owing: number;
	freezer: string | null;
	agentName: string | null;
	referredAt: string | null;
}

export interface KsDashboard {
	days: number;
	totals: {
		customers: number;
		rated: number;
		averageRating: number | null;
		averageRepaymentRate: number | null;
		onTrack: number;
		atRisk: number;
		owing: number;
		newNow: number;
		newBefore: number;
		freezers: number;
		freezersOnline: number;
		withAgreement: number;
		doorOpenings: number;
		doorBefore: number;
		longOpenings: number;
	};
	byRating: { rating: number; customers: number }[];
	byMonth: { month: string; customers: number }[];
	doorByDay: { day: string; openings: number; longOpenings: number }[];
	agents: { id: string | null; name: string; customers: number; owing: number; averageRating: number | null }[];
	atRisk: KsBrief[];
	owingMost: KsBrief[];
	newest: KsBrief[];
}

export interface KsListArgs {
	search?: string;
	rating?: string;
	sort?: 'newest' | 'rating' | 'owing' | 'name';
	page?: number;
	limit?: number;
}

export const koolspaceCustomersApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		getKsCustomers: build.query<{ data: KsCustomerRow[]; meta: { total: number; page: number; limit: number }; totals: KsTotals }, KsListArgs>({
			query: (params) => ({ url: '/api/v1/koolspace-customers', params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')) }),
			providesTags: [TAG],
		}),
		getKsCustomersDashboard: build.query<{ data: KsDashboard }, number>({
			query: (days) => ({ url: '/api/v1/koolspace-customers/dashboard', params: { days } }),
			providesTags: [TAG],
		}),
		getKsCustomer: build.query<{ data: KsCustomer }, string>({
			query: (id) => ({ url: `/api/v1/koolspace-customers/${encodeURIComponent(id)}` }),
			providesTags: (_r, _e, id) => [{ type: TAG, id }],
		}),
		getKsDoor: build.query<{ data: KsDoor }, { id: string; days: number }>({
			query: ({ id, days }) => ({ url: `/api/v1/koolspace-customers/${encodeURIComponent(id)}/door`, params: { days } }),
			providesTags: (_r, _e, { id }) => [{ type: TAG, id }],
		}),
		linkKsFreezer: build.mutation<{ data: KsFreezer }, { id: string; serial: string; model?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/koolspace-customers/${encodeURIComponent(id)}/freezers`, method: 'POST', body }),
			invalidatesTags: (_r, _e, { id }) => [TAG, { type: TAG, id }],
		}),
		unlinkKsFreezer: build.mutation<{ data: { removed: boolean } }, { id: string; freezerId: string }>({
			query: ({ id, freezerId }) => ({ url: `/api/v1/koolspace-customers/${encodeURIComponent(id)}/freezers/${freezerId}`, method: 'DELETE' }),
			invalidatesTags: (_r, _e, { id }) => [TAG, { type: TAG, id }],
		}),
		addKsAgreement: build.mutation<{ data: KsAgreement }, { id: string; form: FormData }>({
			query: ({ id, form }) => ({ url: `/api/v1/koolspace-customers/${encodeURIComponent(id)}/agreements`, method: 'POST', body: form }),
			invalidatesTags: (_r, _e, { id }) => [TAG, { type: TAG, id }],
		}),
		getKsAgreementLink: build.mutation<{ data: { url: string } }, { agreementId: string; download?: boolean }>({
			query: ({ agreementId, download }) => ({ url: `/api/v1/koolspace-customers/agreements/${agreementId}/link`, params: download ? { download: 'true' } : undefined }),
		}),
	}),
});

export const { useGetKsCustomersQuery, useGetKsCustomersDashboardQuery, useGetKsCustomerQuery, useGetKsDoorQuery, useLinkKsFreezerMutation, useUnlinkKsFreezerMutation, useAddKsAgreementMutation, useGetKsAgreementLinkMutation } = koolspaceCustomersApi;
