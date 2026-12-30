import { baseApi } from './baseApi';

// Field-work settings (TODO T2.3, T2.4):
//   /api/v1/app-settings     company settings: geofence radius, Angaza link, clock-in rules
//   /api/v1/work-schedules   field / store / off days for Merchandisers and Ambassadors

export type DayType = 'field' | 'store' | 'off';
export type ScheduledPosition = 'MERCHANDISER' | 'AMBASSADOR';

export interface AppSettings {
	geofenceRadiusM: number;
	geofenceRadiusOptions: number[];
	/** Where "Prospect on Angaza" opens (T4.7); null hides the button. */
	angazaUrl: string | null;
	/** When everyone should clock in, Lagos time (HH:MM). */
	clockInTime: string;
	/** Minutes after clockInTime before a clock-in counts as late. */
	clockInGraceMinutes: number;
	/** End of the workday (HH:MM): anyone still clocked in is clocked out. null = none. */
	clockOutTime: string | null;
	/** Minutes before clockInTime for the early reminder (0 = off). */
	clockInReminderLeadMinutes: number;
	clockInReminderLeadOptions: number[];
	updatedAt: string | null;
	updatedBy: string | null;
	isDefault: boolean;
}

export interface WorkSchedule {
	staff: {
		id: string;
		name: string;
		email: string | null;
		loginId: string | null;
		employeeCode: string | null;
		position: ScheduledPosition;
		positionLabel: string;
		assignedStore: string | null;
		region: { id: string; code: string; name: string } | null;
		businessUnit: { id: string; code: string; name: string } | null;
	};
	hasSchedule: boolean;
	week: { weekday: number; label: string; dayType: DayType }[];
	fieldDays: number;
	updatedAt: string | null;
}

export interface MyDay {
	date: string;
	/** 'any' for positions without field and store days */
	dayType: DayType | 'any';
	schedule: WorkSchedule | null;
}

export interface SchedulePage {
	data: WorkSchedule[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface ScheduleListArgs {
	search?: string;
	position?: ScheduledPosition;
	businessUnitId?: string;
	unscheduled?: boolean;
	page?: number;
	limit?: number;
}

const qs = (args: Record<string, string | number | boolean | undefined>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v !== undefined && v !== '' && v !== false) p.set(k, String(v));
	const s = p.toString();
	return s ? `?${s}` : '';
};

const SETTINGS_TAG = { type: 'Org' as const, id: 'APP_SETTINGS' };
const SCHEDULES_TAG = { type: 'Org' as const, id: 'WORK_SCHEDULES' };

export const fieldWorkApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getAppSettings: builder.query<{ data: AppSettings }, void>({
			query: () => 'api/v1/app-settings',
			providesTags: [SETTINGS_TAG],
		}),
		updateAppSettings: builder.mutation<{ data: AppSettings }, { geofenceRadiusM?: number; angazaUrl?: string; clockInTime?: string; clockInGraceMinutes?: number; clockOutTime?: string | null; clockInReminderLeadMinutes?: number }>({
			query: (body) => ({ url: 'api/v1/app-settings', method: 'PATCH', body }),
			invalidatesTags: [SETTINGS_TAG],
		}),
		getWorkSchedules: builder.query<SchedulePage, ScheduleListArgs | void>({
			query: (args) => `api/v1/work-schedules${qs({ limit: 50, ...(args || {}) })}`,
			providesTags: [SCHEDULES_TAG],
		}),
		getMyDay: builder.query<{ data: MyDay }, { date?: string } | void>({
			query: (args) => `api/v1/work-schedules/me${qs({ date: args?.date })}`,
			providesTags: [SCHEDULES_TAG],
		}),
		setWorkSchedule: builder.mutation<{ data: WorkSchedule }, { id: string; week: DayType[] }>({
			query: ({ id, week }) => ({ url: `api/v1/work-schedules/${id}`, method: 'PUT', body: { week } }),
			invalidatesTags: [SCHEDULES_TAG],
		}),
		clearWorkSchedule: builder.mutation<{ data: WorkSchedule }, string>({
			query: (id) => ({ url: `api/v1/work-schedules/${id}`, method: 'DELETE' }),
			invalidatesTags: [SCHEDULES_TAG],
		}),
	}),
	overrideExisting: false,
});

export const {
	useGetAppSettingsQuery,
	useUpdateAppSettingsMutation,
	useGetWorkSchedulesQuery,
	useGetMyDayQuery,
	useSetWorkScheduleMutation,
	useClearWorkScheduleMutation,
} = fieldWorkApi;
