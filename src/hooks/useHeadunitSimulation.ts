import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  DESTINATIONS,
  EQ_PRESETS,
  INITIAL_OBD2,
  TRACKS,
  type AudioSource,
  type DestinationPreset,
  type MapPoint,
  type Obd2Telemetry,
  type RoutePreference,
  type RouteStep,
  type SpeedUnit,
  type TrackItem,
} from '../data/headunitConfig';
import type { PhoneBridgeController } from './usePhoneBridge';

export interface PolylineSample {
  x: number;
  y: number;
  headingDeg: number; // 0 = North, 90 = East, 180 = South, 270 = West
  cardinal: string;
}

export function samplePolyline(points: MapPoint[], progress: number): PolylineSample {
  if (points.length < 2) {
    return { x: 500, y: 350, headingDeg: 45, cardinal: 'NE' };
  }

  const clamped = Math.max(0, Math.min(1, progress));
  const segLengths: number[] = [];
  let totalLen = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const len = Math.hypot(dx, dy);
    segLengths.push(len);
    totalLen += len;
  }

  let targetDist = clamped * totalLen;
  let segIndex = 0;

  while (segIndex < segLengths.length - 1 && targetDist > segLengths[segIndex]) {
    targetDist -= segLengths[segIndex];
    segIndex++;
  }

  const p0 = points[segIndex];
  const p1 = points[segIndex + 1];
  const segLen = segLengths[segIndex] || 1;
  const t = Math.max(0, Math.min(1, targetDist / segLen));

  const x = p0.x + (p1.x - p0.x) * t;
  const y = p0.y + (p1.y - p0.y) * t;

  // Screen SVG coordinates: +x is East, -y is North
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const rad = Math.atan2(dx, -dy);
  const headingDeg = ((rad * 180) / Math.PI + 360) % 360;

  const cardinals = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const cardinal = cardinals[Math.round(headingDeg / 45) % 8];

  return { x, y, headingDeg, cardinal };
}

function computeGearAndRpm(speedKmh: number): { gear: string; rpm: number } {
  if (speedKmh < 1) {
    return { gear: 'D1', rpm: 780 };
  }
  if (speedKmh < 24) {
    return { gear: 'D1', rpm: Math.round(1250 + (speedKmh / 24) * 2950) };
  }
  if (speedKmh < 46) {
    return { gear: 'D2', rpm: Math.round(1500 + ((speedKmh - 24) / 22) * 2650) };
  }
  if (speedKmh < 72) {
    return { gear: 'D3', rpm: Math.round(1650 + ((speedKmh - 46) / 26) * 2450) };
  }
  if (speedKmh < 98) {
    return { gear: 'D4', rpm: Math.round(1800 + ((speedKmh - 72) / 26) * 2350) };
  }
  if (speedKmh < 128) {
    return { gear: 'D5', rpm: Math.round(2050 + ((speedKmh - 98) / 30) * 2400) };
  }
  return { gear: 'D6', rpm: Math.min(6800, Math.round(2400 + ((speedKmh - 128) / 45) * 2800)) };
}

