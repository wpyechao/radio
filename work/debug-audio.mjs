import path from "node:path";
import { pathToFileURL } from "node:url";

const lib = "file:///C:/Users/pingy/.agents/skills/design-taste-frontend/scripts/lib";
const { startChrome, openTab } = await import(`${lib}/browser.mjs`);
const { serveFolder } = await import(`${lib}/serve.mjs`);
const id = process.argv[2] || "cnr1";
const root = path.resolve(import.meta.dirname, "..");
const page = path.join(root, "index.html");
const server = await serveFolder(root, { from: 5460, to: 5479, page });
const browser = startChrome({ base: path.resolve(import.meta.dirname, ".chrome"), args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  await browser.ready;
  const tab = await openTab(browser);
  await tab.call("Page.enable");
  await tab.call("Network.enable");
  const events = [];
  browser.on(({ method, params, sessionId }) => {
    if (sessionId !== tab.sessionId) return;
    if (method === "Network.requestWillBeSent" && /qtfm|streamtheworld|eagle7|mumbai/.test(params.request.url)) {
      events.push(`REQ ${params.request.url}`);
    }
    if (method === "Network.responseReceived" && /qtfm|streamtheworld|eagle7|mumbai/.test(params.response.url)) {
      events.push(`RES ${params.response.status} ${params.response.mimeType} ${params.response.url} ${JSON.stringify(params.response.headers)}`);
    }
    if (method === "Network.loadingFailed" && params.type === "Media") {
      events.push(`FAILED ${params.errorText} blocked=${params.blockedReason || ""} cors=${params.corsErrorStatus ? JSON.stringify(params.corsErrorStatus) : ""}`);
    }
    if (method === "Network.loadingFinished" && params.encodedDataLength > 1000) {
      events.push(`DONE ${params.encodedDataLength} request=${params.requestId}`);
    }
  });
  await tab.call("Page.navigate", { url: `${server.url(page)}?station=${id}` });
  for (let i = 0; i < 60; i += 1) {
    if (await tab.evaluate(() => document.readyState === "complete" && !!document.getElementById("soundButton"))) break;
    await sleep(100);
  }
  await tab.evaluate(() => {
    window.__audioEvents = [];
    const audio = document.getElementById("radioAudio");
    for (const name of ["loadstart", "progress", "suspend", "abort", "error", "emptied", "stalled", "loadedmetadata", "loadeddata", "canplay", "canplaythrough", "playing", "waiting", "seeking", "seeked", "ended", "durationchange", "timeupdate"]) {
      audio.addEventListener(name, () => {
        if (name === "timeupdate" && window.__audioEvents.filter((x) => x.startsWith("timeupdate")).length > 4) return;
        window.__audioEvents.push(`${name} rs=${audio.readyState} ns=${audio.networkState} t=${audio.currentTime.toFixed(2)} err=${audio.error?.code || 0} ${audio.error?.message || ""}`);
      });
    }
    document.getElementById("soundButton").click();
  });
  await sleep(13500);
  console.log(events.join("\n"));
  console.log("AUDIO_STATE", JSON.stringify(await tab.evaluate(() => {
    const audio = document.getElementById("radioAudio");
    const btn = document.getElementById("soundButton");
    return {
      src: audio.currentSrc,
      paused: audio.paused,
      readyState: audio.readyState,
      networkState: audio.networkState,
      currentTime: audio.currentTime,
      error: audio.error ? { code: audio.error.code, message: audio.error.message } : null,
      buttonState: btn.dataset.state,
      buttonLabel: document.getElementById("soundLabel").textContent,
      note: document.getElementById("streamNote").textContent,
      events: window.__audioEvents
    };
  }), null, 2));
  await tab.close();
  await browser.close();
  await server.close();
} catch (e) {
  console.error(e);
  await browser.close().catch(() => {});
  await server.close().catch(() => {});
  process.exitCode = 1;
}
