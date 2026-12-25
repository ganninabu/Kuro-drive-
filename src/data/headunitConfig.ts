/**
 * Single source of truth for KuroDrive Cockpit state & mocked telemetry.
 *
 * Android WebView / Jetpack Compose Integration Notes:
 * - Replace INITIAL_TELEMETRY + simulation ticks with Android LocationManager / FusedLocationProviderClient callbacks.
 * - Replace TRACKS + playback state with Android MediaSessionManager / AVRCP Bluetooth metadata bridge.
 * - Replace INITIAL_OBD2 with ELM327 / CAN-Bus Bluetooth PID streams (0x05 Coolant, 0x0C RPM, 0x0D Speed, 0x42 Voltage).
 * - Wire ZLink / CarPlay handoff modal trigger to native Android Intent (`com.zjinnova.zlink`).
 */

export type TabId = 'home' | 'map' | 'music' | 'vehicle' | 'apps';
export type AudioSource = 'spotify' | 'bluetooth' | 'youtube_music';
export type RoutePreference = 'fastest' | 'no_tolls' | 'scenic';
export type SpeedUnit = 'km/h' | 'mph';
export type ManeuverType = 'right' | 'left' | 'straight' | 'slight-right' | 'slight-left' | 'arrive';

export interface MapPoint {
  x: number;
  y: number;
}

export interface RouteStep {
  id: string;
  maneuver: ManeuverType;
  street: string;
  instructionPrefix: string; // e.g., "turn right onto"
  atProgress: number; // 0..1 along route polyline where maneuver happens
  distanceKmFromStart: number;
}

export interface TrafficSegment {
  fromProgress: number;
  toProgress: number;
  severity: 'moderate' | 'heavy';
}

export interface DestinationPreset {
  id: 'work' | 'home' | 'gas' | 'cafe';
  label: string;
  name: string;
  address: string;
  totalDistanceKm: number;
  baseEtaMinutes: number;
  tollCost: string;
  waypoints: MapPoint[];
  altWaypoints: Record<RoutePreference, MapPoint[]>;
  steps: RouteStep[];
  traffic: TrafficSegment[];
}

export interface TrackItem {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  coverUrl: string;
  fallbackGradient: string;
  bpm: number;
}

export interface EqPreset {
  id: string;
  name: string;
  bands: [number, number, number, number, number]; // dB values from -6 to +6
}

export interface TireData {
  id: 'FL' | 'FR' | 'RL' | 'RR';
  label: string;
  psi: number;
  tempC: number;
  status: 'nominal' | 'low' | 'warm';
}

export interface Obd2Telemetry {
  coolantTempC: number;
  oilTempC: number;
  batteryVolts: number;
  intakeTempC: number;
  throttlePct: number;
  boostBar: number;
  fuelLevelPct: number;
  instantFuelL100: number;
  avgFuelL100: number;
  tripAKm: number;
  tripBKm: number;
  odometerKm: number;
  outdoorTempC: number;
  tires: TireData[];
}

export interface QuickContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  initials: string;
}

export interface CarAppItem {
  id: string;
  name: string;
  category: string;
  accentHex: string;
  action: 'map-waze' | 'map-gmaps' | 'music-spotify' | 'music-ytm' | 'phone' | 'settings' | 'zlink' | 'vehicle';
}

export interface MapRoad {
  id: string;
  name?: string;
  tier: 'highway' | 'arterial' | 'local';
  points: MapPoint[];
  labelAt?: MapPoint;
}

export interface MapPark {
  id: string;
  name: string;
  polygon: MapPoint[];
  labelAt: MapPoint;
}

export interface MapBuilding {
  x: number;
  y: number;
  w: number;
  h: number;
  rot?: number;
}

