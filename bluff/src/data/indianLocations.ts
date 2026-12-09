export interface IndianLocationPreset {
  id: string;
  city: string;
  pincode: string;
  lat: number;
  lon: number;
}

// Empty default location
export const EMPTY_LOCATION: IndianLocationPreset = {
  id: 'empty',
  city: '',
  pincode: '',
  lat: 0,
  lon: 0,
};

// Function to get location from GPS coordinates
export async function getLocationFromCoords(lat: number, lon: number): Promise<IndianLocationPreset> {
  try {
    // Use OpenStreetMap Nominatim API (free, no API key needed)
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`
    );
    
    if (!response.ok) {
      throw new Error('Failed to fetch location data');
    }
    
    const data = await response.json();
    
    // Extract city and pincode from response
    const address = data.address;
    const city = address.city || address.town || address.village || address.county || 'Unknown';
    const pincode = address.postcode || '';
    
    return {
      id: 'gps',
      city,
      pincode,
      lat,
      lon,
    };
  } catch (error) {
    console.error('GPS location fetch error:', error);
    // Fallback: return coordinates with empty city/pincode
    return {
      id: 'gps',
      city: '',
      pincode: '',
      lat,
      lon,
    };
  }
}

// Function to get location from pincode
export async function getLocationFromPincode(pincode: string): Promise<IndianLocationPreset> {
  const cleanPincode = pincode.replace(/\D/g, '').slice(0, 6);
  
  if (cleanPincode.length !== 6) {
    return {
      id: 'custom',
      city: '',
      pincode: cleanPincode,
      lat: 0,
      lon: 0,
    };
  }
  
  try {
    // Use OpenStreetMap Nominatim API to search by pincode
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&postalcode=${cleanPincode}&country=India&limit=1`
    );
    
    if (!response.ok) {
      throw new Error('Failed to fetch pincode data');
    }
    
    const data = await response.json();
    
    if (data.length > 0) {
      const result = data[0];
      return {
        id: 'pincode',
        city: result.display_name.split(',')[0] || '',
        pincode: cleanPincode,
        lat: parseFloat(result.lat),
        lon: parseFloat(result.lon),
      };
    }
  } catch (error) {
    console.error('Pincode location fetch error:', error);
  }
  
  // Fallback: return pincode only
  return {
    id: 'custom',
    city: '',
    pincode: cleanPincode,
    lat: 0,
    lon: 0,
  };
}
