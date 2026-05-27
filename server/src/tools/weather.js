// Weather tool using Open-Meteo (no API key required).
// https://open-meteo.com/

export const weatherSchema = {
  type: 'function',
  function: {
    name: 'get_weather',
    description:
      'Get current weather conditions for any city in the world. Returns temperature, conditions, wind, and humidity.',
    parameters: {
      type: 'object',
      properties: {
        city: {
          type: 'string',
          description: 'City name, e.g. "Delhi", "New York", "Tokyo".',
        },
      },
      required: ['city'],
    },
  },
};

const WEATHER_CODES = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  71: 'Slight snow',
  73: 'Moderate snow',
  75: 'Heavy snow',
  80: 'Rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Thunderstorm with heavy hail',
};

export async function getWeather({ city }) {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`;
  const geoRes = await fetch(geoUrl);
  if (!geoRes.ok) throw new Error(`Geocoding failed: ${geoRes.status}`);
  const geoData = await geoRes.json();

  if (!geoData.results?.length) {
    return { error: `Could not find a city named "${city}".` };
  }

  const { latitude, longitude, name, country } = geoData.results[0];

  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`;
  const weatherRes = await fetch(weatherUrl);
  if (!weatherRes.ok) throw new Error(`Weather fetch failed: ${weatherRes.status}`);
  const data = await weatherRes.json();
  const c = data.current;

  return {
    location: `${name}, ${country}`,
    temperature_c: c.temperature_2m,
    conditions: WEATHER_CODES[c.weather_code] ?? 'Unknown',
    humidity_percent: c.relative_humidity_2m,
    wind_kmh: c.wind_speed_10m,
  };
}
