import path from "node:path";
import { pathToFileURL } from "node:url";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5460, to: 5479, page });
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
try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Page.navigate", { url: `${server.url(page)}?station=shanghai` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("knob"));
  await sleep(700);
  const knob = await tab.evaluate(() => {
    const rect = document.getElementById("knob").getBoundingClientRect();
    return { cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2, radius: rect.width / 2 };
  });
  const point = (angle) => ({
    x: knob.cx + Math.cos(angle) * knob.radius * 0.72,
    y: knob.cy + Math.sin(angle) * knob.radius * 0.72
  });
  const startAngle = -Math.PI / 2;
  const startPoint = point(startAngle);
  await tab.call("Input.dispatchMouseEvent", { type: "mousePressed", x: startPoint.x, y: startPoint.y, button: "left", buttons: 1, clickCount: 1 });
  for (let step = 1; step <= 24; step += 1) {
    const angle = startAngle + (Math.PI * 0.34 * step) / 24;
    const pt = point(angle);
    await tab.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: pt.x, y: pt.y, button: "left", buttons: 1 });
    await sleep(18);
  }
  const search = await tab.evaluate(() => ({
    searching: document.getElementById("page").dataset.search,
    stationDuringDrag: document.getElementById("stationName").textContent
  }));
  await tab.call("Input.dispatchMouseEvent", { type: "mouseReleased", x: point(startAngle + Math.PI * 0.34).x, y: point(startAngle + Math.PI * 0.34).y, button: "left", buttons: 0, clickCount: 1 });
  await sleep(1300);
  const afterDrag = await tab.evaluate(() => ({
    station: document.getElementById("stationName").textContent,
    freq: document.getElementById("frequency").textContent,
    activePin: document.querySelector(".station-pin.is-active .pin-code")?.textContent || null,
    searching: document.getElementById("page").dataset.search,
    soundState: document.getElementById("soundButton").dataset.state
  }));
  console.log("DRAG", JSON.stringify({ search, afterDrag }));

  await tab.evaluate(() => document.getElementById("soundButton").click());
  await tab.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await tab.call("Page.navigate", { url: `${server.url(page)}?station=shanghai` });
  await waitFor(tab, () => document.readyState === "complete" && !!document.getElementById("stationJump"));
  await sleep(600);
  const beforeSelect = await tab.evaluate(() => {
    const sel = document.getElementById("stationJump");
    const style = getComputedStyle(sel);
    return {
      station: document.getElementById("stationName").textContent,
      selectWidth: Math.round(sel.getBoundingClientRect().width),
      selectDisplay: style.display,
      options: sel.options.length,
      horizontalOverflow: document.documentElement.scrollWidth - window.innerWidth,
      verticalOverflow: Math.round(document.documentElement.scrollHeight - window.innerHeight)
    };
  });
  await tab.evaluate(() => {
    const sel = document.getElementById("stationJump");
    sel.value = "13";
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await sleep(1600);
  const afterSelect = await tab.evaluate(() => ({
    station: document.getElementById("stationName").textContent,
    city: document.getElementById("cityName").textContent,
    freq: document.getElementById("frequency").textContent,
    selectValue: document.getElementById("stationJump").value,
    horizontalOverflow: document.documentElement.scrollWidth - window.innerWidth,
    errors: window.__errs || []
  }));
  console.log("MOBILE_SELECT", JSON.stringify({ beforeSelect, afterSelect }));
  await tab.close();
  await browser.close();
  await server.close();
} catch (error) {
  console.error("CHECK FAILED", error);
  await browser.close().catch(() => {});
  await server.close().catch(() => {});
  process.exitCode = 1;
}
