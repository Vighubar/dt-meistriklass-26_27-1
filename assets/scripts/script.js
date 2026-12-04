function initPage() {
  const canvas = document.getElementById("canvas");
  if (canvas) paintCanvas(canvas, TIME);
}

document.addEventListener("DOMContentLoaded", initPage);

function mulberry32(seed) {
  let state = seed >>> 0;
  return function () {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function inkBlob(cx, cy, radius, random) {
  const lobes = 7 + Math.floor(random() * 5);
  const spin = random() * Math.PI * 2;
  return Array.from({ length: lobes }, (_, i) => {
    const angle = spin + (i / lobes) * Math.PI * 2;
    const r = radius * (0.55 + random() * 0.9);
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

function nextPoint(last, minX, minY, maxX, maxY, distance, random) {
  let angle = last.angle + (random() - 0.5) * 2;
  let x = last.x + Math.cos(angle) * distance;
  let y = last.y + Math.sin(angle) * distance;
  if (random() < 0.1) {
    x = minX + random() * (maxX - minX);
    y = minY + random() * (maxY - minY);
  } else {
    if (x < minX || x > maxX) angle = Math.PI - angle;
    if (y < minY || y > maxY) angle = -angle;
    x = Math.min(maxX, Math.max(minX, last.x + Math.cos(angle) * distance));
    y = Math.min(maxY, Math.max(minY, last.y + Math.sin(angle) * distance));
  }
  return { x, y, angle };
}

function grow(positions, x0, y0, size, count, radius, random) {
  const [minRadius, maxRadius] = radius;
  while (positions.length < count) {
    const last = positions[positions.length - 1];
    const blobRadius = minRadius + random() * (maxRadius - minRadius);
    const padding = blobRadius;
    const point = nextPoint(
      last,
      x0 + padding,
      y0 + padding,
      x0 + size - padding,
      y0 + size - padding,
      Math.sqrt(blobRadius) + 2,
      random,
    );
    positions.push({
      ...point,
      blob: inkBlob(point.x, point.y, blobRadius, random),
    });
  }
}

function makeLayer(options, width, height) {
  let blocks = [];
  let mark = null;
  let random = null;

  return {
    sync(t) {
      if (options.reset(t) !== mark) {
        blocks = [];
        mark = options.reset(t);
        random = mulberry32(options.seed(t));
      }
      const count = options.count(t);
      const minX = options.padding;
      const minY = options.padding;
      const maxX = Math.max(minX, width - options.size - options.padding);
      const maxY = Math.max(minY, height - options.size - options.padding);
      const distance = options.size * 0.75;
      while (blocks.length < count) {
        const at = blocks.length
          ? nextPoint(
              blocks[blocks.length - 1],
              minX,
              minY,
              maxX,
              maxY,
              distance,
              random,
            )
          : {
              x: maxX,
              y: minY + random() * (maxY - minY),
              angle: -Math.PI / 2,
            };
        const positions = [
          {
            x: at.x + options.size / 2,
            y: at.y + options.size / 2,
            angle: -Math.PI / 2,
          },
        ];
        grow(
          positions,
          at.x,
          at.y,
          options.size,
          blocks.length === count - 1 ? options.step(t) : options.full,
          options.radius,
          random,
        );
        blocks.push({ x: at.x, y: at.y, angle: at.angle, positions });
      }
      if (count > 0) {
        const current = blocks[count - 1];
        grow(
          current.positions,
          current.x,
          current.y,
          options.size,
          options.step(t),
          options.radius,
          random,
        );
      }
    },
    draw(ctx) {
      const { main, blockHighlight, stepHighlight } = options.color;
      for (let b = 0; b < blocks.length; b++) {
        const positions = blocks[b].positions;
        const isCurrentBlock = b === blocks.length - 1;
        for (let i = 1; i < positions.length; i++) {
          const isCurrentStep = isCurrentBlock && i === positions.length - 1;
          ctx.fillStyle = main;
          if (isCurrentBlock) ctx.fillStyle = blockHighlight;
          if (isCurrentStep) ctx.fillStyle = stepHighlight;
          drawInkBlob(ctx, positions[i].blob);
        }
      }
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
        seed: (t) => Math.floor(t.unix / (t.minute * t.hour)),
        count: (t) => t.minute + 1,
        step: (t) => t.second + 1,
        full: 60,
        size: blockSize,
        padding: 10,
        radius: [blockSize * 0.15, blockSize * 0.025],
        color: {
          main: "rgb(255,0,0)",
          blockHighlight: "rgb(255,128,128)",
          stepHighlight: "rgb(255,200,200)",
        },
      },
      width,
      height,
    ),
    makeLayer(
      {
        reset: (t) => t.dayOfMonth,
        seed: (t) => Math.floor(t.unix / 24),
        count: (t) => t.hour + 1,
        step: (t) => t.minute,
        full: 60,
        size: blockSize,
        padding: 10,
        radius: [blockSize * 0.15, blockSize * 0.025],
        color: {
          main: "rgb(0,0,255)",
          blockHighlight: "rgb(128,128,255)",
          stepHighlight: "rgb(200,200,255)",
        },
      },
      width,
      height,
    ),
    makeLayer(
      {
        reset: (t) => t.month,
        seed: (t) => Math.floor(t.unix / t.daysInMonth),
        count: (t) => t.dayOfMonth,
        step: (t) => t.hour,
        full: 60,
        size: blockSize,
        padding: 10,
        radius: [blockSize * 0.15, blockSize * 0.025],
        color: {
          main: "rgb(0,255,0)",
          blockHighlight: "rgb(128,255,128)",
          stepHighlight: "rgb(200,255,200)",
        },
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
