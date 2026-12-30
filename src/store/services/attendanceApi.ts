import { baseApi } from './baseApi';

export interface AttendanceRoster {
  department: string;
  /** Team member ids left out of this department's attendance. */
  untracked: string[];
}

export interface AttendanceRecord {
  id: string;
  companyId: string;
  userId: string;
  date: string;
  checkInTime: string;
  photoUrl: string;
  lat?: number | null;
  lng?: number | null;
  address?: string | null;
  notes?: string | null;
  status: 'present' | 'late' | 'excused' | 'clocked_out';
  clockOutTime?: string | null;
  autoClockedOut?: boolean;
  /** Where they clocked out (they clock out themselves; null when clocked out automatically). */
  clockOutLat?: number | null;
  clockOutLng?: number | null;
  clockOutAddress?: string | null;
  clockOutNotes?: string | null;
  /** Metres moved between clock-in and clock-out (live location). */
  distanceM?: number | null;
  isClockedOut?: boolean;
  /** Minutes after the clock-in time; null when on time. */
  minutesLate?: number | null;
  isLate?: boolean;
  /** Minutes before the start; null when not early. */
  minutesEarly?: number | null;
  /** The shift it was judged against (null: the company clock-in time). */
  shiftName?: string | null;
  /** Only on the clock-in response: what to tell the person if they were late. */
  lateMessage?: string | null;
  /** Only on the clock-in response: early, on time, late, or a day off (not judged). */
  timing?: 'early' | 'on_time' | 'late' | 'off_day';
  timingMessage?: string;
  createdAt: string;
  updatedAt: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  userAvatar?: string;
  position?: string;
  positionLabel?: string;
  regionId?: string;
  businessUnitId?: string;
  businessUnitName?: string;
  regionName?: string;
}

/** The shift someone is on, for the clock-in bar: this run's start and end (null when clock-in isn't open). */
export interface TodayShift {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  start: string | null;
  end: string | null;
  open: boolean;
}

/** Someone in the team who hasn't checked in on the day. */
export interface AttendancePerson {
  userId: string;
  userName: string;
  userEmail?: string | null;
  userPhone?: string | null;
  position?: string;
  positionLabel?: string;
  regionId?: string | null;
  businessUnitId?: string | null;
  regionName?: string | null;
  businessUnitName?: string | null;
}

/** Someone on approved leave that day (not counted as not checked in). */
export interface AttendanceOnLeave extends AttendancePerson {
  leave: { type: string; color: string; until: string };
}

export interface AttendanceListParams {
  date?: string;
  userId?: string;
  regionId?: string;
  businessUnitId?: string;
  search?: string;
  /** SALES | AFTER_SALES: only that department's people (each department has its own attendance). */
  department?: string;
}

export interface AttendanceStats {
  date: string;
  totalStaff: number;
  checkedIn: number;
  notCheckedIn: number;
  rate: number;
  /** On approved leave that day (left out of the other counts). */
  onLeave?: number;
}

export interface CheckinInput {
  photoUrl: string;
  lat?: number | null;
  lng?: number | null;
  address?: string | null;
  notes?: string | null;
  status?: 'present' | 'late' | 'excused';
  date?: string;
}

