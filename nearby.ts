/* Nearby peaks, drinking water and shelters via the free OpenStreetMap Overpass API. */

export interface NearbyPlace {
  name: string;
  kind: 'peak' | 'water' | 'shelter';
  lat: number;
  lon: number;
  distKm: number;
  bearing: string;
}

export async function fetchNearby(lat: number, lon: number): Promise<NearbyPlace[]> {
  const around = `around:10000,${lat},${lon}`;
  const query = `[out:json][timeout:20];
(
  node["natural"="peak"](${around});
  node["natural"="spring"](${around});
  node["amenity"="drinking_water"](${around});
  node["man_made"="water_tap"](${around});
  node["tourism"="alpine_hut"](${around});
  node["tourism"="wilderness_hut"](${around});
  node["amenity"="shelter"](${around});
  node["emergency"="mountain_hut"](${around});
);
out body 60;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: 'data=' + encodeURIComponent(query),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  if (!res.ok) throw new Error('overpass-http-' + res.status);
  const data = await res.json();
  const out: NearbyPlace[] = [];
  for (const el of data?.elements ?? []) {
    const la = el.lat;
    const lo = el.lon;
    if (typeof la !== 'number' || typeof lo !== 'number') continue;
    const tags = el.tags ?? {};
    let kind: NearbyPlace['kind'];
    if (tags.natural === 'peak') kind = 'peak';
    else if (tags.natural === 'spring' || tags.amenity === 'drinking_water' || tags.man_made === 'water_tap') kind = 'water';
    else if (tags.tourism === 'alpine_hut' || tags.tourism === 'wilderness_hut' || tags.amenity === 'shelter' || tags.emergency === 'mountain_hut') kind = 'shelter';
    else continue;
    const { haversineKm, bearingTo, cardinalName } = await import('@/lib/tracking');
    const distKm = haversineKm({ lat, lon }, { lat: la, lon: lo });
    const deg = bearingTo({ lat, lon }, { lat: la, lon: lo });
    out.push({
      name: tags.name || tags['name:en'] || (kind === 'peak' ? 'Peak' : kind === 'water' ? 'Water source' : 'Shelter'),
      kind,
      lat: la,
      lon: lo,
      distKm,
      bearing: `${Math.round(deg)}° ${cardinalName(deg)}`,
    });
  }
  return out.sort((a, b) => a.distKm - b.distKm);
}
