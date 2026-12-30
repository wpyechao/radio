import path from "node:path";
import { pathToFileURL } from "node:url";

const skillLib = "C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(pathToFileURL(`${skillLib}/browser.mjs`).href);
const { serveFolder } = await import(pathToFileURL(`${skillLib}/serve.mjs`).href);

const root = path.resolve(import.meta.dirname, "..");
const pagePath = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5460, to: 5479, page: pagePath });
const browser = startChrome({
  base: path.resolve(import.meta.dirname, ".chrome"),
  args: ["--window-size=1440,900", "--autoplay-policy=no-user-gesture-required", "--mute-audio"]
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(tab, fn, timeout = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await tab.evaluate(fn)) return true;
    await sleep(200);
  }
  return false;
}

try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Runtime.enable");
  await tab.call("Page.addScriptToEvaluateOnNewDocument", {
    source: "window.__errs=[];addEventListener('error',e=>__errs.push(String(e.message||e.error)));addEventListener('unhandledrejection',e=>__errs.push(String(e.reason)));"
  });

  const stationArg = process.argv[2] ? `?station=${encodeURIComponent(process.argv[2])}` : "";
  await tab.call("Page.navigate", { url: `${server.url(pagePath)}${stationArg}` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("stationName"));
  const weatherReady = await waitFor(tab, () => {
    const el = document.getElementById("weatherPill");
    return el && ["ready", "error"].includes(el.dataset.state);
  }, 14000);

  const initial = await tab.evaluate(() => ({
    station: document.getElementById("stationName").textContent,
    city: document.getElementById("cityName").textContent,
    clock: document.getElementById("localClock").textContent,
    temp: document.getElementById("weatherTemp").textContent,
    desc: document.getElementById("weatherDesc").textContent,
    weatherState: document.getElementById("weatherPill").dataset.state,
    weatherText: document.getElementById("weatherPillText").textContent,
    rainyPins: [...document.querySelectorAll(".station-pin.is-rainy")].map((pin) => pin.querySelector(".pin-code").textContent),
    dialNumbers: document.querySelectorAll(".dial-number").length,
    dialTicks: document.querySelectorAll(".dial-ticks .tick").length,
    dialPins: document.querySelectorAll(".station-pin").length,
    selectOptions: document.querySelectorAll("#stationJump option").length,
    audio: { paused: document.getElementById("radioAudio").paused, ready: document.getElementById("radioAudio").readyState },
    errors: window.__errs
  }));
  console.log("INITIAL", JSON.stringify({ weatherReady, ...initial }, null, 2));

  await tab.evaluate(() => document.getElementById("soundButton").click());
  const live = await waitFor(tab, () => {
    const audio = document.getElementById("radioAudio");
    return !audio.paused && audio.readyState >= 2 && audio.currentTime > 0.4;
  }, 22000);
  const audioState = await tab.evaluate(() => {
    const audio = document.getElementById("radioAudio");
    return {
      live: !audio.paused && audio.readyState >= 2 && audio.currentTime > 0.4,
      paused: audio.paused,
      readyState: audio.readyState,
      currentTime: Number(audio.currentTime.toFixed(2)),
      duration: audio.duration,
      src: audio.currentSrc,
      buttonState: document.getElementById("soundButton").dataset.state,
      buttonLabel: document.getElementById("soundLabel").textContent,
      dot: document.getElementById("onairDot").className,
      streamNote: document.getElementById("streamNote").textContent,
      errors: window.__errs
    };
  });
  console.log("AUDIO", JSON.stringify({ live, ...audioState }, null, 2));

  await tab.evaluate(() => document.getElementById("soundButton").click());
  await sleep(300);
  const off = await tab.evaluate(() => ({
    paused: document.getElementById("radioAudio").paused,
    buttonState: document.getElementById("soundButton").dataset.state,
    buttonLabel: document.getElementById("soundLabel").textContent,
    src: document.getElementById("radioAudio").getAttribute("src"),
    dot: document.getElementById("onairDot").className
  }));
  console.log("OFF", JSON.stringify(off, null, 2));

  await tab.evaluate(() => {
    const knob = document.getElementById("knob");
    const fire = (key) => knob.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    fire("ArrowRight");
  });
  await sleep(1100);
  const next = await tab.evaluate(() => ({
    station: document.getElementById("stationName").textContent,
    freq: document.getElementById("frequency").textContent,
    value: document.getElementById("knob").getAttribute("aria-valuenow"),
    activePin: document.querySelector(".station-pin.is-active .pin-code")?.textContent,
    errors: window.__errs
  }));
  console.log("KEYBOARD_NEXT", JSON.stringify(next, null, 2));

  await tab.call("Page.navigate", { url: `${server.url(pagePath)}?station=auckland` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("stationName"));
  await waitFor(tab, () => {
    const el = document.getElementById("weatherPill");
    return el && ["ready", "error"].includes(el.dataset.state);
  }, 14000);
  const rain = await tab.evaluate(() => ({
    station: document.getElementById("stationName").textContent,
    dataRain: document.getElementById("page").dataset.rain,
    sceneRain: document.getElementById("nightScene").dataset.rain,
    rainOpacity: getComputedStyle(document.querySelector(".rain-tag")).opacity,
    temp: document.getElementById("weatherTemp").textContent,
    desc: document.getElementById("weatherDesc").textContent,
    moon: document.getElementById("moonName").textContent,
    errors: window.__errs
  }));
  console.log("RAIN", JSON.stringify(rain, null, 2));

  await tab.close();
  await browser.close();
  await server.close();
} catch (error) {
  console.error("CHECK FAILED", error);
  await browser.close().catch(() => {});
  await server.close().catch(() => {});
  process.exitCode = 1;
}
