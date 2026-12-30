import path from "node:path";
import { pathToFileURL } from "node:url";
import { writeFileSync, mkdirSync } from "node:fs";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const pageUrl = pathToFileURL(path.join(root, "index.html")).href;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(path.resolve(import.meta.dirname, "3d"), { recursive: true });

const ALL_SKINS = [
  { skin: "gothic", model: "gothic-1926", global: "__RADIO_GLB_GOTHIC_1926__" },
  { skin: "golden", model: "golden-1938", global: "__RADIO_GLB_GOLDEN_1938__" },
  { skin: "seafoam", model: "seafoam-1958", global: "__RADIO_GLB_SEAFOAM_1958__" },
  { skin: "space", model: "space-1968", global: "__RADIO_GLB_SPACE_1968__" },
  { skin: "neon", model: "neon-1984", global: "__RADIO_GLB_NEON_1984__" },
  { skin: "clear", model: "clear-1996", global: "__RADIO_GLB_CLEAR_1996__" },
  { skin: "alu", model: "alu-2014", global: "__RADIO_GLB_ALU_2014__" },
  { skin: "prism", model: "prism-2024", global: "__RADIO_GLB_PRISM_2024__" }
];
const SKINS = process.argv[2] ? ALL_SKINS.filter((item) => item.skin === process.argv[2]) : ALL_SKINS;

const browser = startChrome({
  base: path.resolve(import.meta.dirname, ".chrome"),
  args: ["--window-size=1440,960", "--mute-audio", "--enable-unsafe-swiftshader"]
});
const issues = [];
const requestUrls = new Map();
browser.on((e) => {
  if (e.method === "Network.requestWillBeSent") requestUrls.set(e.params.requestId, e.params.request.url);
  if (e.method === "Runtime.exceptionThrown") {
    issues.push("exception: " + e.params.exceptionDetails.text + " " + (e.params.exceptionDetails.exception?.description || ""));
  }
  if (e.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(e.params.type)) {
    const text = e.params.args.map((arg) => arg.value || arg.description || "").join(" ");
    if (!/favicon|AudioContext|autoplay/i.test(text)) issues.push(`console.${e.params.type}: ${text}`);
  }
  if (e.method === "Network.loadingFailed" && !/ERR_ABORTED/.test(e.params.errorText)) {
    issues.push("network: " + e.params.errorText + " " + (requestUrls.get(e.params.requestId) || "?"));
  }
});

let failures = 0;
try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Runtime.enable");
  await tab.call("Network.enable");
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
  for (const item of SKINS) {
    const { skin } = item;
    await tab.call("Page.navigate", { url: `${pageUrl}?skin=${skin}&station=shanghai&view=3d` });
    let ready = false;
    const start = Date.now();
    let state = null;
    while (Date.now() - start < 30000) {
      await sleep(250);
      state = await tab.evaluate(async (want) => {
        await document.fonts.ready;
        const d3d = window.Radio3D?.getState?.() || null;
        return {
          ready: document.getElementById("radio3d")?.classList.contains("is-ready"),
          loading: document.getElementById("radio3dLoading")?.textContent,
          view: document.documentElement.dataset.view || null,
          d3d,
          hasGlobal: typeof window[want.global] === "string",
          fonts: {
            serif: document.fonts.check('700 16px "Noto Serif SC"'),
            barlow: document.fonts.check('600 16px "Barlow Condensed"'),
            mono: document.fonts.check('500 16px "DM Mono"')
          },
          origin: location.origin
        };
      }, { global: item.global });
      if (state.ready && state.d3d?.ready && state.d3d.skin === skin && state.d3d.model === item.model) {
        ready = true;
        break;
      }
    }
    const ok = ready && state.view === "3d" && state.hasGlobal && state.origin === "file://"
      && state.fonts.serif && state.fonts.mono;
    if (!ok) failures += 1;
    console.log(`${ok ? "OK  " : "FAIL"} file:// ${skin}`, JSON.stringify(state));
    if (ready) {
      await sleep(900);
      const shot = await tab.call("Page.captureScreenshot", { format: "png" });
      writeFileSync(path.resolve(import.meta.dirname, "3d", `file-${skin}.png`), Buffer.from(shot.data, "base64"));
    }
  }
  console.log("issues:", issues.length ? issues : "none");
  if (issues.length) failures += 1;
  console.log(failures === 0 ? "ALL FILE:// CHECKS PASSED" : `${failures} FILE:// CHECK(S) FAILED`);
} catch (error) {
  failures += 1;
  console.error("CHECK CRASHED", error?.stack || error);
} finally {
  await browser.close?.();
  process.exit(failures ? 1 : 0);
}
