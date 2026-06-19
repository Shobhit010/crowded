/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Agent, Resource, Hazard, PressurePlate, GameMode } from "../types";

/**
 * Spatial partition grid to optimize collision detection from O(N^2) to O(N).
 */
export class SpatialGrid {
  private cellSize: number;
  private grid: Map<string, Agent[]>;

  constructor(cellSize: number = 60) {
    this.cellSize = cellSize;
    this.grid = new Map();
  }

  clear() {
    this.grid.clear();
  }

  getKey(x: number, y: number): string {
    const gx = Math.floor(x / this.cellSize);
    const gy = Math.floor(y / this.cellSize);
    return `${gx},${gy}`;
  }

  insert(agent: Agent) {
    const key = this.getKey(agent.x, agent.y);
    if (!this.grid.has(key)) {
      this.grid.set(key, []);
    }
    this.grid.get(key)!.push(agent);
  }

  getNearby(agent: Agent): Agent[] {
    const nearby: Agent[] = [];
    const gx = Math.floor(agent.x / this.cellSize);
    const gy = Math.floor(agent.y / this.cellSize);

    // Check self and 8 orthogonal/diagonal cells
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const key = `${gx + dx},${gy + dy}`;
        const cell = this.grid.get(key);
        if (cell) {
          for (const other of cell) {
            if (other.id !== agent.id) {
              nearby.push(other);
            }
          }
        }
      }
    }
    return nearby;
  }
}

/**
 * Calculate steering force to seek a target point
 */
export function steerSeek(agent: Agent, tx: number, ty: number, weight: number = 1.0): { x: number; y: number } {
  const dx = tx - agent.x;
  const dy = ty - agent.y;
  const d = Math.hypot(dx, dy);
  if (d === 0) return { x: 0, y: 0 };

  // Desired velocity is straight toward the target at max speed
  const desiredVx = (dx / d) * agent.maxSpeed;
  const desiredVy = (dy / d) * agent.maxSpeed;

  // Steering force = Desired - Current Velocity
  return {
    x: (desiredVx - agent.vx) * weight,
    y: (desiredVy - agent.vy) * weight,
  };
}

/**
 * Steering force to avoid hazards
 */
export function steerFlee(agent: Agent, tx: number, ty: number, panicDistance: number = 150, weight: number = 2.0): { x: number; y: number } {
  const dx = agent.x - tx;
  const dy = agent.y - ty;
  const d = Math.hypot(dx, dy);
  if (d === 0 || d > panicDistance) return { x: 0, y: 0 };

  // Desired velocity is away from target, stronger the closer we are
  const strength = (panicDistance - d) / panicDistance;
  const desiredVx = (dx / d) * agent.maxSpeed * (1.0 + strength);
  const desiredVy = (dy / d) * agent.maxSpeed * (1.0 + strength);

  return {
    x: (desiredVx - agent.vx) * weight,
    y: (desiredVy - agent.vy) * weight,
  };
}

/**
 * Drift wander: adds a brownian noise style walk to autonomous clones
 */
export function steerWander(agent: Agent, angleRef: number, wanderRadius: number = 40, wanderDistance: number = 60, wanderJitter: number = 0.5): { force: { x: number; y: number }; nextAngle: number } {
  const nextAngle = angleRef + (Math.random() - 0.5) * wanderJitter;
  
  // Calculate center of wander circle
  const speed = Math.hypot(agent.vx, agent.vy) || 1;
  const cx = agent.x + (agent.vx / speed) * wanderDistance;
  const cy = agent.y + (agent.vy / speed) * wanderDistance;

  // Target on circle
  const tx = cx + Math.cos(nextAngle) * wanderRadius;
  const ty = cy + Math.sin(nextAngle) * wanderRadius;

  const seekForce = steerSeek(agent, tx, ty, 0.4);
  return { force: seekForce, nextAngle };
}

/**
 * Handle agent collisions with rectangular bounds (with cushion offset)
 */
export function constrainToBounds(
  agent: Agent,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  bounce: number = -0.5
) {
  const r = agent.radius;
  if (agent.x - r < minX) {
    agent.x = minX + r;
    agent.vx *= bounce;
  } else if (agent.x + r > maxX) {
    agent.x = maxX - r;
    agent.vx *= bounce;
  }

  if (agent.y - r < minY) {
    agent.y = minY + r;
    agent.vy *= bounce;
  } else if (agent.y + r > maxY) {
    agent.y = maxY - r;
    agent.vy *= bounce;
  }
}

/**
 * Perform elastic collision resolution between adjacent agents
 */
