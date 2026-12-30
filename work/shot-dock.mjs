import path from "node:path";
import { writeFileSync, mkdirSync } from "node:fs";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5540, to: 5559, page });
const browser = startChrome({
  base: path.resolve(import.meta.dirname, ".chrome"),
  args: ["--window-size=1440,900", "--autoplay-policy=no-user-gesture-required", "--mute-audio"]
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
mkdirSync(path.resolve("work/dock"), { recursive: true });

try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await tab.call("Page.navigate", { url: `${server.url(page)}?skin=golden&station=shanghai` });
  await sleep(1400);
  await tab.evaluate(() => document.getElementById("skinToggle").click());
  await sleep(500);
  let shot = await tab.call("Page.captureScreenshot", { format: "jpeg", quality: 90 });
  writeFileSync(path.resolve("work/dock/desktop-open.jpg"), Buffer.from(shot.data, "base64"));
  await tab.evaluate(() => document.getElementById("skinToggle").click());
  await sleep(300);

  // rainy station in seafoam
  await tab.call("Page.navigate", { url: `${server.url(page)}?skin=seafoam&station=auckland` });
  await sleep(5200);
  shot = await tab.call("Page.captureScreenshot", { format: "jpeg", quality: 90 });
  writeFileSync(path.resolve("work/dock/rain-seafoam.jpg"), Buffer.from(shot.data, "base64"));

  // rainy station in alu
  await tab.call("Page.navigate", { url: `${server.url(page)}?skin=alu&station=auckland` });
  await sleep(4200);
  shot = await tab.call("Page.captureScreenshot", { format: "jpeg", quality: 90 });
  writeFileSync(path.resolve("work/dock/rain-alu.jpg"), Buffer.from(shot.data, "base64"));

  // mobile open dock
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await tab.call("Page.navigate", { url: `${server.url(page)}?skin=neon&station=shanghai` });
  await sleep(1400);
  await tab.evaluate(() => document.getElementById("skinToggle").click());
  await sleep(500);
  shot = await tab.call("Page.captureScreenshot", { format: "jpeg", quality: 90 });
  writeFileSync(path.resolve("work/dock/mobile-open.jpg"), Buffer.from(shot.data, "base64"));
  console.log("dock shots done");
} finally {
  await browser.close?.();
  await server.close?.();
  process.exit(0);
}
