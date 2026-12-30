const urls = [
  ["jsdelivr", "https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js"],
  ["jsdelivr-fastly", "https://fastly.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js"],
  ["jsdelivr-gcore", "https://gcore.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js"],
  ["npmmirror", "https://registry.npmmirror.com/three/0.169.0/files/build/three.module.min.js"],
  ["staticfile", "https://cdn.staticfile.net/three.js/0.169.0/three.module.min.js"],
  ["bootcdn-160", "https://cdn.bootcdn.net/ajax/libs/three.js/0.160.0/three.module.min.js"],
  ["bootcdn-169", "https://cdn.bootcdn.net/ajax/libs/three.js/0.169.0/three.module.min.js"],
  ["unpkg", "https://unpkg.com/three@0.169.0/build/three.module.min.js"],
  ["elemecdn", "https://npm.elemecdn.com/three@0.169.0/build/three.module.min.js"],
  ["jsdmirror", "https://jsd.onmicrosoft.cn/npm/three@0.169.0/build/three.module.min.js"],
  ["zhimg-esm", "https://esm.sh/three@0.169.0"],
  ["jsdelivr-addon", "https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/GLTFLoader.js"],
  ["npmmirror-addon", "https://registry.npmmirror.com/three/0.169.0/files/examples/jsm/loaders/GLTFLoader.js"]
];
async function probe([name, url]) {
  const times = [];
  let last = null;
  for (let i = 0; i < 2; i++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 9000);
    const t = performance.now();
    try {
      const res = await fetch(url, { signal: ctl.signal, headers: { "Origin": "null" } });
      const buf = await res.arrayBuffer();
      const ms = Math.round(performance.now() - t);
      times.push(ms);
      last = { status: res.status, bytes: buf.byteLength, type: res.headers.get("content-type"), cors: res.headers.get("access-control-allow-origin"), cache: res.headers.get("cache-control") };
    } catch (e) {
      times.push(-1);
      last = { error: String(e.cause?.code || e.name || e).slice(0, 40) };
    } finally { clearTimeout(timer); }
  }
  console.log(name.padEnd(16), String(times.join(" / ") + " ms").padEnd(16), JSON.stringify(last));
}
await Promise.all(urls.map(probe));
