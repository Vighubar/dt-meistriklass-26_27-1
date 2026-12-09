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
        const blockColor = typeof color === "function" ? color(b) : color;
        const positions = blocks[b].positions;
        const isCurrentBlock = live && b === blocks.length - 1;
        for (let i = 1; i < positions.length; i++) {
          const isCurrentStep = isCurrentBlock && i === positions.length - 1;
          ctx.fillStyle = blockColor;
          if (isCurrentBlock) ctx.fillStyle = lighten(blockColor, 0.4);
          if (isCurrentStep) ctx.fillStyle = lighten(blockColor, 0.75);
          drawInkBlob(ctx, positions[i].blob);
        }
      }
    },
  };
}

// The year view counts from the first day of this year and never resets.
const START_YEAR = 2026;
const DAY_MS = 86400000;

// Days since 1 January of START_YEAR.
function dayCount(t) {
  return Math.round(
    (Date.UTC(t.year, t.month, t.dayOfMonth) - Date.UTC(START_YEAR, 0, 1)) / DAY_MS,
  );
}

// 1 January 2026 was a Thursday, so weeks (Monday to Sunday) are counted
// from the Monday before it. Week 0 is the week that holds 1 January.
function weekCount(t) {
  return Math.floor((dayCount(t) + 3) / 7);
}

// Months since January of START_YEAR.
function monthCount(t) {
  return (t.year - START_YEAR) * 12 + t.month;
}

// The day of the month (1 to 31) of the day that is `days` after 1 January.
function dayOfMonthAt(days) {
  return new Date(Date.UTC(START_YEAR, 0, 1) + days * DAY_MS).getUTCDate();
}

// Every layer has a fixed seed. The shape never depends on the date, so
// every day, month and year draws the same pattern. Only the colour changes.
const SHARED = {
  size: 100,
  padding: 10,
  radius: [15, 2.5],
  full: 60,
};

// PSYCHOSIS (month): seconds, minutes and hours. One colour for each day.
const MONTH_LAYERS = [
  {
    seed: () => 11,
    count: (t) => t.minute + 1, // minutes of this hour
    step: (t) => t.second + 1,
    color: (t) => COLORS[t.dayOfMonth - 1],
  },
  {
    seed: () => 22,
    count: (t) => t.hour + 1, // hours of this day
    step: (t) => t.minute + 1,
    color: (t) => COLORS[t.dayOfMonth - 1],
  },
  {
    seed: () => 33,
    count: (t) => t.dayOfMonth, // days of this month
    step: (t) => Math.floor((t.hour + 1) * 2.5),
    color: (t) => COLORS[t.dayOfMonth - 1],
  },
];

// SCHIZOPHRENIA (year): psychosis one scale up.
// It uses the same seeds as psychosis, so it draws the same shapes:
//   seconds/minutes shape -> days of this week
//   hours shape           -> weeks (all of them, they never reset)
//   days shape            -> months (all of them, they never reset)
// Colours come from the same list as psychosis. Each day and week uses the
// colour of its day of the month, and each month has its own colour.
const YEAR_LAYERS = [
  {
    seed: () => 11,
    count: (t) => t.weekday + 1, // days of this week (starts over on Monday)
    step: (t) => Math.floor((t.hour + 1) * 2.5),
    // block 0 is Monday. The newest block is today.
    color: (t) => (block) =>
      COLORS[dayOfMonthAt(dayCount(t) - (t.weekday - block)) - 1],
  },
  {
    seed: () => 22,
    count: (t) => weekCount(t) + 1, // every week so far
    step: (t) => Math.floor(((t.weekday + 1) / 7) * 60),
    // a week takes the colour of its Thursday's day of the month
    color: () => (block) => COLORS[dayOfMonthAt(block * 7) - 1],
  },
  {
    seed: () => 33,
    count: (t) => monthCount(t) + 1, // every month so far
    step: (t) => Math.floor((t.dayOfMonth / t.daysInMonth) * 60),
    color: () => (block) => COLORS[block % 12],
  },
];

// Makes a function that draws a set of layers on the canvas.
function makePainter(canvas, specs, opacity) {
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d");
  const layers = specs.map((spec) => ({
    layer: makeLayer({ ...SHARED, ...spec }, width, height),
    color: spec.color,
  }));
  return function (t) {
    ctx.globalAlpha = opacity;
    for (const { layer, color } of layers) {
      layer.sync(t);
      layer.draw(ctx, color(t), true);
    }
    ctx.globalAlpha = 1;
  };
}

function startClock(canvas, time) {
  const ctx = canvas.getContext("2d");
  const paintMonth = makePainter(canvas, MONTH_LAYERS, 1);
  const paintYear = makePainter(canvas, YEAR_LAYERS, YEAR_OPACITY);

  const menu = document.getElementById("menu");
  const back = document.getElementById("back");
  // mirror.html has no menu. Add ?view=year to its link to see the year.
  let view = menu ? null : new URLSearchParams(location.search).get("view") || "month";

  function paint(t) {
    if (!view) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (view === "year") paintYear(t);
    else paintMonth(t);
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
