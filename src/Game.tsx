import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import styles from "./Game.module.css";

const TILE = 24;
const WORLD_W = 220;
const WORLD_H = 84;
const VIEW_W = 960;
const VIEW_H = 540;
const SAVE_KEY = "sandbox-2d-save-v1";
const FIXED_STEP = 1 / 60;
const MAX_FRAME_DELTA = 0.15;
const MAX_STEPS_PER_FRAME = 8;

type Inventory = { dirt: number; stone: number; wood: number; grass: number; crystal: number };
type Player = { x: number; y: number; vx: number; vy: number; w: number; h: number; grounded: boolean; facing: number; coyoteTime: number; jumpBuffer: number };
type GameState = {
  seed: number;
  tiles: number[][];
  surface: number[];
  player: Player;
  inventory: Inventory;
  selected: number;
  phase: number;
  animationTime: number;
  cameraX: number;
  cameraY: number;
  pointer: { x: number; y: number };
  lastSave: number;
};

const slotItems = [
  { key: "dirt", label: "Tierra", short: "TI", tile: 2 },
  { key: "stone", label: "Piedra", short: "PI", tile: 3 },
  { key: "wood", label: "Madera", short: "MA", tile: 4 },
  { key: "grass", label: "Césped", short: "CE", tile: 1 },
  { key: "crystal", label: "Cristal", short: "CR", tile: 6 },
  { key: "pickaxe", label: "Pico", short: "✦", tile: 0 },
] as const;

function randomAt(x: number, y: number, seed: number) {
  const value = Math.sin(x * 127.1 + y * 311.7 + seed * 0.013) * 43758.5453;
  return value - Math.floor(value);
}

function makeWorld(seed: number) {
  const tiles = Array.from({ length: WORLD_H }, () => Array<number>(WORLD_W).fill(0));
  const surface: number[] = [];
  for (let x = 0; x < WORLD_W; x += 1) {
    const height = Math.max(19, Math.min(37, Math.floor(27 + Math.sin(x * 0.045) * 3.2 + Math.sin(x * 0.014 + seed) * 4.5 + (randomAt(x, 0, seed) - 0.5) * 2.2)));
    surface[x] = height;
    for (let y = height; y < WORLD_H; y += 1) {
      tiles[y][x] = y === height ? 1 : y < height + 5 ? 2 : 3;
    }
  }

  // Broad, winding underground pockets keep the first world easy to read.
  for (let i = 0; i < 48; i += 1) {
    const cx = 10 + Math.floor(randomAt(i, 3, seed) * (WORLD_W - 20));
    const cy = surface[cx] + 9 + Math.floor(randomAt(i, 7, seed) * 30);
    const rx = 2 + Math.floor(randomAt(i, 11, seed) * 5);
    const ry = 2 + Math.floor(randomAt(i, 13, seed) * 3);
    for (let y = Math.max(1, cy - ry); y <= Math.min(WORLD_H - 2, cy + ry); y += 1) {
      for (let x = Math.max(1, cx - rx); x <= Math.min(WORLD_W - 2, cx + rx); x += 1) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        if (dx * dx + dy * dy < 1) tiles[y][x] = 0;
      }
    }
  }

  // Rare crystal-of-echo veins are embedded in deep stone, never in open air.
  for (let i = 0; i < 24; i += 1) {
    const cx = 18 + Math.floor(randomAt(i, 37, seed) * (WORLD_W - 36));
    const cy = surface[cx] + 8 + Math.floor(randomAt(i, 41, seed) * 29);
    const veinSize = 2 + Math.floor(randomAt(i, 43, seed) * 3);
    for (let n = 0; n < veinSize; n += 1) {
      const tx = Math.max(1, Math.min(WORLD_W - 2, cx + Math.floor(randomAt(i, n + 47, seed) * 3) - 1));
      const ty = Math.max(1, Math.min(WORLD_H - 2, cy + Math.floor(randomAt(n, i + 53, seed) * 3) - 1));
      if (tiles[ty][tx] === 3) tiles[ty][tx] = 6;
    }
  }

  // Small groves of trees, spaced so the player can move between them.
  for (let x = 7; x < WORLD_W - 6; x += 7 + Math.floor(randomAt(x, 19, seed) * 8)) {
    if (randomAt(x, 23, seed) < 0.42) continue;
    const ground = surface[x];
    const trunkHeight = 3 + Math.floor(randomAt(x, 29, seed) * 3);
    for (let h = 1; h <= trunkHeight; h += 1) tiles[ground - h][x] = 4;
    const crownY = ground - trunkHeight;
    for (let dy = -2; dy <= 1; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        if (Math.abs(dx) + Math.abs(dy) < 4 && tiles[crownY + dy]?.[x + dx] === 0) tiles[crownY + dy][x + dx] = 5;
      }
    }
  }
  return { tiles, surface };
}

