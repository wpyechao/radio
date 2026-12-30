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
mkdirSync(path.resolve(import.meta.dirname, "skins"), { recursive: true });
const skins = process.argv.slice(2).length ? process.argv.slice(2) : ["gothic", "seafoam", "space", "neon", "clear", "alu", "prism"];
try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Runtime.enable");
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false });
  const url = server.url(page);
  for (const skin of skins) {
    await tab.call("Page.navigate", { url: `${url}?skin=${skin}&station=shanghai` });
    await sleep(1900);
    const clip = await tab.evaluate(() => {
      const r = document.getElementById("console").getBoundingClientRect();
      return { x: Math.max(0, r.x - 110), y: Math.max(0, r.y - 80), width: Math.min(1440, r.width + 220), height: Math.min(960, r.height + 160), scale: 1 };
    });
    const shot = await tab.call("Page.captureScreenshot", { format: "png" });
    writeFileSync(path.resolve(import.meta.dirname, "skins", `${skin}.png`), Buffer.from(shot.data, "base64"));
    console.log("shot", skin, JSON.stringify(clip));
  }
} finally {
  await browser.close?.();
  await server.close?.();
}