export const EQ_BAND_LABELS = ['60 Hz', '230 Hz', '910 Hz', '3.6 kHz', '14 kHz'] as const;

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: 'Flat', bands: [0, 0, 0, 0, 0] },
  { id: 'bass', name: 'Deep Bass', bands: [5, 3, 0, 1, 2] },
  { id: 'jdm', name: 'Night Drive', bands: [4, 1, -1, 3, 4] },
  { id: 'vocal', name: 'Vocal', bands: [-1, 1, 4, 3, 1] },
  { id: 'acoustic', name: 'Acoustic', bands: [2, 1, 1, 2, 3] },
];

export const TRACKS: TrackItem[] = [
  {
    id: 'trk-1',
    title: 'Wangan Midnight Express',
    artist: 'Kenji Takahashi',
    album: 'Bayshore C1 Sessions',
    durationSec: 248,
    coverUrl: '/src/assets/images/album_midnight_wangan_1798225392577.jpg',
    fallbackGradient: 'from-cyan-950 via-slate-900 to-amber-950',
    bpm: 118,
  },
  {
    id: 'trk-2',
    title: 'Pacific Blue Hour',
    artist: 'Sora & The Parallels',
    album: 'Coastal Drift EP',
    durationSec: 214,
    coverUrl: '/src/assets/images/album_coastal_drift_1798225392002.jpg',
    fallbackGradient: 'from-slate-900 via-sky-950 to-indigo-950',
    bpm: 96,
  },
  {
    id: 'trk-3',
    title: 'Titanium Cadence',
    artist: 'Kurogane Sound',
    album: 'Obsidian Pulse',
    durationSec: 276,
    coverUrl: '/src/assets/images/album_obsidian_pulse_1798225392857.jpg',
    fallbackGradient: 'from-zinc-900 via-slate-950 to-cyan-950',
    bpm: 124,
  },
  {
    id: 'trk-4',
    title: 'Overpass 18:45',
    artist: 'Akiho Mizuno',
    album: 'Golden Concrete',
    durationSec: 198,
    coverUrl: '/src/assets/images/album_golden_overpass_1798225393140.jpg',
    fallbackGradient: 'from-amber-950 via-stone-900 to-slate-950',
    bpm: 108,
  },
];

// Stylized Kuala Lumpur metropolitan coordinate space: 0..1000 x 0..700
export const MAP_PARKS: MapPark[] = [
  {
    id: 'klcc-park',
    name: 'KLCC Park',
    polygon: [
      { x: 590, y: 240 },
      { x: 695, y: 240 },
      { x: 705, y: 315 },
      { x: 615, y: 325 },
      { x: 585, y: 290 },
    ],
    labelAt: { x: 645, y: 282 },
  },
  {
    id: 'titiwangsa',
    name: 'Titiwangsa Lake',
    polygon: [
      { x: 465, y: 55 },
      { x: 590, y: 45 },
      { x: 610, y: 125 },
      { x: 480, y: 130 },
    ],
    labelAt: { x: 538, y: 92 },
  },
  {
    id: 'perdana',
    name: 'Perdana Botanical',
    polygon: [
      { x: 110, y: 350 },
      { x: 250, y: 345 },
      { x: 265, y: 475 },
      { x: 120, y: 495 },
    ],
    labelAt: { x: 185, y: 420 },
  },
];

export const MAP_RIVER: MapPoint[] = [
  { x: 0, y: 185 },
  { x: 165, y: 210 },
  { x: 300, y: 265 },
  { x: 355, y: 350 },
  { x: 335, y: 485 },
  { x: 270, y: 610 },
  { x: 225, y: 700 },
];

