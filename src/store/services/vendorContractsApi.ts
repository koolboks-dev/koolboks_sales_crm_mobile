import { baseApi } from './baseApi';

// Vendor & Supplier Contracts (API: /api/v1/vendor-contracts). "Vendor
// Contracts": View sees the contracts and the signed copies; Edit changes the
// drafts, attaches a PDF and publishes. Sellers sign on the marketplace at the
// last step of onboarding; their signatures come back here.

export type ContractKind = 'vendor' | 'supplier';
export interface ContractClause {
	heading: string;
	text: string;
}
export interface Contract {
	id: string;
	kind: ContractKind;
	version: number;
	title: string;
	intro: string;
	sections: ContractClause[];
	status: 'draft' | 'published' | 'retired';
	hasFile: boolean;
	fileName: string | null;
	updatedByName: string | null;
	publishedAt: string | null;
	publishedByName: string | null;
	updatedAt: string;
}
export interface ContractVersion {
	version: number;
	status: 'published' | 'retired';
	publishedAt: string | null;
	publishedByName: string | null;
	signed: number;
}
export type ContractsOverview = Record<ContractKind, { draft: Contract; current: Contract | null; versions: ContractVersion[] }>;
export interface SignedContract {
	id: string;
	kind: ContractKind;
	version: number;
	title: string;
	marketplaceUserId: string;
	businessName: string | null;
	sellerRole: string | null;
	signerName: string;
	signerTitle: string | null;
	email: string | null;
	phone: string | null;
	address: string | null;
	signedAt: string;
}
export interface SignedContractDetail extends SignedContract {
	content: { title: string; intro: string; sections: ContractClause[]; version: number; hasFile?: boolean };
	signatureImage: string;
	ip: string | null;
	userAgent: string | null;
}

const BASE = '/api/v1/vendor-contracts';
const TAG = 'VendorContracts' as const;

export const vendorContractsApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		getVendorContracts: build.query<{ data: ContractsOverview }, void>({
			query: () => BASE,
			providesTags: [{ type: TAG, id: 'ALL' }],
		}),
		saveContractDraft: build.mutation<{ data: Contract }, { kind: ContractKind; title: string; intro: string; sections: ContractClause[] }>({
			query: ({ kind, ...body }) => ({ url: `${BASE}/${kind}/draft`, method: 'PUT', body }),
			invalidatesTags: [{ type: TAG, id: 'ALL' }],
		}),
		resetContractDraft: build.mutation<{ data: Contract }, ContractKind>({
			query: (kind) => ({ url: `${BASE}/${kind}/draft/reset`, method: 'POST' }),
			invalidatesTags: [{ type: TAG, id: 'ALL' }],
		}),
		attachContractFile: build.mutation<{ data: Contract }, { kind: ContractKind; form: FormData }>({
			query: ({ kind, form }) => ({ url: `${BASE}/${kind}/draft/file`, method: 'POST', body: form }),
			invalidatesTags: [{ type: TAG, id: 'ALL' }],
		}),
		removeContractFile: build.mutation<{ data: Contract }, ContractKind>({
			query: (kind) => ({ url: `${BASE}/${kind}/draft/file`, method: 'DELETE' }),
			invalidatesTags: [{ type: TAG, id: 'ALL' }],
		}),
		publishContract: build.mutation<{ data: Contract }, ContractKind>({
			query: (kind) => ({ url: `${BASE}/${kind}/publish`, method: 'POST' }),
			invalidatesTags: [{ type: TAG, id: 'ALL' }],
		}),
		getContractFileLink: build.mutation<{ data: { url: string } }, { kind: ContractKind; version: number }>({
			query: ({ kind, version }) => `${BASE}/${kind}/${version}/file`,
		}),
		getSignedContracts: build.query<{ items: SignedContract[]; total: number; page: number; perPage: number }, { kind?: ContractKind; q?: string; page?: number }>({
			query: (params) => ({ url: `${BASE}/signed`, params }),
			providesTags: [{ type: TAG, id: 'SIGNED' }],
		}),
		getSignedContract: build.query<{ data: SignedContractDetail }, string>({
			query: (id) => `${BASE}/signed/${encodeURIComponent(id)}`,
		}),
	}),
});

export const {
	useGetVendorContractsQuery,
	useSaveContractDraftMutation,
	useResetContractDraftMutation,
	useAttachContractFileMutation,
	useRemoveContractFileMutation,
	usePublishContractMutation,
	useGetContractFileLinkMutation,
	useGetSignedContractsQuery,
	useGetSignedContractQuery,
} = vendorContractsApi;
