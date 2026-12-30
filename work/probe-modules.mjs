const base = "https://registry.npmmirror.com/three/0.169.0/files";
const files = [
  "build/three.module.min.js",
  "examples/jsm/loaders/GLTFLoader.js",
  "examples/jsm/utils/BufferGeometryUtils.js",
  "examples/jsm/environments/RoomEnvironment.js"
];
for (const file of files) {
  const url = `${base}/${file}`;
  const t = performance.now();
  const res = await fetch(url, { headers: { Origin: "http://localhost:5480" } });
  const text = await res.text();
  console.log(file, res.status, Math.round(performance.now() - t) + "ms", res.headers.get("content-type"), "cors=" + res.headers.get("access-control-allow-origin"), text.length);
  if (file.endsWith("Loader.js") || file.endsWith("RoomEnvironment.js") || file.endsWith("BufferGeometryUtils.js")) {
    console.log(text.split("\n").filter(l => /^\s*(import|export)\b/.test(l)).slice(0, 12).join("\n"));
  }
}
