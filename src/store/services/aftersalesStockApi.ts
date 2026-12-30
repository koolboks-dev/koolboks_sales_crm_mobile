import { baseApi } from './baseApi';

// After Sales stock (API: /api/v1/aftersales-stock), kept on Inventory's own stock so both departments see the
// same numbers. After Sales asks Inventory for components, receives what arrived, gives them to customers
// (recording the spoilt part brought back) and sends the faulty back. Inventory receives the faulty and
// repairs (back into stock) or scraps each.

export const STOCK_PATH = 'api/v1/aftersales-stock';
export type ReturnCondition = 'faulty' | 'damaged' | 'working' | 'missing_parts';
export const CONDITION_LABEL: Record<ReturnCondition, string> = { faulty: 'Faulty', damaged: 'Damaged', working: 'Still working', missing_parts: 'Missing parts' };

export interface ShelfItem {
	item: string;
	sku: string | null;
	unit: string | null;
	/** In the After Sales store, to give customers. */
	inStore: number;
	/** Spoilt parts brought back, still with After Sales. */
	faulty: number;
	/** What Inventory's warehouse (Igando) holds. */
	inventory: number;
}

export interface CatalogueItem {
	item: string;
	sku: string | null;
	unit: string | null;
	available: number;
	inStore: number;
}

export interface StockTransfer {
	id: string;
	number: string | null;
	/** REQUESTED (asked, nothing moved), IN TRANSIT (sent), RECEIVED. */
	status: string;
	date: string | null;
	source: string | null;
	destination: string | null;
	reason: string | null;
	lines: { item: string; quantity: number; received: number | null }[];
	receivedBy: string | null;
	receivedAt: string | null;
	receiveNote: string | null;
	createdByName: string | null;
}

export interface ComponentIssue {
	id: string;
	item: string;
	serialNo: string | null;
	quantity: number;
	job: { id: string; number: string | null } | null;
	customer: { name: string; phone: string | null };
	engineer: { id: string | null; name: string | null } | null;
	issuedOn: string;
	returned: { item: string; serialNo: string | null; quantity: number; condition: ReturnCondition | null; photoUrl: string | null } | null;
	amountReceived: number | null;
	note: string | null;
	createdBy: string | null;
	createdAt: string;
}

export interface NewIssue {
	item: string;
	serialNo?: string;
	quantity: number;
	jobId?: string;
	customerName?: string;
	customerPhone?: string;
	engineerId?: string;
	issuedOn: string;
	returned?: { item: string; serialNo?: string; quantity?: number; condition: ReturnCondition; photoUrl?: string };
	amountReceived?: number;
	note?: string;
}

export interface StockJob {
	id: string;
	jobNumber: string;
	contactName: string | null;
	customerPhone: string | null;
	engineerId: string | null;
	engineerName: string | null;
}

export interface ReturnsQueue {
	incoming: StockTransfer[];
	waiting: { item: string; sku: string | null; quantity: number }[];
}

type Lines = { item: string; quantity: number }[];
type Received = { id: string; lines: { item: string; received: number }[]; note?: string };

const qs = (f: object) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

const TAG = 'AfterSalesStock' as const;

export const aftersalesStockApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (builder) => ({
		getStockShelf: builder.query<{ data: ShelfItem[] }, void>({ query: () => `${STOCK_PATH}/shelf`, providesTags: [TAG] }),
		getStockCatalogue: builder.query<{ data: CatalogueItem[] }, void>({ query: () => `${STOCK_PATH}/catalogue`, providesTags: [TAG] }),
		getStockIncoming: builder.query<{ data: StockTransfer[] }, void>({ query: () => `${STOCK_PATH}/incoming`, providesTags: [TAG] }),
		getStockPeople: builder.query<{ data: { id: string; name: string }[] }, void>({ query: () => `${STOCK_PATH}/people` }),
		getStockJobs: builder.query<{ data: StockJob[] }, string>({ query: (search) => `${STOCK_PATH}/jobs${qs({ search })}` }),
		getComponentIssues: builder.query<{ data: ComponentIssue[] }, { from?: string; to?: string; search?: string; engineerId?: string; jobId?: string }>({
			query: (f) => `${STOCK_PATH}/issues${qs(f)}`,
			providesTags: [TAG],
		}),
		requestStock: builder.mutation<{ data: StockTransfer }, { lines: Lines; reason?: string }>({
			query: (body) => ({ url: `${STOCK_PATH}/requests`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		receiveStock: builder.mutation<{ data: StockTransfer }, Received>({
			query: ({ id, ...body }) => ({ url: `${STOCK_PATH}/incoming/${id}/receive`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		giveComponent: builder.mutation<{ data: ComponentIssue }, NewIssue>({
			query: (body) => ({ url: `${STOCK_PATH}/issues`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		uploadStockPhoto: builder.mutation<{ data: { url: string } }, File>({
			query: (file) => {
				const body = new FormData();
				body.append('file', file);
				return { url: `${STOCK_PATH}/photo`, method: 'POST', body };
			},
		}),
		sendFaulty: builder.mutation<{ data: StockTransfer }, { lines: Lines; note?: string }>({
			query: (body) => ({ url: `${STOCK_PATH}/faulty/send`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		// Inventory: the faulty returns from After Sales.
		getFaultyReturns: builder.query<{ data: ReturnsQueue }, void>({ query: () => `${STOCK_PATH}/returns`, providesTags: [TAG] }),
		receiveFaulty: builder.mutation<{ data: StockTransfer }, Received>({
			query: ({ id, ...body }) => ({ url: `${STOCK_PATH}/returns/${id}/receive`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		decideFaulty: builder.mutation<
			{ data: { outcome: 'repaired' | 'scrapped'; record: { kind: string; id: string; number: string | null }; waitsForApproval?: boolean } },
			{ item: string; quantity: number; outcome: 'repaired' | 'scrapped'; note?: string }
		>({
			query: (body) => ({ url: `${STOCK_PATH}/returns/decide`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const {
	useGetStockShelfQuery,
	useGetStockCatalogueQuery,
	useGetStockIncomingQuery,
	useGetStockPeopleQuery,
	useGetStockJobsQuery,
	useGetComponentIssuesQuery,
	useRequestStockMutation,
	useReceiveStockMutation,
	useGiveComponentMutation,
	useUploadStockPhotoMutation,
	useSendFaultyMutation,
	useGetFaultyReturnsQuery,
	useReceiveFaultyMutation,
	useDecideFaultyMutation,
} = aftersalesStockApi;
