const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const startOverlay = document.getElementById("startOverlay");
const levelCompleteOverlay = document.getElementById("levelCompleteOverlay");
const completeTitle = document.getElementById("completeTitle");
const completeSummary = document.getElementById("completeSummary");
const nextLevelButton = document.getElementById("nextLevelButton");
const playAgainButton = document.getElementById("playAgainButton");
const restartButton = document.getElementById("restartButton");
const startButton = document.getElementById("startButton");
const hud = document.getElementById("hud");
const levelDisplay = document.getElementById("levelDisplay");
const targetAreaDisplay = document.getElementById("targetAreaDisplay");
const currentAreaDisplay = document.getElementById("currentAreaDisplay");
const activationDisplay = document.getElementById("activationDisplay");
const timerDisplay = document.getElementById("timerDisplay");
const statusText = document.getElementById("statusText");

const LEVELS = {
  1: {
    gridSize: 40,
    deckBounds: { minCol: 6, maxCol: 18, minRow: 9, maxRow: 13 },
    targetArea: 12,
    timeLimit: null,
    shipVariant: 1,
  },
  2: {
    gridSize: 30,
    deckBounds: { minCol: 6, maxCol: 26, minRow: 10, maxRow: 17 },
    targetArea: 24,
    timeLimit: 45,
    shipVariant: 2,
  },
  3: {
    gridSize: 30,
    deckBounds: { minCol: 5, maxCol: 27, minRow: 9, maxRow: 18 },
    targetArea: 32,
    timeLimit: 60,
    shipVariant: 2,
  },
  4: {
    gridSize: 30,
    deckBounds: { minCol: 5, maxCol: 27, minRow: 9, maxRow: 18 },
    targetArea: 36,
    timeLimit: 60,
    shipVariant: 2,
  },
  5: {
    gridSize: 30,
    deckBounds: { minCol: 5, maxCol: 27, minRow: 9, maxRow: 18 },
    targetArea: 40,
    timeLimit: 75,
    shipVariant: 2,
  },
};

let GRID_SIZE = LEVELS[1].gridSize;
let COLS = canvas.width / GRID_SIZE;
let ROWS = canvas.height / GRID_SIZE;
let DECK_BOUNDS = LEVELS[1].deckBounds;
let TARGET_AREA = LEVELS[1].targetArea;

const gameState = {
  mode: "title", // "title" | "playing" | "completed" | "failed"
  level: 1,
  timeRemaining: null,
  activations: 0,
  capturedCells: new Set(), // "col,row" keys
  laneCaptured: [new Set(), new Set()], // Level 3 per-lane captured cells
  zoneCaptured: [new Set(), new Set(), new Set()], // Level 5 per-zone captured cells
};

const player = {
  col: 12,
  row: 11,
  x: 12 * GRID_SIZE,
  y: 11 * GRID_SIZE,
  targetCol: 12,
  targetRow: 11,
  radius: 10,
  speed: 260,
};

const tracedPath = [{ col: player.col, row: player.row }];
const completedLoops = [];

// Movable boundary wheels on the galleon deck
const boundaryWheels = [
  { col: 8, row: 10, x: 8 * GRID_SIZE, y: 10 * GRID_SIZE, dirCol: 1, dirRow: 0, speed: 75, angle: 0 },
  { col: 15, row: 12, x: 15 * GRID_SIZE, y: 12 * GRID_SIZE, dirCol: -1, dirRow: 0, speed: 65, angle: 0 },
];

// Moving ballast obstacles for Level 2 & Level 3
const ballastObstacles = [
  { x: 0, y: 0, dirCol: 1, dirRow: 0, speed: 95, radius: 11, lane: 0 },
  { x: 0, y: 0, dirCol: -1, dirRow: 0, speed: 140, radius: 12, lane: 0 },
  { x: 0, y: 0, dirCol: 0, dirRow: 1, speed: 115, radius: 11, lane: 0 },
];

const LEVEL3_LANES = [
  { name: "Upper Lane", minCol: 5, maxCol: 27, minRow: 9, maxRow: 12, targetArea: 12 },
  { name: "Lower Lane", minCol: 5, maxCol: 27, minRow: 15, maxRow: 18, targetArea: 16 },
];

const LEVEL5_ZONES = [
  { name: "Stern", minCol: 5, maxCol: 12, minRow: 9, maxRow: 18, targetArea: 10 },
  { name: "Midship", minCol: 12, maxCol: 20, minRow: 9, maxRow: 18, targetArea: 14 },
  { name: "Bow", minCol: 20, maxCol: 27, minRow: 9, maxRow: 18, targetArea: 16 },
];

// Mechanical maze barriers for Level 4 (grid cell blocks creating narrow paths)
const LEVEL4_BARRIERS = [
  { minCol: 8, maxCol: 14, minRow: 10, maxRow: 11 },
  { minCol: 17, maxCol: 24, minRow: 10, maxRow: 11 },
  { minCol: 11, maxCol: 13, minRow: 12, maxRow: 16 },
  { minCol: 19, maxCol: 21, minRow: 12, maxRow: 16 },
  { minCol: 7, maxCol: 16, minRow: 16, maxRow: 17 },
];

// Rotating gears and timed moving barriers for Level 4
const level4Gears = [
  { col: 15, row: 11, radius: 14, angle: 0, speed: 2.2 },
  { col: 9, row: 14, radius: 14, angle: 0, speed: -2.8 },
  { col: 23, row: 14, radius: 14, angle: 0, speed: 2.5 },
];

const level4TimedBarriers = [
  { minCol: 14, maxCol: 17, minRow: 12, maxRow: 13, period: 3.2, timer: 0, isClosed: true },
  { minCol: 16, maxCol: 19, minRow: 15, maxRow: 16, period: 4.5, timer: 1.5, isClosed: false },
];

