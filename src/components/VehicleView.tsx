import React, { useState } from 'react';
import {
  Thermometer,
  BatteryCharging,
  Fuel,
  Gauge,
  RotateCcw,
  Play,
  Square,
  AlertTriangle,
  CheckCircle2,
  Wind,
} from 'lucide-react';
import type { HeadunitSimulation } from '../hooks/useHeadunitSimulation';

interface VehicleViewProps {
  sim: HeadunitSimulation;
  isDark: boolean;
}

interface RadialGaugeProps {
  label: string;
  value: string;
  unit: string;
  ratio: number;
  statusText: string;
  tone: 'cyan' | 'amber' | 'emerald';
  isDark: boolean;
  icon: React.ReactNode;
}

function RadialGauge({
  label,
  value,
  unit,
  ratio,
  statusText,
  tone,
  isDark,
  icon,
}: RadialGaugeProps) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const r = 42;
  const cx = 56;
  const cy = 56;
  const circ = 2 * Math.PI * r;
  const arcLen = circ * (225 / 360);
  const offset = arcLen * (1 - clamped);

  const strokeColor =
    tone === 'amber'
      ? isDark
        ? '#FFB300'
        : '#D97706'
      : tone === 'emerald'
      ? isDark
        ? '#34D399'
        : '#059669'
      : isDark
      ? '#00E5FF'
      : '#0088A3';

  const trackColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.1)';

  return (
    <div className="rounded-2xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.08] p-4 flex flex-col justify-between">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
        <span>{label}</span>
        <span className="text-slate-500 dark:text-slate-400">{icon}</span>
      </div>

      <div className="relative w-28 h-24 mx-auto my-1 flex items-center justify-center">
        <svg viewBox="0 0 112 104" className="w-full h-full overflow-visible">
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={trackColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={`${arcLen} ${circ}`}
            transform={`rotate(157.5 ${cx} ${cy})`}
          />
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={`${arcLen} ${circ}`}
            strokeDashoffset={offset}
            transform={`rotate(157.5 ${cx} ${cy})`}
            className="transition-[stroke-dashoffset] duration-200"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-3">
          <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white leading-none">
            {value}
          </span>
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {unit}
          </span>
        </div>
      </div>

      <div className="text-center text-xs font-medium text-slate-600 dark:text-slate-300">
        {statusText}
      </div>
    </div>
  );
}

