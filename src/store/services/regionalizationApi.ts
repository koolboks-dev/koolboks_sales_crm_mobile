import { baseApi } from './baseApi';

// Customer regionalization: which states and areas belong to each region
// (Structure, Super Admin), and placing customers by them (Customers).
//   GET  /api/v1/regions/areas            the mapping
//   GET  /api/v1/regions/areas/suggest    a starting point from Nigeria's zones
//   PUT  /api/v1/regions/:id/areas        replace one region's states / areas
//   POST /api/v1/customers/regionalize/preview { mode }
//   POST /api/v1/customers/regionalize         { mode }

export interface RegionAreas {
	id: string;
	code: string;
	name: string;
	isActive: boolean;
	areas: string[];
}

export interface RegionMapping {
	regions: RegionAreas[];
	/** States no region covers yet. */
	unmappedStates: string[];
	/** All 36 states and the FCT, for suggestions. */
	states: string[];
}

export interface MappingSuggestion {
	suggestions: { regionId: string; regionName: string; zone: string; areas: string[] }[];
	/** Zones with no matching region in the company (nothing is created for them). */
	unmatchedZones: string[];
}

/** unplaced: only customers with no region. all: also move customers whose state / address maps elsewhere. */
export type RegionalizeMode = 'unplaced' | 'all';

export interface RegionalizeSummary {
	mode: RegionalizeMode;
	checked: number;
	toPlace: number;
	toMove: number;
	alreadyRight: number;
	unmapped: number;
	unmappedSample: { id: string; name: string; state: string | null; city: string | null }[];
	byRegion: { regionId: string; name: string; count: number }[];
	/** Only after applying. */
	updated?: number;
}

/** Region → Business units → Locations (Structure). */
export interface StructureRegion {
	id: string;
	code: string;
	name: string;
	isActive: boolean;
	/** States in the region (customers there with no unit are placed here). */
	states: string[];
	/** Those states that no business unit's locations cover yet. */
	statesWithoutBusinessUnit: string[];
	businessUnits: { id: string; code: string; name: string; isActive: boolean; areas: string[] }[];
}

/** What "Set up Nigeria's six zones" would do (and, after applying, did). */
export interface ZonesPlan {
	zones: { code: string; name: string; regionId: string | null; action: 'keep' | 'rename' | 'create'; from: string | null }[];
	conversions: {
		regionId: string;
		name: string;
		zone: string;
		zoneName: string;
		kind: 'state' | 'lagos';
		lagosKey: 'LAGOS1' | 'LAGOS2' | null;
		isActive: boolean;
		businessUnit: { name: string; action: 'create' | 'reuse' } | null;
		businessUnitsMoved: string[];
		customers: number;
		staff: number;
		records: number;
	}[];
	lagosUnits: { key: 'LAGOS1' | 'LAGOS2'; name: string; action: 'from region' | 'create' | 'keep'; areas: string[]; regionName?: string }[];
	/** States with no business unit yet (what the checklist offers). */
	stateUnitOptions: { state: string; zone: string; zoneName: string }[];
	/** The ones that will get a unit. */
	newStateUnits: { state: string; zone: string; zoneName: string }[];
	split: { regionId: string; name: string; byZone: Record<string, number>; stays: number; businessUnits: { name: string; zone: string | null }[]; kept?: boolean } | null;
	untouched: { id: string; name: string; isActive: boolean; note?: string }[];
	/** After applying, with placeCustomers. */
	customers?: AutoPlaced;
}

/** The Super Admin's edits in the setup modal (all optional). */
export interface ZonesEdits {
	/** true: a unit for every state without one; false: none; or the states to add a unit for. */
	stateUnits: boolean | string[];
	zoneNames?: Record<string, string>;
	lagosUnits?: { key: 'LAGOS1' | 'LAGOS2'; name: string; areas: string[] }[];
	conversions?: { regionId: string; zone: string; businessUnit: string | null }[];
	/** Then place customers with no region / business unit by the new locations (default on). */
	placeCustomers?: boolean;
}

/** Customers placed automatically after the locations changed (only gaps are filled). */
export interface AutoPlaced {
	placed: number;
	unmapped: number;
}

const MAPPING_TAG = { type: 'Org' as const, id: 'REGION_AREAS' };
const STRUCTURE_TAGS = [MAPPING_TAG, { type: 'Org' as const, id: 'REGIONS' }, { type: 'Org' as const, id: 'BUS' }];
const CUSTOMERS_TAG = { type: 'Org' as const, id: 'CUSTOMERS' };

export const regionalizationApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getRegionMapping: builder.query<{ data: RegionMapping }, void>({
			query: () => 'api/v1/regions/areas',
			providesTags: [MAPPING_TAG],
		}),
		suggestRegionMapping: builder.mutation<{ data: MappingSuggestion }, void>({
			query: () => ({ url: 'api/v1/regions/areas/suggest', method: 'GET' }),
		}),
		setRegionAreas: builder.mutation<{ data: { regionId: string; areas: string[]; customers: AutoPlaced } }, { regionId: string; areas: string[] }>({
			query: ({ regionId, areas }) => ({ url: `api/v1/regions/${regionId}/areas`, method: 'PUT', body: { areas } }),
			invalidatesTags: [MAPPING_TAG, CUSTOMERS_TAG],
		}),
		getStructure: builder.query<{ data: { regions: StructureRegion[] } }, void>({
			query: () => 'api/v1/regions/structure',
			// Refreshes when regions or business units change, too.
			providesTags: STRUCTURE_TAGS,
		}),
		setBusinessUnitAreas: builder.mutation<{ data: { businessUnitId: string; areas: string[]; customers: AutoPlaced } }, { businessUnitId: string; areas: string[] }>({
			query: ({ businessUnitId, areas }) => ({ url: `api/v1/business-units/${businessUnitId}/areas`, method: 'PUT', body: { areas } }),
			invalidatesTags: [MAPPING_TAG, CUSTOMERS_TAG],
		}),
		previewZones: builder.mutation<{ data: ZonesPlan }, ZonesEdits>({
			query: (body) => ({ url: 'api/v1/regions/zones/preview', method: 'POST', body }),
		}),
		setupZones: builder.mutation<{ data: ZonesPlan }, ZonesEdits>({
			query: (body) => ({ url: 'api/v1/regions/zones', method: 'POST', body }),
			invalidatesTags: [...STRUCTURE_TAGS, CUSTOMERS_TAG],
		}),
		previewRegionalize: builder.mutation<{ data: RegionalizeSummary }, { mode: RegionalizeMode }>({
			query: (body) => ({ url: 'api/v1/customers/regionalize/preview', method: 'POST', body }),
		}),
		regionalizeCustomers: builder.mutation<{ data: RegionalizeSummary }, { mode: RegionalizeMode }>({
			query: (body) => ({ url: 'api/v1/customers/regionalize', method: 'POST', body }),
			invalidatesTags: [CUSTOMERS_TAG],
		}),
	}),
	overrideExisting: false,
});

export const {
	useGetRegionMappingQuery,
	useSuggestRegionMappingMutation,
	useSetRegionAreasMutation,
	usePreviewRegionalizeMutation,
	useRegionalizeCustomersMutation,
	useGetStructureQuery,
	useSetBusinessUnitAreasMutation,
	usePreviewZonesMutation,
	useSetupZonesMutation,
} = regionalizationApi;
