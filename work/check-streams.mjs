import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const skillLib = "C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(pathToFileURL(`${skillLib}/browser.mjs`).href);
const { serveFolder } = await import(pathToFileURL(`${skillLib}/serve.mjs`).href);

const src = fs.readFileSync(path.resolve(import.meta.dirname, "..", "app.js"), "utf8");
const block = src.slice(src.indexOf("const RAW_STATIONS"), src.indexOf("const STATIONS"));
const stations = [...block.matchAll(/id: "([^"]+)"[\s\S]*?station: "([^"]+)"/g)].map((m) => ({ id: m[1], name: m[2] }));

const root = path.resolve(import.meta.dirname, "..");
const pagePath = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5460, to: 5479, page: pagePath });
const browser = startChrome({
  base: path.resolve(import.meta.dirname, ".chrome"),
  args: ["--window-size=1280,800", "--autoplay-policy=no-user-gesture-required", "--mute-audio"]
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(tab, fn, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await tab.evaluate(fn)) return true;
    await sleep(150);
  }
  return false;
}

try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  const results = [];
  for (const station of stations) {
    await tab.call("Page.navigate", { url: `${server.url(pagePath)}?station=${station.id}` });
    await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("soundButton"));
    await tab.evaluate(() => document.getElementById("soundButton").click());
    await waitFor(tab, () => {
      const btn = document.getElementById("soundButton");
      return btn.dataset.state === "error" || btn.dataset.state === "on" && document.getElementById("onairDot").classList.contains("is-live");
    }, 16500);
    const result = await tab.evaluate(() => {
      const audio = document.getElementById("radioAudio");
      return {
        station: document.getElementById("stationName").textContent,
        state: document.getElementById("soundButton").dataset.state,
        live: document.getElementById("onairDot").classList.contains("is-live"),
        url: audio.currentSrc || audio.src,
        note: document.getElementById("streamNote").textContent
      };
    });
    results.push({ id: station.id, ...result });
    console.log(`${result.live ? "LIVE" : "FAIL"} ${station.id.padEnd(11)} ${result.note}`);
    await tab.evaluate(() => {
      const btn = document.getElementById("soundButton");
      if (btn.dataset.state === "on") btn.click();
    });
  }
  const failed = results.filter((row) => !row.live);
  console.log(`SUMMARY ${results.length - failed.length}/${results.length} live`);
  if (failed.length) console.log("FAILED", failed.map((row) => `${row.id}: ${row.note}`).join(" | "));
  await tab.close();
  await browser.close();
  await server.close();
  if (failed.length) process.exitCode = 2;
} catch (error) {
  console.error("CHECK FAILED", error);
  await browser.close().catch(() => {});
  await server.close().catch(() => {});
  process.exitCode = 1;
}
