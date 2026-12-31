import path from "node:path";
import { writeFileSync, mkdirSync } from "node:fs";
import { WEATHER_KEY, STATION_COUNT } from "./weather-key.mjs";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5580, to: 5599, page });
const browser = startChrome({
  base: path.resolve(import.meta.dirname, ".chrome"),
  args: ["--window-size=1440,960", "--autoplay-policy=no-user-gesture-required", "--mute-audio", "--enable-unsafe-swiftshader"]
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
mkdirSync(path.resolve(import.meta.dirname, "3d"), { recursive: true });

let failed = 0;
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

async function shot(tab, name) {
  const image = await tab.call("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.resolve(import.meta.dirname, "3d", `${name}.png`), Buffer.from(image.data, "base64"));
}

const WEATHER_SEED = `try {
  const data = Array.from({ length: ${STATION_COUNT} }, () => ({
    temp: 15, code: 0, isDay: null, precip: 0, rain: 0, showers: 0, cloud: 20, wind: 3, utcOffset: 0
  }));
  data[9] = { temp: 16, code: 63, isDay: null, precip: 1.8, rain: 0.85, showers: 0, cloud: 95, wind: 8, utcOffset: 28800 };
  window.localStorage.setItem(${JSON.stringify(WEATHER_KEY)}, JSON.stringify({ savedAt: Date.now(), data }));
} catch (_) {}`;

async function navigate(tab, url) {
  await tab.call("Page.navigate", { url });
  const ready = await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready && window.NightRadio && window.StageWeather?.getState?.().started), 30000, 120);
  await sleep(600);
  return ready;
}

async function readView(tab) {
  return tab.evaluate(() => {
    const lab = document.getElementById("weatherLab");
    const pageEl = document.getElementById("page");
    const night = document.getElementById("nightScene");
    const nr = window.NightRadio.getState();
    const d3d = window.Radio3D.getState();
    const stage = window.StageWeather.getState();
    return {
      labHidden: lab.hidden,
      labDisplay: getComputedStyle(lab).display,
      labLabel: lab.getAttribute("aria-label"),
      labOutsideViewer: !document.getElementById("radio3d").contains(lab),
      chips: [...lab.querySelectorAll(".weather-lab-key[data-weather]")].map((b) => ({
        key: b.dataset.weather,
        label: b.textContent,
        aria: b.getAttribute("aria-label"),
        pressed: b.getAttribute("aria-pressed") === "true",
        h: b.getBoundingClientRect().height,
        fontSize: parseFloat(getComputedStyle(b).fontSize),
        bottom: b.getBoundingClientRect().bottom,
        right: b.getBoundingClientRect().right
      })),
      dayChips: [...lab.querySelectorAll(".weather-lab-key[data-daykind]")].map((b) => ({
        key: b.dataset.daykind,
        label: b.textContent,
        aria: b.getAttribute("aria-label"),
        pressed: b.getAttribute("aria-pressed") === "true",
        h: b.getBoundingClientRect().height,
        fontSize: parseFloat(getComputedStyle(b).fontSize),
        bottom: b.getBoundingClientRect().bottom,
        right: b.getBoundingClientRect().right
      })),
      rainPage: pageEl.dataset.rain,
      rainNight: night.dataset.rain,
      dayNight: night.dataset.day,
      dayPage: pageEl.dataset.day,
      weatherPage: pageEl.dataset.weather,
      weatherNight: night.dataset.weather,
      rainVar: pageEl.style.getPropertyValue("--rain"),
      temp: document.getElementById("weatherTemp").textContent,
      desc: document.getElementById("weatherDesc").textContent,
      mood: document.getElementById("sceneMood").textContent,
      weatherOverride: nr.weatherOverride,
      dayOverride: nr.dayOverride,
      programGain: nr.programGain,
      weatherKey: nr.weatherKey,
      streamGainTarget: nr.streamGainTarget,
      scene: nr.scene,
      getScene: window.NightRadio.getScene(),
      stage,
      screen: d3d.screenMood,
      powerLevel: d3d.powerLevel,
      city: document.getElementById("cityName").textContent,
      vw: innerWidth,
      vh: innerHeight
    };
  });
}

async function clickChip(tab, key) {
  await tab.evaluate((k) => {
    const btn = document.querySelector(`.weather-lab-key[data-weather="${k}"]`);
    if (btn) btn.click();
  }, key);
  await sleep(140);
}

async function clickDay(tab, key) {
  await tab.evaluate((k) => {
    const btn = document.querySelector(`.weather-lab-key[data-daykind="${k}"]`);
    if (btn) btn.click();
  }, key);
  await sleep(140);
}

try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Runtime.enable");
  await tab.call("Page.addScriptToEvaluateOnNewDocument", { source: WEATHER_SEED });
  const url = server.url(page);

  // ---- 1. The weather / day-night HUD is always on, defaults to live + auto ----
  let ready = await navigate(tab, `${url}?skin=golden&station=shanghai`);
  expect("golden 3d ready without test param", ready);
  let v = await readView(tab);
  expect("weather cache key is derived fingerprint", /^night-radio:weather:[0-9a-f]{8}$/.test(v.weatherKey) && v.weatherKey === WEATHER_KEY, JSON.stringify({ page: v.weatherKey, expected: WEATHER_KEY }));
  expect("weather HUD is visible without ?test=true", v.labHidden === false && v.labDisplay === "flex", JSON.stringify({ hidden: v.labHidden, display: v.labDisplay }));
  expect("HUD is not a test-only overlay in copy", !/测试/.test(v.labLabel) && v.chips.every((c) => !/测试/.test(c.aria)) && v.dayChips.every((c) => !/测试/.test(c.aria)), JSON.stringify({ label: v.labLabel, chip: v.chips[0]?.aria }));
  expect("HUD defaults to live + auto", v.weatherOverride === "live" && v.dayOverride === "auto" && v.chips.filter((c) => c.pressed).map((c) => c.key).join() === "live" && v.dayChips.filter((c) => c.pressed).map((c) => c.key).join() === "auto", JSON.stringify({ weatherOverride: v.weatherOverride, dayOverride: v.dayOverride }));
  expect("lab lists 8 weather options", v.chips.map((c) => c.key).join(",") === "live,clear,partly,overcast,fog,drizzle,storm,snow", JSON.stringify(v.chips.map((c) => c.key)));
  expect("rain option is renamed to 雨 and medium/heavy heavy chips are gone", v.chips.find((c) => c.key === "drizzle")?.label === "雨" && !v.chips.some((c) => c.key === "rain" || c.key === "downpour"), JSON.stringify(v.chips.map((c) => `${c.key}:${c.label}`)));
  expect("lab lists day/night options after weather chips", v.dayChips.map((c) => c.key).join(",") === "auto,day,night", JSON.stringify(v.dayChips.map((c) => c.key)));
  expect("live mode uses queried weather", v.rainPage === "true" && v.desc === "中雨" && v.temp === "16°" && v.scene.kind === "rain" && v.weatherPage === "rain" && v.weatherNight === "rain", JSON.stringify({ rain: v.rainPage, desc: v.desc, temp: v.temp, scene: v.scene }));
  expect("weather chips meet hit target and legibility floors", v.chips.every((c) => c.h >= 36 && c.fontSize >= 11), JSON.stringify(v.chips.map((c) => [c.h, c.fontSize])));
  expect("day chips meet hit target and legibility floors", v.dayChips.every((c) => c.h >= 36 && c.fontSize >= 11), JSON.stringify(v.dayChips.map((c) => [c.h, c.fontSize])));
  expect("program gain trimmed to 0.68", Math.abs(v.programGain - 0.68) < 1e-6 && (v.streamGainTarget === 0 || Math.abs(v.streamGainTarget - 0.68) < 0.011), JSON.stringify({ programGain: v.programGain, streamGainTarget: v.streamGainTarget }));
  await shot(tab, "weather-lab-normal");

  // ---- 2. Day/night overrides + live stage/screen mood ----
  const clockHour = await tab.evaluate(() => parseInt(document.getElementById("localClock").textContent.split(":")[0], 10));
  const autoDay = clockHour >= 6 && clockHour < 18;
  expect("auto day follows station local clock", v.dayPage === (autoDay ? "day" : "night") && v.dayNight === String(autoDay) && v.scene.day === (autoDay ? 1 : 0), JSON.stringify({ clockHour, dayPage: v.dayPage, dayNight: v.dayNight, sceneDay: v.scene.day }));
  expect("stage and 3d screen mirror the queried scene", v.stage.kind === "rain" && Math.abs(v.stage.target.rain - 0.6) < 0.001 && Math.abs(v.stage.target.day - (autoDay ? 1 : 0)) < 0.001 && v.screen.kind === "rain" && Math.abs(v.screen.rain - 0.6) < 0.05 && Math.abs(v.screen.day - (autoDay ? 1 : 0)) < 0.05, JSON.stringify({ stage: v.stage.target, screen: v.screen }));

  await clickDay(tab, "day");
  v = await readView(tab);
  expect("day chip forces daytime everywhere", v.dayPage === "day" && v.dayNight === "true" && v.dayOverride === "day" && v.scene.day === 1 && v.stage.target.day === 1, JSON.stringify({ dayPage: v.dayPage, override: v.dayOverride, scene: v.scene, stageDay: v.stage.target.day }));
  expect("day chip is exclusive", v.dayChips.filter((c) => c.pressed).map((c) => c.key).join() === "day");
  await clickDay(tab, "night");
  v = await readView(tab);
  expect("night chip forces night sky everywhere", v.dayPage === "night" && v.dayNight === "false" && v.dayOverride === "night" && v.scene.day === 0 && v.stage.target.day === 0, JSON.stringify({ dayPage: v.dayPage, override: v.dayOverride, scene: v.scene }));
  expect("night force keeps weather label and temp intact", v.desc === "中雨" && v.temp === "16°" && v.rainPage === "true", JSON.stringify({ desc: v.desc, temp: v.temp, rain: v.rainPage }));
  await clickDay(tab, "auto");
  v = await readView(tab);
  expect("auto chip restores local clock day/night", v.dayPage === (autoDay ? "day" : "night") && v.dayOverride === "auto" && v.scene.day === (autoDay ? 1 : 0), JSON.stringify({ dayPage: v.dayPage, override: v.dayOverride }));

  // ---- 3. Pick 晴 ----
  await clickChip(tab, "clear");
  v = await readView(tab);
  expect("clear chip pressed exclusively", v.chips.filter((c) => c.pressed).map((c) => c.key).join() === "clear", JSON.stringify(v.chips.filter((c) => c.pressed)));
  expect("clear overrides weather to 晴 18°", v.rainPage === "false" && v.rainNight === "false" && v.rainVar === "0.00" && v.desc === "晴" && v.temp === "18°" && v.weatherOverride === "clear", JSON.stringify({ rain: v.rainPage, rainVar: v.rainVar, desc: v.desc, temp: v.temp }));
  expect("clear drives clear scene on stage + screen", v.scene.kind === "clear" && v.weatherPage === "clear" && v.stage.kind === "clear" && v.stage.target.cloud <= 0.081 && v.stage.target.rain === 0 && v.screen.kind === "clear", JSON.stringify({ scene: v.scene, stageTarget: v.stage.target, screen: v.screen }));
  await shot(tab, "weather-lab-clear");

  // ---- 4. 雨（原小雨） ----
  await clickChip(tab, "drizzle");
  v = await readView(tab);
  const drizzlePresence = parseFloat(v.rainVar);
  expect("rain chip overrides weather to 雨 11°", v.rainPage === "true" && v.desc === "雨" && v.temp === "11°" && v.weatherOverride === "drizzle", JSON.stringify({ rain: v.rainPage, desc: v.desc, temp: v.temp }));
  expect("rain chip drives light rain on stage + screen", Math.abs(drizzlePresence - 0.74) < 0.011 && v.scene.kind === "drizzle" && Math.abs(v.stage.target.rain - 0.3) < 0.001 && v.stage.target.snow === 0 && v.screen.kind === "drizzle", JSON.stringify({ rainVar: v.rainVar, scene: v.scene.kind, stageRain: v.stage.target.rain }));
  await sleep(700);
  await shot(tab, "weather-lab-rain");

  // ---- 6. Storm, fog, partly, overcast, snow presets ----
  await clickChip(tab, "storm");
  v = await readView(tab);
  expect("storm preset applies", v.rainPage === "true" && v.desc === "雷雨" && v.temp === "22°" && v.scene.kind === "storm" && v.stage.target.storm === 1 && v.stage.target.rain === 0.95 && v.screen.kind === "storm", JSON.stringify({ desc: v.desc, scene: v.scene.kind, stage: v.stage.target }));
  await clickChip(tab, "fog");
  v = await readView(tab);
  expect("fog preset applies", v.rainPage === "false" && v.desc === "雾" && v.temp === "9°" && v.scene.kind === "fog" && Math.abs(v.stage.target.fog - 0.92) < 0.001 && v.stage.target.rain === 0 && v.screen.kind === "fog", JSON.stringify({ desc: v.desc, scene: v.scene.kind, stage: v.stage.target }));
  await clickChip(tab, "partly");
  v = await readView(tab);
  expect("partly preset drives half-cloudy scene", v.scene.kind === "partly" && Math.abs(v.stage.target.cloud - 0.5) < 0.001 && v.stage.target.rain === 0, JSON.stringify({ scene: v.scene.kind, stage: v.stage.target }));
  await clickChip(tab, "overcast");
  v = await readView(tab);
  expect("overcast preset drives full cloud deck", v.scene.kind === "overcast" && Math.abs(v.stage.target.cloud - 0.92) < 0.001 && v.stage.target.rain === 0, JSON.stringify({ scene: v.scene.kind, stage: v.stage.target }));
  await clickChip(tab, "snow");
  v = await readView(tab);
  expect("snow preset applies", v.rainPage === "false" && v.desc === "小雪" && v.temp === "-2°" && v.scene.kind === "snow" && Math.abs(v.stage.target.snow - 0.62) < 0.001 && v.stage.target.rain === 0 && v.screen.kind === "snow", JSON.stringify({ desc: v.desc, scene: v.scene.kind, stage: v.stage.target }));

  // ---- 7. Overrides survive station change, live/auto restore the real data ----
  await clickChip(tab, "storm");
  await clickDay(tab, "day");
  await tab.evaluate(() => window.NightRadio.stepStation(3));
  await sleep(500);
  v = await readView(tab);
  expect("override follows station change", v.city !== "上海" && v.rainPage === "true" && v.desc === "雷雨" && v.weatherOverride === "storm" && v.dayPage === "day" && v.dayOverride === "day" && v.scene.kind === "storm" && v.stage.kind === "storm", JSON.stringify({ city: v.city, desc: v.desc, dayPage: v.dayPage, scene: v.scene.kind }));
  await clickChip(tab, "live");
  v = await readView(tab);
  expect(
    "live chip restores queried weather for current station",
    v.city !== "上海" && v.rainPage === "false" && v.desc === "晴" && v.temp === "15°" && v.weatherOverride === "live" && v.dayPage === "day" && v.dayOverride === "day" && v.scene.kind === "clear",
    JSON.stringify({ city: v.city, rain: v.rainPage, desc: v.desc, temp: v.temp, weatherOverride: v.weatherOverride, dayPage: v.dayPage, scene: v.scene.kind })
  );
  const cacheIntact = await tab.evaluate(() => JSON.parse(localStorage.getItem(window.NightRadio.getState().weatherKey)).data[9].code);
  expect("overrides never rewrite the real weather cache", cacheIntact === 63, String(cacheIntact));
  await clickDay(tab, "auto");
  v = await readView(tab);
  expect("auto day released after live", v.dayOverride === "auto" && v.dayChips.filter((c) => c.pressed).map((c) => c.key).join() === "auto", JSON.stringify({ dayOverride: v.dayOverride }));

  // ---- 8. Layout at 1440x960: permanent HUD clears the docks and leaves the stage visible ----
  const desktop = await tab.evaluate(() => {
    const lab = document.getElementById("weatherLab").getBoundingClientRect();
    const skin = document.getElementById("skinDock").getBoundingClientRect();
    const view = document.getElementById("viewDock").getBoundingClientRect();
    const overlap = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    return {
      rect: { x: lab.x, y: lab.y, w: lab.width, h: lab.height, right: lab.right, bottom: lab.bottom },
      overlapSkin: overlap(lab, skin),
      overlapView: overlap(lab, view),
      offscreen: lab.left < 0 || lab.right > innerWidth || lab.top < 0
    };
  });
  expect("desktop HUD stays on screen and clear of docks", !desktop.offscreen && !desktop.overlapSkin && !desktop.overlapView, JSON.stringify(desktop));

  // ---- 9. Mobile layout ----
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await navigate(tab, `${url}?skin=golden&station=shanghai`);
  await sleep(500);
  const mobile = await tab.evaluate(() => {
    const lab = document.getElementById("weatherLab");
    const rect = lab.getBoundingClientRect();
    const skin = document.getElementById("skinDock").getBoundingClientRect();
    const view = document.getElementById("viewDock").getBoundingClientRect();
    const chips = [...lab.querySelectorAll(".weather-lab-key")].map((b) => b.getBoundingClientRect());
    const overlap = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    return {
      rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height, right: rect.right, bottom: rect.bottom },
      skin: { y: skin.y, bottom: skin.bottom },
      view: { y: view.y, bottom: view.bottom },
      overlapSkin: overlap(rect, skin),
      overlapView: overlap(rect, view),
      offscreen: rect.left < 0 || rect.right > innerWidth || rect.top < 0,
      scrollOverflow: document.documentElement.scrollWidth > innerWidth + 1,
      chipHeights: chips.map((c) => Math.round(c.height)),
      labVisible: getComputedStyle(lab).display !== "none" && !lab.hidden
    };
  });
  console.log("MOBILE", JSON.stringify(mobile));
  expect("mobile HUD visible without test param", mobile.labVisible);
  expect("mobile HUD inside viewport", !mobile.offscreen && !mobile.scrollOverflow, JSON.stringify(mobile));
  expect("mobile HUD clear of skin/view docks", !mobile.overlapSkin && !mobile.overlapView, JSON.stringify(mobile));
  expect("mobile chips stay 36px tall", mobile.chipHeights.every((h) => h >= 36), JSON.stringify(mobile.chipHeights));
  await tab.evaluate(() => document.querySelector('.weather-lab-key[data-weather="drizzle"]').click());
  await sleep(900);
  await shot(tab, "weather-lab-mobile-rain");
  await tab.call("Emulation.clearDeviceMetricsOverride");

  console.log(failed === 0 ? "ALL WEATHER LAB CHECKS PASSED" : `${failed} WEATHER LAB CHECK(S) FAILED`);
  process.exitCode = failed === 0 ? 0 : 1;
} catch (error) {
  console.error("ERROR", error);
  process.exitCode = 1;
} finally {
  await browser.close?.();
  await server.close?.();
}
