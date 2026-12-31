import path from "node:path";
import { writeFileSync, mkdirSync } from "node:fs";
import { WEATHER_KEY, STATION_COUNT } from "./weather-key.mjs";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5560, to: 5579, page });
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

const FREQ_STEP = (11.85 - 3.45) / (STATION_COUNT - 1);
const stationPos = (index) => ((3.45 + FREQ_STEP * index) - 3) / 9;

const WEATHER_SEED = `try {
  const data = Array.from({ length: ${STATION_COUNT} }, () => ({
    temp: 15, code: 0, isDay: 0, precip: 0, rain: 0, showers: 0, cloud: 20, wind: 3, utcOffset: 0
  }));
  data[9] = { temp: 16, code: 63, isDay: 0, precip: 1.8, rain: 0.85, showers: 0, cloud: 95, wind: 8, utcOffset: 28800 };
  window.localStorage.setItem(${JSON.stringify(WEATHER_KEY)}, JSON.stringify({ savedAt: Date.now(), data }));
} catch (_) {}`;

async function navigate(tab, url) {
  await tab.call("Page.navigate", { url });
  const ready = await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready && window.NightRadio), 30000, 120);
  await sleep(450);
  return ready;
}

async function readState(tab) {
  return tab.evaluate(() => ({ nr: window.NightRadio.getState(), d3d: window.Radio3D.getState() }));
}

