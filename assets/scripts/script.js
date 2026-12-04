function initPage() {
  const canvas = document.getElementById("canvas");
  if (canvas) paintCanvas(canvas, TIME);
}

document.addEventListener("DOMContentLoaded", initPage);

function inkBlob(cx, cy, radius) {
  const lobes = 7 + Math.floor(Math.random() * 5);
  const spin = Math.random() * Math.PI * 2;
  return Array.from({ length: lobes }, (_, i) => {
    const angle = spin + (i / lobes) * Math.PI * 2;
    const r = radius * (0.55 + Math.random() * 0.9);
    return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
  });
}

function drawInkBlob(ctx, points) {
  const n = points.length;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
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

function shuffle(n) {
  const slots = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = slots[i];
    slots[i] = slots[j];
    slots[j] = swap;
  }
  return slots;
}

function origin(index, cols, cells, width, height, size) {
  const cx = ((index % cols) + 0.5) * (width / cols);
  const cy = (Math.floor(index / cols) + 0.5) * (height / (cells / cols));
  return {
    x: Math.min(Math.max(0, cx - size / 2), width - size),
    y: Math.min(Math.max(0, cy - size / 2), height - size),
  };
}

function grow(positions, x0, y0, size, count, radius) {
  const [minRadius, maxRadius] = radius;
  while (positions.length < count) {
    const last = positions[positions.length - 1];
    const blobRadius = minRadius + Math.random() * (maxRadius - minRadius);
    const step = Math.sqrt(blobRadius) + 2;
    let angle = last.angle + (Math.random() - 0.5) * 2;
    let x = last.x + Math.cos(angle) * step;
    let y = last.y + Math.sin(angle) * step;
    const maxX = x0 + size;
    const maxY = y0 + size;
    if (Math.random() < 0.1) {
      x = x0 + Math.random() * size;
      y = y0 + Math.random() * size;
    } else {
      if (x < x0 || x > maxX) angle = Math.PI - angle;
      if (y < y0 || y > maxY) angle = -angle;
      x = Math.min(maxX, Math.max(x0, last.x + Math.cos(angle) * step));
      y = Math.min(maxY, Math.max(y0, last.y + Math.sin(angle) * step));
    }
    positions.push({ x, y, angle, blob: inkBlob(x, y, blobRadius) });
  }
}

function makeLayer(spec, width, height) {
  let blocks = [];
  let slots = [];
  let mark = null;

  return {
    sync(t) {
      if (spec.reset(t) !== mark) {
        blocks = [];
        slots = shuffle(spec.cells);
        mark = spec.reset(t);
      }
      const count = spec.count(t);
      while (blocks.length < count) {
        const at = origin(
          slots[blocks.length],
          spec.cols,
          spec.cells,
          width,
          height,
          spec.size,
        );
        const positions = [
          {
            x: at.x + spec.size / 2,
            y: at.y + spec.size / 2,
            angle: -Math.PI / 2,
          },
        ];
        grow(
          positions,
          at.x,
          at.y,
          spec.size,
          blocks.length === count - 1 ? spec.step(t) : spec.full,
          spec.radius,
        );
        blocks.push({ x: at.x, y: at.y, positions });
      }
      if (count > 0) {
        const current = blocks[count - 1];
        grow(
          current.positions,
          current.x,
          current.y,
          spec.size,
          spec.step(t),
          spec.radius,
        );
      }
    },
    draw(ctx) {
      for (const block of blocks)
        for (let i = 1; i < block.positions.length; i++)
          drawInkBlob(ctx, block.positions[i].blob);
    },
  };
}

function paintCanvas(canvas, time) {
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d");
  const blockSize = 100;
  const layers = [
    makeLayer(
      {
        reset: (t) => t.hour,
        count: (t) => t.minute,
        step: (t) => t.second + 1,
        full: 60,
        cells: 60,
        cols: 10,
        size: blockSize,
        radius: [blockSize * 0.1, blockSize * 0.05],
      },
      width,
      height,
    ),
  ];

  function paint(t) {
    for (const layer of layers) layer.sync(t);
    ctx.clearRect(0, 0, width, height);
    for (const layer of layers) layer.draw(ctx);
  }

  time.on("second", paint);
  paint(time.now());
}
