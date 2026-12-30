import { baseApi } from './baseApi';
import type { DeploymentDetail, DeploymentOverview, DeploymentRow, FreezerUnit, InventoryModel } from '@/types/ksInventory';

// KoolSpace → Inventory / PAYGO (process step 4): the marketplace's freezer
// deployments, stock units and freezer plans' Angaza ids, worked from the CRM.
// /api/v1/koolspace/ops/{deployments,inventory,freezer-accounts} forward each
// call as the signed-in person (koolspace.ops.js); "KoolSpace Inventory" View
// sees, Edit does the work.

const OPS = '/api/v1/koolspace/ops';
type Page = { page: number; page_size: number; total: number };
type Item = { success?: boolean; item: DeploymentDetail };
const dep = (id: string, action = '') => `${OPS}/deployments/${encodeURIComponent(id)}/${action ? `${action}/` : ''}`;
const acted = (_r: unknown, _e: unknown, { id }: { id: string }) => [
	{ type: 'KsInventory' as const, id },
	{ type: 'KsInventory' as const, id: 'LIST' },
];

export interface FreezerPlan {
	id: string;
	freezer_name?: string;
	status?: string;
	angaza_freezer_account_id?: string;
	angaza_inventory_account_id?: string;
}

export const ksInventoryApi = baseApi.injectEndpoints({
	endpoints: (build) => ({
		getDeployments: build.query<{ items: DeploymentRow[]; pagination?: Page }, { stage?: string; search?: string; page?: number; page_size?: number }>({
			query: (params) => ({ url: `${OPS}/deployments/`, params }),
			providesTags: [{ type: 'KsInventory', id: 'LIST' }],
		}),
		getDeploymentOverview: build.query<{ item?: DeploymentOverview } & Partial<DeploymentOverview>, void>({
			query: () => `${OPS}/deployments/overview/`,
			providesTags: [{ type: 'KsInventory', id: 'LIST' }],
		}),
		getDeployment: build.query<Item, string>({
			query: (id) => dep(id),
			providesTags: (_r, _e, id) => [{ type: 'KsInventory', id }],
		}),
		allocateUnit: build.mutation<Item, { id: string; unit_id: string }>({
			query: ({ id, unit_id }) => ({ url: dep(id, 'allocate'), method: 'POST', body: { unit_id } }),
			invalidatesTags: acted,
		}),
		autoAllocate: build.mutation<Item, { id: string }>({
			query: ({ id }) => ({ url: dep(id, 'auto-allocate'), method: 'POST', body: {} }),
			invalidatesTags: acted,
		}),
		releaseAllocation: build.mutation<Item, { id: string; reason: string }>({
			query: ({ id, reason }) => ({ url: dep(id, 'release'), method: 'POST', body: { reason } }),
			invalidatesTags: acted,
		}),
		proposeReplacement: build.mutation<Item, { id: string; freezer_id: string; note?: string }>({
			query: ({ id, ...body }) => ({ url: dep(id, 'propose-replacement'), method: 'POST', body }),
			invalidatesTags: acted,
		}),
		recordReplacementDecision: build.mutation<Item, { id: string; decision: 'accepted' | 'rejected'; note?: string }>({
			query: ({ id, ...body }) => ({ url: dep(id, 'record-replacement-decision'), method: 'POST', body }),
			invalidatesTags: acted,
		}),
		startPreparation: build.mutation<Item, { id: string }>({
			query: ({ id }) => ({ url: dep(id, 'start-preparation'), method: 'POST', body: {} }),
			invalidatesTags: acted,
		}),
		updateChecklist: build.mutation<
			Item,
			{ id: string; cleaned?: boolean; temperature_tested?: boolean; temperature_c?: number | null; accessories_included?: boolean; serial_verified?: boolean; serial_number?: string; notes?: string }
		>({
			query: ({ id, ...body }) => ({ url: dep(id, 'update-checklist'), method: 'POST', body }),
			invalidatesTags: acted,
		}),
		markReady: build.mutation<Item, { id: string }>({
			query: ({ id }) => ({ url: dep(id, 'mark-ready'), method: 'POST', body: {} }),
			invalidatesTags: acted,
		}),
		cancelDeployment: build.mutation<Item, { id: string; reason: string }>({
			query: ({ id, reason }) => ({ url: dep(id, 'cancel'), method: 'POST', body: { reason } }),
			invalidatesTags: acted,
		}),
		getInventoryModels: build.query<{ items: InventoryModel[] }, void>({
			query: () => `${OPS}/inventory/models/`,
		}),
		getUnits: build.query<{ items: FreezerUnit[]; pagination?: Page }, { status?: string; search?: string; freezer_id?: string; page?: number; page_size?: number }>({
			query: (params) => ({ url: `${OPS}/inventory/units/`, params }),
			providesTags: [{ type: 'KsInventory', id: 'UNITS' }],
		}),
		getFreezerPlan: build.query<{ item: FreezerPlan }, string>({
			query: (id) => `${OPS}/freezer-accounts/${encodeURIComponent(id)}/`,
			providesTags: (_r, _e, id) => [{ type: 'KsInventory', id: `plan:${id}` }],
		}),
		setAngazaIds: build.mutation<{ item: FreezerPlan }, { accountId: string; deploymentId: string; angaza_freezer_account_id: string; angaza_inventory_account_id: string }>({
			query: ({ accountId, deploymentId: _d, ...body }) => ({ url: `${OPS}/freezer-accounts/${encodeURIComponent(accountId)}/angaza/`, method: 'PUT', body }),
			invalidatesTags: (_r, _e, { accountId, deploymentId }) => [
				{ type: 'KsInventory', id: `plan:${accountId}` },
				{ type: 'KsInventory', id: deploymentId },
			],
		}),
	}),
});

export const {
	useGetDeploymentsQuery,
	useGetDeploymentOverviewQuery,
	useGetDeploymentQuery,
	useAllocateUnitMutation,
	useAutoAllocateMutation,
	useReleaseAllocationMutation,
	useProposeReplacementMutation,
	useRecordReplacementDecisionMutation,
	useStartPreparationMutation,
	useUpdateChecklistMutation,
	useMarkReadyMutation,
	useCancelDeploymentMutation,
	useGetInventoryModelsQuery,
	useGetUnitsQuery,
	useGetFreezerPlanQuery,
	useSetAngazaIdsMutation,
} = ksInventoryApi;
