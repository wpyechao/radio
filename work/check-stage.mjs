import path from "node:path";
import { writeFileSync, mkdirSync } from "node:fs";
import { WEATHER_KEY, STATION_COUNT } from "./weather-key.mjs";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5640, to: 5659, page });
const browser = startChrome({
  base: path.resolve(import.meta.dirname, ".chrome"),
  args: ["--window-size=1440,960", "--autoplay-policy=no-user-gesture-required", "--mute-audio", "--enable-unsafe-swiftshader"]
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
mkdirSync(path.resolve(import.meta.dirname, "3d"), { recursive: true });

let failed = 0;
const pageErrors = [];
function expect(label, cond, detail = "") {
  if (!cond) {
    failed += 1;
    console.log(`FAIL ${label}`, detail);
  } else {
    console.log(`OK   ${label}`);
  }
}

async function waitFor(tab, fn, timeout = 15000, interval = 80) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await tab.evaluate(fn)) return true;
    await sleep(interval);
  }
  return false;
}

async function fullShot(tab, name) {
  const image = await tab.call("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.resolve(import.meta.dirname, "3d", `${name}.png`), Buffer.from(image.data, "base64"));
}

async function screenShot(tab, name) {
  const loc = await tab.evaluate(() => window.Radio3D.locate());
  if (!loc?.screen) {
    await fullShot(tab, name);
    return;
  }
  const vw = await tab.evaluate(() => innerWidth);
  const vh = await tab.evaluate(() => innerHeight);
  const w = Math.min(440, vw);
  const h = Math.min(300, vh);
  const x = Math.max(0, Math.min(vw - w, loc.screen.x - w / 2));
  const y = Math.max(0, Math.min(vh - h, loc.screen.y - h / 2));
  const image = await tab.call("Page.captureScreenshot", { format: "png", clip: { x, y, width: w, height: h, scale: 2 } });
  writeFileSync(path.resolve(import.meta.dirname, "3d", `${name}.png`), Buffer.from(image.data, "base64"));
}

const WEATHER_SEED = `try {
  const data = Array.from({ length: ${STATION_COUNT} }, () => ({
    temp: 15, code: 0, isDay: 0, precip: 0, rain: 0, showers: 0, cloud: 20, wind: 3, utcOffset: 0
  }));
  window.localStorage.setItem(${JSON.stringify(WEATHER_KEY)}, JSON.stringify({ savedAt: Date.now(), data }));
} catch (_) {}`;

async function navigate(tab, url) {
  await tab.call("Page.navigate", { url });
  const ready = await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready && window.NightRadio?.getScene && window.StageWeather?.getState?.().started), 30000, 120);
  await sleep(650);
  return ready;
}

async function settle(tab, timeout = 8000) {
  return waitFor(tab, () => {
    const stage = window.StageWeather?.getState?.();
    if (!stage?.settled) return false;
    const target = window.NightRadio.getScene();
    const screen = window.Radio3D.getState().screenMood;
    return ["day", "cloud", "rain", "snow", "fog", "storm"].every((key) => Math.abs((Number(target[key]) || 0) - screen[key]) < 0.03);
  }, timeout, 90);
}

async function pick(tab, weather, day) {
  await tab.evaluate((choice) => {
    if (choice.weather) document.querySelector(`.weather-lab-key[data-weather="${choice.weather}"]`)?.click();
    if (choice.day) document.querySelector(`.weather-lab-key[data-daykind="${choice.day}"]`)?.click();
  }, { weather: weather || "", day: day || "" });
}

async function sample(tab) {
  return tab.evaluate(() => {
    const stage = window.StageWeather.getState();
    const d3d = window.Radio3D.getState();
    const scene = window.NightRadio.getScene();
    return { stage, screen: d3d.screenMood, scene, light: d3d.weatherLight, env: d3d.envIntensity };
  });
}