function createGame(seed = Math.floor(Math.random() * 900000) + 100000): GameState {
  const { tiles, surface } = makeWorld(seed);
  const spawnX = 9 * TILE;
  return {
    seed,
    tiles,
    surface,
    player: { x: spawnX, y: surface[9] * TILE - 31, vx: 0, vy: 0, w: 15, h: 29, grounded: false, facing: 1, coyoteTime: 0, jumpBuffer: 0 },
    inventory: { dirt: 28, stone: 14, wood: 12, grass: 4, crystal: 0 },
    selected: 0,
    phase: 1.1,
    animationTime: 0,
    cameraX: 0,
    cameraY: 0,
    pointer: { x: -100, y: -100 },
    lastSave: Date.now(),
  };
}

function parseGameSave(raw: string): GameState | null {
  try {
    let parsed = JSON.parse(raw) as {
      format?: string;
      version?: number;
      data?: unknown;
      seed?: number;
      tiles?: number[][];
      player?: Partial<Player>;
      inventory?: Partial<Inventory>;
      selected?: number;
      phase?: number;
    };

    // Versioned exported files are supported alongside the original local-save format.
    if (parsed.format !== undefined) {
      if (parsed.format !== "bloque-vivo-save" || parsed.version !== 1 || !parsed.data || typeof parsed.data !== "object") return null;
      parsed = parsed.data as typeof parsed;
    }

    const saved = parsed;
    const seed = saved.seed;
    if (typeof seed !== "number" || !Number.isSafeInteger(seed) || seed <= 0 || seed > 2147483647 || !Array.isArray(saved.tiles) || saved.tiles.length !== WORLD_H || !saved.player) return null;
    const player = saved.player;
    if (
      ![player.x, player.y, player.vx, player.vy, player.w, player.h].every((value) => typeof value === "number" && Number.isFinite(value)) ||
      player.w !== 15 ||
      player.h !== 29 ||
      (player.x ?? -1) < 0 ||
      (player.x ?? 0) > WORLD_W * TILE - 15 ||
      (player.y ?? -1) < -TILE * 2 ||
      (player.y ?? 0) > WORLD_H * TILE ||
      Math.abs(player.vx ?? 0) > 1000 ||
      Math.abs(player.vy ?? 0) > 1000 ||
      typeof player.grounded !== "boolean"
    ) return null;

    const base = createGame(seed);
    if (saved.tiles.some((row) => !Array.isArray(row) || row.length !== WORLD_W || row.some((tile) => !Number.isInteger(tile) || tile < 0 || tile > 6))) return null;
    base.tiles = saved.tiles;
    base.player = {
      ...base.player,
      ...player,
      facing: player.facing === -1 ? -1 : 1,
      coyoteTime: typeof player.coyoteTime === "number" && Number.isFinite(player.coyoteTime) ? Math.max(0, Math.min(0.14, player.coyoteTime)) : 0,
      jumpBuffer: typeof player.jumpBuffer === "number" && Number.isFinite(player.jumpBuffer) ? Math.max(0, Math.min(0.16, player.jumpBuffer)) : 0,
    };
    for (const key of ["dirt", "stone", "wood", "grass", "crystal"] as const) {
      const count = saved.inventory?.[key];
      if (typeof count === "number" && Number.isFinite(count)) base.inventory[key] = Math.max(0, Math.min(999999, Math.floor(count)));
    }
    base.selected = typeof saved.selected === "number" && Number.isFinite(saved.selected) ? Math.max(0, Math.min(5, Math.floor(saved.selected))) : 0;
    base.phase = typeof saved.phase === "number" && Number.isFinite(saved.phase) ? ((saved.phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) : base.phase;
    return base;
  } catch {
    return null;
  }
}

function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? parseGameSave(raw) : null;
  } catch {
    return null;
  }
}

function saveGame(game: GameState) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ seed: game.seed, tiles: game.tiles, player: game.player, inventory: game.inventory, selected: game.selected, phase: game.phase }));
    game.lastSave = Date.now();
    return true;
  } catch {
    return false;
  }
}

function tileAt(game: GameState, tx: number, ty: number) {
  if (tx < 0 || tx >= WORLD_W || ty >= WORLD_H) return 3;
  if (ty < 0) return 0;
  return game.tiles[ty]?.[tx] ?? 0;
}

function collides(game: GameState, x: number, y: number) {
  const left = Math.floor(x / TILE);
  const right = Math.floor((x + game.player.w - 1) / TILE);
  const top = Math.floor(y / TILE);
  const bottom = Math.floor((y + game.player.h - 0.001) / TILE);
  for (let ty = top; ty <= bottom; ty += 1) {
    for (let tx = left; tx <= right; tx += 1) {
      const tile = tileAt(game, tx, ty);
      if ((tile >= 1 && tile <= 4) || tile === 6) return true;
    }
  }
  return false;
}

