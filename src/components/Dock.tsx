import React from 'react';
import {
  LayoutGrid,
  Navigation,
  Music,
  Gauge,
  Grip,
  Sun,
  Moon,
  Smartphone,
  Wifi,
} from 'lucide-react';
import type { TabId } from '../data/headunitConfig';

interface DockProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  formattedClock: string;
  onOpenZLink: () => void;
  onOpenPhoneLink: () => void;
  phoneConnected: boolean;
}

const NAV_ITEMS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: LayoutGrid },
  { id: 'map', label: 'Map', icon: Navigation },
  { id: 'music', label: 'Music', icon: Music },
  { id: 'vehicle', label: 'Vehicle', icon: Gauge },
  { id: 'apps', label: 'Apps', icon: Grip },
];

export function Dock({
  activeTab,
  onSelectTab,
  isDark,
  onToggleTheme,
  formattedClock,
  onOpenZLink,
  onOpenPhoneLink,
  phoneConnected,
}: DockProps) {
  return (
    <aside
      aria-label="Primary headunit navigation"
      className="w-[88px] shrink-0 h-full flex flex-col items-center justify-between py-2.5 px-2 bg-[#F4F6F9] dark:bg-[#0F131B] border-r border-slate-300/80 dark:border-white/[0.08] z-20"
    >
      {/* Top Primary Tabs — >=56px thumb-friendly touch targets */}
      <nav className="flex flex-col items-center gap-1.5 w-full">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={label}
              className={`w-[64px] h-[56px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-all duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0088A3] dark:focus-visible:outline-[#00E5FF] ${
                isActive
                  ? 'bg-[#0088A3]/14 dark:bg-[#00E5FF]/14 text-[#00738A] dark:text-[#00E5FF] border border-[#0088A3]/30 dark:border-[#00E5FF]/30'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white border border-transparent'
              }`}
            >
              <Icon className="w-5 h-5 stroke-[2]" />
              <span className="text-[11px] font-semibold leading-none tracking-tight whitespace-nowrap">
                {label}
              </span>
            </button>
          );
        })}

        {/* Divider */}
        <div className="w-10 h-px bg-slate-300/90 dark:bg-white/[0.08] my-0.5" />

        {/* Phone Link (Wi-Fi / Hotspot / Bluetooth Bridge) */}
        <button
          type="button"
          onClick={onOpenPhoneLink}
          title="Connect Phone via Wi-Fi, Hotspot or Bluetooth"
          aria-label="Connect Phone via Wi-Fi, Hotspot or Bluetooth"
          className={`w-[64px] h-[56px] rounded-2xl flex flex-col items-center justify-center gap-1 border transition-all duration-150 active:scale-[0.96] cursor-pointer ${
            phoneConnected
              ? 'bg-emerald-500/14 dark:bg-emerald-500/16 border-emerald-500/35 text-emerald-700 dark:text-emerald-400'
              : 'bg-white dark:bg-[#141821] border-slate-300/80 dark:border-white/[0.08] text-slate-700 dark:text-slate-200 hover:border-[#0088A3]/50 dark:hover:border-[#00E5FF]/40'
          }`}
        >
          <Wifi className="w-5 h-5 stroke-[2]" />
          <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
            {phoneConnected ? 'Linked' : 'Phone'}
          </span>
        </button>

        {/* Quick Return to CarPlay / Android Auto (ZLink) */}
        <button
          type="button"
          onClick={onOpenZLink}
          title="Return to CarPlay / Android Auto (ZLink)"
          aria-label="Return to CarPlay or Android Auto via ZLink"
          className="w-[64px] h-[56px] rounded-2xl flex flex-col items-center justify-center gap-1 bg-amber-500/12 dark:bg-[#FFB300]/12 border border-amber-500/30 dark:border-[#FFB300]/25 text-amber-700 dark:text-[#FFB300] hover:bg-amber-500/20 dark:hover:bg-[#FFB300]/20 transition-all duration-150 active:scale-[0.96] cursor-pointer"
        >
          <Smartphone className="w-5 h-5 stroke-[2]" />
          <span className="text-[10px] font-semibold leading-none whitespace-nowrap">ZLink</span>
        </button>
      </nav>

      {/* Bottom Utility Zone: Day/Night Toggle & Live Digital Clock */}
      <div className="flex flex-col items-center gap-2 w-full">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to Day Mode' : 'Switch to Night Mode'}
          title={isDark ? 'Switch to Day Mode' : 'Switch to Night Mode'}
          className="w-[60px] h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.08] text-slate-700 dark:text-slate-200 hover:text-[#0088A3] dark:hover:text-[#00E5FF] transition-all duration-150 active:scale-[0.96] cursor-pointer"
        >
          {isDark ? <Sun className="w-5 h-5 text-[#FFB300]" /> : <Moon className="w-5 h-5 text-[#00738A]" />}
          <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
            {isDark ? 'Day' : 'Night'}
          </span>
        </button>

        <div className="text-center pb-0.5">
          <div className="font-mono tabular-nums text-[17px] font-bold tracking-tight text-slate-900 dark:text-white leading-none">
            {formattedClock}
          </div>
        </div>
      </div>
    </aside>
  );
}