try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Runtime.enable");
  browser.on((event) => {
    if (event.method === "Runtime.exceptionThrown") {
      pageErrors.push(`exception: ${event.params.exceptionDetails.text} ${event.params.exceptionDetails.exception?.description || ""}`);
    }
    if (event.method === "Runtime.consoleAPICalled" && event.params.type === "error") {
      const text = event.params.args.map((arg) => arg.value || arg.description || "").join(" ");
      if (!/favicon|AudioContext|autoplay/i.test(text)) pageErrors.push(`console.error: ${text}`);
    }
  });
  await tab.call("Page.addScriptToEvaluateOnNewDocument", { source: WEATHER_SEED });
  const url = server.url(page);

  // ---- 1. defaults + live scene plumbing ----
  let ready = await navigate(tab, `${url}?skin=golden&station=shanghai`);
  expect("golden 3d + stage ready", ready);
  let settled = await settle(tab);
  expect("initial stage + screen settle", settled);
  let s = await sample(tab);
  expect("default scene is clear night from real weather", s.scene.kind === "clear" && s.scene.day === 0 && s.stage.target.day === 0 && Math.abs(s.stage.target.cloud - 0.08) < 0.001, JSON.stringify({ scene: s.scene, stage: s.stage.target }));
  expect("stage canvas lives inside the 3d viewer behind the radio", await tab.evaluate(() => {
    const canvas = document.getElementById("stageSky");
    const viewer = document.getElementById("radio3d");
    const radioCanvas = document.getElementById("radio3dCanvas");
    const a = canvas.getBoundingClientRect();
    const b = viewer.getBoundingClientRect();
    return canvas.parentElement === viewer &&
      getComputedStyle(canvas).zIndex === "0" &&
      Number(getComputedStyle(radioCanvas).zIndex) === 1 &&
      Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1 &&
      canvas.width > 0 && canvas.height > 0;
  }));
  expect("foreground weather layer sits above the 3D canvas, below UI, and passes input through", await tab.evaluate(() => {
    const fx = document.getElementById("stageFx");
    const viewer = document.getElementById("radio3d");
    const radioCanvas = document.getElementById("radio3dCanvas");
    if (!fx) return false;
    const style = getComputedStyle(fx);
    const a = fx.getBoundingClientRect();
    const b = viewer.getBoundingClientRect();
    return fx.parentElement === viewer &&
      radioCanvas.nextElementSibling === fx &&
      style.position === "absolute" &&
      Number(style.zIndex) === 1 &&
      style.pointerEvents === "none" &&
      Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1 &&
      fx.width > 0 && fx.height > 0;
  }));
  const baseLight = s.light;
  const metrics0 = await tab.evaluate(() => window.Radio3D.getScreenMetrics());
  expect("3D screen metrics project the radio body into stage space", Boolean(metrics0) && metrics0.width > 300 && metrics0.height > 200 && metrics0.left > 0 && metrics0.top > 0 && metrics0.right < 1440 && metrics0.bottom < 960, JSON.stringify(metrics0));
  const roofShape = await tab.evaluate(() => {
    const m = window.Radio3D.getScreenMetrics();
    const roof = m && m.roof;
    if (!Array.isArray(roof) || roof.length < 3) return null;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of roof) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    const band = (x) => {
      let top = Infinity;
      let bottom = -Infinity;
      for (let i = 0; i < roof.length; i += 1) {
        const a = roof[i];
        const b = roof[(i + 1) % roof.length];
        if (x < Math.min(a.x, b.x) - 0.5 || x > Math.max(a.x, b.x) + 0.5) continue;
        if (Math.abs(b.x - a.x) < 0.0001) {
          top = Math.min(top, a.y, b.y);
          bottom = Math.max(bottom, a.y, b.y);
          continue;
        }
        const t = Math.min(1, Math.max(0, (x - a.x) / (b.x - a.x)));
        const y = a.y + (b.y - a.y) * t;
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
      return Number.isFinite(top) ? { top, bottom } : null;
    };
    return {
      count: roof.length,
      minX,
      maxX,
      minY,
      maxY,
      a: band(minX + (maxX - minX) * 0.2),
      b: band(minX + (maxX - minX) * 0.8),
      box: m
    };
  });
  expect("splash roof polygon follows the projected top face", Boolean(roofShape) && roofShape.count >= 4 && roofShape.minX >= roofShape.box.left - 1 && roofShape.maxX <= roofShape.box.right + 1 && roofShape.minY >= roofShape.box.top - 1 && roofShape.maxY <= roofShape.box.top + roofShape.box.height * 0.55, JSON.stringify(roofShape));
  expect("splash roof band is slanted and has real depth", Boolean(roofShape?.a && roofShape?.b) && roofShape.a.bottom - roofShape.a.top > 4 && roofShape.b.bottom - roofShape.b.top > 4 && Math.abs((roofShape.a.top + roofShape.a.bottom) / 2 - (roofShape.b.top + roofShape.b.bottom) / 2) > 6, JSON.stringify({ a: roofShape?.a, b: roofShape?.b }));

  // ---- 2. eased transitions (stage + radio display) ----
  await pick(tab, "", "day");
  await sleep(140);
  s = await sample(tab);
  expect("day crossfade eases, not snaps (stage)", s.stage.target.day === 1 && s.stage.current.day > 0.02 && s.stage.current.day < 0.95, JSON.stringify({ current: s.stage.current.day, target: s.stage.target.day }));
  expect("day crossfade eases, not snaps (radio screen)", s.screen.day > 0.01 && s.screen.day < 0.97, JSON.stringify(s.screen));
  settled = await settle(tab);
  s = await sample(tab);
  expect("day crossfade completes", settled && s.stage.current.day > 0.99 && s.screen.day > 0.97, JSON.stringify({ settled, stage: s.stage.current.day, screen: s.screen.day }));

  await pick(tab, "drizzle", "night");
  await sleep(140);
  s = await sample(tab);
  expect("rain ramps up gradually (stage)", s.stage.target.rain === 0.3 && s.stage.current.rain > 0.03 && s.stage.current.rain < 0.28 && s.stage.current.snow === 0, JSON.stringify({ current: s.stage.current.rain, target: s.stage.target.rain }));
  expect("rain ramps up gradually (radio screen)", s.screen.rain > 0.02 && s.screen.rain < 0.29, JSON.stringify(s.screen.rain));
  expect("3D weather lighting eases in (not snapped)", s.light.wet > 0.02 && s.light.wet < 0.3 && Math.abs(s.env - 0.68) < 1e-6, JSON.stringify({ light: s.light, env: s.env }));
  settled = await settle(tab);
  s = await sample(tab);
  expect("rain reaches its target", settled && s.stage.current.rain >= 0.29 && s.screen.rain >= 0.27, JSON.stringify({ settled, stage: s.stage.current.rain, screen: s.screen.rain }));
  const rainLight = s.light;
  expect("rain dims the key light, lifts cold fill and drops warm rim while env stays 0.68", rainLight.wet > 0.22 && rainLight.fillI > baseLight.fillI * 1.15 && rainLight.rimI < baseLight.rimI * 0.95 && rainLight.keyI < baseLight.keyI && Math.abs(s.env - 0.68) < 1e-6, JSON.stringify({ base: baseLight, rain: rainLight, env: s.env }));
  const rainSplash = await waitFor(tab, () => window.StageWeather.getState().front.splash > 0, 1800, 30);
  expect("foreground rain is active and splashes land on the radio top", s.stage.front.fx === true && s.stage.front.rain > 0 && rainSplash, JSON.stringify(s.stage.front));
  await sleep(520);
  const splashCount = await tab.evaluate(() => window.StageWeather.getState().front.splash);
  expect("rain chip keeps several splashes in flight on the radio top (amped)", splashCount >= 5, JSON.stringify({ splashCount }));

  await pick(tab, "snow", "day");
  await sleep(150);
  s = await sample(tab);
  expect("snow ramps up gradually", s.stage.target.snow === 0.62 && s.stage.current.snow > 0.03 && s.stage.current.snow < 0.55 && s.stage.current.rain < 0.9, JSON.stringify(s.stage.current));
  settled = await settle(tab);
  s = await sample(tab);
  expect("snow settles at target", settled && s.stage.current.snow >= 0.6 && s.screen.snow >= 0.56 && s.stage.current.rain < 0.01, JSON.stringify({ settled, stage: s.stage.current, screen: s.screen }));
  expect("foreground snow layer is active and no rain or flash leaks into snow", s.stage.front.snow > 0 && s.stage.front.rain === 0 && s.stage.front.flash === 0, JSON.stringify(s.stage.front));
  expect("snow keeps the roof clear and produces no splashes", !("snowCap" in s.stage.front) && s.stage.front.splash === 0, JSON.stringify(s.stage.front));

  await pick(tab, "fog", "");
  await sleep(150);
  s = await sample(tab);
  expect("fog rolls in gradually", s.stage.target.fog === 0.92 && s.stage.current.fog > 0.03 && s.stage.current.fog < 0.88, JSON.stringify(s.stage.current));
  settled = await settle(tab);
  s = await sample(tab);
  expect("fog settles", settled && s.stage.current.fog >= 0.88 && s.screen.fog >= 0.85, JSON.stringify({ settled, stage: s.stage.current.fog, screen: s.screen.fog }));

  await pick(tab, "storm", "");
  await sleep(150);
  s = await sample(tab);
  expect("storm builds gradually", s.stage.target.storm === 1 && s.stage.current.storm > 0.03 && s.stage.current.storm < 0.92, JSON.stringify(s.stage.current));
  settled = await settle(tab);
  await sleep(900);
  s = await sample(tab);
  expect("storm settles with heavy rain", settled && s.stage.current.storm >= 0.97 && s.stage.current.rain >= 0.9 && s.screen.storm >= 0.95, JSON.stringify({ settled, stage: s.stage.current, screen: s.screen }));
  const stormLight = s.light;
  expect("storm deepens the lighting shift beyond plain rain while env stays 0.68", stormLight.wet > rainLight.wet && stormLight.keyI < rainLight.keyI && Math.abs(s.env - 0.68) < 1e-6, JSON.stringify({ rainKey: rainLight.keyI, storm: stormLight, env: s.env }));
  const flashSeen = await waitFor(tab, () => {
    const st = window.StageWeather.getState();
    return st.flash > 0.12 && window.Radio3D.getState().weatherLight.flash > 0.06;
  }, 8000, 22);
  const flashState = await tab.evaluate(() => ({ stage: window.StageWeather.getState().flash, light: window.Radio3D.getState().weatherLight, env: window.Radio3D.getState().envIntensity }));
  expect("lightning flashes the stage and the 3D radio lighting together", flashSeen && flashState.light.flash > 0.06 && flashState.light.keyI > stormLight.keyI * 1.1 && flashState.light.exposure > 1.064 && Math.abs(flashState.env - 0.68) < 1e-6, JSON.stringify({ ok: flashSeen, flashState, stormKey: stormLight.keyI }));

  await pick(tab, "partly", "");
  settled = await settle(tab);
  s = await sample(tab);
  expect("partly cloudy drives cloud deck only", settled && Math.abs(s.stage.current.cloud - 0.5) < 0.02 && s.stage.current.rain < 0.01 && s.stage.current.snow < 0.01 && s.stage.current.fog < 0.02, JSON.stringify(s.stage.current));

  await pick(tab, "overcast", "");
  settled = await settle(tab);
  s = await sample(tab);
  expect("overcast drives full cloud deck", settled && Math.abs(s.stage.current.cloud - 0.92) < 0.02 && s.stage.current.rain < 0.01, JSON.stringify(s.stage.current));

  await pick(tab, "clear", "night");
  settled = await settle(tab);
  s = await sample(tab);
  expect("clear night clears every weather channel", settled && s.stage.current.rain < 0.01 && s.stage.current.snow < 0.01 && s.stage.current.fog < 0.01 && s.stage.current.storm < 0.01 && s.stage.current.cloud < 0.1 && s.stage.current.day < 0.01, JSON.stringify({ current: s.stage.current, front: s.stage.front }));

  // ---- 3. screenshot matrix (full stage + radio display crop) ----
  const combos = [
    ["clear", "night", "clear-night"],
    ["clear", "day", "clear-day"],
    ["partly", "day", "partly-day"],
    ["overcast", "day", "overcast-day"],
    ["fog", "day", "fog-day"],
    ["fog", "night", "fog-night"],
    ["drizzle", "night", "drizzle-night"],
    ["drizzle", "day", "drizzle-day"],
    ["storm", "night", "storm-night"],
    ["storm", "day", "storm-day"],
    ["snow", "day", "snow-day"],
    ["snow", "night", "snow-night"]
  ];
  let shotsOk = 0;
  for (const [weather, day, name] of combos) {
    await pick(tab, weather, day);
    const ok = await settle(tab);
    await sleep(160);
    if (ok) shotsOk += 1;
    await fullShot(tab, `stage-${name}`);
    await screenShot(tab, `stage-screen-${name}`);
  }
  expect("all stage/screen states reach their target", shotsOk === combos.length, `${shotsOk}/${combos.length}`);

  // ---- 4. power on + rain animation doesn't throw or block ----
  await pick(tab, "drizzle", "night");
  await settle(tab);
  await tab.evaluate(() => window.NightRadio.setPower(true));
  await waitFor(tab, () => window.Radio3D.getState().powerLevel > 0.95, 9000, 120);
  await sleep(500);
  s = await sample(tab);
  expect("rainy screen animates while powered on", s.stage.current.rain >= 0.28 && s.screen.rain >= 0.26, JSON.stringify({ stage: s.stage.current.rain, screen: s.screen.rain }));
  await fullShot(tab, "stage-rain-night-on");
  await tab.evaluate(() => window.NightRadio.setPower(false));

  // ---- 5. prefers-reduced-motion: crossfade still works, settles ----
  await tab.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  ready = await navigate(tab, `${url}?skin=golden&station=shanghai`);
  await pick(tab, "storm", "night");
  await sleep(150);
  s = await sample(tab);
  expect("reduced motion still crossfades instead of snapping", ready && s.stage.current.rain > 0.03 && s.stage.current.rain < 0.85, JSON.stringify(s.stage.current));
  settled = await settle(tab);
  expect("reduced motion settles to storm target", settled && s.stage.target.storm === 1, JSON.stringify(s.stage));
  await tab.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });

  // ---- 6. mobile viewport ----
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  ready = await navigate(tab, `${url}?skin=golden&station=shanghai`);
  await pick(tab, "storm", "night");
  await settle(tab);
  await sleep(160);
  await fullShot(tab, "stage-mobile-storm-night");
  await pick(tab, "snow", "day");
  await settle(tab);
  await sleep(160);
  await fullShot(tab, "stage-mobile-snow-day");
  const mobile = await tab.evaluate(() => {
    const canvas = document.getElementById("stageSky").getBoundingClientRect();
    const fxCanvas = document.getElementById("stageFx").getBoundingClientRect();
    const lab = document.getElementById("weatherLab").getBoundingClientRect();
    return {
      canvas: { w: canvas.width, h: canvas.height },
      fx: { w: fxCanvas.width, h: fxCanvas.height },
      labBottom: lab.bottom,
      vw: innerWidth,
      vh: innerHeight,
      scrollOverflow: document.documentElement.scrollWidth > innerWidth + 1
    };
  });
  expect("mobile stage covers the viewport", ready && Math.abs(mobile.canvas.w - mobile.vw) < 1 && Math.abs(mobile.canvas.h - mobile.vh) < 1 && Math.abs(mobile.fx.w - mobile.vw) < 1 && Math.abs(mobile.fx.h - mobile.vh) < 1 && !mobile.scrollOverflow, JSON.stringify(mobile));
  const mobileRoof = await tab.evaluate(() => {
    const m = window.Radio3D.getScreenMetrics();
    if (!m || !Array.isArray(m.roof) || m.roof.length < 3) return null;
    return { count: m.roof.length, minY: Math.min(...m.roof.map((p) => p.y)), maxY: Math.max(...m.roof.map((p) => p.y)), top: m.top, bottom: m.bottom };
  });
  expect("mobile splash roof polygon stays inside the body box", Boolean(mobileRoof) && mobileRoof.count >= 4 && mobileRoof.minY >= mobileRoof.top - 1 && mobileRoof.maxY <= mobileRoof.bottom + 1, JSON.stringify(mobileRoof));
  await tab.call("Emulation.clearDeviceMetricsOverride");

  expect("no page errors during stage checks", pageErrors.length === 0, pageErrors.join(" | "));

  console.log(failed === 0 ? "ALL STAGE CHECKS PASSED" : `${failed} STAGE CHECK(S) FAILED`);
  process.exitCode = failed === 0 ? 0 : 1;
} catch (error) {
  console.error("ERROR", error);
  process.exitCode = 1;
} finally {
  await browser.close?.();
  await server.close?.();
}