function drawTile(ctx: CanvasRenderingContext2D, tile: number, x: number, y: number, seed: number, tx: number, ty: number) {
  const colors: Record<number, string> = { 1: "#6e9954", 2: "#806047", 3: "#66716e", 4: "#9b704b", 5: "#4e8050", 6: "#354d70" };
  ctx.fillStyle = colors[tile] || "transparent";
  ctx.fillRect(x, y, TILE, TILE);
  if (tile === 1) {
    ctx.fillStyle = "#9abb68";
    ctx.fillRect(x, y, TILE, 4);
    ctx.fillStyle = "#567d43";
    ctx.fillRect(x, y + TILE - 3, TILE, 3);
  } else if (tile === 2) {
    ctx.fillStyle = "#a77b54";
    ctx.fillRect(x + 4 + randomAt(tx, ty, seed) * 10, y + 7, 3, 2);
    ctx.fillRect(x + 13, y + 16 + randomAt(ty, tx, seed) * 3, 2, 2);
  } else if (tile === 3) {
    ctx.fillStyle = "#89938b";
    ctx.fillRect(x + 5, y + 6, 5, 2);
    ctx.fillRect(x + 14, y + 15, 4, 2);
    ctx.fillStyle = "#505d5b";
    ctx.fillRect(x + 2, y + 21, 8, 2);
  } else if (tile === 4) {
    ctx.fillStyle = "#c08a57";
    ctx.fillRect(x + 5, y, 3, TILE);
    ctx.fillStyle = "#704d37";
    ctx.fillRect(x + 17, y, 2, TILE);
  } else if (tile === 5) {
    ctx.fillStyle = "#75a45b";
    ctx.fillRect(x + 4, y + 4, 7, 5);
    ctx.fillRect(x + 14, y + 13, 6, 5);
  } else if (tile === 6) {
    ctx.fillStyle = "#354d70";
    ctx.fillRect(x + 3, y + 4, 18, 17);
    ctx.fillStyle = "#65c9d2";
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 2);
    ctx.lineTo(x + 19, y + 12);
    ctx.lineTo(x + 12, y + 22);
    ctx.lineTo(x + 5, y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d2fbdf";
    ctx.fillRect(x + 10, y + 6, 3, 8);
    ctx.fillStyle = "#398b9d";
    ctx.fillRect(x + 12, y + 14, 5, 5);
  }
  ctx.strokeStyle = "rgb(10 20 18 / 12%)";
  ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
}