export function useHeadunitSimulation(bridge?: PhoneBridgeController) {
  // Simulation master switch
  const [isSimulating, setIsSimulating] = useState(false);
  const [simSpeedMultiplier, setSimSpeedMultiplier] = useState<number>(1);
  const [speedUnit, setSpeedUnit] = useState<SpeedUnit>('km/h');

  // Navigation state — start at 18.6% of Work route so first maneuver reads ~450 m onto Jalan Tun Razak
  const [destinationId, setDestinationId] = useState<DestinationPreset['id']>('work');
  const [routePref, setRoutePref] = useState<RoutePreference>('fastest');
  const [routeProgress, setRouteProgress] = useState<number>(0.186);
  const [showTraffic, setShowTraffic] = useState<boolean>(true);
  const [mapProviderStyle, setMapProviderStyle] = useState<'native' | 'waze' | 'gmaps'>('native');

  // Driving telemetry state
  const [speedKmh, setSpeedKmh] = useState<number>(64);
  const [obd2, setObd2] = useState<Obd2Telemetry>(INITIAL_OBD2);

  // Media player state
  const [trackIndex, setTrackIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [trackPositionSec, setTrackPositionSec] = useState<number>(74);
  const [audioSource, setAudioSource] = useState<AudioSource>('spotify');
  const [volume, setVolume] = useState<number>(68);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [activeEqId, setActiveEqId] = useState<string>('jdm');
  const [eqBands, setEqBands] = useState<[number, number, number, number, number]>(
    EQ_PRESETS.find((p) => p.id === 'jdm')?.bands ?? [4, 1, -1, 3, 4],
  );

  // Live digital clock
  const [now, setNow] = useState<Date>(() => new Date());

  const simPhaseRef = useRef<number>(0.7);
  const targetSpeedRef = useRef<number>(64);

  // Clock tick (1s)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const activeDestination = useMemo(
    () => DESTINATIONS.find((d) => d.id === destinationId) ?? DESTINATIONS[0],
    [destinationId],
  );

  const activeWaypoints = useMemo(
    () => activeDestination.altWaypoints[routePref] ?? activeDestination.waypoints,
    [activeDestination, routePref],
  );

  const liveGps = bridge?.liveGps ?? null;
  const liveNav = bridge?.liveNavigation ?? null;
  const liveMedia = bridge?.liveMedia ?? null;
  const liveWazeAlert = bridge?.liveWazeAlert ?? null;

  const baseVehiclePose = useMemo(
    () => samplePolyline(activeWaypoints, routeProgress),
    [activeWaypoints, routeProgress],
  );

  const vehiclePose = useMemo(() => {
    if (!liveGps) return baseVehiclePose;
    const cardinals = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const deg = ((liveGps.headingDeg % 360) + 360) % 360;
    return {
      ...baseVehiclePose,
      headingDeg: deg,
      cardinal: cardinals[Math.round(deg / 45) % 8],
    };
  }, [baseVehiclePose, liveGps]);

  const effectiveSpeedKmh = liveGps ? liveGps.speedKmh : speedKmh;
  const { gear, rpm } = useMemo(() => computeGearAndRpm(effectiveSpeedKmh), [effectiveSpeedKmh]);

  // Compute remaining distance, ETA, and active turn-by-turn step (preferring live Waze/Google Maps from phone)
  const routeDistanceMultiplier = routePref === 'fastest' ? 1 : routePref === 'no_tolls' ? 1.12 : 1.2;
  const totalRouteKm = activeDestination.totalDistanceKm * routeDistanceMultiplier;
  const remainingKm = liveNav ? liveNav.remainingKm : Math.max(0, totalRouteKm * (1 - routeProgress));

  const nextStep: RouteStep = useMemo(() => {
    if (liveNav) {
      return {
        id: 'phone-live-step',
        maneuver: liveNav.maneuver,
        instructionPrefix: liveNav.instructionPrefix,
        street: liveNav.street,
        atProgress: 0.5,
        distanceKmFromStart: liveNav.remainingKm,
      };
    }
    const found = activeDestination.steps.find((s) => s.atProgress > routeProgress + 0.005);
    return found ?? activeDestination.steps[activeDestination.steps.length - 1];
  }, [activeDestination, routeProgress, liveNav]);

  const distanceToNextTurnMeters = useMemo(() => {
    if (liveNav) return liveNav.distanceMeters;
    const deltaProgress = Math.max(0, nextStep.atProgress - routeProgress);
    const meters = deltaProgress * totalRouteKm * 1000;
    if (meters >= 1000) {
      return Math.round(meters / 100) * 100;
    }
    if (meters >= 100) {
      return Math.round(meters / 10) * 10;
    }
    return Math.max(10, Math.round(meters / 5) * 5);
  }, [nextStep, routeProgress, totalRouteKm, liveNav]);

  const remainingEtaMinutes = useMemo(() => {
    if (liveNav) return Math.max(1, liveNav.etaMinutes);
    const speedFactor = effectiveSpeedKmh > 15 ? Math.max(0.65, Math.min(1.4, 58 / effectiveSpeedKmh)) : 1.1;
    const baseRemaining = activeDestination.baseEtaMinutes * routeDistanceMultiplier * (1 - routeProgress);
    return Math.max(1, Math.round(baseRemaining * speedFactor));
  }, [activeDestination, routeDistanceMultiplier, routeProgress, effectiveSpeedKmh, liveNav]);

  const arrivalTimeText = useMemo(() => {
    const etaDate = new Date(now.getTime() + remainingEtaMinutes * 60_000);
    return etaDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }, [now, remainingEtaMinutes]);

  const currentTrack: TrackItem = useMemo(() => {
    const base = TRACKS[trackIndex] ?? TRACKS[0];
    if (!liveMedia) return base;
    return {
      id: `phone-${liveMedia.updatedAt}`,
      title: liveMedia.title,
      artist: liveMedia.artist,
      album: liveMedia.album,
      durationSec: liveMedia.durationSec,
      coverUrl: liveMedia.coverUrl ?? base.coverUrl,
      fallbackGradient: base.fallbackGradient,
      bpm: base.bpm,
    };
  }, [trackIndex, liveMedia]);

  const effectiveIsPlaying = liveMedia ? liveMedia.isPlaying : isPlaying;
  const effectiveAudioSource = liveMedia ? liveMedia.source : audioSource;
  const effectiveTrackPositionSec = liveMedia ? liveMedia.positionSec : trackPositionSec;

  // Driving physics & route progression loop (100ms smooth tick)
  useEffect(() => {
    if (!isSimulating) return;

    const dt = 0.1; // seconds
    const interval = window.setInterval(() => {
      simPhaseRef.current += dt * 0.42 * simSpeedMultiplier;
      const phase = simPhaseRef.current;

      const wave =
        68 +
        34 * Math.sin(phase * 0.85) +
        18 * Math.sin(phase * 2.1 + 0.6) -
        14 * Math.max(0, Math.cos(phase * 1.4));
      const clampedTarget = Math.max(18, Math.min(126, wave));
      targetSpeedRef.current = clampedTarget;

      setSpeedKmh((prev) => {
        const diff = clampedTarget - prev;
        const next = prev + diff * 0.085;
        return Math.max(0, Math.min(160, next));
      });

      setRouteProgress((prev) => {
        const currentSpeed = targetSpeedRef.current;
        const kmStep = ((currentSpeed / 3600) * dt * 18) * simSpeedMultiplier;
        const deltaProg = kmStep / Math.max(1, totalRouteKm);
        const next = prev + deltaProg;
        return next >= 0.995 ? 0.03 : next;
      });

      setObd2((prev) => {
        const spd = targetSpeedRef.current;
        const throttle = Math.max(6, Math.min(82, Math.round(10 + (spd / 125) * 58 + Math.sin(phase * 3) * 8)));
        const boost = Number(Math.max(-0.35, Math.min(1.15, -0.2 + (throttle / 80) * 1.25)).toFixed(2));
        const instFuel = Number(Math.max(4.4, Math.min(16.8, 4.8 + (throttle / 100) * 11.4)).toFixed(1));
        const tripStepKm = ((spd / 3600) * dt * 8) * simSpeedMultiplier;
        const coolantTarget = 89 + (spd > 90 ? 3 : 0) + Math.sin(phase * 0.5) * 1.2;
        const oilTarget = 95 + (spd > 90 ? 5 : 0) + Math.cos(phase * 0.4) * 1.4;

        return {
          ...prev,
          coolantTempC: Number((prev.coolantTempC + (coolantTarget - prev.coolantTempC) * 0.06).toFixed(1)),
          oilTempC: Number((prev.oilTempC + (oilTarget - prev.oilTempC) * 0.05).toFixed(1)),
          batteryVolts: Number((14.1 + Math.sin(phase * 1.7) * 0.12).toFixed(1)),
          intakeTempC: Math.round(33 + Math.sin(phase * 0.6) * 2),
          throttlePct: throttle,
          boostBar: boost,
          instantFuelL100: instFuel,
          avgFuelL100: Number((prev.avgFuelL100 * 0.996 + instFuel * 0.004).toFixed(1)),
          tripAKm: Number((prev.tripAKm + tripStepKm).toFixed(1)),
          tripBKm: Number((prev.tripBKm + tripStepKm).toFixed(1)),
          fuelLevelPct: Math.max(12, Number((prev.fuelLevelPct - tripStepKm * 0.015).toFixed(2))),
          tires: prev.tires.map((tire) => ({
            ...tire,
            tempC: Math.min(44, Math.max(33, Math.round(35 + (spd / 120) * 6))),
          })),
        };
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [isSimulating, simSpeedMultiplier, totalRouteKm]);

  // Media playback timer
  useEffect(() => {
    if (!isPlaying || liveMedia) return;
    const timer = window.setInterval(() => {
      setTrackPositionSec((prev) => {
        if (prev + 1 >= currentTrack.durationSec) {
          setTrackIndex((idx) => (idx + 1) % TRACKS.length);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, currentTrack.durationSec, liveMedia]);

  // Actions
  const toggleSimulation = useCallback(() => {
    setIsSimulating((prev) => {
      const next = !prev;
      if (next) {
        setIsPlaying(true);
      }
      return next;
    });
  }, []);

  const selectDestination = useCallback((id: DestinationPreset['id']) => {
    setDestinationId(id);
    setRouteProgress(id === 'work' ? 0.186 : 0.08);
  }, []);

  const togglePlayPause = useCallback(() => {
    if (bridge?.phoneConnected && liveMedia) {
      bridge.sendCommandToPhone(liveMedia.isPlaying ? 'pause' : 'play');
    }
    setIsPlaying((prev) => !prev);
  }, [bridge, liveMedia]);

  const nextTrack = useCallback(() => {
    if (bridge?.phoneConnected && liveMedia) {
      bridge.sendCommandToPhone('next');
    }
    setTrackIndex((prev) => (prev + 1) % TRACKS.length);
    setTrackPositionSec(0);
    setIsPlaying(true);
  }, [bridge, liveMedia]);

  const prevTrack = useCallback(() => {
    if (bridge?.phoneConnected && liveMedia) {
      bridge.sendCommandToPhone('prev');
    }
    setTrackPositionSec((pos) => {
      if (pos > 5) return 0;
      setTrackIndex((prev) => (prev - 1 + TRACKS.length) % TRACKS.length);
      return 0;
    });
    setIsPlaying(true);
  }, [bridge, liveMedia]);

  const selectTrack = useCallback((idx: number) => {
    setTrackIndex(idx);
    setTrackPositionSec(0);
    setIsPlaying(true);
  }, []);

  const seekTrack = useCallback(
    (sec: number) => {
      setTrackPositionSec(Math.max(0, Math.min(currentTrack.durationSec, sec)));
    },
    [currentTrack.durationSec],
  );

  const handleSetVolume = useCallback(
    (val: number) => {
      setVolume(val);
      if (bridge?.phoneConnected) {
        bridge.sendCommandToPhone('volume', val);
      }
    },
    [bridge],
  );

  const dismissWazeAlert = useCallback(() => {
    bridge?.sendCommandToPhone('clear_alert');
  }, [bridge]);

  const applyEqPreset = useCallback((presetId: string) => {
    const preset = EQ_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActiveEqId(preset.id);
    setEqBands([...preset.bands] as [number, number, number, number, number]);
  }, []);

  const updateEqBand = useCallback((bandIdx: number, value: number) => {
    setActiveEqId('custom');
    setEqBands((prev) => {
      const copy = [...prev] as [number, number, number, number, number];
      copy[bandIdx] = value;
      return copy;
    });
  }, []);

  const resetTrip = useCallback((trip: 'A' | 'B') => {
    setObd2((prev) => ({
      ...prev,
      tripAKm: trip === 'A' ? 0.0 : prev.tripAKm,
      tripBKm: trip === 'B' ? 0.0 : prev.tripBKm,
    }));
  }, []);

  const displaySpeed = useMemo(() => {
    const value = speedUnit === 'km/h' ? effectiveSpeedKmh : effectiveSpeedKmh * 0.621371;
    return Math.round(value);
  }, [effectiveSpeedKmh, speedUnit]);

  const formattedClock = useMemo(
    () => now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
    [now],
  );

  return {
    // Simulation
    isSimulating,
    toggleSimulation,
    simSpeedMultiplier,
    setSimSpeedMultiplier,
    speedUnit,
    setSpeedUnit,

    // Live phone bridge metadata
    liveNavSource: liveNav ? (liveNav.provider === 'waze' ? 'Waze · Phone' : 'Google Maps · Phone') : null,
    liveDestinationName: liveNav ? liveNav.destinationName : activeDestination.name,
    liveWazeAlert,
    dismissWazeAlert,
    isPhoneGpsActive: Boolean(liveGps),

    // Navigation
    destinationId,
    activeDestination,
    activeWaypoints,
    selectDestination,
    routePref,
    setRoutePref,
    routeProgress,
    vehiclePose,
    nextStep,
    distanceToNextTurnMeters,
    remainingKm,
    remainingEtaMinutes,
    arrivalTimeText,
    showTraffic,
    setShowTraffic,
    mapProviderStyle: liveNav ? liveNav.provider : mapProviderStyle,
    setMapProviderStyle,

    // Telemetry
    speedKmh: effectiveSpeedKmh,
    displaySpeed,
    gear,
    rpm,
    obd2,
    resetTrip,

    // Media
    tracks: TRACKS,
    trackIndex,
    currentTrack,
    isPlaying: effectiveIsPlaying,
    togglePlayPause,
    nextTrack,
    prevTrack,
    selectTrack,
    trackPositionSec: effectiveTrackPositionSec,
    seekTrack,
    audioSource: effectiveAudioSource,
    setAudioSource,
    volume,
    setVolume: handleSetVolume,
    isMuted,
    setIsMuted,
    activeEqId,
    eqBands,
    applyEqPreset,
    updateEqBand,

    // Clock
    formattedClock,
  };
}

export type HeadunitSimulation = ReturnType<typeof useHeadunitSimulation>;
