import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Wifi,
  Navigation,
  Music,
  Gauge,
  AlertTriangle,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Send,
  ExternalLink,
  Smartphone,
  ShieldAlert,
  Car,
  Camera,
} from 'lucide-react';
import type { AudioSource, ManeuverType } from '../data/headunitConfig';
import type { NavProvider, WazeAlertType } from '../hooks/usePhoneBridge';

interface PhoneCompanionViewProps {
  roomCode: string;
  token: string;
}

const SAMPLE_SPOTIFY_TRACKS = [
  {
    title: 'Blinding Lights',
    artist: 'The Weeknd',
    album: 'After Hours · Spotify',
    durationSec: 200,
    source: 'spotify' as AudioSource,
  },
  {
    title: 'Midnight City',
    artist: 'M83',
    album: "Hurry Up, We're Dreaming · Spotify",
    durationSec: 243,
    source: 'spotify' as AudioSource,
  },
  {
    title: 'Tokyo Drift (Fast & Furious)',
    artist: 'Teriyaki Boyz',
    album: 'Spotify Car Mix',
    durationSec: 255,
    source: 'spotify' as AudioSource,
  },
];

export function PhoneCompanionView({ roomCode, token }: PhoneCompanionViewProps) {
  const [connStatus, setConnStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [deviceName, setDeviceName] = useState<string>('My Phone');
  const [transport, setTransport] = useState<'wifi' | 'hotspot'>('hotspot');
  const [lastHeadunitCmd, setLastHeadunitCmd] = useState<string | null>(null);

  // Live Phone Geolocation GPS
  const [gpsActive, setGpsActive] = useState(false);
  const [gpsSpeed, setGpsSpeed] = useState(0);
  const [gpsHeading, setGpsHeading] = useState(0);
  const [gpsCoords, setGpsCoords] = useState<string>('Waiting for GPS');
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Waze / Google Maps navigation push form
  const [navProvider, setNavProvider] = useState<NavProvider>('waze');
  const [destName, setDestName] = useState('KLCC North Tower');
  const [street, setStreet] = useState('Jalan Tun Razak');
  const [maneuver, setManeuver] = useState<ManeuverType>('right');
  const [distanceMeters, setDistanceMeters] = useState(350);
  const [etaMinutes, setEtaMinutes] = useState(12);
  const [remainingKm, setRemainingKm] = useState(6.4);

  // Spotify / Phone Media sync
  const [mediaIdx, setMediaIdx] = useState(0);
  const [mediaSource, setMediaSource] = useState<AudioSource>('spotify');
  const [trackTitle, setTrackTitle] = useState(SAMPLE_SPOTIFY_TRACKS[0].title);
  const [trackArtist, setTrackArtist] = useState(SAMPLE_SPOTIFY_TRACKS[0].artist);
  const [isPlaying, setIsPlaying] = useState(true);
  const [trackPos, setTrackPos] = useState(34);

  const wsRef = useRef<WebSocket | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const sendMessage = useCallback((type: string, payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, payload }));
    }
  }, []);

  // Connect to Car Headunit WebSocket room
  useEffect(() => {
    let disposed = false;
    let retryTimer: number | null = null;

    const connect = () => {
      if (disposed) return;
      setConnStatus('connecting');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        code: roomCode,
        token,
        role: 'phone',
        device: deviceName,
        transport,
      });
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/bridge?${params.toString()}`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!disposed) setConnStatus('connected');
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as {
            type: string;
            payload?: { action?: string; value?: number };
          };
          if (msg.type === 'headunit:command' && msg.payload?.action) {
            const act = msg.payload.action;
            setLastHeadunitCmd(`Headunit sent: ${act}${msg.payload.value !== undefined ? ` (${msg.payload.value}%)` : ''}`);
            if (act === 'play') setIsPlaying(true);
            else if (act === 'pause') setIsPlaying(false);
            else if (act === 'next') {
              setMediaIdx((i) => {
                const next = (i + 1) % SAMPLE_SPOTIFY_TRACKS.length;
                const trk = SAMPLE_SPOTIFY_TRACKS[next];
                setTrackTitle(trk.title);
                setTrackArtist(trk.artist);
                setTrackPos(0);
                setIsPlaying(true);
                sendMessage('phone:media', {
                  source: mediaSource,
                  title: trk.title,
                  artist: trk.artist,
                  album: trk.album,
                  isPlaying: true,
                  positionSec: 0,
                  durationSec: trk.durationSec,
                });
                return next;
              });
            } else if (act === 'prev') {
              setMediaIdx((i) => {
                const prev = (i - 1 + SAMPLE_SPOTIFY_TRACKS.length) % SAMPLE_SPOTIFY_TRACKS.length;
                const trk = SAMPLE_SPOTIFY_TRACKS[prev];
                setTrackTitle(trk.title);
                setTrackArtist(trk.artist);
                setTrackPos(0);
                setIsPlaying(true);
                sendMessage('phone:media', {
                  source: mediaSource,
                  title: trk.title,
                  artist: trk.artist,
                  album: trk.album,
                  isPlaying: true,
                  positionSec: 0,
                  durationSec: trk.durationSec,
                });
                return prev;
              });
            }
          }
        } catch {
          // Ignore invalid JSON
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setConnStatus('disconnected');
        retryTimer = window.setTimeout(connect, 2500);
      };

      ws.onerror = () => ws.close();
    };

    connect();
    return () => {
      disposed = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      if (wsRef.current) wsRef.current.close();
    };
  }, [roomCode, token, deviceName, transport, mediaSource, sendMessage]);

  // Real browser Geolocation GPS streaming
  useEffect(() => {
    if (!gpsActive) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported on this browser.');
      setGpsActive(false);
      return;
    }

    setGpsError(null);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const speedKmh = pos.coords.speed && pos.coords.speed > 0 ? pos.coords.speed * 3.6 : 0;
        const headingDeg = pos.coords.heading && !Number.isNaN(pos.coords.heading) ? pos.coords.heading : 0;
        setGpsSpeed(Math.round(speedKmh));
        setGpsHeading(Math.round(headingDeg));
        setGpsCoords(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        sendMessage('phone:gps', {
          speedKmh: Number(speedKmh.toFixed(1)),
          headingDeg: Math.round(headingDeg),
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyM: Math.round(pos.coords.accuracy),
        });
      },
      (err) => {
        setGpsError(err.message || 'Location permission denied');
        setGpsActive(false);
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 },
    );

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [gpsActive, sendMessage]);

  const pushNavigation = () => {
    const prefixMap: Record<ManeuverType, string> = {
      right: 'turn right onto',
      left: 'turn left onto',
      'slight-right': 'keep right toward',
      'slight-left': 'keep left toward',
      straight: 'continue on',
      arrive: 'arrive at',
    };
    sendMessage('phone:navigation', {
      provider: navProvider,
      maneuver,
      instructionPrefix: prefixMap[maneuver],
      street,
      distanceMeters,
      etaMinutes,
      remainingKm,
      destinationName: destName,
    });
  };

  const pushWazeAlert = (alertType: WazeAlertType, label: string) => {
    sendMessage('phone:waze_alert', {
      alertType,
      label,
      distanceMeters: 450,
    });
  };

  const pushMedia = (playingOverride?: boolean, titleOverride?: string, artistOverride?: string) => {
    const nextPlaying = playingOverride ?? isPlaying;
    const nextTitle = titleOverride ?? trackTitle;
    const nextArtist = artistOverride ?? trackArtist;
    setIsPlaying(nextPlaying);
    sendMessage('phone:media', {
      source: mediaSource,
      title: nextTitle,
      artist: nextArtist,
      album: mediaSource === 'spotify' ? 'Spotify Connect' : mediaSource === 'youtube_music' ? 'YouTube Music' : 'Bluetooth Audio',
      isPlaying: nextPlaying,
      positionSec: trackPos,
      durationSec: SAMPLE_SPOTIFY_TRACKS[mediaIdx]?.durationSec ?? 220,
    });
  };

  const openNativeAppUrl =
    navProvider === 'waze'
      ? `https://waze.com/ul?q=${encodeURIComponent(destName)}&navigate=yes`
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destName)}`;

  return (
    <div className="w-screen h-screen overflow-y-auto bg-[#0B0D12] text-white p-4 pb-10">
      <div className="max-w-lg mx-auto space-y-4">
        {/* Mobile Companion Header */}
        <header className="rounded-2xl bg-[#141821] border border-white/[0.08] p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#00E5FF]/15 text-[#00E5FF] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold leading-tight truncate">KuroDrive Phone Companion</h1>
              <div className="flex items-center gap-2 text-xs text-slate-400 font-mono mt-0.5">
                <span>Room {roomCode}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    connStatus === 'connected'
                      ? 'text-emerald-400'
                      : connStatus === 'connecting'
                      ? 'text-[#FFB300]'
                      : 'text-rose-400'
                  }
                >
                  {connStatus === 'connected' ? 'Linked to Headunit' : connStatus}
                </span>
              </div>
            </div>
          </div>

          <a
            href="/"
            className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] text-xs font-semibold text-slate-200 flex items-center whitespace-nowrap shrink-0"
          >
            Headunit UI
          </a>
        </header>

        {/* Transport & Device Name */}
        <div className="rounded-2xl bg-[#141821] border border-white/[0.08] p-3.5 flex items-center gap-2.5">
          <input
            type="text"
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            aria-label="Phone device name"
            className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-sm text-white focus:outline-none focus:border-[#00E5FF]"
          />
          <div className="inline-flex p-1 rounded-xl bg-[#0B0D12] border border-white/[0.06] shrink-0">
            {(['hotspot', 'wifi'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTransport(t)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                  transport === t ? 'bg-[#00E5FF] text-[#0B0D12]' : 'text-slate-400'
                }`}
              >
                <Wifi className="w-3.5 h-3.5" />
                <span>{t === 'hotspot' ? 'Hotspot' : 'Wi-Fi'}</span>
              </button>
            ))}
          </div>
        </div>

        {lastHeadunitCmd && (
          <div className="rounded-xl px-4 py-2.5 bg-[#00E5FF]/12 border border-[#00E5FF]/30 text-xs font-mono text-[#00E5FF]">
            {lastHeadunitCmd}
          </div>
        )}

        {/* 1. Live Phone GPS Card */}
        <section className="rounded-2xl bg-[#141821] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Gauge className="w-4 h-4 text-[#00E5FF]" />
              <span>Live Phone GPS Stream</span>
            </div>
            <button
              type="button"
              onClick={() => setGpsActive((v) => !v)}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
                gpsActive ? 'bg-[#FFB300] text-[#0B0D12]' : 'bg-[#00E5FF] text-[#0B0D12]'
              }`}
            >
              {gpsActive ? 'Stop GPS' : 'Stream Phone GPS'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center font-mono">
            <div className="rounded-xl bg-[#0B0D12] p-2.5 border border-white/[0.06]">
              <div className="text-[10px] text-slate-400">Speed</div>
              <div className="text-lg font-bold tabular-nums">{gpsSpeed} km/h</div>
            </div>
            <div className="rounded-xl bg-[#0B0D12] p-2.5 border border-white/[0.06]">
              <div className="text-[10px] text-slate-400">Heading</div>
              <div className="text-lg font-bold tabular-nums">{gpsHeading}°</div>
            </div>
            <div className="rounded-xl bg-[#0B0D12] p-2.5 border border-white/[0.06]">
              <div className="text-[10px] text-slate-400">Coords</div>
              <div className="text-[11px] font-semibold truncate mt-1">{gpsCoords}</div>
            </div>
          </div>

          {gpsError && <div className="text-xs text-amber-400">{gpsError}</div>}
        </section>

        {/* 2. Waze & Google Maps Navigation Sync */}
        <section className="rounded-2xl bg-[#141821] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Navigation className="w-4 h-4 text-[#00E5FF]" />
              <span>Waze & Google Maps Sync</span>
            </div>

            <div className="inline-flex p-0.5 rounded-lg bg-[#0B0D12] border border-white/[0.06]">
              {(
                [
                  { id: 'waze', label: 'Waze' },
                  { id: 'gmaps', label: 'Google Maps' },
                ] as { id: NavProvider; label: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setNavProvider(p.id)}
                  className={`h-8 px-3 rounded-md text-xs font-semibold cursor-pointer ${
                    navProvider === p.id ? 'bg-[#00E5FF] text-[#0B0D12]' : 'text-slate-400'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-400">Destination</span>
              <input
                type="text"
                value={destName}
                onChange={(e) => setDestName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-400">Next Street</span>
              <input
                type="text"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-400">Turn</span>
              <select
                value={maneuver}
                onChange={(e) => setManeuver(e.target.value as ManeuverType)}
                className="w-full h-10 px-2 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-xs"
              >
                <option value="right">Turn Right</option>
                <option value="left">Turn Left</option>
                <option value="slight-right">Keep Right</option>
                <option value="slight-left">Keep Left</option>
                <option value="straight">Straight</option>
                <option value="arrive">Arrive</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-400">Turn Dist (m)</span>
              <input
                type="number"
                value={distanceMeters}
                onChange={(e) => setDistanceMeters(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-sm font-mono"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-400">ETA (min)</span>
              <input
                type="number"
                value={etaMinutes}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setEtaMinutes(v);
                  setRemainingKm(Number((v * 0.52).toFixed(1)));
                }}
                className="w-full h-10 px-3 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-sm font-mono"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={pushNavigation}
              className="flex-1 min-h-[46px] rounded-xl bg-[#00E5FF] text-[#0B0D12] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Push to Car Screen</span>
            </button>

            <a
              href={openNativeAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] px-3.5 rounded-xl bg-white/[0.07] text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Open App</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* 1-Tap Waze Alerts */}
          <div className="pt-2 border-t border-white/[0.08]">
            <div className="text-[11px] text-slate-400 mb-2">Send Waze Road Alert to Car Display</div>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { type: 'police', label: 'Police', text: 'Police reported ahead', icon: ShieldAlert },
                  { type: 'hazard', label: 'Hazard', text: 'Object on road ahead', icon: AlertTriangle },
                  { type: 'traffic', label: 'Traffic', text: 'Standstill traffic ahead', icon: Car },
                  { type: 'camera', label: 'Camera', text: 'Speed camera ahead', icon: Camera },
                ] as { type: WazeAlertType; label: string; text: string; icon: React.ComponentType<{ className?: string }> }[]
              ).map(({ type, label, text, icon: Icon }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => pushWazeAlert(type, text)}
                  className="min-h-[48px] rounded-xl bg-[#0B0D12] border border-white/[0.08] hover:border-[#FFB300]/50 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-slate-200 cursor-pointer"
                >
                  <Icon className="w-4 h-4 text-[#FFB300]" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Spotify & Media Sync */}
        <section className="rounded-2xl bg-[#141821] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Music className="w-4 h-4 text-emerald-400" />
              <span>Spotify / Media Bridge</span>
            </div>

            <div className="inline-flex p-0.5 rounded-lg bg-[#0B0D12] border border-white/[0.06]">
              {(
                [
                  { id: 'spotify', label: 'Spotify' },
                  { id: 'youtube_music', label: 'YT Music' },
                  { id: 'bluetooth', label: 'BT' },
                ] as { id: AudioSource; label: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setMediaSource(s.id)}
                  className={`h-8 px-2.5 rounded-md text-xs font-semibold cursor-pointer ${
                    mediaSource === s.id ? 'bg-emerald-500 text-[#0B0D12]' : 'text-slate-400'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={trackTitle}
              onChange={(e) => setTrackTitle(e.target.value)}
              placeholder="Track title"
              className="h-10 px-3 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-sm"
            />
            <input
              type="text"
              value={trackArtist}
              onChange={(e) => setTrackArtist(e.target.value)}
              placeholder="Artist"
              className="h-10 px-3 rounded-xl bg-[#0B0D12] border border-white/[0.08] text-sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const prev = (mediaIdx - 1 + SAMPLE_SPOTIFY_TRACKS.length) % SAMPLE_SPOTIFY_TRACKS.length;
                setMediaIdx(prev);
                const trk = SAMPLE_SPOTIFY_TRACKS[prev];
                setTrackTitle(trk.title);
                setTrackArtist(trk.artist);
                setTrackPos(0);
                pushMedia(true, trk.title, trk.artist);
              }}
              className="w-12 h-12 rounded-xl bg-[#0B0D12] border border-white/[0.08] flex items-center justify-center cursor-pointer"
              aria-label="Previous"
            >
              <SkipBack className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => pushMedia(!isPlaying)}
              className="flex-1 h-12 rounded-xl bg-emerald-500 text-[#0B0D12] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
              <span>{isPlaying ? 'Sync Playing' : 'Sync Paused'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = (mediaIdx + 1) % SAMPLE_SPOTIFY_TRACKS.length;
                setMediaIdx(next);
                const trk = SAMPLE_SPOTIFY_TRACKS[next];
                setTrackTitle(trk.title);
                setTrackArtist(trk.artist);
                setTrackPos(0);
                pushMedia(true, trk.title, trk.artist);
              }}
              className="w-12 h-12 rounded-xl bg-[#0B0D12] border border-white/[0.08] flex items-center justify-center cursor-pointer"
              aria-label="Next"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