// Moving conveyors for Level 2
const conveyors = [
  { minCol: 8, maxCol: 14, row: 11, dir: 1, speed: 55, phase: 0, activations: 0, activeWheels: new Set() },
  { minCol: 12, maxCol: 20, row: 13, dir: -1, speed: 55, phase: 0, activations: 0, activeWheels: new Set() },
  { minCol: 16, maxCol: 24, row: 15, dir: 1, speed: 55, phase: 0, activations: 0, activeWheels: new Set() },
];

const keysPressed = new Set();
let lastTimestamp = 0;
let warningBannerTimer = 0;
let warningBannerText = "Ballast Collision! Tracing path reset — Try again";
let lowTimeTriggered = false;

// Lightweight Web Audio API sound effects
let audioCtx = null;
function playSound(type) {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;

    if (type === "capture") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.14);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (type === "hit") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.18);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === "win") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      osc.frequency.setValueAtTime(783.99, now + 0.16);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (type === "reverse") {
      osc.type = "square";
      osc.frequency.setValueAtTime(320, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    }
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

function drawOceanBackground(width, height) {
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, "#0b3554");
  oceanGrad.addColorStop(0.55, "#062136");
  oceanGrad.addColorStop(1, "#03111d");
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle underwater light shafts from the surface
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const x = 140 + i * 210;
    const rayGrad = ctx.createLinearGradient(x, 0, x + 90, height * 0.8);
    rayGrad.addColorStop(0, "rgba(120, 215, 240, 0.08)");
    rayGrad.addColorStop(1, "rgba(120, 215, 240, 0)");
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(x - 30, 0);
    ctx.lineTo(x + 60, 0);
    ctx.lineTo(x + 170, height * 0.85);
    ctx.lineTo(x + 20, height * 0.85);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSeabed(width, height) {
  const sandGrad = ctx.createLinearGradient(0, height - 95, 0, height);
  sandGrad.addColorStop(0, "#1c333c");
  sandGrad.addColorStop(1, "#0e1d24");
  ctx.fillStyle = sandGrad;

  ctx.beginPath();
  ctx.moveTo(0, height - 65);
  ctx.bezierCurveTo(width * 0.25, height - 90, width * 0.6, height - 45, width, height - 72);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
}

function drawSunkenShip(width, height) {
  ctx.save();
  // Position and tilt the sunken galleon on the seabed
  ctx.translate(width * 0.5, height - 118);
  ctx.rotate(-0.09);

  // Hull shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 62, 235, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main hull
  const hullGrad = ctx.createLinearGradient(-220, -40, 220, 60);
  hullGrad.addColorStop(0, "#2f241d");
  hullGrad.addColorStop(0.5, "#3f3026");
  hullGrad.addColorStop(1, "#241b16");
  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = "#5c4637";
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(-210, -25);
  ctx.lineTo(-175, 48);
  ctx.quadraticCurveTo(0, 68, 180, 44);
  ctx.lineTo(225, -35);
  ctx.lineTo(175, -35);
  ctx.lineTo(155, -18);
  ctx.lineTo(-140, -18);
  ctx.lineTo(-165, -42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stern & forecastle deck planks
  ctx.strokeStyle = "rgba(20, 14, 10, 0.55)";
  ctx.lineWidth = 1.5;
  for (let y = 0; y <= 30; y += 15) {
    ctx.beginPath();
    ctx.moveTo(-185 + y * 0.5, y);
    ctx.lineTo(195 - y * 0.5, y);
    ctx.stroke();
  }

  // Portholes
  ctx.fillStyle = "#102736";
  ctx.strokeStyle = "#6e5544";
  ctx.lineWidth = 2;
  for (let x = -110; x <= 110; x += 55) {
    ctx.beginPath();
    ctx.arc(x, 12, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Broken main mast
  ctx.strokeStyle = "#3c2d23";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-10, -18);
  ctx.lineTo(-18, -185);
  ctx.stroke();

  // Crossbeam & tattered sail
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-85, -135);
  ctx.lineTo(55, -125);
  ctx.stroke();

  ctx.fillStyle = "rgba(180, 195, 190, 0.16)";
  ctx.beginPath();
  ctx.moveTo(-80, -133);
  ctx.lineTo(50, -124);
  ctx.quadraticCurveTo(35, -75, 15, -60);
  ctx.lineTo(-25, -78);
  ctx.lineTo(-65, -55);
  ctx.closePath();
  ctx.fill();

  // Broken foremast
  ctx.strokeStyle = "#3c2d23";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(105, -20);
  ctx.lineTo(118, -120);
  ctx.stroke();

  if (gameState.level === 2) {
    // Level 2: larger twin-deck galleon with reinforced stern castle & cannon ports
    ctx.fillStyle = "#2b2019";
    ctx.strokeStyle = "#6e5544";
    ctx.lineWidth = 2;
    ctx.fillRect(-215, -58, 70, 32);
    ctx.strokeRect(-215, -58, 70, 32);

    ctx.fillStyle = "#0e1e29";
    for (let x = -145; x <= 145; x += 48) {
      ctx.fillRect(x - 6, 26, 12, 10);
    }
  }

  ctx.restore();
}

function drawGrid(width, height) {
  ctx.save();

  // Full-canvas equal-sized cell grid
  for (let x = 0; x <= width; x += GRID_SIZE) {
    const isMajor = x % (GRID_SIZE * 4) === 0;
    ctx.strokeStyle = isMajor ? "rgba(79, 209, 197, 0.18)" : "rgba(79, 209, 197, 0.08)";
    ctx.lineWidth = isMajor ? 1.1 : 0.75;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let y = 0; y <= height; y += GRID_SIZE) {
    const isMajor = y % (GRID_SIZE * 4) === 0;
    ctx.strokeStyle = isMajor ? "rgba(79, 209, 197, 0.18)" : "rgba(79, 209, 197, 0.08)";
    ctx.lineWidth = isMajor ? 1.1 : 0.75;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Highlighted visible grid on the galleon deck
  if (gameState.level === 3) {
    for (const lane of LEVEL3_LANES) {
      const lx = lane.minCol * GRID_SIZE;
      const ly = lane.minRow * GRID_SIZE;
      const lw = (lane.maxCol - lane.minCol) * GRID_SIZE;
      const lh = (lane.maxRow - lane.minRow) * GRID_SIZE;

      ctx.fillStyle = "rgba(230, 184, 92, 0.08)";
      ctx.fillRect(lx, ly, lw, lh);

      ctx.strokeStyle = "rgba(230, 184, 92, 0.4)";
      ctx.lineWidth = 1.25;
      for (let c = lane.minCol; c <= lane.maxCol; c++) {
        ctx.beginPath();
        ctx.moveTo(c * GRID_SIZE, ly);
        ctx.lineTo(c * GRID_SIZE, ly + lh);
        ctx.stroke();
      }
      for (let r = lane.minRow; r <= lane.maxRow; r++) {
        ctx.beginPath();
        ctx.moveTo(lx, r * GRID_SIZE);
        ctx.lineTo(lx + lw, r * GRID_SIZE);
        ctx.stroke();
      }
    }

    // Central timber bulkhead separating the two lanes
    ctx.fillStyle = "rgba(20, 14, 10, 0.72)";
    ctx.fillRect(5 * GRID_SIZE, 12 * GRID_SIZE, 22 * GRID_SIZE, 3 * GRID_SIZE);
  } else {
    const deckX = DECK_BOUNDS.minCol * GRID_SIZE;
    const deckY = DECK_BOUNDS.minRow * GRID_SIZE;
    const deckW = (DECK_BOUNDS.maxCol - DECK_BOUNDS.minCol) * GRID_SIZE;
    const deckH = (DECK_BOUNDS.maxRow - DECK_BOUNDS.minRow) * GRID_SIZE;

    ctx.fillStyle = "rgba(230, 184, 92, 0.06)";
    ctx.fillRect(deckX, deckY, deckW, deckH);

    ctx.strokeStyle = "rgba(230, 184, 92, 0.35)";
    ctx.lineWidth = 1.25;
    for (let c = DECK_BOUNDS.minCol; c <= DECK_BOUNDS.maxCol; c++) {
      const x = c * GRID_SIZE;
      ctx.beginPath();
      ctx.moveTo(x, deckY);
      ctx.lineTo(x, deckY + deckH);
      ctx.stroke();
    }
    for (let r = DECK_BOUNDS.minRow; r <= DECK_BOUNDS.maxRow; r++) {
      const y = r * GRID_SIZE;
      ctx.beginPath();
      ctx.moveTo(deckX, y);
      ctx.lineTo(deckX + deckW, y);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawLevel4Maze() {
  if (gameState.level < 4) return;

  ctx.save();
  for (const b of LEVEL4_BARRIERS) {
    const x = b.minCol * GRID_SIZE;
    const y = b.minRow * GRID_SIZE;
    const w = (b.maxCol - b.minCol) * GRID_SIZE;
    const h = (b.maxRow - b.minRow) * GRID_SIZE;

    ctx.fillStyle = "#1c262e";
    ctx.strokeStyle = "#e6b85c";
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
  }

  // Timed moving barriers
  for (const tb of level4TimedBarriers) {
    const x = tb.minCol * GRID_SIZE;
    const y = tb.minRow * GRID_SIZE;
    const w = (tb.maxCol - tb.minCol) * GRID_SIZE;
    const h = (tb.maxRow - tb.minRow) * GRID_SIZE;

    if (tb.isClosed) {
      ctx.fillStyle = "rgba(200, 70, 70, 0.75)";
      ctx.strokeStyle = "#ffd984";
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
    } else {
      ctx.strokeStyle = "rgba(79, 209, 197, 0.35)";
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);
    }
  }

  // Rotating gears
  for (const gear of level4Gears) {
    const gx = gear.col * GRID_SIZE;
    const gy = gear.row * GRID_SIZE;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(gear.angle);

    ctx.fillStyle = "#b8893a";
    ctx.strokeStyle = "#ffd984";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(-3, -gear.radius - 4, 6, 6);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, gear.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#1c262e";
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function isBlockedByMazeBarrier(col, row) {
  if (gameState.level < 4) return false;
  const staticBlocked = LEVEL4_BARRIERS.some(
    (b) => col > b.minCol && col < b.maxCol && row > b.minRow && row < b.maxRow
  );
  if (staticBlocked) return true;

  return level4TimedBarriers.some(
    (tb) => tb.isClosed && col > tb.minCol && col < tb.maxCol && row > tb.minRow && row < tb.maxRow
  );
}

function drawCapturedTerritory() {
  if (gameState.capturedCells.size === 0) return;

  ctx.save();
  ctx.fillStyle = "rgba(79, 209, 197, 0.28)";
  ctx.strokeStyle = "rgba(79, 209, 197, 0.65)";
  ctx.lineWidth = 1;

  for (const key of gameState.capturedCells) {
    const [col, row] = key.split(",").map(Number);
    const x = col * GRID_SIZE;
    const y = row * GRID_SIZE;
    ctx.fillRect(x + 1, y + 1, GRID_SIZE - 2, GRID_SIZE - 2);
    ctx.strokeRect(x + 1, y + 1, GRID_SIZE - 2, GRID_SIZE - 2);
  }
  ctx.restore();
}

function drawTracedPath() {
  if (tracedPath.length === 0) return;

  ctx.save();
  ctx.strokeStyle = "#ffd984";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(tracedPath[0].col * GRID_SIZE, tracedPath[0].row * GRID_SIZE);
  for (let i = 1; i < tracedPath.length; i++) {
    ctx.lineTo(tracedPath[i].col * GRID_SIZE, tracedPath[i].row * GRID_SIZE);
  }
  ctx.lineTo(player.x, player.y);
  ctx.stroke();

  // Draw vertex nodes along the traced boundary
  ctx.fillStyle = "#4fd1c5";
  for (const pt of tracedPath) {
    ctx.beginPath();
    ctx.arc(pt.col * GRID_SIZE, pt.row * GRID_SIZE, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawCompletedLoops() {
  if (completedLoops.length === 0) return;

  ctx.save();
  ctx.strokeStyle = "#4fd1c5";
  ctx.lineWidth = 3.5;
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(79, 209, 197, 0.6)";
  ctx.shadowBlur = 8;

  for (const loop of completedLoops) {
    if (loop.length < 3) continue;
    ctx.beginPath();
    ctx.moveTo(loop[0].col * GRID_SIZE, loop[0].row * GRID_SIZE);
    for (let i = 1; i < loop.length; i++) {
      ctx.lineTo(loop[i].col * GRID_SIZE, loop[i].row * GRID_SIZE);
    }
    ctx.closePath();
    ctx.stroke();
  }

  ctx.restore();
}

function drawConveyors() {
  if (gameState.level < 2) return;

  for (const conv of conveyors) {
    const x1 = conv.minCol * GRID_SIZE;
    const x2 = conv.maxCol * GRID_SIZE;
    const y = conv.row * GRID_SIZE;

    ctx.save();
    // Conveyor belt track
    ctx.fillStyle = "rgba(230, 184, 92, 0.14)";
    ctx.strokeStyle = "rgba(230, 184, 92, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(x1, y - 9, x2 - x1, 18);
    ctx.strokeRect(x1, y - 9, x2 - x1, 18);

    // Animated directional chevrons
    ctx.strokeStyle = "#ffd984";
    ctx.lineWidth = 1.8;
    const spacing = 24;
    const offset = ((conv.phase % spacing) + spacing) % spacing;

    for (let x = x1 + offset; x < x2 - 8; x += spacing) {
      ctx.beginPath();
      if (conv.dir > 0) {
        ctx.moveTo(x - 4, y - 4);
        ctx.lineTo(x + 2, y);
        ctx.lineTo(x - 4, y + 4);
      } else {
        ctx.moveTo(x + 4, y - 4);
        ctx.lineTo(x - 2, y);
        ctx.lineTo(x + 4, y + 4);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBoundaryWheels() {
  for (const wheel of boundaryWheels) {
    ctx.save();
    ctx.translate(wheel.x, wheel.y);
    ctx.rotate(wheel.angle);

    // Outer brass rim
    ctx.strokeStyle = "#e6b85c";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();

    // Spokes
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
      ctx.stroke();
    }

    // Center hub
    ctx.fillStyle = "#ffd984";
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawBallastObstacles() {
  if (gameState.level < 2) return;

  for (const obs of ballastObstacles) {
    ctx.save();
    ctx.translate(obs.x, obs.y);

    // Warning aura
    ctx.strokeStyle = "rgba(255, 107, 107, 0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, obs.radius + 3, 0, Math.PI * 2);
    ctx.stroke();

    // Heavy iron ballast weight
    const grad = ctx.createRadialGradient(-3, -3, 2, 0, 0, obs.radius);
    grad.addColorStop(0, "#6c7a89");
    grad.addColorStop(1, "#1e272e");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, obs.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);

  // Outer glow ring
  ctx.strokeStyle = "rgba(79, 209, 197, 0.9)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshair ticks
  ctx.strokeStyle = "rgba(255, 217, 132, 0.95)";
  ctx.lineWidth = 1.5;
  const tick = player.radius + 5;
  ctx.beginPath();
  ctx.moveTo(-tick, 0);
  ctx.lineTo(-player.radius + 3, 0);
  ctx.moveTo(player.radius - 3, 0);
  ctx.lineTo(tick, 0);
  ctx.moveTo(0, -tick);
  ctx.lineTo(0, -player.radius + 3);
  ctx.moveTo(0, player.radius - 3);
  ctx.lineTo(0, tick);
  ctx.stroke();

  // Center dot
  ctx.fillStyle = "#ffd984";
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function clampGridCoord(col, row) {
  return {
    col: Math.max(0, Math.min(COLS, col)),
    row: Math.max(0, Math.min(ROWS, row)),
  };
}

function isPointInPolygon(px, py, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].col;
    const yi = polygon[i].row;
    const xj = polygon[j].col;
    const yj = polygon[j].row;

    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function captureEnclosedTerritory(loopStartIndex) {
  const polygon = tracedPath.slice(loopStartIndex);
  if (polygon.length < 4) return;

  completedLoops.push(polygon.map((pt) => ({ col: pt.col, row: pt.row })));

  let newlyCaptured = 0;
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      if (isPointInPolygon(c + 0.5, r + 0.5, polygon)) {
        const key = `${c},${r}`;
        if (!gameState.capturedCells.has(key)) {
          gameState.capturedCells.add(key);
          newlyCaptured++;
        }
        if (gameState.level === 3) {
          LEVEL3_LANES.forEach((lane, idx) => {
            if (c >= lane.minCol && c < lane.maxCol && r >= lane.minRow && r < lane.maxRow) {
              gameState.laneCaptured[idx].add(key);
            }
          });
        } else if (gameState.level === 5) {
          LEVEL5_ZONES.forEach((zone, idx) => {
            if (c >= zone.minCol && c < zone.maxCol && r >= zone.minRow && r < zone.maxRow) {
              gameState.zoneCaptured[idx].add(key);
            }
          });
        }
      }
    }
  }

  const currentArea = gameState.capturedCells.size;
  let levelCompleted = false;

  if (gameState.level === 3) {
    gameState.activations += 1;
    activationDisplay.textContent = `Activations: ${gameState.activations}`;

    // Reverse adjacent conveyor directions after every third mechanism activation
    if (gameState.activations % 3 === 0) {
      conveyors[0].dir *= -1;
      conveyors[2].dir *= -1;
      warningBannerText = "Conveyor Direction Reversed!";
      warningBannerTimer = 2.2;
      statusText.textContent = "Conveyor direction reversed!";
      playSound("reverse");
    }

    const upperCount = gameState.laneCaptured[0].size;
    const lowerCount = gameState.laneCaptured[1].size;
    const upperTarget = LEVEL3_LANES[0].targetArea;
    const lowerTarget = LEVEL3_LANES[1].targetArea;
    currentAreaDisplay.textContent = `Current: Upper ${upperCount}/${upperTarget} | Lower ${lowerCount}/${lowerTarget}`;
    levelCompleted = upperCount === upperTarget && lowerCount === lowerTarget;
  } else if (gameState.level === 5) {
    gameState.activations += 1;
    if (gameState.activations % 3 === 0) {
      conveyors[0].dir *= -1;
      conveyors[2].dir *= -1;
      warningBannerText = "Conveyor Direction Reversed!";
      warningBannerTimer = 2.2;
      statusText.textContent = "Conveyor direction reversed!";
      playSound("reverse");
    }
    const counts = gameState.zoneCaptured.map((s) => s.size);
    const targets = LEVEL5_ZONES.map((z) => z.targetArea);
    currentAreaDisplay.textContent = `Current: ${counts[0]}/${targets[0]} | ${counts[1]}/${targets[1]} | ${counts[2]}/${targets[2]}`;
    levelCompleted = counts.every((cnt, idx) => cnt === targets[idx]);
  } else {
    currentAreaDisplay.textContent = `Current Area: ${currentArea} cells`;
    levelCompleted = currentArea === TARGET_AREA;
  }

  if (levelCompleted) {
    gameState.mode = "completed";
    playSound("win");
    statusText.textContent = `Level ${gameState.level} Completed!`;
    completeTitle.textContent =
      gameState.level === 5 ? "Victory! All 5 Levels Completed!" : `Level ${gameState.level} Completed!`;
    completeSummary.textContent =
      gameState.level === 5
        ? "You conquered the final galleon deck and enclosed all 3 target territories!"
        : gameState.level === 3
        ? `You measured both lane territories (${LEVEL3_LANES[0].targetArea} & ${LEVEL3_LANES[1].targetArea} cells) within the time limit!`
        : gameState.timeRemaining !== null
        ? `You measured the exact target area of ${TARGET_AREA} cells within the time limit!`
        : `You measured the exact target area of ${TARGET_AREA} cells on the galleon deck.`;

    if (gameState.level < 5) {
      nextLevelButton.textContent = `Start Level ${gameState.level + 1}`;
      nextLevelButton.dataset.nextLevel = String(gameState.level + 1);
      nextLevelButton.style.display = "inline-block";
      playAgainButton.classList.add("hidden");
    } else {
      nextLevelButton.style.display = "none";
      playAgainButton.classList.remove("hidden");
    }
    levelCompleteOverlay.classList.remove("hidden");
  } else {
    playSound("capture");
    statusText.textContent =
      newlyCaptured > 0
        ? `Boundary completed! +${newlyCaptured} cells`
        : `Boundary completed!`;
  }
}

function recordGridVertex(col, row) {
  const last = tracedPath[tracedPath.length - 1];
  if (last && last.col === col && last.row === row) return;

  const existingIndex = tracedPath.findIndex((pt) => pt.col === col && pt.row === row);
  if (existingIndex !== -1 && tracedPath.length - existingIndex >= 4) {
    captureEnclosedTerritory(existingIndex);
    tracedPath.length = 0;
    tracedPath.push({ col, row });
    return;
  }

  tracedPath.push({ col, row });
}

function stepTowardGridTarget(dt) {
  const targetX = player.targetCol * GRID_SIZE;
  const targetY = player.targetRow * GRID_SIZE;
  const dx = targetX - player.x;
  const dy = targetY - player.y;

  // Move strictly along grid lines (horizontal first, then vertical)
  if (Math.abs(dx) > 0.5) {
    const step = Math.sign(dx) * Math.min(Math.abs(dx), player.speed * dt);
    player.x += step;
  } else {
    player.x = targetX;
    if (Math.abs(dy) > 0.5) {
      const step = Math.sign(dy) * Math.min(Math.abs(dy), player.speed * dt);
      player.y += step;
    } else {
      player.y = targetY;
    }
  }

  // Snap and record whenever we reach a grid vertex
  const atCol = Math.round(player.x / GRID_SIZE);
  const atRow = Math.round(player.y / GRID_SIZE);
  if (
    Math.abs(player.x - atCol * GRID_SIZE) < 0.5 &&
    Math.abs(player.y - atRow * GRID_SIZE) < 0.5
  ) {
    player.col = atCol;
    player.row = atRow;
    recordGridVertex(atCol, atRow);
  }
}

function updatePlayer(dt) {
  if (gameState.mode !== "playing") return;

  const atVertex =
    Math.abs(player.x - player.col * GRID_SIZE) < 0.5 &&
    Math.abs(player.y - player.row * GRID_SIZE) < 0.5;

  if (atVertex && player.col === player.targetCol && player.row === player.targetRow) {
    let dCol = 0;
    let dRow = 0;
    if (keysPressed.has("ArrowLeft")) dCol = -1;
    else if (keysPressed.has("ArrowRight")) dCol = 1;
    else if (keysPressed.has("ArrowUp")) dRow = -1;
    else if (keysPressed.has("ArrowDown")) dRow = 1;

    if (dCol !== 0 || dRow !== 0) {
      const next = clampGridCoord(player.col + dCol, player.row + dRow);
      if (!isBlockedByMazeBarrier(next.col, next.row)) {
        player.targetCol = next.col;
        player.targetRow = next.row;
      }
    }
  }

  stepTowardGridTarget(dt);
}

function updateConveyors(dt) {
  if (gameState.mode !== "playing" || gameState.level < 2) return;

  for (let i = 0; i < conveyors.length; i++) {
    const conv = conveyors[i];
    conv.phase += conv.dir * conv.speed * dt;

    const x1 = conv.minCol * GRID_SIZE;
    const x2 = conv.maxCol * GRID_SIZE;
    const y = conv.row * GRID_SIZE;

    for (let wIdx = 0; wIdx < boundaryWheels.length; wIdx++) {
      const wheel = boundaryWheels[wIdx];
      const onBelt = wheel.x >= x1 && wheel.x <= x2 && Math.abs(wheel.y - y) < GRID_SIZE * 0.6;

      if (onBelt) {
        if (!conv.activeWheels.has(wIdx)) {
          conv.activeWheels.add(wIdx);
          conv.activations += 1;

          // Reverse adjacent conveyor directions after every third activation
          if (conv.activations % 3 === 0) {
            if (i - 1 >= 0) conveyors[i - 1].dir *= -1;
            if (i + 1 < conveyors.length) conveyors[i + 1].dir *= -1;
          }
        }
      } else {
        conv.activeWheels.delete(wIdx);
      }
    }
  }
}

function updateBoundaryWheels(dt) {
  if (gameState.mode !== "playing") return;

  const minX = DECK_BOUNDS.minCol * GRID_SIZE;
  const maxX = DECK_BOUNDS.maxCol * GRID_SIZE;
  const minY = DECK_BOUNDS.minRow * GRID_SIZE;
  const maxY = DECK_BOUNDS.maxRow * GRID_SIZE;

  for (const wheel of boundaryWheels) {
    let conveyorPushX = 0;
    if (gameState.level === 2) {
      for (const conv of conveyors) {
        const x1 = conv.minCol * GRID_SIZE;
        const x2 = conv.maxCol * GRID_SIZE;
        const y = conv.row * GRID_SIZE;
        if (wheel.x >= x1 && wheel.x <= x2 && Math.abs(wheel.y - y) < GRID_SIZE * 0.6) {
          conveyorPushX += conv.dir * conv.speed;
        }
      }
    }

    wheel.x += (wheel.dirCol * wheel.speed + conveyorPushX) * dt;
    wheel.y += wheel.dirRow * wheel.speed * dt;
    wheel.angle += (wheel.dirCol || wheel.dirRow) * 2.5 * dt;

    if (wheel.x <= minX) {
      wheel.x = minX;
      wheel.dirCol = 1;
    } else if (wheel.x >= maxX) {
      wheel.x = maxX;
      wheel.dirCol = -1;
    }

    if (wheel.y <= minY) {
      wheel.y = minY;
      wheel.dirRow = 1;
    } else if (wheel.y >= maxY) {
      wheel.y = maxY;
      wheel.dirRow = -1;
    }
  }
}

function updateBallastObstacles(dt) {
  if (gameState.mode !== "playing" || gameState.level < 2) return;

  for (const obs of ballastObstacles) {
    const bounds = gameState.level === 3 ? LEVEL3_LANES[obs.lane] : DECK_BOUNDS;
    const minX = bounds.minCol * GRID_SIZE;
    const maxX = bounds.maxCol * GRID_SIZE;
    const minY = bounds.minRow * GRID_SIZE;
    const maxY = bounds.maxRow * GRID_SIZE;
    const completedZones =
      gameState.level === 5
        ? LEVEL5_ZONES.filter((z, idx) => gameState.zoneCaptured[idx].size === z.targetArea).length
        : 0;
    const speedBoost =
      gameState.level === 5
        ? 1.6 + completedZones * 0.25
        : gameState.level === 4 && lowTimeTriggered
        ? 1.45
        : 1;

    obs.x += obs.dirCol * obs.speed * speedBoost * dt;
    obs.y += obs.dirRow * obs.speed * speedBoost * dt;

    if (obs.x <= minX) {
      obs.x = minX;
      obs.dirCol = 1;
    } else if (obs.x >= maxX) {
      obs.x = maxX;
      obs.dirCol = -1;
    }

    if (obs.y <= minY) {
      obs.y = minY;
      obs.dirRow = 1;
    } else if (obs.y >= maxY) {
      obs.y = maxY;
      obs.dirRow = -1;
    }

    // Check collision with player while tracing
    const dist = Math.hypot(player.x - obs.x, player.y - obs.y);
    if (dist < player.radius + obs.radius) {
      tracedPath.length = 0;
      tracedPath.push({ col: player.col, row: player.row });
      player.targetCol = player.col;
      player.targetRow = player.row;
      warningBannerText = "Ballast Collision! Tracing path reset — Try again";
      warningBannerTimer = 2.2;
      statusText.textContent = "Hit ballast! Trace reset — try again";
      playSound("hit");
    }
  }

  if (warningBannerTimer > 0) {
    warningBannerTimer = Math.max(0, warningBannerTimer - dt);
  }
}

function drawWarningBanner() {
  if (warningBannerTimer <= 0) return;

  ctx.save();
  const alpha = Math.min(1, warningBannerTimer);
  ctx.fillStyle = `rgba(180, 40, 40, ${0.85 * alpha})`;
  ctx.strokeStyle = `rgba(255, 130, 130, ${0.9 * alpha})`;
  ctx.lineWidth = 1.5;

  const boxW = 420;
  const boxH = 40;
  const x = (canvas.width - boxW) / 2;
  const y = 20;

  ctx.fillRect(x, y, boxW, boxH);
  ctx.strokeRect(x, y, boxW, boxH);

  ctx.fillStyle = `rgba(255, 240, 240, ${alpha})`;
  ctx.font = "600 15px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(warningBannerText, canvas.width / 2, y + boxH / 2);
  ctx.restore();
}

function render() {
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);

  drawOceanBackground(width, height);
  drawSeabed(width, height);
  drawSunkenShip(width, height);
  drawGrid(width, height);
  drawLevel4Maze();
  drawCapturedTerritory();
  drawCompletedLoops();
  drawTracedPath();
  drawConveyors();
  drawBoundaryWheels();
  drawBallastObstacles();
  drawPlayer();
  drawWarningBanner();
}

function updateTimer(dt) {
  if (gameState.mode !== "playing" || gameState.timeRemaining === null) return;

  gameState.timeRemaining = Math.max(0, gameState.timeRemaining - dt);
  timerDisplay.textContent = `Time: ${Math.ceil(gameState.timeRemaining)}s`;

  if (gameState.level === 4 && gameState.timeRemaining <= 15 && !lowTimeTriggered) {
    lowTimeTriggered = true;
    warningBannerText = "Low Time! Obstacles speeding up!";
    warningBannerTimer = 2.0;
    statusText.textContent = "Hurry! Obstacles are faster!";
  }

  if (gameState.timeRemaining <= 0) {
    if (gameState.level === 4) {
      startLevel(4);
      statusText.textContent = "Time's up! Level 4 restarted";
      return;
    }
    gameState.mode = "failed";
    statusText.textContent = "Game Over!";
    completeTitle.textContent = "Game Over";
    completeSummary.textContent = `Time's up on Level ${gameState.level}! Try again or restart from Level 1.`;
    nextLevelButton.textContent = `Retry Level ${gameState.level}`;
    nextLevelButton.dataset.nextLevel = String(gameState.level);
    nextLevelButton.style.display = "inline-block";
    playAgainButton.classList.remove("hidden");
    levelCompleteOverlay.classList.remove("hidden");
  }
}

function updateLevel4Obstacles(dt) {
  if (gameState.mode !== "playing" || gameState.level < 4) return;

  for (const tb of level4TimedBarriers) {
    tb.timer += dt;
    if (tb.timer >= tb.period) {
      tb.timer = 0;
      tb.isClosed = !tb.isClosed;
    }
  }

  const completedZones =
    gameState.level === 5
      ? LEVEL5_ZONES.filter((z, idx) => gameState.zoneCaptured[idx].size === z.targetArea).length
      : 0;
  const gearBoost = gameState.level === 5 ? 1.5 + completedZones * 0.25 : 1;
  for (const gear of level4Gears) {
    gear.angle += gear.speed * gearBoost * dt;
    const gx = gear.col * GRID_SIZE;
    const gy = gear.row * GRID_SIZE;
    if (Math.hypot(player.x - gx, player.y - gy) < player.radius + gear.radius) {
      tracedPath.length = 0;
      tracedPath.push({ col: player.col, row: player.row });
      player.targetCol = player.col;
      player.targetRow = player.row;
      warningBannerText = "Hit rotating gear! Trace reset — avoid gears";
      warningBannerTimer = 2.0;
      statusText.textContent = "Hit rotating gear! Trace reset";
    }
  }
}

function gameLoop(timestamp) {
  const dt = lastTimestamp ? Math.min((timestamp - lastTimestamp) / 1000, 0.05) : 0;
  lastTimestamp = timestamp;

  updateTimer(dt);
  updatePlayer(dt);
  updateConveyors(dt);
  updateBoundaryWheels(dt);
  updateBallastObstacles(dt);
  updateLevel4Obstacles(dt);
  render();

  requestAnimationFrame(gameLoop);
}

function startLevel(levelNumber) {
  const config = LEVELS[levelNumber] || LEVELS[1];
  GRID_SIZE = config.gridSize;
  COLS = canvas.width / GRID_SIZE;
  ROWS = canvas.height / GRID_SIZE;
  DECK_BOUNDS = config.deckBounds;
  TARGET_AREA = config.targetArea;

  gameState.mode = "playing";
  gameState.level = levelNumber;
  gameState.timeRemaining = config.timeLimit;
  lowTimeTriggered = false;
  gameState.activations = 0;
  gameState.capturedCells.clear();
  gameState.laneCaptured = [new Set(), new Set()];
  gameState.zoneCaptured = [new Set(), new Set(), new Set()];
  completedLoops.length = 0;

  if (levelNumber === 3) {
    activationDisplay.classList.remove("hidden");
    activationDisplay.textContent = "Activations: 0";
  } else {
    activationDisplay.classList.add("hidden");
  }

  if (gameState.timeRemaining !== null) {
    timerDisplay.classList.remove("hidden");
    timerDisplay.textContent = `Time: ${gameState.timeRemaining}s`;
  } else {
    timerDisplay.classList.add("hidden");
  }

  const startCol = Math.floor((DECK_BOUNDS.minCol + DECK_BOUNDS.maxCol) / 2);
  const startRow = Math.floor((DECK_BOUNDS.minRow + DECK_BOUNDS.maxRow) / 2);
  player.col = startCol;
  player.row = startRow;
  player.targetCol = startCol;
  player.targetRow = startRow;
  player.x = startCol * GRID_SIZE;
  player.y = startRow * GRID_SIZE;

  tracedPath.length = 0;
  tracedPath.push({ col: startCol, row: startRow });

  boundaryWheels[0].x = (DECK_BOUNDS.minCol + 2) * GRID_SIZE;
  boundaryWheels[0].y = (DECK_BOUNDS.minRow + 1) * GRID_SIZE;
  boundaryWheels[1].x = (DECK_BOUNDS.maxCol - 2) * GRID_SIZE;
  boundaryWheels[1].y = (DECK_BOUNDS.maxRow - 1) * GRID_SIZE;

  if (levelNumber === 2) {
    ballastObstacles[0].x = (DECK_BOUNDS.minCol + 3) * GRID_SIZE;
    ballastObstacles[0].y = (DECK_BOUNDS.minRow + 2) * GRID_SIZE;
    ballastObstacles[0].speed = 95;
    ballastObstacles[0].lane = 0;

    ballastObstacles[1].x = (DECK_BOUNDS.maxCol - 3) * GRID_SIZE;
    ballastObstacles[1].y = (DECK_BOUNDS.minRow + 5) * GRID_SIZE;
    ballastObstacles[1].speed = 140;
    ballastObstacles[1].lane = 0;

    ballastObstacles[2].x = (DECK_BOUNDS.minCol + 10) * GRID_SIZE;
    ballastObstacles[2].y = (DECK_BOUNDS.minRow + 1) * GRID_SIZE;
    ballastObstacles[2].speed = 115;
    ballastObstacles[2].lane = 0;
  } else if (levelNumber === 3 || levelNumber === 4 || levelNumber === 5) {
    // Upper lane / maze obstacles
    ballastObstacles[0].x = (LEVEL3_LANES[0].minCol + 4) * GRID_SIZE;
    ballastObstacles[0].y = (LEVEL3_LANES[0].minRow + 1) * GRID_SIZE;
    ballastObstacles[0].dirCol = 1;
    ballastObstacles[0].dirRow = 0;
    ballastObstacles[0].speed = 130;
    ballastObstacles[0].lane = 0;

    // Lower lane / maze obstacles
    ballastObstacles[1].x = (LEVEL3_LANES[1].maxCol - 4) * GRID_SIZE;
    ballastObstacles[1].y = (LEVEL3_LANES[1].minRow + 1) * GRID_SIZE;
    ballastObstacles[1].dirCol = -1;
    ballastObstacles[1].dirRow = 0;
    ballastObstacles[1].speed = 155;
    ballastObstacles[1].lane = 1;

    ballastObstacles[2].x = (LEVEL3_LANES[1].minCol + 9) * GRID_SIZE;
    ballastObstacles[2].y = (LEVEL3_LANES[1].minRow + 2) * GRID_SIZE;
    ballastObstacles[2].dirCol = 0;
    ballastObstacles[2].dirRow = 1;
    ballastObstacles[2].speed = 110;
    ballastObstacles[2].lane = 1;
  }

  startOverlay.classList.add("hidden");
  levelCompleteOverlay.classList.add("hidden");
  playAgainButton.classList.add("hidden");
  hud.classList.remove("hidden");
  levelDisplay.textContent = `Level ${levelNumber}`;
  if (levelNumber === 3) {
    targetAreaDisplay.textContent = `Targets: Upper ${LEVEL3_LANES[0].targetArea} | Lower ${LEVEL3_LANES[1].targetArea}`;
    currentAreaDisplay.textContent = `Current: Upper 0/${LEVEL3_LANES[0].targetArea} | Lower 0/${LEVEL3_LANES[1].targetArea}`;
  } else if (levelNumber === 5) {
    const t = LEVEL5_ZONES.map((z) => z.targetArea);
    targetAreaDisplay.textContent = `Targets: ${t[0]} | ${t[1]} | ${t[2]}`;
    currentAreaDisplay.textContent = `Current: 0/${t[0]} | 0/${t[1]} | 0/${t[2]}`;
  } else {
    targetAreaDisplay.textContent = `Target Area: ${TARGET_AREA} cells`;
    currentAreaDisplay.textContent = `Current Area: 0 cells`;
  }
  statusText.textContent = "Use Arrow Keys or Mouse to trace";
}

window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
    if (gameState.mode === "playing") {
      e.preventDefault();
    }
    keysPressed.add(e.key);
  } else if (gameState.mode === "playing" && e.key === " ") {
    e.preventDefault();
    for (const wheel of boundaryWheels) {
      wheel.dirCol *= -1;
    }
  }
});

window.addEventListener("keyup", (e) => {
  keysPressed.delete(e.key);
});

canvas.addEventListener("mousemove", (e) => {
  if (gameState.mode !== "playing") return;
  const rect = canvas.getBoundingClientRect();
  const mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
  const mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  const snapped = clampGridCoord(
    Math.round(mouseX / GRID_SIZE),
    Math.round(mouseY / GRID_SIZE)
  );
  player.targetCol = snapped.col;
  player.targetRow = snapped.row;
});

startButton.addEventListener("click", () => {
  startLevel(1);
});

nextLevelButton.addEventListener("click", () => {
  const next = Number(nextLevelButton.dataset.nextLevel || 2);
  startLevel(next);
});

playAgainButton.addEventListener("click", () => {
  startLevel(1);
});

restartButton.addEventListener("click", () => {
  startLevel(gameState.level);
});

requestAnimationFrame(gameLoop);
