import { baseApi } from './baseApi';
import { apiBaseUrl } from '@/utils/apiBase';
import { TOKEN_KEY } from '@/utils/storageKeys';

// Scrap4New (API: /api/v1/scrap4new, src/modules/scrap4new): trade-in
// evaluations of old freezers, refrigerators, solar panels and batteries for a
// new Koolboks freezer. Every answer is already limited to what the person may
// see (everyone's evaluations, or their own).

export type S4nStatus =
	// Before the customer has a price (only when the Scrap Team prices evaluations: Scrap settings).
	| 'submitted'
	| 'under_evaluation'
	| 'price_approval'
	| 'offer_generated'
	| 'needs_time'
	| 'price_review'
	| 'accepted'
	| 'freezer_selection'
	| 'koolbuy_form'
	| 'credit_assessment'
	| 'debit_mandate'
	| 'sales_order'
	| 'delivery_scheduled'
	| 'completed'
	| 'declined'
	| 'closed';
export type S4nDecision = 'pending' | 'accepted' | 'rejected' | 'needs_time';
export type S4nEvaluationType = 'freezer_only' | 'freezer_components' | 'components_only';
export type S4nPurchaseType = 'outright' | 'installmental';
export type S4nAction = 'view' | 'create' | 'edit' | 'delete';

