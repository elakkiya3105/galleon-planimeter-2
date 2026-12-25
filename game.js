const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const startOverlay = document.getElementById("startOverlay");
const startButton = document.getElementById("startButton");
const hud = document.getElementById("hud");
const levelDisplay = document.getElementById("levelDisplay");
const statusText = document.getElementById("statusText");

const GRID_SIZE = 40;

const gameState = {
  mode: "title", // "title" | "playing"
  level: 1,
};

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

  ctx.restore();
}

function drawGrid(width, height) {
  ctx.save();

  for (let x = 0; x <= width; x += GRID_SIZE) {
    const isMajor = x % (GRID_SIZE * 4) === 0;
    ctx.strokeStyle = isMajor ? "rgba(79, 209, 197, 0.24)" : "rgba(79, 209, 197, 0.1)";
    ctx.lineWidth = isMajor ? 1.2 : 0.75;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let y = 0; y <= height; y += GRID_SIZE) {
    const isMajor = y % (GRID_SIZE * 4) === 0;
    ctx.strokeStyle = isMajor ? "rgba(79, 209, 197, 0.24)" : "rgba(79, 209, 197, 0.1)";
    ctx.lineWidth = isMajor ? 1.2 : 0.75;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  ctx.restore();
}

function render() {
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);

  drawOceanBackground(width, height);
  drawSeabed(width, height);
  drawSunkenShip(width, height);
  drawGrid(width, height);
}

function startLevel(levelNumber) {
  gameState.mode = "playing";
  gameState.level = levelNumber;

  startOverlay.classList.add("hidden");
  hud.classList.remove("hidden");
  levelDisplay.textContent = `Level ${levelNumber}`;
  statusText.textContent = "Level 1 active — Ready to trace";

  render();
}

startButton.addEventListener("click", () => {
  startLevel(1);
});

// Initial render on load
render();
