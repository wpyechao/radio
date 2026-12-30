import path from "node:path";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5480, to: 5499, page });
const browser = startChrome({
  base: path.resolve(import.meta.dirname, ".chrome"),
  args: ["--window-size=1440,960", "--autoplay-policy=no-user-gesture-required", "--mute-audio"]
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(tab, fn, timeout = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await tab.evaluate(fn)) return true;
    await sleep(150);
  }
  return false;
}

const EXPECT = {
  gothic: { year: "1926", name: "黑檀" },
  golden: { year: "1938", name: "黄金" },
  seafoam: { year: "1958", name: "海沫" },
  space: { year: "1968", name: "太空" },
  neon: { year: "1984", name: "霓虹" },
  clear: { year: "1996", name: "烟灰" },
  alu: { year: "2014", name: "铝白" },
  prism: { year: "2024", name: "透明" }
};
let failures = 0;
function check(step, cond, detail) {
  if (!cond) {
    failures += 1;
    console.log(`FAIL ${step}`, detail ?? "");
  }
}

try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Runtime.enable");
  await tab.call("Page.addScriptToEvaluateOnNewDocument", {
    source: "window.__errs=[];addEventListener('error',e=>__errs.push(String(e.message||e.error)));addEventListener('unhandledrejection',e=>__errs.push(String(e.reason)));"
  });
  const url = server.url(page);

  const read = () =>
    tab.evaluate(() => {
      const radio = document.querySelector(".radio");
      const panel = document.getElementById("skinPanel");
      const toggle = document.getElementById("skinToggle");
      return {
        skin: document.documentElement.dataset.skin,
        model: document.documentElement.dataset.model || null,
        year: document.getElementById("skinToggleYear").textContent,
        name: document.getElementById("skinToggleName").textContent,
        panelHidden: panel.hidden,
        expanded: toggle.getAttribute("aria-expanded"),
        toast: toggle.getAttribute("aria-haspopup"),
        keys: [...document.querySelectorAll(".skin-key")].map((k) => k.dataset.skin),
        checked: [...document.querySelectorAll(".skin-key")]
          .filter((k) => k.getAttribute("aria-checked") === "true")
          .map((k) => k.dataset.skin),
        tabbable: [...document.querySelectorAll(".skin-key")]
          .filter((k) => k.tabIndex === 0)
          .map((k) => k.dataset.skin),
        stored: localStorage.getItem("night-radio:skin"),
        active: document.activeElement?.dataset?.skin || document.activeElement?.id || "",
        radioDisplay: getComputedStyle(radio).display,
        d3d: window.Radio3D?.getState?.() || null,
        errors: window.__errs.slice()
      };
    });

  const waitSkin = async (want) => {
    const start = Date.now();
    while (Date.now() - start < 25000) {
      const ok = await tab.evaluate((k) => {
        const d = window.Radio3D?.getState?.();
        return document.documentElement.dataset.skin === k && d?.ready && d.skin === k;
      }, want);
      if (ok) return true;
      await sleep(120);
    }
    return false;
  };

  await tab.call("Page.navigate", { url: `${url}?skin=gothic&station=shanghai` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("skinToggle"));
  await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready), 25000);
  await sleep(700);
  let s = await read();
  console.log("INITIAL", JSON.stringify(s));
  check("initial skin", s.skin === "gothic", s.skin);
  check("initial no model attr", s.model === null, s.model);
  check("initial meta", s.year === "1926" && s.name === "黑檀");
  check("8 skins", s.keys.length === 8, s.keys);
  check("initial 3d model gothic", s.d3d?.ready && s.d3d?.skin === "gothic" && s.d3d?.model === "gothic-1926", JSON.stringify(s.d3d));
  check("2d body hidden", s.radioDisplay === "none", s.radioDisplay);
  check("panel initially closed", s.panelHidden && s.expanded === "false");
  check("gothic checked", s.checked.join() === "gothic" && s.tabbable.join() === "gothic");

  // open panel: focus lands on current key
  await tab.evaluate(() => document.getElementById("skinToggle").click());
  await sleep(150);
  s = await read();
  check("panel opens", !s.panelHidden && s.expanded === "true");
  check("focus active key", s.active === "gothic", s.active);

  // real pointer click on 1968 space
  const keyRect = await tab.evaluate(() => {
    const r = document.querySelector('.skin-key[data-skin="space"]').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await tab.call("Input.dispatchMouseEvent", { type: "mousePressed", x: keyRect.x, y: keyRect.y, button: "left", buttons: 1, clickCount: 1 });
  await tab.call("Input.dispatchMouseEvent", { type: "mouseReleased", x: keyRect.x, y: keyRect.y, button: "left", buttons: 0, clickCount: 1 });
  const spaceReady = await waitSkin("space");
  await sleep(180);
  s = await read();
  console.log("POINTER_SPACE", JSON.stringify({ ...s, errors: undefined }));
  check("pointer selects space", spaceReady && s.skin === "space" && s.checked.join() === "space");
  check("space meta", s.year === "1968" && s.name === "太空");
  check("3d follows space", s.d3d?.skin === "space" && s.d3d?.model === "space-1968", JSON.stringify(s.d3d));
  check("stored space", s.stored === "space", s.stored);
  check("panel stays open on desktop", !s.panelHidden);

  const models = {
    seafoam: "seafoam-1958",
    neon: "neon-1984",
    clear: "clear-1996",
    alu: "alu-2014",
    prism: "prism-2024",
    golden: "golden-1938",
    gothic: "gothic-1926"
  };
  for (const [skin, model] of Object.entries(models)) {
    await tab.evaluate((k) => document.querySelector(`.skin-key[data-skin="${k}"]`).click(), skin);
    const loaded = await waitSkin(skin);
    await sleep(130);
    s = await read();
    check(`click ${skin}`, loaded && s.skin === skin && s.year === EXPECT[skin].year && s.name === EXPECT[skin].name, JSON.stringify({ skin: s.skin, year: s.year, name: s.name }));
    check(`${skin} 3d model`, s.d3d?.skin === skin && s.d3d?.model === model, JSON.stringify(s.d3d));
  }

  // keyboard radio-group: ArrowRight, ArrowDown, End, Home, wrap
  await tab.evaluate(() => document.querySelector('.skin-key[data-skin="golden"]').focus());
  const key = async (name) => {
    await tab.evaluate((k) => {
      document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    }, name);
    await sleep(110);
    if (name !== "Escape") {
      await waitFor(tab, () => {
        const d = window.Radio3D?.getState?.();
        return !d || d.skin === document.documentElement.dataset.skin;
      }, 25000);
    }
    return read();
  };
  s = await key("ArrowRight");
  check("ArrowRight -> seafoam", s.skin === "seafoam" && s.active === "seafoam", `${s.skin}/${s.active}`);
  s = await key("ArrowDown");
  check("ArrowDown -> neon", s.skin === "neon" && s.active === "neon", `${s.skin}/${s.active}`);
  s = await key("End");
  check("End -> prism", s.skin === "prism" && s.active === "prism", `${s.skin}/${s.active}`);
  s = await key("ArrowRight");
  check("wrap -> gothic", s.skin === "gothic" && s.active === "gothic", `${s.skin}/${s.active}`);
  s = await key("Home");
  check("Home -> gothic", s.skin === "gothic");

  // Escape closes and restores focus
  s = await key("Escape");
  check("Escape closes", s.panelHidden && s.expanded === "false" && s.active === "skinToggle", JSON.stringify({ hidden: s.panelHidden, active: s.active }));

  // outside click closes
  await tab.evaluate(() => document.getElementById("skinToggle").click());
  await sleep(120);
  await tab.evaluate(() => document.querySelector(".radio").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
  await sleep(120);
  s = await read();
  check("outside click closes", s.panelHidden && s.expanded === "false");
  check("no errors at end", s.errors.length === 0, s.errors);

  // persistence and query override
  await tab.call("Page.navigate", { url: `${url}?station=shanghai` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("skinToggle"));
  await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready), 25000);
  await sleep(400);
  s = await read();
  check("reload remembers gothic", s.skin === "gothic" && s.year === "1926" && s.d3d?.skin === "gothic", s.skin);

  await tab.call("Page.navigate", { url: `${url}?skin=alu&station=shanghai` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("skinToggle"));
  await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready), 25000);
  await sleep(400);
  s = await read();
  check("query override alu", s.skin === "alu" && s.panelHidden && s.d3d?.skin === "alu", s.skin);

  // legacy alias ?model=portable resolves to seafoam
  await tab.call("Page.navigate", { url: `${url}?model=portable&station=shanghai` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("skinToggle"));
  await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready), 25000);
  await sleep(400);
  s = await read();
  check("legacy alias portable -> seafoam", s.skin === "seafoam" && s.year === "1958" && s.d3d?.skin === "seafoam", s.skin);

  // mobile: choosing a skin closes the panel
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await tab.call("Page.navigate", { url: `${url}?skin=golden&station=shanghai` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("skinToggle"));
  await waitFor(tab, () => Boolean(window.Radio3D?.getState?.().ready), 25000);
  await sleep(500);
  await tab.evaluate(() => document.getElementById("skinToggle").click());
  await sleep(150);
  const box = await tab.evaluate(() => {
    const r = document.getElementById("skinPanel").getBoundingClientRect();
    const t = document.getElementById("skinToggle").getBoundingClientRect();
    return { panel: { l: r.left, t: r.top, r: r.right, b: r.bottom }, toggle: { l: t.left, t: t.top }, innerW: innerWidth, innerH: innerHeight };
  });
  console.log("MOBILE_BOX", JSON.stringify(box));
  check("mobile panel in viewport", box.panel.l >= 0 && box.panel.r <= box.innerW && box.panel.b <= box.innerH && box.panel.t >= box.toggle.t, box);
  await tab.evaluate(() => document.querySelector('.skin-key[data-skin="neon"]').click());
  const neonReady = await waitSkin("neon");
  await sleep(160);
  s = await read();
  check("mobile select closes", neonReady && s.skin === "neon" && s.d3d?.skin === "neon" && s.panelHidden && s.active === "skinToggle", JSON.stringify({ skin: s.skin, hidden: s.panelHidden, active: s.active }));
  check("mobile errors", s.errors.length === 0, s.errors);

  console.log(failures === 0 ? "ALL SKIN CHECKS PASSED" : `${failures} CHECK(S) FAILED`);
} finally {
  await browser.close?.();
  await server.close?.();
  process.exit(failures === 0 ? 0 : 1);
}
