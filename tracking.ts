/* Naismith's rule time + calorie estimation, GPX building, and data helpers. */

/** Naismith's rule: 5 km/h plus 1 h per 600 m of ascent; descent ~ 6.5 km/h. */
export function naismith(distanceKm: number, gainM: number): { movingMin: number; totalMin: number } {
  const approachMin = (distanceKm / 5) * 60;
  const ascentMin = (gainM / 600) * 60;
  const descentKm = Math.max(0, distanceKm - gainM / 1000); // rough split for descent pacing
  const descentMin = (descentKm / 6.5) * 60;
  const movingMin = Math.round(approachMin + ascentMin + descentMin * 0.5);
  const totalMin = Math.round(movingMin * 1.25); // standard +25% breaks correction
  return { movingMin, totalMin };
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

/** Subtract a duration from a clock time (HH:MM), returning HH:MM. */
export function subtractFromClock(clock: string, minusMin: number): string {
  const [h, m] = clock.split(':').map((x) => parseInt(x, 10));
  let total = h * 60 + m - Math.round(minusMin);
  if (total < 0) total += 24 * 60;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Calories: Pandolf-style simplification — base metabolic cost scales with
 * speed, body weight and pack weight, plus climb bonus.
 */
export function trailCalories(distanceKm: number, gainM: number, bodyKg: number, packKg: number): number {
  const body = bodyKg || 70;
  const pack = packKg || 0;
  const speed = 4.5; // km/h assumption
  const hours = distanceKm / speed;
  // ~ MET 6 flat hiking for combined weight, +~0.9 kcal per kg per 100 m climb
  const flat = 6 * (body + pack * 1.3) * hours;
  const climb = ((body + pack) * gainM) / 1000 * 0.9;
  return Math.round((flat + climb) / 10) * 10;
}

/** ~180 kcal snack bar ≈ 40 g. */
export function snackBars(kcal: number): number {
  return Math.max(1, Math.round(kcal / 180));
}

/* ---- GPX track building ---- */
export interface TrackPoint {
  lat: number;
  lon: number;
  ele?: number | null;
  time: string;
}

export function buildGpx(name: string, points: TrackPoint[]): string {
  const pts = points
    .map(
      (p) =>
        `      <trkpt lat="${p.lat}" lon="${p.lon}">` +
        (p.ele != null ? `<ele>${p.ele}</ele>` : '') +
        `<time>${p.time}</time></trkpt>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="MountainGuide AI" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${name.replace(/[<>&]/g, '')}</name>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>`;
}

export function downloadFile(name: string, content: string, mime = 'application/gpx+xml'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Total distance in km over lat/lon points. */
export function trackDistanceKm(points: { lat: number; lon: number }[]): number {
  let km = 0;
  for (let i = 1; i < points.length; i++) {
    km += haversineKm(points[i - 1], points[i]);
  }
  return km;
}

export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function cardinalName(deg: number): string {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(deg / 45) % 8];
}

export function bearingTo(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos(la2);
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLon);
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return deg >= 0 ? deg : deg + 360;
}
