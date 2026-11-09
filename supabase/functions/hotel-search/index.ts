import { withSafeErrors } from '../_shared/safeErrors.ts';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { getCaller } from '../_shared/authz.ts'

interface Hotel {
  id: string;
  name: string;
  stars: number | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  lat: number | null;
  lon: number | null;
  rooms: number | null;
  source: string;
}

const UA = 'TalentOS-TravelDesk/1.0 (hr-platform)';

async function geocode(city: string): Promise<{ lat: number; lon: number } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(city)}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ka,en' } });
  if (!res.ok) return null;
  const data = await res.json();
  if (!Array.isArray(data) || data.length === 0) return null;
  return { lat: Number(data[0].lat), lon: Number(data[0].lon) };
}

async function overpassHotels(lat: number, lon: number, radius: number): Promise<Hotel[]> {
  const query = `
    [out:json][timeout:25];
    (
      node["tourism"~"^(hotel|hostel|guest_house|apartment)$"](around:${radius},${lat},${lon});
      way["tourism"~"^(hotel|hostel|guest_house|apartment)$"](around:${radius},${lat},${lon});
    );
    out center 60;
  `;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
    body: `data=${encodeURIComponent(query)}`,
  });
  if (!res.ok) throw new Error(`overpass ${res.status}`);
  const json = await res.json();
  const elements: any[] = json.elements || [];

  return elements
    .filter((e) => e.tags?.name)
    .map((e) => {
      const t = e.tags || {};
      const addressParts = [t['addr:street'], t['addr:housenumber'], t['addr:city']].filter(Boolean);
      const starsRaw = parseFloat(t.stars);
      const roomsRaw = parseInt(t.rooms, 10);
      return {
        id: `${e.type}/${e.id}`,
        name: t.name,
        stars: Number.isFinite(starsRaw) ? starsRaw : null,
        address: addressParts.length ? addressParts.join(' ') : null,
        phone: t.phone || t['contact:phone'] || null,
        website: t.website || t['contact:website'] || null,
        lat: e.lat ?? e.center?.lat ?? null,
        lon: e.lon ?? e.center?.lon ?? null,
        rooms: Number.isFinite(roomsRaw) ? roomsRaw : null,
        source: t.tourism || 'hotel',
      } as Hotel;
    })
    .sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0) || a.name.localeCompare(b.name));
}

Deno.serve(withSafeErrors('hotel-search', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  try {
    try {
      await getCaller(req); // verifies the JWT, not just the header shape
    } catch {
      return json({ error: 'ავტორიზაცია საჭიროა' }, 401);
    }

    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const city = String(body.city || '').trim();
    const radius = Math.min(Math.max(Number(body.radius) || 5000, 500), 20000);

    if (city.length < 2 || city.length > 120) {
      return json({ error: 'მიუთითეთ ქალაქი (2-120 სიმბოლო)' }, 400);
    }

    const point = await geocode(city);
    if (!point) return json({ error: 'ქალაქი ვერ მოიძებნა', hotels: [] }, 200);

    const hotels = await overpassHotels(point.lat, point.lon, radius);
    return json({ hotels, center: point, count: hotels.length, provider: 'OpenStreetMap' });
  } catch (e) {
    console.error('hotel-search error', e);
    return json({ error: 'ძიება ვერ შესრულდა, სცადეთ ხელახლა' }, 502);
  }
}));
