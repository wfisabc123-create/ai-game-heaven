import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Bug, Disc3, Flame, Globe, Volume2, VolumeX, Zap } from 'lucide-react';
import { PortalHub } from './components/PortalHub';
import { EntropyHarvest } from './games/EntropyHarvest';
import { ParasiteEngine } from './games/ParasiteEngine';
import { PhaseLock } from './games/PhaseLock';
import { SynapseCascade } from './games/SynapseCascade';
import { labAudio } from './lib/audio';
import { loadProfile, recordGameScore, saveProfile } from './lib/storage';
import type { GameId, LabProfile } from './lib/storage';

const QUICK_TABS: Array<{
  id: GameId;
  short: { ko: string; en: string };
  color: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'entropy', short: { ko: '01 임계점', en: '01 ENTROPY' }, color: '#ffb800', icon: Flame },
  { id: 'synapse', short: { ko: '02 시냅스', en: '02 SYNAPSE' }, color: '#00f0ff', icon: Zap },
  { id: 'phaselock', short: { ko: '03 위상', en: '03 PHASE' }, color: '#c084fc', icon: Disc3 },
  { id: 'parasite', short: { ko: '04 기생체', en: '04 PARASITE' }, color: '#34d399', icon: Bug },
];

export const App: React.FC = () => {
  const [profile, setProfile] = useState<LabProfile>(() => loadProfile());
  const [activeGame, setActiveGame] = useState<GameId | null>(null);

  useEffect(() => {
    labAudio.setMuted(profile.muted);
  }, [profile.muted]);

  const handleSelectGame = useCallback((id: GameId | null) => {
    labAudio.unlock();
    labAudio.stopTension();
    labAudio.stopPhaseDrone();
    labAudio.playUi(id !== null);
    setActiveGame(id);
  }, []);

  const handleToggleLang = useCallback(() => {
    labAudio.unlock();
    labAudio.playUi(false);
    setProfile((prev) => {
      const next: LabProfile = { ...prev, lang: prev.lang === 'ko' ? 'en' : 'ko' };
      saveProfile(next);
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setProfile((prev) => {
      const next: LabProfile = { ...prev, muted: !prev.muted };
      saveProfile(next);
      return next;
    });
  }, []);

  const handleReportScore = useCallback((gameId: GameId, score: number, dopamine: number) => {
    setProfile((prev) => recordGameScore(prev, gameId, score, dopamine));
  }, []);

  if (!activeGame) {
    return (
      <PortalHub
        profile={profile}
        onSelectGame={(id) => handleSelectGame(id)}
        onToggleLang={handleToggleLang}
        onToggleMute={handleToggleMute}
      />
    );
  }

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#05060c]">
      {/* Floating Universal Arcade Switcher Bar */}
      <nav className="fixed top-3 left-0 right-0 z-30 px-3 sm:px-5 flex items-center justify-between gap-2 pointer-events-none">
        <button
          onClick={() => handleSelectGame(null)}
          className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-slate-200 text-xs font-bold backdrop-blur-md transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-cyan-300" />
          <span className="hidden sm:inline">{profile.lang === 'ko' ? 'AI 게임천국' : 'HUB'}</span>
        </button>

        {/* Instant 1-Click Game Switcher Pills */}
        <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-2xl bg-slate-950/85 border border-white/15 backdrop-blur-md overflow-x-auto max-w-[65vw]">
          {QUICK_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeGame === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleSelectGame(tab.id)}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] font-extrabold whitespace-nowrap transition cursor-pointer ${
                  active ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
                style={active ? { boxShadow: `0 0 14px ${tab.color}40`, color: tab.color } : undefined}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.short[profile.lang]}</span>
              </button>
            );
          })}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            onClick={handleToggleLang}
            className="px-2.5 py-1.5 rounded-xl bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-slate-200 text-[11px] font-bold backdrop-blur-md cursor-pointer flex items-center gap-1"
          >
            <Globe className="w-3.5 h-3.5 text-cyan-300" />
            {profile.lang === 'ko' ? 'KR' : 'EN'}
          </button>
          <button
            onClick={handleToggleMute}
            className="p-1.5 rounded-xl bg-slate-950/85 hover:bg-slate-800 border border-white/15 text-slate-200 backdrop-blur-md cursor-pointer"
          >
            {profile.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
          </button>
        </div>
      </nav>

      {/* Active Game Viewport */}
      {activeGame === 'entropy' && (
        <EntropyHarvest
          lang={profile.lang}
          onReportScore={(score, dop) => handleReportScore('entropy', score, dop)}
        />
      )}
      {activeGame === 'synapse' && (
        <SynapseCascade
          lang={profile.lang}
          onReportScore={(score, dop) => handleReportScore('synapse', score, dop)}
        />
      )}
      {activeGame === 'phaselock' && (
        <PhaseLock
          lang={profile.lang}
          onReportScore={(score, dop) => handleReportScore('phaselock', score, dop)}
        />
      )}
      {activeGame === 'parasite' && (
        <ParasiteEngine
          lang={profile.lang}
          onReportScore={(score, dop) => handleReportScore('parasite', score, dop)}
        />
      )}
    </div>
  );
};

export default App;