// 'Attendance' is refreshed live: the API sends attendance:changed to the
// company when someone clocks in or out (RealTimeUpdates invalidates it).
export const attendanceApi = baseApi.enhanceEndpoints({ addTagTypes: ['Attendance'] }).injectEndpoints({
  endpoints: (builder) => ({
    getTodayAttendance: builder.query<{ data: { hasCheckedIn: boolean; isClockedOut?: boolean; date: string; checkin: AttendanceRecord | null; shift?: TodayShift | null } }, string | void>({
      query: (date) => ({
        url: '/api/v1/attendance/today',
        params: date ? { date } : {},
      }),
      providesTags: ['Staff', 'User', 'Attendance'],
    }),

    getAttendanceStats: builder.query<{ data: AttendanceStats }, string | void>({
      query: (date) => ({
        url: '/api/v1/attendance/stats',
        params: date ? { date } : {},
      }),
      providesTags: ['Staff', 'Attendance'],
    }),

    /** The signed-in person's own clock-ins (My attendance). */
    getMyAttendance: builder.query<{ data: AttendanceRecord[] }, number | void>({
      query: (days) => ({ url: '/api/v1/attendance/mine', params: { days: days ?? 30 } }),
      providesTags: ['Attendance'],
    }),

    listAttendance: builder.query<
      { data: AttendanceRecord[]; notCheckedIn: AttendancePerson[]; onLeave?: AttendanceOnLeave[]; stats: AttendanceStats; total: number; date: string },
      AttendanceListParams | void
    >({
      query: (params) => ({
        url: '/api/v1/attendance',
        params: params || {},
      }),
      providesTags: ['Staff', 'Attendance'],
    }),

    /** Late clock-ins in the caller's team from `from` to `to` (up to 92 days), newest day first. */
    listLateAttendance: builder.query<
      { data: AttendanceRecord[]; total: number; from: string; to: string },
      { from: string; to: string; regionId?: string; businessUnitId?: string; department?: string }
    >({
      query: (params) => ({ url: '/api/v1/attendance/late', params }),
      providesTags: ['Staff', 'Attendance'],
    }),

    checkInAttendance: builder.mutation<{ data: AttendanceRecord }, CheckinInput>({
      query: (body) => ({
        url: '/api/v1/attendance/check-in',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Staff', 'User'],
    }),

    /** End the workday: clock out now, with where they are. */
    clockOutAttendance: builder.mutation<{ data: AttendanceRecord }, { lat?: number | null; lng?: number | null; address?: string | null; notes?: string | null }>({
      query: (body) => ({ url: '/api/v1/attendance/clock-out', method: 'POST', body }),
      invalidatesTags: ['Staff', 'User', 'Attendance'],
    }),

    /** Who a department counts in its attendance (Team Members → Attendance). */
    getAttendanceRoster: builder.query<{ data: AttendanceRoster }, string>({
      query: (department) => `/api/v1/attendance/roster?department=${encodeURIComponent(department)}`,
      providesTags: ['Attendance'],
    }),

    /** Tick people in or out of a department's attendance. */
    setAttendanceTracked: builder.mutation<{ data: AttendanceRoster }, { department: string; memberIds: string[]; tracked: boolean }>({
      query: (body) => ({ url: '/api/v1/attendance/roster', method: 'PUT', body }),
      invalidatesTags: ['Attendance'],
    }),

    /** Positions while clocked in (live tracking). Sent quietly: nothing refetches. */
    sendAttendanceLocation: builder.mutation<{ saved: number }, { points: { lat: number; lng: number; accuracy?: number | null; speed?: number | null; heading?: number | null; at: string }[] }>({
      query: (body) => ({ url: '/api/v1/attendance/location', method: 'POST', body }),
    }),

    uploadAttendancePhoto: builder.mutation<{ data: { url: string; name: string; size: number } }, FormData>({
      query: (formData) => ({
        url: '/api/v1/attendance/upload-photo',
        method: 'POST',
        body: formData,
      }),
    }),

    updateAttendancePhoto: builder.mutation<
      { data: AttendanceRecord },
      { id: string; photoUrl: string | null }
    >({
      query: ({ id, photoUrl }) => ({
        url: `/api/v1/attendance/${id}/photo`,
        method: 'PATCH',
        body: { photoUrl },
      }),
      invalidatesTags: ['Staff', 'User'],
    }),

    deleteAttendancePhoto: builder.mutation<{ data: AttendanceRecord }, { id: string }>({
      query: ({ id }) => ({
        url: `/api/v1/attendance/${id}/photo`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Staff', 'User'],
    }),
  }),
});

export const {
  useGetTodayAttendanceQuery,
  useGetAttendanceStatsQuery,
  useListAttendanceQuery,
  useListLateAttendanceQuery,
  useGetMyAttendanceQuery,
  useCheckInAttendanceMutation,
  useClockOutAttendanceMutation,
  useSendAttendanceLocationMutation,
  useGetAttendanceRosterQuery,
  useSetAttendanceTrackedMutation,
  useUploadAttendancePhotoMutation,
  useUpdateAttendancePhotoMutation,
  useDeleteAttendancePhotoMutation,
} = attendanceApi;
