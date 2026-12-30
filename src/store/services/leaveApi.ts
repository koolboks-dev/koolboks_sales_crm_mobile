import { baseApi } from './baseApi';

// Leave (API: /api/v1/leave). Everyone asks for their own leave; approvers see
// what waits for them (Team leave); Leave → View sees everyone's (All leave),
// Create records leave for someone, Edit approves any and sets up leave types
// and their approval flow, Delete cancels anyone's.

export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type StepKind = 'line_manager' | 'buh' | 'rsm' | 'functional_lead' | 'person';

export interface ApprovalStep {
	kind: StepKind;
	memberId?: string | null;
	memberName?: string | null;
	label?: string;
}

export interface LeaveType {
	id: string;
	name: string;
	color: string;
	/** Days a year; null = no limit. */
	daysPerYear: number | null;
	approvalSteps: ApprovalStep[];
	isActive: boolean;
	sortOrder: number;
}

/** One approver on a request: who, and what they decided. "admins" = the leave admins; "recorded" = an admin put it on. */
export interface RequestStep {
	kind: StepKind | 'admins' | 'recorded';
	approverId: string | null;
	approverName?: string | null;
	label: string;
	decision?: 'approved' | 'rejected';
	decidedBy?: string;
	decidedAt?: string;
	note?: string | null;
	current?: boolean;
}

export interface LeaveRequest {
	id: string;
	member: { id: string; name: string; position: string | null; positionLabel: string | null; businessUnit: string | null; region: string | null };
	type: { id: string; name: string; color: string };
	startDate: string;
	endDate: string;
	/** Working days. */
	days: number;
	reason: string | null;
	status: LeaveStatus;
	steps: RequestStep[];
	currentStep: number;
	recordedBy: { id: string; name: string } | null;
	decidedAt: string | null;
	createdAt: string;
}

export interface WeekBefore {
	from: string;
	to: string;
	visits: number;
	calls: number;
	sales: number;
	leads: number;
	prospects: number;
	collected: number;
	payments: number;
	daysClockedIn: number;
}

export interface LeaveDetails extends LeaveRequest {
	person: { email: string | null; phone: string | null; manager: string | null };
	weekBefore: WeekBefore | null;
}

export interface Balance {
	type: LeaveType;
	year: number;
	allowed: number | null;
	used: number;
	pending: number;
	left: number | null;
}

export interface LeaveAccess {
	view: boolean;
	create: boolean;
	edit: boolean;
	delete: boolean;
	/** A staff member (not the company's HQ account): has their own leave. */
	self?: boolean;
	approver: boolean;
}

export interface ApplyInput {
	leaveTypeId: string;
	startDate: string;
	endDate: string;
	reason?: string;
}

export interface TypeInput {
	name?: string;
	color?: string;
	daysPerYear?: number | null;
	approvalSteps?: { kind: StepKind; memberId?: string }[];
	isActive?: boolean;
}

const TAG = { type: 'Org' as const, id: 'LEAVE' };
// Leave shows on the calendar and in attendance too.
const ALSO = [TAG, { type: 'Org' as const, id: 'CALENDAR' }, 'Attendance' as const];

const qs = (args: Record<string, string | undefined>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) if (v) p.set(k, v);
	const s = p.toString();
	return s ? `?${s}` : '';
};

