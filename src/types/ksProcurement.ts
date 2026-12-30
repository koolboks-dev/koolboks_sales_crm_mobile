// The marketplace's procurement workspace, worked from the CRM (KoolSpace →
// Procurement). Types as the marketplace's admin API returns them (copied from
// kool-konnect-frontend lib/procurement.ts); the CRM forwards every call to it
// as the signed-in person (API: /api/v1/koolspace/ops/procurement).

export type ProcurementIssueStatus = 'open' | 'resolved' | 'cancelled';
export type ProcurementIssueFilter = 'open' | 'resolved' | 'all';

export interface ProcurementIssue {
  id: string;
  status: ProcurementIssueStatus | string;
  issue_type: 'unavailable' | 'short' | string;
  requested_qty: number;
  available_qty?: number | null;
  note?: string | null;
  resolution_note?: string | null;
  created_at: string;
  resolved_at?: string | null;
  order?: {
    id: string;
    order_number: string;
    status: string;
    total_amount?: number | string | null;
    currency?: string | null;
  } | null;
  item?: { id: string; name: string; unit?: string | null } | null;
  store?: { id: string; name: string } | null;
  buyer?: { name: string } | null;
}

// ── Procurement orders (Task 6) ─────────────────────────────────────────────
// Paid / financing-approved orders moving through procurement. Vendor cost and
// margin fields are only present for staff with `procurement.margins`.

/** A money value from the API: a number or a numeric string. */
export type Money = number | string;

export const PROCUREMENT_STATUSES = [
  'awaiting_review',
  'vendor_confirmed',
  'preparing',
  'ready_for_pickup',
  'handed_to_logistics',
] as const;
export type ProcurementStatus = (typeof PROCUREMENT_STATUSES)[number];
export type ProcurementOrderFilter = ProcurementStatus | 'on_hold' | 'all';

export const PROCUREMENT_STATUS_LABELS: Record<ProcurementStatus, string> = {
  awaiting_review: 'Awaiting review',
  vendor_confirmed: 'Vendor confirmed',
  preparing: 'Preparing',
  ready_for_pickup: 'Ready for pickup',
  handed_to_logistics: 'Handed to logistics',
};

export const procurementStatusLabel = (s?: string | null) =>
  s ? (PROCUREMENT_STATUS_LABELS[s as ProcurementStatus] ?? s.replace(/_/g, ' ')) : '—';

export type ProcurementBlocker = 'order_not_active' | 'order_on_hold' | 'costs_incomplete';

export interface ProcurementPermissions {
  manage: boolean;
  margins: boolean;
}

export interface ProcurementOrderListItem {
  id: string;
  order_number: string;
  order_status: string;
  procurement_status: ProcurementStatus | string;
  on_hold: boolean;
  hold_reason?: string | null;
  open_issues: number;
  retailer: { name: string | null } | null;
  wholesaler: { id: string; name: string | null } | null;
  items_count: number;
  total: Money;
  currency: string;
  payment_method: string | null;
  payment_status: string | null;
  delivery_city?: string | null;
  delivery_address?: string | null;
  created_at: string;
  entered_queue_at?: string | null;
  assignee: { id: string; name: string | null } | null;
  /** Margins permission only. */
  costs_complete?: boolean;
}

export type ProcurementOrderCounts = Partial<Record<ProcurementOrderFilter, number>>;

export interface ProcurementPerson {
  name: string | null;
}

export interface ProcurementOrderEvent {
  id: string;
  action: 'created' | 'status_changed' | string;
  status_from: string | null;
  status_to: string | null;
  note: string | null;
  actor: ProcurementPerson | null;
  created_at: string;
}

export interface ProcurementOrderNote {
  id: string;
  note: string;
  author: ProcurementPerson | null;
  created_at: string;
}

