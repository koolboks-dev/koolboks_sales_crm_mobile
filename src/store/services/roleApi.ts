import { baseApi } from "./baseApi";

export interface RolePermission {
  id: string;
  moduleName: string;
  /** The name Settings → Permission shows (matches the sidebar); moduleName stays the stored key. */
  label?: string;
  /** Dashboard modules: the role dashboards it can open, and the ones this role has. */
  dashboardOptions?: { key: string; name: string; about?: string }[];
  dashboards?: string[];
  /** "one": the role gets exactly one of the dashboards (a dropdown), e.g. Customer Success team or agent. */
  dashboardChoice?: 'one';
  /** What the module's role may do beyond View / Create / Edit / Delete (Service requests: Reassign RMC, Download job report), and the ones ticked. */
  actionOptions?: { key: string; name: string; about?: string }[];
  actions?: string[];
  /** What the module covers (from the API's module list). */
  about?: string;
  /** SALES, AFTER_SALES or SHARED, and the Permission page sub-heading. */
  department?: string;
  /** Other departments that also use it (Credit: Sales Support, the Sales dashboard). */
  alsoIn?: string[];
  group?: string;
  access: boolean;
  permissions: {
    view: boolean;
    edit: boolean;
    delete: boolean;
    create: boolean;
  };
}

export interface Role {
  _id: string;
  id?: string;
  roleName: string;
  supervisorTitle?: string;
  description: string;
  isSupervisor?: boolean;
  companyId: string;
  campaignId?: string;
  permissions: RolePermission[];
  userCount?: number;
  teamMemberCount?: number;
  createdAt?: string;
  updatedAt?: string;
  allBucketAccess?: boolean;
  /** The department the role belongs to; null = not chosen yet (hidden from Permission). */
  departmentId?: string | null;
  department?: { id: string; code: string; name: string } | null;
}

export interface CreateRoleRequest {
  roleName: string;
  description: string;
  companyId: string;
  campaignId?: string;
  permissions: RolePermission[];
  supervisorTitle?: string;
  allBucketAccess?: boolean;
  /** Required for new roles. */
  departmentId?: string;
}

export interface CreateRoleResponse {
  message: string;
  role?: Role;
}

export interface GetRolesResponse {
  message?: string;
  roles: Role[];
}



export interface PermissionTemplate {
  id: string;
  moduleName: string;
  access: boolean;
  permissions: {
    view: boolean;
    edit: boolean;
    delete: boolean;
    create: boolean;
  };
}

export interface GetPermissionTemplatesResponse {
  message: string;
  roles: Role[];
}

/**
 * ?compact=1: `modules` holds every module's row (label, about, options…) once, and
 * each role's permissions[i] only what differs from modules[i] (its id, ticks,
 * dashboards, actions). Without `modules` (an older API), the rows are already full.
 */
export interface CompactPermissionTemplatesResponse {
  message: string;
  modules?: RolePermission[];
  roles: (Omit<Role, "permissions"> & { permissions: Partial<RolePermission>[] })[];
}

/** The full rows again: { ...modules[i], ...role.permissions[i] }, each with its own permissions object. */
export const expandPermissionTemplates = (res: CompactPermissionTemplatesResponse): GetPermissionTemplatesResponse => {
  const modules = res.modules;
  if (!modules) return res as GetPermissionTemplatesResponse;
  return {
    message: res.message,
    roles: res.roles.map((role) => ({
      ...role,
      permissions: modules.map((m, i) => {
        const own = role.permissions[i] ?? {};
        return { ...m, ...own, permissions: { ...m.permissions, ...own.permissions } } as RolePermission;
      }),
    })),
  };
};

export const roleApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    createRole: builder.mutation<CreateRoleResponse, CreateRoleRequest>({
      query: (roleData) => ({
        url: "api/v1/roles",
        method: "POST",
        body: roleData,
      }),
      invalidatesTags: ["Roles", "PermissionTemplates", "Departments"],
    }),
    getRolesByCompanyId: builder.query<GetRolesResponse, string>({
      query: (companyId) => `api/v1/roles/company/${companyId}`,
      providesTags: ["Roles"],
    }),
    getRolesByCampaignId: builder.query<GetRolesResponse, string>({
      query: (campaignId) => `api/v1/roles/campaign/${campaignId}`,
      providesTags: ["Roles"],
    }),
    getPermissionWithPrivilege: builder.query<
      GetPermissionTemplatesResponse,
      { campaignId?: string; companyId?: string }
    >({
      query: ({ campaignId, companyId }) => {
        const params = new URLSearchParams();
        if (campaignId) params.append("campaignId", campaignId);
        if (companyId) params.append("companyId", companyId);
        // Each module's text once, not once per role (megabytes for a company with many roles).
        params.append("compact", "1");
        return `api/v1/roles/permissions/keys?${params.toString()}`;
      },
      transformResponse: (res: CompactPermissionTemplatesResponse): GetPermissionTemplatesResponse => expandPermissionTemplates(res),
      providesTags: ["PermissionTemplates"],
    }),
    updateRole: builder.mutation<
      Role,
      { id: string; roleData: Partial<Role> }
    >({
      query: ({ id, roleData }) => ({
        url: `api/v1/roles/${id}`,
        method: "PATCH",
        body: roleData,
      }),
      invalidatesTags: ["Roles", "PermissionTemplates", "Departments"],
    }),
    deleteRole: builder.mutation<unknown, string>({
      query: (id) => ({
        url: `api/v1/roles/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Roles"],
    }),
    deleteRolesByCampaign: builder.mutation<unknown, string>({
      query: (id) => ({
        url: `api/v1/roles/campaign/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Roles"],
    }),
  }),
});

export const {
  useCreateRoleMutation,
  useGetRolesByCompanyIdQuery,
  useGetRolesByCampaignIdQuery,
  useGetPermissionWithPrivilegeQuery,
  useUpdateRoleMutation,
  useDeleteRoleMutation,
  useDeleteRolesByCampaignMutation,
} = roleApi;
