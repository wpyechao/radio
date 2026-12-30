import path from "node:path";
import { writeFileSync, mkdirSync } from "node:fs";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5520, to: 5539, page });
const browser = startChrome({
  base: path.resolve(import.meta.dirname, ".chrome"),
  args: ["--window-size=390,844", "--autoplay-policy=no-user-gesture-required", "--mute-audio"]
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
mkdirSync(path.resolve("work/small"), { recursive: true });

try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  for (const model of ["portable", "cathedral", "space"]) {
    for (const [w, h] of [[320, 720], [360, 780]]) {
      await tab.call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true });
      await tab.call("Page.navigate", { url: `${server.url(page)}?model=${model}&station=shanghai` });
      await sleep(2200);
      const shot = await tab.call("Page.captureScreenshot", { format: "jpeg", quality: 88 });
      writeFileSync(path.resolve(`work/small/${model}-${w}.jpg`), Buffer.from(shot.data, "base64"));
    }
  }
  console.log("done");
} finally {
  await browser.close?.();
  await server.close?.();
  process.exit(0);
}
