import fs from "node:fs";
import path from "node:path";

const name = process.argv[2] || "golden-1938";
const root = path.resolve(import.meta.dirname, "..");
const source = path.join(root, "models", `${name}.glb`);
const outputDir = path.join(root, "assets", "models");
const output = path.join(outputDir, `${name}.glb`);
const wrapper = path.join(outputDir, `${name}.glb.js`);

if (!fs.existsSync(source)) {
  console.error(`找不到 ${source}，请先用 Sculta 导出 GLB。`);
  process.exit(1);
}

fs.mkdirSync(outputDir, { recursive: true });
fs.copyFileSync(source, output);

const globalName = `__RADIO_GLB_${name.replace(/[^a-z0-9]+/gi, "_").toUpperCase()}__`;
const base64 = fs.readFileSync(source).toString("base64");
const content = `// 由 tools/pack-model.mjs 从 models/${name}.glb 生成，请勿手改\nwindow.${globalName} = "${base64}";\n`;
fs.writeFileSync(wrapper, content);

console.log(`已打包 ${name}: ${(fs.statSync(wrapper).size / 1024 / 1024).toFixed(2)} MB → ${path.relative(root, wrapper)}`);