export const MAP_ROADS: MapRoad[] = [
  // Highways
  {
    id: 'akleh',
    name: 'AKLEH E12',
    tier: 'highway',
    points: [
      { x: 220, y: 120 },
      { x: 410, y: 185 },
      { x: 575, y: 220 },
      { x: 770, y: 205 },
      { x: 990, y: 165 },
    ],
    labelAt: { x: 790, y: 192 },
  },
  {
    id: 'tun-razak',
    name: 'Jalan Tun Razak',
    tier: 'highway',
    points: [
      { x: 520, y: 10 },
      { x: 545, y: 165 },
      { x: 565, y: 325 },
      { x: 610, y: 465 },
      { x: 660, y: 690 },
    ],
    labelAt: { x: 575, y: 385 },
  },
  {
    id: 'sultan-ismail',
    name: 'Jalan Sultan Ismail',
    tier: 'arterial',
    points: [
      { x: 245, y: 190 },
      { x: 385, y: 255 },
      { x: 485, y: 360 },
      { x: 550, y: 465 },
      { x: 690, y: 545 },
    ],
    labelAt: { x: 418, y: 288 },
  },
  {
    id: 'ampang',
    name: 'Jalan Ampang',
    tier: 'arterial',
    points: [
      { x: 360, y: 295 },
      { x: 555, y: 255 },
      { x: 730, y: 235 },
      { x: 960, y: 255 },
    ],
    labelAt: { x: 745, y: 252 },
  },
  {
    id: 'bukit-bintang',
    name: 'Jalan Bukit Bintang',
    tier: 'arterial',
    points: [
      { x: 320, y: 430 },
      { x: 475, y: 425 },
      { x: 600, y: 435 },
      { x: 795, y: 465 },
    ],
    labelAt: { x: 448, y: 446 },
  },
  {
    id: 'kuching',
    name: 'Jalan Kuching',
    tier: 'highway',
    points: [
      { x: 250, y: 10 },
      { x: 270, y: 195 },
      { x: 315, y: 365 },
      { x: 325, y: 540 },
      { x: 315, y: 700 },
    ],
    labelAt: { x: 252, y: 280 },
  },
  {
    id: 'smart',
    name: 'SMART Corridor',
    tier: 'arterial',
    points: [
      { x: 545, y: 465 },
      { x: 500, y: 585 },
      { x: 460, y: 700 },
    ],
  },
  // Secondary local urban grid
  {
    id: 'local-1',
    tier: 'local',
    points: [
      { x: 80, y: 280 },
      { x: 295, y: 275 },
      { x: 555, y: 195 },
      { x: 860, y: 110 },
    ],
  },
  {
    id: 'local-2',
    tier: 'local',
    points: [
      { x: 385, y: 125 },
      { x: 405, y: 365 },
      { x: 415, y: 565 },
    ],
  },
  {
    id: 'local-3',
    tier: 'local',
    points: [
      { x: 730, y: 120 },
      { x: 745, y: 355 },
      { x: 775, y: 590 },
    ],
  },
  {
    id: 'local-4',
    tier: 'local',
    points: [
      { x: 140, y: 530 },
      { x: 425, y: 525 },
      { x: 645, y: 515 },
      { x: 920, y: 540 },
    ],
  },
  {
    id: 'local-5',
    tier: 'local',
    points: [
      { x: 465, y: 225 },
      { x: 475, y: 425 },
    ],
  },
  {
    id: 'local-6',
    tier: 'local',
    points: [
      { x: 625, y: 160 },
      { x: 655, y: 390 },
      { x: 685, y: 585 },
    ],
  },
];

export const MAP_BUILDINGS: MapBuilding[] = [
  { x: 420, y: 290, w: 34, h: 22 },
  { x: 495, y: 282, w: 28, h: 36 },
  { x: 505, y: 350, w: 36, h: 24 },
  { x: 440, y: 375, w: 26, h: 26 },
  { x: 615, y: 355, w: 32, h: 28 },
  { x: 675, y: 360, w: 24, h: 40 },
  { x: 660, y: 420, w: 38, h: 24 },
  { x: 520, y: 485, w: 34, h: 22 },
  { x: 435, y: 475, w: 28, h: 30 },
  { x: 350, y: 375, w: 26, h: 34 },
  { x: 345, y: 465, w: 32, h: 24 },
  { x: 775, y: 280, w: 38, h: 26 },
  { x: 785, y: 345, w: 28, h: 32 },
  { x: 585, y: 165, w: 36, h: 22 },
  { x: 435, y: 160, w: 30, h: 26 },
];

