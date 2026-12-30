import { baseApi } from './baseApi';
import { apiBaseUrl } from '@/utils/apiBase';

// Sales Resources (API: /api/v1/sales-resources): approved materials people
// open or download while selling. Files are private: the API hands out links
// that work for a few minutes (getResourceLink), never permanent ones.

export type ResourceStatus = 'draft' | 'published' | 'archived';

export interface ResourceCategory {
	id: string;
	name: string;
	isActive: boolean;
	sortOrder: number;
	resources: number;
	/** How many documents it may hold; null = any number. At 1 (e.g. Order Safe), uploading replaces `document`'s file. */
	maxDocuments: number | null;
	/** How many it holds now (drafts included, archived not). */
	documents: number;
	/** A one-document category's document, when it has one. */
	document: { id: string; title: string } | null;
}

export interface ResourceFile {
	versionId: string;
	version: number;
	fileName: string;
	mimeType: string;
	/** PDF, Image, PowerPoint, Excel, Word, CSV… */
	type: string;
	sizeBytes: number;
	/** What the page can show itself; null = download to open. */
	preview: 'pdf' | 'image' | null;
	uploadedAt: string;
}

export interface Person {
	id: string;
	name: string;
}

export interface SalesResource {
	id: string;
	title: string;
	description: string | null;
	status: ResourceStatus;
	category: { id: string; name: string } | null;
	file: ResourceFile | null;
	versions: number;
	createdBy: Person | null;
	updatedBy: Person | null;
	createdAt: string;
	updatedAt: string;
	archivedAt: string | null;
}

export interface ResourceVersion {
	id: string;
	version: number;
	fileName: string;
	type: string;
	sizeBytes: number;
	note: string | null;
	current: boolean;
	uploadedBy: Person | null;
	uploadedAt: string;
}

export interface SalesResourceDetails extends SalesResource {
	/** Managers only. */
	history?: ResourceVersion[];
}

export interface ResourceList {
	data: SalesResource[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
	/** May upload, edit, archive and see drafts (Sales Resources → Edit). */
	canManage: boolean;
}

export interface ResourceLink {
	url: string;
	expiresIn: number;
	absolute: boolean;
	fileName: string;
	mimeType: string;
	preview: 'pdf' | 'image' | null;
}

export interface ResourceFilters {
	search?: string;
	categoryId?: string;
	status?: ResourceStatus | 'all';
	page?: number;
	limit?: number;
}

const qs = (f: object) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

/** A link from the API as something the browser can open. */
export const resolveLink = (l: Pick<ResourceLink, 'url' | 'absolute'>) => (l.absolute ? l.url : `${apiBaseUrl().replace(/\/+$/, '')}/${l.url}`);

const TAG = 'SalesResources' as const;

export const salesResourcesApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (builder) => ({
		getResourceCategories: builder.query<{ data: ResourceCategory[] }, { includeInactive?: boolean } | void>({
			query: (f) => `api/v1/sales-resources/categories${qs(f ?? {})}`,
			providesTags: [{ type: TAG, id: 'CATEGORIES' }],
		}),
		createResourceCategory: builder.mutation<{ data: ResourceCategory }, { name: string; maxDocuments?: number | null }>({
			query: (body) => ({ url: 'api/v1/sales-resources/categories', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateResourceCategory: builder.mutation<{ data: ResourceCategory }, { id: string; name?: string; isActive?: boolean; sortOrder?: number; maxDocuments?: number | null }>({
			query: ({ id, ...body }) => ({ url: `api/v1/sales-resources/categories/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		getResources: builder.query<ResourceList, ResourceFilters>({
			query: (f) => `api/v1/sales-resources${qs(f)}`,
			providesTags: [TAG],
		}),
		getResource: builder.query<{ data: SalesResourceDetails }, string>({
			query: (id) => `api/v1/sales-resources/${id}`,
			providesTags: (_r, _e, id) => [TAG, { type: TAG, id }],
		}),
		/** A fresh link each time (they expire), so never cached. */
		getResourceLink: builder.mutation<{ data: ResourceLink }, { id: string; download?: boolean; versionId?: string }>({
			query: ({ id, ...f }) => ({ url: `api/v1/sales-resources/${id}/link${qs(f)}`, method: 'GET' }),
		}),
		/** One file (with `title`) or several (`titles`, one per file); each becomes its own resource. */
		createResource: builder.mutation<
			{ data: SalesResourceDetails; items: SalesResourceDetails[] },
			{ files: File[]; title?: string; titles?: string[]; description?: string; categoryId?: string; status?: 'draft' | 'published' }
		>({
			query: ({ files, titles, ...fields }) => {
				const body = new FormData();
				for (const f of files) body.append('file', f);
				if (titles) body.append('titles', JSON.stringify(titles));
				for (const [k, v] of Object.entries(fields)) if (v !== undefined) body.append(k, String(v));
				return { url: 'api/v1/sales-resources', method: 'POST', body };
			},
			invalidatesTags: [TAG],
		}),
		replaceResourceFile: builder.mutation<{ data: SalesResourceDetails }, { id: string; file: File; note?: string }>({
			query: ({ id, file, note }) => {
				const body = new FormData();
				body.append('file', file);
				if (note) body.append('note', note);
				return { url: `api/v1/sales-resources/${id}/versions`, method: 'POST', body };
			},
			invalidatesTags: [TAG],
		}),
		updateResource: builder.mutation<
			{ data: SalesResourceDetails },
			{ id: string; title?: string; description?: string | null; categoryId?: string | null; status?: ResourceStatus }
		>({
			query: ({ id, ...body }) => ({ url: `api/v1/sales-resources/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		deleteResource: builder.mutation<unknown, string>({
			query: (id) => ({ url: `api/v1/sales-resources/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const {
	useGetResourceCategoriesQuery,
	useCreateResourceCategoryMutation,
	useUpdateResourceCategoryMutation,
	useGetResourcesQuery,
	useGetResourceQuery,
	useGetResourceLinkMutation,
	useCreateResourceMutation,
	useReplaceResourceFileMutation,
	useUpdateResourceMutation,
	useDeleteResourceMutation,
} = salesResourcesApi;

/** "2.4 MB", "820 KB". */
export const fileSize = (bytes: number) =>
	bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** The extensions the upload accepts (the API checks the contents too). */
/** The limits a category can be given (Categories); '' = any number. */
export const DOCUMENT_LIMITS = [1, 2, 3, 5, 10, 20];
export const limitLabel = (max: number | null) => (!max ? 'Any number' : max === 1 ? 'One document' : `Up to ${max}`);

/** Files one upload may carry. */
export const MAX_UPLOAD_FILES = 20;

/** A title from a file name: "koolboks_pricing-nov.pdf" → "koolboks pricing nov". */
export const titleFromFile = (name: string) => name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();

export const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.pptx,.ppt,.xlsx,.xls,.docx,.doc,.csv,.txt';
