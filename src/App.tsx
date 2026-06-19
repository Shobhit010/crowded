/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  Users, 
  Brain, 
  Activity, 
  Flame, 
  Sparkles, 
  Cpu, 
  Zap, 
  Award, 
  Maximize2, 
  HelpCircle,
  Eye,
  Sliders,
  Heart
} from "lucide-react";
import GameCanvas from "./components/GameCanvas";
import GDDDocument from "./components/GDDDocument";
import { GameMode, CloneBehavior, GameSettings, GameStats } from "./types";

export default function App() {
  // Live stats routed out from simulation
  const [stats, setStats] = useState<GameStats>({
    population: 1,
    timeElapsed: 0,
    survivalTime: "00:00",
    maxPopulation: 1,
    resourcesCollected: 0,
    phase: "Phase 1: Curiosity",
    survivalStatus: "STABLE",
    fps: 60,
    spawnTimeRemaining: 30,
    metabolicHealth: 90
  });

  const [activeMode, setActiveMode] = useState<GameMode>("standard");
  const [activeBehavior, setActiveBehavior] = useState<CloneBehavior | "mixed">("role");
  const [currentPhaseIndex, setCurrentPhaseIndex] = useState<number>(1);
  const [accessibilityStyle, setAccessibilityStyle] = useState<string>("default");

  const [settings, setSettings] = useState<GameSettings>({
    spawnIntervalSec: 30,
    maxCap: 50,
    resourceSpawnRate: 1.2,
    hazardDifficulty: 2,
    soundEnabled: true,
    heatmapEnabled: true,
    cloneBaseColor: "default"
  });

  const [logs, setLogs] = useState<string[]>([
    "00:00 | System online: PRIMARY Consciousness active.",
    "00:00 | Spatial bounds: FINITE SPACE #014 initialized.",
    "00:00 | Diagnostics: STABLE. Ready for replication."
  ]);

  const handleStatsUpdate = (newStats: GameStats) => {
    setStats(newStats);
  };

  const handleLogTrigger = (msg: string) => {
    setLogs((prev) => {
      const timeStr = stats.survivalTime || "00:00";
      const formatted = `${timeStr} | ${msg}`;
      // Prevent duplicate logs close together
      if (prev[0] === formatted) return prev;
      return [formatted, ...prev].slice(0, 6);
    });
  };

  const handleModeChange = (mode: GameMode) => {
    setActiveMode(mode);
  };

  const handleBehaviorChange = (behavior: CloneBehavior | "mixed") => {
    setActiveBehavior(behavior);
  };

  const handlePhaseUpdate = (phaseIdx: number) => {
    setCurrentPhaseIndex(phaseIdx);
  };

  const activeColorTheme = accessibilityStyle === "high" 
    ? "#22c55e" 
    : accessibilityStyle === "neon" 
      ? "#ec4899" 
      : "default";

  const updatedSettings = {
    ...settings,
    cloneBaseColor: activeColorTheme
  };

  // 1. Calculations for Segmented Resource Meters
  const oxygenReserves = Math.max(0, Math.floor(stats.metabolicHealth));
  const oxygenSegments = Math.ceil(oxygenReserves / 20); // 1-5 chunks

  // Remaining Carrying Capacity
  const spaceCapacityRatio = Math.max(0, 100 - (stats.population * 5));
  const capacitySegments = Math.ceil(spaceCapacityRatio / 20); // 1-5 chunks

  return (
    <div className="flex flex-col h-screen max-h-screen bg-[#050505] text-[#F5F5F5] overflow-hidden font-sans select-none antialiased">
      
      {/* Header Navigation */}
      <header className="flex justify-between items-center px-8 py-5 border-b border-white/10 bg-[#050505] shrink-0">
        <div className="flex flex-col">
          <h1 className="text-2xl font-black tracking-tighter uppercase leading-none text-[#F5F5F5]">Crowded</h1>
          <span className="text-[10px] text-white/40 tracking-[0.2em] uppercase font-bold mt-1.5 block">Population Pressure Simulator v1.0.4</span>
        </div>
        <div className="flex items-center gap-12">
          <div className="flex flex-col items-end">
            <span className="text-[10px] text-white/40 uppercase font-bold tracking-widest leading-none mb-1">Survival Time</span>
            <span className="text-xl font-mono text-emerald-400 font-bold">{stats.survivalTime}</span>
          </div>
          <div className="w-12 h-12 rounded-full border border-white/20 flex items-center justify-center relative bg-white/[0.01]" title="Active Population Count">
            <div className="absolute inset-0 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin-slow"></div>
            <span className="text-sm font-bold text-white font-mono">{stats.population}</span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-0 bg-[#050505] divide-y lg:divide-y-0 lg:divide-x divide-white/10">
        
        {/* Left Sidebar: Behavioral Distribution */}
        <aside className="w-full lg:w-64 p-6 flex flex-col justify-between gap-6 bg-white/[0.01] shrink-0 overflow-y-auto">
          <div className="space-y-8">
            <section>
              <h2 className="text-[10px] text-white/40 uppercase font-bold tracking-widest mb-4 font-mono">Behavioral Drift</h2>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/80">Gatherers</span>
                    <span className="font-mono text-emerald-400">0{Math.max(1, Math.round(stats.population * 0.4))}</span>
                  </div>
                  <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 transition-all duration-300" style={{ width: `${(Math.max(1, Math.round(stats.population * 0.4)) / Math.max(1, stats.population)) * 100}%` }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/80">Defenders</span>
                    <span className="font-mono text-blue-400">0{Math.max(0, Math.round(stats.population * 0.3))}</span>
                  </div>
                  <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${(Math.max(0, Math.round(stats.population * 0.3)) / Math.max(1, stats.population)) * 100}%` }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/80">Opportunists</span>
                    <span className="font-mono text-orange-400">0{Math.max(0, stats.population - Math.max(1, Math.round(stats.population * 0.4)) - Math.max(0, Math.round(stats.population * 0.3)))}</span>
                  </div>
                  <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-orange-500 transition-all duration-300" style={{ width: `${(Math.max(0, stats.population - Math.max(1, Math.round(stats.population * 0.4)) - Math.max(0, Math.round(stats.population * 0.3))) / Math.max(1, stats.population)) * 100}%` }}></div>
                  </div>
                </div>
              </div>
            </section>

            <section className="p-4 border border-white/10 rounded-lg bg-white/[0.02]">
              <h3 className="text-[10px] text-white/40 uppercase font-bold tracking-widest mb-3 font-mono">Accessibility Switch</h3>
              <div className="flex gap-2">
                {[
                  { id: "default", label: "STD" },
                  { id: "high", label: "HI-C" },
                  { id: "neon", label: "NEON" }
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setAccessibilityStyle(item.id)}
                    className={`flex-1 py-1.5 rounded text-[9px] font-bold font-mono tracking-wider cursor-pointer border transition ${
                      accessibilityStyle === item.id 
                        ? "bg-[#F5F5F5] text-[#050505] border-white" 
                        : "bg-transparent border-white/15 text-white/50 hover:text-white"
                     }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </section>
          </div>

          <section className="mt-4 space-y-4">
            <div className="p-4 border border-white/10 rounded-lg bg-white/[0.03]">
              <div className="text-[9px] text-white/40 uppercase font-bold mb-2 font-mono">Next Self Materializing In</div>
              <div className="text-3xl font-black font-mono tracking-tighter text-[#F5F5F5]">
                00:{String(stats.spawnTimeRemaining).padStart(2, "0")}
              </div>
              <div className="w-full bg-white/10 h-[2px] mt-2 rounded-full overflow-hidden">
                <div 
                  className="bg-white h-full transition-all duration-1000" 
                  style={{ width: `${(stats.spawnTimeRemaining / settings.spawnIntervalSec) * 100}%` }}
                ></div>
              </div>
            </div>

            <div className="flex justify-between items-center text-[10px] text-white/30 font-mono">
              <span>RENDER: {stats.fps} FPS</span>
              <span>SPACEID: #014</span>
            </div>
          </section>
        </aside>

        {/* Center: Crowded Chamber Map */}
        <section className="flex-1 relative bg-black flex flex-col p-4 md:p-6 min-h-0 overflow-hidden">
          <div className="absolute inset-0 opacity-15 pointer-events-none" style={{ backgroundImage: "radial-gradient(circle at 2px 2px, rgba(255,255,255,0.15) 1px, transparent 0)", backgroundSize: "24px 24px" }}></div>
          
          <div className="absolute top-4 left-1/2 -translate-x-1/2 px-4 bg-black border border-white/20 text-[9px] uppercase tracking-widest py-1 rounded-full z-10 font-bold font-mono">
            Finite Space Chamber
          </div>

          <div className="flex-1 relative w-full h-full flex flex-col min-h-0 mt-4">
            <GameCanvas 
              onStatsUpdate={handleStatsUpdate}
              activeMode={activeMode}
              onModeChange={handleModeChange}
              activeBehavior={activeBehavior}
              onBehaviorChange={handleBehaviorChange}
              settings={updatedSettings}
              onSettingsChange={setSettings}
              onPhaseUpdate={handlePhaseUpdate}
              onLogTrigger={handleLogTrigger}
            />
          </div>
        </section>

        {/* Right Sidebar: Resources & Alerts + GDD Spec Tabbed Panel */}
        <aside className="w-full lg:w-[400px] xl:w-[440px] flex flex-col bg-white/[0.01] shrink-0 divide-y divide-white/10 overflow-y-auto">
          
          {/* Top Panel: Critical Resources & Logs */}
          <div className="p-6 space-y-6">
            <section>
              <h2 className="text-[10px] text-white/40 uppercase font-bold tracking-widest mb-4 font-mono">Critical Resources</h2>
              <div className="space-y-4">
                
                {/* Metabolic Cohesion Balance */}
                <div>
                  <div className="flex justify-between items-baseline mb-1.5 text-xs">
                    <span className="text-white/80">Metabolic Stability</span>
                    <span className={`font-mono font-bold ${oxygenReserves < 25 ? "text-rose-500" : oxygenReserves < 50 ? "text-amber-400" : "text-emerald-400"}`}>
                      {oxygenReserves}%
                    </span>
                  </div>
                  <div className="flex gap-1 h-3">
                    {[1, 2, 3, 4, 5].map((idx) => (
                      <div 
                        key={idx} 
                        className={`flex-1 transition-colors duration-300 ${
                          idx <= oxygenSegments 
                            ? (oxygenReserves < 25 ? "bg-rose-500" : oxygenReserves < 50 ? "bg-amber-500" : "bg-emerald-400")
                            : "bg-white/10"
                        }`}
                      ></div>
                    ))}
                  </div>
                </div>

                {/* Spatial Saturation */}
                <div>
                  <div className="flex justify-between items-baseline mb-1.5 text-xs">
                    <span className="text-white/80">Spatial Capacity Limit</span>
                    <span className={`font-mono font-bold ${stats.population >= 10 ? "text-rose-500 animate-pulse" : "text-[#F5F5F5]"}`}>
                      {100 - spaceCapacityRatio}%
                    </span>
                  </div>
                  <div className="flex gap-1 h-3">
                    {[1, 2, 3, 4, 5].map((idx) => {
                      const invertedIdx = 6 - idx; // capacity indicator behaves with inverted logic
                      const active = (100 - spaceCapacityRatio) >= (idx * 20);
                      return (
                        <div 
                          key={idx} 
                          className={`flex-1 transition-colors duration-350 ${
                            active 
                              ? (stats.population >= 10 ? "bg-rose-500" : "bg-white/50")
                              : "bg-white/10"
                          }`}
                        ></div>
                      );
                    })}
                  </div>
                </div>

              </div>
            </section>

            {/* Crowd Event Log panel */}
            <section>
              <h2 className="text-[10px] text-white/40 uppercase font-bold tracking-widest mb-3 font-mono">Crowd Event Log</h2>
              <div className="space-y-2 font-mono text-[10px] bg-black/40 p-3 rounded border border-white/5 h-[115px] overflow-y-auto">
                {logs.map((log, index) => {
                  const parts = log.split(" | ");
                  const originalTime = parts[0] || "00:00";
                  const eventText = parts.slice(1).join(" | ") || log;
                  const isWarning = eventText.includes("CRITICAL") || eventText.includes("COLLAPSED") || eventText.includes("WARNING") || eventText.includes("EXTINCTION") || eventText.includes("CRISIS");
                  const isSuccess = eventText.includes("RECOGNIZED") || eventText.includes("SOLVED") || eventText.includes("CONQUERED") || eventText.includes("OVERLOAD");

                  return (
                    <div key={index} className="flex gap-2.5 items-start leading-relaxed text-white/70">
                      <span className="text-white/20 select-none shrink-0">{originalTime}</span>
                      <span className={`break-words ${isWarning ? "text-red-400 font-bold" : isSuccess ? "text-emerald-400 font-medium" : "text-[#F5F5F5]"}`}>
                        {eventText}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Bottom Panel: Interactive Design Doc */}
          <div className="flex-1 min-h-0 flex flex-col bg-black/20">
            <GDDDocument 
              currentPopulation={stats.population}
              elapsedTime={stats.timeElapsed}
              survivalStatus={stats.survivalStatus}
              currentPhaseIndex={currentPhaseIndex}
              activeMode={activeMode}
              spawnTimerSec={settings.spawnIntervalSec}
            />
          </div>

        </aside>
      </main>

      {/* Bottom Status Bar */}
      <footer className="bg-white/5 border-t border-white/10 px-8 py-3.5 flex justify-between items-center shrink-0">
        <div className="flex gap-6 items-center">
          <div className="flex items-center gap-2">
            <div className={`w-2.5 h-2.5 rounded-full shadow-[0_0_8px_rgba(239,68,68,0.5)] ${
              stats.survivalStatus === "CRITICAL" ? "bg-red-500 animate-pulse" : stats.survivalStatus === "WARNING" ? "bg-amber-400" : "bg-emerald-400"
            }`}></div>
            <span className="text-[11px] font-black uppercase tracking-widest font-mono text-[#F5F5F5]">
              {stats.phase}
            </span>
          </div>
          <div className="h-4 w-px bg-white/10"></div>
          <div className="text-[10px] text-white/45 font-mono">
            Total Identity Fragments In Shell: {stats.population}
          </div>
        </div>
        <div className="text-[10px] font-mono text-white/40 tracking-wider">
          SYS_STATE: {stats.survivalStatus === "CRITICAL" ? "OVERWHELM_IN_PROGRESS" : "OPTIMIZED_METABOLIC_LOOPS"}
        </div>
      </footer>
    </div>
  );
}