export const DESTINATIONS: DestinationPreset[] = [
  {
    id: 'work',
    label: 'Work',
    name: 'Menara KLCC North',
    address: 'Jalan Tun Razak · City Centre',
    totalDistanceKm: 8.4,
    baseEtaMinutes: 14,
    tollCost: 'RM 2.50',
    waypoints: [
      { x: 315, y: 540 },
      { x: 320, y: 430 },
      { x: 475, y: 425 },
      { x: 590, y: 432 },
      { x: 565, y: 325 },
      { x: 555, y: 255 },
      { x: 640, y: 242 },
    ],
    altWaypoints: {
      fastest: [
        { x: 315, y: 540 },
        { x: 320, y: 430 },
        { x: 475, y: 425 },
        { x: 590, y: 432 },
        { x: 565, y: 325 },
        { x: 555, y: 255 },
        { x: 640, y: 242 },
      ],
      no_tolls: [
        { x: 315, y: 540 },
        { x: 415, y: 525 },
        { x: 410, y: 365 },
        { x: 385, y: 255 },
        { x: 555, y: 255 },
        { x: 640, y: 242 },
      ],
      scenic: [
        { x: 315, y: 540 },
        { x: 315, y: 365 },
        { x: 270, y: 195 },
        { x: 410, y: 185 },
        { x: 545, y: 165 },
        { x: 555, y: 255 },
        { x: 640, y: 242 },
      ],
    },
    steps: [
      {
        id: 'w-1',
        maneuver: 'right',
        instructionPrefix: 'turn right onto',
        street: 'Jalan Tun Razak',
        atProgress: 0.24,
        distanceKmFromStart: 2.0,
      },
      {
        id: 'w-2',
        maneuver: 'left',
        instructionPrefix: 'turn left onto',
        street: 'Jalan Bukit Bintang',
        atProgress: 0.52,
        distanceKmFromStart: 4.4,
      },
      {
        id: 'w-3',
        maneuver: 'slight-right',
        instructionPrefix: 'keep right toward',
        street: 'Jalan Ampang',
        atProgress: 0.78,
        distanceKmFromStart: 6.6,
      },
      {
        id: 'w-4',
        maneuver: 'arrive',
        instructionPrefix: 'arrive at',
        street: 'Menara KLCC North',
        atProgress: 1.0,
        distanceKmFromStart: 8.4,
      },
    ],
    traffic: [
      { fromProgress: 0.36, toProgress: 0.54, severity: 'moderate' },
      { fromProgress: 0.68, toProgress: 0.78, severity: 'heavy' },
    ],
  },
  {
    id: 'home',
    label: 'Home',
    name: 'Mont Kiara Residence',
    address: 'Jalan Kiara 3 · North West',
    totalDistanceKm: 12.6,
    baseEtaMinutes: 19,
    tollCost: 'RM 3.00',
    waypoints: [
      { x: 610, y: 465 },
      { x: 565, y: 325 },
      { x: 545, y: 165 },
      { x: 410, y: 185 },
      { x: 270, y: 195 },
      { x: 220, y: 120 },
    ],
    altWaypoints: {
      fastest: [
        { x: 610, y: 465 },
        { x: 565, y: 325 },
        { x: 545, y: 165 },
        { x: 410, y: 185 },
        { x: 270, y: 195 },
        { x: 220, y: 120 },
      ],
      no_tolls: [
        { x: 610, y: 465 },
        { x: 475, y: 425 },
        { x: 385, y: 255 },
        { x: 270, y: 195 },
        { x: 220, y: 120 },
      ],
      scenic: [
        { x: 610, y: 465 },
        { x: 550, y: 465 },
        { x: 405, y: 365 },
        { x: 295, y: 275 },
        { x: 220, y: 120 },
      ],
    },
    steps: [
      {
        id: 'h-1',
        maneuver: 'straight',
        instructionPrefix: 'continue north on',
        street: 'Jalan Tun Razak',
        atProgress: 0.3,
        distanceKmFromStart: 3.8,
      },
      {
        id: 'h-2',
        maneuver: 'left',
        instructionPrefix: 'merge left onto',
        street: 'AKLEH E12 West',
        atProgress: 0.62,
        distanceKmFromStart: 7.8,
      },
      {
        id: 'h-3',
        maneuver: 'slight-right',
        instructionPrefix: 'exit right onto',
        street: 'Jalan Kuching Ramp',
        atProgress: 0.86,
        distanceKmFromStart: 10.8,
      },
      {
        id: 'h-4',
        maneuver: 'arrive',
        instructionPrefix: 'arrive at',
        street: 'Mont Kiara Residence',
        atProgress: 1.0,
        distanceKmFromStart: 12.6,
      },
    ],
    traffic: [{ fromProgress: 0.18, toProgress: 0.36, severity: 'moderate' }],
  },
  {
    id: 'gas',
    label: 'Gas Station',
    name: 'Petronas Ampang Hill',
    address: 'RON 97 & Fast Charge · Jalan Ampang',
    totalDistanceKm: 4.2,
    baseEtaMinutes: 7,
    tollCost: 'Free',
    waypoints: [
      { x: 475, y: 425 },
      { x: 590, y: 432 },
      { x: 565, y: 325 },
      { x: 555, y: 255 },
      { x: 730, y: 235 },
      { x: 835, y: 245 },
    ],
    altWaypoints: {
      fastest: [
        { x: 475, y: 425 },
        { x: 590, y: 432 },
        { x: 565, y: 325 },
        { x: 555, y: 255 },
        { x: 730, y: 235 },
        { x: 835, y: 245 },
      ],
      no_tolls: [
        { x: 475, y: 425 },
        { x: 655, y: 390 },
        { x: 745, y: 355 },
        { x: 730, y: 235 },
        { x: 835, y: 245 },
      ],
      scenic: [
        { x: 475, y: 425 },
        { x: 485, y: 360 },
        { x: 555, y: 255 },
        { x: 730, y: 235 },
        { x: 835, y: 245 },
      ],
    },
    steps: [
      {
        id: 'g-1',
        maneuver: 'left',
        instructionPrefix: 'turn left onto',
        street: 'Jalan Tun Razak',
        atProgress: 0.32,
        distanceKmFromStart: 1.3,
      },
      {
        id: 'g-2',
        maneuver: 'right',
        instructionPrefix: 'turn right onto',
        street: 'Jalan Ampang',
        atProgress: 0.65,
        distanceKmFromStart: 2.7,
      },
      {
        id: 'g-3',
        maneuver: 'arrive',
        instructionPrefix: 'arrive on left at',
        street: 'Petronas Ampang Hill',
        atProgress: 1.0,
        distanceKmFromStart: 4.2,
      },
    ],
    traffic: [{ fromProgress: 0.55, toProgress: 0.72, severity: 'moderate' }],
  },
  {
    id: 'cafe',
    label: 'Nearest Cafe',
    name: 'VCR Roastery Galloway',
    address: 'Jalan Galloway · Bukit Bintang',
    totalDistanceKm: 3.1,
    baseEtaMinutes: 6,
    tollCost: 'Free',
    waypoints: [
      { x: 565, y: 325 },
      { x: 485, y: 360 },
      { x: 475, y: 425 },
      { x: 415, y: 428 },
      { x: 418, y: 515 },
    ],
    altWaypoints: {
      fastest: [
        { x: 565, y: 325 },
        { x: 485, y: 360 },
        { x: 475, y: 425 },
        { x: 415, y: 428 },
        { x: 418, y: 515 },
      ],
      no_tolls: [
        { x: 565, y: 325 },
        { x: 550, y: 465 },
        { x: 425, y: 525 },
        { x: 418, y: 515 },
      ],
      scenic: [
        { x: 565, y: 325 },
        { x: 405, y: 365 },
        { x: 415, y: 525 },
      ],
    },
    steps: [
      {
        id: 'c-1',
        maneuver: 'slight-left',
        instructionPrefix: 'turn left onto',
        street: 'Jalan Sultan Ismail',
        atProgress: 0.35,
        distanceKmFromStart: 1.1,
      },
      {
        id: 'c-2',
        maneuver: 'right',
        instructionPrefix: 'turn right onto',
        street: 'Jalan Bukit Bintang',
        atProgress: 0.68,
        distanceKmFromStart: 2.1,
      },
      {
        id: 'c-3',
        maneuver: 'arrive',
        instructionPrefix: 'arrive at',
        street: 'VCR Roastery Galloway',
        atProgress: 1.0,
        distanceKmFromStart: 3.1,
      },
    ],
    traffic: [{ fromProgress: 0.45, toProgress: 0.65, severity: 'heavy' }],
  },
];

