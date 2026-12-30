import { baseApi } from './baseApi';

/**
 * Field movement tracking (the API's modules/fieldTrips): the person's trip to a piece of field work
 * ("On my way" to a Repossession case), tracked in the background until they start the visit.
 * Started on the web (My assignments); the phone keeps the live location going with the screen off.
 */
export interface FieldTrip {
	id: string;
	department: string;
	staff: { id: string; name: string | null };
	subject: { type: string; id: string; groupId: string | null; label: string | null };
	live: boolean;
	startedAt: string;
	last: { lat: number; lng: number; at: string | null } | null;
	distanceM: number;
}

export const fieldTripsApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getMyFieldTrip: builder.query<{ data: FieldTrip | null }, void>({
			query: () => 'api/v1/field-trips/mine',
		}),
	}),
});

export const { useGetMyFieldTripQuery } = fieldTripsApi;
