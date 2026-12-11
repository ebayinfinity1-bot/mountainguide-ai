import { useEffect, useRef, useState } from 'react';
import {
  MapPin, Navigation, Upload, Trash2, Car, Siren, MessageSquareHeart,
  Zap, RefreshCw, Phone, Compass, Ruler, CircleDot, Square, Download,
  Mountain, Droplets, Home, Lightbulb, Search, Volume2, Clock,
} from 'lucide-react';
import { Card, SectionTitle, Alert, StatTile, Spinner } from '@/components/ui';
import { rescueNumbers } from '@/lib/rescue';
import { copyText, shareOrCopy } from '@/lib/gemini';
import { storage } from '@/lib/storage';
import { getDict } from '@/i18n';
import { buildGpx, downloadFile, trackDistanceKm, formatDuration } from '@/lib/tracking';
import type { TrackPoint } from '@/lib/tracking';
import { fetchNearby } from '@/lib/nearby';
import { startSosStrobe } from '@/lib/sos';
import type { Lang, Trailhead } from '@/types';
import type { NearbyPlace } from '@/lib/nearby';

interface Props {
  lang: Lang;
}

interface LatLon {
  lat: number;
  lon: number;
}

export function MapTab({ lang }: Props) {
  const t = getDict(lang).mapTab;
  const tc = getDict(lang).common;
  const mapDivRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const gpxLayerRef = useRef<L.GeoJSON | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [gps, setGps] = useState<LatLon & { alt?: number | null } | null>(null);
  const [gpsError, setGpsError] = useState('');
  const [locating, setLocating] = useState(false);
  const [trailhead, setTrailhead] = useState<Trailhead | null>(storage.getTrailhead());
  const [gpxName, setGpxName] = useState<string | null>(null);
  const [gpxError, setGpxError] = useState(false);
  const [sosCopied, setSosCopied] = useState(false);
  const [checkInCopied, setCheckInCopied] = useState(false);
  const [flashTime, setFlashTime] = useState<number | null>(null);
  const [thunderTime, setThunderTime] = useState<number | null>(null);

  // track recorder
  const [recording, setRecording] = useState(false);
  const [trackPoints, setTrackPoints] = useState<TrackPoint[]>([]);
  const [recStart, setRecStart] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(0);
  const watchIdRef = useRef<number | null>(null);
  const recLayerRef = useRef<L.Polyline | null>(null);
  const trackPointsRef = useRef<TrackPoint[]>([]);

  // nearby
  const [nearby, setNearby] = useState<NearbyPlace[] | null>(null);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState('');

  // sos strobe
  const [strobing, setStrobing] = useState(false);
  const stopStrobeRef = useRef<(() => void) | null>(null);

  /* ---- map setup ---- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = await import('leaflet');
      if (cancelled || !mapDivRef.current || mapRef.current) return;
      const map = L.map(mapDivRef.current, { zoomControl: true, attributionControl: true });
      map.setView([43.9, 18.4], 8);
      L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
        maxZoom: 17,
        attribution: 'Map data: © OpenTopoMap (CC-BY-SA)',
      }).addTo(map);
      mapRef.current = map;
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  function upsertGpsMarker(pos: LatLon) {
    import('leaflet').then((leaf) => {
      const map = mapRef.current;
      if (!map) return;
      if (markerRef.current) {
        markerRef.current.setLatLng([pos.lat, pos.lon]);
      } else {
        const icon = leaf.divIcon({
          className: '',
          html: '<div style="width:18px;height:18px;border-radius:50%;background:#10b981;border:3px solid #022c22;box-shadow:0 0 0 3px rgba(16,185,129,.35)"></div>',
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });
        markerRef.current = leaf.marker([pos.lat, pos.lon], { icon }).addTo(map);
      }
      map.panTo([pos.lat, pos.lon]);
    });
  }

  function locate() {
    if (!('geolocation' in navigator)) {
      setGpsError(t.gpsOff);
      return;
    }
    setLocating(true);
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lon: pos.coords.longitude, alt: pos.coords.altitude };
        setGps(p);
        setLocating(false);
        upsertGpsMarker(p);
      },
      () => {
        setGpsError(t.gpsOff);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }

  function saveTrailhead() {
    if (!gps) return;
    const th: Trailhead = {
      lat: gps.lat,
      lon: gps.lon,
      alt: gps.alt ?? undefined,
      label: trailhead?.label ?? t.trailhead,
      savedAt: new Date().toISOString(),
    };
    storage.saveTrailhead(th);
    setTrailhead(th);
  }

  function clearTrailhead() {
    localStorage.removeItem('mg_trailhead');
    setTrailhead(null);
  }

  /* ---- GPX ---- */
  async function onGpxFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setGpxError(false);
    const text = await file.text();
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror') || (!doc.querySelector('trkpt') && !doc.querySelector('wpt') && !doc.querySelector('rtept'))) {
      setGpxError(true);
      return;
    }
    import('leaflet').then((leaf) => {
      const map = mapRef.current;
      if (!map) return;
      gpxLayerRef.current?.remove();
      const pts: [number, number][] = Array.from(doc.querySelectorAll('trkpt, rtept')).map(
        (p) => [parseFloat(p.getAttribute('lat') ?? ''), parseFloat(p.getAttribute('lon') ?? '')] as [number, number]
      );
      const wpts: [number, number][] = Array.from(doc.querySelectorAll('wpt')).map(
        (p) => [parseFloat(p.getAttribute('lat') ?? ''), parseFloat(p.getAttribute('lon') ?? '')] as [number, number]
      );
      const layer = leaf.layerGroup().addTo(map);
      if (pts.length > 1) {
        leaf.polyline(pts, { color: '#f59e0b', weight: 4, opacity: 0.9 }).addTo(layer);
        map.fitBounds(leaf.latLngBounds(pts), { padding: [30, 30] });
      }
      wpts.forEach((w) => leaf.circleMarker(w, { radius: 5, color: '#f59e0b' }).addTo(layer));
      if (pts.length <= 1 && wpts.length === 0) {
        setGpxError(true);
        layer.remove();
        return;
      }
      gpxLayerRef.current = layer as unknown as L.GeoJSON;
      setGpxName(file.name);
    });
  }

  function clearGpx() {
    gpxLayerRef.current?.remove();
    gpxLayerRef.current = null;
    setGpxName(null);
  }

  /* ---- live track recorder ---- */
  function startRecording() {
    if (!('geolocation' in navigator)) return;
    setTrackPoints([]);
    trackPointsRef.current = [];
    setRecStart(Date.now());
    setRecording(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const p: TrackPoint = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          ele: pos.coords.altitude,
          time: new Date(pos.timestamp).toISOString(),
        };
        setTrackPoints((prev) => {
          const next = [...prev, p];
          trackPointsRef.current = next;
          return next;
        });
        upsertGpsMarker(p);
        setGps({ lat: p.lat, lon: p.lon, alt: p.ele });
        import('leaflet').then((leaf) => {
          const map = mapRef.current;
          if (!map) return;
          if (recLayerRef.current) {
            recLayerRef.current.setLatLngs(trackPointsRef.current.map((pt) => [pt.lat, pt.lon] as [number, number]));
          } else {
            recLayerRef.current = leaf.polyline([[p.lat, p.lon]], { color: '#ef4444', weight: 4, opacity: 0.85 }).addTo(map);
          }
        });
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 2000 }
    );
  }

  function stopRecording() {
    if (watchIdRef.current != null) navigator.geolocation.clearWatch(watchIdRef.current);
    watchIdRef.current = null;
    setRecording(false);
  }

  function downloadTrack() {
    if (trackPoints.length < 2) return;
    const gpx = buildGpx(`MountainGuide track ${new Date().toLocaleString()}`, trackPoints);
    downloadFile(`mountainguide-${new Date().toISOString().slice(0, 10)}.gpx`, gpx);
  }

  async function loadNearby() {
    if (!gps) {
      setNearbyError(t.needGps);
      setNearby(null);
      return;
    }
    setNearbyError('');
    setNearbyLoading(true);
    try {
      setNearby(await fetchNearby(gps.lat, gps.lon));
    } catch {
      setNearbyError(t.noNearby);
      setNearby(null);
    } finally {
      setNearbyLoading(false);
    }
  }

  function toggleStrobe() {
    if (strobing) {
      stopStrobeRef.current?.();
      stopStrobeRef.current = null;
      setStrobing(false);
    } else {
      stopStrobeRef.current = startSosStrobe();
      setStrobing(true);
    }
  }

  useEffect(() => {
    if (!recording) return;
    const iv = setInterval(() => setNowTick((n) => n + 1), 1000);
    return () => clearInterval(iv);
  }, [recording]);

  /* ---- SOS + check-in ---- */
  async function sendSos() {
    if (!gps) return;
    const msg =
      `SOS! I need help while hiking.\n` +
      `Position: ${gps.lat.toFixed(5)}, ${gps.lon.toFixed(5)}${gps.alt != null ? ` (alt ${Math.round(gps.alt)} m)` : ''}\n` +
      `Maps: https://maps.google.com/?q=${gps.lat},${gps.lon}\n` +
      `Time: ${new Date().toLocaleString()}`;
    await shareOrCopy('SOS — Mountain emergency', msg);
    setSosCopied(true);
  }

  async function sendCheckIn() {
    const pos = gps ? `${gps.lat.toFixed(4)}, ${gps.lon.toFixed(4)}` : null;
    const maps = gps ? `\nMaps: https://maps.google.com/?q=${gps.lat},${gps.lon}` : '';
    const msg =
      `Trail check-in — I'm OK on the trail.` +
      (pos ? `\nMy position: ${pos}` : '') +
      `${maps}\nTime: ${new Date().toLocaleString()}\nAll good, see you soon!`;
    await shareOrCopy('Trail check-in', msg);
    setCheckInCopied(true);
  }

  /* ---- lightning timer ---- */
  const lightningGapSec =
    flashTime != null && thunderTime != null ? Math.round((thunderTime - flashTime) / 1000) : null;
  const stormKm = lightningGapSec != null ? (lightningGapSec / 3).toFixed(1) : null;

  /* ---- bearing & distance ---- */
  const trailheadBearing = gps && trailhead ? bearing(gps, trailhead) : null;
  const trailheadDist = gps && trailhead ? haversineKm(gps, trailhead) : null;
  const cardinal = trailheadBearing != null ? cardinalName(trailheadBearing) : null;

  return (
    <div className="space-y-4 pb-4">
      <Card className="overflow-hidden">
        <div ref={mapDivRef} className="h-72 w-full" />
        <div className="p-3">
          <SectionTitle icon={<MapPin size={16} />}>{t.title}</SectionTitle>
          <p className="mt-1 text-xs text-slate-400">{t.subtitle}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              onClick={locate}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
            >
              {locating ? <RefreshCw size={16} className="animate-spin" /> : <Navigation size={16} />}
              {t.locateMe}
            </button>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-3 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700">
              <Upload size={16} /> {t.gpxLoad}
              <input ref={fileRef} type="file" accept=".gpx,text/xml,application/xml" hidden onChange={(e) => onGpxFile(e.target.files)} />
            </label>
          </div>
          {gpxName && (
            <div className="mt-2 flex items-center justify-between rounded-lg bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
              <span>{t.gpxLoaded}: {gpxName}</span>
              <button onClick={clearGpx} className="flex items-center gap-1 font-semibold">
                <Trash2 size={13} /> {t.gpxClear}
              </button>
            </div>
          )}
          {gpxError && <div className="mt-2"><Alert kind="error">{t.gpxBad}</Alert></div>}

          {/* live track recorder */}
          <div className="mt-3 rounded-xl border border-slate-700/60 bg-slate-800/40 p-3">
            <SectionTitle icon={<CircleDot size={16} />}>{t.recTitle}</SectionTitle>
            <p className="mt-1 text-xs text-slate-500">{t.recHint}</p>
            {recording ? (
              <>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <StatTile icon={<Ruler size={16} />} value={formatKm(trackDistanceKm(trackPoints))} label={t.recDistance} accent="text-red-300" />
                  <StatTile
                    icon={<Mountain size={16} />}
                    value={`${Math.max(0, Math.round(trackGain(trackPoints)))} m`}
                    label={t.recGain}
                    accent="text-red-300"
                  />
                  <StatTile
                    icon={<Clock size={16} />}
                    value={formatDuration(recStart ? (Date.now() - recStart) / 60000 : 0)}
                    label={t.recDuration}
                    accent="text-red-300"
                  />
                </div>
                <button
                  onClick={stopRecording}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-red-500"
                >
                  <Square size={15} /> {t.recStop}
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={startRecording}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-red-500"
                >
                  <CircleDot size={15} /> {t.recStart}
                </button>
                {trackPoints.length >= 2 && (
                  <>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <StatTile icon={<Ruler size={16} />} value={formatKm(trackDistanceKm(trackPoints))} label={t.recDistance} />
                      <StatTile icon={<Mountain size={16} />} value={`${Math.round(trackGain(trackPoints))} m`} label={t.recGain} />
                      <StatTile
                        icon={<Clock size={16} />}
                        value={formatDuration(recStart ? (Date.now() - recStart) / 60000 : 0)}
                        label={t.recDuration}
                      />
                    </div>
                    <button
                      onClick={downloadTrack}
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-emerald-950/40 px-3 py-2.5 text-sm font-semibold text-emerald-300"
                    >
                      <Download size={15} /> {t.downloadGpx}
                    </button>
                  </>
                )}
              </>
            )}
            {recording && <span className="mt-2 flex items-center justify-center gap-2 text-xs font-semibold text-red-400"><CircleDot size={12} className="animate-pulse" />REC</span>}
          </div>

          {/* nearby peaks / water / shelters */}
          <div className="mt-3">
            <button
              onClick={loadNearby}
              disabled={nearbyLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-700 bg-sky-950/40 px-3 py-2.5 text-sm font-semibold text-sky-200 transition-colors hover:bg-sky-900/50 disabled:opacity-50"
            >
              {nearbyLoading ? <Spinner /> : <Search size={16} />}
              {t.nearby}
            </button>
            {nearbyError && <div className="mt-2"><Alert kind="error">{nearbyError}</Alert></div>}
            {nearby && (
              <div className="mt-2 rounded-xl border border-slate-700/60 bg-slate-800/40 p-3">
                <p className="text-xs font-semibold text-slate-300">{t.nearbyTitle}</p>
                {nearby.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">{t.noNearby}</p>
                ) : (
                  <div className="mt-2 space-y-1">
                    {nearby.slice(0, 25).map((p, i) => (
                      <a
                        key={i}
                        href={`https://maps.google.com/?q=${p.lat},${p.lon}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-700/40"
                      >
                        {p.kind === 'peak' ? <Mountain size={14} className="text-emerald-300" /> : p.kind === 'water' ? <Droplets size={14} className="text-sky-300" /> : <Home size={14} className="text-amber-300" />}
                        <span className="flex-1 truncate text-slate-200">{p.name}</span>
                        <span className="text-xs text-slate-400">{p.bearing} · {formatKm(p.distKm)}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* live GPS */}
      <Card className="p-4">
        <SectionTitle icon={<Navigation size={16} />}>{t.livePos}</SectionTitle>
        {gps ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            <StatTile icon={<MapPin size={16} />} value={gps.lat.toFixed(5)} label={t.lat} />
            <StatTile icon={<MapPin size={16} />} value={gps.lon.toFixed(5)} label={t.lon} />
            <StatTile icon={<Navigation size={16} />} value={gps.alt != null ? `${Math.round(gps.alt)} m` : '—'} label={t.alt} accent="text-sky-300" />
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-400">{gpsError || t.gpsOff}</p>
        )}
      </Card>

      {/* trailhead */}
      <Card className="p-4">
        <SectionTitle icon={<Car size={16} />}>{t.toTrailhead}</SectionTitle>
        {trailhead ? (
          <div className="mt-3">
            <div className="grid grid-cols-2 gap-2">
              <StatTile
                icon={<Ruler size={16} />}
                value={trailheadDist != null ? formatKm(trailheadDist) : '—'}
                label={t.distance}
                accent="text-amber-300"
              />
              <StatTile
                icon={<Compass size={16} />}
                value={cardinal ? `${Math.round(trailheadBearing ?? 0)}° ${cardinal}` : '—'}
                label={t.bearing}
                accent="text-amber-300"
              />
            </div>
            <p className="mt-2 text-center text-xs text-slate-400">
              {t.trailhead}: {trailhead.lat.toFixed(5)}, {trailhead.lon.toFixed(5)}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <a
                href={`https://maps.google.com/?q=${trailhead.lat},${trailhead.lon}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-3 py-2.5 text-sm font-semibold text-slate-200"
              >
                <MapPin size={16} /> {t.trailhead}
              </a>
              <button
                onClick={clearTrailhead}
                className="flex items-center justify-center gap-2 rounded-xl border border-red-800/60 bg-red-950/40 px-3 py-2.5 text-sm font-semibold text-red-300"
              >
                <Trash2 size={16} /> {t.gpxClear}
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-2 text-sm text-slate-400">{t.noTrailhead}</p>
            <button
              onClick={saveTrailhead}
              disabled={!gps}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-40"
            >
              <Car size={16} /> {t.saveTrailhead}
            </button>
          </>
        )}
        {trailhead && gps && (
          <button
            onClick={saveTrailhead}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-300"
          >
            <Car size={14} /> {t.saveTrailhead}
          </button>
        )}
      </Card>

      {/* SOS */}
      <Card className="border-red-900/50 p-4">
        <SectionTitle icon={<Siren size={16} />}>
          <span className="text-red-300">{t.sosTitle}</span>
        </SectionTitle>

        <button
          onClick={sendSos}
          disabled={!gps}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-4 text-base font-bold uppercase tracking-wide text-white shadow-lg shadow-red-950/50 transition-colors hover:bg-red-500 active:bg-red-700 disabled:opacity-40"
        >
          <Siren size={20} /> {t.sosSend}
        </button>
        <p className="mt-2 text-xs text-slate-400">{t.sosHint}</p>
        {gps && !sosCopied && <p className="mt-1 text-xs text-slate-500">{t.sosNeedGps}</p>}
        {sosCopied && <div className="mt-2"><Alert kind="success">{t.sosCopied}</Alert></div>}

        <div className="mt-4 border-t border-slate-700/60 pt-3">
          <SectionTitle icon={<MessageSquareHeart size={16} />}>{t.checkIn}</SectionTitle>
          <p className="mt-1 text-xs text-slate-400">{t.checkInHint}</p>
          <button
            onClick={sendCheckIn}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-sky-700 bg-sky-950/40 px-3 py-2.5 text-sm font-semibold text-sky-200 transition-colors hover:bg-sky-900/50"
          >
            <MessageSquareHeart size={16} /> {t.checkInGen}
          </button>
          {checkInCopied && <div className="mt-2"><Alert kind="success">{t.checkInCopied}</Alert></div>}
        </div>

        {/* SOS strobe & whistle */}
        <div className="mt-4 border-t border-slate-700/60 pt-3">
          <SectionTitle icon={<Volume2 size={16} />}>{t.sosStrobe}</SectionTitle>
          <p className="mt-1 text-xs text-slate-400">{t.sosStrobeHint}</p>
          <button
            onClick={toggleStrobe}
            className={`mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-bold uppercase tracking-wide transition-colors ${
              strobing ? 'bg-white text-slate-950 animate-pulse' : 'border border-amber-600 bg-amber-950/40 text-amber-200 hover:bg-amber-900/50'
            }`}
          >
            <Lightbulb size={16} /> {strobing ? t.stopStrobe : t.sosStrobe}
          </button>
        </div>

        {/* lightning timer */}
        <div className="mt-4 border-t border-slate-700/60 pt-3">
          <SectionTitle icon={<Zap size={16} />}>{t.lightning}</SectionTitle>
          <p className="mt-1 text-xs text-slate-400">{t.lightningHint}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              onClick={() => { setFlashTime(Date.now()); setThunderTime(null); }}
              className={`rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${
                flashTime == null ? 'bg-amber-500 text-slate-950 hover:bg-amber-400' : 'border border-slate-600 bg-slate-800 text-slate-300'
              }`}
            >
              <Zap size={16} className="mx-auto mb-1" />
              {t.flash}
            </button>
            <button
              onClick={() => flashTime != null && setThunderTime(Date.now())}
              disabled={flashTime == null}
              className={`rounded-xl px-3 py-3 text-sm font-semibold transition-colors disabled:opacity-40 ${
                flashTime != null && thunderTime == null ? 'bg-sky-500 text-slate-950 hover:bg-sky-400' : 'border border-slate-600 bg-slate-800 text-slate-300'
              }`}
            >
              <Zap size={16} className="mx-auto mb-1" />
              {t.thunder}
            </button>
          </div>
          {stormKm != null && lightningGapSec != null && (
            <div className="mt-2 rounded-xl border border-slate-700 bg-slate-800/60 p-3 text-center">
              <p className="text-sm text-slate-300">{t.stormAt}</p>
              <p className="text-2xl font-bold text-amber-300">
                {stormKm} km <span className="text-sm font-normal text-slate-400">({(Number(stormKm) * 1000).toFixed(0)} m, {lightningGapSec} s)</span>
              </p>
              <p className="mt-1 text-xs text-slate-400">{t.stormAway}</p>
              <p className={`mt-2 rounded-lg px-3 py-2 text-xs leading-relaxed ${lightningGapSec < 30 ? 'bg-red-950/50 text-red-200' : 'bg-emerald-950/50 text-emerald-200'}`}>
                {lightningGapSec < 30 ? t.stormAdvice : t.stormSafe}
              </p>
            </div>
          )}
          {(flashTime != null || thunderTime != null) && (
            <button
              onClick={() => { setFlashTime(null); setThunderTime(null); }}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/60 px-3 py-2 text-xs font-medium text-slate-300"
            >
              <RefreshCw size={13} /> {t.reset}
            </button>
          )}
        </div>

        {/* rescue numbers */}
        <div className="mt-4 border-t border-slate-700/60 pt-3">
          <SectionTitle icon={<Phone size={16} />}>{t.rescue}</SectionTitle>
          <p className="mt-1 text-xs text-slate-400">{t.rescueHint}</p>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {rescueNumbers.map((r) => (
              <a
                key={r.country + r.number}
                href={`tel:${r.number.split('/')[0].trim()}`}
                className="rounded-lg border border-slate-700 bg-slate-800/60 px-2.5 py-2 transition-colors hover:border-emerald-600"
              >
                <p className="text-[10px] uppercase tracking-wide text-slate-400">{r.country}</p>
                <p className="text-sm font-bold text-emerald-300">{r.number}</p>
              </a>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}

function haversineKm(a: LatLon, b: LatLon): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function bearing(a: LatLon, b: LatLon): number {
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos(la2);
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLon);
  return (Math.atan2(y, x) * 180) / Math.PI >= 0
    ? (Math.atan2(y, x) * 180) / Math.PI
    : (Math.atan2(y, x) * 180) / Math.PI + 360;
}

function cardinalName(deg: number): string {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(deg / 45) % 8];
}

function formatKm(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(2)} km`;
}

function trackGain(points: TrackPoint[]): number {
  let gain = 0;
  for (let i = 1; i < points.length; i++) {
    const d = (points[i].ele ?? 0) - (points[i - 1].ele ?? 0);
    if (d > 0) gain += d;
  }
  return gain;
}
