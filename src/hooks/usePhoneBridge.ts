import { useState, useEffect, useCallback, useRef } from 'react';
import QRCode from 'qrcode';
import type { AudioSource, ManeuverType } from '../data/headunitConfig';

export type NavProvider = 'waze' | 'gmaps';
export type WazeAlertType = 'police' | 'hazard' | 'traffic' | 'camera';

export interface LiveGpsData {
  speedKmh: number;
  headingDeg: number;
  lat?: number;
  lng?: number;
  accuracyM?: number;
  updatedAt: number;
}

export interface LiveNavigationData {
  provider: NavProvider;
  maneuver: ManeuverType;
  instructionPrefix: string;
  street: string;
  distanceMeters: number;
  etaMinutes: number;
  remainingKm: number;
  destinationName: string;
  updatedAt: number;
}

export interface LiveWazeAlertData {
  id: string;
  alertType: WazeAlertType;
  label: string;
  distanceMeters: number;
  updatedAt: number;
}

export interface LiveMediaData {
  source: AudioSource;
  title: string;
  artist: string;
  album: string;
  isPlaying: boolean;
  positionSec: number;
  durationSec: number;
  coverUrl?: string;
  updatedAt: number;
}

export interface BluetoothLinkState {
  supported: boolean;
  status: 'idle' | 'scanning' | 'connected' | 'error';
  deviceName: string | null;
  batteryPct: number | null;
  errorMessage: string | null;
}

export interface BridgeSessionInfo {
  code: string;
  token: string;
  companionUrl: string;
  webhookUrl: string;
  localIps: string[];
  qrDataUrl: string | null;
}

// Nordic UART Service UUID commonly used by Android BLE companion & ESP32 bridges
const BLE_UART_SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const BLE_UART_RX_CHAR_UUID = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

interface NavigatorWithBluetooth extends Navigator {
  bluetooth?: {
    requestDevice(options: {
      acceptAllDevices?: boolean;
      optionalServices?: string[];
    }): Promise<{
      name?: string;
      gatt?: {
        connected: boolean;
        connect(): Promise<{
          getPrimaryService(service: string): Promise<{
            getCharacteristic(char: string): Promise<{
              readValue(): Promise<DataView>;
              startNotifications(): Promise<void>;
              addEventListener(event: string, listener: (e: Event) => void): void;
            }>;
          }>;
        }>;
        disconnect(): void;
      };
      addEventListener(event: string, listener: () => void): void;
    }>;
  };
}

declare global {
  interface Window {
    KuroDriveBridge?: {
      pushGps: (data: Partial<LiveGpsData>) => void;
      pushNavigation: (data: Partial<LiveNavigationData>) => void;
      pushMedia: (data: Partial<LiveMediaData>) => void;
      pushWazeAlert: (data: Partial<LiveWazeAlertData> | null) => void;
    };
    KuroDriveNative?: {
      isNativeAndroid?: () => boolean;
      openZLink: () => void;
      launchPackage: (pkgName: string) => void;
      sendMediaAction: (action: 'play' | 'pause' | 'toggle' | 'next' | 'prev') => void;
      openNotificationAccessSettings: () => void;
    };
  }
}

function buildWsUrl(code: string, token: string): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const params = new URLSearchParams({
    code,
    token,
    role: 'headunit',
    device: 'KuroDrive Headunit',
  });
  return `${protocol}//${window.location.host}/ws/bridge?${params.toString()}`;
}

