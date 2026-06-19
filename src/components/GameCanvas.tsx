/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect, useState } from "react";
import { 
  Play, 
  RotateCcw, 
  Plus, 
  Volume2, 
  VolumeX, 
  Flame, 
  Sliders, 
  Activity, 
  Sparkles, 
  Compass, 
  Users, 
  Zap,
  Info 
} from "lucide-react";
import { GameMode, CloneBehavior, CloneRole, Agent, Resource, Hazard, PressurePlate, GameSettings, GameStats } from "../types";
import { SpatialGrid, resolveAgentCollisions, constrainToBounds, spawnClone, getPsychologicalPhase, steerSeek, steerFlee, steerWander } from "../utils/simulation";
import { audio } from "../utils/audio";

interface GameCanvasProps {
  onStatsUpdate: (stats: GameStats) => void;
  activeMode: GameMode;
  onModeChange: (mode: GameMode) => void;
  activeBehavior: CloneBehavior | "mixed";
  onBehaviorChange: (behavior: CloneBehavior | "mixed") => void;
  settings: GameSettings;
  onSettingsChange: (settings: GameSettings) => void;
  onPhaseUpdate: (phaseIndex: number) => void;
  onLogTrigger?: (message: string) => void;
}

export default function GameCanvas({
  onStatsUpdate,
  activeMode,
  onModeChange,
  activeBehavior,
  onBehaviorChange,
  settings,
  onSettingsChange,
  onPhaseUpdate,
  onLogTrigger
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Core Game State
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [globalFoodReserves, setGlobalFoodReserves] = useState<number>(80); // 0 to 100
  const [currentScore, setCurrentScore] = useState<number>(0);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [timeRemainingForSpawn, setTimeRemainingForSpawn] = useState<number>(30);
  const [spawnInterval, setSpawnInterval] = useState<number>(30); // 30 sec

  // UI helpers
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [showSettingsDrawer, setShowSettingsDrawer] = useState<boolean>(false);
  const [waveAlert, setWaveAlert] = useState<string | null>(null);

  // Refs for animation loops, inputs & particles
  const requestRef = useRef<number | null>(null);
  const prevTimeRef = useRef<number | null>(null);
  const lastSpawnTimeRef = useRef<number>(0);
  const elapsedSecRef = useRef<number>(0);
  const scoreRef = useRef<number>(0);
  const mouseRef = useRef<{ x: number; y: number; isDown: boolean; attractionActive: boolean }>({ x: 0, y: 0, isDown: false, attractionActive: false });
  const keysRef = useRef<{ [key: string]: boolean }>({});
  
  // Game Entities Refs
  const playerRef = useRef<Agent | null>(null);
  const clonesRef = useRef<Agent[]>([]);
  const resourcesRef = useRef<Resource[]>([]);
  const hazardsRef = useRef<Hazard[]>([]);
  const platesRef = useRef<PressurePlate[]>([]);
  const particlesRef = useRef<{ x: number; y: number; vx: number; vy: number; radius: number; color: string; alpha: number; life: number }[]>([]);
  
  // Grid helper
  const spatialGridRef = useRef<SpatialGrid>(new SpatialGrid(50));

  // Particle explosion helper
  const createExplosion = (x: number, y: number, color: string, count: number = 8) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 3;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 1.5 + Math.random() * 2,
        color,
        alpha: 1,
        life: 30 + Math.random() * 20
      });
    }
  };

  // Keyboard controls key bindings
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent browser scrolling on space/arrows
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
      }
      keysRef.current[e.code] = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // Set initial game states
  const initGame = () => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    
    // Set Dimensions based on container boundingrect
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;

    // Player position starts in dead center
    playerRef.current = {
      id: "player_primary",
      x: rect.width / 2,
      y: rect.height / 2,
      vx: 0,
      vy: 0,
      radius: 14,
      color: "#ffffff",
      type: "player",
      behavior: "mirror", // not relevant for player
      role: "explorer",
      energy: 100,
      speed: 0,
      maxSpeed: 3.5,
      historyInputs: [],
      driftFactor: 1,
      hue: 0,
      label: "PRIMARY",
      isDead: false,
      score: 0
    };

    // Spawn 8 resource nodes immediately
    const tempResources: Resource[] = [];
    for (let i = 0; i < 8; i++) {
      tempResources.push({
        id: `node_${i}_${Date.now()}`,
        x: 40 + Math.random() * (rect.width - 80),
        y: 40 + Math.random() * (rect.height - 80),
        radius: 6,
        energyValue: 20,
        pulsePhase: Math.random() * 10,
        isConsumed: false
      });
    }
    resourcesRef.current = tempResources;

    // Spawn 2 moving Hazards (glowing hazard orbit beacons or lasers)
    const tempHazards: Hazard[] = [
      {
        id: `hazard_l1`,
        x: 80,
        y: 80,
        vx: 1.5,
        vy: 1,
        radius: 20,
        type: "beam",
        damage: 0.8
      },
      {
        id: `hazard_l2`,
        x: rect.width - 80,
        y: rect.height - 80,
        vx: -1,
        vy: 1.8,
        radius: 25,
        type: "toxic",
        damage: 0.6
      }
    ];
    hazardsRef.current = tempHazards;

    // Spawn 3 Pressure Plates for Puzzle challenges
    const padding = 100;
    const tempPlates: PressurePlate[] = [
      { id: "plate_1", x: padding, y: rect.height / 2, radius: 24, isActive: false, color: "#a855f7" },
      { id: "plate_2", x: rect.width - padding, y: rect.height / 2, radius: 24, isActive: false, color: "#ec4899" },
      { id: "plate_3", x: rect.width / 2, y: rect.height - padding, radius: 24, isActive: false, color: "#3b82f6" }
    ];
    platesRef.current = tempPlates;

    // Reset Clones and scores
    clonesRef.current = [];
    particlesRef.current = [];
    setGlobalFoodReserves(90);
    setCurrentScore(0);
    scoreRef.current = 0;
    elapsedSecRef.current = 0;
    lastSpawnTimeRef.current = 0;
    setTimeRemainingForSpawn(spawnInterval);
    setGameOver(false);

    audio.updateAmbientIntensity(0);
  };

  // Run initial sizing and load
  useEffect(() => {
    initGame();
  }, [spawnInterval]);

  // Handle Resize smoothly
  useEffect(() => {
    const handleResize = () => {
      initGame();
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Trigger manual clone spawn for sandbox presentation purposes
  const handleManualSpawn = () => {
    if (!playerRef.current || gameOver) return;
    const count = clonesRef.current.length + 1;
    const clone = spawnClone(playerRef.current, count, activeMode, activeBehavior);
    clonesRef.current.push(clone);
    audio.playSpawnSound();
    createExplosion(clone.x, clone.y, "#6366f1", 12);
    triggerAlert("SELF MULTIPLICATION STAGE EXTENDED");
  };

  // Simple clean message alert overlay
  const triggerAlert = (msg: string) => {
    setWaveAlert(msg);
    onLogTrigger?.(msg);
    setTimeout(() => {
      setWaveAlert(null);
    }, 2800);
  };

  // Master Sound Toggle
  const handleSoundToggle = () => {
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    audio.toggle(!nextMute);
  };

  // Main Loop logic function
  const gameStep = (timestamp: number) => {
    if (!isPlaying || gameOver) {
      prevTimeRef.current = timestamp;
      requestRef.current = requestAnimationFrame(gameStep);
      return;
    }

    if (!prevTimeRef.current) prevTimeRef.current = timestamp;
    const deltaMs = timestamp - prevTimeRef.current;
    prevTimeRef.current = timestamp;

    const ctx = canvasRef.current?.getContext("2d");
    const canvas = canvasRef.current;
    if (!ctx || !canvas || !playerRef.current) {
      requestRef.current = requestAnimationFrame(gameStep);
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Track survival session time
    elapsedSecRef.current += deltaMs / 1000;
    const elapsedSeconds = elapsedSecRef.current;
    
    // Spawn Timer (Ticks down 30s)
    const timePassedSinceLastSpawn = elapsedSeconds - lastSpawnTimeRef.current;
    const remaining = Math.max(0, Math.ceil(spawnInterval - timePassedSinceLastSpawn));
    setTimeRemainingForSpawn(remaining);

    if (timePassedSinceLastSpawn >= spawnInterval) {
      // Spawn new clone!
      const count = clonesRef.current.length + 1;
      const clone = spawnClone(playerRef.current, count, activeMode, activeBehavior);
      clonesRef.current.push(clone);
      lastSpawnTimeRef.current = elapsedSeconds;
      
      // Sound and visual pop
      audio.playSpawnSound();
      createExplosion(clone.x, clone.y, "#818cf8", 15);
      triggerAlert(`NEW SELF RECOGNIZED: ${clone.label}`);
    }

    const player = playerRef.current;
    const allActiveUnits = [player, ...clonesRef.current.filter((c) => !c.isDead)];
    
    const minutes = Math.floor(elapsedSeconds / 60);
    const seconds = Math.floor(elapsedSeconds % 60);
    const timeFormatted = `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;

    // 1. UPDATE PLAYER MOVEMENT
    let pushX = 0;
    let pushY = 0;

    if (keysRef.current["KeyW"] || keysRef.current["ArrowUp"]) pushY -= 1;
    if (keysRef.current["KeyS"] || keysRef.current["ArrowDown"]) pushY += 1;
    if (keysRef.current["KeyA"] || keysRef.current["ArrowLeft"]) pushX -= 1;
    if (keysRef.current["KeyD"] || keysRef.current["ArrowRight"]) pushX += 1;

    // Apply speed vector normalized
    let len = Math.hypot(pushX, pushY);
    if (len > 0) {
      player.vx += (pushX / len) * 0.45;
      player.vy += (pushY / len) * 0.45;
    }

    // Direct drag selection (Attractor field) values
    let touchAttractionActive = mouseRef.current.attractionActive || mouseRef.current.isDown;
    let attractX = mouseRef.current.x;
    let attractY = mouseRef.current.y;

    // Friction dumper
    player.vx *= 0.82;
    player.vy *= 0.82;

    player.x += player.vx;
    player.y += player.vy;

    // Constrain player bounds
    const boundsMargin = activeMode === "collapse" 
      ? Math.max(40, 200 - Math.floor(elapsedSeconds * 0.35)) // Shrink map boundary
      : 0;

    const minX = boundsMargin;
    const minY = boundsMargin;
    const maxX = rect.width - boundsMargin;
    const maxY = rect.height - boundsMargin;

    const playerBounce = activeMode === "lastselfstanding" ? -0.8 : -0.3;
    const playerRadius = player.radius;
    if (player.x - playerRadius < minX) {
      player.x = minX + playerRadius;
      player.vx *= playerBounce;
    } else if (player.x + playerRadius > maxX) {
      player.x = maxX - playerRadius;
      player.vx *= playerBounce;
    }
    if (player.y - playerRadius < minY) {
      player.y = minY + playerRadius;
      player.vy *= playerBounce;
    } else if (player.y + playerRadius > maxY) {
      player.y = maxY - playerRadius;
      player.vy *= playerBounce;
    }

    // Buffer position input hist for Mirror Clones
    player.historyInputs.push({ x: player.x, y: player.y, time: elapsedSeconds });
    if (player.historyInputs.length > 500) {
      player.historyInputs.shift();
    }

    // 2. UPDATE CLONES MOVEMENT & AI STEERING
    clonesRef.current.forEach((clone, idx) => {
      if (clone.isDead) return;

      // Behavior Logic splits
      let activeBehav = clone.behavior;
      if (activeMode === "hivemind") {
        activeBehav = "mirror";
      } else if (activeMode === "individuality") {
        activeBehav = "drift";
      } else if (activeMode === "lastselfstanding") {
        // Clones fight for resource and avoid toxic pockets
        activeBehav = "autonomous";
      }

      if (activeBehav === "mirror") {
        // Trace back in player vector history queue
        const lagOffsetFrames = (idx + 1) * 35; // staggered spacing latency
        const targetInd = Math.max(0, player.historyInputs.length - lagOffsetFrames - 1);
        const histPos = player.historyInputs[targetInd];
        if (histPos) {
          // Smoothly flow towards the history point
          const seekForce = steerSeek(clone, histPos.x, histPos.y, 1.2);
          clone.vx += seekForce.x * 0.08;
          clone.vy += seekForce.y * 0.08;
        }
      } else if (activeBehav === "drift" || activeBehav === "autonomous" || activeBehav === "role") {
        
        let seekForce = { x: 0, y: 0 };
        let fleeForce = { x: 0, y: 0 };
        let separationForce = { x: 0, y: 0 };

        // 2A. AVOID HAZARDS (Flee)
        hazardsRef.current.forEach((h) => {
          const force = steerFlee(clone, h.x, h.y, 140, 2.2);
          fleeForce.x += force.x;
          fleeForce.y += force.y;
        });

        // 2B. SEEK NEAREST FOOD OR PLAYER OR TARGET
        if (touchAttractionActive) {
          // Directive magnet/vortex pulls all clones!
          const magForce = steerSeek(clone, attractX, attractY, 1.8);
          seekForce.x += magForce.x;
          seekForce.y += magForce.y;
        } else if (activeBehav === "role") {
          // Role Specialization
          if (clone.role === "gatherer") {
            // Find nearest alive resource
            let nearestR: Resource | null = null;
            let minDist = Infinity;
            resourcesRef.current.forEach((r) => {
              if (r.isConsumed) return;
              const d = Math.hypot(r.x - clone.x, r.y - clone.y);
              if (d < minDist) {
                minDist = d;
                nearestR = r;
              }
            });
            if (nearestR) {
              const sf = steerSeek(clone, (nearestR as Resource).x, (nearestR as Resource).y, 1.5);
              seekForce.x += sf.x;
              seekForce.y += sf.y;
            }
          } else if (clone.role === "defender") {
            // Stay within orbit buffer of player, blocking orbital hazards
            const orbitOffsetR = 60;
            const orbitAngle = (elapsedSeconds * 1.5) + (idx * (Math.PI / 3));
            const ox = player.x + Math.cos(orbitAngle) * orbitOffsetR;
            const oy = player.y + Math.sin(orbitAngle) * orbitOffsetR;
            const sf = steerSeek(clone, ox, oy, 1.4);
            seekForce.x += sf.x * 1.2;
            seekForce.y += sf.y * 1.2;
          } else if (clone.role === "explorer") {
            // Brownian wandering searching outer edges
            const wander = steerWander(clone, clone.hue * (Math.PI / 180), 40, 60, 0.4);
            seekForce.x += wander.force.x;
            seekForce.y += wander.force.y;
            clone.hue = wander.nextAngle * (180 / Math.PI);
          } else {
            // Opportunist or Idle: Wander slowly, wait near pressure plates
            let targetPlate = platesRef.current[idx % platesRef.current.length];
            if (targetPlate && !targetPlate.isActive) {
              const sf = steerSeek(clone, targetPlate.x, targetPlate.y, 0.8);
              seekForce.x += sf.x;
              seekForce.y += sf.y;
            } else {
              clone.vx *= 0.5; // lazy drag
              clone.vy *= 0.5;
            }
          }
        } else {
          // Default Autonomous Search and find closest resource
          let nearestR: Resource | null = null;
          let minDist = Infinity;
          resourcesRef.current.forEach((r) => {
            if (r.isConsumed) return;
            const d = Math.hypot(r.x - clone.x, r.y - clone.y);
            if (d < minDist) {
              minDist = d;
              nearestR = r;
            }
          });
          if (nearestR) {
            const sf = steerSeek(clone, (nearestR as Resource).x, (nearestR as Resource).y, 1.0);
            seekForce.x += sf.x;
            seekForce.y += sf.y;
          } else {
            // Simple wander
            const wander = steerWander(clone, clone.hue * (Math.PI / 180), 30, 50, 0.5);
            seekForce.x += wander.force.x * 0.5;
            seekForce.y += wander.force.y * 0.5;
            clone.hue = wander.nextAngle * (180 / Math.PI);
          }
        }

        // Apply Forces (Scaling with drift factor for personality variations!)
        const noiseFactor = clone.driftFactor; // multiplier
        clone.vx += (seekForce.x + fleeForce.x) * 0.04 * noiseFactor;
        clone.vy += (seekForce.y + fleeForce.y) * 0.04 * noiseFactor;
      }

      // Physics integration step
      clone.vx *= 0.88;
      clone.vy *= 0.88;
      clone.x += clone.vx;
      clone.y += clone.vy;

      // Map bounds restraint
      const cloneColBounce = activeMode === "lastselfstanding" ? -0.8 : -0.2;
      const r = clone.radius;
      if (clone.x - r < minX) {
        clone.x = minX + r;
        clone.vx *= cloneColBounce;
      } else if (clone.x + r > maxX) {
        clone.x = maxX - r;
        clone.vx *= cloneColBounce;
      }
      if (clone.y - r < minY) {
        clone.y = minY + r;
        clone.vy *= cloneColBounce;
      } else if (clone.y + r > maxY) {
        clone.y = maxY - r;
        clone.vy *= cloneColBounce;
      }
    });

    // 3. COLLISION RESOLUTION (Spatial Grid partitioned)
    const aliveAgents = [player, ...clonesRef.current.filter((c) => !c.isDead)];
    resolveAgentCollisions(aliveAgents, spatialGridRef.current);

    // 4. RESOURCE NODES COLLECTION TRIGGER
    const resourceRegenChance = 0.007 * settings.resourceSpawnRate;
    
    // Spawn more energy nodes over limit
    if (resourcesRef.current.filter((r) => !r.isConsumed).length < 15 && Math.random() < resourceRegenChance) {
      resourcesRef.current.push({
        id: `node_${Date.now()}_${Math.random()}`,
        x: minX + 25 + Math.random() * (maxX - minX - 50),
        y: minY + 25 + Math.random() * (maxY - minY - 50),
        radius: 6,
        energyValue: 25,
        pulsePhase: Math.random() * 5,
        isConsumed: false
      });
    }

    resourcesRef.current.forEach((r) => {
      if (r.isConsumed) return;
      
      // Update pulse animation index
      r.pulsePhase += 0.06;

      // Hit test player
      const dPlayer = Math.hypot(r.x - player.x, r.y - player.y);
      if (dPlayer < player.radius + r.radius) {
        r.isConsumed = true;
        setGlobalFoodReserves((prev) => Math.min(100, prev + 12));
        scoreRef.current += 100;
        setCurrentScore(scoreRef.current);
        createExplosion(r.x, r.y, "rgba(52, 211, 153, 0.8)", 8);
        audio.playCollectSound();
        return;
      }

      // Hit test clones
      clonesRef.current.forEach((c) => {
        if (c.isDead || r.isConsumed) return;
        const dClone = Math.hypot(r.x - c.x, r.y - c.y);
        if (dClone < c.radius + r.radius) {
          r.isConsumed = true;
          setGlobalFoodReserves((prev) => Math.min(100, prev + 12)); // replenish metabolics
          scoreRef.current += 100;
          setCurrentScore(scoreRef.current);
          createExplosion(r.x, r.y, "rgba(52, 211, 153, 0.7)", 6);
          audio.playCollectSound();
        }
      });
    });

    // Remove consumed resources
    resourcesRef.current = resourcesRef.current.filter((r) => !r.isConsumed);

    // 5. MOVING ENVIRONMENT HAZARDS OR SECURITY BEAMS
    hazardsRef.current.forEach((h) => {
      h.x += h.vx * (1 + settings.hazardDifficulty * 0.15);
      h.y += h.vy * (1 + settings.hazardDifficulty * 0.15);

      // Bounce off walls
      if (h.x - h.radius < minX || h.x + h.radius > maxX) {
        h.vx *= -1;
      }
      if (h.y - h.radius < minY || h.y + h.radius > maxY) {
        h.vy *= -1;
      }

      // Hit test Player
      const distP = Math.hypot(h.x - player.x, h.y - player.y);
      if (distP < h.radius + player.radius) {
        setGlobalFoodReserves((prev) => Math.max(0, prev - h.damage * 0.4));
        createExplosion(player.x, player.y, "#f43f5e", 2);
        if (Math.random() < 0.1) audio.playHitSound();
      }

      // Hit test Clones
      clonesRef.current.forEach((c) => {
        if (c.isDead) return;
        const distC = Math.hypot(h.x - c.x, h.y - c.y);
        if (distC < h.radius + c.radius) {
          c.energy = Math.max(0, c.energy - h.damage * 2.5);
          createExplosion(c.x, c.y, "#f59e0b", 2);
          if (c.energy <= 0) {
            c.isDead = true;
            createExplosion(c.x, c.y, "#ef4444", 25);
            setGlobalFoodReserves((prev) => Math.max(0, prev - 15)); // severe metabolic hit!
            audio.playHitSound();
            triggerAlert(`CRITICAL: CLONE COLLAPSED (${c.label})`);
          }
        }
      });
    });

    // 6. COOPERATIVE PUZZLES (Pressure Plates)
    let activePlatesCount = 0;
    platesRef.current.forEach((plate) => {
      // Is anyone standing on it?
      let standing = false;
      for (const unit of allActiveUnits) {
        const d = Math.hypot(unit.x - plate.x, unit.y - plate.y);
        if (d < plate.radius + unit.radius - 2) {
          standing = true;
          break;
        }
      }
      const prevActive = plate.isActive;
      plate.isActive = standing;
      if (standing) {
        activePlatesCount++;
      }

      if (standing && !prevActive && !isMuted) {
        audio.playCollectSound();
      }
    });

    // If all plates occupied, spawn a massive enzyme fuel node cluster in center!
    if (activePlatesCount === platesRef.current.length) {
      audio.playPuzzleSolvedSound();
      triggerAlert("COOPERATIVE VECTOR OVERLOAD // MASSIVE DROP");
      for (let k = 0; k < 6; k++) {
        resourcesRef.current.push({
          id: `supernode_${k}_${Date.now()}`,
          x: rect.width / 2 + (Math.random() - 0.5) * 120,
          y: rect.height / 2 + (Math.random() - 0.5) * 120,
          radius: 9,
          energyValue: 40,
          pulsePhase: Math.random() * 5,
          isConsumed: false
        });
      }
      // Deactivate plates temporarily by shifting position briefly to keep game balance
      platesRef.current.forEach((p) => {
        p.isActive = false;
        p.x = minX + 50 + Math.random() * (maxX - minX - 100);
        p.y = minY + 50 + Math.random() * (maxY - minY - 100);
      });
    }

    // 7. PUBLIC METABOLIC DRAG (Survival limits)
    // For every active clone, drain global reserves slightly over time
    const aliveCount = clonesRef.current.filter((c) => !c.isDead).length;
    let baselineDrain = 0.02; // constant drag
    let densityDrag = aliveCount * 0.082; // exponential survival push!
    
    // Last Self Standing Mode scales depletion differently
    if (activeMode === "lastselfstanding") {
      densityDrag = aliveCount * 0.02; // slower drain so clones can fight!
    }

    setGlobalFoodReserves((prev) => {
      const nextVal = prev - (baselineDrain + densityDrag) * (deltaMs / 100);
      if (nextVal <= 0) {
        // Starvation and game over!
        setGameOver(true);
        setIsPlaying(false);
        triggerAlert("POPULATION CRISIS // EXTINCTION LEVEL EVENT");
      }
      return Math.max(0, nextVal);
    });

    // 8. RENDER SCREEN VISUALS
    // Clean black base
    ctx.fillStyle = "#09090b";
    ctx.fillRect(0, 0, rect.width, rect.height);

    // Grid System lines
    ctx.strokeStyle = "rgba(39, 39, 42, 0.3)";
    ctx.lineWidth = 1;
    const gridSpacing = 40;
    for (let x = 0; x < rect.width; x += gridSpacing) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, rect.height);
      ctx.stroke();
    }
    for (let y = 0; y < rect.height; y += gridSpacing) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(rect.width, y);
      ctx.stroke();
    }

    // Infrared Density Heatmap overlay
    if (showHeatmap) {
      ctx.fillStyle = "rgba(224, 86, 36, 0.07)";
      // Compute density on grid cells
      const hspacing = 45;
      for (let gx = 0; gx < rect.width; gx += hspacing) {
        for (let gy = 0; gy < rect.height; gy += hspacing) {
          // Count players/clones in cell range
          let density = 0;
          allActiveUnits.forEach((u) => {
            if (u.x >= gx && u.x < gx + hspacing && u.y >= gy && u.y < gy + hspacing) {
              density++;
            }
          });
          if (density > 0) {
            // Hot amber gradient glow
            const alpha = Math.min(density * 0.09, 0.45);
            ctx.fillStyle = `rgba(239, 68, 68, ${alpha})`;
            ctx.fillRect(gx + 1, gy + 1, hspacing - 2, hspacing - 2);

            if (density >= 3) {
              ctx.strokeStyle = "rgba(239, 68, 68, 0.3)";
              ctx.lineWidth = 1.5;
              ctx.strokeRect(gx + 2, gy + 2, hspacing - 4, hspacing - 4);
              ctx.fillStyle = "rgba(239, 68, 68, 0.8)";
              ctx.font = "8px monospace";
              ctx.fillText(`WARN_CRD_x${density}`, gx + 5, gy + hspacing - 5);
            }
          }
        }
      }
    }

    // Shrinking Walls Border (Collapse indicator)
    if (activeMode === "collapse" || boundsMargin > 0) {
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(minX, minY, maxX - minX, maxY - minY);
      ctx.setLineDash([]);
      
      ctx.fillStyle = "rgba(239,68,68,0.06)";
      // Top curtain
      ctx.fillRect(0, 0, rect.width, minY);
      // Bottom curtain
      ctx.fillRect(0, maxY, rect.width, rect.height - maxY);
      // Left curtain
      ctx.fillRect(0, minY, minX, maxY - minY);
      // Right curtain
      ctx.fillRect(maxX, minY, rect.width - maxX, maxY - minY);

      ctx.fillStyle = "rgba(239, 68, 68, 0.8)";
      ctx.font = "10px monospace";
      ctx.fillText("COLLAPSE ZONE INTRUSION ACTIVE", minX + 15, minY + 18);
    }

    // Render pressure plates
    platesRef.current.forEach((plate) => {
      // Glow rings
      ctx.beginPath();
      ctx.arc(plate.x, plate.y, plate.radius, 0, Math.PI * 2);
      ctx.strokeStyle = plate.isActive ? "#10b981" : plate.color;
      ctx.lineWidth = plate.isActive ? 4.5 : 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(plate.x, plate.y, plate.radius - 6, 0, Math.PI * 2);
      ctx.fillStyle = plate.isActive ? "rgba(16, 185, 129, 0.2)" : "rgba(255,255,255,0.03)";
      ctx.fill();

      // Label text
      ctx.fillStyle = plate.isActive ? "#10b981" : "#a1a1aa";
      ctx.font = "8px monospace";
      ctx.textAlign = "center";
      ctx.fillText(plate.isActive ? "CAPTURED" : "COOP_LOCK", plate.x, plate.y + 3);
    });

    // Render resources (Green glowing enzyme cores)
    resourcesRef.current.forEach((r) => {
      const pulseSize = r.radius + Math.sin(r.pulsePhase) * 1.5;
      const glowGrad = ctx.createRadialGradient(r.x, r.y, 1, r.x, r.y, pulseSize * 2.5);
      glowGrad.addColorStop(0, "rgba(52, 211, 153, 0.9)");
      glowGrad.addColorStop(0.5, "rgba(16, 185, 129, 0.4)");
      glowGrad.addColorStop(1, "rgba(16, 185, 129, 0)");

      ctx.beginPath();
      ctx.arc(r.x, r.y, pulseSize * 2.5, 0, Math.PI * 2);
      ctx.fillStyle = glowGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(r.x, r.y, pulseSize, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    });

    // Render moving Hazards (Security laser sweeps / cloud halos)
    hazardsRef.current.forEach((h) => {
      // Soft threat perimeter ring
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius * 1.8, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(244, 63, 94, 0.15)";
      ctx.stroke();

      // Pulsing central energy sphere
      const radG = ctx.createRadialGradient(h.x, h.y, h.radius * 0.2, h.x, h.y, h.radius);
      radG.addColorStop(0, h.type === "toxic" ? "#eab308" : "#f43f5e");
      radG.addColorStop(0.5, "rgba(244, 63, 94, 0.35)");
      radG.addColorStop(1, "rgba(244, 63, 94, 0)");

      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fillStyle = radG;
      ctx.fill();

      // Core nucleus
      ctx.beginPath();
      ctx.arc(h.x, h.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();

      ctx.fillStyle = "#f43f5e";
      ctx.font = "8px monospace";
      ctx.textAlign = "center";
      ctx.fillText(h.type === "toxic" ? "HAZ_GAS" : "SEC_BEAM", h.x, h.y - h.radius - 4);
    });

    // Render Drag Attractor Ring
    if (touchAttractionActive) {
      ctx.beginPath();
      ctx.arc(attractX, attractY, 35, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(99, 102, 241, 0.5)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 2]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "rgba(99, 102, 241, 0.1)";
      ctx.beginPath();
      ctx.arc(attractX, attractY, 35, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = "8px monospace";
      ctx.fillStyle = "#818cf8";
      ctx.fillText("ATTRACT MAGNETIC VORTEX", attractX, attractY - 42);
    }

    // Render Clones
    clonesRef.current.forEach((clone) => {
      if (clone.isDead) return;

      // Glow halo
      ctx.beginPath();
      ctx.arc(clone.x, clone.y, clone.radius + 4, 0, Math.PI * 2);
      
      // Determine coloring based on mode/role
      let color = "#818cf8"; // neon blue default
      if (activeBehavior === "role") {
        if (clone.role === "gatherer") color = "#34d399"; // emerald
        else if (clone.role === "defender") color = "#c084fc"; // purple
        else if (clone.role === "explorer") color = "#f472b6"; // pink
        else color = "#cbd5e1"; // lazy grey
      } else if (settings.cloneBaseColor && settings.cloneBaseColor !== "default") {
        color = settings.cloneBaseColor;
      } else {
        // Individualized hues
        color = `hsl(${clone.hue}, 80%, 65%)`;
      }
      
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.12;
      ctx.fill();
      ctx.globalAlpha = 1.0;

      // Body core
      ctx.beginPath();
      ctx.arc(clone.x, clone.y, clone.radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      // Outer safety rings
      ctx.beginPath();
      ctx.arc(clone.x, clone.y, clone.radius, 0, Math.PI * 2);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Face direction line representing current move vector
      const sp = Math.hypot(clone.vx, clone.vy) || 1;
      const dx = (clone.vx / sp) * (clone.radius + 2);
      const dy = (clone.vy / sp) * (clone.radius + 2);
      ctx.beginPath();
      ctx.moveTo(clone.x, clone.y);
      ctx.lineTo(clone.x + dx, clone.y + dy);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Label indicator tag
      ctx.fillStyle = "#ffffff";
      ctx.font = "7px Helvetica";
      ctx.textAlign = "center";
      ctx.fillText(clone.label, clone.x, clone.y + 2);

      // Energy bar overlay
      if (clone.energy < 75) {
        const barW = clone.radius * 1.6;
        ctx.fillStyle = "#27272a";
        ctx.fillRect(clone.x - barW / 2, clone.y - clone.radius - 8, barW, 2.5);
        ctx.fillStyle = clone.energy > 30 ? "#f59e0b" : "#ef4444";
        ctx.fillRect(clone.x - barW / 2, clone.y - clone.radius - 8, barW * (clone.energy / 100), 2.5);
      }
    });

    // Render primary PLAYER (Glow halo, bold highlight)
    const playerGrad = ctx.createRadialGradient(player.x, player.y, 2, player.x, player.y, player.radius + 8);
    playerGrad.addColorStop(0, "rgba(255, 255, 255, 0.45)");
    playerGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 8, 0, Math.PI * 2);
    ctx.fillStyle = playerGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff"; // primary core is white
    ctx.fill();

    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Direction line for player
    const pSp = Math.hypot(player.vx, player.vy);
    if (pSp > 0) {
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(player.x + (player.vx / pSp) * (player.radius + 3), player.y + (player.vy / pSp) * (player.radius + 3));
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.fillStyle = "#000000";
    ctx.font = "bold 8px monospace";
    ctx.textAlign = "center";
    ctx.fillText("YOU", player.x, player.y + 2.5);

    // 9. ANIMATE FLOATING PARTICLES (Debris / drops)
    particlesRef.current.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= 0.02;
      p.life--;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fill();
      ctx.globalAlpha = 1.0;
    });

    particlesRef.current = particlesRef.current.filter((p) => p.life > 0 && p.alpha > 0);

    // 10. RE-EVALUATE AND PUSH BACK METRIC UPDATES TO PARENT
    const populationCount = allActiveUnits.length;
    const survivalVal = globalFoodReserves;
    
    let statusText: "STABLE" | "WARNING" | "CRITICAL" | "COLLAPSED" = "STABLE";
    if (survivalVal < 25) {
      statusText = "CRITICAL";
    } else if (survivalVal < 50) {
      statusText = "WARNING";
    }

    const { title: phaseTitle, indicator: phaseIndex } = getPsychologicalPhase(aliveCount, elapsedSeconds);
    onPhaseUpdate(phaseIndex);

    // Frame rate stats computation
    const fps = Math.round(1000 / deltaMs) || 60;

    onStatsUpdate({
      population: populationCount,
      timeElapsed: elapsedSeconds,
      survivalTime: timeFormatted,
      maxPopulation: Math.max(populationCount, scoreRef.current / 1000), // custom rating scaling helper
      resourcesCollected: Math.floor(scoreRef.current / 100),
      phase: phaseTitle,
      survivalStatus: statusText,
      fps,
      spawnTimeRemaining: timeRemainingForSpawn,
      metabolicHealth: globalFoodReserves
    });

    // Sound ambient intensity adjustment
    audio.updateAmbientIntensity(aliveCount);

    requestRef.current = requestAnimationFrame(gameStep);
  };

  // Drag Pointer Handlers (Direct attraction control)
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPlaying || gameOver) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    
    // Scale coords
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    
    mouseRef.current.x = mx;
    mouseRef.current.y = my;
    mouseRef.current.isDown = true;
    mouseRef.current.attractionActive = true;
    audio.init(); // lazy init sound on interaction!
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPlaying || gameOver) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    
    mouseRef.current.x = mx;
    mouseRef.current.y = my;
  };

  const handlePointerUp = () => {
    mouseRef.current.isDown = false;
    mouseRef.current.attractionActive = false;
  };

  // Start Animation Loop on Play
  useEffect(() => {
    if (isPlaying && !gameOver) {
      prevTimeRef.current = null;
      requestRef.current = requestAnimationFrame(gameStep);
    }
    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [isPlaying, gameOver, activeMode, activeBehavior, showHeatmap, settings, spawnInterval]);

  const handleStartGame = () => {
    audio.init();
    if (gameOver) {
      initGame();
    }
    setIsPlaying(true);
  };

  const handlePauseGame = () => {
    setIsPlaying(false);
  };

  const handleResetGame = () => {
    initGame();
    setIsPlaying(false);
  };

  const minutesRem = Math.floor(timeRemainingForSpawn / 60);
  const secondsRem = Math.floor(timeRemainingForSpawn % 60);

  return (
    <div id="game_canvas_container" ref={containerRef} className="relative flex flex-col h-full bg-zinc-950 rounded-xl border border-zinc-800 overflow-hidden shadow-2xl">
      
      {/* Alert Overlay */}
      {waveAlert && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none bg-red-950/85 text-red-400 px-4 py-1.5 rounded-full border border-red-800 text-xs font-mono tracking-wider shadow-lg shadow-red-950/40 opacity-100 flex items-center gap-2 animate-bounce">
          <Activity className="w-3.5 h-3.5 animate-pulse" />
          {waveAlert}
        </div>
      )}

      {/* Floating Canvas Top HUD Header Grid */}
      <div className="absolute top-0 inset-x-0 bg-gradient-to-b from-zinc-950 via-zinc-950/85 to-transparent p-4 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded bg-zinc-900 border border-zinc-800 shadow-md">
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isPlaying ? "bg-emerald-400" : "bg-amber-400"}`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${isPlaying ? "bg-emerald-500" : "bg-amber-500"}`}></span>
            </span>
          </div>
          <div>
            <h1 className="text-xl font-bold font-mono tracking-wider text-zinc-100 uppercase">CROWDED</h1>
            <p className="text-[10px] text-zinc-500 font-mono">POPULATION METRIC CHRONOLOGY</p>
          </div>
        </div>

        {/* Metabolic Health reserves gauge */}
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-[9px] text-zinc-500 font-mono flex items-center gap-1 uppercase">
              <Sparkles className="w-2.5 h-2.5 text-[#10b981]" />
              Metabolic Cohesion Balance
            </span>
            <span className={`text-base font-bold font-mono ${
              globalFoodReserves < 25 ? "text-red-500 animate-pulse" : globalFoodReserves < 50 ? "text-amber-500" : "text-emerald-400"
            }`}>
              {Math.max(0, Math.floor(globalFoodReserves))}%
            </span>
          </div>
          <div className="w-24 sm:w-36 h-3 bg-zinc-900 border border-zinc-800 rounded relative overflow-hidden">
            <div 
              style={{ width: `${Math.max(0, globalFoodReserves)}%` }} 
              className={`h-full transition-all duration-300 ${
                globalFoodReserves < 25 ? "bg-red-500" : globalFoodReserves < 50 ? "bg-amber-500" : "bg-emerald-400"
              }`}
            />
          </div>
        </div>
      </div>

      {/* Main Rendering Canvas Stage */}
      <div className="flex-1 min-h-0 relative cursor-crosshair">
        
        <canvas 
          ref={canvasRef} 
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="w-full h-full block"
        />

        {/* Start Overlay Screen */}
        {(!isPlaying && !gameOver && clonesRef.current.length === 0) && (
          <div className="absolute inset-0 bg-[#09090b]/85 flex flex-col items-center justify-center p-6 text-center z-20 backdrop-blur-sm">
            <div className="max-w-md space-y-6">
              <div className="inline-flex py-1 px-3 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-xs font-mono text-indigo-400 tracking-wider">
                🌌 POPULATION SQUEEZE STRATEGY SIMULATOR
              </div>
              <h2 className="text-4xl font-extrabold tracking-tight text-white font-mono uppercase">CROWDED</h2>
              <p className="text-sm text-zinc-400 leading-relaxed font-sans">
                You begin alone inside a finite, locked environment. Every <span className="font-semibold text-white">30 seconds</span>, another autonomous copy of you triggers into existence. Direct your swarms, conquer pressure puzzles, and balance metabolic energy.
              </p>
              
              <div className="bg-zinc-900/60 p-4 rounded-xl border border-zinc-800 text-left font-mono text-xs space-y-2.5">
                <div className="flex justify-between text-zinc-300">
                  <span className="text-zinc-500">🎮 KEYBOARD:</span>
                  <span>WASD or ARROWS (Move)</span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span className="text-zinc-500">👉 GESTURE MOUSE:</span>
                  <span>Click-drag to form Magnetic Attractor</span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span className="text-zinc-500">🧬 SYSTEM GOAL:</span>
                  <span>Step clones on Hexagonal Plates to drop food!</span>
                </div>
              </div>

              <div className="flex justify-center gap-3">
                <button 
                  onClick={handleStartGame}
                  className="px-6 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 active:scale-95 font-semibold text-white transition text-xs tracking-wider font-mono flex items-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/30"
                >
                  <Play className="w-4 h-4 fill-white" />
                  INITIATE EXPERIMENT
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GAME OVER CARD SCREEN */}
        {gameOver && (
          <div className="absolute inset-0 bg-red-950/90 flex flex-col items-center justify-center p-6 text-center z-25 backdrop-blur-sm">
            <div className="max-w-md space-y-6 border border-red-800/80 bg-zinc-950/95 p-8 rounded-2xl shadow-2xl">
              <div className="inline-flex py-1 px-3 rounded-full bg-red-500/10 border border-red-500/20 text-[10px] font-mono text-red-400 tracking-widest uppercase">
                CRITICAL COLLAPSE: ENERGY TOTAL EXHAUSTION
              </div>
              <h2 className="text-4xl font-extrabold tracking-tight text-red-500 font-mono">EXTINCTION</h2>
              <p className="text-sm text-zinc-400 leading-normal">
                Your duplicates completely consumed the environment's limited carrying capacity and starved. They crowded out corridors, triggers, and routes.
              </p>
              
              <div className="grid grid-cols-2 gap-4 py-4 border-y border-zinc-900 font-mono text-xs text-left">
                <div>
                  <span className="text-zinc-500 block text-[10px]">TOTAL SCORE:</span>
                  <span className="text-lg font-bold text-zinc-100">{currentScore} pts</span>
                </div>
                <div>
                  <span className="text-zinc-500 block text-[10px]">TIME SURVIVED:</span>
                  <span className="text-lg font-bold text-zinc-100">{elapsedSecRef.current.toFixed(1)}s</span>
                </div>
                <div>
                  <span className="text-zinc-500 block text-[10px]">CLONES SPAWNED:</span>
                  <span className="text-lg font-bold text-indigo-400">{clonesRef.current.length} Units</span>
                </div>
                <div>
                  <span className="text-zinc-500 block text-[10px]">HIGHEST POPULATION:</span>
                  <span className="text-lg font-bold text-emerald-400">{clonesRef.current.filter((c)=>!c.isDead).length + 1} Units</span>
                </div>
              </div>

              <div className="flex justify-center pt-2">
                <button 
                  onClick={initGame} 
                  className="px-6 py-3 rounded-lg bg-red-600 hover:bg-red-500 active:scale-95 text-white font-semibold flex items-center gap-2 cursor-pointer transition text-xs font-mono shadow-md shadow-red-600/20"
                >
                  <RotateCcw className="w-4 h-4" />
                  RESTART EXPERIMENT
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Simple Sidebar floating controller options */}
        <div className="absolute bottom-4 left-4 p-2 bg-zinc-950/90 border border-zinc-800 rounded-lg flex items-center gap-2.5 z-10 shadow-lg font-mono text-[11px] text-zinc-400 backdrop-blur-md">
          <button 
            onClick={() => setShowHeatmap(!showHeatmap)} 
            className={`p-1.5 rounded cursor-pointer transition ${showHeatmap ? "bg-red-950/60 border border-red-800 text-red-400 font-bold" : "bg-zinc-900 hover:bg-zinc-800 text-zinc-400"}`}
            title="Toggle Heatmap"
          >
            <Activity className="w-3.5 h-3.5" />
          </button>
          
          <button 
            onClick={handleSoundToggle}
            className={`p-1.5 rounded cursor-pointer transition ${!isMuted ? "bg-indigo-950/60 border border-indigo-800 text-indigo-400 font-bold" : "bg-zinc-900 hover:bg-zinc-800 text-zinc-400"}`}
            title="Toggle Audio Engine"
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          <span className="text-zinc-600">|</span>
          
          <div className="flex items-center gap-1">
            <span className="text-zinc-500">NEXT SPAWN IN:</span>
            <span className="font-bold text-zinc-200 bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded text-[10px]">
              T-{timeRemainingForSpawn}s
            </span>
          </div>
        </div>

        {/* Floating bottom right quick sand-controls */}
        {isPlaying && (
          <div className="absolute bottom-4 right-4 p-2 bg-zinc-950/90 border border-zinc-800 rounded-lg flex items-center gap-2 z-10 shadow-lg font-mono text-[11px] backdrop-blur-md">
            <button 
              onClick={handleManualSpawn}
              className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 transition text-white font-bold cursor-pointer flex items-center gap-1"
              title="Spawn manual clone to expand crowd instantly"
            >
              <Plus className="w-3 h-3" />
              FORCE SPAWN
            </button>
            <button 
              onClick={handlePauseGame}
              className="px-2.5 py-1 rounded bg-zinc-900 hover:bg-zinc-800 transition text-zinc-400 cursor-pointer"
            >
              PAUSE
            </button>
          </div>
        )}
      </div>

      {/* FOOTER GAME CONTROL SLIDERS BOARD */}
      <div className="p-4 border-t border-zinc-900 bg-[#0c0c0e] grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        
        {/* Preset Presets selector */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] text-zinc-500 font-bold tracking-wider uppercase font-mono flex items-center gap-1">
            <Sliders className="w-3 h-3" /> Preset Environment Mode
          </label>
          <div className="grid grid-cols-5 gap-1 text-[10px] font-mono">
            {[
              { id: "standard", label: "STD" },
              { id: "hivemind", label: "HIVE" },
              { id: "individuality", label: "IND" },
              { id: "collapse", label: "CLP" },
              { id: "lastselfstanding", label: "LSS" }
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => onModeChange(m.id as any)}
                className={`py-1.5 px-0.5 rounded text-center cursor-pointer font-bold border transition ${
                  activeMode === m.id 
                    ? "bg-indigo-600 text-white border-indigo-500 shadow" 
                    : "bg-zinc-900 hover:bg-zinc-800 text-zinc-400 border-zinc-800/80"
                }`}
                title={`Switch to ${m.label} mode`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Clone Behaviour modifier selector */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] text-zinc-500 font-bold tracking-wider uppercase font-mono flex items-center gap-1">
            <Users className="w-3 h-3" /> Clone Steering Routine
          </label>
          <div className="grid grid-cols-4 gap-1 text-[10px] font-mono">
            {[
              { id: "mirror", label: "MIRROR" },
              { id: "autonomous", label: "AUTO" },
              { id: "role", label: "ROLES" },
              { id: "mixed", label: "MIXED" }
            ].map((b) => (
              <button
                key={b.id}
                onClick={() => onBehaviorChange(b.id as any)}
                className={`py-1.5 px-0.5 rounded text-center cursor-pointer font-semibold border transition ${
                  activeBehavior === b.id 
                    ? "bg-emerald-600 text-white border-emerald-500 shadow" 
                    : "bg-zinc-900 hover:bg-zinc-800 text-zinc-400 border-zinc-800/80"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        {/* Spawn Timer & Spawns Accelerator */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[10px] text-zinc-500 font-bold font-mono uppercase">
            <span>Spawn Timer Loop: {spawnInterval}s</span>
            <span className="text-indigo-400 hover:underline cursor-pointer" onClick={() => setSpawnInterval(30)}>Reset</span>
          </div>
          <div className="flex items-center gap-3">
            <input 
              type="range"
              min="5"
              max="30"
              step="5"
              value={spawnInterval}
              onChange={(e) => setSpawnInterval(Number(e.target.value))}
              className="flex-1 accent-indigo-500 cursor-ew-resize h-1 bg-zinc-800 rounded-lg appearance-none" 
            />
            <span className="text-xs font-mono text-zinc-300 font-semibold w-8 bg-zinc-900 px-1 py-0.5 border border-zinc-800 text-center rounded">
              {spawnInterval}s
            </span>
          </div>
        </div>

      </div>

    </div>
  );
}
