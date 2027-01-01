import path from "node:path";
import { writeFileSync, mkdirSync } from "node:fs";
import { WEATHER_KEY, STATION_COUNT, STATIONS } from "./weather-key.mjs";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5660, to: 5679, page });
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

async function waitFor(tab, fn, timeout = 30000, interval = 100) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await tab.evaluate(fn)) return true;
    await sleep(interval);
  }
  return false;
}

const WEATHER_SEED = `try {
  const data = Array.from({ length: ${STATION_COUNT} }, () => ({
    temp: 18, code: 0, isDay: 0, precip: 0, rain: 0, showers: 0, cloud: 4, wind: 2, utcOffset: 0
  }));
  window.localStorage.setItem(${JSON.stringify(WEATHER_KEY)}, JSON.stringify({ savedAt: Date.now(), data }));
} catch (_) {}`;

const CITY_ORDER = [];
for (const station of STATIONS) {
  if (!CITY_ORDER.includes(station.city)) CITY_ORDER.push(station.city);
}
const SHOTS = new Set(["北京", "上海", "杭州", "巴黎", "纽约", "悉尼", "雷克雅未克"]);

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
  await tab.call("Page.navigate", { url: `${server.url(page)}?skin=golden&station=shanghai` });
  const ready = await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready && window.NightRadio?.getScene && window.StageWeather?.getState?.().started && window.StageLandmarks?.draw));
  expect("stage + landmarks ready", ready);
  await sleep(700);

  const meta = await tab.evaluate(() => ({
    cities: window.StageLandmarks.cities,
    city: window.StageWeather.getState().city,
    sceneCity: window.NightRadio.getScene().city,
    mix: window.StageWeather.getState().cityMix,
    prev: window.StageWeather.getState().cityPrev
  }));
  expect("register all 20 cities", meta.cities.length === 20 && CITY_ORDER.every((city) => meta.cities.includes(city)), JSON.stringify(meta.cities));
  expect("initial city syncs from scene to stage", meta.city === "上海" && meta.sceneCity === "上海" && meta.mix === 1 && meta.prev === null, JSON.stringify(meta));

  const setStation = async (index) => {
    await tab.evaluate((idx) => {
      const select = document.getElementById("stationJump");
      select.value = String(idx);
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }, index);
  };
  const readState = () =>
    tab.evaluate(() => {
      const stage = window.StageWeather.getState();
      const scene = window.NightRadio.getScene();
      const canvas = document.getElementById("stageSky");
      const ctx = canvas.getContext("2d");
      const w = canvas.width;
      const h = canvas.height;
      const y0 = Math.floor(h * 0.16);
      const y1 = Math.floor(h * 0.64);
      const sample = (x0, x1) => {
        const img = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
        let sum = 0;
        for (let i = 0; i < img.length; i += 20) {
          sum = (sum * 33 + img[i] * 3 + img[i + 1] * 5 + img[i + 2] * 7) % 2147483647;
        }
        return sum;
      };
      return {
        city: stage.city,
        prev: stage.cityPrev,
        mix: stage.cityMix,
        horizon: stage.horizon,
        landmarkBase: stage.landmarkBase,
        sceneCity: scene.city,
        sceneCityEn: scene.cityEn,
        selectorCity: document.getElementById("cityName").textContent,
        left: sample(0, Math.floor(w * 0.21)),
        right: sample(Math.floor(w * 0.79), w)
      };
    });

  const fingerprints = new Map();
  let transitionChecked = false;
  for (const city of CITY_ORDER) {
    const index = STATIONS.findIndex((station) => station.city === city);
    const previous = (await readState()).city;
    await setStation(index);
    if (!transitionChecked) {
      await sleep(90);
      const mid = await readState();
      expect("city switch runs a blended transition", mid.city === city && mid.prev === previous && mid.mix > 0 && mid.mix < 1, JSON.stringify({ previous, mid }));
      transitionChecked = true;
    }
    await sleep(950);
    const st = await readState();
    expect(`${city}: city follows station`, st.city === city && st.sceneCity === city && st.selectorCity === city && st.mix === 1 && st.prev === null, JSON.stringify({ city, stage: st.city, scene: st.sceneCity, selector: st.selectorCity, mix: st.mix, prev: st.prev }));
    expect(`${city}: landmarks share the stage horizon`, Math.abs(st.horizon - st.landmarkBase) < 0.01, JSON.stringify({ horizon: st.horizon, landmarkBase: st.landmarkBase }));
    fingerprints.set(city, `${st.left}:${st.right}`);
    if (SHOTS.has(city)) {
      const image = await tab.call("Page.captureScreenshot", { format: "png" });
      writeFileSync(path.resolve(import.meta.dirname, "3d", `landmark-${city}-night.png`), Buffer.from(image.data, "base64"));
    }
  }
  expect("all 20 city backdrops render distinct landmark pixels", new Set(fingerprints.values()).size === 20, `${new Set(fingerprints.values()).size}/20 distinct`);

  // Rapid switch while a transition is still running: latest station wins.
  await setStation(STATIONS.findIndex((station) => station.city === "巴黎"));
  await sleep(110);
  await setStation(STATIONS.findIndex((station) => station.city === "伦敦"));
  await sleep(80);
  const rapid = await tab.evaluate(() => {
    const s = window.StageWeather.getState();
    return { city: s.city, prev: s.cityPrev, mix: s.cityMix };
  });
  expect("rapid city change restarts blend toward latest city", rapid.city === "伦敦" && rapid.prev === "巴黎" && rapid.mix > 0 && rapid.mix < 1, JSON.stringify(rapid));
  await sleep(900);
  const finalState = await readState();
  expect("latest city settles cleanly", finalState.city === "伦敦" && finalState.mix === 1 && finalState.prev === null, JSON.stringify(finalState));

  // Mobile viewport keeps the same city plumbing and exposes landmarks above the radio.
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await tab.call("Page.navigate", { url: `${server.url(page)}?skin=golden&station=zj-voice` });
  await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready && window.StageWeather?.getState?.().started && window.StageLandmarks?.draw));
  await sleep(700);
  const mobile = await readState();
  expect("mobile shows the station city landmarks", mobile.city === "杭州" && mobile.sceneCity === "杭州" && mobile.mix === 1, JSON.stringify({ city: mobile.city, sceneCity: mobile.sceneCity, mix: mobile.mix }));
  expect("mobile landmarks share the mobile horizon", Math.abs(mobile.horizon - mobile.landmarkBase) < 0.01 && Math.abs(mobile.horizon - 844 * 0.49) < 1, JSON.stringify({ horizon: mobile.horizon, landmarkBase: mobile.landmarkBase }));
  const shot = await tab.call("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.resolve(import.meta.dirname, "3d", "landmark-hangzhou-night-mobile.png"), Buffer.from(shot.data, "base64"));

  expect("no page errors during landmark checks", pageErrors.length === 0, JSON.stringify(pageErrors));
} catch (error) {
  failed += 1;
  console.error("ERROR", error);
} finally {
  await browser.close?.();
  await server.close?.();
}

console.log(failed === 0 ? "ALL LANDMARK CHECKS PASSED" : `${failed} LANDMARK CHECK(S) FAILED`);
process.exitCode = failed === 0 ? 0 : 1;
