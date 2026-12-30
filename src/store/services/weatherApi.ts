import { baseApi } from './baseApi';

/** Weather on My Day (the API's weather/weather.service.js, from Open-Meteo). */
export interface WeatherHour {
	time: string;
	hour: string;
	temp: number;
	rainChance: number;
	label: string;
	emoji: string;
}

export interface RainWarning {
	from: string;
	until: string | null;
	chance: number;
	thunder: boolean;
	startsNow: boolean;
	text: string;
}

export interface Weather {
	/** here = this phone's location; check-in / visit = where you were last seen; none = no location yet. */
	source: 'here' | 'check-in' | 'visit' | 'none';
	current?: { temp: number; label: string; emoji: string };
	today?: { min: number; max: number; rainChance: number | null };
	hours?: WeatherHour[];
	warning?: RainWarning | null;
}

export const weatherApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getWeather: builder.query<{ data: Weather }, { lat: number; lng: number } | void>({
			// Two decimals (about 1 km) so a moving fix doesn't refetch every few metres.
			query: (at) => (at ? `api/v1/weather?lat=${at.lat.toFixed(2)}&lng=${at.lng.toFixed(2)}` : 'api/v1/weather'),
			keepUnusedDataFor: 600,
		}),
	}),
});

export const { useGetWeatherQuery } = weatherApi;
