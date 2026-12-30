import type { AppLevel } from '@/components/features/apps/catalog';
import type { Advance, Card, CardLine, Expense, Lists, Note, Profile, Purchase, Report, Scan, Trip, Vehicle } from '@/components/features/apps/expense/model';
import { baseApi } from './baseApi';

// The Expense app (API: /api/v1/expense, expense.routes.js).

export interface ExpenseData {
	/** approver: without the app, for what was sent to them. */
	level: AppLevel | 'approver';
	me: { id: string; name: string; email: string; department: string; approver: string };
	settings: { currency: string; limit: number; mileage: Vehicle[]; lists: Lists };
	profile: Profile;
	expenses: Expense[];
	reports: Report[];
	trips: Trip[];
	advances: Advance[];
	purchases: Purchase[];
	cards: Card[];
	lines: CardLine[];
	/** Receipts that aren't expenses yet. */
	scans: Scan[];
	/** Where receipts can be emailed; '': nowhere. */
	mail: string;
	/** Those I may make expenses for, and who I'm doing it for now. */
	actFor: { id: string; name: string }[];
	acting: { id: string; name: string } | null;
}
export type ExpenseKind = 'report' | 'item' | 'trip' | 'advance' | 'purchase';
const B = '/api/v1/expense';

// Who I'm acting for (a delegate): in this tab, on everything asked and sent.
const KEY = 'expense-acting';
let acting: string | null = null;
const listeners = new Set<() => void>();
export const actingFor = () => {
	if (acting === null && typeof window !== 'undefined')
		try {
			acting = window.sessionStorage.getItem(KEY) ?? '';
		} catch {
			acting = '';
		}
	return acting ?? '';
};
export const actFor = (id: string) => {
	acting = id;
	try {
		window.sessionStorage.setItem(KEY, id);
	} catch {
		// Kept until the page closes.
	}
	listeners.forEach((l) => l());
};
export const onActing = (l: () => void) => {
	listeners.add(l);
	return () => void listeners.delete(l);
};
const url = (path: string, as = actingFor()) => `${B}${path}${as ? `?for=${encodeURIComponent(as)}` : ''}`;

export const expenseApi = baseApi.injectEndpoints({
	endpoints: (b) => ({
		getExpense: b.query<{ data: ExpenseData }, string>({ query: (as) => url('', as), providesTags: ['Expense'] }),
		getExpenseEvents: b.query<{ data: { history: Note[]; comments: Note[] } }, { kind: ExpenseKind; id: string }>({ query: ({ kind, id }) => url(`/events/${kind}/${id}`), providesTags: ['Expense'], keepUnusedDataFor: 0 }),
		/** Any change: the app's data is asked for again. */
		sendExpense: b.mutation<{ data: { id?: string; added?: number; here?: number; then?: string } }, { method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'; path: string; body?: unknown; /** For oneself, whoever is acted for. */ own?: boolean }>({
			query: ({ method, path, body, own }) => ({ url: url(path, own ? '' : undefined), method, ...(body === undefined ? {} : { body: body as Record<string, unknown> }) }),
			invalidatesTags: ['Expense'],
		}),
		addExpenseFile: b.mutation<{ data: { id: string } & Partial<Scan> }, { path: string; file: File }>({
			query: ({ path, file }) => {
				const body = new FormData();
				body.append('file', file, file.name);
				return { url: url(path), method: 'POST', body };
			},
			invalidatesTags: ['Expense'],
		}),
		getExpensePeople: b.query<{ data: { id: string; name: string }[] }, void>({ query: () => `${B}/people` }),
		/** An address in this page for an expense's receipt, or (scan/…) one that isn't an expense yet. */
		getExpenseFile: b.query<string, string>({ query: (id) => ({ url: url(id.startsWith('scan/') ? `/scans/${id.slice(5)}/file` : `/files/${id}`), responseHandler: async (r: Response) => (r.ok ? URL.createObjectURL(await r.blob()) : r.json()), cache: 'no-cache' }), keepUnusedDataFor: 0 }),
	}),
});

export const { useGetExpenseQuery, useGetExpenseEventsQuery, useSendExpenseMutation, useAddExpenseFileMutation, useGetExpensePeopleQuery, useLazyGetExpenseFileQuery } = expenseApi;