export interface ProcurementOrderIssue {
  id: string;
  status: string;
  issue_type: string;
  item: { id: string; name: string } | null;
  requested_qty: number | null;
  available_qty: number | null;
  note: string | null;
  resolution_note: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface ProcurementFulfillment {
  type: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_type: string | null;
  eta_minutes: number | null;
  ready_at: string | null;
  dispatched_at: string | null;
}

export interface ProcurementLine {
  item_id: string;
  product_id: string | null;
  product_name: string;
  quantity: Money;
  unit: string | null;
  listed_vendor_price: Money | null;
  selling_unit: Money;
  selling_total: Money;
  original_selling_unit: Money | null;
  // Margins permission only:
  vendor_cost_unit?: Money | null;
  cost_total?: Money | null;
  gross_margin?: Money | null;
  markup_percent?: Money | null;
  /** Regional pricing: 'regional' when the line was sold at a region's price. */
  price_source?: 'regional' | 'markup' | string;
  region?: string | null;
  cost_updated_at?: string | null;
}

export interface ProcurementDeduction {
  id: string;
  kind: 'logistics' | 'manual' | string;
  label: string | null;
  amount: Money;
  reason: string | null;
  created_at: string;
  created_by: ProcurementPerson | null;
  removed: boolean;
  removed_at: string | null;
  removed_reason: string | null;
  removed_by: ProcurementPerson | null;
}

export interface ProcurementMargin {
  selling_total: Money;
  cost_total: Money | null;
  gross_margin: Money | null;
  deductions: ProcurementDeduction[];
  logistics_cost: Money;
  manual_deductions: Money;
  paystack_fee: Money;
  financing_fee_income: Money;
  eligible_margin: Money | null;
  complete: boolean;
  lines_costed: number;
  lines_total: number;
}

export interface ProcurementOrderDetail {
  order: {
    id: string;
    order_number: string;
    status: string;
    procurement_status: ProcurementStatus | string;
    on_hold: boolean;
    hold_reason: string | null;
    goods_total: Money;
    delivery_fee: Money;
    total: Money;
    currency: string;
    payment_method: string | null;
    special_instructions: string | null;
    preferred_delivery_time: string | null;
    created_at: string;
  };
  payment: {
    payment_status: string | null;
    payment_method: string | null;
    payment_reference: string | null;
    paid_at: string | null;
  } | null;
  financing: { invoice_number: string | null; invoice_status: string | null } | null;
  retailer: {
    id: string;
    name: string | null;
    business_name: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
  } | null;
  wholesaler: {
    id: string;
    name: string | null;
    contact_name: string | null;
    phone: string | null;
    whatsapp_number: string | null;
    address: string | null;
    latitude: Money | null;
    longitude: Money | null;
  } | null;
  delivery: {
    address: string | null;
    label: string | null;
    line1: string | null;
    city: string | null;
    state: string | null;
    phone: string | null;
    note: string | null;
  } | null;
  procurement: {
    id: string;
    status: ProcurementStatus | string;
    assignee: { id: string; name: string | null } | null;
    pickup_instructions: string | null;
    vendor_confirmed_at: string | null;
    preparing_at: string | null;
    ready_for_pickup_at: string | null;
    handed_to_logistics_at: string | null;
    created_at: string;
    updated_at: string;
    next_status: ProcurementStatus | null;
    blockers: (ProcurementBlocker | string)[];
    /** Margins permission only. */
    costs_complete?: boolean;
  };
  events: ProcurementOrderEvent[];
  notes: ProcurementOrderNote[];
  issues: ProcurementOrderIssue[];
  fulfillment: ProcurementFulfillment | null;
  lines: ProcurementLine[];
  /** Margins permission only. */
  margin?: ProcurementMargin;
  permissions: ProcurementPermissions;
}

type DetailResponse = { success?: boolean } & ProcurementOrderDetail;

export interface ProcurementRefund {
  id: string;
  amount: Money;
  currency: string;
  status: string;
}

/** Friendly text for procurement error codes; falls back to the API message. */
export const PROCUREMENT_ERROR_MESSAGES: Record<string, string> = {
  financed_price_locked: "Selling price can't be changed on a financed order yet.",
  selling_price_increase: 'After payment the selling price can only be lowered, not raised.',
  reason_required: 'Give a reason (at least 3 characters) for this change.',
  costs_incomplete: 'Enter the vendor cost for every line before marking the order ready for pickup.',
  order_on_hold: 'This order is on hold. Resolve its item issues first.',
  order_not_active: 'This order is no longer active in procurement.',
  invalid_transition: 'This order already moved to another step. The page has been refreshed.',
  status_changed: 'Someone else updated this order. The page has been refreshed — try again.',
  line_changed: 'This line changed meanwhile. The page has been refreshed — try again.',
  amount_exceeds_refundable: 'That would refund more than is left on the payment.',
  already_removed: 'This deduction was already removed.',
  permission_denied: "You don't have permission to do that.",
  not_found: 'This order is not in the procurement queue.',
};

/** Codes after which the page should refetch the order. */
export const PROCUREMENT_REFETCH_CODES = new Set(['invalid_transition', 'status_changed', 'line_changed', 'already_removed']);

// ── Procurement pricing (copied from kool-konnect-frontend lib/procurement-pricing.ts) ──
export interface ProductTierPricingItem {
  id: string;
  name: string;
  category: { id: string; name: string } | null;
  vendor: { id: string; name: string } | null;
  image_url: string | null;
  in_stock: boolean;
  stock_quantity: number;
  market: string;
  unit: string;
  vendor_price: number;
  standard_markup_pct: number;
  standard_selling_price: number;
  tier_pricing: {
    retailer_price: number | null;
    retailer_markup: number | null;
    restaurant_price: number | null;
    restaurant_markup: number | null;
    wholesaler_price?: number | null;
    wholesaler_markup?: number | null;
    retailer_effective_price: number;
    retailer_effective_markup: number;
    retailer_has_custom: boolean;
    restaurant_effective_price: number;
    restaurant_effective_markup: number;
    restaurant_has_custom: boolean;
    wholesaler_effective_price?: number;
    wholesaler_effective_markup?: number;
    wholesaler_has_custom?: boolean;
    updated_at?: string;
  };
}

export interface UpdateProductTierPricingPayload {
  retailer_price?: number | null;
  retailer_markup?: number | null;
  restaurant_price?: number | null;
  restaurant_markup?: number | null;
  wholesaler_price?: number | null;
  wholesaler_markup?: number | null;
  reset_retailer?: boolean;
  reset_restaurant?: boolean;
  reset_wholesaler?: boolean;
  reason: string;
}

export interface BulkTierPricingPayload {
  tier?: 'retailer' | 'restaurant' | 'wholesaler' | 'both' | 'all' | 'independent' | 'custom';
  markup_percent?: number;
  retailer_markup?: number;
  restaurant_markup?: number;
  wholesaler_markup?: number;
  category_id?: string;
  market?: string;
  reason: string;
}