export const S4N_STATUS_LABEL: Record<S4nStatus | 'new_evaluation', string> = {
	new_evaluation: 'Evaluation',
	submitted: 'Submitted',
	under_evaluation: 'Under evaluation',
	price_approval: 'Awaiting price approval',
	offer_generated: 'Price issued',
	needs_time: 'Needs time',
	price_review: 'Price review',
	accepted: 'Customer accepted',
	freezer_selection: 'Freezer selection',
	koolbuy_form: 'KoolBuy form',
	credit_assessment: 'Credit assessment',
	debit_mandate: 'Debit mandate',
	sales_order: 'Sales order',
	delivery_scheduled: 'Delivery scheduled',
	completed: 'Delivery completed',
	declined: 'Declined',
	closed: 'Cancelled',
};
/** Statuses before the customer has a price. */
export const S4N_PRICING_STATUSES: S4nStatus[] = ['submitted', 'under_evaluation', 'price_approval'];
export const EVALUATION_TYPE_LABEL: Record<S4nEvaluationType, string> = {
	freezer_only: 'Freezer only',
	freezer_components: 'Freezer + components',
	components_only: 'Components only',
};
export const DECISION_LABEL: Record<S4nDecision, string> = { pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected', needs_time: 'Needs time' };

export interface S4nMe {
	department: 'SCRAP4NEW';
	/** Sees every agent's evaluations (otherwise their own). */
	all: boolean;
	userId: string;
	can: Record<string, Record<S4nAction, boolean>>;
}

export interface S4nPrice {
	category: 'equipment' | 'solar_panel' | 'battery';
	itemType: string;
	size: string;
	condition: string;
	price: number;
	/** Whose price it is for the place asked: the state's, its region's or everywhere's. */
	from?: 'state' | 'region' | 'everywhere';
}

export interface S4nOptions {
	states: string[];
	referralSources: string[];
	colours: string[];
	cleanliness: string[];
	dentLevels: string[];
	rustLevels: string[];
	equipmentTypes: ('Refrigerator' | 'Freezer')[];
	capacities: string[];
	/** Freezer sizes: a freezer of N litres is in the last band starting at or below N. */
	capacityBands: { label: string; minLitres: number }[];
	regions: { id: string; name: string; states: string[] }[];
	/** The region of the state asked for (?state=), whose prices these are. */
	region: { id: string; name: string } | null;
	/** The agent's role as the evaluation form asks it. */
	agentRoles: string[];
	batteryCapacities: string[];
	newFreezerTypes: string[];
	installmentMonths: number[];
	insuranceRate: number;
	defaultLogistics: number;
	minPriceFor25: number;
	koolbuyFormUrl: string;
	statusLabels: Record<string, string>;
	brands: string[];
	/** Active prices for the place: price items live with these (the API prices them again on save). */
	prices: S4nPrice[];
}

export interface S4nMedia {
	ref: string;
	kind: 'photo' | 'video';
	/** A short-lived link (minutes); missing if the file is gone. */
	url?: string | null;
}

export interface S4nEquipmentInput {
	equipmentType: 'Refrigerator' | 'Freezer';
	brand?: string;
	capacity: string;
	/** A freezer's size in litres (its band comes from it). */
	capacityLitres?: number | null;
	colour?: string;
	workingCondition: 'Working' | 'Not Working';
	cleanliness?: string;
	dentLevel?: string;
	rustLevel?: string;
	notes?: string;
	media: S4nMedia[];
}
export interface S4nComponentInput {
	componentType: 'solar_panel' | 'battery';
	quantity: number;
	workingCondition: 'working' | 'non_working';
	panelWattage?: number | null;
	batteryType?: 'tubular' | 'lithium_ion' | null;
	batteryCapacity?: string | null;
	yearsOfUse?: number | null;
	media: S4nMedia[];
}
export interface S4nEquipment extends S4nEquipmentInput {
	id: string;
	label: string;
	price: number;
}
export interface S4nComponent extends S4nComponentInput {
	id: string;
	label: string;
	price: number;
}

export interface S4nDraft {
	evaluationType: S4nEvaluationType;
	customerName: string;
	businessName?: string;
	customerPhone: string;
	businessAddress?: string;
	state: string;
	lga?: string;
	city?: string;
	gps?: string;
	/** The agent: picked from Angaza or the CRM, or typed in (agentName). */
	agentAngazaId?: string;
	agentStaffId?: string;
	agentName?: string;
	agentPhone?: string;
	agentRole?: string;
	businessUnit?: string;
	date?: string;
	time?: string;
	referralSource?: string;
	equipment: S4nEquipmentInput[];
	components: S4nComponentInput[];
	aiSummary?: string;
}

/** The new freezer's cost (s4n.pricing.js planFor). Instalment fields are missing for outright. */
export interface S4nPlan {
	purchaseType: S4nPurchaseType;
	price: number;
	tradeIn: number;
	logistics: number;
	totalCost?: number;
	totalInitial: number;
	unlockPrice: number;
	tradeInUnused: number;
	downpaymentPercent?: number;
	downpaymentForced?: boolean;
	months?: number;
	monthlyRate?: number;
	insurance?: number;
	downpayment?: number;
	downpaymentPlusInsurance?: number;
	cashDownpayment?: number;
	remainingBalance?: number;
	totalInterest?: number;
	totalRepayments?: number;
	monthlyRepayment?: number;
}

export interface S4nEvaluation {
	id: string;
	code: string;
	status: S4nStatus;
	statusLabel: string;
	customerDecision: S4nDecision;
	workflowStage: number;
	evaluationType: S4nEvaluationType;
	customerName: string;
	businessName: string | null;
	customerPhone: string;
	businessAddress: string | null;
	state: string;
	lga: string | null;
	city: string | null;
	gps: string | null;
	region: { id: string; name: string | null } | null;
	businessUnit: string | null;
	agent: { id: string; name: string; phone: string | null; angazaId: string | null; role: string | null };
	/** Who recorded it (an agent may be picked by a coordinator). */
	submittedBy: string | null;
	date: string;
	time: string | null;
	referralSource: string | null;
	/** The offer when it was made (before any price query). */
	systemOffer: number;
	tradeInOffer: number;
	freezerCount: number;
	componentCount: number;
	workingCount: number;
	aiSummary: string | null;
	newFreezer: { type: string; brand: string | null; size: string | null; price: number | null } | null;
	purchaseType: S4nPurchaseType | null;
	plan: S4nPlan | null;
	credit: { status: 'pending' | 'approved' | 'rejected'; submittedAt: string | null; reviewedAt: string | null; reviewedBy: string | null; note: string | null } | null;
	delivery: { date?: string; time?: string | null; pickupLocation?: string | null; dropoffLocation?: string | null; notes?: string | null; aganzaId?: string; completionDate?: string; officerName?: string | null } | null;
	closedReason: string | null;
	declinedReason: string | null;
	/** The evaluation checklist as the Scrap Team ticked it (A3). */
	criteria: { checks: Record<string, boolean>; score: number; total: number } | null;
	/** Who on the Scrap Team is pricing it. */
	evaluator: { id: string; name: string | null } | null;
	priceConfirmationId: string | null;
	/** The Angaza prospect (BRD FR-13): needed before the sales order. */
	prospect: { angazaProspectId: string; angazaLink: string | null; scrapTagged: boolean; confirmationAttached: boolean; at: string | null; by: string | null } | null;
	/** Brands on its equipment (lists only). */
	brands?: string[] | null;
	times: {
		created: string;
		submitted: string | null;
		evaluationStarted: string | null;
		offerGenerated: string | null;
		accepted: string | null;
		freezerSelected: string | null;
		koolbuyFormConfirmed: string | null;
		creditSubmitted: string | null;
		creditReviewed: string | null;
		debitMandateCompleted: string | null;
		salesOrderCreated: string | null;
		deliveryScheduled: string | null;
		deliveryCompleted: string | null;
		updated: string;
	};
}

export interface S4nEvent {
	id: string;
	kind: string;
	from: string | null;
	to: string | null;
	note: string | null;
	actor: { id: string; name: string } | null;
	at: string;
}

export interface S4nPriceQuery {
	id: string;
	evaluationId: string;
	evaluationCode: string | null;
	customerName: string | null;
	agent: { id: string; name: string | null } | null;
	systemOffer: number;
	expectedPrice: number;
	requestedFreezer: string | null;
	reason: string | null;
	agentComments: string | null;
	status: 'pending' | 'approved' | 'rejected';
	revisedPrice: number | null;
	managerResponse: string | null;
	reviewedBy: { id: string; name: string | null } | null;
	reviewedAt: string | null;
	createdAt: string;
}

export interface S4nOrder {
	id: string;
	orderNumber: string;
	evaluationId: string;
	evaluationCode: string | null;
	customerName: string;
	newFreezer: { type: string | null; brand: string | null; size: string | null; price: number | null };
	tradeInValue: number;
	totalAmount: number;
	purchaseType: S4nPurchaseType | null;
	status: 'open' | 'delivery_scheduled' | 'delivered';
	agent: { id: string; name: string } | null;
	createdAt: string;
}

export interface S4nEvaluationDetail extends S4nEvaluation {
	/** The journey for its purchase type (instalments when not chosen yet), from "Offer generated". */
	stages: { key: string; label: string }[];
	equipment: S4nEquipment[];
	components: S4nComponent[];
	priceQueries: S4nPriceQuery[];
	salesOrder: S4nOrder | null;
	events: S4nEvent[];
	/** Every price given, newest first. */
	priceConfirmations: S4nPriceConfirmation[];
	scrapTag: string;
	priceApprovalThreshold: number;
	/** Its old units after the swap (BRD Flow 2). */
	units: S4nUnit[];
}

/** The standard evaluation criteria (Scrap settings). */
export interface S4nCriterion {
	id: string;
	label: string;
	points: number;
}

export type S4nUnitStatus =
	| 'prospected'
	| 'awaiting_pickup'
	| 'at_aggregation'
	| 'to_warehouse'
	| 'received'
	| 'pending_transfer'
	| 'processing'
	| 'obsolete_review'
	| 'obsolete'
	| 'in_lot'
	| 'sold'
	| 'withdrawn';
export const S4N_UNIT_STATUS_LABEL: Record<S4nUnitStatus, string> = {
	prospected: 'Prospected (with the customer)',
	awaiting_pickup: 'Awaiting pickup',
	at_aggregation: 'Dropped at a point (to register)',
	to_warehouse: 'On the way',
	received: 'Available in stock',
	pending_transfer: 'Pending transfer',
	processing: 'Processing',
	obsolete_review: 'Awaiting obsolete approval',
	obsolete: 'Obsolete',
	in_lot: 'In a lot',
	sold: 'Sold',
	withdrawn: 'Withdrawn (evaluation closed)',
};
/** Held somewhere: the inventory. */
export const S4N_STOCK_STATUSES: S4nUnitStatus[] = ['at_aggregation', 'to_warehouse', 'received', 'pending_transfer', 'processing', 'obsolete_review', 'obsolete'];
export type S4nLocationKind = 'aggregation_point' | 'warehouse' | 'application_point' | 'collection_point';
export const S4N_LOCATION_KIND_LABEL: Record<S4nLocationKind, string> = {
	warehouse: 'Warehouse',
	application_point: 'Application point',
	aggregation_point: 'Aggregation point',
	collection_point: 'Collection point',
};
export type S4nMediaStage = 'prospecting' | 'collection' | 'delivery' | 'inventory' | 'transfer' | 'obsolete' | 'other';
export const S4N_MEDIA_STAGE_LABEL: Record<S4nMediaStage, string> = {
	prospecting: 'Prospecting (the agent)',
	collection: 'Collection (Logistics)',
	delivery: 'Drop-off (Logistics)',
	inventory: 'Received (Inventory)',
	transfer: 'Moves',
	obsolete: 'Obsolete request',
	other: 'Earlier photos',
};

/** A warehouse, or an application, aggregation or collection point. */
export interface S4nLocation {
	id: string;
	kind: S4nLocationKind;
	name: string;
	state: string | null;
	region?: { id: string; name: string | null } | null;
	address: string | null;
	contactName: string | null;
	contactPhone: string | null;
	active: boolean;
}

/** One old unit collected (SU-YYYY-NNNNN), followed to the warehouse. */
export interface S4nUnit {
	id: string;
	code: string;
	evaluationId: string | null;
	evaluationCode: string | null;
	agentName: string | null;
	customerName: string | null;
	description: string;
	unitType: string | null;
	capacity: string | null;
	capacityLitres: number | null;
	condition: string | null;
	state: string | null;
	region: { id: string; name: string | null } | null;
	/** Who has it now. */
	holder: { id: string; name: string | null } | null;
	receivedBy: { id: string; name: string | null } | null;
	previousStatus: S4nUnitStatus | null;
	processingStartedAt: string | null;
	obsolete: {
		reason: string | null;
		requestedBy: { id: string; name: string | null } | null;
		requestedAt: string | null;
		decidedBy: { id: string; name: string | null } | null;
		decidedAt: string | null;
		note: string | null;
	} | null;
	verification: { result: 'match' | 'mismatch'; note: string | null; by: { id: string; name: string | null } | null; at: string | null } | null;
	scrapTag: string;
	status: S4nUnitStatus;
	statusLabel: string;
	locationKind: 'customer' | S4nLocationKind | 'in_transit' | 'sold';
	location: { id: string; name: string | null; kind: string | null } | null;
	pickedUpAt: string | null;
	heldSince: string | null;
	daysHeld: number | null;
	pickupScheduledFor: string | null;
	receivedAt: string | null;
	receivedCondition: string | null;
	weightKg: number | null;
	media: S4nMedia[];
	exception: boolean;
	exceptionNote: string | null;
	exceptionResolved: 'linked' | 'found_stock' | null;
	createdAt: string;
	updatedAt: string;
}
export interface S4nUnitTransfer {
	id: string;
	status: 'in_transit' | 'received' | 'cancelled';
	from: { id: string; name: string | null } | null;
	to: { id: string; name: string | null };
	initiatedBy: { id: string; name: string | null };
	handedOverBy: { id: string | null; name: string | null } | null;
	carrierName: string | null;
	note: string | null;
	receivedBy: { id: string; name: string | null } | null;
	receivedAt: string | null;
	receiptNote: string | null;
	at: string;
}
export type S4nEvidence = S4nMedia & { at: string; by: { id: string; name: string | null } | null };
export interface S4nUnitDetail extends S4nUnit {
	/** Photos and videos by the stage they were taken at. */
	evidence: Record<S4nMediaStage, S4nEvidence[]>;
	transfers: S4nUnitTransfer[];
	events: { id: string; kind: string; from: string | null; to: string | null; location: string | null; note: string | null; actor: { id: string; name: string } | null; at: string }[];
}

export interface S4nStockTotals {
	total: number;
	available: number;
	toRegister: number;
	pendingTransfer: number;
	processing: number;
	obsolete: number;
}
export interface S4nInventory {
	data: (S4nUnit & { photo: string | null })[];
	totals: S4nStockTotals;
	byRegion: ({ id: string | null; name: string } & S4nStockTotals)[];
	byLocation: ({ id: string | null; name: string } & S4nStockTotals)[];
}

/** A scrap vendor who buys lots (BRD C1). */
export interface S4nVendor {
	id: string;
	name: string;
	contactName: string | null;
	phone: string | null;
	email: string | null;
	materials: string | null;
	rating: number | null;
	notes: string | null;
	active: boolean;
	lotsBought?: number;
	totalPaid?: number;
	offers?: number;
}

export type S4nLotStatus = 'open' | 'quoted' | 'awaiting_approval' | 'sold' | 'collected' | 'paid' | 'closed' | 'cancelled';
export interface S4nLotPayment {
	amount: number;
	date: string;
	method: string;
	reference: string | null;
	media: S4nMedia[];
}
/** A lot of warehouse units sold to one vendor: LOT-YYYY-NNNN (BRD C2-C5). */
export interface S4nLot {
	id: string;
	code: string;
	status: S4nLotStatus;
	statusLabel: string;
	notes: string | null;
	vendor: { id: string; name: string | null } | null;
	agreedPrice: number | null;
	approvalNote: string | null;
	approval: { by: string; name: string | null; at: string; note: string | null } | null;
	collection: { date: string; quantity: number; collectorName: string; vehicle: string | null; note: string | null } | null;
	payment: S4nLotPayment | null;
	revenue: number | null;
	cost: number | null;
	net: number | null;
	unitCount?: number;
	/** Set when the lot sells a material notice's items (Flow 3). */
	notice: { id: string; code: string | null; items?: number } | null;
	totalWeightKg?: number;
	createdAt: string;
	updatedAt: string;
	closedAt: string | null;
}
export interface S4nLotQuote {
	id: string;
	vendor: { id: string; name: string; email: string | null };
	status: 'requested' | 'offered' | 'declined' | 'selected' | 'not_selected';
	amount: number | null;
	note: string | null;
	offeredVia: 'link' | 'team' | null;
	requestedAt: string;
	offeredAt: string | null;
}
/** One item line on a material notice (Flow 3). */
export interface S4nMaterialItem {
	id: string;
	description: string;
	partNumber: string | null;
	quantity: number;
	unit: string;
	condition: string | null;
	weightKg: number | null;
	classification: string | null;
}
export type S4nNoticeStatus = 'raised' | 'verified' | 'rejected' | 'in_sale' | 'to_write_off' | 'written_off';
/** A material notice for bad or obsolete warehouse components: MN-YYYY-NNNN (BRD Flow 3). */
export interface S4nNotice {
	id: string;
	code: string;
	status: S4nNoticeStatus;
	statusLabel: string;
	reason: string;
	location: { id: string; name: string | null } | null;
	raisedBy: { id: string; name: string | null } | null;
	verifiedBy: { id: string; name: string | null } | null;
	verifiedAt: string | null;
	verifyNote: string | null;
	lot: { id: string; code: string; status: S4nLotStatus; vendorName: string | null; agreedPrice: number | null; revenue: number | null; paymentReference: string | null } | null;
	writtenOffBy: { id: string; name: string | null } | null;
	writtenOffAt: string | null;
	writeOffRef: string | null;
	writeOffNote: string | null;
	itemCount: number;
	totalQuantity: number;
	createdAt: string;
	updatedAt: string;
}
export interface S4nNoticeDetail extends S4nNotice {
	media: S4nMedia[];
	items: S4nMaterialItem[];
	events: { id: string; kind: string; note: string | null; actor: { id: string; name: string } | null; at: string }[];
}
export type S4nMaterialInput = { description: string; partNumber?: string; quantity: number; unit: 'pcs' | 'kg' | 'm' | 'sets' | 'boxes'; condition?: string; weightKg?: number | null };

export interface S4nLotDetail extends S4nLot {
	/** A materials lot (Flow 3): the notice's item lines; units is empty. */
	items: S4nMaterialItem[];
	units: { id: string; code: string; description: string; customerName: string | null; weightKg: number | null; status: S4nUnitStatus; saleAmount: number | null; saleCost: number | null; evaluationId: string | null; evaluationCode: string | null }[];
	quotes: S4nLotQuote[];
	events: { id: string; kind: string; note: string | null; actor: { id: string; name: string } | null; at: string }[];
}

/** One version of an evaluation's price: PC-YYYY-NNNNN. */
export interface S4nPriceConfirmation {
	id: string;
	reference: string;
	version: number;
	amount: number;
	/** What the pricing rules said. */
	suggested: number | null;
	source: 'rules' | 'evaluation' | 'query_revised' | 'query_stands';
	sourceLabel: string;
	note: string | null;
	status: 'awaiting_approval' | 'issued' | 'sent_back' | 'superseded';
	evaluator: { id: string; name: string | null } | null;
	approver: { id: string; name: string | null } | null;
	approvedAt: string | null;
	approvalNote: string | null;
	validUntil: string | null;
	queryId: string | null;
	evaluationId: string;
	evaluationCode?: string;
	customerName?: string;
	agentName?: string;
	createdAt: string;
}

export interface S4nSettings {
	/** On: evaluations wait for the Scrap Team to price them. Off: the pricing rules price them at once. */
	teamPricing: boolean;
	scrapTag: string;
	priceApprovalThreshold: number;
	lotApprovalThreshold: number;
	queryResponseHours: number;
	holdingLimitDays: number;
	validityDays: number;
	criteria: S4nCriterion[];
	updatedAt: string;
}

export interface S4nQueue {
	toPrice: S4nEvaluation[];
	awaitingApproval: S4nPriceConfirmation[];
}

export interface S4nList<T> {
	data: T[];
	pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface S4nListArgs {
	search?: string;
	status?: string;
	state?: string;
	regionId?: string;
	agentId?: string;
	decision?: S4nDecision;
	from?: string;
	to?: string;
	page?: number;
	limit?: number;
}

export interface S4nDashboard {
	tiles: {
		total: number;
		today: number;
		accepted: number;
		rejected: number;
		needsTime: number;
		priceQueriesPending: number;
		awaitingPrice: number;
		declined: number;
		creditPending: number;
		deliveryPending: number;
		completed: number;
		totalOffer: number;
		avgOffer: number;
		acceptanceRate: number;
		/** Average hours from evaluation to the customer accepting; null when nobody has. */
		avgHoursToAccept: number | null;
	};
	charts: {
		byDay: { day: string; value: number }[];
		condition: { label: string; value: number }[];
		equipmentType: { label: string; value: number }[];
		capacity: { label: string; value: number }[];
		brands: { label: string; value: number }[];
	};
	recent: S4nEvaluation[];
}

export interface S4nPipeline {
	/** Every status in board order, with its count and value; droppable = can be set by dragging. */
	stages: { key: S4nStatus; label: string; count: number; value: number; droppable: boolean }[];
	data: S4nEvaluation[];
}

/** The filters the dashboards and reports share (spec §12): date, region, state, place, agent, capacity. */
export interface S4nFilters {
	from?: string;
	to?: string;
	regionId?: string;
	state?: string;
	locationId?: string;
	agentId?: string;
	capacity?: string;
}

export interface S4nOperations {
	sales: { registered: number; qualified: number; converted: number; conversionRate: number; qualifiedRate: number };
	agents: { agent: { id: string; name: string }; prospects: number; submitted: number; collected: number }[];
	evaluations: { pending: number; completed: number; approved: number; rejected: number };
	regional: { region: string; state: string; collected: number; delivered: number }[];
	logistics: { pendingCollections: number; pendingDeliveries: number; pendingTransfers: number; transfersDone: number };
	inventory: { total: number; available: number; pendingTransfer: number; obsolete: number };
	/** Null for someone who only sees their own (an agent). */
	approvals: { pending: number; completed: number; pricePending: number; obsoletePending: number } | null;
	overall: { registered: number; collected: number; received: number; processed: number };
}

export interface S4nAgentRow {
	rank: number;
	agent: { id: string; name: string };
	evaluations: number;
	accepted: number;
	rejected: number;
	completed: number;
	totalOffer: number;
	acceptedValue: number;
	salesValue: number;
	avgOffer: number;
	acceptanceRate: number;
	completionRate: number;
}

export interface S4nReportDef {
	key: string;
	label: string;
	about: string;
}
export interface S4nReport extends S4nReportDef {
	columns: { key: string; label: string }[];
	/** Rows keyed by column; `id` is the evaluation's (to open it). */
	rows: (Record<string, string | number | null> & { id?: string })[];
	totals: { records: number; value: number };
}

export interface S4nRule {
	id: string;
	category: 'equipment' | 'solar_panel' | 'battery';
	itemType: string;
	size: string;
	condition: string;
	price: number;
	active: boolean;
	/** Where it applies: a region, or a state (beats its region); neither = everywhere. */
	region: { id: string; name: string | null } | null;
	state: string | null;
	updatedAt: string;
	updatedBy: { id: string; name: string | null } | null;
}

export interface S4nPriceChange {
	id: string;
	ruleId: string | null;
	category: S4nRule['category'];
	itemType: string;
	size: string;
	condition: string;
	/** The state or region it was for (null: everywhere). */
	place: string | null;
	action: 'added' | 'changed' | 'switched_off' | 'switched_on' | 'removed';
	oldPrice: number | null;
	newPrice: number | null;
	by: { id: string; name: string | null } | null;
	at: string;
}

export interface S4nRegion {
	id: string;
	name: string;
	code: string | null;
	active: boolean;
	states: string[];
	used: { evaluations: number; locations: number; prices: number };
}

export interface S4nBand {
	id: string;
	label: string;
	minLitres: number;
	active: boolean;
	/** Prices that use it (a band with prices can only be switched off). */
	used: number;
}

export interface S4nAgentOption {
	/** US… on Angaza (null: a CRM person or a DSA, before Angaza's agents are synced). */
	angazaId: string | null;
	staffId: string | null;
	name: string;
	phone: string | null;
	role: string | null;
	angazaRole: string | null;
	businessUnit: string | null;
}

export interface S4nAngazaAgents {
	configured: boolean;
	active: number;
	total: number;
	/** Linked to a CRM account or a field contact. */
	linked: number;
	syncedAt: string | null;
}

export interface S4nBrand {
	id: string;
	name: string;
	active: boolean;
	/** Assessments that use it (a used brand can only be switched off). */
	used: number;
}

export interface S4nSelection {
	type: string;
	brand?: string;
	size?: string;
	price: number;
	logistics?: number;
	purchaseType: S4nPurchaseType;
	downpaymentPercent?: 25 | 35;
	months?: number;
}

const qs = (args: object) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) {
		if (v === undefined || v === null || v === '') continue;
		p.append(k, String(v));
	}
	const s = p.toString();
	return s ? `?${s}` : '';
};