export const INITIAL_OBD2: Obd2Telemetry = {
  coolantTempC: 88,
  oilTempC: 94,
  batteryVolts: 14.1,
  intakeTempC: 34,
  throttlePct: 16,
  boostBar: 0.12,
  fuelLevelPct: 74,
  instantFuelL100: 7.4,
  avgFuelL100: 8.2,
  tripAKm: 142.6,
  tripBKm: 1284.3,
  odometerKm: 48621,
  outdoorTempC: 29,
  tires: [
    { id: 'FL', label: 'Front Left', psi: 33.4, tempC: 36, status: 'nominal' },
    { id: 'FR', label: 'Front Right', psi: 33.2, tempC: 36, status: 'nominal' },
    { id: 'RL', label: 'Rear Left', psi: 32.1, tempC: 34, status: 'nominal' },
    { id: 'RR', label: 'Rear Right', psi: 30.2, tempC: 35, status: 'low' },
  ],
};

export const QUICK_CONTACTS: QuickContact[] = [
  { id: 'ct-1', name: 'Hannah Lin', relation: 'Home', phone: '+60 12-488 2190', initials: 'HL' },
  { id: 'ct-2', name: 'Marcus Tan', relation: 'Office', phone: '+60 17-904 5102', initials: 'MT' },
  { id: 'ct-3', name: 'Aiman Razak', relation: 'Motorsport Club', phone: '+60 19-332 8841', initials: 'AR' },
  { id: 'ct-4', name: 'Service Centre', relation: 'Roadside Assist', phone: '1-800-88-3390', initials: 'SC' },
];

