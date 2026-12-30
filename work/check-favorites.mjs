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

async function pressKey(tab, key, code, vk, modifiers = 0) {
  await tab.call("Input.dispatchKeyEvent", {
    type: "keyDown", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers
  });
  await tab.call("Input.dispatchKeyEvent", {
    type: "keyUp", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers
  });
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

try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Runtime.enable");
  await tab.call("Page.addScriptToEvaluateOnNewDocument", {
    source: `
      window.__sfx = { ctx: 0, osc: 0, noise: 0 };
      (() => {
        const base = window.BaseAudioContext && window.BaseAudioContext.prototype;
        if (base) {
          const co = base.createOscillator;
          const cb = base.createBufferSource;
          base.createOscillator = function () { window.__sfx.osc += 1; return co.apply(this, arguments); };
          base.createBufferSource = function () { window.__sfx.noise += 1; return cb.apply(this, arguments); };
        }
        const Native = window.AudioContext || window.webkitAudioContext;
        if (Native) {
          const Wrapped = function (...args) { window.__sfx.ctx += 1; return new Native(...args); };
          Wrapped.prototype = Native.prototype;
          window.AudioContext = Wrapped;
        }
      })();
    `
  });

  const url = server.url(page);
  await tab.call("Page.navigate", { url });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("favToggle"));
  await tab.evaluate(() => localStorage.removeItem("night-radio:favorites:v1"));
  await tab.call("Page.navigate", { url: `${url}?station=shanghai` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("favToggle") && document.getElementById("stationName").textContent.includes("94.7"));
  await sleep(700);

  const initial = await tab.evaluate(() => ({
    stations: document.querySelectorAll(".station-pin").length,
    options: document.querySelectorAll("#stationJump option").length,
    lastFreq: document.querySelectorAll(".station-pin")[24]?.style.getPropertyValue("--left"),
    countText: document.getElementById("favCount").textContent,
    countHidden: document.getElementById("favCount").hidden,
    panelHidden: document.getElementById("favPanel").hidden,
    miniPressed: document.getElementById("favCurrentMini").getAttribute("aria-pressed"),
    domFavorites: window.NightRadio.getState().favorites,
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth
  }));
  expect("25 stations wired", initial.stations === 25 && initial.options === 25 && parseFloat(initial.lastFreq) <= 100, JSON.stringify(initial));
  expect("no favorites initially", initial.countHidden && initial.panelHidden && initial.miniPressed === "false" && initial.domFavorites.length === 0, JSON.stringify(initial));

  // ---- Arrow keys globally rotate the tuning knob + tactile sfx ----
  await tab.call("Runtime.evaluate", { expression: "window.__sfx.ctx = window.__sfx.osc = window.__sfx.noise = 0" });
  await pressKey(tab, "ArrowRight", "ArrowRight", 39);
  await sleep(1300);
  const arrowRight = await tab.evaluate(() => ({
    index: window.NightRadio.getState().stationIndex,
    station: window.NightRadio.getState().station,
    freq: document.getElementById("frequency").textContent,
    sfx: { ctx: window.__sfx.ctx, osc: window.__sfx.osc, noise: window.__sfx.noise },
    soundState: document.getElementById("soundButton").dataset.state
  }));
  expect("ArrowRight turns knob right to next station", arrowRight.index === 3 && arrowRight.station.includes("佛山"), JSON.stringify(arrowRight));
  expect("ArrowRight triggers tactile sfx synthesis", arrowRight.sfx.ctx > 0 && arrowRight.sfx.osc > 0 && arrowRight.sfx.noise > 0, JSON.stringify(arrowRight.sfx));
  await pressKey(tab, "ArrowLeft", "ArrowLeft", 37);
  await sleep(1300);
  const arrowLeft = await tab.evaluate(() => ({
    index: window.NightRadio.getState().stationIndex,
    station: window.NightRadio.getState().station,
    freq: document.getElementById("frequency").textContent
  }));
  expect("ArrowLeft turns knob left to previous station", arrowLeft.index === 2 && arrowLeft.station.includes("94.7"), JSON.stringify(arrowLeft));

  // ensure radio off before knob drag sfx check
  for (let i = 0; i < 4; i += 1) {
    const state = await tab.evaluate(() => document.getElementById("soundButton").dataset.state);
    if (state === "off") break;
    await tab.evaluate(() => document.getElementById("soundButton").click());
    await sleep(420);
  }

  // ---- knob drag ratchet sfx ----
  const knobRect = await tab.evaluate(() => {
    const r = document.getElementById("knob").getBoundingClientRect();
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, radius: r.width / 2 };
  });
  const startAngle = -Math.PI / 2;
  const startPoint = { x: knobRect.cx + Math.cos(startAngle) * knobRect.radius * 0.72, y: knobRect.cy + Math.sin(startAngle) * knobRect.radius * 0.72 };
  await tab.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: startPoint.x, y: startPoint.y });
  await tab.call("Input.dispatchMouseEvent", { type: "mousePressed", x: startPoint.x, y: startPoint.y, button: "left", buttons: 1, clickCount: 1 });
  await tab.call("Runtime.evaluate", { expression: "window.__sfx.ctx = window.__sfx.osc = window.__sfx.noise = 0" });
  for (let step = 1; step <= 26; step += 1) {
    const angle = startAngle + (Math.PI * 0.42 * step) / 26;
    await tab.call("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: knobRect.cx + Math.cos(angle) * knobRect.radius * 0.72,
      y: knobRect.cy + Math.sin(angle) * knobRect.radius * 0.72,
      button: "left",
      buttons: 1
    });
    await sleep(24);
  }
  const dragging = await tab.evaluate(() => ({
    dragging: window.NightRadio.getState().dragging,
    sfx: { ctx: window.__sfx.ctx, osc: window.__sfx.osc, noise: window.__sfx.noise }
  }));
  await tab.call("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: knobRect.cx + Math.cos(startAngle + Math.PI * 0.42) * knobRect.radius * 0.72,
    y: knobRect.cy + Math.sin(startAngle + Math.PI * 0.42) * knobRect.radius * 0.72,
    button: "left",
    buttons: 0,
    clickCount: 1
  });
  await sleep(500);
  expect("knob drag emits ratchet ticks", dragging.dragging && dragging.sfx.osc > 0 && dragging.sfx.noise > 0, JSON.stringify(dragging));

  // park the radio off, return to shanghai
  for (let i = 0; i < 4; i += 1) {
    const state = await tab.evaluate(() => document.getElementById("soundButton").dataset.state);
    if (state === "off") break;
    await tab.evaluate(() => document.getElementById("soundButton").click());
    await sleep(420);
  }
  await tab.evaluate(() => document.querySelectorAll(".station-pin")[2].click());
  await sleep(1300);
  for (let i = 0; i < 4; i += 1) {
    const state = await tab.evaluate(() => document.getElementById("soundButton").dataset.state);
    if (state === "off") break;
    await tab.evaluate(() => document.getElementById("soundButton").click());
    await sleep(420);
  }

  // ---- power switch sfx on / off ----
  await tab.call("Runtime.evaluate", { expression: "window.__sfx.ctx = window.__sfx.osc = window.__sfx.noise = 0" });
  await tab.evaluate(() => document.getElementById("soundButton").click());
  await sleep(300);
  const poweredOn = await tab.evaluate(() => ({
    state: document.getElementById("soundButton").dataset.state,
    sfx: { ctx: window.__sfx.ctx, osc: window.__sfx.osc, noise: window.__sfx.noise }
  }));
  expect("power switch on plays mechanical sfx", poweredOn.state !== "off" && poweredOn.sfx.osc > 0 && poweredOn.sfx.noise > 0, JSON.stringify(poweredOn));
  await tab.call("Runtime.evaluate", { expression: "window.__sfx.ctx = window.__sfx.osc = window.__sfx.noise = 0" });
  await tab.evaluate(() => document.getElementById("soundButton").click());
  await sleep(300);
  const poweredOff = await tab.evaluate(() => ({
    state: document.getElementById("soundButton").dataset.state,
    sfx: { ctx: window.__sfx.ctx, osc: window.__sfx.osc, noise: window.__sfx.noise }
  }));
  expect("power switch off plays mechanical sfx", poweredOff.state === "off" && poweredOff.sfx.osc > 0 && poweredOff.sfx.noise > 0, JSON.stringify(poweredOff));

  // ---- favorites ----
  await tab.evaluate(() => document.getElementById("favToggle").click());
  await sleep(250);
  const opened = await tab.evaluate(() => {
    const panel = document.getElementById("favPanel");
    const rect = panel.getBoundingClientRect();
    return {
      hidden: panel.hidden,
      expanded: document.getElementById("favToggle").getAttribute("aria-expanded"),
      emptyVisible: !document.getElementById("favEmpty").hidden,
      listHidden: document.getElementById("favList").hidden,
      rect: { left: Math.round(rect.left), top: Math.round(rect.top), right: Math.round(rect.right), bottom: Math.round(rect.bottom) },
      innerW: window.innerWidth,
      innerH: window.innerHeight
    };
  });
  expect("panel opens with empty state inside viewport", !opened.hidden && opened.expanded === "true" && opened.emptyVisible && opened.listHidden && opened.rect.right <= opened.innerW && opened.rect.left >= 0 && opened.rect.bottom <= opened.innerH, JSON.stringify(opened));

  await tab.evaluate(() => document.getElementById("favCurrent").click());
  await sleep(200);
  const firstFav = await tab.evaluate(() => ({
    stored: JSON.parse(localStorage.getItem("night-radio:favorites:v1") || "[]"),
    count: document.getElementById("favCount").textContent,
    countHidden: document.getElementById("favCount").hidden,
    miniPressed: document.getElementById("favCurrentMini").getAttribute("aria-pressed"),
    currentPressed: document.getElementById("favCurrent").getAttribute("aria-pressed"),
    items: [...document.querySelectorAll(".fav-item")].map((el) => el.dataset.id),
    listHidden: document.getElementById("favList").hidden,
    emptyHidden: document.getElementById("favEmpty").hidden
  }));
  expect("favorite current persists + lists", firstFav.stored.join() === "shanghai" && firstFav.count === "1" && !firstFav.countHidden && firstFav.miniPressed === "true" && firstFav.currentPressed === "true" && firstFav.items.join() === "shanghai" && !firstFav.listHidden && firstFav.emptyHidden, JSON.stringify(firstFav));

  await tab.evaluate(() => document.querySelectorAll(".station-pin")[7].click());
  await sleep(1400);
  const moved = await tab.evaluate(() => ({
    station: document.getElementById("stationName").textContent,
    index: window.NightRadio.getState().stationIndex,
    miniPressed: document.getElementById("favCurrentMini").getAttribute("aria-pressed")
  }));
  expect("jump to new domestic station updates star", moved.station.includes("动感101") && moved.index === 7 && moved.miniPressed === "false", JSON.stringify(moved));
  await tab.evaluate(() => document.getElementById("favCurrentMini").click());
  await sleep(250);
  const secondFav = await tab.evaluate(() => ({
    stored: JSON.parse(localStorage.getItem("night-radio:favorites:v1") || "[]"),
    count: document.getElementById("favCount").textContent,
    items: [...document.querySelectorAll(".fav-item")].map((el) => el.dataset.id),
    miniPressed: document.getElementById("favCurrentMini").getAttribute("aria-pressed")
  }));
  expect("mini star adds second favorite", secondFav.stored.join() === "shanghai,sh-donggan101" && secondFav.count === "2" && secondFav.items.join() === "shanghai,sh-donggan101" && secondFav.miniPressed === "true", JSON.stringify(secondFav));

  const panelOpen = await tab.evaluate(() => !document.getElementById("favPanel").hidden);
  if (!panelOpen) {
    await tab.evaluate(() => document.getElementById("favToggle").click());
    await sleep(220);
  }
  await shot(tab, "fav-desktop");
  await tab.evaluate(() => document.querySelector('.fav-item[data-id="shanghai"] .fav-jump').click());
  await sleep(1500);
  const jumped = await tab.evaluate(() => ({
    station: document.getElementById("stationName").textContent,
    index: window.NightRadio.getState().stationIndex,
    panelHidden: document.getElementById("favPanel").hidden,
    activeItem: document.querySelector(".fav-item.is-active")?.dataset.id || null
  }));
  expect("favorite item quick-switches station", jumped.station.includes("94.7") && jumped.index === 2 && jumped.activeItem === "shanghai" && jumped.panelHidden === false, JSON.stringify(jumped));

  await tab.evaluate(() => document.querySelector('.fav-remove[data-remove="shanghai"]').click());
  await sleep(250);
  const removed = await tab.evaluate(() => ({
    stored: JSON.parse(localStorage.getItem("night-radio:favorites:v1") || "[]"),
    count: document.getElementById("favCount").textContent,
    items: [...document.querySelectorAll(".fav-item")].map((el) => el.dataset.id),
    miniPressed: document.getElementById("favCurrentMini").getAttribute("aria-pressed"),
    focusClass: document.activeElement?.className || ""
  }));
  expect("remove favorite updates list + star", removed.stored.join() === "sh-donggan101" && removed.count === "1" && removed.items.join() === "sh-donggan101" && removed.miniPressed === "false" && removed.focusClass.includes("fav-remove"), JSON.stringify(removed));

  await tab.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  await sleep(150);
  const closed = await tab.evaluate(() => ({
    hidden: document.getElementById("favPanel").hidden,
    expanded: document.getElementById("favToggle").getAttribute("aria-expanded"),
    focus: document.activeElement?.id || ""
  }));
  expect("Escape closes panel and restores focus", closed.hidden && closed.expanded === "false" && closed.focus === "favToggle", JSON.stringify(closed));

  // outside click closes panel
  await tab.evaluate(() => document.getElementById("favToggle").click());
  await sleep(200);
  await tab.call("Input.dispatchMouseEvent", { type: "mousePressed", x: 420, y: 620, button: "left", buttons: 1, clickCount: 1 });
  await tab.call("Input.dispatchMouseEvent", { type: "mouseReleased", x: 420, y: 620, button: "left", buttons: 0, clickCount: 1 });
  await sleep(200);
  const outsideClosed = await tab.evaluate(() => document.getElementById("favPanel").hidden);
  expect("outside pointerdown closes panel", outsideClosed === true, JSON.stringify({ outsideClosed }));

  // reload persistence
  await tab.call("Page.navigate", { url: `${url}?station=shanghai` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("favToggle") && document.getElementById("stationName").textContent.includes("94.7"));
  await sleep(650);
  const persisted = await tab.evaluate(() => ({
    stored: JSON.parse(localStorage.getItem("night-radio:favorites:v1") || "[]"),
    count: document.getElementById("favCount").textContent,
    countHidden: document.getElementById("favCount").hidden,
    dom: window.NightRadio.getState().favorites
  }));
  expect("favorites restore after reload", persisted.stored.join() === "sh-donggan101" && persisted.count === "1" && !persisted.countHidden && persisted.dom.join() === "sh-donggan101", JSON.stringify(persisted));

  await tab.evaluate(() => document.getElementById("favToggle").click());
  await sleep(220);
  await tab.evaluate(() => document.querySelector('.fav-item[data-id="sh-donggan101"] .fav-jump').click());
  await sleep(1400);
  const switched = await tab.evaluate(() => ({
    station: document.getElementById("stationName").textContent,
    index: window.NightRadio.getState().stationIndex,
    panelHidden: document.getElementById("favPanel").hidden
  }));
  expect("persisted favorite jumps to station", switched.station.includes("动感101") && switched.index === 7 && switched.panelHidden === false, JSON.stringify(switched));
  await tab.evaluate(() => { if (!document.getElementById("favPanel").hidden) document.getElementById("favToggle").click(); });
  await sleep(200);

  // ---- playback motion ----
  await tab.evaluate(() => document.querySelectorAll(".station-pin")[2].click());
  await sleep(1400);
  for (let i = 0; i < 4; i += 1) {
    const state = await tab.evaluate(() => document.getElementById("soundButton").dataset.state);
    if (state === "off") break;
    await tab.evaluate(() => document.getElementById("soundButton").click());
    await sleep(500);
  }
  await tab.evaluate(() => document.getElementById("soundButton").click());
  const playing = await waitFor(tab, () => document.getElementById("console").classList.contains("is-playing"), 22000);
  const motion = await tab.evaluate(() => {
    const ripple = document.querySelector(".sound-ripple");
    const bulge = document.querySelector(".grille-bulge");
    return {
      cls: document.getElementById("console").className,
      rippleBefore: getComputedStyle(ripple, "::before").animationName,
      rippleAfter: getComputedStyle(ripple, "::after").animationName,
      bulge: getComputedStyle(bulge).animationName,
      bars: [...document.querySelectorAll(".signal-meter i.is-on")].map((bar) => getComputedStyle(bar).animationName),
      dot: getComputedStyle(document.getElementById("onairDot")).animationName,
      state: document.getElementById("soundButton").dataset.state,
      note: document.getElementById("streamNote").textContent
    };
  });
  expect("playing state adds motion hooks", playing && motion.cls.includes("is-playing") && motion.rippleBefore === "soundRipple" && motion.rippleAfter === "soundRipple" && motion.bulge === "speakerBreath" && motion.bars.length === 5 && motion.bars.every((name) => name === "signalBounce") && motion.dot === "liveBeat", JSON.stringify(motion));
  if (playing) await shot(tab, "fav-playing");

  await tab.evaluate(() => document.getElementById("soundButton").click());
  await sleep(420);
  const stopped = await tab.evaluate(() => ({
    cls: document.getElementById("console").className,
    ripple: getComputedStyle(document.querySelector(".sound-ripple"), "::before").animationName,
    state: document.getElementById("soundButton").dataset.state
  }));
  expect("power off clears playing motion", !stopped.cls.includes("is-playing") && stopped.ripple === "none" && stopped.state === "off", JSON.stringify(stopped));

  // ---- mobile layout ----
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await tab.call("Page.navigate", { url: `${url}?station=shanghai` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("favToggle") && document.getElementById("stationName").textContent.includes("94.7"));
  await sleep(750);
  const mobile = await tab.evaluate(() => {
    const dock = document.getElementById("viewDock").getBoundingClientRect();
    const skinDock = document.getElementById("skinDock").getBoundingClientRect();
    const mini = document.getElementById("favCurrentMini").getBoundingClientRect();
    const title = document.getElementById("stationName").getBoundingClientRect();
    const star = document.getElementById("favCurrentMini").getBoundingClientRect();
    return {
      dock: { left: Math.round(dock.left), right: Math.round(dock.right), top: Math.round(dock.top) },
      skin: { right: Math.round(skinDock.right) },
      mini: { w: Math.round(mini.width), h: Math.round(mini.height) },
      title: { left: Math.round(title.left), right: Math.round(title.right), bottom: Math.round(title.bottom) },
      star: { left: Math.round(star.left), top: Math.round(star.top), width: Math.round(star.width) },
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth
    };
  });
  await tab.evaluate(() => document.getElementById("favToggle").click());
  await sleep(260);
  const mobilePanel = await tab.evaluate(() => {
    const rect = document.getElementById("favPanel").getBoundingClientRect();
    return { left: Math.round(rect.left), right: Math.round(rect.right), top: Math.round(rect.top), bottom: Math.round(rect.bottom), innerW: window.innerWidth, innerH: window.innerHeight, scrollW: document.documentElement.scrollWidth };
  });
  await shot(tab, "fav-mobile-panel");
  expect("mobile top bar does not collide/overflow", mobile.dock.left > mobile.skin.right && mobile.dock.right <= mobile.innerW && mobile.scrollW <= mobile.innerW && mobile.star.left >= mobile.title.right - 2 && mobile.mini.w >= 24, JSON.stringify(mobile));
  expect("mobile fav panel fits viewport", mobilePanel.left >= 0 && mobilePanel.right <= mobilePanel.innerW && mobilePanel.bottom <= mobilePanel.innerH && mobilePanel.scrollW <= mobilePanel.innerW, JSON.stringify(mobilePanel));
  await tab.evaluate(() => document.querySelector('.fav-item[data-id="sh-donggan101"] .fav-jump').click());
  await sleep(1400);
  const mobileSelect = await tab.evaluate(() => ({
    station: document.getElementById("stationName").textContent,
    panelHidden: document.getElementById("favPanel").hidden,
    focus: document.activeElement?.id || ""
  }));
  expect("mobile favorite switch closes panel", mobileSelect.station.includes("动感101") && mobileSelect.panelHidden && mobileSelect.focus === "favToggle", JSON.stringify(mobileSelect));
  await shot(tab, "fav-mobile");

  console.log(failed === 0 ? "ALL FAVORITES/SHORTCUT/SFX/MOTION CHECKS PASSED" : `${failed} CHECK(S) FAILED`);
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