export function resolveAgentCollisions(agents: Agent[], grid: SpatialGrid) {
  // Re-populate the spatial partition grid
  grid.clear();
  for (const a of agents) {
    if (!a.isDead) {
      grid.insert(a);
    }
  }

  // Double resolving loops for increased accuracy
  for (let pass = 0; pass < 2; pass++) {
    for (const a1 of agents) {
      if (a1.isDead) continue;
      const nearby = grid.getNearby(a1);

      for (const a2 of nearby) {
        if (a2.isDead) continue;

        const dx = a2.x - a1.x;
        const dy = a2.y - a1.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a1.radius + a2.radius;

        if (dist < minDist) {
          const overlap = minDist - dist;
          const nx = dx / (dist || 1);
          const ny = dy / (dist || 1);

          // Displace them equally/proportionately (pushes them apart)
          // Adjust weights: player has slightly more inertia or push multiplier
          const totalMass = (a1.radius * a1.radius) + (a2.radius * a2.radius);
          const m1 = (a2.radius * a2.radius) / totalMass; // ratio of push
          const m2 = 1 - m1;

          // Shift positions
          a1.x -= nx * overlap * m1;
          a1.y -= ny * overlap * m1;
          a2.x += nx * overlap * m2;
          a2.y += ny * overlap * m2;

          // Relative velocity along normal
          const rvx = a2.vx - a1.vx;
          const rvy = a2.vy - a1.vy;
          const velAlongNormal = rvx * nx + rvy * ny;

          if (velAlongNormal < 0) {
            // Impulse scalar (elastic collision bounce)
            const restitution = 0.3;
            let impulse = -(1 + restitution) * velAlongNormal;
            impulse /= 2; // split impulse equally

            a1.vx -= nx * impulse;
            a1.vy -= ny * impulse;
            a2.vx += nx * impulse;
            a2.vy += ny * impulse;
          }
        }
      }
    }
  }
}

/**
 * Spawn a new cloned agent in the arena
 */
export function spawnClone(player: Agent, count: number, mode: GameMode, behaviorType: string): Agent {
  const angle = Math.random() * Math.PI * 2;
  const dist = 60 + Math.random() * 40; // Spawn near but with drift
  const cx = player.x + Math.cos(angle) * dist;
  const cy = player.y + Math.sin(angle) * dist;

  const driftFactor = 0.6 + Math.random() * 0.8; // personality variation
  const roles: ("explorer" | "gatherer" | "opportunist" | "defender" | "idle")[] = [
    "explorer",
    "gatherer",
    "opportunist",
    "defender",
    "idle"
  ];
  const chosenRole = roles[Math.floor(Math.random() * roles.length)];
  const hueValue = Math.floor(Math.random() * 360);

  // Standard behaviour logic based on UI input settings
  let behaviorSelect = behaviorType;
  if (behaviorType === "mixed") {
    const modes: ("mirror" | "autonomous" | "drift" | "role")[] = ["mirror", "autonomous", "drift", "role"];
    behaviorSelect = modes[Math.floor(Math.random() * modes.length)];
  }

  // Set individual label/tag
  const label = `CL-${100 + count}`;

  return {
    id: `clone_${count}_${Date.now()}`,
    x: cx,
    y: cy,
    vx: (Math.random() - 0.5) * 2,
    vy: (Math.random() - 0.5) * 2,
    radius: Math.round(11 + (driftFactor * 3)), // slight size variance
    color: "", // dynamic based on role/accessibility settings
    type: "clone",
    behavior: behaviorSelect as any,
    role: chosenRole,
    energy: 100,
    speed: 0,
    maxSpeed: Math.round((2.5 + (1 - driftFactor) * 1.5) * 10) / 10, // lighter is faster
    historyInputs: [],
    driftFactor,
    hue: hueValue,
    label,
    isDead: false,
    score: 0
  };
}

/**
 * Detemines the current psychological phase based on time and population size.
 */
export function getPsychologicalPhase(activeCount: number, elapsedSec: number): { title: string; subtitle: string; description: string; indicator: number } {
  if (activeCount <= 1) {
    return {
      title: "Phase 1: Curiosity",
      subtitle: "The Serene Sandbox",
      description: "You explore the clean environment. Food is abundant, and space is vast. You are completely in control.",
      indicator: 1,
    };
  } else if (activeCount <= 3 && elapsedSec < 90) {
    return {
      title: "Phase 2: Empowerment",
      subtitle: "The Force Multiplier",
      description: "Duplicates begin to help you collect and complete challenges. You feel powerful. Mutual support feels simple.",
      indicator: 2,
    };
  } else if (activeCount <= 7) {
    return {
      title: "Phase 3: Congestion",
      subtitle: "The Invisible Squeeze",
      description: "Bottlenecks form in pathways. Resource regeneration slows down. Food must be budgeted. You must coordinate movement.",
      indicator: 3,
    };
  } else if (activeCount <= 12) {
    return {
      title: "Phase 4: Chaos",
      subtitle: "Collective Friction",
      description: "Pushing and crowding impact precision. Clones collide with hazards. One mistake initiates a painful chain reaction.",
      indicator: 4,
    };
  } else if (activeCount <= 18) {
    return {
      title: "Phase 5: Desperation",
      subtitle: "The Survival Equation",
      description: "Space becomes highly scarce. Clones deplete energy reserves faster than resources regenerate. Every second is a crisis.",
      indicator: 5,
    };
  } else {
    return {
      title: "Phase 6: Mastery",
      subtitle: "The Harmonized Mass",
      description: "You anticipate crowd waves, guide clones like a fluid current, and utilize spatial density to conquer absolute limits.",
      indicator: 6,
    };
  }
}
