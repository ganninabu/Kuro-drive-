import React from 'react';
import { Compass, Thermometer } from 'lucide-react';
import type { HeadunitSimulation } from '../hooks/useHeadunitSimulation';

interface SpeedometerCardProps {
  sim: HeadunitSimulation;
  isDark: boolean;
  onOpenVehicle: () => void;
}

export function SpeedometerCard({ sim, isDark, onOpenVehicle }: SpeedometerCardProps) {
  const maxScale = sim.speedUnit === 'km/h' ? 180 : 115;
  const speedRatio = Math.max(0, Math.min(1, sim.displaySpeed / maxScale));
  const rpmRatio = Math.max(0, Math.min(1, sim.rpm / 7000));
  const isHighSpeed = sim.speedKmh >= 105;

  // 240-degree motorsport radial arc geometry
  const size = 190;
  const cx = size / 2;
  const cy = size / 2 + 8;
  const radius = 76;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 240 / 360;
  const arcLength = circumference * arcFraction;
  const dashOffset = arcLength * (1 - speedRatio);

  const trackColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.1)';
  const accentColor = isHighSpeed
    ? isDark
      ? '#FFB300'
      : '#D97706'
    : isDark
    ? '#00E5FF'
    : '#0088A3';

  return (
    <button
      type="button"
      onClick={onOpenVehicle}
      className="w-full text-left rounded-2xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.08] p-4 flex flex-col justify-between transition-colors hover:border-[#0088A3]/50 dark:hover:border-[#00E5FF]/35 cursor-pointer group"
      aria-label="Open full vehicle telemetry"
    >
      {/* Top telemetry metadata strip (unboxed text with subtle separators) */}
      <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-1.5 font-mono tabular-nums font-medium">
          <Compass className="w-3.5 h-3.5 text-[#0088A3] dark:text-[#00E5FF]" />
          <span className="text-slate-900 dark:text-slate-100 font-semibold">{sim.vehiclePose.cardinal}</span>
          <span aria-hidden="true">·</span>
          <span>{String(Math.round(sim.vehiclePose.headingDeg)).padStart(3, '0')}°</span>
        </div>

        <div className="flex items-center gap-1.5 font-mono tabular-nums font-medium">
          <Thermometer className="w-3.5 h-3.5 text-amber-600 dark:text-[#FFB300]" />
          <span className="text-slate-900 dark:text-slate-100 font-semibold">{sim.obd2.outdoorTempC}°C</span>
        </div>
      </div>

      {/* Main Speedometer Arc & Side Readout */}
      <div className="flex items-center justify-between gap-3 my-1">
        <div className="relative w-[176px] h-[146px] flex items-center justify-center shrink-0 mx-auto">
          <svg viewBox={`0 0 ${size} ${size - 16}`} className="w-full h-full overflow-visible">
            {/* Subtle radial tick marks */}
            {Array.from({ length: 13 }).map((_, idx) => {
              const angleDeg = 150 + (idx / 12) * 240;
              const rad = (angleDeg * Math.PI) / 180;
              const inner = radius - 11;
              const outer = radius - 6;
              const x1 = cx + Math.cos(rad) * inner;
              const y1 = cy + Math.sin(rad) * inner;
              const x2 = cx + Math.cos(rad) * outer;
              const y2 = cy + Math.sin(rad) * outer;
              const activeTick = idx / 12 <= speedRatio;
              return (
                <line
                  key={idx}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={activeTick ? accentColor : trackColor}
                  strokeWidth={idx % 3 === 0 ? 2 : 1.25}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Background arc */}
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke={trackColor}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${arcLength} ${circumference}`}
              transform={`rotate(150 ${cx} ${cy})`}
            />

            {/* Active progress arc */}
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke={accentColor}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${arcLength} ${circumference}`}
              strokeDashoffset={dashOffset}
              transform={`rotate(150 ${cx} ${cy})`}
              className="transition-[stroke-dashoffset,stroke] duration-150 ease-out"
            />
          </svg>

          {/* Center Big Digital GPS Speed */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pt-3">
            <span className="font-mono tabular-nums text-[54px] font-bold leading-none tracking-tight text-slate-900 dark:text-white">
              {sim.displaySpeed}
            </span>
            <span className="text-xs font-mono font-medium text-slate-500 dark:text-slate-400 mt-1">
              {sim.speedUnit}
            </span>
          </div>
        </div>

        {/* Right Side Gear & Compact OBD2 Readout */}
        <div className="flex flex-col justify-center gap-3 min-w-[108px] pr-1">
          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Gear</div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-3xl font-bold text-[#00738A] dark:text-[#00E5FF] leading-none">
                {sim.gear}
              </span>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">Auto</span>
            </div>
          </div>

          <div className="h-px bg-slate-200 dark:bg-white/[0.08]" />

          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Engine</div>
            <div className="font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white leading-tight">
              {sim.rpm.toLocaleString()}
              <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 ml-1">rpm</span>
            </div>
          </div>
        </div>
      </div>

      {/* Linear Motorsport RPM Shift Bar */}
      <div className="mt-1">
        <div className="grid grid-cols-16 gap-1 h-2">
          {Array.from({ length: 16 }).map((_, i) => {
            const threshold = (i + 1) / 16;
            const lit = rpmRatio >= threshold - 0.03;
            const isAmberZone = i >= 11 && i < 14;
            const isRedline = i >= 14;
            let barClass = 'bg-slate-200 dark:bg-white/[0.08]';
            if (lit) {
              if (isRedline) barClass = 'bg-rose-500';
              else if (isAmberZone) barClass = 'bg-amber-500 dark:bg-[#FFB300]';
              else barClass = 'bg-[#0088A3] dark:bg-[#00E5FF]';
            }
            return <div key={i} className={`rounded-[2px] transition-colors duration-100 ${barClass}`} />;
          })}
        </div>
      </div>
    </button>
  );
}
