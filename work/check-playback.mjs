import path from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5520, to: 5539, page });
const browser = startChrome({
  base: path.resolve(import.meta.dirname, ".chrome"),
  args: ["--window-size=1440,960", "--autoplay-policy=no-user-gesture-required", "--mute-audio", "--enable-unsafe-swiftshader"]
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
mkdirSync(path.resolve(import.meta.dirname, "3d"), { recursive: true });

async function waitFor(tab, fn, timeout = 15000, interval = 20) {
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

async function pressKey(tab, key, code, vk) {
  await tab.call("Input.dispatchKeyEvent", {
    type: "keyDown", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk
  });
  await tab.call("Input.dispatchKeyEvent", {
    type: "keyUp", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk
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
      window.__probe = { compressor: 0, m3u8: 0, loadCount: 0 };
      (() => {
        const base = window.BaseAudioContext && window.BaseAudioContext.prototype;
        if (base && base.createDynamicsCompressor) {
          const cc = base.createDynamicsCompressor;
          base.createDynamicsCompressor = function () { window.__probe.compressor += 1; return cc.apply(this, arguments); };
        }
        const note = (url) => {
          if (String(url).includes(".m3u8")) {
            window.__probe.loadCount += 1;
            if (!window.__probe.m3u8) window.__probe.m3u8 = performance.now();
          }
        };
        const xo = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function (method, url) { note(url); return xo.apply(this, arguments); };
        const of = window.fetch;
        window.fetch = function (input, init) { note(input && input.url ? input.url : input); return of.apply(this, arguments); };
      })();
    `
  });
  const url = server.url(page);

  // ---- 2D: power-on sfx loud chain + delayed stream start ----
  await tab.call("Page.navigate", { url: `${url}?skin=golden&station=shanghai` });
  await waitFor(tab, () => Boolean(window.NightRadio) && Boolean(document.getElementById("soundButton")));
  await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready), 25000);
  await sleep(500);

  const immediate = await tab.evaluate(() => {
    window.__probe.clickAt = performance.now();
    document.getElementById("soundButton").click();
    const s = window.NightRadio.getState();
    return {
      powerState: s.powerState,
      powerLoading: s.powerLoading,
      playing: s.playing,
      loadCount: window.__probe.loadCount,
      sr: document.getElementById("radioAudio").src
    };
  });
  expect("power-on switches state immediately", immediate.powerState === "on" && immediate.powerLoading === true && immediate.playing === false, JSON.stringify(immediate));
  expect("power-on sfx uses compressor limiter", await tab.evaluate(() => window.__probe.compressor >= 1), JSON.stringify(immediate));
  expect("stream does not start synchronously", immediate.loadCount === 0 && !immediate.sr.endsWith(".m3u8"), JSON.stringify(immediate));

  const streamStarted = await waitFor(tab, () => window.__probe.m3u8 > 0, 2500, 10);
  const delayMs = await tab.evaluate(() => Math.round(window.__probe.m3u8 - window.__probe.clickAt));
  console.log(`     stream request delay = ${delayMs}ms`);
  expect("stream waits about 150ms before loading", streamStarted && delayMs >= 100 && delayMs <= 600, `delay=${delayMs}ms`);
  const isPlaying = await waitFor(tab, () => document.getElementById("console")?.classList.contains("is-playing") === true, 15000, 80);
  expect("radio actually plays after delay", isPlaying);
  await shot(tab, "playback-2d");

  // cancel power quickly: no stream should be requested after cancel
  await tab.evaluate(() => {
    document.getElementById("soundButton").click();
    window.__probe.loadCount = 0;
    window.__probe.m3u8 = 0;
    window.__probe.clickAt = performance.now();
    document.getElementById("soundButton").click();
    setTimeout(() => document.getElementById("soundButton").click(), 40);
  });
  await sleep(450);
  const cancelled = await tab.evaluate(() => ({
    loadCount: window.__probe.loadCount,
    powerState: window.NightRadio.getState().powerState,
    playing: document.getElementById("console")?.classList.contains("is-playing") === true
  }));
  expect("power-off during delay cancels stream start", cancelled.loadCount === 0 && cancelled.powerState === "off" && !cancelled.playing, JSON.stringify(cancelled));

  // ---- 3D: ArrowLeft / ArrowRight tune stations, never orbit ----
  await tab.call("Page.navigate", { url: `${url}?skin=golden&station=shanghai&view=3d` });
  await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready));
  await sleep(500);
  const focused = await tab.evaluate(() => document.activeElement?.id || "");
  expect("3d canvas receives keyboard focus on enter", focused === "radio3dCanvas", focused);

  const st0 = await tab.evaluate(() => ({
    stationIndex: window.NightRadio.getState().stationIndex,
    az: window.Radio3D.getState().view.az
  }));
  await pressKey(tab, "ArrowRight", "ArrowRight", 39);
  await sleep(350);
  const st1 = await tab.evaluate(() => ({
    stationIndex: window.NightRadio.getState().stationIndex,
    station: window.NightRadio.getState().station,
    az: window.Radio3D.getState().view.az
  }));
  expect("3d ArrowRight switches to next station", st1.stationIndex === st0.stationIndex + 1 && st1.station.includes("动感101"), JSON.stringify({ st0, st1 }));
  expect("3d ArrowRight does not orbit the camera", Math.abs(st1.az - st0.az) < 0.002, JSON.stringify({ st0, st1 }));

  await pressKey(tab, "ArrowLeft", "ArrowLeft", 37);
  await sleep(350);
  const st2 = await tab.evaluate(() => ({
    stationIndex: window.NightRadio.getState().stationIndex,
    station: window.NightRadio.getState().station,
    az: window.Radio3D.getState().view.az
  }));
  expect("3d ArrowLeft switches back to previous station", st2.stationIndex === st0.stationIndex && st2.station.includes("94.7"), JSON.stringify(st2));
  expect("3d ArrowLeft does not orbit the camera", Math.abs(st2.az - st0.az) < 0.002, JSON.stringify({ st0, st2 }));

  // focus leaves canvas -> document fallback still tunes
  await tab.evaluate(() => document.activeElement?.blur?.());
  await pressKey(tab, "ArrowRight", "ArrowRight", 39);
  await sleep(350);
  const st3 = await tab.evaluate(() => ({
    stationIndex: window.NightRadio.getState().stationIndex,
    station: window.NightRadio.getState().station,
    az: window.Radio3D.getState().view.az
  }));
  expect("3d ArrowRight still tunes when canvas blurred", st3.stationIndex === st1.stationIndex && Math.abs(st3.az - st0.az) < 0.002, JSON.stringify(st3));

  // ---- 3D: playing makes body + speaker vibrate, stopping settles back ----
  const playing3d = await waitFor(tab, () => document.getElementById("console")?.classList.contains("is-playing") === true, 15000, 80);
  expect("3d radio plays after arrow-key autostart", playing3d);
  await sleep(350);
  const samples = [];
  for (let i = 0; i < 10; i += 1) {
    samples.push(await tab.evaluate(() => {
      const s = window.Radio3D.getState();
      return { vibe: s.vibe, speakerParts: s.speakerParts, speakerZ: s.speakerZ, speakerScale: s.speakerScale, bodyY: s.bodyY };
    }));
    await sleep(80);
  }
  const maxVibe = Math.max(...samples.map((s) => s.vibe));
  const speakerSpread = Math.max(...samples.map((s) => s.speakerZ)) - Math.min(...samples.map((s) => s.speakerZ));
  const scaleSpread = Math.max(...samples.map((s) => s.speakerScale)) - Math.min(...samples.map((s) => s.speakerScale));
  const bodySpread = Math.max(...samples.map((s) => s.bodyY)) - Math.min(...samples.map((s) => s.bodyY));
  const speakerForward = Math.max(...samples.map((s) => s.speakerZ));
  const speakerBack = Math.min(...samples.map((s) => s.speakerZ));
  console.log(`     pulse: vibe=${maxVibe.toFixed(2)} speakerScale=${scaleSpread.toFixed(4)} speakerZ=${speakerSpread.toFixed(4)} bodyY=${bodySpread.toFixed(4)}`);
  expect("3d body and speaker pulse gently while playing", samples.every((s) => s.speakerParts === 2) && maxVibe > 0.4 && scaleSpread > 0.008 && scaleSpread < 0.04 && speakerSpread > 0.0003 && speakerSpread < 0.015 && speakerForward > 0.0008 && speakerBack > -1e-7 && bodySpread > 0.0006 && bodySpread < 0.004, JSON.stringify({ maxVibe, speakerSpread, speakerForward, speakerBack, scaleSpread, bodySpread, samples }));
  await shot(tab, "playback-3d");

  await tab.evaluate(() => window.NightRadio.setPower(false));
  await sleep(1500);
  const settled = await tab.evaluate(() => {
    const s = window.Radio3D.getState();
    return {
      power: s.power,
      vibe: s.vibe,
      speakerZ: s.speakerZ,
      speakerScale: s.speakerScale,
      bodyY: s.bodyY,
      bodyZ: s.bodyZ,
      playing: document.getElementById("console")?.classList.contains("is-playing") === true
    };
  });
  expect("3d vibration stops and settles when powered off", settled.power === "off" && settled.vibe === 0 && Math.abs(settled.speakerZ) < 1e-6 && Math.abs(settled.speakerScale - 1) < 1e-6 && Math.abs(settled.bodyY) < 1e-6 && Math.abs(settled.bodyZ) < 1e-6 && !settled.playing, JSON.stringify(settled));

  // ---- 3D: all remaining skins have a mounted visible speaker group that pulses and settles ----
  const extraSkins = [
    { skin: "gothic", parts: 8, push: 0 },
    { skin: "seafoam", parts: 4, push: 0.0018 },
    { skin: "space", parts: 4, push: 0.0018 },
    { skin: "neon", parts: 6, push: 0.0018 },
    { skin: "clear", parts: 6, push: 0.0018 },
    { skin: "alu", parts: 3, push: 0 },
    { skin: "prism", parts: 9, push: 0.0018 }
  ];
  for (const spec of extraSkins) {
    await tab.call("Page.navigate", { url: `${url}?skin=${spec.skin}&station=shanghai&view=3d` });
    const ready = await waitFor(tab, () => {
      const s = window.Radio3D?.getState?.();
      return Boolean(s?.ready) && s.skin === document.documentElement.dataset.skin;
    }, 25000, 40);
    await sleep(300);
    const base = await tab.evaluate(() => window.Radio3D.getState());
    expect(`${spec.skin} speaker group mounted (${spec.parts} parts)`, ready && base.speakerParts === spec.parts && Math.abs(base.speakerScale - 1) < 1e-6 && Math.abs(base.speakerZ) < 1e-6, JSON.stringify({ ready, parts: base.speakerParts, scale: base.speakerScale, z: base.speakerZ }));
    await tab.evaluate(() => document.getElementById("console").classList.add("is-playing"));
    const tail = [];
    for (let i = 0; i < 12; i += 1) {
      await sleep(80);
      tail.push(await tab.evaluate(() => {
        const s = window.Radio3D.getState();
        return { vibe: s.vibe, speakerZ: s.speakerZ, speakerScale: s.speakerScale, bodyY: s.bodyY };
      }));
    }
    const tailVibe = Math.max(...tail.map((s) => s.vibe));
    const tailScale = Math.max(...tail.map((s) => s.speakerScale)) - Math.min(...tail.map((s) => s.speakerScale));
    const tailSpeakerZ = Math.max(...tail.map((s) => s.speakerZ)) - Math.min(...tail.map((s) => s.speakerZ));
    const tailForward = Math.max(...tail.map((s) => s.speakerZ));
    const tailBack = Math.min(...tail.map((s) => s.speakerZ));
    const tailBody = Math.max(...tail.map((s) => s.bodyY)) - Math.min(...tail.map((s) => s.bodyY));
    const tailOk = tailVibe > 0.4 && tailScale > 0.008 && tailScale < 0.045 && tailBody > 0.0006 && tailBody < 0.004
      && (spec.push > 0
        ? tailSpeakerZ > 0.0003 && tailSpeakerZ < 0.015 && tailForward > 0.0008 && tailBack > -1e-7
        : Math.abs(tailSpeakerZ) < 1e-7 && Math.abs(tailForward) < 1e-7 && Math.abs(tailBack) < 1e-7);
    expect(`${spec.skin} speaker pulses while playing`, tailOk, JSON.stringify({ tailVibe, tailScale, tailSpeakerZ, tailForward, tailBack, tailBody, tail }));
    await tab.evaluate(() => document.getElementById("console").classList.remove("is-playing"));
    await sleep(1600);
    const end = await tab.evaluate(() => {
      const s = window.Radio3D.getState();
      return { vibe: s.vibe, speakerZ: s.speakerZ, speakerScale: s.speakerScale, bodyY: s.bodyY, bodyZ: s.bodyZ };
    });
    expect(`${spec.skin} speaker settles after stop`, end.vibe === 0 && Math.abs(end.speakerZ) < 1e-6 && Math.abs(end.speakerScale - 1) < 1e-6 && Math.abs(end.bodyY) < 1e-6 && Math.abs(end.bodyZ) < 1e-6, JSON.stringify(end));
  }

  console.log(failed === 0 ? "ALL PLAYBACK/VIBE/KEYBOARD CHECKS PASSED" : `${failed} CHECK(S) FAILED`);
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
