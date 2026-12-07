// Ink clock. The ink follows the time.

// The first colour is January, the second February, and so on.
const COLORS = [
  "#06F039", "#C94816", "#473976", "#474B10", "#1F4576", "#E5D368", "#2F3C0A",
  "#CEAE65", "#69A9C8", "#BA7E6B", "#6FD51E", "#1A5CB6", "#44684B", "#C00F2C",
  "#E06F6A", "#DDBC63", "#A970F6", "#1586AC", "#96ABCA", "#F6A16D", "#309C5A",
  "#972F58", "#620EBF", "#30CC91", "#9C643A", "#E867AA", "#E3CE18", "#3C8932",
  "#3D6366", "#AB534D", "#F31DFF",
];

// Makes a colour lighter. 0 keeps it the same, 1 makes it white.
function lighten(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c) => Math.round(c + (255 - c) * amount);
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

// How see-through each month is in the year view.
const YEAR_OPACITY = 0.45;

function initPage() {
  const canvas = document.getElementById("canvas");
  if (canvas) startClock(canvas, TIME);
}

document.addEventListener("DOMContentLoaded", initPage);

// Makes random numbers that are the same on every computer.
// The seed is the starting number. Same seed, same numbers.
// Do not edit this function.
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

// Builds one ink spot as a list of points around a center.
// cx, cy is the center. radius is the size.
// 7 is the smallest number of bumps. 5 is how many extra bumps it might add.
// 0.55 is the shortest bump. 0.55 + 0.9 is the longest.
function inkBlob(cx, cy, radius, random) {
  const lobes = 7 + Math.floor(random() * 5);
  const spin = random() * Math.PI * 2;
  return Array.from({ length: lobes }, (_, i) => {
    const angle = spin + (i / lobes) * Math.PI * 2;
    const r = radius * (0.55 + random() * 0.9);
    return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
  });
}

// Draws one ink spot that was already built. Leave this alone
// unless you want a different kind of outline.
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

// Steps from the previous point to the next one.
// 0.1 is the chance of a random jump. 0.1 is 10%. 0.5 is half the time.
// The 2 is how sharp the turn can be. Bigger means it can turn harder.
// If a step would leave the box, it bounces back inside.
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

// Adds ink spots inside one square until there are `count` points.
// The first point is only the starting place. It is not drawn.
// Math.sqrt(blobRadius) + 2 is how far each new spot steps.
// Make the 2 bigger if you want the spots farther apart.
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

// One layer is a chain of blocks. Each block is a square full of ink spots.
// The layer is rebuilt from its seed every second, so reloading the page
// shows the same picture.
function makeLayer(options, width, height) {
  let blocks = [];

  return {
    sync(t) {
      const random = mulberry32(options.seed(t));
      const count = options.count(t);
      const min = options.padding;
      const maxX = Math.max(min, width - options.size - options.padding);
      const maxY = Math.max(min, height - options.size - options.padding);
      const distance = options.size * 0.75;

      blocks = [];
      while (blocks.length < count) {
        const at = blocks.length
          ? nextPoint(blocks[blocks.length - 1], min, min, maxX, maxY, distance, random)
          : { x: maxX, y: min + random() * (maxY - min), angle: -Math.PI / 2 };
        const positions = [
          {
            x: at.x + options.size / 2,
            y: at.y + options.size / 2,
            angle: -Math.PI / 2,
          },
        ];
        // Finished blocks are full. The newest one only grows to `step`.
        const isNewest = blocks.length === count - 1;
        const spots = isNewest ? options.step(t) : options.full;
        grow(positions, at.x, at.y, options.size, spots, options.radius, random);
        blocks.push({ x: at.x, y: at.y, angle: at.angle, positions });
      }
    },

    // The newest block is lighter, and its newest spot is lighter still.
    draw(ctx, color, live) {
      for (let b = 0; b < blocks.length; b++) {
        const positions = blocks[b].positions;
        const isCurrentBlock = live && b === blocks.length - 1;
        for (let i = 1; i < positions.length; i++) {
          const isCurrentStep = isCurrentBlock && i === positions.length - 1;
          ctx.fillStyle = color;
          if (isCurrentBlock) ctx.fillStyle = lighten(color, 0.4);
          if (isCurrentStep) ctx.fillStyle = lighten(color, 0.75);
          drawInkBlob(ctx, positions[i].blob);
        }
      }
    },
  };
}

