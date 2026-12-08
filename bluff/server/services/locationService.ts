import type { ReverseLocationResponse } from '../../src/types/bluff.ts';

interface CityAnchor {
  city: string;
  pincode: string;
  lat: number;
  lon: number;
}

const CITY_ANCHORS: CityAnchor[] = [
  { city: 'Bengaluru', pincode: '560001', lat: 12.9716, lon: 77.5946 },
  { city: 'Chennai', pincode: '600001', lat: 13.0827, lon: 80.2707 },
  { city: 'Mumbai', pincode: '400001', lat: 18.9388, lon: 72.8354 },
  { city: 'Delhi NCR', pincode: '110001', lat: 28.6139, lon: 77.209 },
  { city: 'Hyderabad', pincode: '500001', lat: 17.385, lon: 78.4867 },
  { city: 'Pune', pincode: '411001', lat: 18.5204, lon: 73.8567 },
  { city: 'Kolkata', pincode: '700001', lat: 22.5726, lon: 88.3639 },
];

function findNearestAnchor(lat: number, lon: number): CityAnchor {
  let best = CITY_ANCHORS[0];
  let minDist = Number.POSITIVE_INFINITY;
  for (const anchor of CITY_ANCHORS) {
    const dLat = lat - anchor.lat;
    const dLon = lon - anchor.lon;
    const dist = dLat * dLat + dLon * dLon;
    if (dist < minDist) {
      minDist = dist;
      best = anchor;
    }
  }
  return best;
}

export async function reverseGeocodeCoords(
  lat: number,
  lon: number
): Promise<ReverseLocationResponse> {
  const nearest = findNearestAnchor(lat, lon);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lon)}&addressdetails=1`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'BLUFF-Commerce/1.0',
        Accept: 'application/json',
      },
    });

    if (!res.ok) {
      return { city: nearest.city, pincode: nearest.pincode, lat, lon, source: 'fallback' };
    }

    const data = (await res.json()) as {
      address?: {
        city?: string;
        town?: string;
        village?: string;
        suburb?: string;
        state_district?: string;
        postcode?: string;
      };
    };

    const addr = data.address ?? {};
    const rawCity =
      addr.city || addr.town || addr.suburb || addr.village || addr.state_district || nearest.city;
    const rawPostcode = (addr.postcode ?? '').replace(/\D/g, '');
    const pincode = /^\d{6}$/.test(rawPostcode) ? rawPostcode : nearest.pincode;

    return {
      city: rawCity.slice(0, 60),
      pincode,
      lat,
      lon,
      source: 'gps',
    };
  } catch {
    return { city: nearest.city, pincode: nearest.pincode, lat, lon, source: 'fallback' };
  } finally {
    clearTimeout(timeout);
  }
}
