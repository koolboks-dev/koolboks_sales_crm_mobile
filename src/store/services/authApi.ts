import { baseApi } from './baseApi';
import type { User } from '../slices/authSlice';

// The web's store/services/authApi.ts (same endpoints).

export interface LoginRequest {
	email?: string;
	userId?: string;
	password: string;
}

export interface LoginResponse {
	message: string;
	user?: User & { token?: string };
	teamMember?: User & { token?: string };
	token?: string;
}

export interface UpdateUserRequest {
	firstName: string;
	lastName: string;
	username: string;
	email: string;
	phone: string;
}

export const authApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		login: builder.mutation<LoginResponse, LoginRequest>({
			query: (body) => ({ url: 'api/v1/users/login', method: 'POST', body }),
			invalidatesTags: ['User'],
		}),
		teamMemberLogin: builder.mutation<LoginResponse, LoginRequest>({
			query: (body) => ({ url: 'api/v1/team-members/login', method: 'POST', body }),
			invalidatesTags: ['User'],
		}),
		getUserById: builder.query<{ user: User; message?: string }, string>({
			query: (id) => `api/v1/users/user/${id}`,
			providesTags: ['User'],
		}),
		logout: builder.mutation<void, { userId: string }>({
			query: (body) => ({ url: 'api/v1/users/logout', method: 'POST', body }),
		}),
		teamMemberLogout: builder.mutation<void, { userId: string }>({
			query: (body) => ({ url: 'api/v1/team-members/logout', method: 'POST', body }),
		}),
		updateUser: builder.mutation<{ user: User }, { id: string; data: Partial<UpdateUserRequest> }>({
			query: ({ id, data }) => ({ url: `api/v1/users/user/${id}`, method: 'PATCH', body: data }),
			invalidatesTags: ['User'],
		}),
		changePassword: builder.mutation<void, { userId: string; oldPassword?: string; newPassword: string }>({
			query: ({ userId, ...body }) => ({ url: `api/v1/users/user/${userId}/password`, method: 'PATCH', body }),
		}),
	}),
	overrideExisting: true,
});

export const {
	useLoginMutation,
	useTeamMemberLoginMutation,
	useGetUserByIdQuery,
	useLogoutMutation,
	useTeamMemberLogoutMutation,
	useUpdateUserMutation,
	useChangePasswordMutation,
} = authApi;
