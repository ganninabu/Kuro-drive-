import React, { useState } from 'react';
import {
  X,
  Wifi,
  Bluetooth,
  Terminal,
  Copy,
  Check,
  RefreshCw,
  Smartphone,
  Navigation,
  Music,
  Gauge,
  Send,
  Trash2,
  BatteryCharging,
  ExternalLink,
} from 'lucide-react';
import type { PhoneBridgeController } from '../hooks/usePhoneBridge';

interface PhoneLinkModalProps {
  open: boolean;
  onClose: () => void;
  bridge: PhoneBridgeController;
}

type BridgeTab = 'wifi' | 'bluetooth' | 'automation';
type TemplateKind = 'waze' | 'gmaps' | 'spotify';

export function PhoneLinkModal({ open, onClose, bridge }: PhoneLinkModalProps) {
  const [tab, setTab] = useState<BridgeTab>('wifi');
  const [templateKind, setTemplateKind] = useState<TemplateKind>('waze');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [testStatus, setTestStatus] = useState<string | null>(null);

  if (!open) return null;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard blocked in some WebViews
    }
  };

  const payloadSamples: Record<TemplateKind, Record<string, unknown>> = {
    waze: {
      type: 'navigation',
      provider: 'waze',
      maneuver: 'right',
      instructionPrefix: 'turn right onto',
      street: 'AKLEH E12 Ramp',
      distanceMeters: 350,
      etaMinutes: 11,
      remainingKm: 5.8,
      destinationName: 'KLCC Car Park',
      deviceName: 'Pixel via Waze',
    },
    gmaps: {
      type: 'navigation',
      provider: 'gmaps',
      maneuver: 'slight-left',
      instructionPrefix: 'keep left onto',
      street: 'Jalan Ampang',
      distanceMeters: 600,
      etaMinutes: 9,
      remainingKm: 4.1,
      destinationName: 'Pavilion KL',
      deviceName: 'Phone via Google Maps',
    },
    spotify: {
      type: 'media',
      source: 'spotify',
      title: 'Nightcall (Live Session)',
      artist: 'Kavinsky',
      album: 'OutRun Deluxe',
      isPlaying: true,
      positionSec: 42,
      durationSec: 258,
      deviceName: 'Phone via Spotify',
    },
  };

  const sendLiveWebhookTest = async () => {
    if (!bridge.session) return;
    setTestStatus('Sending...');
    try {
      const res = await fetch(bridge.session.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${bridge.session.token}`,
        },
        body: JSON.stringify(payloadSamples[templateKind]),
      });
      if (!res.ok) throw new Error('Push rejected');
      setTestStatus(`Synced live ${templateKind === 'gmaps' ? 'Google Maps' : templateKind === 'waze' ? 'Waze' : 'Spotify'} update to cockpit`);
      window.setTimeout(() => setTestStatus(null), 3000);
    } catch {
      setTestStatus('Could not reach bridge server');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Phone Link — Wi-Fi, Hotspot & Bluetooth Bridge"
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] rounded-3xl bg-white dark:bg-[#141821] border border-slate-300/80 dark:border-white/[0.12] p-5 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/[0.08] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#0088A3]/14 dark:bg-[#00E5FF]/14 text-[#00738A] dark:text-[#00E5FF] flex items-center justify-center shrink-0">
              <Smartphone className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                Phone Link — Wi-Fi, Hotspot & Bluetooth
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {bridge.phoneConnected
                    ? `Connected: ${bridge.phoneName ?? 'Mobile Phone'}`
                    : bridge.wsStatus === 'ready'
                    ? 'Ready for phone pairing'
                    : 'Reconnecting bridge server...'}
                </span>
                {bridge.transport && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase font-mono text-[#00738A] dark:text-[#00E5FF]">
                      {bridge.transport}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(bridge.liveGps || bridge.liveNavigation || bridge.liveMedia || bridge.liveWazeAlert) && (
              <button
                type="button"
                onClick={bridge.clearLiveOverrides}
                className="min-h-[42px] px-3 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-rose-500 flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Live Feed</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Phone Link"
              className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-2 my-4 shrink-0">
          {(
            [
              { id: 'wifi', label: 'Wi-Fi / Hotspot QR', icon: Wifi },
              { id: 'bluetooth', label: 'Bluetooth (BLE)', icon: Bluetooth },
              { id: 'automation', label: 'Android / Tasker Sync', icon: Terminal },
            ] as { id: BridgeTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[46px] px-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === id
                  ? 'bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12] border-transparent'
                  : 'bg-slate-100 dark:bg-white/[0.04] border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-300'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 min-h-0 overflow-y-auto cockpit-scroll pr-1">
          {tab === 'wifi' && (
            <div className="grid grid-cols-12 gap-5 items-stretch">
              {/* Left QR Card */}
              <div className="col-span-5 rounded-2xl bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/[0.08] p-4 flex flex-col items-center justify-center text-center">
                {bridge.session?.qrDataUrl ? (
                  <div className="p-2.5 rounded-2xl bg-white shadow-md">
                    <img
                      src={bridge.session.qrDataUrl}
                      alt="Scan with phone to open KuroDrive Phone Companion"
                      className="w-44 h-44 block"
                    />
                  </div>
                ) : (
                  <div className="w-44 h-44 rounded-2xl bg-slate-200 dark:bg-white/[0.06] flex items-center justify-center text-xs text-slate-500">
                    Generating QR...
                  </div>
                )}

                <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">Pairing Code</div>
                <div className="font-mono tabular-nums text-2xl font-bold tracking-[0.22em] text-slate-900 dark:text-white mt-0.5">
                  {bridge.session?.code ?? '------'}
                </div>

                <button
                  type="button"
                  onClick={bridge.refreshSession}
                  className="mt-2.5 text-xs font-semibold text-[#00738A] dark:text-[#00E5FF] flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>New Code</span>
                </button>
              </div>

              {/* Right Connection Details & Live Feeds */}
              <div className="col-span-7 flex flex-col justify-between gap-3.5">
                <div className="space-y-2.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Connect Phone over Wi-Fi or Phone Hotspot
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Connect your car headunit to your phone&apos;s Wi-Fi Hotspot (or same Wi-Fi), then scan the QR code with your phone camera. The Phone Companion streams real phone GPS speed, Waze/Google Maps turn-by-turn updates, road alerts, and Spotify playback over a live WebSocket channel.
                  </p>

                  {bridge.session && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => copyText('url', bridge.session!.companionUrl)}
                        className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.08] text-xs font-semibold text-slate-800 dark:text-white flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {copiedKey === 'url' ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-500" />
                            <span>Copied Phone Link</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            <span>Copy Companion Link</span>
                          </>
                        )}
                      </button>

                      <a
                        href={bridge.session.companionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-4 rounded-xl bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <span>Open Companion</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}

                  {typeof window !== 'undefined' && window.location.hostname.startsWith('ais-dev-') ? (
                    <div className="rounded-xl p-3 bg-amber-500/12 border border-amber-500/35 text-xs text-amber-900 dark:text-[#FFB300] leading-relaxed">
                      <strong>Private preview link:</strong> A separate phone cannot open this <span className="font-mono">ais-dev</span> preview URL because it requires your account sign-in. Publish the app (or run it locally) to pair a real phone, or tap <strong>Open Companion</strong> above on this device to test live sync now.
                    </div>
                  ) : (
                    bridge.session &&
                    bridge.session.localIps.length > 0 &&
                    typeof window !== 'undefined' &&
                    !window.location.hostname.endsWith('.run.app') && (
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Local LAN / Hotspot IP: {bridge.session.localIps[0]}:3000
                      </div>
                    )
                  )}
                </div>

                {/* Active Stream Status Summary */}
                <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
                  <div className="rounded-xl p-3 bg-slate-100/90 dark:bg-[#0B0D12]/80 border border-slate-200 dark:border-white/[0.06]">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <Gauge className="w-3.5 h-3.5 text-[#0088A3] dark:text-[#00E5FF]" />
                      <span>Phone GPS</span>
                    </div>
                    <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">
                      {bridge.liveGps ? `${Math.round(bridge.liveGps.speedKmh)} km/h` : 'Standby'}
                    </div>
                  </div>

                  <div className="rounded-xl p-3 bg-slate-100/90 dark:bg-[#0B0D12]/80 border border-slate-200 dark:border-white/[0.06]">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <Navigation className="w-3.5 h-3.5 text-amber-600 dark:text-[#FFB300]" />
                      <span>Waze / Maps</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">
                      {bridge.liveNavigation
                        ? bridge.liveNavigation.provider === 'waze'
                          ? 'Waze Live'
                          : 'Google Maps'
                        : 'Standby'}
                    </div>
                  </div>

                  <div className="rounded-xl p-3 bg-slate-100/90 dark:bg-[#0B0D12]/80 border border-slate-200 dark:border-white/[0.06]">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <Music className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Spotify / BT</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">
                      {bridge.liveMedia ? bridge.liveMedia.title : 'Standby'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'bluetooth' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/[0.08] p-5 flex items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {bridge.btState.status === 'connected'
                      ? `Paired: ${bridge.btState.deviceName}`
                      : 'Bluetooth Low Energy (BLE) Discovery'}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Scans nearby Bluetooth devices via Web Bluetooth GATT (supports standard Battery Service and Nordic UART BLE notification relays for Waze, Google Maps & Spotify).
                  </p>
                  {bridge.btState.batteryPct !== null && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 pt-1">
                      <BatteryCharging className="w-4 h-4" />
                      <span>Phone Battery: {bridge.btState.batteryPct}%</span>
                    </div>
                  )}
                </div>

                {bridge.btState.status === 'connected' ? (
                  <button
                    type="button"
                    onClick={bridge.disconnectBluetooth}
                    className="min-h-[48px] px-5 rounded-xl bg-rose-600 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Disconnect BT
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={bridge.connectBluetooth}
                    disabled={bridge.btState.status === 'scanning'}
                    className="min-h-[48px] px-5 rounded-xl bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12] text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <Bluetooth className="w-4 h-4" />
                    <span>{bridge.btState.status === 'scanning' ? 'Scanning...' : 'Scan Bluetooth'}</span>
                  </button>
                )}
              </div>

              {bridge.btState.errorMessage && (
                <div className="rounded-xl p-3.5 bg-amber-500/12 border border-amber-500/35 text-xs text-amber-800 dark:text-[#FFB300]">
                  {bridge.btState.errorMessage}
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] p-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <div className="font-semibold text-slate-900 dark:text-white">
                  Note on Classic Bluetooth Audio (AVRCP) vs Wi-Fi Bridge
                </div>
                <p className="leading-relaxed">
                  Web browsers restrict Classic Bluetooth AVRCP/HFP metadata for privacy. For full real-time Waze, Google Maps, and Spotify sync in a browser today, pair your phone via the <strong>Wi-Fi / Hotspot QR</strong> tab. When wrapped into your Android Car Player APK (WebView / Kotlin), connect Android&apos;s native <span className="font-mono text-slate-800 dark:text-slate-200">MediaSessionManager</span> and <span className="font-mono text-slate-800 dark:text-slate-200">NotificationListenerService</span> directly to <span className="font-mono text-slate-800 dark:text-slate-200">window.KuroDriveBridge</span>.
                </p>
              </div>
            </div>
          )}

          {tab === 'automation' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/[0.08] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      Automatic Waze, Google Maps & Spotify Push (Tasker / MacroDroid)
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Forward real Android notifications automatically over Wi-Fi or Hotspot to this endpoint:
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={sendLiveWebhookTest}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#0088A3] dark:bg-[#00E5FF] text-white dark:text-[#0B0D12] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Live Test</span>
                  </button>
                </div>

                {testStatus && (
                  <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {testStatus}
                  </div>
                )}

                {bridge.session && (
                  <div className="grid grid-cols-1 gap-2 text-xs font-mono">
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#141821] border border-slate-200 dark:border-white/[0.08]">
                      <span className="truncate text-slate-800 dark:text-slate-200">
                        POST {bridge.session.webhookUrl}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('hook', bridge.session!.webhookUrl)}
                        className="text-[#00738A] dark:text-[#00E5FF] font-sans font-semibold shrink-0 cursor-pointer"
                      >
                        {copiedKey === 'hook' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#141821] border border-slate-200 dark:border-white/[0.08]">
                      <span className="truncate text-slate-800 dark:text-slate-200">
                        Authorization: Bearer {bridge.session.token}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('tok', `Bearer ${bridge.session!.token}`)}
                        className="text-[#00738A] dark:text-[#00E5FF] font-sans font-semibold shrink-0 cursor-pointer"
                      >
                        {copiedKey === 'tok' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Template Selector */}
                <div className="flex items-center gap-1.5 pt-1">
                  {(
                    [
                      { id: 'waze', label: 'Waze Turn Payload' },
                      { id: 'gmaps', label: 'Google Maps Payload' },
                      { id: 'spotify', label: 'Spotify Media Payload' },
                    ] as { id: TemplateKind; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTemplateKind(item.id)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                        templateKind === item.id
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-[#0B0D12]'
                          : 'bg-white dark:bg-[#141821] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <pre className="p-3 rounded-xl bg-white dark:bg-[#141821] border border-slate-200 dark:border-white/[0.08] text-[11px] font-mono text-slate-700 dark:text-slate-300 overflow-x-auto">
                  {JSON.stringify(payloadSamples[templateKind], null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
