import { baseApi } from './baseApi';

// KoolSpace customer orders (/api/v1/koolspace-customer-orders): returning
// KoolSpace customers order on the marketplace without the onboarding form, or
// their agent orders for them from the customer's window. Each order is the
// customer's invoice. KoolSpace Operations see every order and move it on
// (received → being prepared → out for delivery → delivered); an agent sees
// their customers' orders and their team's.

const TAG = 'KsCustomerOrders' as const;

export type KsCustomerOrderStatus = 'submitted' | 'received' | 'preparing' | 'out_for_delivery' | 'delivered' | 'cancelled';

export interface KsCustomerOrderLine {
	product_id: string;
	name: string;
	unit: string;
	category?: string;
	image_url?: string;
	price: number;
	quantity: number;
	amount: number;
}

export interface KsCustomerOrder {
	id: string;
	marketplaceId: string;
	number: string;
	status: KsCustomerOrderStatus;
	statusLabel: string;
	/** Not received yet by KoolSpace Operations. */
	isNew: boolean;
	customer: { id: string | null; name: string; businessName: string | null; phone: string | null; email: string | null; state: string | null };
	deliveryAddress: string | null;
	agent: { id: string | null; name: string | null } | null;
	placedBy: 'customer' | 'agent';
	placedByName: string | null;
	deal: { id: string; code: string | null } | null;
	items: KsCustomerOrderLine[];
	total: number;
	note: string | null;
	history: { status: string; label: string; at: string; by: string; note: string }[];
	placedAt: string;
	deliveredAt: string | null;
	updatedAt: string;
}

export type KsCustomerOrderView = 'open' | 'all' | KsCustomerOrderStatus;

export interface KsCustomerOrderList {
	items: KsCustomerOrder[];
	total: number;
	counts: Record<KsCustomerOrderStatus | 'open' | 'all', number>;
	/** The value of every order not cancelled. */
	invoiced: number;
}

export interface KsOrderCatalogue {
	returning: boolean;
	customer: { id: string; name: string; business_name: string; phone: string; address: string; state: string; tier: string } | null;
	agent: { code: string; name: string } | null;
	state: string | null;
	states: { value: string; count: number }[];
	categories: { value: string; label: string }[];
	products: { id: string; name: string; unit: string; price: number; imageUrl: string | null; category: string | null }[];
	recentOrders: { number: string; status: KsCustomerOrderStatus; statusLabel: string; total: number; placedAt: string }[];
}

export const ksCustomerOrdersApi = baseApi.enhanceEndpoints({ addTagTypes: [TAG] }).injectEndpoints({
	endpoints: (build) => ({
		getKsCustomerOrders: build.query<{ data: KsCustomerOrderList }, { status?: KsCustomerOrderView; q?: string; limit?: number; offset?: number }>({
			query: (p) => ({ url: '/api/v1/koolspace-customer-orders', params: Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== '')) }),
			providesTags: [TAG],
		}),
		getKsCustomerOrder: build.query<{ data: KsCustomerOrder }, string>({
			query: (id) => `/api/v1/koolspace-customer-orders/${id}`,
			providesTags: (_r, _e, id) => [TAG, { type: TAG, id }],
		}),
		moveKsCustomerOrder: build.mutation<{ data: KsCustomerOrder }, { id: string; status: Exclude<KsCustomerOrderStatus, 'submitted'>; note?: string }>({
			query: ({ id, ...body }) => ({ url: `/api/v1/koolspace-customer-orders/${id}/status`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getKsOrderCatalogue: build.query<{ data: KsOrderCatalogue }, { customerId: string; category?: string; query?: string; state?: string }>({
			query: ({ customerId, ...p }) => ({ url: `/api/v1/koolspace-customer-orders/customers/${encodeURIComponent(customerId)}`, params: Object.fromEntries(Object.entries(p).filter(([, v]) => v)) }),
			providesTags: [TAG],
		}),
		placeKsCustomerOrder: build.mutation<{ data: KsCustomerOrder }, { customerId: string; items: { productId: string; quantity: number }[]; deliveryAddress?: string; note?: string }>({
			query: ({ customerId, ...body }) => ({ url: `/api/v1/koolspace-customer-orders/customers/${encodeURIComponent(customerId)}`, method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const { useGetKsCustomerOrdersQuery, useGetKsCustomerOrderQuery, useMoveKsCustomerOrderMutation, useGetKsOrderCatalogueQuery, usePlaceKsCustomerOrderMutation } = ksCustomerOrdersApi;