export const leaveApi = baseApi.enhanceEndpoints({ addTagTypes: ['Attendance'] }).injectEndpoints({
	endpoints: (builder) => ({
		getLeaveAccess: builder.query<{ data: LeaveAccess }, void>({
			query: () => 'api/v1/leave/access',
			providesTags: [TAG],
		}),
		getLeaveTypes: builder.query<{ data: LeaveType[] }, { all?: boolean } | void>({
			query: (args) => `api/v1/leave/types${args?.all ? '?all=true' : ''}`,
			providesTags: [TAG],
		}),
		addLeaveType: builder.mutation<{ data: LeaveType }, TypeInput & { name: string }>({
			query: (body) => ({ url: 'api/v1/leave/types', method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateLeaveType: builder.mutation<{ data: LeaveType }, TypeInput & { id: string }>({
			query: ({ id, ...body }) => ({ url: `api/v1/leave/types/${id}`, method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		getMyLeave: builder.query<{ data: { requests: LeaveRequest[]; balances: Balance[] } }, void>({
			query: () => 'api/v1/leave/mine',
			providesTags: [TAG],
		}),
		applyForLeave: builder.mutation<{ data: LeaveRequest }, ApplyInput>({
			query: (body) => ({ url: 'api/v1/leave', method: 'POST', body }),
			invalidatesTags: ALSO,
		}),
		recordLeave: builder.mutation<{ data: LeaveRequest }, ApplyInput & { memberId: string }>({
			query: (body) => ({ url: 'api/v1/leave/record', method: 'POST', body }),
			invalidatesTags: ALSO,
		}),
		getTeamLeave: builder.query<{ data: { waiting: LeaveRequest[]; decided: LeaveRequest[] } }, void>({
			query: () => 'api/v1/leave/team',
			providesTags: [TAG],
		}),
		getAllLeave: builder.query<{ data: LeaveRequest[] }, { from: string; to: string; status?: LeaveStatus; leaveTypeId?: string; memberId?: string }>({
			query: (args) => `api/v1/leave/all${qs(args)}`,
			providesTags: [TAG],
		}),
		getLeave: builder.query<{ data: LeaveDetails }, string>({
			query: (id) => `api/v1/leave/${id}`,
			providesTags: [TAG],
		}),
		decideLeave: builder.mutation<{ data: LeaveRequest }, { id: string; decision: 'approve' | 'reject'; note?: string }>({
			query: ({ id, decision, note }) => ({ url: `api/v1/leave/${id}/${decision}`, method: 'POST', body: { note } }),
			invalidatesTags: ALSO,
		}),
		cancelLeave: builder.mutation<{ data: LeaveRequest }, string>({
			query: (id) => ({ url: `api/v1/leave/${id}/cancel`, method: 'POST' }),
			invalidatesTags: ALSO,
		}),
	}),
});

export const {
	useGetLeaveAccessQuery,
	useGetLeaveTypesQuery,
	useAddLeaveTypeMutation,
	useUpdateLeaveTypeMutation,
	useGetMyLeaveQuery,
	useApplyForLeaveMutation,
	useRecordLeaveMutation,
	useGetTeamLeaveQuery,
	useGetAllLeaveQuery,
	useGetLeaveQuery,
	useDecideLeaveMutation,
	useCancelLeaveMutation,
} = leaveApi;

export const STEP_OPTIONS: { kind: Exclude<StepKind, 'person'>; label: string; hint: string }[] = [
	{ kind: 'line_manager', label: 'Line manager', hint: 'The person they report to' },
	{ kind: 'functional_lead', label: 'Functional lead', hint: 'Their team lead, e.g. DSA or Telesales lead' },
	{ kind: 'buh', label: 'Business Unit Head', hint: 'The BUH of their business unit' },
	{ kind: 'rsm', label: 'Regional Sales Manager', hint: 'The RSM of their region' },
];

export const STATUS_LOOK: Record<LeaveStatus, { label: string; bg: string; fg: string }> = {
	pending: { label: 'Waiting for approval', bg: 'var(--brand-orange-soft)', fg: 'var(--brand-orange-text)' },
	approved: { label: 'Approved', bg: 'rgba(22,101,52,0.12)', fg: '#166534' },
	rejected: { label: 'Not approved', bg: 'rgba(220,38,38,0.1)', fg: '#B91C1C' },
	cancelled: { label: 'Cancelled', bg: 'var(--light-gray)', fg: 'var(--text-secondary)' },
};
