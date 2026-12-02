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
  const grid = createGrid(BLOCK_AMOUNT);
  const stepX = (canvas.width - BLOCK_SIZE) / Math.max(BLOCK_AMOUNT - 1, 1);
  const stepY = (canvas.height - BLOCK_SIZE) / Math.max(BLOCK_AMOUNT - 1, 1);
  let block = null;

  TIME.on("second", (t) => {
    if (block && t.hour !== block.hour) {
      grid.forEach((row) => row.fill(false));
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      block = null;
    }

    if (!block || t.minute !== block.minute) {
      const { x, y } = pickBlock(grid, block);
      grid[y][x] = true;
      block = { x, y, minute: t.minute, hour: t.hour };
    }

    drawBlock(
      ctx,
      block.x * stepX - GAP / 2,
      block.y * stepY - GAP / 2,
      BLOCK_SIZE,
      BLOCK_SIZE,
      "red",
    );
  });
}

document.addEventListener("DOMContentLoaded", initPage);

function createGrid(blockAmount) {
  return Array.from({ length: blockAmount }, () =>
    Array(blockAmount).fill(false),
  );
}

function pickBlock(grid, previous) {
  if (!previous)
    return {
      x: grid.length - 1,
      y: Math.floor(Math.random() * grid.length),
    };

  if (Math.random() >= JUMP_CHANCE) {
    const neighbours = NEIGHBOUR_OFFSETS.map(([dx, dy]) => ({
      x: previous.x + dx,
      y: previous.y + dy,
    })).filter(({ x, y }) => grid[y]?.[x] === false);

    if (neighbours.length)
      return neighbours[Math.floor(Math.random() * neighbours.length)];
  }

  const free = grid.flatMap((row, y) =>
    row.flatMap((isPainted, x) => (isPainted ? [] : [{ x, y }])),
  );
  if (!free.length)
    return {
      x: Math.floor(Math.random() * grid.length),
      y: Math.floor(Math.random() * grid.length),
    };

  return free[Math.floor(Math.random() * free.length)];
}

function drawBlock(ctx, x, y, width, height, color) {
  const size = Math.random() * (width / 2);
  const shape = {
    isCircle: Math.random() < 0.5,
    x: x + Math.random() * (width / 2),
    y: y + Math.random() * height,
    size,
    color: color,
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();

  drawShape(ctx, shape);
  ctx.translate(2 * x + width, 0);
  ctx.scale(-1, 1);
  drawShape(ctx, shape);

  ctx.restore();
}

function drawShape(ctx, { isCircle, x, y, size, color }) {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (isCircle) ctx.arc(x, y, size / 2, 0, Math.PI * 2);
  else ctx.rect(x - size / 2, y - size / 2, size, size);
  ctx.fill();
}
