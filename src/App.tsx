import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Dock } from './components/Dock';
import { HomeView } from './components/HomeView';
import { NavigationMap } from './components/NavigationMap';
import { MusicView } from './components/MusicView';
import { VehicleView } from './components/VehicleView';
import { AppsView } from './components/AppsView';
import { PhoneLinkModal } from './components/PhoneLinkModal';
import { PhoneCompanionView } from './components/PhoneCompanionView';
import {
  VoiceAssistantModal,
  QuickCallModal,
  ZLinkHandoffModal,
  SettingsModal,
} from './components/Modals';
import { useHeadunitSimulation } from './hooks/useHeadunitSimulation';
import { usePhoneBridge } from './hooks/usePhoneBridge';
import {
  QUICK_CONTACTS,
  type CarAppItem,
  type QuickContact,
  type TabId,
} from './data/headunitConfig';

const THEME_STORAGE_KEY = 'kurodrive-theme';

export default function App() {
  // Detect Mobile Companion mode (?companion=<CODE>&token=<TOKEN>) when phone scans QR
  const companionParams = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('companion')?.trim().toUpperCase() || '';
    const token = params.get('token')?.trim() || '';
    if (code && token) return { code, token };
    return null;
  }, []);

  if (companionParams) {
    return <PhoneCompanionView roomCode={companionParams.code} token={companionParams.token} />;
  }

  return <HeadunitDashboard />;
}

function HeadunitDashboard() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light') return false;
      return true;
    } catch {
      return true;
    }
  });

  // Modal states
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [callTarget, setCallTarget] = useState<QuickContact | null>(null);
  const [zlinkOpen, setZlinkOpen] = useState(false);
  const [phoneLinkOpen, setPhoneLinkOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const bridge = usePhoneBridge(true);
  const sim = useHeadunitSimulation(bridge);

  // Sync Tailwind v4 `.dark` root class cleanly
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors in restricted WebViews
    }
  }, [isDark]);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => !prev);
  }, []);

  const handleLaunchApp = useCallback(
    (action: CarAppItem['action']) => {
      switch (action) {
        case 'zlink':
          setZlinkOpen(true);
          break;
        case 'map-waze':
          sim.setMapProviderStyle('waze');
          setActiveTab('map');
          break;
        case 'map-gmaps':
          sim.setMapProviderStyle('gmaps');
          setActiveTab('map');
          break;
        case 'music-spotify':
          sim.setAudioSource('spotify');
          setActiveTab('music');
          break;
        case 'music-ytm':
          sim.setAudioSource('youtube_music');
          setActiveTab('music');
          break;
        case 'phone':
          setCallTarget(null);
          setCallOpen(true);
          break;
        case 'vehicle':
          setActiveTab('vehicle');
          break;
        case 'settings':
          setSettingsOpen(true);
          break;
      }
    },
    [sim],
  );

  const handleVoiceCommand = useCallback(
    (commandId: string) => {
      switch (commandId) {
        case 'cmd-work':
          sim.selectDestination('work');
          setActiveTab('home');
          break;
        case 'cmd-gas':
          sim.selectDestination('gas');
          setActiveTab('map');
          break;
        case 'cmd-next':
          sim.nextTrack();
          break;
        case 'cmd-call':
          setCallTarget(QUICK_CONTACTS[0]);
          setCallOpen(true);
          break;
        case 'cmd-obd':
          setActiveTab('vehicle');
          break;
        case 'cmd-sim':
          sim.toggleSimulation();
          break;
      }
    },
    [sim],
  );

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#EAECEF] dark:bg-[#0B0D12] text-slate-900 dark:text-white flex transition-colors duration-200">
      {/* Slim Left Vertical Touch Dock (~88px) */}
      <Dock
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        formattedClock={sim.formattedClock}
        onOpenZLink={() => setZlinkOpen(true)}
        onOpenPhoneLink={() => setPhoneLinkOpen(true)}
        phoneConnected={bridge.phoneConnected}
      />

      {/* Primary Headunit Viewport Area (Zero outer page scroll) */}
      <main className="flex-1 min-w-0 h-full p-3.5 overflow-hidden">
        <div
          key={activeTab}
          className="w-full h-full min-h-0 animate-[fadeIn_160ms_cubic-bezier(0.16,1,0.3,1)]"
        >
          {activeTab === 'home' && (
            <HomeView
              sim={sim}
              isDark={isDark}
              onSelectTab={setActiveTab}
              onOpenVoice={() => setVoiceOpen(true)}
              onOpenCall={() => {
                setCallTarget(null);
                setCallOpen(true);
              }}
            />
          )}

          {activeTab === 'map' && (
            <NavigationMap sim={sim} mode="full" isDark={isDark} />
          )}

          {activeTab === 'music' && <MusicView sim={sim} />}

          {activeTab === 'vehicle' && <VehicleView sim={sim} isDark={isDark} />}

          {activeTab === 'apps' && (
            <AppsView
              onLaunchApp={handleLaunchApp}
              onOpenZLink={() => setZlinkOpen(true)}
              onOpenPhoneLink={() => setPhoneLinkOpen(true)}
              phoneConnected={bridge.phoneConnected}
              phoneName={bridge.phoneName}
            />
          )}
        </div>
      </main>

      {/* Modals */}
      <PhoneLinkModal
        open={phoneLinkOpen}
        onClose={() => setPhoneLinkOpen(false)}
        bridge={bridge}
      />

      <VoiceAssistantModal
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        onExecuteCommand={handleVoiceCommand}
      />

      <QuickCallModal
        open={callOpen}
        initialContact={callTarget}
        onClose={() => {
          setCallOpen(false);
          setCallTarget(null);
        }}
      />

      <ZLinkHandoffModal open={zlinkOpen} onClose={() => setZlinkOpen(false)} />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        speedUnit={sim.speedUnit}
        onChangeSpeedUnit={sim.setSpeedUnit}
        simSpeedMultiplier={sim.simSpeedMultiplier}
        onChangeSimSpeed={sim.setSimSpeedMultiplier}
        volume={sim.volume}
        onChangeVolume={sim.setVolume}
      />
    </div>
  );
}
