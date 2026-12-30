import path from "node:path";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5500, to: 5519, page });
const browser = startChrome({
  base: path.resolve(import.meta.dirname, ".chrome"),
  args: ["--window-size=390,844", "--autoplay-policy=no-user-gesture-required", "--mute-audio"]
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 320, height: 720, deviceScaleFactor: 1, mobile: true });
  const skins = process.argv[2] ? [process.argv[2]] : ["gothic", "golden", "seafoam", "space", "neon", "clear", "alu", "prism"];
  for (const skin of skins) {
    for (const [w, h] of [[320, 720], [360, 780], [390, 844]]) {
      await tab.call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: true });
      await tab.call("Page.navigate", { url: `${server.url(page)}?skin=${skin}&station=shanghai` });
      await sleep(1100);
      const m = await tab.evaluate(() => {
        const radio = document.querySelector(".radio").getBoundingClientRect();
        const chooser = document.querySelector(".mobile-chooser").getBoundingClientRect();
        return {
          scrollH: document.documentElement.scrollHeight,
          innerH: window.innerHeight,
          radioTop: Math.round(radio.top),
          radioBottom: Math.round(radio.bottom),
          radioLeft: Math.round(radio.left),
          radioRight: Math.round(radio.right),
          chooserBottom: Math.round(chooser.bottom),
          innerW: window.innerWidth
        };
      });
      const fits = m.scrollH <= m.innerH && m.radioBottom <= m.innerH + 1 && m.radioLeft >= 0 && m.radioRight <= m.innerW;
      console.log(fits ? "FIT " : "OVER", skin, `${w}x${h}`, JSON.stringify(m));
    }
  }
} finally {
  await browser.close?.();
  await server.close?.();
  process.exit(0);
}
