import React, { useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Disc3,
  Bluetooth,
  Radio,
} from 'lucide-react';
import type { HeadunitSimulation } from '../hooks/useHeadunitSimulation';
import type { AudioSource } from '../data/headunitConfig';

interface MediaWidgetProps {
  sim: HeadunitSimulation;
  onOpenMusic: () => void;
}

export function formatTimeSec(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function MediaWidget({ sim, onOpenMusic }: MediaWidgetProps) {
  const [imgError, setImgError] = useState(false);
  const { currentTrack } = sim;
  const progressPct = currentTrack.durationSec > 0
    ? Math.min(100, (sim.trackPositionSec / currentTrack.durationSec) * 100)
    : 0;

  return (
    <div className="w-full flex-1 min-h-0 rounded-2xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.08] p-4 flex flex-col justify-between">
      {/* Top Row: Album Art + Track Info + Source Switcher */}
      <div className="flex items-start gap-3.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMusic}
          className={`w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-slate-300/60 dark:border-white/10 bg-gradient-to-br ${currentTrack.fallbackGradient} flex items-center justify-center cursor-pointer transition-transform active:scale-95`}
          aria-label="Open full music player"
        >
          {!imgError ? (
            <img
              src={currentTrack.coverUrl}
              alt={`${currentTrack.title} album cover`}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <Disc3 className="w-7 h-7 text-white/70" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 mb-1">
            {/* Quick Source Switcher: Spotify / Bluetooth Audio */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.06]">
              {(
                [
                  { id: 'spotify', label: 'Spotify', icon: Radio },
                  { id: 'bluetooth', label: 'BT Audio', icon: Bluetooth },
                ] as { id: AudioSource; label: string; icon: React.ComponentType<{ className?: string }> }[]
              ).map(({ id, label, icon: Icon }) => {
                const active = sim.audioSource === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => sim.setAudioSource(id)}
                    className={`min-h-[30px] px-2.5 rounded-md flex items-center gap-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#1E2432] text-[#00738A] dark:text-[#00E5FF] shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenMusic}
            className="block w-full text-left cursor-pointer group"
          >
            <div className="text-[16px] font-bold text-slate-900 dark:text-white truncate group-hover:text-[#00738A] dark:group-hover:text-[#00E5FF] transition-colors">
              {currentTrack.title}
            </div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate mt-0.5">
              {currentTrack.artist}
            </div>
          </button>
        </div>
      </div>

      {/* Live Interactive Progress Scrubber */}
      <div className="my-2">
        <div className="relative flex items-center h-5">
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.09] overflow-hidden">
            <div
              className="h-full bg-[#0088A3] dark:bg-[#00E5FF] rounded-full transition-[width] duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={currentTrack.durationSec}
            value={sim.trackPositionSec}
            onChange={(e) => sim.seekTrack(Number(e.target.value))}
            aria-label="Seek track position"
            className="cockpit-slider absolute inset-0 w-full opacity-0 hover:opacity-100 focus:opacity-100"
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
          <span>{formatTimeSec(sim.trackPositionSec)}</span>
          <span>{formatTimeSec(currentTrack.durationSec)}</span>
        </div>
      </div>

      {/* Transport Controls */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={sim.prevTrack}
          aria-label="Previous track"
          className="flex-1 h-12 rounded-xl bg-slate-100 dark:bg-white/[0.05] hover:bg-slate-200 dark:hover:bg-white/[0.1] text-slate-800 dark:text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer"
        >
          <SkipBack className="w-5 h-5 fill-current" />
        </button>

        <button
          type="button"
          onClick={sim.togglePlayPause}
          aria-label={sim.isPlaying ? 'Pause' : 'Play'}
          className="flex-[1.35] h-12 rounded-xl bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12] hover:opacity-95 flex items-center justify-center gap-2 font-semibold text-sm transition-all active:scale-95 cursor-pointer"
        >
          {sim.isPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={sim.nextTrack}
          aria-label="Next track"
          className="flex-1 h-12 rounded-xl bg-slate-100 dark:bg-white/[0.05] hover:bg-slate-200 dark:hover:bg-white/[0.1] text-slate-800 dark:text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer"
        >
          <SkipForward className="w-5 h-5 fill-current" />
        </button>
      </div>
    </div>
  );
}
