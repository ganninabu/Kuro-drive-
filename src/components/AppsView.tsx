import React from 'react';
import {
  Smartphone,
  Navigation,
  MapPin,
  Radio,
  Music2,
  Phone,
  Gauge,
  Settings,
  ArrowUpRight,
  Wifi,
} from 'lucide-react';
import { CAR_APPS, type CarAppItem } from '../data/headunitConfig';

interface AppsViewProps {
  onLaunchApp: (action: CarAppItem['action']) => void;
  onOpenZLink: () => void;
  onOpenPhoneLink: () => void;
  phoneConnected: boolean;
  phoneName: string | null;
}

function AppIcon({ action, className }: { action: CarAppItem['action']; className?: string }) {
  switch (action) {
    case 'zlink':
      return <Smartphone className={className} />;
    case 'map-waze':
      return <Navigation className={className} />;
    case 'map-gmaps':
      return <MapPin className={className} />;
    case 'music-spotify':
      return <Radio className={className} />;
    case 'music-ytm':
      return <Music2 className={className} />;
    case 'phone':
      return <Phone className={className} />;
    case 'vehicle':
      return <Gauge className={className} />;
    case 'settings':
      return <Settings className={className} />;
  }
}

export function AppsView({
  onLaunchApp,
  onOpenZLink,
  onOpenPhoneLink,
  phoneConnected,
  phoneName,
}: AppsViewProps) {
  return (
    <div className="w-full h-full flex flex-col gap-3.5 min-h-0">
      {/* Top Quick Bridge Row: Phone Link (Wi-Fi/Hotspot/BT) + CarPlay/ZLink */}
      <div className="grid grid-cols-2 gap-3.5 shrink-0">
        <button
          type="button"
          onClick={onOpenPhoneLink}
          className="rounded-2xl bg-white dark:bg-[#141821] border border-[#0088A3]/40 dark:border-[#00E5FF]/35 hover:border-[#0088A3] dark:hover:border-[#00E5FF]/70 px-4 py-3.5 flex items-center justify-between gap-3 transition-all active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-[#0088A3]/14 dark:bg-[#00E5FF]/14 text-[#00738A] dark:text-[#00E5FF] flex items-center justify-center shrink-0">
              <Wifi className="w-6 h-6" />
            </div>
            <div className="text-left min-w-0">
              <div className="text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
                Phone Link (Wi-Fi / BT)
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
                {phoneConnected
                  ? `Connected to ${phoneName ?? 'Phone'}`
                  : 'Sync live Waze, Google Maps & Spotify'}
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-5 h-5 text-[#00738A] dark:text-[#00E5FF] shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenZLink}
          className="rounded-2xl bg-white dark:bg-[#141821] border border-amber-500/35 dark:border-[#FFB300]/30 hover:border-amber-500 dark:hover:border-[#FFB300]/60 px-4 py-3.5 flex items-center justify-between gap-3 transition-all active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 dark:bg-[#FFB300]/15 text-amber-700 dark:text-[#FFB300] flex items-center justify-center shrink-0">
              <Smartphone className="w-6 h-6" />
            </div>
            <div className="text-left min-w-0">
              <div className="text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
                CarPlay / Android Auto (ZLink)
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
                Return to native 5 GHz Wireless or USB projection
              </p>
            </div>
          </div>
          <ArrowUpRight className="w-5 h-5 text-amber-700 dark:text-[#FFB300] shrink-0" />
        </button>
      </div>

      {/* Large Car-Safe App Grid */}
      <div className="flex-1 min-h-0 grid grid-cols-4 grid-rows-2 gap-3.5">
        {CAR_APPS.map((app) => (
          <button
            key={app.id}
            type="button"
            onClick={() => onLaunchApp(app.action)}
            className="rounded-2xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.08] hover:border-[#0088A3]/60 dark:hover:border-[#00E5FF]/50 p-5 flex flex-col items-center justify-center gap-3.5 transition-all duration-150 active:scale-[0.97] cursor-pointer group"
          >
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center transition-transform duration-150 group-hover:scale-105"
              style={{
                backgroundColor: `${app.accentHex}1F`,
                color: app.accentHex,
              }}
            >
              <AppIcon action={app.action} className="w-8 h-8 stroke-[2]" />
            </div>

            <div className="text-center min-w-0 w-full">
              <div className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                {app.name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {app.category}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
