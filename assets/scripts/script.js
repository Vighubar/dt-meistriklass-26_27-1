const BLOCK_AMOUNT = 60;
const BLOCK_SIZE = 100;
const GAP = 100;
const JUMP_CHANCE = 0.25;
const NEIGHBOUR_OFFSETS = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

function initPage() {
  const canvas = document.getElementById("canvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");

  drawInkBlob(ctx, canvas.width / 2, canvas.height / 2, 280);
}

document.addEventListener("DOMContentLoaded", initPage);

function drawInkBlob(ctx, cx, cy, radius) {
  const lobes = 7 + Math.floor(Math.random() * 5);
  const spin = Math.random() * Math.PI * 2;
  const points = [];

  for (let i = 0; i < lobes; i++) {
    const angle = spin + (i / lobes) * Math.PI * 2;
    const r = radius * (0.55 + Math.random() * 0.9);
    points.push({
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    });
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);

  for (let i = 0; i < lobes; i++) {
    const p0 = points[(i - 1 + lobes) % lobes];
    const p1 = points[i];
    const p2 = points[(i + 1) % lobes];
    const p3 = points[(i + 2) % lobes];
    ctx.bezierCurveTo(
      p1.x + (p2.x - p0.x) / 6,
      p1.y + (p2.y - p0.y) / 6,
      p2.x - (p3.x - p1.x) / 6,
      p2.y - (p3.y - p1.y) / 6,
      p2.x,
      p2.y,
    );
  }

  ctx.closePath();
  ctx.fill();
}
