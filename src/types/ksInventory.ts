// Inventory / PAYGO (KoolSpace process step 4), worked from the CRM on the
// marketplace's freezer inventory and deployments (koolspace.ops.js forwards
// as the signed-in person). Types and labels as the marketplace returns them
// (copied from kool-konnect-frontend lib/freezer-deployments.ts).

/**
 * Freezer inventory, preparation and deployment (Task 9) client.
 *
 * Backend: engines/koolconnect/freezers/deployment-routes.ts.
 *   Staff: /admin/freezer-inventory/* (depots, models, units) and
 *   /admin/freezer-deployments/* (stages, actions). V = any of freezer.view |
 *   manage | inventory | replacement | ledger; I = freezer.inventory;
 *   R = freezer.replacement; M = freezer.manage.
 *   Retailer: /freezer-programme/deployment/ (+ confirm-installation).
 *
 * Errors come back as `{ success: false, error: { code, message, … } }`.
 */
const qs = (params: Record<string, string | number | boolean | undefined | null>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
};

// ── Permissions ──────────────────────────────────────────────────────────────

export const FREEZER_VIEW_ANY = ['freezer.view', 'freezer.manage', 'freezer.inventory', 'freezer.replacement', 'freezer.ledger'];

// ── Units ────────────────────────────────────────────────────────────────────

export type UnitStatus = 'available' | 'reserved' | 'preparing' | 'ready' | 'in_transit' | 'installed' | 'maintenance' | 'retired';
export type UnitCondition = 'new' | 'good' | 'fair' | 'needs_repair';

export const UNIT_STATUSES: UnitStatus[] = ['available', 'reserved', 'preparing', 'ready', 'in_transit', 'installed', 'maintenance', 'retired'];
export const UNIT_CONDITIONS: UnitCondition[] = ['new', 'good', 'fair', 'needs_repair'];

export const UNIT_STATUS_LABELS: Record<UnitStatus, string> = {
  available: 'Available',
  reserved: 'Reserved',
  preparing: 'Being prepared',
  ready: 'Ready',
  in_transit: 'In transit',
  installed: 'Installed',
  maintenance: 'Maintenance',
  retired: 'Retired',
};

export const UNIT_CONDITION_LABELS: Record<UnitCondition, string> = {
  new: 'New',
  good: 'Good',
  fair: 'Fair',
  needs_repair: 'Needs repair',
};

export const unitStatusLabel = (s?: string | null) => (s ? UNIT_STATUS_LABELS[s as UnitStatus] ?? s.replace(/_/g, ' ') : '—');
export const conditionLabel = (c?: string | null) => (c ? UNIT_CONDITION_LABELS[c as UnitCondition] ?? c.replace(/_/g, ' ') : '—');

export interface RefName {
  id: string | null;
  name: string;
}

