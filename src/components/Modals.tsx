import React, { useState, useEffect } from 'react';
import {
  X,
  Mic,
  Phone,
  PhoneOff,
  MicOff,
  Volume2,
  Smartphone,
  Wifi,
  Usb,
  CheckCircle2,
  RefreshCw,
  Sun,
  Moon,
} from 'lucide-react';
import {
  QUICK_CONTACTS,
  VOICE_QUICK_COMMANDS,
  type QuickContact,
  type SpeedUnit,
} from '../data/headunitConfig';

/* -------------------------------------------------------------------------- */
/* Voice Assistant Modal                                                      */
/* -------------------------------------------------------------------------- */
interface VoiceModalProps {
  open: boolean;
  onClose: () => void;
  onExecuteCommand: (commandId: string) => void;
}

export function VoiceAssistantModal({ open, onClose, onExecuteCommand }: VoiceModalProps) {
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) setFeedback(null);
  }, [open]);

  if (!open) return null;

  const handleTrigger = (id: string, phrase: string) => {
    setFeedback(`"${phrase}"`);
    onExecuteCommand(id);
    window.setTimeout(() => {
      onClose();
    }, 650);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Voice Assistant"
    >
      <div
        className="w-full max-w-2xl rounded-3xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.12] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Voice Command</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {feedback ? `Executing ${feedback}` : 'Listening via cabin microphone — tap a command to simulate'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice assistant"
            className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Acoustic Waveform Visual */}
        <div className="flex flex-col items-center justify-center py-5 mb-5 rounded-2xl bg-slate-100/90 dark:bg-[#0B0D12]/80 border border-slate-200 dark:border-white/[0.06]">
          <div className="flex items-center gap-2 h-14">
            {[0, 140, 280, 90, 220, 340, 120, 260, 60].map((delay, i) => (
              <div
                key={i}
                className="w-1.5 h-12 rounded-full bg-[#0088A3] dark:bg-[#00E5FF] animate-voice-bar"
                style={{ animationDelay: `${delay}ms` }}
              />
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Mic className="w-4 h-4 text-[#0088A3] dark:text-[#00E5FF]" />
            <span>{feedback ?? 'Speak a destination, contact, or media command'}</span>
          </div>
        </div>

        {/* Quick Voice Command Triggers */}
        <div className="grid grid-cols-2 gap-2.5">
          {VOICE_QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd.id}
              type="button"
              onClick={() => handleTrigger(cmd.id, cmd.phrase)}
              className="min-h-[54px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.05] hover:bg-[#0088A3]/12 dark:hover:bg-[#00E5FF]/12 border border-transparent hover:border-[#0088A3]/40 dark:hover:border-[#00E5FF]/40 text-left transition-colors cursor-pointer"
            >
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                "{cmd.phrase}"
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{cmd.hint}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Quick Call Modal                                                           */
/* -------------------------------------------------------------------------- */
interface QuickCallModalProps {
  open: boolean;
  initialContact?: QuickContact | null;
  onClose: () => void;
}

export function QuickCallModal({ open, initialContact, onClose }: QuickCallModalProps) {
  const [activeCall, setActiveCall] = useState<QuickContact | null>(null);
  const [callSec, setCallSec] = useState(0);
  const [micMuted, setMicMuted] = useState(false);

  useEffect(() => {
    if (open && initialContact) {
      setActiveCall(initialContact);
      setCallSec(0);
    }
    if (!open) {
      setActiveCall(null);
      setCallSec(0);
      setMicMuted(false);
    }
  }, [open, initialContact]);

  useEffect(() => {
    if (!activeCall) return;
    const t = window.setInterval(() => setCallSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [activeCall]);

  if (!open) return null;

  const formattedTimer = `${String(Math.floor(callSec / 60)).padStart(2, '0')}:${String(
    callSec % 60,
  ).padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick Call"
    >
      <div
        className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.12] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {activeCall ? 'Hands-Free Call' : 'Quick Call Favorites'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bluetooth HFP · Cabin Audio
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close phone modal"
            className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {activeCall ? (
          <div className="py-4 flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold text-2xl flex items-center justify-center mb-3">
              {activeCall.initials}
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {activeCall.name}
            </div>
            <div className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {activeCall.phone}
            </div>
            <div className="font-mono tabular-nums text-base font-semibold text-emerald-600 dark:text-emerald-400 mt-3">
              {callSec < 2 ? 'Dialing...' : formattedTimer}
            </div>

            <div className="flex items-center gap-4 mt-7">
              <button
                type="button"
                onClick={() => setMicMuted((m) => !m)}
                className={`min-h-[56px] px-6 rounded-2xl font-semibold text-sm flex items-center gap-2 border cursor-pointer ${
                  micMuted
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-[#FFB300]'
                    : 'bg-slate-100 dark:bg-white/[0.06] border-slate-300/80 dark:border-white/[0.08] text-slate-800 dark:text-white'
                }`}
              >
                {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                <span>{micMuted ? 'Mic Muted' : 'Mute Mic'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveCall(null);
                  setCallSec(0);
                }}
                className="min-h-[56px] px-8 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
              >
                <PhoneOff className="w-5 h-5" />
                <span>End Call</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {QUICK_CONTACTS.map((contact) => (
              <button
                key={contact.id}
                type="button"
                onClick={() => {
                  setActiveCall(contact);
                  setCallSec(0);
                }}
                className="min-h-[76px] p-4 rounded-2xl bg-slate-100/90 dark:bg-white/[0.04] hover:bg-emerald-500/10 border border-slate-200 dark:border-white/[0.08] hover:border-emerald-500/40 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold text-sm flex items-center justify-center shrink-0">
                  {contact.initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {contact.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {contact.relation}
                  </div>
                </div>
                <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* CarPlay / Android Auto (ZLink) Handoff Modal                               */
/* -------------------------------------------------------------------------- */
interface ZLinkModalProps {
  open: boolean;
  onClose: () => void;
}

export function ZLinkHandoffModal({ open, onClose }: ZLinkModalProps) {
  const [linkMode, setLinkMode] = useState<'wireless' | 'usb'>('wireless');
  const [stage, setStage] = useState<'searching' | 'ready'>('searching');

  useEffect(() => {
    if (!open) return;
    setStage('searching');
    const timer = window.setTimeout(() => setStage('ready'), 1400);
    return () => window.clearTimeout(timer);
  }, [open, linkMode]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="CarPlay and Android Auto ZLink Handoff"
    >
      <div
        className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.12] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 dark:bg-[#FFB300]/15 text-amber-700 dark:text-[#FFB300] flex items-center justify-center">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                CarPlay / Android Auto (ZLink)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Headunit Projection Bridge · BT ID: KURO-HEADUNIT-5G
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ZLink handoff"
            className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Link Mode Switcher */}
        <div className="grid grid-cols-2 gap-2.5 mb-5">
          <button
            type="button"
            onClick={() => setLinkMode('wireless')}
            className={`min-h-[48px] px-4 rounded-xl border flex items-center justify-center gap-2 text-sm font-semibold transition-colors cursor-pointer ${
              linkMode === 'wireless'
                ? 'bg-[#0088A3]/12 dark:bg-[#00E5FF]/12 border-[#0088A3] dark:border-[#00E5FF] text-[#00738A] dark:text-[#00E5FF]'
                : 'bg-slate-100 dark:bg-white/[0.04] border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
            }`}
          >
            <Wifi className="w-4 h-4" />
            <span>Wireless 5 GHz</span>
          </button>
          <button
            type="button"
            onClick={() => setLinkMode('usb')}
            className={`min-h-[48px] px-4 rounded-xl border flex items-center justify-center gap-2 text-sm font-semibold transition-colors cursor-pointer ${
              linkMode === 'usb'
                ? 'bg-[#0088A3]/12 dark:bg-[#00E5FF]/12 border-[#0088A3] dark:border-[#00E5FF] text-[#00738A] dark:text-[#00E5FF]'
                : 'bg-slate-100 dark:bg-white/[0.04] border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
            }`}
          >
            <Usb className="w-4 h-4" />
            <span>USB-A Car Port</span>
          </button>
        </div>

        {/* Connection Handshake Panel */}
        <div className="rounded-2xl bg-slate-100/90 dark:bg-[#0B0D12]/80 border border-slate-200 dark:border-white/[0.08] p-5 text-center mb-5">
          {stage === 'searching' ? (
            <div className="flex flex-col items-center gap-3 py-2">
              <RefreshCw className="w-8 h-8 text-[#0088A3] dark:text-[#00E5FF] animate-spin" />
              <div className="text-base font-bold text-slate-900 dark:text-white">
                Waiting for {linkMode === 'wireless' ? 'Wireless CarPlay / Android Auto' : 'USB Device'}...
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                {linkMode === 'wireless'
                  ? 'Ensure phone Bluetooth & Wi-Fi are enabled and paired to KURO-HEADUNIT-5G.'
                  : 'Connect phone directly to USB Port 1 (4-pin data harness) on the headunit.'}
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2.5 py-2">
              <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400" />
              <div className="text-base font-bold text-slate-900 dark:text-white">
                ZLink Projection Bridge Ready
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md">
                In Android WebView production builds, this action invokes the native{' '}
                <span className="font-mono text-slate-800 dark:text-slate-200">com.zjinnova.zlink</span>{' '}
                activity intent while keeping audio routing active.
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setStage('searching');
              window.setTimeout(() => setStage('ready'), 1200);
            }}
            className="min-h-[48px] px-5 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-800 dark:text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry Handshake</span>
          </button>

          <div className="flex items-center gap-2.5">
            {typeof window !== 'undefined' && window.KuroDriveNative && (
              <button
                type="button"
                onClick={() => window.KuroDriveNative?.openZLink()}
                className="min-h-[48px] px-5 rounded-xl bg-amber-600 dark:bg-[#FFB300] text-white dark:text-[#0B0D12] font-semibold text-sm cursor-pointer"
              >
                Open ZLink
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-6 rounded-xl bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12] font-semibold text-sm cursor-pointer"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Headunit Settings Modal                                                    */
/* -------------------------------------------------------------------------- */
interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  speedUnit: SpeedUnit;
  onChangeSpeedUnit: (unit: SpeedUnit) => void;
  simSpeedMultiplier: number;
  onChangeSimSpeed: (mult: number) => void;
  volume: number;
  onChangeVolume: (vol: number) => void;
}

export function SettingsModal({
  open,
  onClose,
  isDark,
  onToggleTheme,
  speedUnit,
  onChangeSpeedUnit,
  simSpeedMultiplier,
  onChangeSimSpeed,
  volume,
  onChangeVolume,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Headunit Settings"
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.12] p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Headunit Settings</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Display, Units & Driving Simulation Calibration
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Display Mode */}
        <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-200 dark:border-white/[0.08]">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Cockpit Theme</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Low-glare Night Mode or high-contrast Day Mode
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-900 dark:text-white font-semibold text-xs flex items-center gap-2 cursor-pointer shrink-0"
          >
            {isDark ? <Moon className="w-4 h-4 text-[#00E5FF]" /> : <Sun className="w-4 h-4 text-amber-600" />}
            <span>{isDark ? 'Night Mode' : 'Day Mode'}</span>
          </button>
        </div>

        {/* Speed Units */}
        <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-200 dark:border-white/[0.08]">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Speedometer Units</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Applies to GPS speed readout</div>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-white/[0.05]">
            {(['km/h', 'mph'] as SpeedUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onChangeSpeedUnit(u)}
                className={`min-h-[38px] px-4 rounded-lg text-xs font-mono font-semibold cursor-pointer ${
                  speedUnit === u
                    ? 'bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        {/* Simulation Pacing */}
        <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-200 dark:border-white/[0.08]">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Simulation Pace</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Speed multiplier for testing routes</div>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-white/[0.05]">
            {[1, 2, 3].map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => onChangeSimSpeed(mult)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-mono font-semibold cursor-pointer ${
                  simSpeedMultiplier === mult
                    ? 'bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {mult}x
              </button>
            ))}
          </div>
        </div>

        {/* Master Audio Gain */}
        <div className="flex items-center justify-between gap-4 py-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Volume2 className="w-4 h-4 text-[#0088A3] dark:text-[#00E5FF]" />
            <span>Cabin Volume</span>
          </div>
          <div className="flex items-center gap-3 w-52">
            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              aria-label="Cabin volume"
              className="cockpit-slider flex-1"
            />
            <span className="font-mono tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-300 w-9 text-right">
              {volume}%
            </span>
          </div>
        </div>

        {/* Native Android Headunit Notification Access */}
        {typeof window !== 'undefined' && window.KuroDriveNative && (
          <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-200 dark:border-white/[0.08]">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Waze, Maps & Spotify Sync
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Enable Notification Access on your Android car player
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.KuroDriveNative?.openNotificationAccessSettings()}
              className="min-h-[42px] px-4 rounded-xl bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12] font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Access
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
