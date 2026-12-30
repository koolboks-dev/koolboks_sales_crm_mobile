import { baseApi } from './baseApi';
import type { Book } from '@/utils/spreadsheet/model';

// Workbooks made or opened in the Excel editor (API: /api/v1/workbooks),
// shared with the team, in separate spaces: After Sales' Sheets (default) and
// KoolSpace Procurement (space "procurement").

export type WorkbookSpace = 'aftersales' | 'procurement';
const sp = (space?: WorkbookSpace) => (space && space !== 'aftersales' ? `space=${space}` : '');
const withSpace = (url: string, space?: WorkbookSpace) => (sp(space) ? `${url}${url.includes('?') ? '&' : '?'}${sp(space)}` : url);
type IdArg = string | { id: string; space?: WorkbookSpace };
const idOf = (a: IdArg) => (typeof a === 'string' ? { id: a, space: undefined } : a);

export interface WorkbookSummary {
	id: string;
	name: string;
	sizeBytes: number;
	version: number;
	sheets: number | null;
	createdBy: { id: string; name: string } | null;
	updatedBy: { id: string; name: string } | null;
	createdAt: string;
	updatedAt: string;
}

export interface Workbook extends WorkbookSummary {
	book: Book;
}

const TAG = 'Workbooks' as const;

export const workbooksApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (builder) => ({
		getWorkbooks: builder.query<{ data: WorkbookSummary[] }, { search?: string; sort?: 'recent' | 'name'; space?: WorkbookSpace } | void>({
			query: (f) => {
				const p = new URLSearchParams();
				if (f?.search) p.set('search', f.search);
				if (f?.sort) p.set('sort', f.sort);
				if (f?.space && f.space !== 'aftersales') p.set('space', f.space);
				const s = p.toString();
				return `api/v1/workbooks${s ? `?${s}` : ''}`;
			},
			providesTags: [TAG],
		}),
		getWorkbook: builder.query<{ data: Workbook }, IdArg>({
			query: (a) => withSpace(`api/v1/workbooks/${idOf(a).id}`, idOf(a).space),
			keepUnusedDataFor: 0,
		}),
		createWorkbook: builder.mutation<{ data: Workbook }, { name: string; book: Book; space?: WorkbookSpace }>({
			query: ({ space, ...body }) => ({ url: withSpace('api/v1/workbooks', space), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		saveWorkbook: builder.mutation<{ data: WorkbookSummary }, { id: string; version: number; name?: string; book?: Book; space?: WorkbookSpace }>({
			query: ({ id, space, ...body }) => ({ url: withSpace(`api/v1/workbooks/${id}`, space), method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
		deleteWorkbook: builder.mutation<{ data: { id: string } }, IdArg>({
			query: (a) => ({ url: withSpace(`api/v1/workbooks/${idOf(a).id}`, idOf(a).space), method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const { useGetWorkbooksQuery, useGetWorkbookQuery, useLazyGetWorkbookQuery, useCreateWorkbookMutation, useSaveWorkbookMutation, useDeleteWorkbookMutation } = workbooksApi;