const TAG = { type: 'Scrap4New' as const, id: 'LIST' };
const one = (id: string) => [TAG, { type: 'Scrap4New' as const, id }];
const URL_ = (p: string) => `api/v1/scrap4new${p}`;

export const scrap4newApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getS4nMe: builder.query<{ data: S4nMe }, void>({ query: () => URL_('/me'), providesTags: [TAG] }),
		/** The form's lists; with a state, that place's prices. */
		getS4nOptions: builder.query<{ data: S4nOptions }, string | void>({ query: (state) => URL_(`/options${state ? qs({ state }) : ''}`), providesTags: [TAG] }),
		getS4nAgentOptions: builder.query<{ source: 'angaza' | 'crm'; data: S4nAgentOption[] }, void>({ query: () => URL_('/agent-options?limit=2000'), providesTags: [TAG] }),
		getS4nAngazaAgents: builder.query<{ data: S4nAngazaAgents }, void>({ query: () => URL_('/angaza-agents'), providesTags: [TAG] }),
		syncS4nAngazaAgents: builder.mutation<{ data: { total: number; added: number; archived: number; matched: number; status: S4nAngazaAgents } }, void>({
			query: () => ({ url: URL_('/angaza-agents/sync'), method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		getS4nRegions: builder.query<{ data: S4nRegion[] }, void>({ query: () => URL_('/regions'), providesTags: [TAG] }),
		saveS4nRegion: builder.mutation<{ data: S4nRegion }, { id?: string; name?: string; code?: string | null; active?: boolean; states?: string[] }>({
			query: ({ id, ...body }) => ({ url: URL_(id ? `/regions/${id}` : '/regions'), method: id ? 'PATCH' : 'POST', body }),
			invalidatesTags: [TAG],
		}),
		deleteS4nRegion: builder.mutation<{ data: { id: string } }, string>({
			query: (id) => ({ url: URL_(`/regions/${id}`), method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		getS4nBands: builder.query<{ data: S4nBand[] }, void>({ query: () => URL_('/capacity-bands'), providesTags: [TAG] }),
		saveS4nBand: builder.mutation<{ data: S4nBand }, { id?: string; label?: string; minLitres?: number; active?: boolean }>({
			query: ({ id, ...body }) => ({ url: URL_(id ? `/capacity-bands/${id}` : '/capacity-bands'), method: id ? 'PATCH' : 'POST', body }),
			invalidatesTags: [TAG],
		}),
		deleteS4nBand: builder.mutation<{ data: { id: string } }, string>({
			query: (id) => ({ url: URL_(`/capacity-bands/${id}`), method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		getS4nPriceHistory: builder.query<S4nList<S4nPriceChange>, { ruleId?: string; page?: number; limit?: number }>({
			query: (args) => URL_(`/pricing/history${qs(args)}`),
			providesTags: [TAG],
		}),
		getS4nDashboard: builder.query<{ data: S4nDashboard }, S4nFilters>({
			query: (args) => URL_(`/dashboard${qs(args)}`),
			providesTags: [TAG],
		}),
		getS4nEvaluations: builder.query<S4nList<S4nEvaluation> & { states: string[] }, S4nListArgs>({
			query: (args) => URL_(`/evaluations${qs(args)}`),
			providesTags: [TAG],
		}),
		getS4nEvaluation: builder.query<{ data: S4nEvaluationDetail }, string>({ query: (id) => URL_(`/evaluations/${id}`), providesTags: (_r, _e, id) => one(id) }),
		uploadS4nFile: builder.mutation<{ data: S4nMedia & { contentType: string; url: string } }, File>({
			query: (file) => {
				const body = new FormData();
				body.append('file', file, file.name || 'photo.jpg');
				return { url: URL_('/uploads'), method: 'POST', body };
			},
		}),
		getS4nSummary: builder.mutation<{ data: { summary: string; ai: boolean; total: number } }, S4nDraft>({
			query: (body) => ({ url: URL_('/summary'), method: 'POST', body }),
		}),
		createS4nEvaluation: builder.mutation<{ data: S4nEvaluation }, S4nDraft>({
			query: (body) => ({ url: URL_('/evaluations'), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		s4nDecide: builder.mutation<{ data: S4nEvaluation }, { id: string; decision: 'accepted' | 'needs_time' }>({
			query: ({ id, decision }) => ({ url: URL_(`/evaluations/${id}/decision`), method: 'POST', body: { decision } }),
			invalidatesTags: [TAG],
		}),
		s4nSelectFreezer: builder.mutation<{ data: S4nEvaluation }, { id: string } & S4nSelection>({
			query: ({ id, ...body }) => ({ url: URL_(`/evaluations/${id}/selection`), method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
		s4nKoolbuyForm: builder.mutation<{ data: S4nEvaluation }, { id: string; confirm: boolean }>({
			query: ({ id, confirm }) => ({ url: URL_(`/evaluations/${id}/koolbuy-form`), method: 'POST', body: { confirm } }),
			invalidatesTags: [TAG],
		}),
		s4nReselect: builder.mutation<{ data: S4nEvaluation }, string>({
			query: (id) => ({ url: URL_(`/evaluations/${id}/reselect`), method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		s4nReviewCredit: builder.mutation<{ data: S4nEvaluation }, { id: string; decision: 'approve' | 'reject'; note?: string }>({
			query: ({ id, ...body }) => ({ url: URL_(`/evaluations/${id}/credit`), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		s4nDebitMandate: builder.mutation<{ data: S4nEvaluation }, string>({
			query: (id) => ({ url: URL_(`/evaluations/${id}/debit-mandate`), method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		s4nSalesOrder: builder.mutation<{ data: S4nEvaluation; order: S4nOrder }, string>({
			query: (id) => ({ url: URL_(`/evaluations/${id}/sales-order`), method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		s4nScheduleDelivery: builder.mutation<{ data: S4nEvaluation }, { id: string; date: string; time?: string; pickupLocation?: string; dropoffLocation?: string; notes?: string }>({
			query: ({ id, ...body }) => ({ url: URL_(`/evaluations/${id}/delivery`), method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
		s4nCompleteDelivery: builder.mutation<{ data: S4nEvaluation }, { id: string; aganzaId: string; completionDate: string; officerName?: string }>({
			query: ({ id, ...body }) => ({ url: URL_(`/evaluations/${id}/delivery/complete`), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		s4nClose: builder.mutation<{ data: S4nEvaluation }, { id: string; reason: string }>({
			query: ({ id, reason }) => ({ url: URL_(`/evaluations/${id}/close`), method: 'POST', body: { reason } }),
			invalidatesTags: [TAG],
		}),
		s4nReopen: builder.mutation<{ data: S4nEvaluation }, string>({
			query: (id) => ({ url: URL_(`/evaluations/${id}/reopen`), method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		getS4nPipeline: builder.query<{ data: S4nPipeline }, { search?: string; agentId?: string; state?: string }>({
			query: (args) => URL_(`/pipeline${qs(args)}`),
			providesTags: [TAG],
		}),
		s4nMove: builder.mutation<{ data: S4nEvaluation }, { id: string; status: S4nStatus }>({
			query: ({ id, status }) => ({ url: URL_(`/evaluations/${id}/move`), method: 'POST', body: { status } }),
			invalidatesTags: [TAG],
		}),
		getS4nPriceQueries: builder.query<{ data: S4nPriceQuery[]; counts: Record<'pending' | 'approved' | 'rejected', number> }, { status?: 'pending' | 'approved' | 'rejected' | 'all'; search?: string }>({
			query: (args) => URL_(`/price-queries${qs(args)}`),
			providesTags: [TAG],
		}),
		submitS4nPriceQuery: builder.mutation<{ data: S4nPriceQuery; evaluation: S4nEvaluation }, { evaluationId: string; expectedPrice: number; requestedFreezer?: string; reason?: string; agentComments?: string }>({
			query: (body) => ({ url: URL_('/price-queries'), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		reviewS4nPriceQuery: builder.mutation<{ data: S4nPriceQuery; evaluation: S4nEvaluation }, { id: string; decision: 'approve' | 'reject'; revisedPrice?: number | null; response?: string }>({
			query: ({ id, ...body }) => ({ url: URL_(`/price-queries/${id}/review`), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		// BRD Flow 1: the Scrap Team prices evaluations, the Lead approves above the threshold.
		getS4nSettings: builder.query<{ data: S4nSettings }, void>({ query: () => URL_('/settings'), providesTags: [TAG] }),
		updateS4nSettings: builder.mutation<{ data: S4nSettings }, Partial<Omit<S4nSettings, 'updatedAt'>>>({
			query: (body) => ({ url: URL_('/settings'), method: 'PUT', body }),
			invalidatesTags: [TAG],
		}),
		getS4nQueue: builder.query<{ data: S4nQueue }, void>({ query: () => URL_('/queue'), providesTags: [TAG] }),
		s4nStartEvaluation: builder.mutation<{ data: S4nEvaluation }, string>({
			query: (id) => ({ url: URL_(`/evaluations/${id}/start`), method: 'POST' }),
			invalidatesTags: [TAG],
		}),
		s4nPrice: builder.mutation<{ data: S4nEvaluation }, { id: string; amount: number; note?: string; checks?: string[] }>({
			query: ({ id, ...body }) => ({ url: URL_(`/evaluations/${id}/price`), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		s4nReviewConfirmation: builder.mutation<{ data: S4nPriceConfirmation; evaluation: S4nEvaluation }, { id: string; decision: 'approve' | 'send_back'; note?: string }>({
			query: ({ id, ...body }) => ({ url: URL_(`/price-confirmations/${id}/review`), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		s4nDecline: builder.mutation<{ data: S4nEvaluation }, { id: string; reason: string }>({
			query: ({ id, reason }) => ({ url: URL_(`/evaluations/${id}/decline`), method: 'POST', body: { reason } }),
			invalidatesTags: [TAG],
		}),
		s4nProspect: builder.mutation<{ data: S4nEvaluation }, { id: string; angazaProspectId: string; angazaLink?: string; scrapTagged: true; confirmationAttached: true }>({
			query: ({ id, ...body }) => ({ url: URL_(`/evaluations/${id}/prospect`), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		// BRD Flow 2: places, and the old units from the customer to the warehouse.
		getS4nLocations: builder.query<{ data: S4nLocation[] }, void>({ query: () => URL_('/locations'), providesTags: [TAG] }),
		saveS4nLocation: builder.mutation<{ data: S4nLocation }, Partial<Omit<S4nLocation, 'id'>> & { id?: string }>({
			query: ({ id, ...body }) => ({ url: URL_(id ? `/locations/${id}` : '/locations'), method: id ? 'PATCH' : 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getS4nUnits: builder.query<{ data: S4nUnit[]; counts: Record<S4nUnitStatus | 'exceptions', number> }, { status?: string; search?: string; exceptions?: 'open'; regionId?: string; locationId?: string }>({
			query: (args) => URL_(`/units${qs(args)}`),
			providesTags: [TAG],
		}),
		getS4nUnit: builder.query<{ data: S4nUnitDetail }, string>({ query: (id) => URL_(`/units/${id}`), providesTags: [TAG] }),
		s4nUnitStep: builder.mutation<
			{ data: S4nUnit },
			| { id: string; step: 'pickup'; destination: S4nLocationKind; locationId: string; note?: string; media?: S4nMedia[]; dropMedia?: S4nMedia[] }
			| { id: string; step: 'schedule'; date: string; note?: string }
			| { id: string; step: 'transfer'; warehouseId: string; note?: string }
			| { id: string; step: 'receive'; locationId: string; condition: string; weightKg?: number | null; media?: S4nMedia[]; note?: string }
			| { id: string; step: 'resolve'; evaluationId?: string; foundStock?: boolean; note?: string }
			| { id: string; step: 'move'; toLocationId: string; handedOverBy?: string; handedOverName?: string; carrierName?: string; note?: string; media?: S4nMedia[] }
			| { id: string; step: 'move/receive'; note?: string; media?: S4nMedia[] }
			| { id: string; step: 'move/cancel'; reason: string }
			| { id: string; step: 'processing'; note?: string }
			| { id: string; step: 'obsolete'; reason: string; media: S4nMedia[] }
			| { id: string; step: 'obsolete/decide'; decision: 'approve' | 'reject'; note?: string }
			| { id: string; step: 'verify'; result: 'match' | 'mismatch'; note?: string }
		>({
			query: ({ id, step, ...body }) => ({ url: URL_(`/units/${id}/${step}`), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		s4nUnitIntake: builder.mutation<{ data: S4nUnit }, { locationId: string; description: string; customerName?: string; condition: string; weightKg?: number | null; media?: S4nMedia[]; note?: string }>({
			query: (body) => ({ url: URL_('/units/intake'), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		/** The stock by region and place (revamp stage 2). */
		getS4nInventory: builder.query<S4nInventory, { regionId?: string; state?: string; locationId?: string; status?: S4nUnitStatus; capacity?: string; search?: string }>({
			query: (args) => URL_(`/inventory${qs(args)}`),
			providesTags: [TAG],
		}),
		// BRD C1-C5: scrap vendors and lots.
		getS4nVendors: builder.query<{ data: S4nVendor[] }, void>({ query: () => URL_('/vendors'), providesTags: [TAG] }),
		saveS4nVendor: builder.mutation<{ data: S4nVendor }, Partial<Omit<S4nVendor, 'id' | 'lotsBought' | 'totalPaid' | 'offers'>> & { id?: string }>({
			query: ({ id, ...body }) => ({ url: URL_(id ? `/vendors/${id}` : '/vendors'), method: id ? 'PATCH' : 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getS4nLots: builder.query<{ data: S4nLot[] }, { status?: string; search?: string }>({ query: (args) => URL_(`/lots${qs(args)}`), providesTags: [TAG] }),
		getS4nLot: builder.query<{ data: S4nLotDetail }, string>({ query: (id) => URL_(`/lots/${id}`), providesTags: [TAG] }),
		createS4nLot: builder.mutation<{ data: S4nLotDetail }, { unitIds: string[]; notes?: string }>({
			query: (body) => ({ url: URL_('/lots'), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		s4nLotUnits: builder.mutation<{ data: S4nLotDetail }, { id: string; add?: string[]; remove?: string[] }>({
			query: ({ id, ...body }) => ({ url: URL_(`/lots/${id}/units`), method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		s4nRequestQuotes: builder.mutation<{ data: S4nLotDetail; emailed: { vendor: string; status: string }[]; noEmail: string[] }, { id: string; vendorIds: string[] }>({
			query: ({ id, ...body }) => ({ url: URL_(`/lots/${id}/quotes`), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		s4nLotStep: builder.mutation<
			{ data: S4nLotDetail },
			| { id: string; step: 'offer'; quoteId: string; amount?: number; note?: string; declined?: boolean }
			| { id: string; step: 'select'; quoteId: string }
			| { id: string; step: 'review'; decision: 'approve' | 'send_back'; note?: string }
			| { id: string; step: 'collect'; date: string; quantity: number; collectorName: string; vehicle?: string; note?: string }
			| { id: string; step: 'payment'; amount: number; date: string; method: string; reference?: string; media?: S4nMedia[] }
			| { id: string; step: 'close'; cost: number; note?: string }
			| { id: string; step: 'cancel'; reason: string }
		>({
			query: ({ id, step, ...body }) => {
				if (step === 'offer') {
					const { quoteId, ...rest } = body as { quoteId: string };
					return { url: URL_(`/lots/${id}/quotes/${quoteId}/offer`), method: 'POST', body: rest };
				}
				return { url: URL_(`/lots/${id}/${step}`), method: 'POST', body };
			},
			invalidatesTags: [TAG],
		}),
		// BRD Flow 3: obsolete materials.
		getS4nNotices: builder.query<{ data: S4nNotice[]; counts: Record<S4nNoticeStatus, number>; classes: string[] }, { status?: string; search?: string }>({
			query: (args) => URL_(`/materials${qs(args)}`),
			providesTags: [TAG],
		}),
		getS4nNotice: builder.query<{ data: S4nNoticeDetail }, string>({ query: (id) => URL_(`/materials/${id}`), providesTags: [TAG] }),
		raiseS4nNotice: builder.mutation<{ data: S4nNoticeDetail }, { locationId?: string | null; reason: string; items: S4nMaterialInput[]; media?: S4nMedia[] }>({
			query: (body) => ({ url: URL_('/materials'), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		s4nNoticeStep: builder.mutation<
			{ data: S4nNoticeDetail | S4nLotDetail },
			| { id: string; step: 'verify'; items: { id: string; classification: string }[]; note?: string }
			| { id: string; step: 'reject'; reason: string }
			| { id: string; step: 'sell'; notes?: string }
			| { id: string; step: 'write-off'; reference: string; note?: string }
		>({
			query: ({ id, step, ...body }) => ({ url: URL_(`/materials/${id}/${step}`), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		getS4nOrders: builder.query<{ data: S4nOrder[] }, { search?: string; status?: S4nOrder['status'] }>({
			query: (args) => URL_(`/orders${qs(args)}`),
			providesTags: [TAG],
		}),
		/** The operations dashboard (revamp stage 3): sales, agents, evaluations, regions, logistics, inventory, approvals, overall. */
		getS4nOperations: builder.query<{ data: S4nOperations }, S4nFilters>({
			query: (args) => URL_(`/dashboard/operations${qs(args)}`),
			providesTags: [TAG],
		}),
		getS4nAgents: builder.query<{ data: S4nAgentRow[] }, S4nFilters>({
			query: (args) => URL_(`/agents${qs(args)}`),
			providesTags: [TAG],
		}),
		getS4nReports: builder.query<{ data: S4nReportDef[] }, void>({ query: () => URL_('/reports'), providesTags: [TAG] }),
		getS4nReport: builder.query<{ data: S4nReport }, S4nFilters & { kind: string; search?: string }>({
			query: ({ kind, ...args }) => URL_(`/reports/${kind}${qs(args)}`),
			providesTags: [TAG],
		}),
		getS4nRules: builder.query<{ data: S4nRule[] }, void>({ query: () => URL_('/pricing'), providesTags: [TAG] }),
		createS4nRule: builder.mutation<{ data: S4nRule }, Omit<S4nRule, 'id' | 'updatedAt' | 'updatedBy' | 'active' | 'region' | 'state'> & { active?: boolean; regionId?: string | null; state?: string | null }>({
			query: (body) => ({ url: URL_('/pricing'), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateS4nRule: builder.mutation<{ data: S4nRule }, { id: string; price?: number; active?: boolean; itemType?: string; size?: string; condition?: string }>({
			query: ({ id, ...body }) => ({ url: URL_(`/pricing/${id}`), method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		deleteS4nRule: builder.mutation<{ data: { id: string } }, string>({
			query: (id) => ({ url: URL_(`/pricing/${id}`), method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
		getS4nBrands: builder.query<{ data: S4nBrand[] }, void>({ query: () => URL_('/brands'), providesTags: [TAG] }),
		createS4nBrand: builder.mutation<{ data: S4nBrand }, { name: string }>({
			query: (body) => ({ url: URL_('/brands'), method: 'POST', body }),
			invalidatesTags: [TAG],
		}),
		updateS4nBrand: builder.mutation<{ data: S4nBrand }, { id: string; name?: string; active?: boolean }>({
			query: ({ id, ...body }) => ({ url: URL_(`/brands/${id}`), method: 'PATCH', body }),
			invalidatesTags: [TAG],
		}),
		deleteS4nBrand: builder.mutation<{ data: { id: string } }, string>({
			query: (id) => ({ url: URL_(`/brands/${id}`), method: 'DELETE' }),
			invalidatesTags: [TAG],
		}),
	}),
});

export const {
	useGetS4nNoticesQuery,
	useGetS4nNoticeQuery,
	useRaiseS4nNoticeMutation,
	useS4nNoticeStepMutation,
	useGetS4nVendorsQuery,
	useSaveS4nVendorMutation,
	useGetS4nLotsQuery,
	useGetS4nLotQuery,
	useCreateS4nLotMutation,
	useS4nLotUnitsMutation,
	useS4nRequestQuotesMutation,
	useS4nLotStepMutation,
	useGetS4nLocationsQuery,
	useSaveS4nLocationMutation,
	useGetS4nUnitsQuery,
	useGetS4nUnitQuery,
	useS4nUnitStepMutation,
	useS4nUnitIntakeMutation,
	useGetS4nInventoryQuery,
	useGetS4nSettingsQuery,
	useUpdateS4nSettingsMutation,
	useGetS4nQueueQuery,
	useS4nStartEvaluationMutation,
	useS4nPriceMutation,
	useS4nReviewConfirmationMutation,
	useS4nDeclineMutation,
	useS4nProspectMutation,
	useGetS4nMeQuery,
	useGetS4nOptionsQuery,
	useGetS4nDashboardQuery,
	useGetS4nEvaluationsQuery,
	useGetS4nEvaluationQuery,
	useUploadS4nFileMutation,
	useGetS4nSummaryMutation,
	useCreateS4nEvaluationMutation,
	useS4nDecideMutation,
	useS4nSelectFreezerMutation,
	useS4nKoolbuyFormMutation,
	useS4nReselectMutation,
	useS4nReviewCreditMutation,
	useS4nDebitMandateMutation,
	useS4nSalesOrderMutation,
	useS4nScheduleDeliveryMutation,
	useS4nCompleteDeliveryMutation,
	useS4nCloseMutation,
	useS4nReopenMutation,
	useGetS4nPipelineQuery,
	useS4nMoveMutation,
	useGetS4nPriceQueriesQuery,
	useSubmitS4nPriceQueryMutation,
	useReviewS4nPriceQueryMutation,
	useGetS4nOrdersQuery,
	useGetS4nAgentsQuery,
	useGetS4nOperationsQuery,
	useGetS4nReportsQuery,
	useGetS4nReportQuery,
	useGetS4nRulesQuery,
	useGetS4nAgentOptionsQuery,
	useGetS4nAngazaAgentsQuery,
	useSyncS4nAngazaAgentsMutation,
	useGetS4nRegionsQuery,
	useSaveS4nRegionMutation,
	useDeleteS4nRegionMutation,
	useGetS4nBandsQuery,
	useSaveS4nBandMutation,
	useDeleteS4nBandMutation,
	useGetS4nPriceHistoryQuery,
	useCreateS4nRuleMutation,
	useUpdateS4nRuleMutation,
	useDeleteS4nRuleMutation,
	useGetS4nBrandsQuery,
	useCreateS4nBrandMutation,
	useUpdateS4nBrandMutation,
	useDeleteS4nBrandMutation,
} = scrap4newApi;

/** Download a Scrap4New export (CSV, Excel) with the person's login. */
export const downloadS4nFile = async (path: string, fallbackName: string) => {
	const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
	const res = await fetch(`${apiBaseUrl()}/api/v1/scrap4new${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
	if (!res.ok) {
		const body = await res.json().catch(() => ({}));
		throw new Error((body as { message?: string }).message || "Couldn't download the file");
	}
	const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? fallbackName;
	const url = URL.createObjectURL(await res.blob());
	const a = document.createElement('a');
	a.href = url;
	a.download = name;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
	return name;
};

// ------------------------------------------- pricing on the phone (live)

/** An old item's price from the active rules (the same lookup as the API's s4n.pricing.js). */
export const priceOf = (prices: S4nPrice[], category: S4nPrice['category'], itemType: string, size: string, condition: string) =>
	prices.find((p) => p.category === category && p.itemType.toLowerCase() === itemType.toLowerCase() && p.size.toLowerCase() === size.toLowerCase() && p.condition.toLowerCase() === condition.toLowerCase())?.price ?? 0;

/** The band a freezer of `litres` is in: the last band starting at or below it (below them all: the first). Same as the API's bandFor. */
export const bandFor = (bands: { label: string; minLitres: number }[], litres: number | null | undefined): string | null => {
	const list = [...bands].sort((a, b) => a.minLitres - b.minLitres);
	if (!list.length || !litres) return null;
	let band = list[0];
	for (const b of list) if (Number(litres) >= b.minLitres) band = b;
	return band.label;
};

export const equipmentPriceOf = (prices: S4nPrice[], e: Pick<S4nEquipmentInput, 'equipmentType' | 'capacity' | 'workingCondition'>) =>
	priceOf(prices, 'equipment', e.equipmentType, e.equipmentType === 'Refrigerator' ? 'N/A' : e.capacity, e.workingCondition);

export const componentPriceOf = (prices: S4nPrice[], c: Pick<S4nComponentInput, 'componentType' | 'quantity' | 'workingCondition' | 'batteryType' | 'batteryCapacity'>) => {
	const qty = Math.max(1, Math.floor(Number(c.quantity) || 1));
	if (c.componentType === 'solar_panel') return qty * priceOf(prices, 'solar_panel', 'Solar panel', 'Any', c.workingCondition);
	if (c.batteryType === 'lithium_ion') return qty * priceOf(prices, 'battery', 'lithium_ion', c.workingCondition === 'working' ? c.batteryCapacity || '30Ah' : 'Any', c.workingCondition);
	return qty * priceOf(prices, 'battery', 'tubular', 'Any', c.workingCondition);
};

const money = (n: number) => Math.round(n * 100) / 100;
/** The new freezer's cost (the API's planFor, so the calculator shows what will be saved). */
export const planFor = (s: { price: number; purchaseType: S4nPurchaseType; downpaymentPercent?: number; months?: number; logistics?: number | null }, tradeIn: number, minPriceFor25 = 400000): S4nPlan => {
	const P = Number(s.price) || 0;
	const S = Number(tradeIn) || 0;
	const L = s.logistics == null || Number.isNaN(s.logistics) ? 15000 : Number(s.logistics) || 0;
	if (s.purchaseType === 'outright') {
		const total = Math.max(P - S + L, 0);
		return { purchaseType: 'outright', price: P, tradeIn: S, logistics: L, totalCost: money(total), totalInitial: money(total), unlockPrice: money(total), tradeInUnused: money(Math.max(S - P - L, 0)) };
	}
	const forced = P > 0 && P < minPriceFor25;
	const pct = forced ? 35 : Number(s.downpaymentPercent) === 25 ? 25 : 35;
	const n = [2, 5, 11, 17, 23].includes(Number(s.months)) ? Number(s.months) : 2;
	const rate = n === 2 ? 0.02 : 0.035;
	const insurance = P * 0.015;
	const downpayment = P * (pct / 100);
	const dpPlusIns = downpayment + insurance;
	const cash = Math.max(dpPlusIns - S, 0);
	const remaining = P - downpayment;
	const interest = remaining * rate * n;
	const repayments = remaining + interest;
	return {
		purchaseType: 'installmental',
		price: P,
		tradeIn: S,
		logistics: L,
		downpaymentPercent: pct,
		downpaymentForced: forced,
		months: n,
		monthlyRate: rate,
		insurance: money(insurance),
		downpayment: money(downpayment),
		downpaymentPlusInsurance: money(dpPlusIns),
		cashDownpayment: money(cash),
		totalInitial: money(cash + L),
		remainingBalance: money(remaining),
		totalInterest: money(interest),
		totalRepayments: money(repayments),
		monthlyRepayment: money(repayments / n),
		unlockPrice: money(dpPlusIns + repayments),
		tradeInUnused: money(Math.max(S - dpPlusIns, 0)),
	};
};

export const naira = (n: number | null | undefined) => (n == null ? '—' : `₦${Number(n).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`);

// ------------------------------------------- a vendor's offer link (no sign-in)

/** What a vendor sees on their private link: the lot's units, never the customers. */
export interface S4nPublicOffer {
	lotCode: string;
	vendorName: string;
	open: boolean;
	status: S4nLotQuote['status'];
	amount: number | null;
	note: string | null;
	units: { description: string; weightKg: number | null; condition: string | null }[];
	totalWeightKg: number | null;
}
export class S4nOfferError extends Error {
	status: number;
	constructor(message: string, status: number) {
		super(message);
		this.status = status;
	}
}
const offerUrl = (token: string) => `${apiBaseUrl().replace(/\/+$/, '')}/api/v1/public/scrap-offers/${encodeURIComponent(token)}`;
const readOffer = async (res: Response): Promise<S4nPublicOffer> => {
	const body = await res.json().catch(() => ({}));
	if (!res.ok) throw new S4nOfferError(body?.message || 'Something went wrong. Try again.', res.status);
	return body.data as S4nPublicOffer;
};
export const fetchS4nOffer = async (token: string) => readOffer(await fetch(offerUrl(token), { cache: 'no-store' }));
export const sendS4nOffer = async (token: string, body: { amount?: number; note?: string; declined?: boolean }) =>
	readOffer(await fetch(offerUrl(token), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
