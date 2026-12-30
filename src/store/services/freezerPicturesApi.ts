import { baseApi } from './baseApi';

// Freezer models' pictures on the marketplace, from the CRM (API:
// /api/v1/koolspace/ops/freezer-pictures → the marketplace's /admin/freezers).
// Marketplace Agents → Edit (or KoolSpace Inventory → Edit) may add a model's
// missing picture; the marketplace keeps it on the model, so agents, admins
// and the customer's KoolSpace dashboard all show it.

const BASE = '/api/v1/koolspace/ops/freezer-pictures';

export interface MarketplaceFreezer {
	id: string;
	name: string;
	image_url: string;
	is_active: boolean;
	retired_at?: string | null;
}

export const freezerPicturesApi = baseApi.enhanceEndpoints({ addTagTypes: ['FreezerPictures'] }).injectEndpoints({
	endpoints: (build) => ({
		getMarketplaceFreezers: build.query<{ items: MarketplaceFreezer[] }, void>({
			query: () => `${BASE}/`,
			providesTags: [{ type: 'FreezerPictures', id: 'LIST' }],
		}),
		setFreezerPicture: build.mutation<unknown, { freezerId: string; image_base64: string; image_content_type: string }>({
			query: ({ freezerId, ...body }) => ({ url: `${BASE}/${encodeURIComponent(freezerId)}`, method: 'PATCH', body }),
			// The customers' plans carry the picture too: reload them.
			invalidatesTags: [{ type: 'FreezerPictures', id: 'LIST' }, 'Marketplace'],
		}),
	}),
});

export const { useGetMarketplaceFreezersQuery, useSetFreezerPictureMutation } = freezerPicturesApi;
