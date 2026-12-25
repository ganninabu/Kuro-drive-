import React from 'react';
import { Volume2, VolumeX, Mic, Phone } from 'lucide-react';
import { NavigationMap } from './NavigationMap';
import { SpeedometerCard } from './SpeedometerCard';
import { MediaWidget } from './MediaWidget';
import type { HeadunitSimulation } from '../hooks/useHeadunitSimulation';
import type { TabId } from '../data/headunitConfig';

interface HomeViewProps {
  sim: HeadunitSimulation;
  isDark: boolean;
  onSelectTab: (tab: TabId) => void;
  onOpenVoice: () => void;
  onOpenCall: () => void;
}

export function HomeView({
  sim,
  isDark,
  onSelectTab,
  onOpenVoice,
  onOpenCall,
}: HomeViewProps) {
  return (
    <div className="w-full h-full flex gap-3.5 min-h-0">
      {/* Primary Left/Center Panel (~62% width): Navigation Map Canvas */}
      <section className="flex-[62] min-w-0 h-full">
        <NavigationMap
          sim={sim}
          mode="split"
          isDark={isDark}
          onExpandMap={() => onSelectTab('map')}
        />
      </section>

      {/* Secondary Right Panel (~38% width): Telemetry + Media + Quick Actions */}
      <section className="flex-[38] min-w-[330px] max-w-[460px] h-full flex flex-col gap-3.5 min-h-0">
        {/* Top Card: Live Driving Telemetry */}
        <SpeedometerCard
          sim={sim}
          isDark={isDark}
          onOpenVehicle={() => onSelectTab('vehicle')}
        />

        {/* Middle Card: Now Playing Media Widget */}
        <MediaWidget
          sim={sim}
          onOpenMusic={() => onSelectTab('music')}
        />

        {/* Bottom Quick Actions Row: 3 large tactile buttons */}
        <div className="grid grid-cols-3 gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => sim.setIsMuted((m) => !m)}
            aria-pressed={sim.isMuted}
            className={`min-h-[68px] rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.96] cursor-pointer ${
              sim.isMuted
                ? 'bg-rose-500/15 dark:bg-rose-500/18 border-rose-500/40 text-rose-700 dark:text-rose-300'
                : 'bg-white dark:bg-[#141821] border-slate-300/80 dark:border-white/[0.08] text-slate-800 dark:text-slate-100 hover:border-[#0088A3]/50 dark:hover:border-[#00E5FF]/40'
            }`}
          >
            {sim.isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            <span className="text-xs font-semibold leading-none whitespace-nowrap">
              {sim.isMuted ? 'Muted' : 'Mute'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenVoice}
            className="min-h-[68px] rounded-2xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.08] hover:border-[#0088A3]/60 dark:hover:border-[#00E5FF]/50 text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.96] cursor-pointer"
          >
            <Mic className="w-5 h-5 text-[#0088A3] dark:text-[#00E5FF]" />
            <span className="text-xs font-semibold leading-none whitespace-nowrap">Voice</span>
          </button>

          <button
            type="button"
            onClick={onOpenCall}
            className="min-h-[68px] rounded-2xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.08] hover:border-emerald-500/60 dark:hover:border-emerald-400/50 text-slate-800 dark:text-slate-100 flex flex-col items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.96] cursor-pointer"
          >
            <Phone className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span className="text-xs font-semibold leading-none whitespace-nowrap">Quick Call</span>
          </button>
        </div>
      </section>
    </div>
  );
}