export function usePhoneBridge(enabled = true) {
  const [session, setSession] = useState<BridgeSessionInfo | null>(null);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'ready' | 'offline'>('connecting');
  const [phoneConnected, setPhoneConnected] = useState(false);
  const [phoneName, setPhoneName] = useState<string | null>(null);
  const [transport, setTransport] = useState<'wifi' | 'hotspot' | 'webhook' | 'bluetooth' | 'android' | null>(null);

  // Live bridged data streams
  const [liveGps, setLiveGps] = useState<LiveGpsData | null>(null);
  const [liveNavigation, setLiveNavigation] = useState<LiveNavigationData | null>(null);
  const [liveWazeAlert, setLiveWazeAlert] = useState<LiveWazeAlertData | null>(null);
  const [liveMedia, setLiveMedia] = useState<LiveMediaData | null>(null);

  // Web Bluetooth state
  const [btState, setBtState] = useState<BluetoothLinkState>(() => ({
    supported: typeof navigator !== 'undefined' && Boolean((navigator as NavigatorWithBluetooth).bluetooth),
    status: 'idle',
    deviceName: null,
    batteryPct: null,
    errorMessage: null,
  }));

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const btDeviceRef = useRef<{ gatt?: { connected: boolean; disconnect(): void } } | null>(null);

  // Create/fetch server pairing session over Wi-Fi/Hotspot
  const createOrRefreshSession = useCallback(async () => {
    try {
      setWsStatus('connecting');
      const res = await fetch('/api/bridge/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) throw new Error('Bridge session unavailable');
      const data = (await res.json()) as {
        code: string;
        token: string;
        localIps: string[];
      };

      const companionUrl = `${window.location.origin}/?companion=${encodeURIComponent(data.code)}&token=${encodeURIComponent(data.token)}`;
      const webhookUrl = `${window.location.origin}/api/bridge/${encodeURIComponent(data.code)}/push`;
      let qrDataUrl: string | null = null;
      try {
        qrDataUrl = await QRCode.toDataURL(companionUrl, {
          width: 240,
          margin: 1,
          color: { dark: '#0B0D12', light: '#FFFFFF' },
        });
      } catch {
        qrDataUrl = null;
      }

      setSession({
        code: data.code,
        token: data.token,
        companionUrl,
        webhookUrl,
        localIps: data.localIps ?? [],
        qrDataUrl,
      });
    } catch {
      setWsStatus('offline');
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void createOrRefreshSession();
  }, [enabled, createOrRefreshSession]);

  // Connect Headunit WebSocket to the pairing room with auto-reconnect
  useEffect(() => {
    if (!enabled || !session) return;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const ws = new WebSocket(buildWsUrl(session.code, session.token));
      wsRef.current = ws;

      ws.onopen = () => {
        if (!disposed) setWsStatus('ready');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type: string;
            payload?: unknown;
            state?: {
              phoneConnected?: boolean;
              phoneName?: string | null;
              transport?: 'wifi' | 'hotspot' | 'webhook' | null;
              gps?: LiveGpsData | null;
              navigation?: LiveNavigationData | null;
              wazeAlert?: LiveWazeAlertData | null;
              media?: LiveMediaData | null;
            };
            phoneConnected?: boolean;
            phoneName?: string | null;
            transport?: 'wifi' | 'hotspot' | 'webhook' | null;
          };

          if (msg.type === 'bridge:init' && msg.state) {
            setPhoneConnected(Boolean(msg.state.phoneConnected));
            setPhoneName(msg.state.phoneName ?? null);
            setTransport(msg.state.transport ?? null);
            if (msg.state.gps) setLiveGps(msg.state.gps);
            if (msg.state.navigation) setLiveNavigation(msg.state.navigation);
            if (msg.state.wazeAlert) setLiveWazeAlert(msg.state.wazeAlert);
            if (msg.state.media) setLiveMedia(msg.state.media);
          } else if (msg.type === 'bridge:presence') {
            setPhoneConnected(Boolean(msg.phoneConnected));
            if (msg.phoneName) setPhoneName(msg.phoneName);
            if (msg.transport) setTransport(msg.transport);
          } else if (msg.type === 'bridge:gps' && msg.payload) {
            setLiveGps(msg.payload as LiveGpsData);
          } else if (msg.type === 'bridge:navigation' && msg.payload) {
            setLiveNavigation(msg.payload as LiveNavigationData);
          } else if (msg.type === 'bridge:waze_alert') {
            setLiveWazeAlert((msg.payload as LiveWazeAlertData | null) ?? null);
          } else if (msg.type === 'bridge:media' && msg.payload) {
            setLiveMedia(msg.payload as LiveMediaData);
          }
        } catch {
          // Ignore malformed frames
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setWsStatus('offline');
        reconnectTimerRef.current = window.setTimeout(connect, 2500);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [enabled, session]);

  // Expose native Android WebView JS Bridge (`window.KuroDriveBridge`)
  useEffect(() => {
    if (!enabled) return;

    window.KuroDriveBridge = {
      pushGps: (data) => {
        setPhoneConnected(true);
        setPhoneName((prev) => prev ?? 'Android Headunit Bridge');
        setTransport('android');
        setLiveGps({
          speedKmh: Number(data.speedKmh ?? 0),
          headingDeg: Number(data.headingDeg ?? 0),
          lat: data.lat,
          lng: data.lng,
          accuracyM: data.accuracyM,
          updatedAt: Date.now(),
        });
      },
      pushNavigation: (data) => {
        setPhoneConnected(true);
        setPhoneName((prev) => prev ?? 'Android Notification Bridge');
        setTransport('android');
        setLiveNavigation({
          provider: data.provider === 'waze' ? 'waze' : 'gmaps',
          maneuver: data.maneuver ?? 'straight',
          instructionPrefix: data.instructionPrefix ?? 'continue onto',
          street: data.street ?? 'Main Road',
          distanceMeters: Number(data.distanceMeters ?? 250),
          etaMinutes: Number(data.etaMinutes ?? 10),
          remainingKm: Number(data.remainingKm ?? 4.2),
          destinationName: data.destinationName ?? 'Destination',
          updatedAt: Date.now(),
        });
      },
      pushMedia: (data) => {
        setPhoneConnected(true);
        setPhoneName((prev) => prev ?? 'Android MediaSession');
        setTransport('android');
        setLiveMedia({
          source: data.source ?? 'spotify',
          title: data.title ?? 'Unknown Track',
          artist: data.artist ?? 'Unknown Artist',
          album: data.album ?? 'Spotify',
          isPlaying: data.isPlaying ?? true,
          positionSec: Number(data.positionSec ?? 0),
          durationSec: Math.max(1, Number(data.durationSec ?? 210)),
          coverUrl: data.coverUrl,
          updatedAt: Date.now(),
        });
      },
      pushWazeAlert: (data) => {
        if (!data) {
          setLiveWazeAlert(null);
          return;
        }
        setLiveWazeAlert({
          id: data.id ?? `waze-${Date.now()}`,
          alertType: data.alertType ?? 'hazard',
          label: data.label ?? 'Waze alert ahead',
          distanceMeters: Number(data.distanceMeters ?? 400),
          updatedAt: Date.now(),
        });
      },
    };

    return () => {
      delete window.KuroDriveBridge;
    };
  }, [enabled]);

  // Send two-way control command back to the paired Phone Companion (and native Android media session if inside APK)
  const sendCommandToPhone = useCallback(
    (action: 'play' | 'pause' | 'next' | 'prev' | 'volume' | 'clear_alert', value?: number) => {
      if (action === 'clear_alert') {
        setLiveWazeAlert(null);
      }
      if (
        window.KuroDriveNative &&
        (action === 'play' || action === 'pause' || action === 'next' || action === 'prev')
      ) {
        try {
          window.KuroDriveNative.sendMediaAction(action);
        } catch {
          // Ignore native bridge invocation error
        }
      }
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'headunit:command',
            payload: { action, value },
          }),
        );
      }
    },
    [],
  );

  // Real Web Bluetooth (BLE) scanner & GATT receiver
  const connectBluetooth = useCallback(async () => {
    const bt = (navigator as NavigatorWithBluetooth).bluetooth;
    if (!bt) {
      setBtState((prev) => ({
        ...prev,
        supported: false,
        status: 'error',
        errorMessage: 'Web Bluetooth requires Chrome/Edge over HTTPS outside a restricted frame. Use Wi-Fi / Hotspot Bridge or Android WebView.',
      }));
      return;
    }

    setBtState((prev) => ({ ...prev, status: 'scanning', errorMessage: null }));

    try {
      const device = await bt.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['battery_service', 'device_information', BLE_UART_SERVICE_UUID],
      });

      btDeviceRef.current = device;
      const devName = device.name || 'Bluetooth Phone / Accessory';

      device.addEventListener('gattserverdisconnected', () => {
        setBtState((prev) => ({
          ...prev,
          status: 'idle',
          deviceName: null,
          batteryPct: null,
        }));
      });

      let batteryPct: number | null = null;
      if (device.gatt) {
        try {
          const server = await device.gatt.connect();

          // Attempt standard Battery Service read
          try {
            const batteryService = await server.getPrimaryService('battery_service');
            const batteryChar = await batteryService.getCharacteristic('battery_level');
            const val = await batteryChar.readValue();
            batteryPct = val.getUint8(0);
          } catch {
            // Optional service not exposed by device
          }

          // Attempt Nordic UART BLE JSON bridge subscription (for Waze/GMaps/Spotify BLE relays)
          try {
            const uart = await server.getPrimaryService(BLE_UART_SERVICE_UUID);
            const rxChar = await uart.getCharacteristic(BLE_UART_RX_CHAR_UUID);
            await rxChar.startNotifications();
            const decoder = new TextDecoder();
            rxChar.addEventListener('characteristicvaluechanged', (ev: Event) => {
              const target = ev.target as { value?: DataView } | null;
              if (!target?.value) return;
              try {
                const parsed = JSON.parse(decoder.decode(target.value)) as Record<string, unknown>;
                if (parsed.type === 'gps' && window.KuroDriveBridge) {
                  window.KuroDriveBridge.pushGps(parsed as Partial<LiveGpsData>);
                } else if (parsed.type === 'navigation' && window.KuroDriveBridge) {
                  window.KuroDriveBridge.pushNavigation(parsed as Partial<LiveNavigationData>);
                } else if (parsed.type === 'media' && window.KuroDriveBridge) {
                  window.KuroDriveBridge.pushMedia(parsed as Partial<LiveMediaData>);
                }
              } catch {
                // Ignore partial/non-JSON GATT frame
              }
            });
          } catch {
            // Standard phones without custom BLE GATT service still pair cleanly
          }
        } catch {
          // Device paired without active GATT profile
        }
      }

      setBtState({
        supported: true,
        status: 'connected',
        deviceName: devName,
        batteryPct,
        errorMessage: null,
      });
      setPhoneConnected(true);
      setPhoneName(devName);
      setTransport('bluetooth');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bluetooth pairing cancelled';
      const isCancelled = /cancel|abort/i.test(msg);
      setBtState((prev) => ({
        ...prev,
        status: isCancelled ? 'idle' : 'error',
        errorMessage: isCancelled
          ? null
          : 'Bluetooth scanning was blocked by browser permissions or iframe policy. Use the Wi-Fi / Hotspot QR Bridge for instant phone sync.',
      }));
    }
  }, []);

  const disconnectBluetooth = useCallback(() => {
    if (btDeviceRef.current?.gatt?.connected) {
      btDeviceRef.current.gatt.disconnect();
    }
    btDeviceRef.current = null;
    setBtState((prev) => ({
      ...prev,
      status: 'idle',
      deviceName: null,
      batteryPct: null,
      errorMessage: null,
    }));
  }, []);

  const clearLiveOverrides = useCallback(() => {
    setLiveGps(null);
    setLiveNavigation(null);
    setLiveWazeAlert(null);
    setLiveMedia(null);
  }, []);

  return {
    session,
    wsStatus,
    phoneConnected,
    phoneName,
    transport,
    liveGps,
    liveNavigation,
    liveWazeAlert,
    liveMedia,
    btState,
    connectBluetooth,
    disconnectBluetooth,
    sendCommandToPhone,
    clearLiveOverrides,
    refreshSession: createOrRefreshSession,
  };
}

export type PhoneBridgeController = ReturnType<typeof usePhoneBridge>;
