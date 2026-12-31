import path from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5500, to: 5519, page });
const browser = startChrome({
  base: path.resolve(import.meta.dirname, ".chrome"),
  args: ["--window-size=1440,960", "--autoplay-policy=no-user-gesture-required", "--mute-audio"]
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
mkdirSync(path.resolve(import.meta.dirname, "3d"), { recursive: true });

async function waitFor(tab, fn, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await tab.evaluate(fn)) return true;
    await sleep(150);
  }
  return false;
}

async function shot(tab, name) {
  const image = await tab.call("Page.captureScreenshot", { format: "png" });
  writeFileSync(path.resolve(import.meta.dirname, "3d", `${name}.png`), Buffer.from(image.data, "base64"));
}

let failed = 0;
function expect(label, cond, detail = "") {
  if (!cond) {
    failed += 1;
    console.log(`FAIL ${label}`, detail);
  } else {
    console.log(`OK   ${label}`);
  }
}

const pageErrors = [];

try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Runtime.enable");
  browser.on((event) => {
    if (event.method === "Runtime.exceptionThrown") {
      pageErrors.push(event.params.exceptionDetails.text + " " + (event.params.exceptionDetails.exception?.description || ""));
    }
  });
  await tab.call("Page.addScriptToEvaluateOnNewDocument", {
    source: `
      window.__ms = { handlers: {}, setCalls: [] };
      (() => {
        const ms = navigator.mediaSession;
        if (!ms) return;
        const proto = Object.getPrototypeOf(ms);
        const orig = proto.setActionHandler;
        proto.setActionHandler = function(action, handler) {
          window.__ms.handlers[action] = handler;
          window.__ms.setCalls.push(action);
          return orig.call(this, action, handler);
        };
      })();
    `
  });

  const url = server.url(page);
  await tab.call("Page.navigate", { url: `${url}?skin=golden&station=shanghai` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("sleepToggle") && document.getElementById("stationName").textContent.includes("94.7"));
  await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready), 30000);
  await sleep(700);

  // ---- initial state ----
  const initial = await tab.evaluate(() => {
    const panel = document.getElementById("sleepPanel");
    const toggle = document.getElementById("sleepToggle");
    const options = [...document.querySelectorAll(".sleep-option")];
    const state = window.NightRadio.getState();
    const sizes = [".sleep-toggle", ".sleep-panel-title", ".sleep-remaining", ".sleep-option strong", ".sleep-option span", ".sleep-cancel", ".sleep-note"]
      .map((sel) => [sel, parseFloat(getComputedStyle(document.querySelector(sel)).fontSize)]);
    return {
      panelHidden: panel.hidden,
      expanded: toggle.getAttribute("aria-expanded"),
      label: document.getElementById("sleepLabel").textContent,
      optionValues: options.map((o) => o.dataset.sleepMinutes),
      pressed: options.map((o) => o.getAttribute("aria-pressed")),
      cancelHidden: document.getElementById("sleepCancel").hidden,
      toggleHeight: Math.round(toggle.getBoundingClientRect().height),
      sleepTimer: state.sleepTimer,
      sleepDuck: state.sleepDuck,
      sizes,
      media: state.mediaSession,
      handlers: Object.keys(window.__ms.handlers).sort(),
      hasArt: Boolean(navigator.mediaSession?.metadata?.artwork?.[0]?.src?.includes("media-art.png"))
    };
  });
  expect("sleep toggle + panel start idle", initial.panelHidden && initial.expanded === "false" && initial.label === "睡眠" && initial.cancelHidden, JSON.stringify(initial));
  expect("only 30/60/90 minute options", initial.optionValues.join(",") === "30,60,90" && initial.pressed.every((p) => p === "false"), JSON.stringify(initial.optionValues));
  expect("sleep UI text is at least 12px", initial.sizes.every(([, size]) => size >= 12), JSON.stringify(initial.sizes));
  expect("media session metadata wired without PWA", initial.media.supported && initial.media.title.includes("上海经典音乐广播") && initial.hasArt && initial.media.playbackState === "none", JSON.stringify(initial.media));
  expect("media session action handlers registered", ["nexttrack", "pause", "play", "previoustrack", "stop"].every((name) => initial.handlers.includes(name)), JSON.stringify(initial.handlers));

  // ---- open panel on desktop ----
  await tab.evaluate(() => document.getElementById("sleepToggle").click());
  await sleep(260);
  const opened = await tab.evaluate(() => {
    const panel = document.getElementById("sleepPanel");
    const rect = panel.getBoundingClientRect();
    const options = [...document.querySelectorAll(".sleep-option")].map((o) => ({ h: Math.round(o.getBoundingClientRect().height), w: Math.round(o.getBoundingClientRect().width) }));
    return {
      hidden: panel.hidden,
      expanded: document.getElementById("sleepToggle").getAttribute("aria-expanded"),
      rect: { left: Math.round(rect.left), top: Math.round(rect.top), right: Math.round(rect.right), bottom: Math.round(rect.bottom) },
      innerW: window.innerWidth,
      innerH: window.innerHeight,
      options
    };
  });
  expect("panel opens inside desktop viewport", !opened.hidden && opened.expanded === "true" && opened.rect.left >= 0 && opened.rect.right <= opened.innerW && opened.rect.bottom <= opened.innerH, JSON.stringify(opened));
  expect("30/60/90 keys are generous tap targets", opened.options.every((o) => o.h >= 44 && o.w >= 60), JSON.stringify(opened.options));
  await shot(tab, "sleep-desktop-panel");

  // ---- choose 60 minutes ----
  await tab.evaluate(() => document.querySelector('.sleep-option[data-sleep-minutes="60"]').click());
  await sleep(350);
  const chosen60 = await tab.evaluate(() => {
    const state = window.NightRadio.getState();
    return {
      panelHidden: document.getElementById("sleepPanel").hidden,
      label: document.getElementById("sleepLabel").textContent,
      counting: document.getElementById("sleepLabel").classList.contains("is-counting"),
      active: document.getElementById("sleepToggle").classList.contains("is-active"),
      focus: document.activeElement?.id || "",
      sleepTimer: state.sleepTimer,
      sleepDuck: state.sleepDuck,
      status: document.getElementById("sleepStatus").textContent
    };
  });
  expect("60 min starts countdown and closes panel", chosen60.panelHidden && chosen60.sleepTimer?.minutes === 60 && chosen60.sleepTimer.remainingMs > 3590000 && chosen60.sleepTimer.remainingMs <= 3600000 && !chosen60.sleepTimer.fading, JSON.stringify(chosen60));
  expect("active pill shows mm:ss countdown", chosen60.counting && chosen60.active && /^(60:00|59:5\d)$/.test(chosen60.label) && chosen60.focus === "sleepToggle", JSON.stringify(chosen60));
  expect("screen reader status announces timer", chosen60.status.includes("60 分钟已开启"), chosen60.status);

  await sleep(1250);
  const ticked = await tab.evaluate(() => {
    const state = window.NightRadio.getState();
    return { label: document.getElementById("sleepLabel").textContent, remainingMs: state.sleepTimer?.remainingMs };
  });
  expect("countdown ticks down", ticked.label !== chosen60.label && ticked.remainingMs < chosen60.sleepTimer.remainingMs - 800, JSON.stringify(ticked));

  await tab.evaluate(() => document.getElementById("sleepToggle").click());
  await sleep(240);
  const reopened = await tab.evaluate(() => {
    const pressed = [...document.querySelectorAll(".sleep-option")].filter((o) => o.getAttribute("aria-pressed") === "true").map((o) => o.dataset.sleepMinutes);
    return {
      pressed,
      cancelHidden: document.getElementById("sleepCancel").hidden,
      remaining: document.getElementById("sleepRemaining").textContent
    };
  });
  expect("reopened panel reflects active timer", reopened.pressed.join(",") === "60" && !reopened.cancelHidden && reopened.remaining.startsWith("剩余 "), JSON.stringify(reopened));

  // switch to 30 min
  await tab.evaluate(() => document.querySelector('.sleep-option[data-sleep-minutes="30"]').click());
  await sleep(260);
  const switched = await tab.evaluate(() => window.NightRadio.getState().sleepTimer);
  expect("switching duration replaces timer", switched?.minutes === 30 && switched.remainingMs > 1790000 && switched.remainingMs <= 1800000, JSON.stringify(switched));

  // ---- power on, verify media session playback + fade + expiry ----
  await tab.evaluate(() => document.getElementById("soundButton").click());
  await waitFor(tab, () => window.NightRadio.getState().powerOn === true, 5000);
  await sleep(260);
  const powered = await tab.evaluate(() => {
    const state = window.NightRadio.getState();
    return { powerOn: state.powerOn, playbackState: state.mediaSession.playbackState, label: document.getElementById("sleepLabel").textContent };
  });
  expect("power on keeps sleep countdown armed", powered.powerOn && powered.playbackState === "paused" && /^(30:00|29:5\d)$/.test(powered.label), JSON.stringify(powered));

  // deterministic fake "playing" event on whichever audio element is active
  const playing = await tab.evaluate(() => {
    [...document.querySelectorAll("audio")].forEach((el) => el.dispatchEvent(new Event("playing")));
    const state = window.NightRadio.getState();
    return { playing: state.playing, mediaPlayback: state.mediaSession.playbackState };
  });
  expect("playing stream reports playing to media session", playing.playing && playing.mediaPlayback === "playing", JSON.stringify(playing));

  await tab.evaluate(() => {
    window.__realNow = Date.now;
    window.__msOffset = 30 * 60000 - 4000;
    Date.now = () => window.__realNow() + window.__msOffset;
  });
  await sleep(700);
  const fading = await tab.evaluate(() => {
    const state = window.NightRadio.getState();
    return {
      fading: state.sleepTimer?.fading,
      sleepDuck: state.sleepDuck,
      outputGain: state.outputGain,
      streamGain: state.streamGain,
      label: document.getElementById("sleepLabel").textContent
    };
  });
  const expectedOut = Number(Math.min(1, fading.streamGain * fading.sleepDuck).toFixed(3));
  expect("last 10 seconds fade audio smoothly", fading.fading === true && fading.sleepDuck > 0.05 && fading.sleepDuck < 0.6 && Math.abs(fading.outputGain - expectedOut) <= 0.002 && /^00:0[1-4]$/.test(fading.label), JSON.stringify({ ...fading, expectedOut }));

  await tab.evaluate(() => { window.__msOffset = 30 * 60000 + 500; });
  await sleep(600);
  const expired = await tab.evaluate(() => {
    const state = window.NightRadio.getState();
    return {
      powerOn: state.powerOn,
      powerState: state.powerState,
      sleepTimer: state.sleepTimer,
      sleepDuck: state.sleepDuck,
      label: document.getElementById("sleepLabel").textContent,
      active: document.getElementById("sleepToggle").classList.contains("is-active"),
      status: document.getElementById("sleepStatus").textContent,
      note: document.getElementById("streamNote").textContent,
      mediaPlayback: state.mediaSession.playbackState
    };
  });
  expect("timer expiry powers radio off and resets UI", !expired.powerOn && expired.powerState === "off" && expired.sleepTimer === null && expired.sleepDuck === 1 && expired.label === "睡眠" && !expired.active && expired.mediaPlayback === "none", JSON.stringify(expired));
  expect("expiry is announced and noted", expired.status.includes("自动关机") && expired.note.includes("睡眠定时已到"), JSON.stringify(expired));
  await tab.evaluate(() => { Date.now = window.__realNow; });

  // ---- manual power off cancels timer ----
  await tab.evaluate(() => {
    document.getElementById("sleepToggle").click();
    document.querySelector('.sleep-option[data-sleep-minutes="30"]').click();
    document.getElementById("soundButton").click();
  });
  await waitFor(tab, () => window.NightRadio.getState().powerOn === true, 5000);
  await tab.evaluate(() => document.getElementById("soundButton").click());
  await sleep(320);
  const manualOff = await tab.evaluate(() => {
    const state = window.NightRadio.getState();
    return { powerState: state.powerState, sleepTimer: state.sleepTimer, sleepDuck: state.sleepDuck, label: document.getElementById("sleepLabel").textContent };
  });
  expect("manual power off cancels sleep timer", manualOff.powerState === "off" && manualOff.sleepTimer === null && manualOff.sleepDuck === 1 && manualOff.label === "睡眠", JSON.stringify(manualOff));

  // ---- cancel during fade restores gain ----
  await tab.evaluate(() => {
    document.getElementById("sleepToggle").click();
    document.querySelector('.sleep-option[data-sleep-minutes="90"]').click();
    window.__realNow = Date.now;
    window.__msOffset = 90 * 60000 - 3000;
    Date.now = () => window.__realNow() + window.__msOffset;
  });
  await sleep(650);
  const previewFade = await tab.evaluate(() => window.NightRadio.getState().sleepDuck);
  await tab.evaluate(() => document.getElementById("sleepToggle").click());
  await sleep(220);
  await tab.evaluate(() => document.getElementById("sleepCancel").click());
  await sleep(260);
  const cancelled = await tab.evaluate(() => {
    Date.now = window.__realNow;
    const state = window.NightRadio.getState();
    return {
      sleepTimer: state.sleepTimer,
      sleepDuck: state.sleepDuck,
      panelHidden: document.getElementById("sleepPanel").hidden,
      label: document.getElementById("sleepLabel").textContent,
      status: document.getElementById("sleepStatus").textContent,
      focus: document.activeElement?.id || ""
    };
  });
  expect("cancel during fade restores full volume", previewFade < 0.5 && cancelled.sleepTimer === null && cancelled.sleepDuck === 1 && cancelled.panelHidden && cancelled.label === "睡眠", JSON.stringify({ previewFade, cancelled }));
  expect("cancel is announced and focus returns", cancelled.status.includes("已取消") && cancelled.focus === "sleepToggle", JSON.stringify(cancelled));

  // ---- media session handlers drive radio ----
  const mediaBase = await tab.evaluate(() => ({
    index: window.NightRadio.getState().stationIndex,
    title: window.NightRadio.getState().mediaSession.title
  }));
  await tab.evaluate(() => window.__ms.handlers.play?.());
  await sleep(320);
  const mediaPlay = await tab.evaluate(() => ({ powerOn: window.NightRadio.getState().powerOn, playbackState: window.NightRadio.getState().mediaSession.playbackState }));
  await tab.evaluate(() => window.__ms.handlers.nexttrack?.());
  await sleep(700);
  const mediaNext = await tab.evaluate(() => {
    const state = window.NightRadio.getState();
    return { index: state.stationIndex, station: state.station, title: state.mediaSession.title, artist: navigator.mediaSession.metadata?.artist || "" };
  });
  await tab.evaluate(() => window.__ms.handlers.previoustrack?.());
  await sleep(700);
  const mediaPrev = await tab.evaluate(() => {
    const state = window.NightRadio.getState();
    return { index: state.stationIndex, station: state.station, title: state.mediaSession.title };
  });
  await tab.evaluate(() => window.__ms.handlers.pause?.());
  await sleep(320);
  const mediaPause = await tab.evaluate(() => {
    const state = window.NightRadio.getState();
    return { powerOn: state.powerOn, playbackState: state.mediaSession.playbackState };
  });
  expect("media session play powers on", mediaPlay.powerOn === true, JSON.stringify(mediaPlay));
  expect("media session next/previous switch stations and metadata", mediaNext.index === mediaBase.index + 1 && mediaNext.title.includes("动感101") && mediaNext.artist.includes("上海") && mediaPrev.index === mediaBase.index && mediaPrev.title === mediaBase.title && mediaPrev.title.includes("94.7"), JSON.stringify({ mediaBase, mediaNext, mediaPrev }));
  expect("media session pause powers off", mediaPause.powerOn === false && mediaPause.playbackState === "none", JSON.stringify(mediaPause));

  // ---- panel exclusivity + Escape ----
  await tab.evaluate(() => document.getElementById("sleepToggle").click());
  await sleep(140);
  await tab.evaluate(() => document.getElementById("favToggle").click());
  await sleep(220);
  const exclusive = await tab.evaluate(() => ({
    sleepHidden: document.getElementById("sleepPanel").hidden,
    favHidden: document.getElementById("favPanel").hidden
  }));
  expect("opening favorites closes sleep panel", exclusive.sleepHidden && !exclusive.favHidden, JSON.stringify(exclusive));
  await tab.evaluate(() => document.getElementById("sleepToggle").click());
  await sleep(220);
  const swapped = await tab.evaluate(() => ({
    sleepHidden: document.getElementById("sleepPanel").hidden,
    favHidden: document.getElementById("favPanel").hidden
  }));
  expect("opening sleep closes favorites panel", !swapped.sleepHidden && swapped.favHidden, JSON.stringify(swapped));
  await tab.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
  await tab.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
  await sleep(160);
  const escaped = await tab.evaluate(() => ({ hidden: document.getElementById("sleepPanel").hidden, focus: document.activeElement?.id || "" }));
  expect("Escape closes sleep panel and restores focus", escaped.hidden && escaped.focus === "sleepToggle", JSON.stringify(escaped));

  // ---- mobile layout ----
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await tab.call("Page.navigate", { url: `${url}?skin=golden&station=shanghai` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("sleepToggle"));
  await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready), 30000);
  await sleep(650);
  await tab.evaluate(() => {
    document.getElementById("sleepToggle").click();
    document.querySelector('.sleep-option[data-sleep-minutes="90"]').click();
  });
  await sleep(350);
  const mobile = await tab.evaluate(() => {
    const rect = (id) => {
      const r = document.getElementById(id).getBoundingClientRect();
      return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) };
    };
    const overlap = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    const sleep = rect("sleepToggle");
    const fav = rect("favToggle");
    const dock = rect("viewDock");
    const skin = rect("skinDock");
    return {
      sleep, fav, dock, skin,
      overlapSleepFav: overlap(sleep, fav),
      dockClear: dock.left > skin.right,
      fits: dock.right <= innerWidth && sleep.left >= 0 && fav.right <= innerWidth,
      label: document.getElementById("sleepLabel").textContent,
      scrollW: document.documentElement.scrollWidth,
      innerW: innerWidth
    };
  });
  expect("mobile top bar fits with active sleep countdown", mobile.dockClear && mobile.fits && !mobile.overlapSleepFav && mobile.label === "90:00" && mobile.scrollW <= mobile.innerW, JSON.stringify(mobile));
  await shot(tab, "sleep-mobile-active");
  await tab.evaluate(() => document.getElementById("sleepToggle").click());
  await sleep(260);
  const mobilePanel = await tab.evaluate(() => {
    const panel = document.getElementById("sleepPanel").getBoundingClientRect();
    const options = [...document.querySelectorAll(".sleep-option")].map((o) => o.getBoundingClientRect());
    return {
      left: Math.round(panel.left), right: Math.round(panel.right), top: Math.round(panel.top), bottom: Math.round(panel.bottom),
      innerW: innerWidth, innerH: innerHeight,
      optionHeights: options.map((r) => Math.round(r.height)),
      scrollW: document.documentElement.scrollWidth,
      pressed: [...document.querySelectorAll(".sleep-option")].filter((o) => o.getAttribute("aria-pressed") === "true").map((o) => o.dataset.sleepMinutes)
    };
  });
  await shot(tab, "sleep-mobile-panel");
  expect("mobile sleep panel fits viewport", mobilePanel.left >= 0 && mobilePanel.right <= mobilePanel.innerW && mobilePanel.top >= 0 && mobilePanel.bottom <= mobilePanel.innerH && mobilePanel.scrollW <= mobilePanel.innerW && mobilePanel.optionHeights.every((h) => h >= 44) && mobilePanel.pressed.join(",") === "90", JSON.stringify(mobilePanel));

  // narrower phones with a long 90:00 countdown must still clear the skin dock
  for (const [w, h] of [[360, 780], [320, 720]]) {
    await tab.call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: true });
    await sleep(300);
    const small = await tab.evaluate(() => {
      const sleep = document.getElementById("sleepToggle").getBoundingClientRect();
      const fav = document.getElementById("favToggle").getBoundingClientRect();
      const dock = document.getElementById("viewDock").getBoundingClientRect();
      const skin = document.getElementById("skinDock").getBoundingClientRect();
      return {
        dockClear: Math.round(dock.left) > Math.round(skin.right),
        fits: Math.round(dock.right) <= innerWidth && Math.round(sleep.left) >= 0 && Math.round(fav.right) <= innerWidth,
        overlap: sleep.left < fav.right && sleep.right > fav.left,
        dock: [Math.round(dock.left), Math.round(dock.right)],
        skinRight: Math.round(skin.right),
        innerW: innerWidth,
        scrollW: document.documentElement.scrollWidth
      };
    });
    expect(`top bar fits at ${w}x${h} with 90:00`, small.dockClear && small.fits && !small.overlap && small.scrollW <= small.innerW, JSON.stringify(small));
  }

  expect("no page errors during sleep/media checks", pageErrors.length === 0, pageErrors.join(" | "));

  console.log(failed === 0 ? "ALL SLEEP TIMER + MEDIA SESSION CHECKS PASSED" : `${failed} CHECK(S) FAILED`);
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