export interface FreezerUnit {
  id: string;
  serial_number: string;
  model: RefName | null;
  depot: RefName | null;
  status: UnitStatus | string;
  status_display: string;
  condition: UnitCondition | string;
  deployment: { id: string; stage: string; retailer: { id: string | null; name: string; business_name: string } | null } | null;
  status_reason: string;
  notes: string;
  received_at: string;
  installed_at: string | null;
  retired_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UnitHistoryEntry {
  type: string;
  summary: string;
  from_status: string;
  to_status: string;
  reason: string;
  changes: Record<string, { from?: unknown; to?: unknown } | unknown> | null;
  deployment_id: string | null;
  actor: { label: string } | null;
  at: string;
}

export interface UnitFilters {
  status?: string;
  depot_id?: string;
  freezer_id?: string;
  condition?: string;
  search?: string;
  page?: number;
  page_size?: number;
}

export interface UnitInput {
  serial_number: string;
  freezer_id: string;
  depot_id: string;
  condition?: UnitCondition;
  notes?: string;
  received_at?: string;
}

export interface BulkRowError {
  row: number;
  serial_number: string;
  code: string;
  message: string;
}

export interface BulkResult {
  success: boolean;
  created: number;
  failed: number;
  items: FreezerUnit[];
  errors: BulkRowError[];
}

/**
 * Bulk import. The server answers 400 (not 2xx) when no row was created but
 * still sends the per-row errors, so this resolves with that body instead of
 * throwing when it has the bulk shape.
 */
export interface UnitPatch {
  depot_id?: string;
  condition?: UnitCondition;
  notes?: string;
  status?: 'available' | 'maintenance' | 'retired';
  reason?: string;
}

export const UNIT_CSV_HEADER = 'serial_number,model,depot,condition,notes';
export const UNIT_CSV_TEMPLATE = `${UNIT_CSV_HEADER}\nKBX-000123,Koolboks 200L Chest Freezer,Ikeja Depot,new,\n`;

// ── Depots ───────────────────────────────────────────────────────────────────

export interface Depot {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  phone: string;
  is_active: boolean;
  units?: { total: number; available: number };
  created_at: string;
  updated_at: string;
}

export interface DepotInput {
  name?: string;
  address?: string;
  city?: string;
  state?: string;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string;
  is_active?: boolean;
}

// ── Models ───────────────────────────────────────────────────────────────────

export interface InventoryModel {
  id: string;
  name: string;
  brand: string;
  model_number: string;
  capacity_litres: number | null;
  is_programme_eligible: boolean;
  retired: boolean;
  units: { total: number; available: number };
}

// ── Deployments ──────────────────────────────────────────────────────────────

export type DeploymentStage =
  | 'awaiting_allocation'
  | 'awaiting_replacement_decision'
  | 'allocated'
  | 'preparing'
  | 'ready_for_deployment'
  | 'awaiting_logistics_pickup'
  | 'in_transit'
  | 'awaiting_installation_confirmation'
  | 'installed'
  | 'awaiting_first_stock_order'
  | 'first_order_placed'
  | 'cancelled';

export const STAGE_LABELS: Record<DeploymentStage, string> = {
  awaiting_allocation: 'Awaiting allocation',
  awaiting_replacement_decision: 'Replacement decision',
  allocated: 'Unit allocated',
  preparing: 'Being prepared',
  ready_for_deployment: 'Ready for deployment',
  awaiting_logistics_pickup: 'Awaiting pickup',
  in_transit: 'In transit',
  awaiting_installation_confirmation: 'Awaiting confirmation',
  installed: 'Installed',
  awaiting_first_stock_order: 'Awaiting first order',
  first_order_placed: 'First order placed',
  cancelled: 'Cancelled',
};

export const stageLabel = (s?: string | null) => (s ? STAGE_LABELS[s as DeploymentStage] ?? s.replace(/_/g, ' ') : '—');

/** StatusBadge tone per stage. */
export const STAGE_TONE: Record<string, string> = {
  awaiting_allocation: 'pending',
  awaiting_replacement_decision: 'needs_info',
  allocated: 'assigned',
  preparing: 'preparing',
  ready_for_deployment: 'ready_for_dispatch',
  awaiting_logistics_pickup: 'ready_for_dispatch',
  in_transit: 'in_transit',
  awaiting_installation_confirmation: 'awaiting_confirmation',
  installed: 'completed',
  awaiting_first_stock_order: 'pending',
  first_order_placed: 'completed',
  cancelled: 'cancelled',
};

/** Board tabs: stages grouped the way the teams work them. */
export type StageGroup =
  | 'awaiting_allocation'
  | 'replacement'
  | 'preparing'
  | 'ready'
  | 'in_transit'
  | 'awaiting_confirmation'
  | 'awaiting_first_order'
  | 'first_order_placed'
  | 'cancelled'
  | 'all';

export const STAGE_GROUPS: { value: StageGroup; label: string; stages: DeploymentStage[] }[] = [
  { value: 'awaiting_allocation', label: 'Awaiting allocation', stages: ['awaiting_allocation'] },
  { value: 'replacement', label: 'Replacement decision', stages: ['awaiting_replacement_decision'] },
  { value: 'preparing', label: 'Allocated / preparing', stages: ['allocated', 'preparing'] },
  { value: 'ready', label: 'Ready & pickup', stages: ['ready_for_deployment', 'awaiting_logistics_pickup'] },
  { value: 'in_transit', label: 'In transit', stages: ['in_transit'] },
  { value: 'awaiting_confirmation', label: 'Awaiting confirmation', stages: ['awaiting_installation_confirmation'] },
  { value: 'awaiting_first_order', label: 'Installed / awaiting first order', stages: ['installed', 'awaiting_first_stock_order'] },
  { value: 'first_order_placed', label: 'First order placed', stages: ['first_order_placed'] },
  { value: 'cancelled', label: 'Cancelled', stages: ['cancelled'] },
  { value: 'all', label: 'All', stages: [] },
];

/** The happy path, for steppers. */
export const STAGE_STEPS: { stage: DeploymentStage; short: string }[] = [
  { stage: 'awaiting_allocation', short: 'Accepted' },
  { stage: 'allocated', short: 'Allocated' },
  { stage: 'preparing', short: 'Preparing' },
  { stage: 'ready_for_deployment', short: 'Ready' },
  { stage: 'in_transit', short: 'On the way' },
  { stage: 'awaiting_installation_confirmation', short: 'Installed' },
  { stage: 'awaiting_first_stock_order', short: 'Confirmed' },
  { stage: 'first_order_placed', short: 'First order' },
];

/** Index of a stage on STAGE_STEPS (-1 for cancelled). */
export function stageStepIndex(stage: string): number {
  switch (stage) {
    case 'awaiting_allocation':
    case 'awaiting_replacement_decision':
      return 0;
    case 'allocated':
      return 1;
    case 'preparing':
      return 2;
    case 'ready_for_deployment':
    case 'awaiting_logistics_pickup':
      return 3;
    case 'in_transit':
      return 4;
    case 'awaiting_installation_confirmation':
      return 5;
    case 'installed':
    case 'awaiting_first_stock_order':
      return 6;
    case 'first_order_placed':
      return 7;
    default:
      return -1;
  }
}

export interface ChecklistState {
  cleaned?: boolean;
  temperature_tested?: boolean;
  temperature_c?: number | null;
  accessories_included?: boolean;
  serial_verified?: boolean;
  notes?: string;
  updated_at?: string;
  updated_by?: string;
}

export const CHECKLIST_LABELS: Record<string, string> = {
  cleaned: 'Cleaned',
  temperature_tested: 'Temperature tested',
  accessories_included: 'Accessories included',
  serial_verified: 'Serial number verified',
};

export interface FirstOrderBlock {
  status: 'not_due' | 'awaiting' | 'placed';
  prompt: boolean;
  prompted_at: string | null;
  reminder_3d_at: string | null;
  reminder_7d_at: string | null;
  order_number: string | null;
  placed_at: string | null;
  days_since_installed: number | null;
}

export interface DeploymentRetailer {
  id: string | null;
  name: string;
  business_name: string;
  email: string;
  phone: string;
  location?: string;
}

export interface DeploymentRow {
  id: string;
  stage: DeploymentStage | string;
  stage_display: string;
  stage_note: string;
  account_id: string | null;
  retailer: DeploymentRetailer | null;
  model: RefName;
  original_model: RefName | null;
  unit: { id: string | null; serial_number: string; status: string | null } | null;
  depot: RefName | null;
  delivery: { id: string | null; status: string; status_display: string; expected_delivery_at: string | null } | null;
  replacement: {
    model: RefName;
    note: string;
    proposed_at: string | null;
    decision: 'accepted' | 'rejected' | null | string;
    decided_at: string | null;
  } | null;
  checklist: ChecklistState | null;
  checklist_complete: boolean;
  first_order: FirstOrderBlock;
  created_at: string;
  updated_at: string;
  allocated_at: string | null;
  preparation_started_at: string | null;
  ready_at: string | null;
  dispatched_at: string | null;
  delivered_at: string | null;
  installed_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string;
}

export interface DeploymentTimelineEntry {
  type: string;
  label: string;
  from_stage: string | null;
  to_stage: string | null;
  stage_display: string | null;
  at: string;
  note?: string;
  data?: Record<string, unknown>;
  actor?: { label: string } | null;
}

export interface ReplacementHistoryEntry {
  type: 'proposed' | 'decision';
  original_model?: string;
  proposed_model: string;
  decision?: string;
  note: string;
  actor: string | null;
  at: string;
}

export interface AvailableUnit {
  id: string;
  serial_number: string;
  condition: string;
  depot: RefName;
  distance_km: number | null;
}

export interface DeploymentDetail extends Omit<DeploymentRow, 'unit' | 'delivery'> {
  unit: FreezerUnit | null;
  delivery: {
    id: string | null;
    status: string;
    status_display: string;
    rider: { id: string | null; name: string; phone: string } | null;
    picked_up_at: string | null;
    delivered_at: string | null;
    expected_delivery_at: string | null;
    link: string;
  } | null;
  timeline: DeploymentTimelineEntry[];
  replacement_history: ReplacementHistoryEntry[];
  checklist_missing: string[];
  proofs: {
    serial_verified_at: string | null;
    installation_photo_url: string;
    delivery_code_verified_at: string | null;
    recipient_name: string;
    installation_confirmation: string | null;
    installation_confirmed_by: { id: string | null; name: string } | null;
    installation_note: string;
    installed_at: string | null;
  };
  available_units: AvailableUnit[];
  permissions: { inventory: boolean; replacement: boolean; manage: boolean };
}

export interface AvailabilityCounts {
  total: number;
  [status: string]: number;
}

export interface DeploymentOverview {
  stages: Record<string, number>;
  availability: {
    by_model: { model: RefName; units: AvailabilityCounts }[];
    by_depot: { depot: RefName & { is_active?: boolean }; units: AvailabilityCounts }[];
  };
  awaiting_allocation: number;
  allocations: number;
  replacements_pending: number;
  preparing: number;
  ready: number;
  pending_logistics: number;
  in_transit: number;
  awaiting_installation_confirmation: number;
  installed: number;
  outstanding_first_orders: number;
  first_orders_placed: number;
  cancelled: number;
}

type ActionRes = { success?: boolean; item: DeploymentDetail };
export interface ChecklistInput {
  cleaned?: boolean;
  temperature_tested?: boolean;
  temperature_c?: number | null;
  accessories_included?: boolean;
  serial_verified?: boolean;
  serial_number?: string;
  notes?: string;
}

// ── Retailer ─────────────────────────────────────────────────────────────────

export interface RetailerDeployment {
  id: string;
  stage: DeploymentStage | string;
  stage_display: string;
  model: RefName;
  replacement: { proposed_model: string; note: string; proposed_at: string | null } | null;
  serial_number: string | null;
  allocated_at: string | null;
  ready_at: string | null;
  dispatched_at: string | null;
  delivered_at: string | null;
  installed_at: string | null;
  expected_delivery_at: string | null;
  delivery: { id: string | null; status: string; status_display: string; tracking_link: string } | null;
  can_confirm_installation: boolean;
  first_order: FirstOrderBlock & { link: string };
  timeline: DeploymentTimelineEntry[];
}

/** Where the first-stock-order prompt sends the retailer (the server's `/retailer/marketplace` has no page here). */
export const MARKETPLACE_HREF = '/vendors';
export const marketplaceHref = (link?: string | null) => {
  if (!link || link.startsWith('/retailer/marketplace')) return MARKETPLACE_HREF;
  return link;
};

// ── Errors ───────────────────────────────────────────────────────────────────

/** Codes after which the detail should be refetched. */
export const retailerName = (r?: { business_name?: string; name?: string; email?: string; phone?: string } | null) =>
  r ? r.business_name || r.name || r.email || r.phone || 'Retailer' : '—';

export const DEPLOYMENT_ERROR_MESSAGES: Record<string, string> = {
  // Inventory
  invalid_serial: 'Serial numbers are 3–64 letters, digits, dots, dashes, slashes or underscores.',
  invalid_condition: 'Choose a condition: new, good, fair or needs repair.',
  model_not_found: 'That freezer model was not found.',
  depot_not_found: 'That depot was not found.',
  duplicate_serial: 'That serial number is already registered.',
  depot_inactive: 'That depot is deactivated. Reactivate it or choose another.',
  duplicate_name: 'A depot with this name already exists.',
  unit_in_deployment: 'This unit is in a deployment. Its status follows the deployment; release it first.',
  invalid_status: "A unit can't move to that status from where it is now.",
  reason_required: 'Give a reason (at least 3 characters).',
  too_many_rows: 'Import at most 500 units at a time.',
  // Deployments
  unit_unavailable: 'That unit is no longer available. The list has been refreshed.',
  model_mismatch: 'That unit is a different model from the one the retailer accepted.',
  unit_needs_repair: "That unit needs repair and can't be allocated.",
  already_allocated: 'That unit is already allocated to this deployment.',
  unit_not_found: 'That unit was not found.',
  no_matching_unit: 'No available unit of this model is in stock. Add stock or propose a replacement model.',
  no_allocation: 'No unit is allocated to this deployment.',
  same_model: 'Propose a different model from the one the retailer accepted.',
  freezer_retired: 'That freezer model is retired. Choose another.',
  serial_required: "Scan or enter the unit's serial number to verify it.",
  serial_mismatch: "That serial number doesn't match the allocated unit.",
  checklist_incomplete: 'Complete the preparation checklist first.',
  delivery_exists: 'This deployment already has an active delivery.',
  delivery_active: 'Logistics holds this freezer. Cancel the delivery in logistics first.',
  depot_missing: "The allocated unit's depot no longer exists.",
  invalid_stage: 'This deployment has moved on. The page has been refreshed.',
  status_changed: 'This deployment changed meanwhile. The page has been refreshed.',
  cannot_confirm: 'The installation can only be confirmed once the freezer has been delivered and installed.',
  not_found: 'Not found. It may have been removed.',
  permission_denied: "You don't have permission to do that.",
  not_a_retailer: 'The freezer programme is available to retailer accounts only.',
};