function drawWorld(ctx: CanvasRenderingContext2D, game: GameState, paused: boolean, dt: number) {
  const p = game.player;
  const camTargetX = Math.max(0, Math.min(WORLD_W * TILE - VIEW_W, p.x + p.w / 2 - VIEW_W / 2));
  const camTargetY = Math.max(0, Math.min(WORLD_H * TILE - VIEW_H, p.y + p.h / 2 - VIEW_H / 2));
  const cameraEase = 1 - Math.exp(-8 * Math.min(dt, 0.05));
  game.cameraX += (camTargetX - game.cameraX) * cameraEase;
  game.cameraY += (camTargetY - game.cameraY) * cameraEase;
  const camX = Math.floor(game.cameraX);
  const camY = Math.floor(game.cameraY);
  const day = (Math.sin(game.phase) + 1) / 2;

  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, day > 0.35 ? "#75a9b5" : "#172a43");
  sky.addColorStop(1, day > 0.35 ? "#c3c28f" : "#34465b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Distant low-poly hills add depth without image assets.
  ctx.fillStyle = day > 0.35 ? "#62816d" : "#263d49";
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H * 0.66 - camY * 0.05);
  for (let x = 0; x <= VIEW_W + 80; x += 80) ctx.lineTo(x, VIEW_H * 0.54 + Math.sin((x + camX * 0.18) * 0.009) * 30 - camY * 0.05);
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(0, VIEW_H);
  ctx.closePath();
  ctx.fill();

  const startX = Math.max(0, Math.floor(camX / TILE) - 1);
  const endX = Math.min(WORLD_W - 1, Math.ceil((camX + VIEW_W) / TILE) + 1);
  const startY = Math.max(0, Math.floor(camY / TILE) - 1);
  const endY = Math.min(WORLD_H - 1, Math.ceil((camY + VIEW_H) / TILE) + 1);
  for (let ty = startY; ty <= endY; ty += 1) {
    for (let tx = startX; tx <= endX; tx += 1) {
      const tile = game.tiles[ty][tx];
      if (tile) drawTile(ctx, tile, tx * TILE - camX, ty * TILE - camY, game.seed, tx, ty);
    }
  }

  // The player is drawn from simple shapes so the world remains very light.
  const px = Math.round(p.x - camX);
  const py = Math.round(p.y - camY);
  const walking = p.grounded && Math.abs(p.vx) > 8;
  const stride = walking ? Math.sin(game.animationTime * 13) : 0;
  const bob = walking ? Math.abs(stride) * 1.5 : Math.sin(game.animationTime * 2.2) * 0.45;
  const bodyY = py + Math.round(bob);
  const legSwing = Math.round(stride * 2);
  ctx.fillStyle = "#352d2b";
  ctx.fillRect(px + 2, bodyY + 1, 11, 10);
  ctx.fillStyle = "#e2b27d";
  ctx.fillRect(px + 3, bodyY + 4, 9, 8);
  ctx.fillStyle = "#573b31";
  ctx.fillRect(px + 2, bodyY + 1, 11, 4);
  ctx.fillRect(px + (p.facing > 0 ? 10 : 1), bodyY + 5, 3, 2);
  ctx.fillStyle = "#718c58";
  ctx.fillRect(px + 1, bodyY + 12, 13, 10);
  ctx.fillStyle = "#c18a57";
  ctx.fillRect(px + 1, bodyY + 20, 13, 3);
  ctx.fillStyle = "#3d4d4a";
  ctx.fillRect(px + 2 - legSwing, bodyY + 23 + Math.max(0, legSwing), 5, 6);
  ctx.fillRect(px + 9 + legSwing, bodyY + 23 + Math.max(0, -legSwing), 5, 6);
  ctx.fillStyle = "#f3e7c9";
  ctx.fillRect(px + (p.facing > 0 ? 9 : 4), bodyY + 7, 2, 2);

  const pointerX = Math.floor((game.pointer.x + camX) / TILE);
  const pointerY = Math.floor((game.pointer.y + camY) / TILE);
  if (game.pointer.x >= 0 && game.pointer.y >= 0 && Math.abs(pointerX * TILE - p.x) < TILE * 7 && Math.abs(pointerY * TILE - p.y) < TILE * 7) {
    ctx.strokeStyle = "#f4d18d";
    ctx.lineWidth = 2;
    ctx.strokeRect(pointerX * TILE - camX + 1, pointerY * TILE - camY + 1, TILE - 2, TILE - 2);
  }

  const shade = 0.08 + (1 - day) * 0.43;
  ctx.fillStyle = `rgba(9, 18, 30, ${shade})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (paused) {
    ctx.fillStyle = "rgb(8 14 17 / 30%)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

export function Game() {
  const shellRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const gameRef = useRef<GameState | null>(null);
  const keysRef = useRef(new Set<string>());
  const pausedRef = useRef(false);
  const noticeTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const [inventory, setInventory] = useState<Inventory>({ dirt: 28, stone: 14, wood: 12, grass: 4, crystal: 0 });
  const [selected, setSelected] = useState(0);
  const [paused, setPaused] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [touchBuildMode, setTouchBuildMode] = useState(false);
  const [isImmersive, setIsImmersive] = useState(false);
  const [notice, setNotice] = useState("Mundo generado · ¡explora!");
  const [worldSeed, setWorldSeed] = useState(0);
  const [readout, setReadout] = useState({ depth: 0, height: 84 });

  const flashNotice = useCallback((message: string) => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    setNotice(message);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice("");
      noticeTimerRef.current = null;
    }, 2100);
  }, []);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) keysRef.current.clear();
  }, [paused]);

  useEffect(() => () => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
  }, []);

  const queueSave = useCallback(() => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      const game = gameRef.current;
      if (game) saveGame(game);
      saveTimerRef.current = null;
    }, 350);
  }, []);

  const persist = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    flashNotice(saveGame(game) ? "Partida guardada" : "No se pudo guardar en este navegador");
  }, [flashNotice]);

  const exportSave = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    const payload = {
      format: "bloque-vivo-save",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        seed: game.seed,
        tiles: game.tiles,
        player: game.player,
        inventory: game.inventory,
        selected: game.selected,
        phase: game.phase,
      },
    };
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `bloque-vivo-${game.seed}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      flashNotice("Copia de seguridad exportada");
    } catch {
      flashNotice("No se pudo exportar la partida");
    }
  }, [flashNotice]);

  const importSave = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (file.size > 2_000_000) {
      flashNotice("El archivo de partida supera el límite de 2 MB");
      return;
    }

    try {
      const imported = parseGameSave(await file.text());
      if (!imported) {
        flashNotice("Archivo inválido o versión de partida no compatible");
        return;
      }

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      keysRef.current.clear();
      pausedRef.current = false;
      gameRef.current = imported;
      setInventory({ ...imported.inventory });
      setSelected(imported.selected);
      setWorldSeed(imported.seed);
      setPaused(false);
      setShowInventory(false);
      setShowHelp(false);
      setTouchBuildMode(false);
      const tileX = Math.max(0, Math.min(WORLD_W - 1, Math.floor(imported.player.x / TILE)));
      const tileY = Math.floor(imported.player.y / TILE);
      setReadout({
        depth: Math.max(0, tileY - imported.surface[tileX]),
        height: Math.max(0, WORLD_H - tileY),
      });
      flashNotice(saveGame(imported) ? "Partida importada y guardada" : "Partida importada; guardado local no disponible");
    } catch {
      flashNotice("No se pudo leer el archivo de partida");
    }
  }, [flashNotice]);

  const toggleFullscreen = useCallback(async () => {
    const shell = shellRef.current;
    if (!shell) return;
    if (isImmersive && document.fullscreenElement !== shell) {
      setIsImmersive(false);
      return;
    }
    try {
      if (document.fullscreenElement === shell) {
        await document.exitFullscreen();
      } else if (typeof shell.requestFullscreen === "function") {
        await shell.requestFullscreen();
      } else {
        setIsImmersive(true);
      }
    } catch {
      setIsImmersive(true);
      flashNotice("Modo inmersivo activado");
    }
  }, [flashNotice, isImmersive]);

  useEffect(() => {
    const syncFullscreen = () => setIsImmersive(document.fullscreenElement === shellRef.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const resetWorld = useCallback(() => {
    const fresh = createGame();
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    keysRef.current.clear();
    pausedRef.current = false;
    gameRef.current = fresh;
    setWorldSeed(fresh.seed);
    setInventory({ ...fresh.inventory });
    setSelected(0);
    setPaused(false);
    setShowInventory(false);
    setShowHelp(false);
    setTouchBuildMode(false);
    setReadout({ depth: 0, height: Math.max(0, WORLD_H - Math.floor(fresh.player.y / TILE)) });
    try { localStorage.removeItem(SAVE_KEY); } catch { /* Storage can be disabled by the browser. */ }
    flashNotice(saveGame(fresh) ? "Nuevo mundo preparado" : "Mundo nuevo · guardado no disponible");
  }, [flashNotice]);

  useEffect(() => {
    const loaded = loadGame();
    const game = loaded || createGame();
    gameRef.current = game;
    setInventory({ ...game.inventory });
    setSelected(game.selected);
    setWorldSeed(game.seed);
    const spawnTileX = Math.max(0, Math.min(WORLD_W - 1, Math.floor(game.player.x / TILE)));
    setReadout({ depth: Math.max(0, Math.floor(game.player.y / TILE) - game.surface[spawnTileX]), height: Math.max(0, WORLD_H - Math.floor(game.player.y / TILE)) });
    flashNotice(loaded ? "Partida recuperada" : "Mundo generado · ¡explora!");

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !ctx) return;
    ctx.imageSmoothingEnabled = false;
    let frame = 0;
    let previous = 0;
    let accumulator = 0;
    let lastHudUpdate = 0;
    let lastHudDepth = -1;
    let lastHudHeight = -1;
    const loop = (now: number) => {
      const current = gameRef.current;
      if (!current) return;
      const elapsed = previous ? Math.max(0, (now - previous) / 1000) : FIXED_STEP;
      const frameDt = Math.min(MAX_FRAME_DELTA, elapsed);
      previous = now;

      if (pausedRef.current) {
        accumulator = 0;
      } else {
        accumulator += frameDt;
        let steps = 0;
        while (accumulator + 1e-8 >= FIXED_STEP && steps < MAX_STEPS_PER_FRAME) {
          const dt = FIXED_STEP;
          const p = current.player;
          const keys = keysRef.current;
          const horizontal = (keys.has("ArrowRight") || keys.has("KeyD") ? 1 : 0) - (keys.has("ArrowLeft") || keys.has("KeyA") ? 1 : 0);
          const targetVelocity = horizontal * 190;
          if (horizontal !== 0) {
            p.vx += Math.max(-1100 * dt, Math.min(1100 * dt, targetVelocity - p.vx));
          } else {
            p.vx = p.vx > 0 ? Math.max(0, p.vx - 1400 * dt) : Math.min(0, p.vx + 1400 * dt);
          }
          if (horizontal) p.facing = horizontal;
          p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
          p.coyoteTime = p.grounded ? 0.13 : Math.max(0, p.coyoteTime - dt);
          if (p.jumpBuffer > 0 && (p.grounded || p.coyoteTime > 0)) {
            p.vy = -345;
            p.grounded = false;
            p.coyoteTime = 0;
            p.jumpBuffer = 0;
          }
          const oldX = p.x;
          p.x += p.vx * dt;
          if (collides(current, p.x, p.y)) {
            p.x = oldX;
            p.vx = 0;
          }
          p.vy = Math.min(620, p.vy + 820 * dt);
          const oldY = p.y;
          p.y += p.vy * dt;
          p.grounded = false;
          if (collides(current, p.x, p.y)) {
            if (p.vy > 0) {
              p.y = Math.floor((p.y + p.h) / TILE) * TILE - p.h;
              p.grounded = true;
            } else if (p.vy < 0) {
              p.y = Math.floor(p.y / TILE + 1) * TILE;
            }
            p.vy = 0;
          }
          if (p.y > WORLD_H * TILE) {
            p.x = 9 * TILE;
            p.y = current.surface[9] * TILE - p.h;
            p.vy = 0;
          }
          if (Math.abs(p.y - oldY) < 0.1 && p.vy === 0) p.grounded = collides(current, p.x, p.y + 2);
          current.animationTime += dt;
          current.phase += dt * 0.035;
          if (Date.now() - current.lastSave > 12000) saveGame(current);

          accumulator = Math.max(0, accumulator - FIXED_STEP);
          steps += 1;
        }
        // Avoid a spiral of catch-up work after a long browser stall.
        if (steps === MAX_STEPS_PER_FRAME && accumulator + 1e-8 >= FIXED_STEP) accumulator = 0;
      }
      if (now - lastHudUpdate >= 250) {
        const p = current.player;
        const tileX = Math.max(0, Math.min(WORLD_W - 1, Math.floor(p.x / TILE)));
        const depth = Math.max(0, Math.floor(p.y / TILE) - current.surface[tileX]);
        const height = Math.max(0, WORLD_H - Math.floor(p.y / TILE));
        if (depth !== lastHudDepth || height !== lastHudHeight) {
          setReadout({ depth, height });
          lastHudDepth = depth;
          lastHudHeight = height;
        }
        lastHudUpdate = now;
      }
      drawWorld(ctx, current, pausedRef.current, frameDt);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [flashNotice]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(event.code)) event.preventDefault();
      keysRef.current.add(event.code);
      if (event.repeat) return;
      if (["Space", "ArrowUp", "KeyW"].includes(event.code) && !pausedRef.current && gameRef.current) {
        gameRef.current.player.jumpBuffer = 0.14;
      }
      if (event.code === "KeyE") setShowInventory((value) => !value);
      if (event.code === "Escape") {
        setPaused((value) => !value);
        setShowInventory(false);
        setShowHelp(false);
      }
      if (event.code.startsWith("Digit")) {
        const index = Number(event.code.slice(5)) - 1;
        if (index >= 0 && index < slotItems.length) {
          setSelected(index);
          if (gameRef.current) gameRef.current.selected = index;
          queueSave();
        }
      }
    };
    const onKeyUp = (event: KeyboardEvent) => keysRef.current.delete(event.code);
    const onBlur = () => keysRef.current.clear();
    const onVisibilityChange = () => {
      if (document.hidden) {
        keysRef.current.clear();
        if (gameRef.current) saveGame(gameRef.current);
        setPaused(true);
      }
    };
    const onPageHide = () => {
      keysRef.current.clear();
      if (gameRef.current) saveGame(gameRef.current);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [queueSave]);

  const getPointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: -100, y: -100 };
    const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
    const renderedWidth = VIEW_W * scale;
    const renderedHeight = VIEW_H * scale;
    const offsetX = (rect.width - renderedWidth) / 2;
    const offsetY = (rect.height - renderedHeight) / 2;
    return {
      x: (event.clientX - rect.left - offsetX) / scale,
      y: (event.clientY - rect.top - offsetY) / scale,
    };
  };

  const onCanvasMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const game = gameRef.current;
    if (game) game.pointer = getPointer(event);
  };

  const onCanvasDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 && event.button !== 2) return;
    const game = gameRef.current;
    if (!game || paused) return;
    event.preventDefault();
    canvasRef.current?.focus();
    const point = getPointer(event);
    if (point.x < 0 || point.x > VIEW_W || point.y < 0 || point.y > VIEW_H) return;
    game.pointer = point;
    const tx = Math.floor((point.x + game.cameraX) / TILE);
    const ty = Math.floor((point.y + game.cameraY) / TILE);
    const playerCenterX = game.player.x + game.player.w / 2;
    const playerCenterY = game.player.y + game.player.h / 2;
    const distance = Math.hypot(tx * TILE + TILE / 2 - playerCenterX, ty * TILE + TILE / 2 - playerCenterY);
    if (distance > TILE * 7 || ty < 0 || ty >= WORLD_H || tx < 0 || tx >= WORLD_W) return;
    const shouldBuild = event.button === 2 || (event.pointerType === "touch" && touchBuildMode);
    if (!shouldBuild) {
      const tile = game.tiles[ty][tx];
      if (tile === 0) return;
      game.tiles[ty][tx] = 0;
      const item: keyof Inventory | null = tile === 1 ? "grass" : tile === 2 ? "dirt" : tile === 3 ? "stone" : tile === 4 ? "wood" : tile === 6 ? "crystal" : null;
      if (item) {
        game.inventory[item] += 1;
        setInventory({ ...game.inventory });
        flashNotice(item === "crystal" ? "+1 cristal de eco" : `+1 ${item === "grass" ? "césped" : item === "dirt" ? "tierra" : item === "stone" ? "piedra" : "madera"}`);
        queueSave();
      } else {
        flashNotice("Hoja retirada");
      }
    } else {
      const slot = slotItems[game.selected];
      if (slot.key === "pickaxe") return;
      const itemKey = slot.key as keyof Inventory;
      const available = game.inventory[itemKey];
      if (available < 1 || game.tiles[ty][tx] !== 0) return;
      const tileLeft = tx * TILE;
      const tileTop = ty * TILE;
      const player = game.player;
      const overlapsPlayer = tileLeft < player.x + player.w && tileLeft + TILE > player.x && tileTop < player.y + player.h && tileTop + TILE > player.y;
      if (overlapsPlayer) return;
      game.tiles[ty][tx] = slot.tile;
      game.inventory[itemKey] = available - 1;
      setInventory({ ...game.inventory });
      queueSave();
    }
  };

  const pressTouchKey = (code: string) => (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Synthetic and cancelled pointers cannot be captured. */ }
    keysRef.current.add(code);
    if (code === "Space" && !pausedRef.current && gameRef.current) gameRef.current.player.jumpBuffer = 0.14;
  };

  const releaseTouchKey = (code: string) => (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    keysRef.current.delete(code);
  };

  const chooseSlot = (index: number) => {
    setSelected(index);
    if (gameRef.current) gameRef.current.selected = index;
    queueSave();
  };

  const activeSlot = slotItems[selected];
  return (
    <main ref={shellRef} className={`${styles.shell} ${isImmersive ? styles.immersive : ""}`}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <div className={styles.brandIcon}>▦</div>
          <div>
            <div className={styles.brandName}>BLOQUE<span> VIVO</span></div>
            <div className={styles.brandSub}>SANDBOX DE EXPLORACIÓN · VERSIÓN 0.6.0</div>
          </div>
        </div>
        <div className={styles.headerMeta}>
          <span className={styles.seedTag}>SEMILLA {worldSeed || "..."}</span>
          <span className={styles.statusDot}>● MUNDO ACTIVO</span>
        </div>
        <div className={styles.actions}>
          <Button size="sm" variant="secondary" onClick={persist}>Guardar</Button>
          <Button size="sm" variant="secondary" onClick={() => setShowHelp(true)}>Ayuda</Button>
          <Button size="sm" variant="outline" onClick={toggleFullscreen}>{isImmersive ? "Salir pantalla completa" : "Pantalla completa"}</Button>
          <Button size="sm" variant="outline" onClick={() => setPaused((value) => !value)}>{paused ? "Continuar" : "Pausa"}</Button>
        </div>
      </header>

      <section className={styles.gamePanel}>
        <div className={styles.panelTop}>
          <div className={styles.panelTitle}><span className={styles.pulseMark}>◆</span> EXPLORANDO <span className={styles.panelDivider}>/</span> BOSQUE ANTIGUO</div>
          <div className={styles.readouts}><span>CAPA <b>{readout.depth > 8 ? "SUBSUELO" : "SUPERFICIE"}</b></span><i /> <span>ALTURA <b>{readout.height} bloques</b></span></div>
        </div>
        <div className={styles.canvasWrap}>
          <canvas ref={canvasRef} width={VIEW_W} height={VIEW_H} className={styles.canvas} tabIndex={0} onPointerMove={onCanvasMove} onPointerDown={onCanvasDown} onContextMenu={(event) => event.preventDefault()} aria-label="Mundo de juego 2D" />
          {notice && <div className={styles.notice}>{notice}</div>}
          <div className={styles.sceneLabel}><span>◈</span> ZONA EXPLORADA</div>
          <div className={styles.touchControls} aria-label="Controles táctiles">
            <div className={styles.touchMove}>
              <button type="button" aria-label="Mover a la izquierda" onPointerDown={pressTouchKey("ArrowLeft")} onPointerUp={releaseTouchKey("ArrowLeft")} onPointerCancel={releaseTouchKey("ArrowLeft")} onLostPointerCapture={releaseTouchKey("ArrowLeft")}>◀</button>
              <button type="button" aria-label="Mover a la derecha" onPointerDown={pressTouchKey("ArrowRight")} onPointerUp={releaseTouchKey("ArrowRight")} onPointerCancel={releaseTouchKey("ArrowRight")} onLostPointerCapture={releaseTouchKey("ArrowRight")}>▶</button>
            </div>
            <div className={styles.touchActions}>
              <button type="button" className={styles.touchMode} aria-pressed={touchBuildMode} onClick={() => setTouchBuildMode((value) => !value)}>{touchBuildMode ? "COLOCAR" : "EXCAVAR"}</button>
              <button type="button" className={styles.touchJump} aria-label="Saltar" onPointerDown={pressTouchKey("Space")} onPointerUp={releaseTouchKey("Space")} onPointerCancel={releaseTouchKey("Space")} onLostPointerCapture={releaseTouchKey("Space")}>SALTAR</button>
            </div>
          </div>
          {paused && <div className={styles.overlay}><div className={styles.dialog}><div className={styles.dialogEyebrow}>ESTADO DEL MUNDO</div><h2>Partida en pausa</h2><p>El mundo espera. Cuando estés listo, continúa tu exploración.</p><Button onClick={() => setPaused(false)}>Volver al mundo</Button></div></div>}
          {showHelp && <div className={styles.overlay}><div className={styles.dialog}><div className={styles.dialogEyebrow}>GUÍA RÁPIDA</div><h2>Cómo jugar</h2><div className={styles.helpRows}><span><kbd>A</kbd> <kbd>D</kbd> / <kbd>←</kbd> <kbd>→</kbd></span><b>Moverse</b><span><kbd>ESPACIO</kbd> / <kbd>W</kbd></span><b>Saltar</b><span><kbd>RATÓN IZQ.</kbd></span><b>Excavar bloques</b><span><kbd>RATÓN DER.</kbd></span><b>Colocar bloque</b><span><kbd>1</kbd> a <kbd>6</kbd></span><b>Elegir objeto</b><span><kbd>E</kbd></span><b>Inventario</b><span><kbd>ESC</kbd></span><b>Pausa</b></div><p>En pantallas táctiles, usa los controles sobre el mundo y cambia entre excavar y colocar. Busca vetas azules bajo tierra: contienen cristales de eco. La partida se guarda automáticamente.</p><Button onClick={() => setShowHelp(false)}>Entendido</Button></div></div>}
        </div>
        <div className={styles.bottomBar}>
          <div className={styles.playerStatus}><span className={styles.statusIcon}>✦</span><div><b>EXPLORADOR</b><small>Sin prisa. Descubre.</small></div></div>
          <div className={styles.hotbar} aria-label="Barra rápida">
            {slotItems.map((slot, index) => (
              <button key={slot.key} type="button" className={`${styles.slot} ${selected === index ? styles.slotActive : ""}`} onClick={() => chooseSlot(index)} aria-label={`${slot.label}, ${index + 1}`}>
                <span className={styles.slotNumber}>{index + 1}</span><span className={`${styles.blockIcon} ${styles[`block${slot.key}`]}`}>{slot.short}</span><b>{slot.key === "pickaxe" ? "∞" : inventory[slot.key]}</b>
              </button>
            ))}
          </div>
          <Button size="sm" variant="secondary" onClick={() => setShowInventory((value) => !value)}>{showInventory ? "Cerrar" : "Inventario"} <span className={styles.keyHint}>E</span></Button>
        </div>
        {showInventory && <div className={styles.inventoryPanel}><div className={styles.inventoryHead}><div><b>MOCHILA</b><small>Recursos recogidos</small></div><Button size="sm" variant="ghost" onClick={() => setShowInventory(false)}>✕</Button></div><div className={styles.inventoryGrid}>{slotItems.slice(0, 5).map((slot, index) => <button key={slot.key} className={styles.inventoryItem} onClick={() => { chooseSlot(index); setShowInventory(false); }}><span className={`${styles.blockIcon} ${styles[`block${slot.key}`]}`}>{slot.short}</span><span><b>{slot.label}</b><small>{inventory[slot.key as keyof Inventory]} unidades</small></span><strong>{inventory[slot.key as keyof Inventory]}</strong></button>)}</div><div className={styles.saveActions}><Button size="sm" variant="secondary" onClick={exportSave}>Exportar copia</Button><Button size="sm" variant="secondary" onClick={() => importInputRef.current?.click()}>Importar copia</Button><input ref={importInputRef} className={styles.fileInput} type="file" accept=".json,application/json" onChange={importSave} /></div></div>}
      </section>

      <footer className={styles.footer}>
        <div><span className={styles.footerDot} /> <b>LISTO PARA EXPLORAR</b><span className={styles.footerSep}>·</span> Clic para excavar · Clic derecho para construir</div>
        <div className={styles.selectedReadout}>SELECCIÓN <b>{activeSlot.label.toUpperCase()}</b></div>
      </footer>
      <div className={styles.resetLine}><span>MUNDO PROCEDURAL · COPIAS DE SEGURIDAD JSON</span><Button variant="ghost" size="sm" onClick={() => { if (window.confirm("¿Crear un mundo nuevo? La partida guardada actual se sustituirá.")) resetWorld(); }}>Generar otro mundo ↗</Button></div>
    </main>
  );
}