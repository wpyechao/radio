import { readFileSync } from "node:fs";
import path from "node:path";

const source = readFileSync(path.resolve(import.meta.dirname, "..", "app.js"), "utf8");
const rawBlock = source.match(/const RAW_STATIONS = \[([\s\S]*?)\n  \];/);
const orderBlock = source.match(/const CITY_GROUP_ORDER = \[([\s\S]*?)\n  \];/);
if (!rawBlock || !orderBlock) throw new Error("weather-key: failed to parse stations from app.js");

const cityOrder = [...orderBlock[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
const stations = [...rawBlock[1].matchAll(/\{([^{}]*)\}/g)].map((match) => {
  const body = match[1];
  const id = body.match(/id:\s*"([^"]+)"/)?.[1];
  const lat = Number(body.match(/lat:\s*(-?[\d.]+)/)?.[1]);
  const lon = Number(body.match(/lon:\s*(-?[\d.]+)/)?.[1]);
  const city = body.match(/city:\s*"([^"]+)"/)?.[1];
  if (!id || !Number.isFinite(lat) || !Number.isFinite(lon) || !city) {
    throw new Error("weather-key: incomplete station entry");
  }
  return { id, lat, lon, city };
});
stations.sort((a, b) => {
  const orderA = cityOrder.indexOf(a.city);
  const orderB = cityOrder.indexOf(b.city);
  return (orderA < 0 ? cityOrder.length : orderA) - (orderB < 0 ? cityOrder.length : orderB);
});

const fingerprintSource = stations.map((station) => `${station.id}:${station.lat}:${station.lon}`).join("|");
let hash = 0x811c9dc5;
for (let i = 0; i < fingerprintSource.length; i += 1) {
  hash ^= fingerprintSource.charCodeAt(i);
  hash = Math.imul(hash, 0x01000193);
}

export const WEATHER_KEY = `night-radio:weather:${(hash >>> 0).toString(16).padStart(8, "0")}`;
export const STATION_COUNT = stations.length;
export const STATIONS = stations;
