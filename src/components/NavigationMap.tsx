import React, { useState, useRef, useCallback, useMemo } from 'react';
import {
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  MoveUpLeft,
  MoveUpRight,
  Plus,
  Minus,
  Crosshair,
  Layers,
  Navigation,
  Home,
  Briefcase,
  Fuel,
  Coffee,
  Play,
  Square,
  List,
  X,
  Maximize2,
  AlertTriangle,
  ShieldAlert,
  Camera,
  Car,
} from 'lucide-react';
import {
  DESTINATIONS,
  MAP_BUILDINGS,
  MAP_PARKS,
  MAP_RIVER,
  MAP_ROADS,
  type DestinationPreset,
  type ManeuverType,
  type MapPoint,
  type RoutePreference,
} from '../data/headunitConfig';
import { samplePolyline, type HeadunitSimulation } from '../hooks/useHeadunitSimulation';

interface NavigationMapProps {
  sim: HeadunitSimulation;
  mode: 'split' | 'full';
  isDark: boolean;
  onExpandMap?: () => void;
}

function pointsToSvgPath(points: MapPoint[]): string {
  if (points.length === 0) return '';
  return points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}

function pointsToPolygonStr(points: MapPoint[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

function buildSubPolyline(points: MapPoint[], fromP: number, toP: number, steps = 18): string {
  const sampled: MapPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const p = fromP + ((toP - fromP) * i) / steps;
    const pt = samplePolyline(points, p);
    sampled.push({ x: pt.x, y: pt.y });
  }
  return pointsToSvgPath(sampled);
}

function formatDistanceMeters(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  return `${meters} m`;
}

function ManeuverIcon({ type, className }: { type: ManeuverType; className?: string }) {
  switch (type) {
    case 'right':
      return <CornerUpRight className={className} />;
    case 'left':
      return <CornerUpLeft className={className} />;
    case 'slight-right':
      return <MoveUpRight className={className} />;
    case 'slight-left':
      return <MoveUpLeft className={className} />;
    case 'arrive':
      return <Flag className={className} />;
    default:
      return <ArrowUp className={className} />;
  }
}

const PRESET_ICONS: Record<DestinationPreset['id'], React.ReactNode> = {
  home: <Home className="w-4 h-4 shrink-0" />,
  work: <Briefcase className="w-4 h-4 shrink-0" />,
  gas: <Fuel className="w-4 h-4 shrink-0" />,
  cafe: <Coffee className="w-4 h-4 shrink-0" />,
};

export function NavigationMap({ sim, mode, isDark, onExpandMap }: NavigationMapProps) {
  const [zoom, setZoom] = useState<number>(mode === 'full' ? 1.55 : 1.38);
  const [isFollowing, setIsFollowing] = useState<boolean>(true);
  const [panOffset, setPanOffset] = useState<MapPoint>({ x: 0, y: 0 });
  const [showStepsDrawer, setShowStepsDrawer] = useState<boolean>(false);

  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsFollowing(false);
      dragRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        origX: panOffset.x,
        origY: panOffset.y,
      };
    },
    [panOffset],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragRef.current.active) return;
      const dx = (e.clientX - dragRef.current.startX) / zoom;
      const dy = (e.clientY - dragRef.current.startY) / zoom;
      setPanOffset({
        x: Math.max(-280, Math.min(280, dragRef.current.origX + dx)),
        y: Math.max(-220, Math.min(220, dragRef.current.origY + dy)),
      });
    },
    [zoom],
  );

  const handlePointerUp = useCallback(() => {
    dragRef.current.active = false;
  }, []);

  const handleRecenter = useCallback(() => {
    setIsFollowing(true);
    setPanOffset({ x: 0, y: 0 });
  }, []);

  // Compute map camera center in SVG coordinate space (1000 x 700)
  const cameraCenter = useMemo(() => {
    if (isFollowing) {
      // Lead slightly ahead of vehicle so driver sees more upcoming road
      const leadPose = samplePolyline(sim.activeWaypoints, Math.min(1, sim.routeProgress + 0.08));
      return {
        x: sim.vehiclePose.x * 0.65 + leadPose.x * 0.35,
        y: sim.vehiclePose.y * 0.65 + leadPose.y * 0.35,
      };
    }
    return {
      x: 500 - panOffset.x,
      y: 350 - panOffset.y,
    };
  }, [isFollowing, sim.vehiclePose, sim.activeWaypoints, sim.routeProgress, panOffset]);

  const viewWidth = 1000 / zoom;
  const viewHeight = 700 / zoom;
  const viewBox = `${(cameraCenter.x - viewWidth / 2).toFixed(1)} ${(cameraCenter.y - viewHeight / 2).toFixed(1)} ${viewWidth.toFixed(1)} ${viewHeight.toFixed(1)}`;

  const remainingRoutePath = useMemo(
    () => buildSubPolyline(sim.activeWaypoints, sim.routeProgress, 1, 32),
    [sim.activeWaypoints, sim.routeProgress],
  );

  const traveledRoutePath = useMemo(
    () => buildSubPolyline(sim.activeWaypoints, 0, sim.routeProgress, 16),
    [sim.activeWaypoints, sim.routeProgress],
  );

  const destPoint = sim.activeWaypoints[sim.activeWaypoints.length - 1];

  // Map colors calibrated for Night (obsidian) vs Day (crisp daylight slate)
  const palette = isDark
    ? {
        bg: '#0E1219',
        grid: 'rgba(148, 163, 184, 0.05)',
        parkFill: '#122022',
        parkStroke: '#1B3235',
        river: '#102333',
        building: '#161C27',
        localRoad: '#1D2432',
        arterialRoad: '#273143',
        highwayCasing: '#121822',
        highwayRoad: '#344157',
        roadLabel: '#7A89A2',
        routeGlow: sim.mapProviderStyle === 'waze' ? '#38BDF8' : '#00E5FF',
        routeMain: sim.mapProviderStyle === 'gmaps' ? '#22D3EE' : '#00E5FF',
        routeTraveled: '#2A3B4C',
      }
    : {
        bg: '#E8EDF2',
        grid: 'rgba(15, 23, 42, 0.04)',
        parkFill: '#D4E6DC',
        parkStroke: '#BCD5C8',
        river: '#C1DCEF',
        building: '#DCE3EB',
        localRoad: '#F8FAFC',
        arterialRoad: '#FFFFFF',
        highwayCasing: '#CBD5E1',
        highwayRoad: '#FFFFFF',
        roadLabel: '#475569',
        routeGlow: '#0088A3',
        routeMain: '#0088A3',
        routeTraveled: '#94A3B8',
      };

  const turnInstructionLine = `In ${formatDistanceMeters(sim.distanceToNextTurnMeters)}, ${sim.nextStep.instructionPrefix}`;

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden border border-slate-300/80 dark:border-white/[0.08] bg-[#E8EDF2] dark:bg-[#0E1219] flex flex-col">
      {/* Interactive SVG Vector Map Canvas */}
      <svg
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid slice"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full h-full touch-none cursor-grab active:cursor-grabbing transition-[viewBox] duration-150"
        role="img"
        aria-label={`Navigation map routing to ${sim.activeDestination.name}`}
      >
        <defs>
          <filter id="routeNeonGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id="vehicleHalo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={isDark ? '#00E5FF' : '#0088A3'} stopOpacity="0.38" />
            <stop offset="100%" stopColor={isDark ? '#00E5FF' : '#0088A3'} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Base map canvas */}
        <rect x="-400" y="-400" width="1800" height="1500" fill={palette.bg} />

        {/* Subtle coordinate grid */}
        <g stroke={palette.grid} strokeWidth="1">
          {Array.from({ length: 20 }).map((_, i) => (
            <line key={`v-${i}`} x1={i * 60} y1={-100} x2={i * 60} y2={800} />
          ))}
          {Array.from({ length: 14 }).map((_, i) => (
            <line key={`h-${i}`} x1={-100} y1={i * 60} x2={1100} y2={i * 60} />
          ))}
        </g>

        {/* Parks */}
        {MAP_PARKS.map((park) => (
          <g key={park.id}>
            <polygon
              points={pointsToPolygonStr(park.polygon)}
              fill={palette.parkFill}
              stroke={palette.parkStroke}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <text
              x={park.labelAt.x}
              y={park.labelAt.y}
              textAnchor="middle"
              fill={palette.roadLabel}
              fontSize="9"
              fontWeight="500"
              opacity="0.72"
            >
              {park.name}
            </text>
          </g>
        ))}

        {/* Klang River */}
        <path
          d={pointsToSvgPath(MAP_RIVER)}
          fill="none"
          stroke={palette.river}
          strokeWidth="18"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Urban building blocks */}
        <g fill={palette.building}>
          {MAP_BUILDINGS.map((b, i) => (
            <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx="3" />
          ))}
        </g>

        {/* Local streets */}
        <g fill="none" stroke={palette.localRoad} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
          {MAP_ROADS.filter((r) => r.tier === 'local').map((road) => (
            <path key={road.id} d={pointsToSvgPath(road.points)} />
          ))}
        </g>

        {/* Arterial roads */}
        <g fill="none" stroke={palette.arterialRoad} strokeWidth="8.5" strokeLinecap="round" strokeLinejoin="round">
          {MAP_ROADS.filter((r) => r.tier === 'arterial').map((road) => (
            <path key={road.id} d={pointsToSvgPath(road.points)} />
          ))}
        </g>

        {/* Highways with casing */}
        {MAP_ROADS.filter((r) => r.tier === 'highway').map((road) => (
          <g key={road.id} fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d={pointsToSvgPath(road.points)} stroke={palette.highwayCasing} strokeWidth="15" />
            <path d={pointsToSvgPath(road.points)} stroke={palette.highwayRoad} strokeWidth="11.5" />
          </g>
        ))}

        {/* Road name labels */}
        {MAP_ROADS.filter((r) => r.name && r.labelAt).map((road) => (
          <text
            key={`${road.id}-lbl`}
            x={road.labelAt!.x}
            y={road.labelAt!.y}
            textAnchor="middle"
            fill={palette.roadLabel}
            fontSize="10"
            fontWeight="600"
            letterSpacing="0.02em"
          >
            {road.name}
          </text>
        ))}

        {/* Traveled route tail */}
        <path
          d={traveledRoutePath}
          fill="none"
          stroke={palette.routeTraveled}
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.7"
        />

        {/* Active remaining route polyline */}
        <path
          d={remainingRoutePath}
          fill="none"
          stroke={palette.routeGlow}
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={isDark ? 0.28 : 0.18}
          filter={isDark ? 'url(#routeNeonGlow)' : undefined}
        />
        <path
          d={remainingRoutePath}
          fill="none"
          stroke={palette.routeMain}
          strokeWidth="7.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Simulated Traffic Overlay Segments */}
        {sim.showTraffic &&
          sim.activeDestination.traffic.map((seg, i) => {
            if (seg.toProgress <= sim.routeProgress) return null;
            const startP = Math.max(sim.routeProgress, seg.fromProgress);
            return (
              <path
                key={`trf-${i}`}
                d={buildSubPolyline(sim.activeWaypoints, startP, seg.toProgress, 12)}
                fill="none"
                stroke={seg.severity === 'heavy' ? '#F43F5E' : '#FFB300'}
                strokeWidth="7.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}

        {/* Destination marker pin */}
        {destPoint && (
          <g transform={`translate(${destPoint.x}, ${destPoint.y})`}>
            <circle r="13" fill={isDark ? '#FFB300' : '#D97706'} opacity="0.22" />
            <circle r="7.5" fill={isDark ? '#FFB300' : '#D97706'} stroke={isDark ? '#0B0D12' : '#FFFFFF'} strokeWidth="2.5" />
          </g>
        )}

        {/* Current Vehicle Arrow / Chevron */}
        <g
          transform={`translate(${sim.vehiclePose.x.toFixed(1)}, ${sim.vehiclePose.y.toFixed(1)}) rotate(${sim.vehiclePose.headingDeg.toFixed(1)})`}
        >
          <circle r="24" fill="url(#vehicleHalo)" />
          <circle
            r="12"
            fill={isDark ? '#0B0D12' : '#FFFFFF'}
            stroke={isDark ? '#00E5FF' : '#0088A3'}
            strokeWidth="2.5"
          />
          <path
            d="M 0 -8 L 6.5 6.5 L 0 3.2 L -6.5 6.5 Z"
            fill={isDark ? '#00E5FF' : '#0088A3'}
          />
        </g>
      </svg>

      {/* Top Turn-by-Turn Instruction Banner + Driving Simulation Toggle */}
      <div className="absolute top-3 left-3 right-3 z-10 flex items-stretch gap-2.5 pointer-events-none">
        <div className="pointer-events-auto flex-1 min-w-0 flex items-center gap-3.5 px-4 py-3 rounded-xl bg-white/95 dark:bg-[#141821]/92 backdrop-blur-md border border-slate-300/80 dark:border-white/[0.1] shadow-lg shadow-black/10 dark:shadow-black/40">
          <div className="w-12 h-12 rounded-xl bg-[#0088A3]/12 dark:bg-[#00E5FF]/15 text-[#00738A] dark:text-[#00E5FF] flex items-center justify-center shrink-0">
            <ManeuverIcon type={sim.nextStep.maneuver} className="w-7 h-7 stroke-[2.25]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2 text-xs text-slate-600 dark:text-slate-300 font-medium truncate">
              <span className="font-mono tabular-nums font-semibold text-[#00738A] dark:text-[#00E5FF]">
                {turnInstructionLine}
              </span>
              {sim.liveNavSource && (
                <>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="text-amber-700 dark:text-[#FFB300] font-semibold">
                    {sim.liveNavSource}
                  </span>
                </>
              )}
            </div>
            <div className="text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate leading-snug">
              {sim.nextStep.street}
            </div>
          </div>

          {mode === 'full' && (
            <button
              type="button"
              onClick={() => setShowStepsDrawer((v) => !v)}
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.12] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Toggle turn list"
            >
              <List className="w-4 h-4" />
              <span>Steps</span>
            </button>
          )}
        </div>

        {/* Driving Simulation Toggle Button */}
        <button
          type="button"
          onClick={sim.toggleSimulation}
          className={`pointer-events-auto min-h-[52px] px-4 rounded-xl border backdrop-blur-md flex items-center gap-2.5 font-semibold text-sm transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer shadow-lg shadow-black/10 dark:shadow-black/40 ${
            sim.isSimulating
              ? 'bg-[#D97706] dark:bg-[#FFB300] text-white dark:text-[#0B0D12] border-amber-500/40'
              : 'bg-white/95 dark:bg-[#141821]/92 text-slate-900 dark:text-white border-slate-300/80 dark:border-white/[0.1] hover:border-[#0088A3] dark:hover:border-[#00E5FF]/50'
          }`}
        >
          {sim.isSimulating ? (
            <>
              <Square className="w-4 h-4 fill-current shrink-0" />
              <span>Stop Drive</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current shrink-0 text-[#0088A3] dark:text-[#00E5FF]" />
              <span>Simulate Drive</span>
            </>
          )}
        </button>

        {mode === 'split' && onExpandMap && (
          <button
            type="button"
            onClick={onExpandMap}
            title="Expand full map"
            aria-label="Expand full map"
            className="pointer-events-auto w-13 min-h-[52px] rounded-xl bg-white/95 dark:bg-[#141821]/92 backdrop-blur-md border border-slate-300/80 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 hover:text-[#0088A3] dark:hover:text-[#00E5FF] flex items-center justify-center transition-colors shadow-lg shadow-black/10 dark:shadow-black/40 shrink-0 cursor-pointer"
          >
            <Maximize2 className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Live Waze Road Alert Banner (pushed from paired phone) */}
      {sim.liveWazeAlert && (
        <div className="absolute top-22 left-3 z-10 max-w-md flex items-center gap-3 px-4 py-2.5 rounded-xl bg-amber-500/95 dark:bg-[#FFB300] text-[#0B0D12] shadow-xl">
          {sim.liveWazeAlert.alertType === 'police' ? (
            <ShieldAlert className="w-5 h-5 shrink-0" />
          ) : sim.liveWazeAlert.alertType === 'camera' ? (
            <Camera className="w-5 h-5 shrink-0" />
          ) : sim.liveWazeAlert.alertType === 'traffic' ? (
            <Car className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold leading-tight truncate">
              Waze Alert · {sim.liveWazeAlert.label}
            </div>
            <div className="font-mono tabular-nums text-[11px] font-semibold opacity-80">
              In {formatDistanceMeters(sim.liveWazeAlert.distanceMeters)}
            </div>
          </div>
          <button
            type="button"
            onClick={sim.dismissWazeAlert}
            aria-label="Dismiss Waze alert"
            className="w-8 h-8 rounded-lg bg-black/10 hover:bg-black/20 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Fullscreen Map Right-Side Touch Controls */}
      {mode === 'full' && (
        <div className="absolute right-3 top-24 z-10 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.25).toFixed(2))))}
            aria-label="Zoom in"
            className="w-13 h-13 rounded-xl bg-white/95 dark:bg-[#141821]/92 backdrop-blur-md border border-slate-300/80 dark:border-white/[0.1] text-slate-800 dark:text-white hover:text-[#0088A3] dark:hover:text-[#00E5FF] flex items-center justify-center transition-colors cursor-pointer shadow-md"
          >
            <Plus className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.25).toFixed(2))))}
            aria-label="Zoom out"
            className="w-13 h-13 rounded-xl bg-white/95 dark:bg-[#141821]/92 backdrop-blur-md border border-slate-300/80 dark:border-white/[0.1] text-slate-800 dark:text-white hover:text-[#0088A3] dark:hover:text-[#00E5FF] flex items-center justify-center transition-colors cursor-pointer shadow-md"
          >
            <Minus className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleRecenter}
            aria-label="Recenter on vehicle"
            className={`w-13 h-13 rounded-xl backdrop-blur-md border flex items-center justify-center transition-colors cursor-pointer shadow-md ${
              isFollowing
                ? 'bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12] border-transparent'
                : 'bg-white/95 dark:bg-[#141821]/92 border-slate-300/80 dark:border-white/[0.1] text-slate-800 dark:text-white'
            }`}
          >
            <Crosshair className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => sim.setShowTraffic((t) => !t)}
            aria-label="Toggle traffic overlay"
            title="Traffic layer"
            className={`w-13 h-13 rounded-xl backdrop-blur-md border flex items-center justify-center transition-colors cursor-pointer shadow-md ${
              sim.showTraffic
                ? 'bg-amber-500/15 dark:bg-[#FFB300]/18 border-amber-500/40 text-amber-700 dark:text-[#FFB300]'
                : 'bg-white/95 dark:bg-[#141821]/92 border-slate-300/80 dark:border-white/[0.1] text-slate-600 dark:text-slate-400'
            }`}
          >
            <Layers className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Fullscreen Map Turn-by-Turn Itinerary Drawer */}
      {mode === 'full' && showStepsDrawer && (
        <div className="absolute left-3 top-24 bottom-24 w-80 z-20 rounded-2xl bg-white/95 dark:bg-[#141821]/95 backdrop-blur-md border border-slate-300/80 dark:border-white/[0.1] shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Route Itinerary</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{sim.activeDestination.name}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowStepsDrawer(false)}
              className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              aria-label="Close steps"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto cockpit-scroll divide-y divide-slate-200/80 dark:divide-white/[0.06]">
            {sim.activeDestination.steps.map((step) => {
              const isPassed = step.atProgress <= sim.routeProgress;
              const isCurrent = step.id === sim.nextStep.id;
              return (
                <div
                  key={step.id}
                  className={`px-4 py-3 flex items-center gap-3 ${
                    isCurrent
                      ? 'bg-[#0088A3]/10 dark:bg-[#00E5FF]/10'
                      : isPassed
                      ? 'opacity-45'
                      : ''
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center text-slate-700 dark:text-[#00E5FF] shrink-0">
                    <ManeuverIcon type={step.maneuver} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400 capitalize">{step.instructionPrefix}</div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{step.street}</div>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {step.distanceKmFromStart.toFixed(1)} km
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Fullscreen Map Route Preference Bar (positioned above bottom bar) */}
      {mode === 'full' && (
        <div className="absolute left-3 bottom-22 z-10 flex items-center gap-1.5 p-1 rounded-xl bg-white/95 dark:bg-[#141821]/92 backdrop-blur-md border border-slate-300/80 dark:border-white/[0.1] shadow-md">
          {(
            [
              { id: 'fastest', label: 'Fastest' },
              { id: 'no_tolls', label: 'Avoid Tolls' },
              { id: 'scenic', label: 'Scenic' },
            ] as { id: RoutePreference; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => sim.setRoutePref(opt.id)}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sim.routePref === opt.id
                  ? 'bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <span className="px-2.5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {sim.routePref === 'no_tolls' ? 'Toll Free' : sim.activeDestination.tollCost}
          </span>
        </div>
      )}

      {/* Bottom ETA + Quick Destination Presets Bar */}
      <div className="absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white/95 dark:bg-[#141821]/92 backdrop-blur-md border border-slate-300/80 dark:border-white/[0.1] shadow-lg shadow-black/10 dark:shadow-black/40">
        {/* ETA & Remaining Distance (clean unboxed metadata) */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-baseline gap-1.5 shrink-0">
            <span className="text-xl font-mono font-bold tabular-nums text-slate-900 dark:text-white">
              {sim.remainingEtaMinutes}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">min</span>
          </div>
          <div className="h-5 w-px bg-slate-300 dark:bg-white/10 shrink-0" />
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums truncate">
            <span>{sim.remainingKm.toFixed(1)} km</span>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">·</span>
            <span>ETA {sim.arrivalTimeText}</span>
            {mode === 'full' && (
              <>
                <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">·</span>
                <span className="font-sans font-medium text-slate-700 dark:text-slate-200 truncate">
                  {sim.liveDestinationName}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Quick Destination Presets */}
        <div className="flex items-center gap-1.5 shrink-0">
          {DESTINATIONS.map((dest) => {
            const active = sim.destinationId === dest.id;
            return (
              <button
                key={dest.id}
                type="button"
                onClick={() => sim.selectDestination(dest.id)}
                className={`min-h-[44px] px-3 rounded-lg flex items-center gap-1.5 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12]'
                    : 'bg-slate-100 dark:bg-white/[0.05] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/[0.1]'
                }`}
              >
                {PRESET_ICONS[dest.id]}
                <span className={mode === 'split' && dest.id === 'cafe' ? 'hidden xl:inline' : ''}>
                  {dest.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Recenter quick button in split mode if user panned away */}
      {mode === 'split' && !isFollowing && (
        <button
          type="button"
          onClick={handleRecenter}
          className="absolute right-3 bottom-20 z-10 min-h-[44px] px-3.5 rounded-xl bg-white/95 dark:bg-[#141821]/92 backdrop-blur-md border border-slate-300/80 dark:border-white/[0.1] text-xs font-semibold text-[#0088A3] dark:text-[#00E5FF] flex items-center gap-2 shadow-lg cursor-pointer"
        >
          <Navigation className="w-4 h-4" />
          <span>Recenter</span>
        </button>
      )}
    </div>
  );
}
