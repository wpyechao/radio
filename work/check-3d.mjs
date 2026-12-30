import path from "node:path";
import { writeFileSync, mkdirSync } from "node:fs";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5480, to: 5499, page });
const browser = startChrome({
  base: path.resolve(import.meta.dirname, ".chrome"),
  args: ["--window-size=1440,960", "--autoplay-policy=no-user-gesture-required", "--mute-audio", "--enable-unsafe-swiftshader"]
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
mkdirSync(path.resolve(import.meta.dirname, "3d"), { recursive: true });

const SKINS = [
  { skin: "gothic", model: "gothic-1926", global: "__RADIO_GLB_GOTHIC_1926__" },
  { skin: "golden", model: "golden-1938", global: "__RADIO_GLB_GOLDEN_1938__" },
  { skin: "seafoam", model: "seafoam-1958", global: "__RADIO_GLB_SEAFOAM_1958__" },
  { skin: "space", model: "space-1968", global: "__RADIO_GLB_SPACE_1968__" },
  { skin: "neon", model: "neon-1984", global: "__RADIO_GLB_NEON_1984__" },
  { skin: "clear", model: "clear-1996", global: "__RADIO_GLB_CLEAR_1996__" },
  { skin: "alu", model: "alu-2014", global: "__RADIO_GLB_ALU_2014__" },
  { skin: "prism", model: "prism-2024", global: "__RADIO_GLB_PRISM_2024__" }
];
const MODEL = Object.fromEntries(SKINS.map((item) => [item.skin, item]));

const issues = [];
browser.on((event) => {
  if (event.method === "Runtime.exceptionThrown") {
    issues.push(`exception: ${event.params.exceptionDetails.text} ${event.params.exceptionDetails.exception?.description || ""}`);
  }
  if (event.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(event.params.type)) {
    const text = event.params.args.map((arg) => arg.value || arg.description || "").join(" ");
    if (!/favicon|AudioContext|autoplay/i.test(text)) issues.push(`console.${event.params.type}: ${text}`);
  }
  if (event.method === "Network.loadingFailed" && !/ERR_ABORTED/.test(event.params.errorText)) {
    issues.push(`network: ${event.params.errorText} ${event.params.type}`);
  }
});

async function waitFor(tab, fn, timeout = 25000) {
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

async function mouse(tab, type, x, y, extra = {}) {
  await tab.call("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1, ...extra });
}

async function clickAt(tab, x, y) {
  await mouse(tab, "mouseMoved", x, y);
  await mouse(tab, "mousePressed", x, y);
  await mouse(tab, "mouseReleased", x, y);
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

async function checkSkin(tab, url, item, nextItem) {
  const { skin, model, global } = item;
  const tag = `[${skin}] `;
  await tab.call("Page.navigate", { url: `${url}?skin=${skin}&station=shanghai` });
  const isReady = await (async () => {
    const start = Date.now();
    while (Date.now() - start < 25000) {
      const state = await tab.evaluate(() => ({
        cls: document.getElementById("radio3d")?.classList.contains("is-ready"),
        d3d: window.Radio3D?.getState?.() || null
      }));
      if (state.cls && state.d3d?.ready && state.d3d.skin === skin) return true;
      await sleep(150);
    }
    return false;
  })();
  if (!isReady) {
    const detail = await tab.evaluate(() => ({
      loading: document.getElementById("radio3dLoading")?.textContent,
      d3d: window.Radio3D?.getState?.() || null,
      errs: window.__errs || []
    }));
    expect(`${tag}3d ready`, false, JSON.stringify(detail));
    return;
  }
  await sleep(1100);

  const early = await tab.evaluate((want) => {
    const c = document.getElementById("radio3dCanvas").getBoundingClientRect();
    const v = document.getElementById("radio3d").getBoundingClientRect();
    const radio = document.querySelector(".radio");
    return {
      view: document.documentElement.dataset.view || null,
      skin: document.documentElement.dataset.skin,
      d3d: window.Radio3D.getState(),
      globalOk: typeof window[want.global] === "string" && window[want.global].length > 1000,
      canvas: { x: Math.round(c.x), y: Math.round(c.y), w: Math.round(c.width), h: Math.round(c.height) },
      viewer: { x: Math.round(v.x), y: Math.round(v.y), w: Math.round(v.width), h: Math.round(v.height) },
      radioDisplay: getComputedStyle(radio).display,
      hasToggle: Boolean(document.getElementById("view3dToggle")),
      hasFullscreen: Boolean(document.getElementById("radio3dFullscreen")),
      errs: window.__errs || []
    };
  }, { global });
  expect(
    `${tag}opens its own model full-viewport`,
    early.view === "3d"
      && early.skin === skin
      && early.d3d.skin === skin
      && early.d3d.model === model
      && early.d3d.ready
      && early.globalOk
      && early.canvas.x === 0 && early.canvas.y === 0 && early.canvas.w === 1440 && early.canvas.h === 960
      && early.viewer.w === 1440 && early.viewer.h === 960
      && early.radioDisplay === "none" && !early.hasToggle && early.hasFullscreen,
    JSON.stringify(early)
  );
  await shot(tab, `desktop-${skin}`);

  // 2D 面板状态变化 → 3D 纹理实时同步
  const before = await tab.evaluate(() => ({
    freq: document.getElementById("frequency").textContent,
    station: document.getElementById("stationName").textContent
  }));
  await tab.evaluate(() => document.querySelectorAll(".station-pin")[8]?.click());
  await sleep(1500);
  const after = await tab.evaluate(() => ({
    freq: document.getElementById("frequency").textContent,
    station: document.getElementById("stationName").textContent
  }));
  expect(`${tag}live dial/station sync`, before.freq !== after.freq && before.station !== after.station, JSON.stringify({ before, after }));

  // 电源开关：确保先回到 off
  for (let i = 0; i < 4; i += 1) {
    const st = await tab.evaluate(() => document.getElementById("soundButton").dataset.state);
    if (st === "off") break;
    await tab.evaluate(() => document.getElementById("soundButton").click());
    await sleep(380);
  }
  await sleep(500);
  const locate = await tab.evaluate(() => window.Radio3D.locate());
  const locateOk = Boolean(
    locate?.knob && locate?.power && locate.rect
      && locate.knob.x > 0 && locate.knob.x < 1440 && locate.knob.y > 0 && locate.knob.y < 960
      && locate.power.x > 0 && locate.power.x < 1440 && locate.power.y > 0 && locate.power.y < 960
  );
  expect(`${tag}locate controls inside viewport`, locateOk, JSON.stringify(locate));

  const powerStart = await tab.evaluate(() => ({
    state: document.getElementById("soundButton").dataset.state,
    d3d: window.Radio3D.getState()
  }));
  expect(`${tag}power starts off`, powerStart.state === "off" && powerStart.d3d.leverX === 0, JSON.stringify(powerStart));
  await mouse(tab, "mouseMoved", locate.power.x, locate.power.y);
  await sleep(150);
  const hoverPower = await tab.evaluate(() => document.getElementById("radio3d").dataset.hover || null);
  await clickAt(tab, locate.power.x, locate.power.y);
  await sleep(120);
  const powerWarm = await tab.evaluate(() => window.Radio3D.getState());
  const warmed = await waitFor(tab, () => window.Radio3D.getState().powerLevel >= 0.97, 4500);
  const powerOn = await tab.evaluate(() => ({
    state: document.getElementById("soundButton").dataset.state,
    d3d: window.Radio3D.getState()
  }));
  expect(
    `${tag}power click turns switch on`,
    hoverPower === "power" && powerOn.state !== "off"
      && powerOn.d3d.leverX > 0.004 && powerOn.d3d.leverX <= powerOn.d3d.leverTravel + 1e-9
      && warmed && powerOn.d3d.powerLevel >= 0.97 && powerOn.d3d.signalEmissive > 0.6,
    JSON.stringify({ hoverPower, powerWarm: { powerLevel: powerWarm.powerLevel, warmup: powerWarm.warmup, style: powerWarm.warmupStyle }, powerOn })
  );
  await clickAt(tab, locate.power.x, locate.power.y);
  await sleep(450);
  const powerOff = await tab.evaluate(() => ({
    state: document.getElementById("soundButton").dataset.state,
    d3d: window.Radio3D.getState()
  }));
  expect(
    `${tag}power click turns switch off`,
    powerOff.state === "off" && powerOff.d3d.leverX === 0 && powerOff.d3d.signalEmissive < 0.3,
    JSON.stringify(powerOff)
  );

  // 旋钮：拖动中实时换台并转指针，松手吸附电台
  const k = locate.knob;
  const R = 26;
  const knobBefore = await tab.evaluate(() => ({
    freq: document.getElementById("frequency").textContent,
    nr: window.NightRadio.getState(),
    d3d: window.Radio3D.getState()
  }));
  await mouse(tab, "mouseMoved", k.x, k.y - R);
  await sleep(150);
  const hoverKnob = await tab.evaluate(() => document.getElementById("radio3d").dataset.hover || null);
  await mouse(tab, "mousePressed", k.x, k.y - R);
  let knobMid = null;
  for (let i = 1; i <= 14; i += 1) {
    const a = -Math.PI / 2 + (i / 14) * Math.PI * 0.85;
    await mouse(tab, "mouseMoved", k.x + Math.cos(a) * R, k.y + Math.sin(a) * R, { buttons: 1 });
    await sleep(24);
    if (i === 7) {
      knobMid = await tab.evaluate(() => ({
        freq: document.getElementById("frequency").textContent,
        d3d: window.Radio3D.getState(),
        nr: window.NightRadio.getState()
      }));
    }
  }
  const lastA = -Math.PI / 2 + Math.PI * 0.85;
  await mouse(tab, "mouseReleased", k.x + Math.cos(lastA) * R, k.y + Math.sin(lastA) * R);
  await sleep(320);
  const knobAfter = await tab.evaluate(() => ({
    freq: document.getElementById("frequency").textContent,
    station: document.getElementById("stationName").textContent,
    nr: window.NightRadio.getState(),
    d3d: window.Radio3D.getState()
  }));
  expect(
    `${tag}knob drag previews live + snaps on release`,
    hoverKnob === "knob"
      && knobMid && knobMid.freq !== knobBefore.freq && knobMid.nr.dragging === true
      && knobMid.d3d.pointerRot < -0.5 && Math.abs(knobMid.d3d.pointerRot - knobBefore.d3d.pointerRot) > 0.2
      && knobAfter.freq !== knobBefore.freq && knobAfter.station !== knobBefore.nr.station
      && knobAfter.nr.stationIndex !== knobBefore.nr.stationIndex
      && !knobAfter.nr.dragging && !knobAfter.nr.searching
      && Math.abs(knobAfter.d3d.pointerRot - knobBefore.d3d.pointerRot) > 0.2,
    JSON.stringify({
      hoverKnob,
      knobBefore: { freq: knobBefore.freq, station: knobBefore.nr.station, pointerRot: knobBefore.d3d.pointerRot },
      knobMid: knobMid && { freq: knobMid.freq, dragging: knobMid.nr.dragging, pointerRot: knobMid.d3d.pointerRot },
      knobAfter: { freq: knobAfter.freq, station: knobAfter.station, pointerRot: knobAfter.d3d.pointerRot, nr: knobAfter.nr }
    })
  );

  // 空白拖拽：即时跟手、无缓动漂移、极角限制
  await tab.evaluate(() => document.getElementById("radio3dReset").click());
  await sleep(950);
  const rect = locate.rect;
  const cx = rect.w * 0.5;
  const cy = rect.h * 0.46;
  const st0 = await tab.evaluate(() => window.Radio3D.getState());
  await mouse(tab, "mousePressed", cx, cy);
  await mouse(tab, "mouseMoved", cx + 100, cy + 30, { buttons: 1 });
  const st1 = await tab.evaluate(() => window.Radio3D.getState());
  await sleep(170);
  const st2 = await tab.evaluate(() => window.Radio3D.getState());
  await mouse(tab, "mouseReleased", cx + 100, cy + 30);
  const daz = st1.view.az - st0.view.az;
  const dpol = st1.view.pol - st0.view.pol;
  expect(
    `${tag}orbit drag follows immediately without drift`,
    Math.abs(daz + 100 * 0.0062) < 0.02 && Math.abs(dpol + 30 * 0.0052) < 0.02
      && Math.abs(st2.view.az - st1.view.az) < 0.004 && Math.abs(st2.view.pol - st1.view.pol) < 0.004,
    JSON.stringify({ daz, dpol, drift: { az: st2.view.az - st1.view.az, pol: st2.view.pol - st1.view.pol } })
  );

  await tab.evaluate(() => document.getElementById("radio3dReset").click());
  await sleep(850);
  await mouse(tab, "mousePressed", cx, cy);
  await mouse(tab, "mouseMoved", cx - 255, cy, { buttons: 1 });
  await sleep(210);
  await mouse(tab, "mouseReleased", cx - 255, cy);
  await shot(tab, `side-${skin}`);
  const side = await tab.evaluate(() => window.Radio3D.getState());

  // 侧面：机身遮挡旋钮/开关，投影位置不可 hover 也不可触发操作
  const sideLocate = await tab.evaluate(() => window.Radio3D.locate());
  const sidePoints = [sideLocate?.knob, sideLocate?.power].filter(
    (p) => p && p.x > 0 && p.x < 1440 && p.y > 0 && p.y < 960
  );
  const sideBefore = await tab.evaluate(() => ({
    stationIndex: window.NightRadio.getState().stationIndex,
    pointerRot: window.Radio3D.getState().pointerRot,
    power: document.getElementById("soundButton").dataset.state,
    leverX: window.Radio3D.getState().leverX,
    dragging: window.NightRadio.getState().dragging
  }));
  const sideHovers = [];
  for (const point of sidePoints) {
    await mouse(tab, "mouseMoved", point.x, point.y);
    await sleep(160);
    sideHovers.push(await tab.evaluate(() => document.getElementById("radio3d").dataset.hover || null));
    await clickAt(tab, point.x, point.y);
    await sleep(260);
  }
  const sideAfter = await tab.evaluate(() => ({
    stationIndex: window.NightRadio.getState().stationIndex,
    pointerRot: window.Radio3D.getState().pointerRot,
    power: document.getElementById("soundButton").dataset.state,
    leverX: window.Radio3D.getState().leverX,
    dragging: window.NightRadio.getState().dragging
  }));
  expect(
    `${tag}side view blocks occluded knob/power`,
    sidePoints.length === 2 && sideHovers.every((hover) => hover === null)
      && sideAfter.stationIndex === sideBefore.stationIndex
      && sideAfter.power === sideBefore.power
      && sideAfter.leverX === sideBefore.leverX
      && sideAfter.dragging === false
      && Math.abs(sideAfter.pointerRot - sideBefore.pointerRot) < 1e-6,
    JSON.stringify({ side: side.view, sidePoints, sideHovers, sideBefore, sideAfter })
  );

  await mouse(tab, "mousePressed", cx, cy);
  await mouse(tab, "mouseMoved", cx, cy + 260, { buttons: 1 });
  await sleep(210);
  await mouse(tab, "mouseReleased", cx, cy + 260);
  const high = await tab.evaluate(() => window.Radio3D.getState());
  await mouse(tab, "mousePressed", cx, cy);
  await mouse(tab, "mouseMoved", cx, cy - 260, { buttons: 1 });
  await sleep(210);
  await mouse(tab, "mouseReleased", cx, cy - 260);
  const low = await tab.evaluate(() => window.Radio3D.getState());
  expect(
    `${tag}orbit clamps polar range`,
    Math.abs(side.view.az - 1.941) < 0.05 && high.view.pol === 1.05 && low.view.pol === 1.5,
    JSON.stringify({ side: side.view, high: high.view, low: low.view })
  );

  // 原生全屏
  await tab.evaluate(() => document.getElementById("radio3dReset").click());
  await sleep(650);
  const fsBtn = await tab.evaluate(() => {
    const r = document.getElementById("radio3dFullscreen").getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await clickAt(tab, fsBtn.x, fsBtn.y);
  await sleep(700);
  const fsOn = await tab.evaluate(() => ({
    element: document.fullscreenElement?.id || null,
    label: document.getElementById("radio3dFullscreen").textContent
  }));
  let fsOff = { element: "not-requested", label: "not-requested" };
  if (fsOn.element === "radio3d") {
    const fsBtn2 = await tab.evaluate(() => {
      const r = document.getElementById("radio3dFullscreen").getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    await clickAt(tab, fsBtn2.x, fsBtn2.y);
    await sleep(650);
    fsOff = await tab.evaluate(() => ({
      element: document.fullscreenElement?.id || null,
      label: document.getElementById("radio3dFullscreen").textContent
    }));
  }
  expect(
    `${tag}fullscreen button toggles native fullscreen`,
    fsOn.element === "radio3d" && fsOn.label === "退出全屏" && fsOff.element === null && fsOff.label === "全屏",
    JSON.stringify({ fsOn, fsOff })
  );

  // 常驻 3D：无 2D 切换入口，页面不露出 2D 机身
  const only3d = await tab.evaluate(() => ({
    view: document.documentElement.dataset.view || null,
    hasToggle: Boolean(document.getElementById("view3dToggle")),
    viewerHidden: document.getElementById("radio3d").hidden,
    radioDisplay: getComputedStyle(document.querySelector(".radio")).display,
    d3d: window.Radio3D.getState()
  }));
  expect(
    `${tag}stays 3d-only without 2d switch`,
    only3d.view === "3d" && !only3d.hasToggle && !only3d.viewerHidden && only3d.radioDisplay === "none"
      && only3d.d3d.on && only3d.d3d.ready && only3d.d3d.skin === skin && only3d.d3d.model === model,
    JSON.stringify(only3d)
  );

  // 3D 中切换皮肤：实时替换模型，不退出 3D
  const nextSkin = nextItem.skin;
  await tab.evaluate((target) => document.querySelector(`.skin-key[data-skin="${target}"]`).click(), nextSkin);
  const switchedOk = await (async () => {
    const start = Date.now();
    while (Date.now() - start < 25000) {
      const s = await tab.evaluate((want) => {
        const d3d = window.Radio3D?.getState?.();
        return {
          skin: document.documentElement.dataset.skin,
          readyClass: document.getElementById("radio3d").classList.contains("is-ready"),
          d3d
        };
      }, { skin: nextSkin, model: nextItem.model });
      if (s.skin === nextSkin && s.readyClass && s.d3d?.ready && s.d3d.skin === nextSkin && s.d3d.model === nextItem.model) return true;
      await sleep(150);
    }
    return false;
  })();
  await sleep(1100);
  const switched = await tab.evaluate((want) => ({
    skin: document.documentElement.dataset.skin,
    view: document.documentElement.dataset.view || null,
    viewerHidden: document.getElementById("radio3d").hidden,
    radioDisplay: getComputedStyle(document.querySelector(".radio")).display,
    hasToggle: Boolean(document.getElementById("view3dToggle")),
    dockDisplay: getComputedStyle(document.getElementById("viewDock")).display,
    d3d: window.Radio3D.getState(),
    globalOk: typeof window[want.global] === "string" && window[want.global].length > 1000,
    errs: window.__errs || []
  }), { global: nextItem.global });
  expect(
    `${tag}live swap ${skin} -> ${nextSkin} stays in 3d`,
    switchedOk && switched.skin === nextSkin && switched.view === "3d" && !switched.viewerHidden
      && switched.radioDisplay === "none" && !switched.hasToggle
      && switched.d3d.on && switched.d3d.ready && switched.d3d.skin === nextSkin && switched.d3d.model === nextItem.model
      && switched.globalOk && switched.errs.length === 0,
    JSON.stringify(switched)
  );
  await shot(tab, `live-${nextSkin}`);
  expect(`${tag}no page errors`, switched.errs.length === 0, JSON.stringify(switched.errs));
}

try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Runtime.enable");
  await tab.call("Network.enable");
  await tab.call("Page.addScriptToEvaluateOnNewDocument", {
    source: "window.__errs=[];addEventListener('error',e=>__errs.push(String(e.message||e.error)));addEventListener('unhandledrejection',e=>__errs.push(String(e.reason)));"
  });
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
  const url = server.url(page);
  await tab.call("Page.navigate", { url });
  await sleep(400);
  await tab.call("Runtime.evaluate", { expression: "localStorage.clear()" });

  for (let i = 0; i < SKINS.length; i += 1) {
    await checkSkin(tab, url, SKINS[i], SKINS[(i + 1) % SKINS.length]);
  }

  // 移动端：8 套逐一验证全屏铺满且不横向溢出
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  for (const item of SKINS) {
    const { skin } = item;
    const tag = `[${skin}] `;
    await tab.call("Page.navigate", { url: `${url}?skin=${skin}&station=shanghai` });
    let mobileReady = false;
    const start = Date.now();
    while (Date.now() - start < 25000) {
      const s = await tab.evaluate(() => ({
        cls: document.getElementById("radio3d")?.classList.contains("is-ready"),
        d3d: window.Radio3D?.getState?.() || null
      }));
      if (s.cls && s.d3d?.ready && s.d3d.skin === skin) {
        mobileReady = true;
        break;
      }
      await sleep(150);
    }
    await sleep(950);
    const mobile = await tab.evaluate(() => {
      const c = document.getElementById("radio3dCanvas").getBoundingClientRect();
      const v = document.getElementById("radio3d").getBoundingClientRect();
      const locate = window.Radio3D.locate();
      return {
        ready: document.getElementById("radio3d").classList.contains("is-ready"),
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        innerH: window.innerHeight,
        canvas: [Math.round(c.width), Math.round(c.height)],
        top: Math.round(v.top),
        bottom: Math.round(v.bottom),
        locate: locate ? {
          knob: { x: Math.round(locate.knob.x), y: Math.round(locate.knob.y) },
          power: { x: Math.round(locate.power.x), y: Math.round(locate.power.y) }
        } : null,
        errs: window.__errs || []
      };
    });
    const controlsInView = Boolean(
      mobile.locate
        && mobile.locate.knob.x > 0 && mobile.locate.knob.x < 390 && mobile.locate.knob.y > 0 && mobile.locate.knob.y < 844
        && mobile.locate.power.x > 0 && mobile.locate.power.x < 390 && mobile.locate.power.y > 0 && mobile.locate.power.y < 844
    );
    expect(
      `${tag}mobile 390x844 fullscreen + fit`,
      mobileReady && mobile.ready && mobile.scrollW <= mobile.innerW && mobile.top === 0 && mobile.bottom === 844
        && mobile.canvas[0] === 390 && mobile.canvas[1] === 844 && controlsInView && mobile.errs.length === 0,
      JSON.stringify(mobile)
    );
    await shot(tab, `mobile-${skin}`);
  }

  // 移动端底部切台键：仅小屏可见、不压住底部其它控件、点击能前后切台
  const stepUi = await tab.evaluate(() => {
    const box = (el) => el.getBoundingClientRect();
    const step = document.querySelector(".radio3d-step");
    const hint = document.querySelector(".radio3d-hint");
    const acts = document.querySelector(".radio3d-actions");
    const cs = getComputedStyle(step);
    const a = box(step);
    const b = box(hint);
    const c = box(acts);
    const overlap = (p, q) => !(p.right <= q.left || q.right <= p.left || p.bottom <= q.top || q.bottom <= p.top);
    return {
      display: cs.display,
      opacity: cs.opacity,
      pointerEvents: cs.pointerEvents,
      inView: a.left >= 0 && a.right <= innerWidth && a.bottom <= innerHeight,
      overlap: overlap(a, b) || overlap(a, c),
      before: window.NightRadio.getState().stationIndex
    };
  });
  await tab.evaluate(() => document.getElementById("radio3dNext").click());
  await sleep(650);
  const afterNext = await tab.evaluate(() => window.NightRadio.getState().stationIndex);
  await tab.evaluate(() => document.getElementById("radio3dPrev").click());
  await sleep(650);
  const afterPrev = await tab.evaluate(() => window.NightRadio.getState().stationIndex);
  expect("[mobile] bottom station step keys visible, in view, no overlap", stepUi.display === "flex" && stepUi.opacity === "1" && stepUi.pointerEvents === "auto" && stepUi.inView && !stepUi.overlap, JSON.stringify(stepUi));
  expect("[mobile] next/prev keys step the station forward and back", afterNext === stepUi.before + 1 && afterPrev === stepUi.before, JSON.stringify({ before: stepUi.before, afterNext, afterPrev }));

  console.log("issues:", issues.length ? issues : "none");
  if (issues.length) failed += 1;
  console.log(failed === 0 ? "ALL 3D CHECKS PASSED" : `${failed} CHECK(S) FAILED`);
} catch (error) {
  failed += 1;
  console.error("CHECK CRASHED", error?.stack || error);
} finally {
  await browser.close?.();
  await server.close?.();
  process.exit(failed ? 1 : 0);
}