try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Runtime.enable");
  await tab.call("Page.addScriptToEvaluateOnNewDocument", { source: WEATHER_SEED });

  const url = server.url(page);

  // ---- 1. Rain flag + tube warm-up (golden) ----
  const readyGolden = await navigate(tab, `${url}?skin=golden&station=shanghai`);
  expect("golden page ready", readyGolden);
  const rainFlag = await tab.evaluate(() => ({
    page: document.getElementById("page").dataset.rain,
    scene: document.getElementById("nightScene").dataset.rain,
    rainVar: document.getElementById("page").style.getPropertyValue("--rain")
  }));
  expect("rained station drives rain flag", rainFlag.page === "true" && rainFlag.scene === "true" && parseFloat(rainFlag.rainVar) > 0.5, JSON.stringify(rainFlag));
  await sleep(300);
  const offState = await readState(tab);
  expect(
    "powered off sits at base studio environment",
    offState.d3d.powerLevel === 0 && Math.abs(offState.d3d.envIntensity - 0.68) < 0.01,
    JSON.stringify({ powerLevel: offState.d3d.powerLevel, env: offState.d3d.envIntensity })
  );
  await shot(tab, "tuning-rain-off-golden");

  const t0 = Date.now();
  await tab.evaluate(() => document.getElementById("soundButton").click());
  await sleep(180);
  const early = await readState(tab);
  expect(
    "tube warm-up is gradual (not instant)",
    early.nr.powerState === "on" && early.d3d.powerLevel > 0 && early.d3d.powerLevel < 0.55 && early.d3d.warmupStyle === "tube" && Math.abs(early.d3d.leverX - early.d3d.leverTravel) < 1e-6,
    JSON.stringify({ powerLevel: early.d3d.powerLevel, warmup: early.d3d.warmup, style: early.d3d.warmupStyle, leverX: early.d3d.leverX, powerState: early.nr.powerState })
  );
  const goldenWarmed = await waitFor(tab, () => window.Radio3D.getState().powerLevel >= 0.97, 8000, 70);
  const goldenWarmMs = Date.now() - t0;
  expect("golden tube warms up to full", goldenWarmed && goldenWarmMs > 900 && goldenWarmMs < 7500, `warmMs=${goldenWarmMs}`);
  const goldenPlaying = await waitFor(tab, () => window.NightRadio.getState().playing === true, 18000, 100);
  expect("golden stream plays through tapped path", goldenPlaying);
  await sleep(900);
  const onState = await readState(tab);
  expect(
    "rain night cold light removed: environment stays constant while raining",
    Math.abs(onState.d3d.envIntensity - offState.d3d.envIntensity) < 1e-6 && Math.abs(onState.d3d.envIntensity - 0.68) < 0.01,
    JSON.stringify({ offEnv: offState.d3d.envIntensity, onEnv: onState.d3d.envIntensity })
  );
  expect(
    "signal ladder glows bright when powered (new high-contrast colour)",
    onState.d3d.signalEmissive > 1.4,
    String(onState.d3d.signalEmissive)
  );
  expect(
    "warm-up ramps dial/night/lever/signal emissives",
    onState.d3d.dialEmissive > 0.7 && onState.d3d.nightEmissive > 0.75 && onState.d3d.leverEmissive > 0.4 && onState.d3d.signalEmissive > 0.95 && early.d3d.dialEmissive < onState.d3d.dialEmissive * 0.55,
    JSON.stringify({ dial: onState.d3d.dialEmissive, earlyDial: early.d3d.dialEmissive, night: onState.d3d.nightEmissive, lever: onState.d3d.leverEmissive, signal: onState.d3d.signalEmissive })
  );
  expect(
    "HLS stream uses live analyser",
    onState.nr.streamTapped === true && onState.nr.signalMode === "live" && onState.nr.signalLevel > 0.06,
    JSON.stringify({ tapped: onState.nr.streamTapped, mode: onState.nr.signalMode, level: onState.nr.signalLevel })
  );
  const liveSamples = [];
  for (let i = 0; i < 14; i += 1) {
    liveSamples.push(await tab.evaluate(() => window.NightRadio.getState().signalLevel));
    await sleep(110);
  }
  const liveSpread = Math.max(...liveSamples) - Math.min(...liveSamples);
  expect("live signal level moves with audio", liveSpread > 0.012, JSON.stringify({ liveSpread, samples: liveSamples }));
  await shot(tab, "tuning-rain-on-golden");

  // ---- 2. Real tuning sweep ----
  const currentIndex = await tab.evaluate(() => window.NightRadio.getState().stationIndex);
  const nextIndex = currentIndex + 1;
  await tab.evaluate((index) => { window.__tuningCheckNext = index; }, nextIndex);
  const posFrom = stationPos(currentIndex);
  const posTo = stationPos(nextIndex);
  const midNext = (posFrom + posTo) / 2;
  await tab.evaluate((pos) => window.NightRadio.tunePreview(pos), midNext);
  await sleep(260);
  const gapState = await readState(tab);
  expect(
    "dragging into a gap keeps old stream alive, ducked and hissing",
    gapState.nr.dragging === true && gapState.nr.searching === true && gapState.nr.playing === true
      && gapState.nr.tune.staticLevel > 0.6 && gapState.nr.tune.whistleLevel > 0.01
      && gapState.nr.tune.whistleHz > 500 && gapState.nr.tune.whistleHz < 1800
      && gapState.nr.streamGainTarget <= 0.06,
    JSON.stringify({ dragging: gapState.nr.dragging, searching: gapState.nr.searching, playing: gapState.nr.playing, tune: gapState.nr.tune, gainTarget: gapState.nr.streamGainTarget })
  );
  await sleep(420);
  const ducked = await tab.evaluate(() => window.NightRadio.getState());
  expect("old stream volume ducks while sweeping", ducked.streamGain < 0.22 && ducked.streamGainTarget <= 0.06, JSON.stringify({ gain: ducked.streamGain, target: ducked.streamGainTarget }));
  const wobbleSamples = [];
  for (let i = 0; i < 6; i += 1) {
    wobbleSamples.push(await tab.evaluate(() => {
      const t = window.NightRadio.getState().tune;
      return { drift: t.whistleDrift, beat: t.whistleBeatHz };
    }));
    await sleep(90);
  }
  const driftSpread = Math.max(...wobbleSamples.map((s) => s.drift)) - Math.min(...wobbleSamples.map((s) => s.drift));
  const beatSpread = Math.max(...wobbleSamples.map((s) => s.beat)) - Math.min(...wobbleSamples.map((s) => s.beat));
  expect(
    "heterodyne whistle wobbles organically (drifting pitch + beat)",
    driftSpread > 0.8 && beatSpread > 0.05,
    JSON.stringify({ driftSpread, beatSpread, wobbleSamples })
  );
  await shot(tab, "tuning-sweep-gap");

  await tab.evaluate((pos) => window.NightRadio.tunePreview(pos), posTo - 0.004);
  await sleep(220);
  const lockPreview = await readState(tab);
  const shownName = await tab.evaluate(() => document.getElementById("stationName").textContent);
  expect(
    "approaching a station fades hiss/whistle and previews that station",
    lockPreview.nr.dragging === true && lockPreview.nr.searching === false
      && lockPreview.nr.tune.staticLevel < 1e-6 && lockPreview.nr.tune.whistleLevel < 1e-6
      && lockPreview.nr.stationIndex === currentIndex && lockPreview.nr.station.includes("上海")
      && shownName.includes("动感101"),
    JSON.stringify({ dragging: lockPreview.nr.dragging, searching: lockPreview.nr.searching, tune: lockPreview.nr.tune, stationIndex: lockPreview.nr.stationIndex, shownName })
  );

  await tab.evaluate((pos) => window.NightRadio.tuneCommit(pos), posTo - 0.004);
  await sleep(120);
  const committedLoading = await tab.evaluate(() => window.NightRadio.getState());
  expect(
    "tuneCommit switches station and clears tuning audio",
    committedLoading.stationIndex === nextIndex && committedLoading.dragging === false && committedLoading.searching === false
      && committedLoading.tune.whistleLevel < 1e-6,
    JSON.stringify({ index: committedLoading.stationIndex, dragging: committedLoading.dragging, searching: committedLoading.searching, tune: committedLoading.tune, station: committedLoading.station })
  );
  const nextPlaying = await waitFor(tab, () => window.NightRadio.getState().playing === true && window.NightRadio.getState().stationIndex === window.__tuningCheckNext, 18000, 100);
  await sleep(700);
  const afterCommit = await readState(tab);
  expect(
    "new station fades back in with clean locked meter",
    nextPlaying && afterCommit.nr.station.includes("动感101") && afterCommit.nr.streamGain > 0.6
      && afterCommit.nr.tune.staticLevel < 1e-6 && afterCommit.nr.tune.whistleLevel < 1e-6
      && afterCommit.nr.signalMode === "live",
    JSON.stringify({ playing: afterCommit.nr.playing, station: afterCommit.nr.station, gain: afterCommit.nr.streamGain, tune: afterCommit.nr.tune, mode: afterCommit.nr.signalMode })
  );

  // same-station release must not reload or drop playback
  await tab.evaluate((pos) => window.NightRadio.tunePreview(pos), posTo);
  await sleep(160);
  await tab.evaluate((pos) => window.NightRadio.tuneCommit(pos), posTo);
  const sameHold = [];
  for (let i = 0; i < 6; i += 1) {
    sameHold.push(await tab.evaluate(() => {
      const s = window.NightRadio.getState();
      return { playing: s.playing, dragging: s.dragging, gainTarget: s.streamGainTarget };
    }));
    await sleep(70);
  }
  await sleep(360);
  const sameEnd = await tab.evaluate(() => window.NightRadio.getState());
  expect(
    "releasing on the same station keeps playing and restores gain",
    sameHold.every((s) => s.playing && !s.dragging) && sameEnd.streamGain > 0.65 && sameEnd.stationIndex === nextIndex,
    JSON.stringify({ sameHold, gain: sameEnd.streamGain, index: sameEnd.stationIndex })
  );

  // keyboard/step sweep uses the same heterodyne while dial animates
  await tab.evaluate(() => window.NightRadio.stepStation(1));
  await sleep(110);
  const stepMid = await readState(tab);
  expect(
    "step tuning animates dial with sweep noise/whistle",
    stepMid.nr.stationIndex === nextIndex + 1 && (stepMid.nr.tune.staticLevel > 0.08 || stepMid.nr.tune.whistleLevel > 0.002),
    JSON.stringify({ index: stepMid.nr.stationIndex, tune: stepMid.nr.tune })
  );
  await sleep(1400);
  const stepEnd = await tab.evaluate(() => window.NightRadio.getState());
  expect("step sweep clears after animation", stepEnd.tune.staticLevel < 1e-6 && stepEnd.tune.whistleLevel < 1e-6, JSON.stringify(stepEnd.tune));

  // ---- 3. Modern skin warm-up is quick ----
  const readyAlu = await navigate(tab, `${url}?skin=alu&station=shanghai`);
  expect("alu page ready", readyAlu);
  const aluT0 = Date.now();
  await tab.evaluate(() => document.getElementById("soundButton").click());
  const aluWarmed = await waitFor(tab, () => window.Radio3D.getState().powerLevel >= 0.97, 4000, 50);
  const aluWarmMs = Date.now() - aluT0;
  const aluState = await readState(tab);
  expect(
    "alu LED skin lights up fast (much quicker than tube)",
    aluWarmed && aluState.d3d.warmupStyle === "led" && aluWarmMs < goldenWarmMs && aluWarmMs < 2500,
    JSON.stringify({ aluWarmMs, goldenWarmMs, style: aluState.d3d.warmupStyle, warmup: aluState.d3d.warmup })
  );
  const aluPlaying = await waitFor(tab, () => window.NightRadio.getState().playing === true, 18000, 100);
  await sleep(500);
  const aluOn = await readState(tab);
  const aluRainFlag = await tab.evaluate(() => document.getElementById("page").dataset.rain);
  expect("alu plays while raining (rain flag only, no cold light)", aluPlaying && aluRainFlag === "true" && Math.abs(aluOn.d3d.envIntensity - 0.68) < 0.01, JSON.stringify({ playing: aluPlaying, rainFlag: aluRainFlag, env: aluOn.d3d.envIntensity }));

  // switching to a dry station clears the rain flag
  await tab.evaluate(() => document.querySelectorAll(".station-pin")[0]?.click());
  await sleep(700);
  const dryFlag = await tab.evaluate(() => ({ page: document.getElementById("page").dataset.rain, scene: document.getElementById("nightScene").dataset.rain }));
  expect("switching to a dry station clears rain flag", dryFlag.page === "false" && dryFlag.scene === "false", JSON.stringify(dryFlag));
  await shot(tab, "tuning-alu-clear");

  // ---- 4. Non-CORS direct stream falls back to raw element + estimate meter ----
  const readyRaw = await navigate(tab, `${url}?skin=golden&station=reykjavik`);
  expect("reykjavik page ready", readyRaw);
  await tab.evaluate(() => document.getElementById("soundButton").click());
  await sleep(400);
  const rawLoading = await tab.evaluate(() => window.NightRadio.getState());
  expect(
    "non-CORS station (utvarpsaga) uses raw fallback, not tapped",
    rawLoading.streamTapped === false && rawLoading.signalMode === "estimate" && rawLoading.powerState === "on",
    JSON.stringify({ tapped: rawLoading.streamTapped, mode: rawLoading.signalMode, state: rawLoading.powerState })
  );
  const rawPlaying = await waitFor(tab, () => window.NightRadio.getState().playing === true, 20000, 120);
  expect("raw fallback stream plays", rawPlaying);
  if (rawPlaying) {
    await sleep(600);
    const rawSamples = [];
    for (let i = 0; i < 14; i += 1) {
      rawSamples.push(await tab.evaluate(() => window.NightRadio.getState().signalLevel));
      await sleep(110);
    }
    const rawSpread = Math.max(...rawSamples) - Math.min(...rawSamples);
    const rawMean = rawSamples.reduce((a, b) => a + b, 0) / rawSamples.length;
    const rawGain = await tab.evaluate(() => window.NightRadio.getState().streamGain);
    expect(
      "estimate meter dances while raw stream plays (duck + fade controlled by volume)",
      rawSpread > 0.025 && rawMean > 0.25 && rawGain > 0.6,
      JSON.stringify({ rawSpread, rawMean, gain: rawGain, samples: rawSamples })
    );
  }

  console.log(failed === 0 ? "ALL TUNING / WARMUP / RAIN / METER CHECKS PASSED" : `${failed} CHECK(S) FAILED`);
  await tab.close();
  await browser.close();
  await server.close();
  if (failed) process.exitCode = 1;
} catch (error) {
  console.error("CHECK FAILED", error?.stack || error);
  await browser.close().catch(() => {});
  await server.close().catch(() => {});
  process.exitCode = 1;
}
