import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Disc3,
  Bluetooth,
  Radio,
  Music2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  EQ_BAND_LABELS,
  EQ_PRESETS,
  type AudioSource,
} from '../data/headunitConfig';
import type { HeadunitSimulation } from '../hooks/useHeadunitSimulation';
import { formatTimeSec } from './MediaWidget';

interface MusicViewProps {
  sim: HeadunitSimulation;
}

export function MusicView({ sim }: MusicViewProps) {
  const { currentTrack } = sim;
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [currentTrack.id]);

  const progressPct =
    currentTrack.durationSec > 0
      ? Math.min(100, (sim.trackPositionSec / currentTrack.durationSec) * 100)
      : 0;

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden border border-slate-300/80 dark:border-white/[0.08] bg-[#EEF1F5] dark:bg-[#0B0D12]">
      {/* Full-Screen Blurred Album Art Backdrop with Measured Contrast Scrim */}
      {!imgError && (
        <img
          src={currentTrack.coverUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover scale-115 blur-3xl opacity-30 dark:opacity-35 pointer-events-none transition-opacity duration-500"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-br from-white/85 via-slate-100/80 to-slate-200/90 dark:from-[#0B0D12]/82 dark:via-[#0F131C]/86 dark:to-[#0B0D12]/94 pointer-events-none" />

      {/* Main 2-Column Content */}
      <div className="relative z-10 w-full h-full p-5 grid grid-cols-12 gap-5 min-h-0">
        {/* Left Column (7 cols): Now Playing Hero + Scrubber + Transport + Volume */}
        <div className="col-span-7 flex flex-col justify-between min-h-0">
          {/* Source Selector Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center p-1 rounded-xl bg-white/80 dark:bg-[#141821]/85 border border-slate-300/70 dark:border-white/[0.08]">
              {(
                [
                  { id: 'spotify', label: 'Spotify', icon: Radio },
                  { id: 'bluetooth', label: 'Bluetooth Audio', icon: Bluetooth },
                  { id: 'youtube_music', label: 'YouTube Music', icon: Music2 },
                ] as { id: AudioSource; label: string; icon: React.ComponentType<{ className?: string }> }[]
              ).map(({ id, label, icon: Icon }) => {
                const active = sim.audioSource === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => sim.setAudioSource(id)}
                    className={`min-h-[40px] px-3.5 rounded-lg flex items-center gap-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12]'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
              {currentTrack.bpm} BPM · 48 kHz
            </span>
          </div>

          {/* Album Art + Track Details */}
          <div className="flex items-center gap-6 my-auto py-3 min-w-0">
            <div
              className={`w-48 h-48 xl:w-56 xl:h-56 rounded-2xl overflow-hidden shrink-0 border border-slate-300/80 dark:border-white/15 shadow-2xl shadow-black/25 bg-gradient-to-br ${currentTrack.fallbackGradient} flex items-center justify-center`}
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
                <Disc3 className="w-16 h-16 text-white/60" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-[#00738A] dark:text-[#00E5FF] mb-1.5">
                {currentTrack.album}
              </div>
              <h1 className="text-2xl xl:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
                {currentTrack.title}
              </h1>
              <p className="text-base font-medium text-slate-600 dark:text-slate-300 mt-1.5 truncate">
                {currentTrack.artist}
              </p>
            </div>
          </div>

          {/* Progress Scrubber + Transport + Volume */}
          <div className="space-y-4">
            {/* Scrubber */}
            <div>
              <div className="relative flex items-center h-6">
                <div className="w-full h-2 rounded-full bg-slate-300/80 dark:bg-white/12 overflow-hidden">
                  <div
                    className="h-full bg-[#0088A3] dark:bg-[#00E5FF] rounded-full transition-[width] duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={currentTrack.durationSec}
                  value={sim.trackPositionSec}
                  onChange={(e) => sim.seekTrack(Number(e.target.value))}
                  aria-label="Track progress"
                  className="cockpit-slider absolute inset-0 w-full"
                />
              </div>
              <div className="flex justify-between text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-1">
                <span>{formatTimeSec(sim.trackPositionSec)}</span>
                <span>-{formatTimeSec(currentTrack.durationSec - sim.trackPositionSec)}</span>
              </div>
            </div>

            {/* Transport + Volume Row */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={sim.prevTrack}
                  aria-label="Previous track"
                  className="w-14 h-14 rounded-2xl bg-white/85 dark:bg-[#141821]/90 border border-slate-300/80 dark:border-white/[0.1] hover:bg-white dark:hover:bg-[#1C2230] text-slate-900 dark:text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                >
                  <SkipBack className="w-6 h-6 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={sim.togglePlayPause}
                  aria-label={sim.isPlaying ? 'Pause playback' : 'Start playback'}
                  className="w-20 h-14 rounded-2xl bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12] hover:opacity-95 flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-lg shadow-cyan-500/20"
                >
                  {sim.isPlaying ? (
                    <Pause className="w-7 h-7 fill-current" />
                  ) : (
                    <Play className="w-7 h-7 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={sim.nextTrack}
                  aria-label="Next track"
                  className="w-14 h-14 rounded-2xl bg-white/85 dark:bg-[#141821]/90 border border-slate-300/80 dark:border-white/[0.1] hover:bg-white dark:hover:bg-[#1C2230] text-slate-900 dark:text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                >
                  <SkipForward className="w-6 h-6 fill-current" />
                </button>
              </div>

              {/* Cabin Volume Slider */}
              <div className="flex-1 max-w-[260px] flex items-center gap-3 px-3.5 h-14 rounded-2xl bg-white/85 dark:bg-[#141821]/90 border border-slate-300/80 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => sim.setIsMuted((m) => !m)}
                  aria-label={sim.isMuted ? 'Unmute audio' : 'Mute audio'}
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-[#0088A3] dark:hover:text-[#00E5FF] shrink-0 cursor-pointer"
                >
                  {sim.isMuted || sim.volume === 0 ? (
                    <VolumeX className="w-5 h-5 text-rose-500" />
                  ) : (
                    <Volume2 className="w-5 h-5" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={sim.isMuted ? 0 : sim.volume}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    sim.setVolume(val);
                    if (val > 0 && sim.isMuted) sim.setIsMuted(false);
                  }}
                  aria-label="Master volume"
                  className="cockpit-slider flex-1"
                />
                <span className="font-mono tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-300 w-8 text-right">
                  {sim.isMuted ? 0 : sim.volume}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): 5-Band EQ + Playlist Queue */}
        <div className="col-span-5 flex flex-col gap-4 min-h-0">
          {/* 5-Band Equalizer Panel */}
          <div className="rounded-2xl bg-white/85 dark:bg-[#141821]/88 border border-slate-300/80 dark:border-white/[0.08] p-4 flex flex-col gap-3 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <SlidersHorizontal className="w-4 h-4 text-[#0088A3] dark:text-[#00E5FF]" />
                <span>5-Band Equalizer</span>
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {sim.activeEqId === 'custom'
                  ? 'Custom'
                  : EQ_PRESETS.find((p) => p.id === sim.activeEqId)?.name}
              </span>
            </div>

            {/* Preset Buttons */}
            <div className="flex items-center gap-1.5 overflow-x-auto cockpit-scroll pb-0.5">
              {EQ_PRESETS.map((preset) => {
                const active = sim.activeEqId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => sim.applyEqPreset(preset.id)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12]'
                        : 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/[0.12]'
                    }`}
                  >
                    {preset.name}
                  </button>
                );
              })}
            </div>

            {/* Interactive 5-Band Level Bars */}
            <div className="grid grid-cols-5 gap-2.5 pt-1">
              {sim.eqBands.map((db, idx) => {
                const fillPct = ((db + 6) / 12) * 100;
                return (
                  <div key={EQ_BAND_LABELS[idx]} className="flex flex-col items-center gap-1.5">
                    <span className="font-mono tabular-nums text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {db > 0 ? `+${db}` : db}
                    </span>
                    <div className="relative w-full h-24 rounded-lg bg-slate-200/90 dark:bg-white/[0.06] overflow-hidden flex items-end justify-center">
                      {/* Center 0dB hairline */}
                      <div className="absolute left-0 right-0 top-1/2 h-px bg-slate-400/40 dark:bg-white/15 pointer-events-none" />
                      <div
                        className="w-full bg-[#0088A3]/80 dark:bg-[#00E5FF]/75 transition-[height] duration-150 rounded-t-md"
                        style={{ height: `${fillPct}%` }}
                      />
                      <input
                        type="range"
                        min={-6}
                        max={6}
                        step={1}
                        value={db}
                        onChange={(e) => sim.updateEqBand(idx, Number(e.target.value))}
                        aria-label={`Equalizer ${EQ_BAND_LABELS[idx]}`}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {EQ_BAND_LABELS[idx]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Playlist Queue */}
          <div className="flex-1 min-h-0 rounded-2xl bg-white/85 dark:bg-[#141821]/88 border border-slate-300/80 dark:border-white/[0.08] p-4 flex flex-col">
            <div className="flex items-center justify-between mb-2.5 shrink-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Up Next Queue</h2>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {sim.tracks.length} tracks
              </span>
            </div>

            <div className="flex-1 overflow-y-auto cockpit-scroll space-y-1.5 pr-1">
              {sim.tracks.map((track, idx) => {
                const isCurrent = idx === sim.trackIndex;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => sim.selectTrack(idx)}
                    className={`w-full min-h-[56px] px-2.5 py-2 rounded-xl flex items-center gap-3 text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#0088A3]/12 dark:bg-[#00E5FF]/12 border border-[#0088A3]/30 dark:border-[#00E5FF]/25'
                        : 'hover:bg-slate-100 dark:hover:bg-white/[0.05] border border-transparent'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-gradient-to-br ${track.fallbackGradient}`}
                    >
                      <img
                        src={track.coverUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-semibold truncate ${
                          isCurrent
                            ? 'text-[#00738A] dark:text-[#00E5FF]'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {track.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {track.artist}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                      {formatTimeSec(track.durationSec)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
