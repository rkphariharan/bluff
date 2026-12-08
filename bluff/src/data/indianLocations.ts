export interface IndianLocationPreset {
  id: string;
  city: string;
  pincode: string;
  lat: number;
  lon: number;
}

export const INDIAN_LOCATIONS: IndianLocationPreset[] = [
  { id: 'blr', city: 'Bengaluru', pincode: '560001', lat: 12.9716, lon: 77.5946 },
  { id: 'chn', city: 'Chennai', pincode: '600001', lat: 13.0827, lon: 80.2707 },
  { id: 'mum', city: 'Mumbai', pincode: '400001', lat: 18.9388, lon: 72.8354 },
  { id: 'del', city: 'Delhi NCR', pincode: '110001', lat: 28.6139, lon: 77.209 },
  { id: 'hyd', city: 'Hyderabad', pincode: '500001', lat: 17.385, lon: 78.4867 },
  { id: 'pun', city: 'Pune', pincode: '411001', lat: 18.5204, lon: 73.8567 },
];

export function resolveLocationByPincode(pincode: string): IndianLocationPreset {
  const clean = pincode.trim();
  const exact = INDIAN_LOCATIONS.find((loc) => loc.pincode === clean);
  if (exact) return exact;

  // Approximate Indian postal circle coordinates by first digit
  const prefix = clean[0];
  switch (prefix) {
    case '1':
      return { id: 'custom', city: `PIN ${clean}`, pincode: clean, lat: 28.6139, lon: 77.209 };
    case '4':
      return { id: 'custom', city: `PIN ${clean}`, pincode: clean, lat: 19.076, lon: 72.8777 };
    case '5':
      return { id: 'custom', city: `PIN ${clean}`, pincode: clean, lat: 12.9716, lon: 77.5946 };
    case '6':
      return { id: 'custom', city: `PIN ${clean}`, pincode: clean, lat: 13.0827, lon: 80.2707 };
    case '7':
      return { id: 'custom', city: `PIN ${clean}`, pincode: clean, lat: 22.5726, lon: 88.3639 };
    default:
      return { id: 'custom', city: `PIN ${clean}`, pincode: clean, lat: 12.9716, lon: 77.5946 };
  }
}