export const CAR_APPS: CarAppItem[] = [
  { id: 'zlink', name: 'CarPlay / ZLink', category: 'Projection', accentHex: '#00E5FF', action: 'zlink' },
  { id: 'waze', name: 'Waze', category: 'Navigation', accentHex: '#38BDF8', action: 'map-waze' },
  { id: 'gmaps', name: 'Google Maps', category: 'Navigation', accentHex: '#34D399', action: 'map-gmaps' },
  { id: 'spotify', name: 'Spotify', category: 'Media', accentHex: '#22C55E', action: 'music-spotify' },
  { id: 'ytmusic', name: 'YouTube Music', category: 'Media', accentHex: '#F43F5E', action: 'music-ytm' },
  { id: 'phone', name: 'Phone', category: 'Hands-Free', accentHex: '#10B981', action: 'phone' },
  { id: 'obd', name: 'OBD2 Diagnostics', category: 'Telemetry', accentHex: '#FFB300', action: 'vehicle' },
  { id: 'settings', name: 'Headunit Settings', category: 'System', accentHex: '#94A3B8', action: 'settings' },
];

export const VOICE_QUICK_COMMANDS = [
  { id: 'cmd-work', phrase: 'Navigate to Work', hint: 'Sets route to Menara KLCC' },
  { id: 'cmd-gas', phrase: 'Find nearest gas station', hint: 'Routes to Petronas Ampang' },
  { id: 'cmd-next', phrase: 'Play next track', hint: 'Skips to next song in queue' },
  { id: 'cmd-call', phrase: 'Call Hannah Lin', hint: 'Starts hands-free call' },
  { id: 'cmd-obd', phrase: 'Check tire pressure', hint: 'Opens Vehicle TPMS view' },
  { id: 'cmd-sim', phrase: 'Toggle driving simulation', hint: 'Starts or pauses live drive' },
] as const;