// Makes a function that draws one month's picture on a canvas.
function makeMonthPainter(canvas) {
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d");
  const blockSize = 100;
  const shared = {
    size: blockSize,
    padding: 10,
    radius: [blockSize * 0.15, blockSize * 0.025],
    full: 60,
  };

  const layers = [
    // Minutes of this hour.
    makeLayer(
      {
        ...shared,
        seed: (t) => t.year * 100000 + t.dayOfYear * 100 + t.hour,
        count: (t) => t.minute + 1,
        step: (t) => t.second + 1,
      },
      width,
      height,
    ),
    // Hours of this day.
    makeLayer(
      {
        ...shared,
        seed: (t) => t.year * 1000 + t.dayOfYear,
        count: (t) => t.hour + 1,
        step: (t) => t.minute + 1,
      },
      width,
      height,
    ),
    // Days of this month.
    makeLayer(
      {
        ...shared,
        seed: (t) => t.year * 100 + t.month,
        count: (t) => t.dayOfMonth,
        step: (t) => Math.floor((t.hour + 1) * 2.5), // 24 hours -> 60 spots
      },
      width,
      height,
    ),
  ];

  // live = true highlights the newest ink.
  return function (t, live) {
    ctx.clearRect(0, 0, width, height);
    for (const layer of layers) {
      layer.sync(t);
      layer.draw(ctx, COLORS[t.month], live);
    }
  };
}

// The last second of a month: how its finished picture looks.
function endOfMonth(year, month) {
  const lastDay = Date.UTC(year, month + 1, 0);
  return {
    year,
    month,
    dayOfMonth: new Date(lastDay).getUTCDate(),
    dayOfYear: Math.round((lastDay - Date.UTC(year, 0, 0)) / 86400000),
    hour: 23,
    minute: 59,
    second: 59,
  };
}

function copyCanvas(source) {
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  return canvas;
}

function startClock(canvas, time) {
  const ctx = canvas.getContext("2d");
  const current = copyCanvas(canvas);
  const paintCurrent = makeMonthPainter(current);
  const finished = {}; // finished months, drawn once and remembered

  const menu = document.getElementById("menu");
  const back = document.getElementById("back");
  // mirror.html has no menu. Add ?view=year to its link to see the year.
  let view = menu ? null : new URLSearchParams(location.search).get("view") || "month";

  function finishedMonth(year, month) {
    const key = `${year}-${month}`;
    if (!finished[key]) {
      finished[key] = copyCanvas(canvas);
      makeMonthPainter(finished[key])(endOfMonth(year, month), false);
    }
    return finished[key];
  }

  function paint(t) {
    if (!view) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    paintCurrent(t, true);

    if (view === "month") {
      ctx.drawImage(current, 0, 0);
      return;
    }

    // Year view: earlier months underneath, the current month on top.
    ctx.globalAlpha = YEAR_OPACITY;
    for (let month = 0; month < t.month; month++) {
      ctx.drawImage(finishedMonth(t.year, month), 0, 0);
    }
    ctx.drawImage(current, 0, 0);
    ctx.globalAlpha = 1;
  }

  function show(nextView) {
    view = nextView;
    menu.hidden = view !== null;
    back.hidden = view === null;
    canvas.hidden = view === null;
    paint(time.now());
  }

  if (menu) {
    document.getElementById("psychosis").onclick = () => show("month");
    document.getElementById("schizophrenia").onclick = () => show("year");
    back.onclick = () => show(null);
  }

  time.on("second", paint);
  paint(time.now());
}
