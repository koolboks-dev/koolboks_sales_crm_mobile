import * as Location from 'expo-location';
/**
 * Reverse geocoding utility to convert GPS coordinates (latitude, longitude)
 * into a high-accuracy, human-readable street/locality address.
 *
 * Implemented using Mapbox Geocoding API (matching kool-konnect-frontend).
 */

const geocodeCache = new Map<string, string>();

/**
 * Reverse geocode coordinates to get address using Mapbox (from kool-konnect-frontend)
 * @param lng - Longitude
 * @param lat - Latitude
 * @returns Address string or null if reverse geocoding fails
 */
export async function reverseGeocodeWithMapbox(
	lng: number,
	lat: number
): Promise<string | null> {
	const accessToken = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;
	if (!accessToken) {
		return null;
	}

	try {
		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), 5000);
		const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${accessToken}`;

		const response = await fetch(url, { signal: controller.signal });
		clearTimeout(timeoutId);

		if (!response.ok) {
			return null;
		}

		const data = await response.json();

		if (data.features && data.features.length > 0) {
			return data.features[0].place_name;
		}

		return null;
	} catch {
		return null;
	}
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
	if (typeof lat !== 'number' || typeof lng !== 'number' || isNaN(lat) || isNaN(lng)) {
		return '';
	}

	const cacheKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;
	if (geocodeCache.has(cacheKey)) {
		return geocodeCache.get(cacheKey)!;
	}

	// 0. The phone's own geocoder (mobile).
	try {
		const [p] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
		const parts = p ? [p.name && p.name !== p.street ? p.name : null, [p.streetNumber, p.street].filter(Boolean).join(' '), p.district, p.city, p.region, p.country].filter(Boolean) : [];
		if (parts.length >= 2) {
			const formatted = parts.join(', ');
			geocodeCache.set(cacheKey, formatted);
			return formatted;
		}
	} catch {
		// Ignore and fall back
	}
	// 1. Mapbox Geocoding (high accuracy, street-level from kool-konnect-frontend)
	try {
		const mapboxAddress = await reverseGeocodeWithMapbox(lng, lat);
		if (mapboxAddress) {
			geocodeCache.set(cacheKey, mapboxAddress);
			return mapboxAddress;
		}
	} catch {
		// Ignore and fallback
	}

	// 2. OpenStreetMap Nominatim with full street, amenity, residential, and town details
	try {
		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), 4000);
		const res = await fetch(
			`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
			{
				headers: {
					Accept: 'application/json',
					'User-Agent': 'KoolboksCRM/1.0',
				},
				signal: controller.signal,
			}
		);
		clearTimeout(timeoutId);

		if (res.ok) {
			const data = await res.json();
			if (data.address) {
				const addr = data.address;
				const streetPart =
					[addr.house_number, addr.road].filter(Boolean).join(' ') ||
					addr.amenity ||
					addr.building ||
					'';
				const areaPart = addr.residential || addr.suburb || addr.neighbourhood || '';
				const townPart = addr.town || addr.city || addr.county || '';
				const statePart = addr.state || '';
				const countryPart = addr.country || '';

				const parts = [streetPart, areaPart, townPart, statePart, countryPart].filter(Boolean);
				const uniqueParts = parts.filter(
					(p, i, arr) => i === 0 || p.toLowerCase() !== arr[i - 1].toLowerCase()
				);

				if (uniqueParts.length >= 2) {
					const formatted = uniqueParts.join(', ');
					geocodeCache.set(cacheKey, formatted);
					return formatted;
				}
			}

			if (data.display_name) {
				const parts = data.display_name.split(',').map((s: string) => s.trim()).filter(Boolean);
				const cleaned = parts.filter((p: string) => !/^\d{5,6}$/.test(p));
				const formatted = (
					cleaned.length > 4
						? [cleaned[0], cleaned[1], cleaned[cleaned.length - 2], cleaned[cleaned.length - 1]]
						: cleaned
				).join(', ');
				geocodeCache.set(cacheKey, formatted);
				return formatted;
			}
		}
	} catch {
		// Ignore and fallback
	}

	// 3. BigDataCloud API with full localityInfo administrative & informative parsing
	try {
		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), 4000);
		const res = await fetch(
			`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`,
			{ signal: controller.signal }
		);
		clearTimeout(timeoutId);

		if (res.ok) {
			const data = await res.json();
			const informative = (data.localityInfo?.informative || []) as { order?: number; name?: string }[];
			const administrative = (data.localityInfo?.administrative || []) as {
				adminLevel?: number;
				name?: string;
			}[];

			const neighborhoodObj = informative.find((item) => item.order && item.order >= 6 && item.name);
			const neighborhood = neighborhoodObj ? neighborhoodObj.name : (data.locality || data.neighbourhood || '');
			const district =
				administrative.find((item) => item.adminLevel === 6 && item.name)?.name || data.locality || '';
			const city = data.city || data.principalSubdivision || '';
			const country = data.countryName || '';

			const parts = [neighborhood, district, city, country].filter(Boolean);
			const uniqueParts = parts.filter(
				(p, i, arr) => i === 0 || p.toLowerCase() !== arr[i - 1].toLowerCase()
			);

			if (uniqueParts.length > 0) {
				const formatted = uniqueParts.join(', ');
				geocodeCache.set(cacheKey, formatted);
				return formatted;
			}
		}
	} catch {
		// Ignore
	}

	return '';
}
