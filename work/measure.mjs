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
      let ready = false;
      const start = Date.now();
      while (Date.now() - start < 25000) {
        ready = await tab.evaluate(() => Boolean(window.Radio3D?.getState?.().ready));
        if (ready) break;
        await sleep(150);
      }
      await sleep(400);
      const m = await tab.evaluate(() => {
        const rect = document.getElementById("radio3d").getBoundingClientRect();
        const locate = window.Radio3D.locate();
        const skinDock = document.getElementById("skinDock").getBoundingClientRect();
        const viewDock = document.getElementById("viewDock").getBoundingClientRect();
        return {
          ready: Boolean(window.Radio3D.getState().ready),
          innerW: window.innerWidth,
          innerH: window.innerHeight,
          scrollW: document.documentElement.scrollWidth,
          scrollH: document.documentElement.scrollHeight,
          viewer: [Math.round(rect.left), Math.round(rect.top), Math.round(rect.width), Math.round(rect.height)],
          knob: locate?.knob ? [Math.round(locate.knob.x), Math.round(locate.knob.y)] : null,
          power: locate?.power ? [Math.round(locate.power.x), Math.round(locate.power.y)] : null,
          topbar: {
            skinRight: Math.round(skinDock.right),
            dockLeft: Math.round(viewDock.left),
            dockRight: Math.round(viewDock.right)
          }
        };
      });
      const inView = (pt) => Boolean(pt && pt[0] > 0 && pt[0] < m.innerW && pt[1] > 0 && pt[1] < m.innerH);
      const fits = m.ready && m.scrollW <= m.innerW && m.scrollH <= m.innerH
        && m.viewer[0] === 0 && m.viewer[1] === 0 && m.viewer[2] === m.innerW && m.viewer[3] === m.innerH
        && inView(m.knob) && inView(m.power)
        && m.topbar.dockLeft >= m.topbar.skinRight && m.topbar.dockRight <= m.innerW;
      console.log(fits ? "FIT " : "OVER", skin, `${w}x${h}`, JSON.stringify(m));
    }
  }
} finally {
  await browser.close?.();
  await server.close?.();
  process.exit(0);
}
