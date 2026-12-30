import { createApi, fetchBaseQuery, type BaseQueryFn, type FetchArgs, type FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { API_URL } from '@/config';
import { isSnapshotPath, loadSnapshot, saveSnapshot } from '@/lib/snapshots';

// The web app's baseApi (store/services/baseApi.ts): the same API, the same
// endpoints, the same tags, so the web's service files can be copied over as
// screens move to mobile. The token comes from the signed-in session.

const baseQuery = fetchBaseQuery({
	baseUrl: API_URL,
	prepareHeaders: (headers, { getState }) => {
		const token = (getState() as { auth?: { token?: string | null } }).auth?.token;
		if (token) headers.set('authorization', `Bearer ${token}`);
		return headers;
	},
});

/** The session ran out (the API answers 419): the app asks the person to sign in again. */
type Listener = () => void;
const expiredListeners = new Set<Listener>();
let expiredShown = false;
export const onTokenExpired = (fn: Listener) => {
	expiredListeners.add(fn);
	return () => {
		expiredListeners.delete(fn);
	};
};
export const resetTokenExpired = () => {
	expiredShown = false;
};

// GETs someone needs in the field are kept on the phone and answered from that copy when there's no
// signal (the web's baseApi and utils/offline.ts snapshots).
const snapshotPathOf = (args: string | FetchArgs): string | null => {
	const path = typeof args === 'string' ? args : !args?.method || args.method === 'GET' ? args?.url : null;
	return typeof path === 'string' && isSnapshotPath(path) ? path : null;
};
const userIdOf = (state: unknown) => {
	const user = (state as { auth?: { user?: { id?: string; _id?: string } | null } }).auth?.user;
	return user ? String(user.id ?? user._id ?? '') || null : null;
};

const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extraOptions) => {
	const result = await baseQuery(args, api, extraOptions);
	const snapPath = snapshotPathOf(args);
	const userId = snapPath ? userIdOf(api.getState()) : null;
	if (snapPath && userId) {
		if (!result.error) void saveSnapshot(userId, snapPath, result.data);
		else if (result.error.status === 'FETCH_ERROR' || result.error.status === 'TIMEOUT_ERROR') {
			const saved = await loadSnapshot(userId, snapPath);
			if (saved) return { data: saved.data, meta: { ...result.meta, offlineSavedAt: saved.savedAt } as typeof result.meta };
		}
	}
	if (result.error && result.error.status === 419 && !expiredShown) {
		expiredShown = true;
		expiredListeners.forEach((fn) => fn());
	}
	return result;
};

export const API_TAGS = [
	'Kudos', 'Team', 'Milestones', 'Focus', 'ItSupport', 'KsProcurement', 'KsInventory', 'User', 'Disposition', 'Campaign',
	'Notification', 'Roles', 'PermissionTemplates', 'SetupBook', 'TeamMembers', 'Company', 'Org', 'Staff', 'Lists', 'Targets',
	'Activities', 'Float', 'Prospects', 'Marketplace', 'Departments', 'AfterSales', 'Repossession', 'Scrap4New', 'KoolSpace',
	'Finance', 'KYC', 'Commissions', 'ChatAdmin', 'KoolEnergies', 'Forms', 'CrmLeads',
	'Apps', 'CustomerPayments', 'FieldContacts', 'FreezerPictures', 'Scorecards', 'SurveyAnalysis', 'Adverts', 'AfterSalesPerformance', 'AfterSalesStore', 'AftersalesLeads', 'AftersalesTargets', 'Announcements', 'Attendance', 'AutomationConnections', 'Birthday', 'CustomerSuccess', 'Escalations', 'FormsArea', 'Google', 'KoolspaceCustomers', 'Meetings', 'Mono', 'OnboardingTasks', 'PaystackAngaza', 'SalesResources', 'Shifts', 'Support', 'Surveys', 'TeamChat', 'VendorContracts', 'Workbooks', 'Zaps', 'Expense', 'CreditAssessments',
] as const;

export const baseApi = createApi({
	reducerPath: 'api',
	baseQuery: baseQueryWithReauth,
	tagTypes: API_TAGS,
	endpoints: () => ({}),
});
