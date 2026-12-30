import { baseApi } from "./baseApi";

export interface CreateCompanyRequest {
  companyName: string;
  description: string;
  userId: string;
}

export interface CreateCompanyResponse {
  message: string;
  company?: unknown;
}

export interface ActivityLogsResponse {
  activityLogs: {
    _id: string;
    action: string;
    userId:
      | {
          name: string;
          email: string;
        }
      | string;
    details: string;
    ipAddress?: string;
    createdAt: string;
  }[];
  pagination: {
    total: number;
    totalPages: number;
    page: number;
    limit: number;
  };
}

export interface Company {
  _id: string;
  companyName: string;
  description?: string;
  phone?: string;
  phoneNumber?: string;
  website?: string;
  state?: string;
  country?: string;
  timeZone?: string;
  logo?: string;
  [key: string]: unknown;
}

export interface GetCompanyResponse {
  company: Company;
}

export const companyApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    createCompany: builder.mutation<
      CreateCompanyResponse,
      CreateCompanyRequest
    >({
      query: (companyData) => ({
        url: "api/v1/companies",
        method: "POST",
        body: companyData,
      }),
      invalidatesTags: ["Company"],
    }),
    getCompanyById: builder.query<GetCompanyResponse, string>({
      query: (id) => `api/v1/companies/${id}`,
      providesTags: ["Company"],
    }),
    updateCompany: builder.mutation<unknown, { id: string; data: unknown }>({
      query: ({ id, data }) => ({
        url: `api/v1/companies/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["Company"],
    }),
    getActivityLogsByCompanyId: builder.query<
      ActivityLogsResponse,
      { companyId: string; page?: number; limit?: number }
    >({
      query: ({ companyId, page = 1, limit = 10 }) =>
        `api/v1/companies/${companyId}/activity-logs?page=${page}&limit=${limit}`,
    }),
  }),
});

export const {
  useCreateCompanyMutation,
  useGetCompanyByIdQuery,
  useUpdateCompanyMutation,
  useGetActivityLogsByCompanyIdQuery,
} = companyApi;
