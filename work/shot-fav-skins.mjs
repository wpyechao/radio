import path from "node:path";
import { writeFileSync, mkdirSync } from "node:fs";
const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5520, to: 5539, page });
const browser = startChrome({ base: path.resolve(import.meta.dirname, ".chrome"), args: ["--window-size=1440,960", "--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(path.resolve(import.meta.dirname, "3d"), { recursive: true });
try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  const url = server.url(page);
  await tab.call("Page.navigate", { url });
  await sleep(500);
  await tab.evaluate(() => {
    localStorage.setItem("night-radio:favorites:v1", JSON.stringify(["shanghai", "sh-donggan101", "bj-music"]));
  });
  const skins = ["gothic", "golden", "seafoam", "space", "neon", "clear", "alu", "prism"];
  for (const skin of skins) {
    await tab.call("Page.navigate", { url: `${url}?skin=${skin}&station=shanghai` });
    for (let i = 0; i < 120; i += 1) {
      const ok = await tab.evaluate(() => Boolean(window.Radio3D?.getState?.().ready));
      if (ok) break;
      await sleep(150);
    }
    await sleep(450);
    await tab.evaluate(() => document.getElementById("favToggle").click());
    await sleep(350);
    const image = await tab.call("Page.captureScreenshot", { format: "png" });
    writeFileSync(path.resolve(import.meta.dirname, "3d", `fav-skin-${skin}.png`), Buffer.from(image.data, "base64"));
    console.log("shot", skin);
  }
  await tab.close();
  await browser.close();
  await server.close();
} catch (e) {
  console.error(e);
  await browser.close().catch(() => {});
  await server.close().catch(() => {});
  process.exitCode = 1;
}