export function VehicleView({ sim, isDark }: VehicleViewProps) {
  const [activeTrip, setActiveTrip] = useState<'A' | 'B'>('A');
  const { obd2 } = sim;

  const estimatedRangeKm = Math.round((obd2.fuelLevelPct / 100) * 520);
  const coolantRatio = (obd2.coolantTempC - 50) / 70;
  const batteryRatio = (obd2.batteryVolts - 11.5) / 3.5;
  const oilRatio = (obd2.oilTempC - 55) / 75;
  const fuelEffRatio = Math.max(0.08, Math.min(1, 1 - (obd2.instantFuelL100 - 4) / 14));

  const fl = obd2.tires.find((t) => t.id === 'FL')!;
  const fr = obd2.tires.find((t) => t.id === 'FR')!;
  const rl = obd2.tires.find((t) => t.id === 'RL')!;
  const rr = obd2.tires.find((t) => t.id === 'RR')!;

  const renderTireCard = (tire: typeof fl, align: 'left' | 'right') => {
    const isLow = tire.status === 'low';
    return (
      <div
        className={`rounded-xl p-3 border ${
          isLow
            ? 'bg-amber-500/12 dark:bg-[#FFB300]/12 border-amber-500/40 dark:border-[#FFB300]/35'
            : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.07]'
        } ${align === 'right' ? 'text-right' : 'text-left'}`}
      >
        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {tire.label}
        </div>
        <div className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white leading-tight mt-0.5">
          {tire.psi.toFixed(1)}
          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 ml-1">PSI</span>
        </div>
        <div
          className={`flex items-center gap-1 text-[11px] font-medium mt-1 ${
            align === 'right' ? 'justify-end' : 'justify-start'
          } ${isLow ? 'text-amber-700 dark:text-[#FFB300]' : 'text-slate-600 dark:text-slate-400'}`}
        >
          {isLow ? (
            <>
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>Low · {tire.tempC}°C</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>OK · {tire.tempC}°C</span>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col gap-3.5 min-h-0">
      {/* Header Strip */}
      <div className="rounded-2xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.08] px-5 py-3 flex items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
            Vehicle & OBD2 Telemetry
          </h1>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            <span>CAN-Bus 500 kbps</span>
            <span aria-hidden="true">·</span>
            <span>ODO {obd2.odometerKm.toLocaleString()} km</span>
            <span aria-hidden="true">·</span>
            <span>Gear {sim.gear}</span>
            <span aria-hidden="true">·</span>
            <span>{sim.rpm.toLocaleString()} RPM</span>
          </div>
        </div>

        <button
          type="button"
          onClick={sim.toggleSimulation}
          className={`min-h-[44px] px-4 rounded-xl border flex items-center gap-2 text-xs font-semibold transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
            sim.isSimulating
              ? 'bg-[#D97706] dark:bg-[#FFB300] text-white dark:text-[#0B0D12] border-transparent'
              : 'bg-slate-100 dark:bg-white/[0.06] text-slate-900 dark:text-white border-slate-300/80 dark:border-white/[0.1]'
          }`}
        >
          {sim.isSimulating ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop Simulation</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current text-[#0088A3] dark:text-[#00E5FF]" />
              <span>Start Simulation</span>
            </>
          )}
        </button>
      </div>

      {/* Main Content Grid */}
      <div className="flex-1 min-h-0 grid grid-cols-12 gap-3.5">
        {/* Left 7 Columns: OBD2 Gauges + Trip & Efficiency */}
        <div className="col-span-7 flex flex-col gap-3.5 min-h-0">
          {/* 3 Primary Radial Gauges */}
          <div className="grid grid-cols-3 gap-3.5 shrink-0">
            <RadialGauge
              label="Coolant Temp"
              value={obd2.coolantTempC.toFixed(0)}
              unit="°C"
              ratio={coolantRatio}
              statusText={obd2.coolantTempC > 98 ? 'Warm Operating' : 'Nominal Temp'}
              tone={obd2.coolantTempC > 98 ? 'amber' : 'cyan'}
              isDark={isDark}
              icon={<Thermometer className="w-4 h-4" />}
            />
            <RadialGauge
              label="Battery"
              value={obd2.batteryVolts.toFixed(1)}
              unit="V"
              ratio={batteryRatio}
              statusText="Alternator Nominal"
              tone="emerald"
              isDark={isDark}
              icon={<BatteryCharging className="w-4 h-4" />}
            />
            <RadialGauge
              label="Oil Temp"
              value={obd2.oilTempC.toFixed(0)}
              unit="°C"
              ratio={oilRatio}
              statusText="Optimal Viscosity"
              tone="amber"
              isDark={isDark}
              icon={<Gauge className="w-4 h-4" />}
            />
          </div>

          {/* Live Engine Load / Boost + Fuel Economy + Trip Odometer */}
          <div className="flex-1 min-h-0 grid grid-cols-2 gap-3.5">
            {/* Fuel Efficiency & Tank */}
            <div className="rounded-2xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.08] p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
                <span>Fuel Efficiency</span>
                <Fuel className="w-4 h-4 text-[#0088A3] dark:text-[#00E5FF]" />
              </div>

              <div className="flex items-baseline justify-between gap-2 my-1">
                <div>
                  <span className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
                    {obd2.instantFuelL100.toFixed(1)}
                  </span>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 ml-1.5">
                    L/100km
                  </span>
                </div>
                <div className="text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                  Avg {obd2.avgFuelL100.toFixed(1)}
                </div>
              </div>

              {/* Efficiency bar */}
              <div className="space-y-2.5">
                <div className="h-2 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full bg-[#0088A3] dark:bg-[#00E5FF] rounded-full transition-[width] duration-200"
                    style={{ width: `${fuelEffRatio * 100}%` }}
                  />
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-white/[0.07] flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Tank Level</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {Math.round(obd2.fuelLevelPct)}% · {estimatedRangeKm} km range
                  </span>
                </div>
              </div>
            </div>

            {/* Trip Odometer & Live Intake/Throttle */}
            <div className="rounded-2xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.08] p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-white/[0.05]">
                  {(['A', 'B'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setActiveTrip(t)}
                      className={`min-h-[30px] px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        activeTrip === t
                          ? 'bg-white dark:bg-[#1F2533] text-[#00738A] dark:text-[#00E5FF]'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Trip {t}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => sim.resetTrip(activeTrip)}
                  className="min-h-[34px] px-2.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="my-1">
                <div className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white">
                  {(activeTrip === 'A' ? obd2.tripAKm : obd2.tripBKm).toFixed(1)}
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1.5">km</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-white/[0.07] grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Throttle</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {obd2.throttlePct}%
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center justify-end gap-1">
                    <Wind className="w-3 h-3" />
                    Intake / Boost
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {obd2.intakeTempC}°C · {obd2.boostBar >= 0 ? `+${obd2.boostBar.toFixed(2)}` : obd2.boostBar.toFixed(2)} bar
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right 5 Columns: TPMS Chassis Diagram */}
        <div className="col-span-5 rounded-2xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.08] p-4 flex flex-col justify-between min-h-0">
          <div className="flex items-center justify-between shrink-0">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Tire Pressure (TPMS)</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Target 33.0 PSI cold</p>
            </div>
            <span className="text-xs font-semibold text-amber-700 dark:text-[#FFB300]">
              1 tire advisory
            </span>
          </div>

          <div className="flex-1 min-h-0 grid grid-cols-12 items-center gap-2 my-2">
            {/* Left Side Tires */}
            <div className="col-span-4 flex flex-col justify-between h-full py-4 gap-3">
              {renderTireCard(fl, 'left')}
              {renderTireCard(rl, 'left')}
            </div>

            {/* Center Minimalist Top-Down Coupe Wireframe SVG */}
            <div className="col-span-4 h-full flex items-center justify-center">
              <svg viewBox="0 0 120 250" className="h-full max-h-[270px] w-auto">
                {/* 4 Wheels */}
                <rect
                  x="8"
                  y="38"
                  width="14"
                  height="38"
                  rx="4"
                  fill={isDark ? '#00E5FF' : '#0088A3'}
                  opacity="0.85"
                />
                <rect
                  x="98"
                  y="38"
                  width="14"
                  height="38"
                  rx="4"
                  fill={isDark ? '#00E5FF' : '#0088A3'}
                  opacity="0.85"
                />
                <rect
                  x="8"
                  y="168"
                  width="14"
                  height="38"
                  rx="4"
                  fill={isDark ? '#00E5FF' : '#0088A3'}
                  opacity="0.85"
                />
                <rect
                  x="98"
                  y="168"
                  width="14"
                  height="38"
                  rx="4"
                  fill={isDark ? '#FFB300' : '#D97706'}
                />

                {/* Chassis Body Outline */}
                <path
                  d="M 32 16 C 46 8, 74 8, 88 16 C 96 22, 98 44, 98 78 L 98 184 C 98 214, 94 232, 84 238 C 72 244, 48 244, 36 238 C 26 232, 22 214, 22 184 L 22 78 C 22 44, 24 22, 32 16 Z"
                  fill={isDark ? '#1B2230' : '#E2E8F0'}
                  stroke={isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.25)'}
                  strokeWidth="2"
                />

                {/* Windshield & Rear Glass */}
                <path
                  d="M 33 78 Q 60 64 87 78 L 82 112 Q 60 105 38 112 Z"
                  fill={isDark ? '#0B0D12' : '#CBD5E1'}
                />
                <path
                  d="M 38 162 Q 60 168 82 162 L 85 198 Q 60 206 35 198 Z"
                  fill={isDark ? '#0B0D12' : '#CBD5E1'}
                />

                {/* Axle lines */}
                <line
                  x1="22"
                  y1="57"
                  x2="98"
                  y2="57"
                  stroke={isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.14)'}
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />
                <line
                  x1="22"
                  y1="187"
                  x2="98"
                  y2="187"
                  stroke={isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.14)'}
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />
              </svg>
            </div>

            {/* Right Side Tires */}
            <div className="col-span-4 flex flex-col justify-between h-full py-4 gap-3">
              {renderTireCard(fr, 'right')}
              {renderTireCard(rr, 'right')}
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-white/[0.07] pt-2.5 flex items-center justify-between shrink-0">
            <span>Rear Right is 2.8 PSI below target</span>
            <span className="font-mono tabular-nums">433 MHz RF</span>
          </div>
        </div>
      </div>
    </div>
  );
}
