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
  args: ["--window-size=1440,960", "--mute-audio", "--enable-unsafe-swiftshader"]
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
mkdirSync(path.resolve(import.meta.dirname, "3d"), { recursive: true });
const skins = process.argv.slice(2).length ? process.argv.slice(2) : ["gothic", "golden", "seafoam", "space", "neon", "clear", "alu", "prism"];
const errors = [];
try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Runtime.enable");
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
  browser.on((event) => {
    if (event.method === "Runtime.exceptionThrown") {
      errors.push(`exception: ${event.params.exceptionDetails.exception?.description || event.params.exceptionDetails.text}`);
    }
    if (event.method === "Runtime.consoleAPICalled" && event.params.type === "error") {
      errors.push(`console: ${event.params.args.map((arg) => arg.value || arg.description || "").join(" ")}`);
    }
  });
  const url = server.url(page);
  for (const skin of skins) {
    await tab.call("Page.navigate", { url: `${url}?skin=${skin}&station=shanghai&view=3d` });
    const start = Date.now();
    let state = null;
    while (Date.now() - start < 25000) {
      state = await tab.evaluate(() => ({
        ready: document.getElementById("radio3d")?.classList.contains("is-ready"),
        loadingText: document.getElementById("radio3dLoading")?.textContent,
        d3d: window.Radio3D?.getState?.() || null,
        locate: window.Radio3D?.locate?.() || null,
        errs: window.__errs || []
      }));
      if (state.ready && state.d3d?.skin === skin) break;
      await sleep(200);
    }
    await sleep(1500);
    const image = await tab.call("Page.captureScreenshot", { format: "png" });
    writeFileSync(path.resolve(import.meta.dirname, "3d", `${skin}.png`), Buffer.from(image.data, "base64"));
    console.log(skin, JSON.stringify(state));
  }
} finally {
  console.log("errors:", errors.length ? errors : "none");
  await browser.close?.();
  await server.close?.();
}
