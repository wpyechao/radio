import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build, context } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const watch = args.has("--watch");

// Three.js 0.160 的 GLTFLoader 源码从 npm 打包进来，但 three 本体走 CDN 的 UMD 全局 THREE。
// 这里自动扫描 GLTFLoader 及其依赖里从 "three" 导入的具名符号，生成指向 window.THREE 的桥接模块。
const THREE_LOADER_FILES = [
  "node_modules/three/examples/jsm/loaders/GLTFLoader.js",
  "node_modules/three/examples/jsm/utils/BufferGeometryUtils.js"
];
const threeGlobalPlugin = {
  name: "three-global-bridge",
  setup(pluginBuild) {
    pluginBuild.onResolve({ filter: /^three$/ }, () => ({ path: "three-global", namespace: "three-global" }));
    pluginBuild.onLoad({ filter: /.*/, namespace: "three-global" }, () => {
      const names = new Set();
      for (const rel of THREE_LOADER_FILES) {
        const source = fs.readFileSync(path.join(root, rel), "utf8");
        for (const match of source.matchAll(/import\s*\{([\s\S]*?)\}\s*from\s*["']three["']/g)) {
          for (const part of match[1].split(",")) {
            const name = part.trim().split(/\s+as\s+/)[0].trim();
            if (name) names.add(name);
          }
        }
      }
      if (!names.size) throw new Error("GLTFLoader 未解析到任何 three 导入");
      const lines = [...names].sort().map((name) => `export const ${name} = T.${name};`);
      return { contents: `const T = window.THREE;\n${lines.join("\n")}\n`, loader: "js" };
    });
  }
};

const appOptions = {
  entryPoints: [path.join(root, "src/main.js")],
  outfile: path.join(root, "assets/app.bundle.js"),
  bundle: true,
  format: "iife",
  target: ["es2017"],
  minify: true,
  charset: "utf8",
  legalComments: "eof",
  logLevel: "info",
  plugins: [threeGlobalPlugin],
  banner: { js: "/* 全球深夜电台 · 业务 + GLTFLoader 脚本由 npm run build 生成，勿手改 */" }
};

if (watch) {
  const ctx = await context(appOptions);
  await ctx.watch();
  console.log("esbuild watch → assets/app.bundle.js");
} else {
  await build(appOptions);
}
