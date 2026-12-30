import { baseApi } from './baseApi';

// Work shifts (/api/v1/shifts). People on a shift clock in against it (early,
// on time or late from its start; a night shift belongs to the day it
// started) and are clocked out at its end; everyone else keeps the company
// clock-in time (Field work → Clock-in time).

const TAG = 'Shifts' as const;

export interface Shift {
	id: string;
	name: string;
	/** HH:MM, Lagos time. */
	startTime: string;
	endTime: string;
	/** Ends the next day (end at or before start). */
	overnight: boolean;
	graceMinutes: number;
	/** How early clock-in opens before the start. */
	opensBeforeMinutes: number;
	/** Weekdays it runs, 0 = Sunday … 6 = Saturday. */
	days: number[];
	daysLabel: string;
	isActive: boolean;
	memberCount?: number;
	updatedAt: string;
}

export interface ShiftInput {
	name: string;
	startTime: string;
	endTime: string;
	graceMinutes: number;
	opensBeforeMinutes: number;
	days: number[];
}

export interface ShiftPerson {
	id: string;
	name: string;
	email: string | null;
	role: string | null;
	departments: string | null;
	shift: { id: string; name: string } | null;
}

export interface ShiftPeopleParams {
	/** A shift id, or "none" for people on no shift. */
	shiftId?: string;
	department?: string;
	search?: string;
}

export const shiftsApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		getShifts: build.query<{ data: Shift[] }, void>({
			query: () => '/api/v1/shifts',
			providesTags: [TAG],
		}),
		createShift: build.mutation<{ data: Shift }, ShiftInput>({
			query: (body) => ({ url: '/api/v1/shifts', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateShift: build.mutation<{ data: Shift }, { id: string } & Partial<ShiftInput> & { isActive?: boolean }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/shifts/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		deleteShift: build.mutation<{ data: { id: string } }, string>({
			query: (id) => ({ url: `/api/v1/shifts/${id}`, method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		getShiftPeople: build.query<{ data: ShiftPerson[] }, ShiftPeopleParams>({
			query: (params) => ({ url: '/api/v1/shifts/people', params: Object.fromEntries(Object.entries(params).filter(([, v]) => v)) }),
			providesTags: [TAG],
		}),
		assignShift: build.mutation<{ data: { changed: number } }, { ids: string[]; shiftId: string | null }>({
			query: (body) => ({ url: '/api/v1/shifts/people', method: 'PUT', body }),
			invalidatesTags: [TAG, 'Attendance' as never],
		}),
	}),
});

export const { useGetShiftsQuery, useCreateShiftMutation, useUpdateShiftMutation, useDeleteShiftMutation, useGetShiftPeopleQuery, useAssignShiftMutation } = shiftsApi;
