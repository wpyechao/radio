(() => {
  "use strict";

  const viewer = document.getElementById("radio3d");
  const canvas = document.getElementById("stageSky");
  const fxCanvas = document.getElementById("stageFx");
  const lab = document.getElementById("weatherLab");
  if (!viewer || !canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  const fx = fxCanvas ? fxCanvas.getContext("2d") : null;
  if (!ctx) return;

  const TAU = Math.PI * 2;
  const FIELDS = ["day", "cloud", "rain", "snow", "fog", "storm"];
  const EASE = { day: 0.62, cloud: 0.85, fog: 0.75, rain: 0.42, snow: 0.5, storm: 0.6 };
  const EPS = 0.003;
  const reducedMotionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  const reduced = () => Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const fract = (value) => value - Math.floor(value);

  let width = 0;
  let height = 0;
  let scale = 1;
  let fxScale = 1;
  let areaScale = 1;
  let unit = 1;
  let horizonY = 0;
  let celY = 0;

  let cur = { day: 0, cloud: 0.08, rain: 0, snow: 0, fog: 0, storm: 0 };
  let target = { ...cur };
  let kind = "clear";
  let started = false;
  let raf = 0;
  let lastFrame = 0;
  let lastThrottle = 0;
  let animTime = 0;
  let moonName = "";
  let moonIllumination = 82;
  let accent = [255, 180, 94];
  let cityKey = "";
  let prevCityKey = "";
  let cityMix = 1;
  let landmarkBaseY = 0;

  function mulberry32(seed) {
    let value = seed >>> 0;
    return () => {
      value += 0x6d2b79f5;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rgbOf(hex) {
    const raw = hex.replace("#", "");
    const full = raw.length === 3 ? raw.split("").map((ch) => ch + ch).join("") : raw;
    return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
  }

  function mix(a, b, t) {
    const k = clamp(t, 0, 1);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }

  function css(color, alpha = 1) {
    return `rgba(${Math.round(color[0])}, ${Math.round(color[1])}, ${Math.round(color[2])}, ${clamp(alpha, 0, 1).toFixed(3)})`;
  }

  const SKY_HEX = {
    clear: {
      night: ["#050912", "#0b1526", "#1a2338", "#2c2523"],
      day: ["#1e4266", "#477496", "#a29685", "#d5ae83"]
    },
    cloud: {
      night: ["#070b13", "#111a27", "#1e2633", "#2b292c"],
      day: ["#2c3f53", "#54697d", "#8b979e", "#bbb7ac"]
    },
    rain: {
      night: ["#04080e", "#0a131c", "#131f29", "#1d2830"],
      day: ["#1f2c38", "#374855", "#5c6c76", "#7e8a8f"]
    },
    storm: {
      night: ["#02050a", "#070c14", "#0e161f", "#171c24"],
      day: ["#101922", "#1d2b38", "#33434f", "#4a5862"]
    },
    snow: {
      night: ["#0a1220", "#1a2638", "#35455e", "#606e84"],
      day: ["#4a6078", "#7e95ab", "#bcc9d5", "#e2e7ea"]
    },
    fog: {
      night: ["#0b1118", "#1b232d", "#3b444e", "#5d656c"],
      day: ["#46535f", "#6c7a85", "#9aa6ae", "#cfd4d6"]
    }
  };
  const SKY = {};
  Object.keys(SKY_HEX).forEach((key) => {
    SKY[key] = {
      night: SKY_HEX[key].night.map(rgbOf),
      day: SKY_HEX[key].day.map(rgbOf)
    };
  });

  let stars = [];
  let clouds = [];
  let fogBanks = [];
  let rainDrops = [];
  let snowFlakes = [];
  let splashes = [];
  let frontRain = [];
  let frontSnow = [];
  let dust = [];
  let topSplashes = [];
  let splashAcc = 0;
  let splashLast = 0;
  let frontStats = { rain: 0, snow: 0, dust: 0, splash: 0, flash: 0 };
  let skyline = [];

  function makeCloudSprite(color) {
    const sprite = document.createElement("canvas");
    sprite.width = 480;
    sprite.height = 230;
    const g = sprite.getContext("2d");
    const rnd = mulberry32(9173);
    for (let i = 0; i < 26; i += 1) {
      const bx = 86 + rnd() * 308;
      const by = 118 + (rnd() - 0.5) * 88;
      const br = 34 + rnd() * 60;
      const grad = g.createRadialGradient(bx, by, 2, bx, by, br);
      grad.addColorStop(0, css(color, 0.44));
      grad.addColorStop(0.5, css(color, 0.2));
      grad.addColorStop(1, css(color, 0));
      g.fillStyle = grad;
      g.beginPath();
      g.arc(bx, by, br, 0, TAU);
      g.fill();
    }
    return sprite;
  }

  const cloudLight = makeCloudSprite([210, 221, 238]);
  const cloudDark = makeCloudSprite([30, 40, 54]);

  function seedParticles() {
    const rnd = mulberry32(19380812);
    stars = Array.from({ length: 160 }, () => ({
      x: rnd(),
      y: rnd() * 0.8,
      r: 0.5 + rnd() * 1.35,
      a: 0.22 + rnd() * 0.62,
      sp: 0.5 + rnd() * 1.5,
      ph: rnd() * TAU,
      warm: rnd() > 0.62
    }));
    clouds = Array.from({ length: 9 }, () => ({
      x: rnd(),
      y: 0.035 + rnd() * 0.4,
      s: 0.62 + rnd() * 0.85,
      sp: 0.35 + rnd() * 0.9,
      a: 0.55 + rnd() * 0.45
    }));
    fogBanks = Array.from({ length: 4 }, () => ({
      x: rnd(),
      w: 0.46 + rnd() * 0.36,
      h: 0.1 + rnd() * 0.07,
      y: -0.06 + rnd() * 0.16,
      sp: (rnd() > 0.45 ? 1 : -1) * (9 + rnd() * 16),
      a: 0.62 + rnd() * 0.38
    }));
    rainDrops = Array.from({ length: 300 }, (_, index) => ({
      x: rnd(),
      off: rnd(),
      len: rnd(),
      sp: rnd(),
      layer: index % 3
    }));
    snowFlakes = Array.from({ length: 190 }, (_, index) => ({
      x: rnd(),
      off: rnd(),
      size: rnd(),
      sway: rnd(),
      sp: rnd(),
      ph: rnd() * TAU,
      layer: index % 3
    }));
    splashes = Array.from({ length: 22 }, () => ({
      x: rnd(),
      y: 0.06 + rnd() * 0.9,
      sp: rnd(),
      ph: rnd(),
      size: rnd()
    }));
    frontRain = Array.from({ length: 72 }, (_, index) => ({
      x: rnd(),
      off: rnd(),
      len: rnd(),
      sp: rnd(),
      w: 0.82 + rnd() * 0.6,
      layer: index % 4
    }));
    frontSnow = Array.from({ length: 46 }, (_, index) => ({
      x: rnd(),
      off: rnd(),
      size: rnd(),
      sway: rnd(),
      sp: rnd(),
      ph: rnd() * TAU,
      layer: index % 3
    }));
    dust = Array.from({ length: 24 }, () => ({
      x: rnd(),
      y: rnd(),
      size: rnd(),
      sp: rnd(),
      ph: rnd() * TAU,
      drift: rnd()
    }));
  }

  function buildSkyline() {
    const rnd = mulberry32(7719);
    const list = [];
    const heightScale = width <= 720 ? 2.2 : 1;
    let x = -24 * unit;
    while (x < width + 24) {
      const bw = (22 + rnd() * 46) * unit;
      const bh = (16 + rnd() * 92) * unit * heightScale;
      const wins = [];
      const cols = Math.max(1, Math.floor(bw / (11 * unit)));
      const rows = Math.max(1, Math.floor(bh / (14 * unit)));
      for (let c = 0; c < cols; c += 1) {
        for (let r = 0; r < rows; r += 1) {
          if (rnd() > 0.62) wins.push([c, r, 0.35 + rnd() * 0.6, rnd() > 0.2 ? 1 : 0]);
        }
      }
      list.push({ x, w: bw, h: bh, wins, roof: rnd() > 0.55, lift: 6 + rnd() * 12 });
      x += bw + (2 + rnd() * 5) * unit;
    }
    skyline = list;
  }

  function readAccent() {
    const host = lab || document.documentElement;
    const raw = getComputedStyle(host).getPropertyValue("--dock-accent").trim();
    if (/^#[0-9a-f]{3,6}$/i.test(raw)) accent = rgbOf(raw);
  }

  function resize() {
    const w = Math.max(1, viewer.clientWidth || window.innerWidth);
    const h = Math.max(1, viewer.clientHeight || window.innerHeight);
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const skyBudget = 3200000;
    const fxBudget = 2000000;
    const nextScale = Math.max(0.5, Math.min(dpr, 2, Math.sqrt(skyBudget / (w * h))));
    const nextFxScale = Math.max(0.5, Math.min(dpr, 2, Math.sqrt(fxBudget / (w * h))));
    if (w === width && h === height && Math.abs(nextScale - scale) < 0.01 && Math.abs(nextFxScale - fxScale) < 0.01) return;
    width = w;
    height = h;
    scale = nextScale;
    fxScale = nextFxScale;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    if (fxCanvas && fx) {
      fxCanvas.width = Math.round(width * fxScale);
      fxCanvas.height = Math.round(height * fxScale);
    }
    areaScale = clamp((width * height) / (1440 * 900), 0.5, 1.3);
    unit = clamp(width / 1440, 0.62, 1.2);
    horizonY = height * (width <= 720 ? 0.49 : 0.68);
    celY = Math.max(height * 0.17, 172);
    buildSkyline();
    if (started) draw();
  }

  function skyStops() {
    const day = cur.day;
    const base = (name) => SKY[name].night.map((color, index) => mix(color, SKY[name].day[index], day));
    let stops = base("clear");
    const cloudMix = clamp((cur.cloud - 0.1) / 0.82, 0, 1);
    if (cloudMix > 0) {
      const cloudPal = base("cloud");
      stops = stops.map((color, index) => mix(color, cloudPal[index], cloudMix));
    }
    const wetMix = clamp(cur.rain * 0.9 + cur.storm * 0.9, 0, 1);
    if (wetMix > 0) {
      const rainPal = base("rain");
      stops = stops.map((color, index) => mix(color, rainPal[index], wetMix));
    }
    if (cur.storm > 0) {
      const stormPal = base("storm");
      stops = stops.map((color, index) => mix(color, stormPal[index], clamp(cur.storm, 0, 1)));
    }
    if (cur.snow > 0) {
      const snowPal = base("snow");
      const snowMix = clamp(cur.snow / 0.62, 0, 1);
      stops = stops.map((color, index) => mix(color, snowPal[index], snowMix));
    }
    if (cur.fog > 0) {
      const fogPal = base("fog");
      const fogMix = clamp((cur.fog / 0.92) * 0.92, 0, 1);
      stops = stops.map((color, index) => mix(color, fogPal[index], fogMix));
    }
    return stops;
  }

  function drawStars(day, cloud, fog) {
    const vis = clamp((1 - day) * (1 - cloud * 0.92) * (1 - fog * 0.55), 0, 1);
    if (vis <= 0.012) return;
    for (const s of stars) {
      const twinkle = 0.72 + 0.28 * Math.sin(animTime * s.sp + s.ph);
      ctx.globalAlpha = clamp(s.a * vis * twinkle, 0, 1);
      ctx.fillStyle = s.warm ? "rgb(252,236,208)" : "rgb(212,228,246)";
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * horizonY, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSun(alpha) {
    if (alpha <= 0.01) return;
    const cx = width * 0.83;
    const cy = celY;
    const r = clamp(Math.min(width, height) * 0.036, 16, 34);
    const halo = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 6.4);
    halo.addColorStop(0, css([255, 240, 204], 0.5 * alpha));
    halo.addColorStop(0.32, css([255, 208, 140], 0.22 * alpha));
    halo.addColorStop(1, css([255, 184, 110], 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 6.4, 0, TAU);
    ctx.fill();
    const disc = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.28, r * 0.1, cx, cy, r);
    disc.addColorStop(0, css([255, 250, 232], alpha));
    disc.addColorStop(0.68, css([255, 226, 170], alpha));
    disc.addColorStop(1, css([252, 192, 122], alpha * 0.92));
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
  }

  function drawMoon(alpha) {
    if (alpha <= 0.01) return;
    const cx = width * 0.83;
    const cy = celY;
    const r = clamp(Math.min(width, height) * 0.032, 15, 29);
    const halo = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 5.4);
    halo.addColorStop(0, css([206, 220, 244], 0.34 * alpha));
    halo.addColorStop(0.45, css([150, 172, 212], 0.14 * alpha));
    halo.addColorStop(1, css([120, 148, 196], 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 5.4, 0, TAU);
    ctx.fill();
    const disc = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.3, r * 0.12, cx, cy, r);
    disc.addColorStop(0, css([255, 250, 236], alpha));
    disc.addColorStop(0.72, css([232, 226, 206], alpha));
    disc.addColorStop(1, css([196, 192, 174], alpha));
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
    for (const [dx, dy, dr] of [[-0.36, -0.28, 0.2], [0.18, -0.1, 0.26], [0.36, 0.34, 0.16], [-0.16, 0.4, 0.14], [0.02, 0.5, 0.1]]) {
      ctx.fillStyle = css([148, 142, 128], 0.2 * alpha);
      ctx.beginPath();
      ctx.arc(cx + dx * r, cy + dy * r, dr * r, 0, TAU);
      ctx.fill();
    }
    const fraction = clamp(moonIllumination / 100, 0, 1);
    if (fraction < 0.97) {
      const waxing = !/[亏残下弦]/.test(moonName || "");
      const shift = fraction * 2.08 * r;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r + 0.5, 0, TAU);
      ctx.clip();
      ctx.fillStyle = `rgba(6,10,18,${0.84 * alpha})`;
      ctx.beginPath();
      ctx.arc(cx + (waxing ? -shift : shift), cy, r * 1.02, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawClouds(cloudVis, dark) {
    if (cloudVis <= 0.015) return;
    const total = clouds.length;
    const baseWidth = Math.max(width * 0.52, 430);
    for (let i = 0; i < total; i += 1) {
      const c = clouds[i];
      const fade = clamp(cloudVis * total - i, 0, 1);
      if (fade <= 0.01) continue;
      const cw = baseWidth * c.s;
      const ch = cw * (230 / 480);
      const span = width + cw;
      const x = ((c.x * span + animTime * (5 + c.sp * 11)) % span) - cw * 0.5;
      const y = c.y * height * 0.68;
      const a = fade * c.a * (0.55 + 0.45 * cloudVis);
      ctx.globalAlpha = clamp(a * (1 - dark * 0.85) * 0.95, 0, 1);
      ctx.drawImage(cloudLight, x - cw * 0.5, y - ch * 0.5, cw, ch);
      if (dark > 0.02) {
        ctx.globalAlpha = clamp(a * dark * 0.86, 0, 1);
        ctx.drawImage(cloudDark, x - cw * 0.5, y - ch * 0.5, cw, ch);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawGround(day, rain, snow) {
    const gTop = mix([14, 11, 10], [30, 38, 46], day);
    const gBot = mix([5, 4, 4], [12, 16, 20], day);
    const wetTop = mix(gTop, [26, 36, 46], clamp(rain * 0.8, 0, 1));
    const topCol = mix(wetTop, [92, 108, 124], clamp(snow * 0.42 + cur.fog * 0.12, 0, 0.75));
    const grad = ctx.createLinearGradient(0, horizonY, 0, height);
    grad.addColorStop(0, css(topCol, 1));
    grad.addColorStop(0.35, css(mix(topCol, gBot, 0.55), 1));
    grad.addColorStop(1, css(gBot, 1));
    ctx.fillStyle = grad;
    ctx.fillRect(0, horizonY, width, height - horizonY + 1);
    if (snow > 0.02) {
      const strength = clamp(snow / 0.62, 0, 1);
      const sg = ctx.createLinearGradient(0, horizonY, 0, height);
      sg.addColorStop(0, css([214, 226, 240], 0.32 * strength));
      sg.addColorStop(0.55, css([200, 214, 230], 0.1 * strength));
      sg.addColorStop(1, css([200, 214, 230], 0));
      ctx.fillStyle = sg;
      ctx.fillRect(0, horizonY, width, height - horizonY);
    }
    if (rain > 0.02) {
      const rh = (height - horizonY) * 0.6;
      const rg = ctx.createLinearGradient(0, horizonY, 0, horizonY + rh);
      rg.addColorStop(0, css([170, 198, 222], 0.2 * clamp(rain, 0, 1)));
      rg.addColorStop(1, css([170, 198, 222], 0));
      ctx.fillStyle = rg;
      ctx.fillRect(0, horizonY, width, rh);
    }
  }

  function drawSkyline(day, rain, snow) {
    const baseCol = mix([5, 8, 14], [24, 38, 54], day * 0.85);
    const ink = mix(baseCol, [72, 84, 96], clamp(cur.fog * 0.6 + snow * 0.12, 0, 0.72));
    ctx.save();
    for (const b of skyline) {
      const top = horizonY - b.h;
      ctx.fillStyle = css(ink, 0.94);
      ctx.fillRect(b.x, top, b.w, b.h + 2);
      if (b.roof) ctx.fillRect(b.x + b.w * 0.42, top - b.lift, Math.max(1.4, 2 * unit), b.lift);
      if (snow > 0.02) {
        ctx.fillStyle = css([226, 236, 246], clamp(snow * 0.9, 0, 0.82) * (0.7 + 0.3 * (1 - day)));
        ctx.fillRect(b.x, top, b.w, 1.6 + snow * 1.8);
        if (b.roof) ctx.fillRect(b.x + b.w * 0.42 - 1.2 * unit, top - b.lift, 4.2 * unit, 1.8);
      }
      const lit = (1 - day * 0.88) * (1 - clamp(cur.fog * 0.7, 0, 0.8)) * (1 - clamp(cur.cloud * 0.25 + rain * 0.1, 0, 0.4));
      if (lit > 0.03 && b.wins.length) {
        for (const w of b.wins) {
          const wx = b.x + (5 + w[0] * 11) * unit;
          const wy = top + (6 + w[1] * 14) * unit;
          if (wx + 3 * unit > b.x + b.w - 3 || wy + 4 * unit > horizonY - 2) continue;
          ctx.fillStyle = w[3]
            ? `rgba(255, 196, 118, ${(lit * w[2] * 0.85).toFixed(3)})`
            : `rgba(168, 206, 232, ${(lit * w[2] * 0.6).toFixed(3)})`;
          ctx.fillRect(wx, wy, 3 * unit, 4 * unit);
        }
      }
    }
    ctx.restore();
  }

  function landmarkStyle(day, rain, snow, stops) {
    const baseCol = mix([5, 8, 14], [24, 38, 54], day * 0.85);
    const ink = mix(baseCol, [72, 84, 96], clamp(cur.fog * 0.6 + snow * 0.12, 0, 0.72));
    return {
      day,
      rain,
      fog: cur.fog,
      cloudA: cur.cloud,
      lit: (1 - day * 0.86) * (1 - clamp(cur.fog * 0.7, 0, 0.8)) * (1 - clamp(cur.cloud * 0.25 + rain * 0.1, 0, 0.4)),
      snowMix: clamp(snow / 0.62, 0, 1),
      snow: [228, 239, 250],
      ink,
      ink2: mix(ink, mix([46, 60, 78], [116, 132, 146], day), 0.55),
      far: mix(stops[2], stops[3], 0.45),
      rim: mix([168, 190, 220], [240, 226, 204], day * 0.7),
      warm: [255, 196, 118],
      cool: [158, 206, 242],
      hot: [255, 110, 88],
      groundFog: mix(stops[3], [176, 190, 202], clamp(cur.fog, 0, 1))
    };
  }

  function drawLandmarks(day, rain, snow, stops) {
    const api = window.StageLandmarks;
    if (!api || !cityKey) return;
    const narrow = width <= 720;
    const view = {
      w: width,
      h: height,
      baseY: horizonY,
      s: narrow ? clamp(height / 800, 0.98, 1.42) : clamp(height / 830, 0.9, 1.3),
      leftX: width * (narrow ? 0.105 : 0.08),
      rightX: width * (narrow ? 0.895 : 0.92),
      time: animTime
    };
    landmarkBaseY = view.baseY;
    const style = landmarkStyle(day, rain, snow, stops);
    const t = cityMix * cityMix * (3 - 2 * cityMix);
    ctx.save();
    if (prevCityKey && t < 1) {
      ctx.globalAlpha = 1 - t;
      api.draw(ctx, prevCityKey, style, view);
    }
    ctx.globalAlpha = prevCityKey ? t : 1;
    api.draw(ctx, cityKey, style, view);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawFog(fogAmount, day) {
    if (fogAmount <= 0.01) return;
    const color = mix([132, 148, 164], [226, 232, 236], day);
    const amount = clamp(fogAmount / 0.92, 0, 1);
    ctx.fillStyle = css(color, 0.16 * amount);
    ctx.fillRect(0, 0, width, height);
    for (const b of fogBanks) {
      const rx = Math.max(width * b.w, 430);
      const ry = height * b.h;
      const span = width + rx * 2;
      const x = (((b.x * span + animTime * b.sp) % span) + span) % span - rx;
      const y = horizonY + height * b.y;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      grad.addColorStop(0, css(color, 0.44 * amount * b.a));
      grad.addColorStop(0.55, css(color, 0.2 * amount * b.a));
      grad.addColorStop(1, css(color, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawRain(rainAmount, storm, day) {
    if (rainAmount <= 0.01) return;
    const count = Math.min(rainDrops.length, Math.round(rainAmount * rainDrops.length * areaScale));
    if (count <= 0) return;
    const tint = mix([168, 198, 224], [198, 222, 246], day * 0.45 + storm * 0.25);
    const wind = 0.13 + rainAmount * 0.07 + storm * 0.16;
    const span = width + 280;
    ctx.lineCap = "round";
    for (let i = 0; i < count; i += 1) {
      const d = rainDrops[i];
      const layer = d.layer;
      const tail = clamp(count - i, 0, 1);
      const speed = (0.78 + layer * 0.36) * (0.85 + d.sp * 0.35) * height * 1.04;
      const phase = (((d.off + (animTime * speed) / height) % 1.12) + 1.12) % 1.12 - 0.06;
      const y = phase * height;
      const len = height * (0.018 + layer * 0.011) * (0.7 + d.len * 0.7);
      const x = (((d.x * span + phase * wind * width * 1.05) % span) + span) % span - 140;
      ctx.globalAlpha = clamp((0.28 + layer * 0.13 + storm * 0.1 + rainAmount * 0.08) * tail, 0, 1);
      ctx.strokeStyle = css(tint, 1);
      ctx.lineWidth = 0.9 + layer * 0.45;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - wind * len, y + len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawSplashes(rainAmount, day) {
    if (rainAmount <= 0.12) return;
    const tint = mix([176, 204, 228], [214, 232, 248], day * 0.4);
    for (const s of splashes) {
      const local = ((animTime * (0.9 + s.sp * 0.5) + s.ph) % 1 + 1) % 1;
      const y = horizonY + s.y * (height - horizonY);
      const x = s.x * width;
      const rx = (2.5 + local * 16) * (0.6 + s.size * 0.8);
      ctx.globalAlpha = clamp((1 - local) * 0.42 * rainAmount, 0, 1);
      ctx.strokeStyle = css(tint, 1);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, rx * 0.32, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawSnow(snowAmount, day) {
    if (snowAmount <= 0.01) return;
    const count = Math.min(snowFlakes.length, Math.round(snowAmount * snowFlakes.length * areaScale * 2.2));
    if (count <= 0) return;
    ctx.fillStyle = css(mix([228, 236, 248], [252, 253, 255], day * 0.5), 1);
    for (let i = 0; i < count; i += 1) {
      const f = snowFlakes[i % snowFlakes.length];
      const tail = clamp(count - i, 0, 1);
      const layer = f.layer;
      const speed = (0.06 + layer * 0.036) * (0.7 + f.sp * 0.6);
      const phase = (((f.off + animTime * speed) % 1.08) + 1.08) % 1.08 - 0.04;
      const y = phase * height;
      const sway = Math.sin(animTime * (0.5 + f.sway * 0.9) + f.ph) * (10 + f.sway * 24) + animTime * (3 + layer * 4);
      const x = (((f.x * width + sway) % width) + width) % width;
      const r = (layer === 0 ? 1.25 : layer === 1 ? 2.05 : 3.3) * (0.7 + f.size * 0.7) * Math.max(0.8, unit);
      ctx.globalAlpha = clamp((0.58 + layer * 0.12 + snowAmount * 0.18) * tail, 0, 0.95);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function flashAt(t) {
    const period = 4.8;
    const slot = Math.floor(t / period);
    const local = t - slot * period;
    const seed = fract(Math.sin(slot * 78.233 + 1.7) * 43758.5453);
    const start = 0.6 + seed * 2.1;
    const d = local - start;
    if (d < -0.3 || d > 0.95) return 0;
    const p1 = Math.exp(-((d / 0.06) ** 2));
    const p2 = 0.62 * Math.exp(-(((d - 0.14) / 0.085) ** 2));
    const p3 = 0.3 * Math.exp(-(((d - 0.31) / 0.07) ** 2));
    return Math.min(1, p1 + p2 + p3) * (0.62 + 0.38 * seed);
  }

  function getFlash() {
    if (cur.storm <= 0.05 || animTime <= 0 || reduced()) return 0;
    return Math.min(1, flashAt(animTime) * clamp(cur.storm, 0, 1));
  }

  function drawFlash() {
    const flash = getFlash();
    if (flash < 0.012) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = css([150, 184, 236], 0.36 * flash);
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  function drawAtmosphere(day) {
    const pool = ctx.createRadialGradient(width * 0.5, height * 1.02, 0, width * 0.5, height * 1.02, Math.max(width * 0.45, height * 0.62));
    const strength = 0.26 - day * 0.08;
    pool.addColorStop(0, css(accent, strength));
    pool.addColorStop(0.45, css(accent, strength * 0.35));
    pool.addColorStop(1, css(accent, 0));
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, width, height);
    const vignette = ctx.createRadialGradient(
      width * 0.5,
      height * 0.46,
      Math.min(width, height) * 0.34,
      width * 0.5,
      height * 0.46,
      Math.max(width, height) * 0.76
    );
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, `rgba(0,0,0,${(0.42 - day * 0.05).toFixed(3)})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }

  function draw() {
    if (!width || !height) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    const day = cur.day;
    const cloud = cur.cloud;
    const rain = cur.rain;
    const snow = cur.snow;
    const fog = cur.fog;
    const storm = cur.storm;
    const stops = skyStops();
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, css(stops[0]));
    sky.addColorStop(0.48, css(stops[1]));
    sky.addColorStop(0.84, css(stops[2]));
    sky.addColorStop(1, css(stops[3]));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizonY + 1);

    const glowColor = mix([236, 146, 86], accent, 0.35);
    const glowStrength = (0.2 - day * 0.07) * (1 - cloud * 0.55) * (1 - fog * 0.55) * (1 - storm * 0.4);
    if (glowStrength > 0.005) {
      const glow = ctx.createLinearGradient(0, horizonY, 0, horizonY - height * 0.32);
      glow.addColorStop(0, css(glowColor, glowStrength));
      glow.addColorStop(1, css(glowColor, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, horizonY - height * 0.32, width, height * 0.32);
    }

    drawStars(day, cloud, fog);
    const sunVis = clamp(day * (1 - cloud * 0.74) * (1 - fog * 0.6) * (1 - storm * 0.6), 0, 1);
    const moonVis = clamp((1 - day) * (1 - cloud * 0.82) * (1 - fog * 0.55) * (1 - storm * 0.55), 0, 1);
    drawSun(sunVis);
    drawMoon(moonVis);
    const cloudVis = clamp((cloud - 0.04) / 0.94, 0, 1);
    const dark = clamp(cloud * 0.5 + rain * 0.22 + storm * 0.5 + fog * 0.18 - day * 0.14, 0, 1);
    drawClouds(cloudVis, dark);
    drawGround(day, rain, snow);
    ctx.fillStyle = css(mix(stops[3], [0, 0, 0], 0.15), 0.55);
    ctx.fillRect(0, horizonY, width, 1.5);
    drawSkyline(day, rain, snow);
    drawLandmarks(day, rain, snow, stops);
    drawFog(fog, day);
    if (rain > 0.01) {
      drawRain(rain, storm, day);
      drawSplashes(rain, day);
    }
    if (snow > 0.01) drawSnow(snow, day);
    drawFlash();
    drawAtmosphere(day);
    drawFront();
  }

  // ---------- foreground weather layer (in front of the 3D radio) ----------
  function drawFrontRain(rain, storm, day) {
    if (rain <= 0.04) return 0;
    const active = Math.min(frontRain.length, Math.round(clamp(rain, 0, 1) * frontRain.length * clamp(areaScale, 0.55, 1.15) * 0.95));
    if (active <= 0) return 0;
    const tint = mix([190, 218, 244], [222, 238, 252], clamp(day * 0.5, 0, 1));
    const wind = 0.16 + rain * 0.08 + storm * 0.18;
    const span = width + 340;
    fx.lineCap = "round";
    for (let i = 0; i < active; i += 1) {
      const d = frontRain[i];
      const layer = d.layer;
      const tail = clamp(active - i, 0, 1);
      const speed = (1.22 + layer * 0.42) * (0.82 + d.sp * 0.4) * height * 1.14;
      const phase = (((d.off + (animTime * speed) / height) % 1.18) + 1.18) % 1.18 - 0.08;
      const y = phase * height;
      const len = height * (0.045 + layer * 0.022) * (0.72 + d.len * 0.62);
      const x = (((d.x * span + phase * wind * width * 1.08) % span) + span) % span - 170;
      fx.globalAlpha = clamp((0.12 + layer * 0.05 + rain * 0.11) * tail, 0, 0.62);
      fx.strokeStyle = css(tint, 1);
      fx.lineWidth = (1.1 + layer * 0.55) * d.w;
      fx.beginPath();
      fx.moveTo(x, y);
      fx.lineTo(x - wind * len * 0.82, y + len);
      fx.stroke();
    }
    fx.globalAlpha = 1;
    return active;
  }

  function drawFrontSnow(snow, day) {
    if (snow <= 0.04) return 0;
    const active = Math.min(frontSnow.length, Math.round(clamp(snow / 0.62, 0, 1) * frontSnow.length * clamp(areaScale, 0.55, 1.15)));
    if (active <= 0) return 0;
    const tint = mix([234, 242, 252], [255, 255, 255], clamp(day * 0.5, 0, 1));
    fx.fillStyle = css(tint, 1);
    for (let i = 0; i < active; i += 1) {
      const f = frontSnow[i];
      const layer = f.layer;
      const tail = clamp(active - i, 0, 1);
      const speed = (0.085 + layer * 0.058) * (0.72 + f.sp * 0.56);
      const phase = (((f.off + animTime * speed) % 1.1) + 1.1) % 1.1 - 0.05;
      const y = phase * height;
      const sway = Math.sin(animTime * (0.55 + f.sway * 0.95) + f.ph) * (16 + f.sway * 32) + animTime * (4 + layer * 7);
      const x = (((f.x * width + sway) % width) + width) % width;
      const r = (layer === 0 ? 2.1 : layer === 1 ? 3.6 : 6.2) * (0.72 + f.size * 0.62) * Math.max(0.8, unit);
      fx.globalAlpha = clamp((0.3 + layer * 0.13 + snow * 0.16) * tail, 0, 0.86);
      fx.beginPath();
      fx.arc(x, y, r, 0, TAU);
      fx.fill();
    }
    fx.globalAlpha = 1;
    return active;
  }

  function roofBandAt(roof, x) {
    if (!roof || roof.length < 3) return null;
    let top = Infinity;
    let bottom = -Infinity;
    for (let i = 0; i < roof.length; i += 1) {
      const a = roof[i];
      const b = roof[(i + 1) % roof.length];
      const lo = Math.min(a.x, b.x);
      const hi = Math.max(a.x, b.x);
      if (x < lo - 0.5 || x > hi + 0.5) continue;
      if (Math.abs(b.x - a.x) < 0.0001) {
        top = Math.min(top, a.y, b.y);
        bottom = Math.max(bottom, a.y, b.y);
        continue;
      }
      const t = clamp((x - a.x) / (b.x - a.x), 0, 1);
      const y = a.y + (b.y - a.y) * t;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
    return Number.isFinite(top) ? { top, bottom } : null;
  }

  function drawTopSplashes(rain, storm, day) {
    const bounds = window.Radio3D?.getScreenMetrics?.();
    const valid = bounds && Number.isFinite(bounds.width) && bounds.width > 40 &&
      bounds.right > 0 && bounds.left < width && bounds.bottom > 0 && bounds.top < height;
    if (!valid) {
      topSplashes.length = 0;
      return 0;
    }
    const splashPower = clamp(rain * 1.55, 0.14, 1);
    const splashGain = clamp(rain * 1.8, 0.55, 1);
    const roof = Array.isArray(bounds.roof) && bounds.roof.length >= 3 ? bounds.roof : null;
    let roofMinX = bounds.left + bounds.width * 0.07;
    let roofMaxX = bounds.right - bounds.width * 0.07;
    if (roof) {
      roofMinX = Infinity;
      roofMaxX = -Infinity;
      for (const point of roof) {
        if (point.x < roofMinX) roofMinX = point.x;
        if (point.x > roofMaxX) roofMaxX = point.x;
      }
      const pad = (roofMaxX - roofMinX) * 0.04;
      roofMinX += pad;
      roofMaxX -= pad;
    }
    const roofUsable = Boolean(roof) && roofMaxX - roofMinX > 12;
    const now = performance.now();
    const dt = splashLast ? clamp((now - splashLast) / 1000, 0, 0.08) : 0;
    splashLast = now;
    if (reduced()) {
      topSplashes.length = 0;
      return 0;
    }
    if (rain > 0.06 && dt > 0) {
      splashAcc += dt * (splashPower * 74 + storm * 14) * clamp(areaScale, 0.6, 1.1);
      while (splashAcc >= 1) {
        splashAcc -= 1;
        if (topSplashes.length > 40) topSplashes.shift();
        const down = Math.random() < 0.28;
        const x = roofUsable
          ? roofMinX + Math.random() * (roofMaxX - roofMinX)
          : bounds.left + bounds.width * (0.07 + Math.random() * 0.86);
        let band = roofUsable ? roofBandAt(roof, x) : null;
        if (!band) band = { top: bounds.top + 1, bottom: bounds.top + 1 + bounds.height * 0.015 };
        const depth = Math.max(0, band.bottom - band.top);
        // 斜视角下屋顶投影很扁，向上水花容易冲出屋顶轮廓飘到背景上；
        // 按落点到屋顶上缘/左右边缘的距离封顶，水花只长在屋顶面里。
        const y = down ? band.bottom - Math.min(1, depth * 0.25) : band.top + depth * (0.18 + Math.random() * 0.64);
        const room = Math.max(0, y - band.top - 1);
        const sideRoom = Math.max(0, Math.min(x - roofMinX, roofMaxX - x));
        topSplashes.push({
          x,
          y,
          age: 0,
          life: down ? 0.55 + Math.random() * 0.5 : 0.22 + Math.random() * 0.24,
          size: (0.72 + Math.random() * 0.78) * (0.82 + splashPower * 0.42),
          dx: (Math.random() - 0.5) * 14,
          down,
          run: 10 + Math.random() * 30,
          riseCap: down ? 0 : clamp(room * 0.9, 1.2, 14),
          sideCap: down ? 0 : clamp(sideRoom * 0.8, 1.2, 13)
        });
      }
    }
    const tint = mix([196, 222, 246], [226, 240, 252], clamp(day * 0.5, 0, 1));
    for (let i = topSplashes.length - 1; i >= 0; i -= 1) {
      const s = topSplashes[i];
      s.age += dt;
      const k = s.age / s.life;
      if (k >= 1) {
        topSplashes.splice(i, 1);
        continue;
      }
      fx.strokeStyle = css(tint, 1);
      fx.fillStyle = css(tint, 1);
      if (s.down) {
        const yy = s.y + k * s.run;
        fx.globalAlpha = clamp((1 - k) * 0.5 * splashGain, 0, 0.7);
        fx.beginPath();
        fx.arc(s.x, yy, 1.5 * s.size, 0, TAU);
        fx.fill();
      } else {
        const rise = Math.sin(Math.min(1, k * 1.12) * Math.PI);
        const rawHgt = (3.6 + s.size * 4.0) * rise;
        const rawSpread = 2.0 + k * (7 + s.size * 4.6);
        const hgt = s.riseCap ? Math.min(rawHgt, s.riseCap) : rawHgt;
        const spread = s.sideCap ? Math.min(rawSpread, s.sideCap) : rawSpread;
        fx.globalAlpha = clamp((1 - k) * 0.72 * splashGain, 0, 0.8);
        fx.lineWidth = 1.15 * s.size;
        fx.lineCap = "round";
        fx.beginPath();
        fx.moveTo(s.x, s.y);
        fx.lineTo(s.x + s.dx * k * 0.35, s.y - hgt);
        fx.moveTo(s.x, s.y);
        fx.lineTo(s.x - spread, s.y - hgt * 0.55);
        fx.moveTo(s.x, s.y);
        fx.lineTo(s.x + spread, s.y - hgt * 0.6);
        fx.stroke();
        fx.beginPath();
        fx.arc(s.x - spread * 1.18, s.y - hgt * 0.32 + k * k * 4.2, 0.9 * s.size, 0, TAU);
        fx.arc(s.x + spread * 1.1, s.y - hgt * 0.28 + k * k * 4.6, 0.82 * s.size, 0, TAU);
        fx.fill();
      }
    }
    fx.globalAlpha = 1;
    return topSplashes.length;
  }

  function drawFrontFog(fog, day) {
    if (fog <= 0.02) return;
    const a = clamp(fog / 0.92, 0, 1);
    const col = mix([152, 170, 188], [232, 238, 242], day);
    const base = fx.createLinearGradient(0, height * 0.6, 0, height);
    base.addColorStop(0, css(col, 0));
    base.addColorStop(0.55, css(col, 0.15 * a));
    base.addColorStop(1, css(col, 0.1 * a));
    fx.fillStyle = base;
    fx.fillRect(0, height * 0.58, width, height * 0.44);

    const span = width + width * 0.9;
    const gx = (((animTime * 22) % span) + span) % span - width * 0.45;
    const gy = height * 0.55;
    const rx = Math.max(width * 0.42, 380);
    const ry = height * 0.11;
    fx.save();
    fx.translate(gx, gy);
    fx.scale(1, ry / rx);
    const grad = fx.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx);
    grad.addColorStop(0, css(col, 0.22 * a));
    grad.addColorStop(0.55, css(col, 0.1 * a));
    grad.addColorStop(1, css(col, 0));
    fx.fillStyle = grad;
    fx.beginPath();
    fx.arc(0, 0, rx, 0, TAU);
    fx.fill();
    fx.restore();
  }

  function drawDust(day, cloud, rain, snow, fog) {
    if (rain > 0.22 || snow > 0.2 || fog > 0.45) return 0;
    const vis = clamp(day * 0.75 + (1 - day) * 0.42 - cloud * 0.42, 0, 1);
    if (vis < 0.08) return 0;
    const tint = mix([196, 214, 238], [255, 228, 182], clamp(day, 0, 1));
    const active = Math.round(dust.length * vis);
    for (let i = 0; i < active; i += 1) {
      const p = dust[i];
      const x = (((p.x + animTime * 0.006 * (0.4 + p.drift)) % 1) + 1) % 1 * width + Math.sin(animTime * (0.24 + p.sp * 0.3) + p.ph) * 26;
      const y = (((p.y - animTime * (0.007 + p.sp * 0.008)) % 1) + 1) % 1 * height;
      const tw = 0.55 + 0.45 * Math.sin(animTime * (0.7 + p.sp * 1.1) + p.ph);
      fx.globalAlpha = clamp((0.1 + p.size * 0.16) * vis * tw, 0, 0.4);
      fx.fillStyle = css(tint, 1);
      fx.beginPath();
      fx.arc(x, y, 0.9 + p.size * 1.9, 0, TAU);
      fx.fill();
    }
    fx.globalAlpha = 1;
    return active;
  }

  function drawFront() {
    if (!fx) return;
    fx.setTransform(fxScale, 0, 0, fxScale, 0, 0);
    fx.globalCompositeOperation = "source-over";
    fx.globalAlpha = 1;
    fx.clearRect(0, 0, width, height);
    const { day, cloud, rain, snow, fog, storm } = cur;
    drawFrontFog(fog, day);
    const rainCount = drawFrontRain(rain, storm, day);
    let splashCount = 0;
    if (rain > 0.06) splashCount = drawTopSplashes(rain, storm, day);
    else topSplashes.length = 0;
    const snowCount = drawFrontSnow(snow, day);
    const dustCount = drawDust(day, cloud, rain, snow, fog);
    const flash = getFlash();
    if (flash > 0.012) {
      fx.save();
      fx.globalCompositeOperation = "screen";
      fx.fillStyle = css([170, 198, 244], 0.2 * flash);
      fx.fillRect(0, 0, width, height);
      fx.restore();
    }
    frontStats = {
      rain: rainCount,
      snow: snowCount,
      dust: dustCount,
      splash: splashCount,
      flash: Number(flash.toFixed(3))
    };
  }

  function settled() {
    for (const key of FIELDS) {
      if (Math.abs(target[key] - cur[key]) > EPS) return false;
    }
    return true;
  }

  function frame(now) {
    raf = 0;
    if (!started || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000 || 0.016));
    lastFrame = now;
    const still = reduced();
    if (!still) animTime += dt;
    if (cityMix < 1) {
      cityMix = Math.min(1, cityMix + dt / 0.55);
      if (cityMix >= 1) prevCityKey = "";
    }
    for (const key of FIELDS) {
      const diff = target[key] - cur[key];
      if (Math.abs(diff) > EPS) {
        cur[key] += diff * (1 - Math.exp(-dt / EASE[key]));
        if (Math.abs(target[key] - cur[key]) < EPS) cur[key] = target[key];
      } else if (cur[key] !== target[key]) {
        cur[key] = target[key];
      }
    }
    if (now - lastThrottle >= 30) {
      lastThrottle = now;
      draw();
    }
    if (settled() && still) return;
    raf = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (raf || document.hidden) return;
    lastFrame = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function setMood(mood) {
    if (!mood) return;
    const next = {};
    for (const key of FIELDS) next[key] = clamp(Number(mood[key]) || 0, 0, 1);
    target = next;
    const nextCity = typeof mood.city === "string" ? mood.city : "";
    if (!started) {
      cityKey = nextCity;
      prevCityKey = "";
      cityMix = 1;
    } else if (nextCity && nextCity !== cityKey) {
      prevCityKey = cityKey;
      cityKey = nextCity;
      cityMix = reduced() ? 1 : 0;
      if (reduced()) prevCityKey = "";
    }
    if (typeof mood.kind === "string") kind = mood.kind;
    if (typeof mood.moonName === "string") moonName = mood.moonName;
    if (Number.isFinite(Number(mood.moonIllumination))) moonIllumination = clamp(Number(mood.moonIllumination), 0, 100);
    if (!started) {
      cur = { ...next };
      started = true;
      readAccent();
      resize();
      draw();
    }
    if (settled() && cityMix >= 1 && reduced()) {
      draw();
      return;
    }
    startLoop();
  }

  function snapshot() {
    const round = (value) => Number(value.toFixed(3));
    const channel = (source) => {
      const out = {};
      for (const key of FIELDS) out[key] = round(source[key]);
      return out;
    };
    return {
      started,
      kind,
      current: channel(cur),
      target: channel(target),
      settled: settled(),
      city: cityKey,
      cityPrev: prevCityKey || null,
      cityMix: round(cityMix),
      horizon: round(horizonY),
      landmarkBase: round(landmarkBaseY),
      accent: accent.map(Math.round),
      flash: round(getFlash()),
      front: { ...frontStats, fx: Boolean(fx) }
    };
  }

  window.StageWeather = Object.freeze({
    setMood,
    getFlash,
    getState: snapshot
  });

  seedParticles();
  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("nightradio:skin", readAccent);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && started && !(settled() && reduced())) startLoop();
  });
  if (reducedMotionQuery?.addEventListener) {
    reducedMotionQuery.addEventListener("change", () => {
      if (started && !(settled() && reduced())) startLoop();
    });
  }
})();
