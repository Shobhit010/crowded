/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type GameMode = "standard" | "hivemind" | "individuality" | "collapse" | "lastselfstanding";

export type CloneBehavior = "mirror" | "autonomous" | "drift" | "role";

export type CloneRole = "explorer" | "gatherer" | "opportunist" | "defender" | "idle";

export interface Position {
  x: number;
  y: number;
}

export interface Velocity {
  fx: number;
  fy: number;
}

export interface Agent {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  type: "player" | "clone";
  behavior: CloneBehavior;
  role: CloneRole;
  energy: number; // 0 to 100
  speed: number;
  maxSpeed: number;
  historyInputs: { x: number; y: number; time: number }[]; // for mirror mode lag
  driftFactor: number; // personality drift
  hue: number;
  label: string;
  isDead: boolean;
  score: number;
}

export interface Resource {
  id: string;
  x: number;
  y: number;
  radius: number;
  energyValue: number;
  pulsePhase: number;
  isConsumed: boolean;
}

export interface Hazard {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  type: "beam" | "toxic" | "orbit";
  damage: number;
}

export interface PressurePlate {
  id: string;
  x: number;
  y: number;
  radius: number;
  isActive: boolean;
  color: string;
}

export interface GameSettings {
  spawnIntervalSec: number; // default 30
  maxCap: number; // population cap
  resourceSpawnRate: number; // scale
  hazardDifficulty: number; // 0 to 5
  soundEnabled: boolean;
  heatmapEnabled: boolean;
  cloneBaseColor: string;
}

export interface GameStats {
  population: number;
  timeElapsed: number; // in sec
  survivalTime: string;
  maxPopulation: number;
  resourcesCollected: number;
  phase: string;
  survivalStatus: "STABLE" | "WARNING" | "CRITICAL" | "COLLAPSED";
  fps: number;
  spawnTimeRemaining: number;
  metabolicHealth: number;
}
