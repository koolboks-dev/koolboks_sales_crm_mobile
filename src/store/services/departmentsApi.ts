import { baseApi } from './baseApi';
import type { RoleModulePermission } from '@/store/slices/privilegeSlice';

// Departments (API: /api/v1/departments): Sales, After Sales, more later.
// Every role belongs to one; every person is in one or more, with a role in
// each. Someone in none sees "Please contact your admin…" until assigned.

export interface Department {
	id: string;
	code: string;
	name: string;
	isActive: boolean;
	roleCount?: number;
	memberCount?: number;
}

/** One of the signed-in person's departments, with their role's permissions there. */
export interface MyDepartment {
	id: string;
	code: string;
	name: string;
	roleId: string | null;
	roleName?: string | null;
	isDepartmentAdmin?: boolean;
	permissions?: RoleModulePermission[];
}

export interface MyDepartments {
	/** Super admin or Administrator: every department, whatever they're in. */
	bypass: boolean;
	/** Super Admin level as the API sees it (the role, or NSM / CRO). */
	superAdmin?: boolean;
	/** A department admin (CRM Admin, After Sales Admin): its department's code. */
	departmentAdmin?: string | null;
	/** Codes of all departments the person is an admin of. */
	adminDepartments?: string[];
	departments: MyDepartment[];
	/** Screens the Chat Admin shared with other departments: { "Chat Leads": ["SALES"] } (they count as those departments' own). */
	moduleShares?: Record<string, string[]>;
	/** What the apps IT gave this person open: { "Forms": ["view", "create"] } (the in-app marketplace). */
	appModules?: Record<string, string[]>;
	/** Backend: every department, except what's given by privilege only: { "IT App Requests": ["view", "edit"] }. */
	backend?: boolean;
	privileged?: Record<string, string[]>;
}

export const departmentsApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getDepartments: builder.query<{ data: Department[] }, void>({
			query: () => 'api/v1/departments',
			providesTags: [{ type: 'Departments', id: 'LIST' }],
		}),
		getMyDepartments: builder.query<{ data: MyDepartments }, void>({
			query: () => 'api/v1/departments/me',
			providesTags: [{ type: 'Departments', id: 'ME' }],
		}),
		/** Put several people in a department (with a role there), or take them out. */
		assignDepartment: builder.mutation<
			{ data: { department: Department; changed: number; failed: { id: string; message: string }[] } },
			{ ids: string[]; departmentId: string; roleId?: string | null; remove?: boolean }
		>({
			query: (body) => ({ url: 'api/v1/departments/assign', method: 'POST', body }),
			invalidatesTags: ['Staff', 'Departments'],
		}),
		setStaffDepartments: builder.mutation<
			{ data: { id: string; code: string; name: string; roleId: string | null }[] },
			{ id: string; departments: { departmentId: string; roleId?: string | null }[] }
		>({
			query: ({ id, ...body }) => ({ url: `api/v1/departments/staff/${id}`, method: 'PUT', body }),
			invalidatesTags: (_r, _e, { id }) => [{ type: 'Staff', id }, { type: 'Staff', id: 'LIST' }, 'Departments'],
		}),
		/** Settings → Departments: a department's people (role there, main or added) and its roles. */
		getDepartmentMembers: builder.query<{ data: DepartmentMembers }, string>({
			query: (id) => `api/v1/departments/by-id/${id}/members`,
			providesTags: (_r, _e, id) => [{ type: 'Departments', id: `MEMBERS_${id}` }, 'Departments', { type: 'Staff', id: 'LIST' }],
		}),
		/** A department's people and who each reports to there (After Sales org chart). */
		getDepartmentPeople: builder.query<{ data: DepartmentPerson[] }, string>({
			query: (code) => `api/v1/departments/${code}/people`,
			providesTags: (_r, _e, code) => [{ type: 'Departments', id: `PEOPLE_${code}` }, { type: 'Staff', id: 'LIST' }],
		}),
		setDepartmentManager: builder.mutation<{ data: DepartmentPerson[] }, { id: string; departmentId: string; managerId: string | null; code: string }>({
			query: ({ id, departmentId, managerId }) => ({ url: `api/v1/departments/staff/${id}/manager`, method: 'PUT', body: { departmentId, managerId } }),
			invalidatesTags: (_r, _e, { code }) => [{ type: 'Departments', id: `PEOPLE_${code}` }],
		}),
	}),
});

export interface DepartmentMembers {
	department: Department;
	roles: { id: string; name: string }[];
	/** Active people not in it yet (to add). */
	candidates: { id: string; name: string; email: string | null }[];
	people: { id: string; name: string; email: string | null; roleId: string | null; roleName: string | null; via: 'main' | 'added'; mainDepartment: string | null; active: boolean }[];
}

export interface DepartmentPerson {
	id: string;
	name: string;
	phone: string | null;
	roleName: string | null;
	managerId: string | null;
}

export const {
	useGetDepartmentsQuery,
	useGetMyDepartmentsQuery,
	useAssignDepartmentMutation,
	useSetStaffDepartmentsMutation,
	useGetDepartmentPeopleQuery,
	useGetDepartmentMembersQuery,
	useSetDepartmentManagerMutation,
} = departmentsApi;
