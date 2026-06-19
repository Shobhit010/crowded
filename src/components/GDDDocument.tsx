/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  Users, 
  Settings, 
  Sliders, 
  HelpCircle, 
  Cpu, 
  Flame, 
  Compass, 
  Terminal, 
  Brain, 
  Zap, 
  BookOpen, 
  Minimize2,
  Lock,
  ArrowRight
} from "lucide-react";

interface GDDProps {
  currentPopulation: number;
  elapsedTime: number;
  survivalStatus: string;
  currentPhaseIndex: number;
  activeMode: string;
  spawnTimerSec: number;
}

export default function GDDDocument({
  currentPopulation,
  elapsedTime,
  survivalStatus,
  currentPhaseIndex,
  activeMode,
  spawnTimerSec
}: GDDProps) {
  const [activeDocSubTab, setActiveDocSubTab] = useState<"vision" | "clones" | "physics" | "engineering" | "psychology">("vision");

  const minutes = Math.floor(elapsedTime / 60);
  const seconds = Math.floor(elapsedTime % 60);
  const timeFormatted = `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;

  return (
    <div id="gdd_root" className="flex flex-col h-full bg-transparent overflow-hidden">
      
      {/* Header Bar */}
      <div className="flex items-center justify-between border-t border-b border-white/10 p-4 bg-white/[0.01]">
        <div className="flex items-center gap-3">
          <BookOpen className="w-4 h-4 text-white/60" />
          <div>
            <h2 className="text-xs font-bold tracking-wider text-[#F5F5F5] uppercase font-mono">Interactive Specifications</h2>
            <p className="text-[10px] text-white/40 font-mono">SPEC-257A // CROWDED CORE PHYSICS</p>
          </div>
        </div>
        <div className="flex items-center gap-2 px-2.5 py-1 rounded border border-white/10 text-[9px] font-mono text-emerald-400 bg-white/[0.01]">
          <span className="relative flex h-1.5 w-1.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
          </span>
          SYNCED
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-white/10 bg-black/10 px-2 overflow-x-auto whitespace-nowrap scrollbar-none">
        {[
          { id: "vision", label: "Vision", icon: Compass },
          { id: "clones", label: "Autonomous Behaviors", icon: Users },
          { id: "physics", label: "Crowd Physics", icon: Flame },
          { id: "engineering", label: "Technical Spec", icon: Cpu },
          { id: "psychology", label: "Desperation Curve", icon: Brain }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeDocSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveDocSubTab(tab.id as any)}
              className={`flex items-center gap-1.5 px-3 py-3 text-[11px] font-bold border-b-2 transition-all cursor-pointer font-mono ${
                isActive 
                  ? "border-emerald-450 text-emerald-400 bg-white/[0.02]" 
                  : "border-transparent text-white/40 hover:text-white/80"
              }`}
            >
              <Icon className="w-3 h-3" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Content Container */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6 text-sm text-white/70 leading-relaxed font-sans">
        
        {/* TAB 1: CORE VISION */}
        {activeDocSubTab === "vision" && (
          <div className="space-y-6 animate-fadeIn">
            
            <div className="border-l-2 border-emerald-500/80 pl-4 py-1">
              <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-mono">Core Theme Statement</span>
              <h3 className="text-xl font-semibold text-[#F5F5F5] font-mono tracking-tight mt-0.5">
                Every duplicate changes the game forever.
              </h3>
              <p className="text-xs text-white/50 mt-1 max-w-lg">
                CROWDED is a population pressure simulator cloaked as a minimalist action-strategy game. There are no external upgrade trees; your growing population is your primary weapon, your persistent obstacle, and your ultimate crisis.
              </p>
            </div>

            {/* Mechanics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-white/[0.02] border border-white/10 hover:border-white/20 transition">
                <h4 className="text-xs font-semibold text-white/80 uppercase tracking-widest font-mono flex items-center gap-2 mb-2">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                  Finite Sandbox Space
                </h4>
                <p className="text-xs text-white/50">
                  Unlike conventional growth games where map size expands dynamically with success, the simulation bounds in CROWDED are strictly permanent (and shrink in Collapse Mode). Space itself is a depletable, high-value asset.
                </p>
              </div>

              <div className="p-4 rounded-lg bg-white/[0.02] border border-white/10 hover:border-white/20 transition">
                <h4 className="text-xs font-semibold text-white/80 uppercase tracking-widest font-mono flex items-center gap-2 mb-2">
                  <span className="w-1.5 h-1.5 bg-orange-550 bg-orange-500 rounded-full"></span>
                  Mutual Scarcity
                </h4>
                <p className="text-xs text-white/50">
                  Energy nodes regenerate at a fixed mathematical factor. Clones deplete this supply with their own metabolic cost. Spawning cannot be disabled, establishing an exponential carrying capacity trap.
                </p>
              </div>
            </div>

            {/* Simulated Live Vector Chart */}
            <div className="p-4 rounded-lg bg-[#050505] border border-white/10 font-mono">
              <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
                <span className="text-[10px] text-white/40 uppercase tracking-widest">Growth Dynamics Projection // O(N)</span>
                <span className="text-[10px] text-white/60 font-semibold">T+{timeFormatted}</span>
              </div>
              
              {/* Dynamic Diagram using absolute state data */}
              <div className="h-28 flex items-end justify-between border-b border-white/10 pb-1 relative">
                {/* Simulated Graph Curve */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
                  <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <path d="M 0 100 Q 30 75 60 40 T 100 0" fill="none" stroke="currentColor" strokeWidth="2" className="text-emerald-500" />
                    <line x1="0" y1="50" x2="100" y2="50" stroke="#ef4444" strokeWidth="0.5" strokeDasharray="3" />
                  </svg>
                </div>
                
                {/* Simple Vertical Bar Indicator for population level */}
                <span className="text-[9px] text-white/30 absolute left-1 top-1 uppercase">Carrying Capacity</span>
                <span className="text-[9px] text-red-500/70 absolute left-1 top-[45%] uppercase">Resource Threshold</span>

                <div className="w-full flex items-end justify-between h-full opacity-60">
                  {Array.from({ length: 20 }).map((_, i) => {
                    const activeRatio = currentPopulation / 20;
                    const valueFactor = Math.pow(i / 19, 2) * 80 * (1 + activeRatio * 0.3);
                    const isLimit = valueFactor > 50;
                    return (
                      <div 
                        key={i} 
                        style={{ height: `${Math.min(valueFactor, 100)}%` }} 
                        className={`w-1.5 rounded-t-sm transition-all duration-500 ${
                          isLimit ? "bg-emerald-500/80" : "bg-white/15"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-between text-[9px] text-zinc-500 mt-2">
                <span>00:00 (Solo)</span>
                <span>02:30 (Mid Squeeze)</span>
                <span>05:00+ (Collapse Zone)</span>
              </div>
              
              <div className="grid grid-cols-2 gap-4 mt-3 pt-2.5 border-t border-zinc-900 text-xs">
                <div>
                  <span className="text-zinc-500 block text-[10px]">CURRENT POPULATION SQUEEZE:</span>
                  <span className="text-zinc-200 font-semibold">{currentPopulation} Active Units</span>
                </div>
                <div>
                  <span className="text-zinc-500 block text-[10px]">TIME PASSED:</span>
                  <span className="text-zinc-200 font-semibold">{timeFormatted}</span>
                </div>
              </div>
            </div>

            <div className="text-xs text-zinc-500 border-t border-zinc-800/40 pt-4">
              <span className="font-semibold text-zinc-400">Design Note:</span> Traditional clones are tools. In CROWDED, they are a physical environmental constraint. They use the same rigid-body collision boxes and consume resources from the exact same pool as the player, turning strategic cooperation into total spatial congestion.
            </div>

          </div>
        )}

        {/* TAB 2: CLONE BEHAVIOR */}
        {activeDocSubTab === "clones" && (
          <div className="space-y-6 animate-fadeIn">
            
            <p className="text-xs text-zinc-400">
              Clones are not passive particles; they operate through layered state machines and input history streams to maximize chaotic friction.
            </p>

            <div className="space-y-4">
              {/* Behavior 1 */}
              <div className="p-4 rounded-xl bg-zinc-900/30 border border-zinc-800/40 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-mono font-bold text-indigo-400 uppercase tracking-widest flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse"></span>
                    MIRROR MODE [INPUT BUFFERING]
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500 bg-zinc-950 px-2 py-0.5 rounded">BUFF_SZ: 60f</span>
                </div>
                <p className="text-xs text-zinc-400">
                  Clones tap into the primary player's movement vector, writing the coordinates into an asynchronous queue. Individual clones pull from this queue with custom index latencies ($t - \Delta t$). This creates beautiful, fluid serpentine formations when walking, which can block thin passageways and corners.
                </p>
              </div>

              {/* Behavior 2 */}
              <div className="p-4 rounded-xl bg-zinc-900/30 border border-zinc-800/40 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-mono font-bold text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 bg-amber-500 rounded-full"></span>
                    BEHAVIORAL DRIFT [PERSONALITY NOISE]
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500 bg-zinc-950 px-2 py-0.5 rounded">COEFF: 0.6 - 1.4</span>
                </div>
                <p className="text-xs text-zinc-400">
                  No two copies are identical. Every clone initializes with a permanent <span className="font-mono text-zinc-200">driftFactor</span> that scales its collision radius, movement pace, and steering dampening. Over time, lighter/smaller clones rush ahead to grab resources, and lazier/heavier clones fall behind, splitting your cohesive swarm into distinct sub-crowds.
                </p>
              </div>

              {/* Behavior 3 */}
              <div className="p-4 rounded-xl bg-zinc-900/30 border border-zinc-800/40 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-widest flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping"></span>
                    ROLE EVOLUTION [STEERING ARBITRATOR]
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500 bg-zinc-950 px-2 py-0.5 rounded">STATEMACHINE</span>
                </div>
                <p className="text-xs text-zinc-400">
                  Autonomous agents choose specialized survival sub-routines:
                </p>
                <div className="grid grid-cols-2 gap-2 mt-2 text-[11px] font-mono">
                  <div className="bg-zinc-950/50 p-2 rounded border border-zinc-800/50">
                    <span className="text-emerald-500 font-bold block">🎒 GATHERER:</span>
                    Scans nearest food & steers toward food coordinates.
                  </div>
                  <div className="bg-zinc-950/50 p-2 rounded border border-zinc-800/50">
                    <span className="text-rose-400 font-bold block">🛡️ DEFENDER:</span>
                    Orbits the player, physically blocking lasers & hazard beams.
                  </div>
                  <div className="bg-zinc-950/50 p-2 rounded border border-zinc-800/50">
                    <span className="text-cyan-400 font-bold block">🔭 EXPLORER:</span>
                    Wide-angle brownian noise wander vectors to locate secret nodes.
                  </div>
                  <div className="bg-zinc-950/50 p-2 rounded border border-zinc-800/50">
                    <span className="text-zinc-500 font-bold block">💤 OID/IDLE:</span>
                    Low-energy metabolic state. Drops velocity to zero, becoming obstacles.
                  </div>
                </div>
              </div>
            </div>

          </div>
        )}

        {/* TAB 3: CROWD PHYSICS */}
        {activeDocSubTab === "physics" && (
          <div className="space-y-6 animate-fadeIn">
            
            <p className="text-xs text-zinc-400">
              CROWDED implements a lightweight, high-precision rigid-body impulse engine combined with steering force vectors. 
            </p>

            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-zinc-900/20 border border-zinc-800/50 font-mono text-xs">
                <h4 className="text-zinc-200 font-semibold mb-2 text-[11px] uppercase text-indigo-400">Vector Math & Steering Equation</h4>
                <div className="bg-zinc-950/80 p-3 rounded-md text-zinc-400 space-y-2 border border-zinc-900 leading-relaxed font-mono">
                  <div>
                    <span className="text-zinc-500">// Resultant steering force sum</span>
                    <br />
                    <span className="text-indigo-300">F_steer</span> = ( <span className="text-amber-400">w1</span> * <span className="text-zinc-200">F_seek</span> ) + 
                    ( <span className="text-amber-400">w2</span> * <span className="text-zinc-200">F_avoid</span> ) + 
                    ( <span className="text-amber-400">w3</span> * <span className="text-zinc-200">F_separate</span> )
                  </div>
                  <div>
                    <span className="text-zinc-500">// Separation force prevents over-stacking</span>
                    <br />
                    <span className="text-indigo-300">F_separate</span> = ∑ <span className="text-zinc-200">(P_agent - P_other) / dist²</span>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-zinc-900/30 border border-zinc-800/40 space-y-2">
                <h4 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider font-mono">
                  Spatial Bottlenecks
                </h4>
                <p className="text-xs text-zinc-400">
                  Because bodies possess rigid margins, attempting to squeeze 10+ clones through narrow chokepoints causes a phenomenon known as <span className="text-rose-400 font-semibold">crowd blocking</span>. When a clone blocks a chokepoint, it repels others behind it, establishing a reverse wave propagation that can stall the player's movement and trap them inside incoming laser hazards.
                </p>
              </div>

              {/* Cooperative Puzzles */}
              <div className="p-4 rounded-xl bg-zinc-900/30 border border-zinc-800/40 space-y-2">
                <h4 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider font-mono text-emerald-400">
                  Emergent Gameplay: Pressure Plates
                </h4>
                <p className="text-xs text-zinc-400">
                  Dynamic puzzles require the player to coordinate clones onto separate hexagonal pressure rings. Activating all plates at once triggers a high-density resource field drop. This requires physical movement manipulation: nudge clones manually or use the interactive behavior controls to guide their self-governing vectors.
                </p>
              </div>
            </div>

          </div>
        )}

        {/* TAB 4: TECHNICAL SPEC */}
        {activeDocSubTab === "engineering" && (
          <div className="space-y-6 animate-fadeIn">
            
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-400 uppercase tracking-widest font-mono">
              <Terminal className="w-4 h-4" />
              Developer Architecture & Optimization
            </div>

            <p className="text-xs text-zinc-400">
              Evaluating collisions for $N$ objects typically requires $O(N^2)$ checks, which degrades frames at higher counts ($N \approx 100$). CROWDED guarantees high performance on mobile and desktop through optimized subsystems:
            </p>

            <div className="space-y-3 font-mono text-[11px]">
              
              <div className="p-3 bg-zinc-950 rounded-lg border border-zinc-800/60">
                <span className="text-orange-400 font-bold block mb-1">⚡ SPATIAL GRID PARTITIONING:</span>
                <p className="text-zinc-400 leading-normal">
                  The canvas is sliced into a uniform 2D grid table with cell widths equal to the clone collision diameter. Each agent registers its grid coordinates. Collision searches check only the agent's host cell and adjacent 8 neighbors. Average operations are reduced by <span className="text-emerald-400 font-semibold">92.4%</span>.
                </p>
              </div>

              <div className="p-3 bg-zinc-950 rounded-lg border border-zinc-800/60">
                <span className="text-cyan-400 font-bold block mb-1">🎮 DUAL SIMULATION ENGINE:</span>
                <p className="text-zinc-400 leading-normal">
                  The physics clock is decoupled from the main browser render loop. The movement vectors update at a constant 60Hz inside a deterministic step function, preventing physics "clipping" and high-speed tunnel errors when frame rates fluctuate on high-refresh desktop monitors.
                </p>
              </div>

              <div className="p-3 bg-zinc-950 rounded-lg border border-zinc-800/60">
                <span className="text-purple-400 font-bold block mb-1">📦 STATE BUFFER POOLS:</span>
                <p className="text-zinc-400 leading-normal">
                  No constant creation/deletion of JS memory blocks on clone spawning. The system pre-allocates an array pool of objects and toggle flags on spawn, preventing intermediate garbage collection pauses.
                </p>
              </div>

            </div>

          </div>
        )}

        {/* TAB 5: BEHAVIORAL CURVE */}
        {activeDocSubTab === "psychology" && (
          <div className="space-y-6 animate-fadeIn">
            
            <p className="text-xs text-zinc-400">
              The core mechanism targets the player's psychology, scaling the emotional state as population bounds shift from an asset into an extreme crisis:
            </p>

            {/* Simulated interactive path progression */}
            <div className="relative border-l border-zinc-800 pl-4 ml-2 space-y-5">
              
              {[
                { phase: 1, name: "Curiosity (1 Clone)", text: "Ample open space. Player wanders calmly and tracks resource nodes." },
                { phase: 2, name: "Empowerment (2 - 3 Clones)", text: "Clones collect fast. Automated tasks feel highly satisfying." },
                { phase: 3, name: "Congestion (4 - 7 Clones)", text: "Resource regeneration slows. Friction begins in corridors." },
                { phase: 4, name: "Chaos (8 - 12 Clones)", text: "Laser hazards claim clones. Chain reactions trigger explosions." },
                { phase: 5, name: "Desperation (13 - 18 Clones)", text: "Shared food pool depletes. Extreme visual and kinetic pressure." },
                { phase: 6, name: "Mastery (19+ Clones)", text: "Flow state. Guiding absolute chaos into survival efficiency." }
              ].map((p) => {
                const isSelected = currentPhaseIndex === p.phase;
                return (
                  <div key={p.phase} className="relative">
                    {/* Circle Node indicator on Timeline */}
                    <span className={`absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full border ${
                      isSelected 
                        ? "bg-indigo-400 border-indigo-400 scale-125 shadow-lg shadow-indigo-500/50 outline outline-4 outline-indigo-500/10" 
                        : "bg-zinc-950 border-zinc-700"
                    }`} />
                    
                    <div className={`transition-all duration-300 p-2.5 rounded-md ${
                      isSelected 
                        ? "bg-zinc-900/60 border border-zinc-800 shadow" 
                        : "opacity-40"
                    }`}>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-400 block font-semibold">
                        PHASE 0{p.phase} // {p.name}
                      </span>
                      <p className="text-xs text-zinc-300 mt-1">
                        {p.text}
                      </p>
                    </div>
                  </div>
                );
              })}

            </div>

            <div className="rounded-lg bg-indigo-500/5 border border-indigo-500/20 p-4 text-xs">
              <span className="font-semibold text-indigo-300 block mb-1">Survival Dynamic:</span>
              Your copies are permanent. Since spawning cannot be deactivated, survival forces you to shift from micro-managing individual clones to treating the entire population as a unified fluid system.
            </div>

          </div>
        )}

      </div>

      {/* Footer statistics HUD sync */}
      <div className="p-3 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between text-[11px] font-mono text-zinc-400">
        <div className="flex gap-4">
          <span>SPAWNS: <strong className="text-zinc-200">-{spawnTimerSec}s</strong></span>
          <span>CAPACITY: <strong className="text-zinc-200">MAX_O(N)</strong></span>
        </div>
        <div>
          <span>MODE: <strong className="text-indigo-400 uppercase tracking-widest">{activeMode}</strong></span>
        </div>
      </div>

    </div>
  );
}
