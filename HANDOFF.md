# HANDOFF · 全球深夜电台（radio）

> 状态快照：2026-12-30，提交基线 `8e52ed4`（已 push 并部署线上）。详细约定、材质参数与验证脚本见 `AGENTS.md` / `README.md`。

## 定位

- 纯静态单页，无构建、无框架；用户可见界面只有全屏 3D 机身。
- 8 套年代皮肤（1926–2024）、25 路网络电台（11 路国内）、收藏面板、实时天气/月相、拟物音效、快捷键、3D 播放轻弹。

## 入口与架构

- 入口：`index.html` + `app.js` + `styles.css` + `skins.css` + `assets/radio3d.js`。
- 2D 机身 DOM `section.radio#console` 永久 `display:none`，只作数据/逻辑源与无障碍文本，必须保留。
- 3D：`assets/radio3d.js` 单 renderer/scene/camera；按 `html[data-skin]` 懒加载 `assets/models/<name>.glb.js`；换肤只替换模型，不重建 renderer。
- 模型链路：`models/<name>.sculta` → `npx -y sculta-3d eval --scene --strict --out models/<name>.glb ...` → `node tools/pack-model.mjs <name>` → `assets/models/<name>.glb.js`；`tools/pack-model.mjs` 默认名是 golden，其它皮肤必须显式传名。
- 外部 CDN：Three.js 0.169.0、hls.js 1.7.5 均走 `https://registry.npmmirror.com/...`。
- 运行时 API：`window.NightRadio`（`getState/togglePower/setPower/stepStation/tunePreview/tuneCommit`）；`window.Radio3D`（`show/resetView/locate/getState`）。
- 交互：方向键 `←/→` 切电台、`↑/↓` 俯仰、`Home/0` 复位、空格开关机；拖 `knob_*` 调台，点 `switch_plate|switch_well|switch_lever` 开关机；空白拖动旋转、滚轮/双指缩放。

## 当前状态

- 线上：<https://radio.impyc.cn/>，已同步 `8e52ed4`；HTTPS 200、gzip、`Cache-Control: no-cache` 正常。
- 回归全绿：`audit-models`、`check-playback`、`check-3d`（8 套桌面 + 移动 + 侧面遮挡）、`check-file`（8 套 `file://`）、`check-favorites`、`check-skins`、`check-input`、`measure golden`。
- 线上 Chrome 冒烟通过：space 模型正常加载、npmmirror 的 Three/hls.js 正常、正面电源可 hover、侧面旋钮/开关被机身遮挡后不响应且状态不变、无控制台/网络错误。
- 本轮修复：`pickControl()` 改用整机 `refs.pickMeshes` 做 raycast，只认第一个命中为控件，侧面/背面不再隔机身误触；8 套喇叭播放活动组补全中心圆形件，仅 XY 缩放、Z 不加 `pivot.z*(1-scale)` 补偿，只叠加真实前推 `push`，停播精确回位。

## 线上部署

- 主机：`fund-ecs`（SSH 别名，阿里云 ECS），`radio.impyc.cn` A 记录指向该机。
- 静态根：`/var/www/radio`；Nginx：`/etc/nginx/conf.d/radio.conf`（443、gzip、`Cache-Control: no-cache`）；80 默认 server 301 到 HTTPS。
- 证书：`/etc/nginx/certs/radio-impyc.crt` / `.key`，acme.sh（`dns_ali`）签发并自动续期，`Le_ReloadCmd=systemctl reload nginx`，到期 2027-03-30。
- 发布流程（仓库根目录 PowerShell）：

```powershell
# 先 commit + push，确认 HEAD == origin/main
git archive --format=tar.gz -o work/radio-site.tar.gz HEAD index.html app.js styles.css skins.css assets
scp work/radio-site.tar.gz fund-ecs:/tmp/radio-site.tar.gz
ssh fund-ecs 'mkdir -p /var/www/radio && tar -xzf /tmp/radio-site.tar.gz -C /var/www/radio && rm -f /tmp/radio-site.tar.gz && nginx -t && systemctl reload nginx'
Remove-Item -LiteralPath work/radio-site.tar.gz
```

- 只发布 `index.html`、`app.js`、`styles.css`、`skins.css`、`assets/`；`models/`、`tools/`、`work/` 不上线。`assets/models/*.glb` 原始导出会随目录上传但运行时未引用（只加载 `.glb.js`），需要时可从包中排除。
- 部署后验证：`https://radio.impyc.cn/` 返回 200；`assets/radio3d.js` 与目标 `assets/models/<skin>.glb.js` 返回 200 且 gzip；Chrome 打开能进 3D 且无报错。

## 常见坑（接手先看）

- Sculta 注释只用 `#`，`//` 是整除；改任何 `.sculta` 或 `SPEAKER_MOTION` 后必须重跑 `node work/audit-models.mjs`。部件名是运行时契约（`knob_*`、`knob_rose`、`knob_pointer`、`switch_*`、`signal_bars`、`dial_glass`、`night_glass`、`station_plate`、`brand_plate`）。
- 控件拾取必须整机遮挡：`refs.pickMeshes = meshes.slice()`，`pickControl()` 先 `model.updateMatrixWorld(true)` 再 raycast 全部 mesh，首个命中不是控件就返回 null；`disposeModel()` 清空 `pickMeshes`。
- 喇叭活动组只缩放 X/Y，Z 轴绝不能加 `pivot.z*(1-scale)`，否则组件退进喇叭布/看起来穿模；`getState().speakerZ` 直接量测实际前推量。
- 刻度玻璃保持哑光丝印（低 `metalness`、高 `roughness`、低 `dialEnv`），否则高光带洗掉数字；`night_glass` 保持轻微玻璃感。
- 相机距离由 GLB 顶点动态 `FIT_POINTS` 求安全距离，别退回固定距离；地面阴影灯 `shadow.camera` 覆盖 ±1.15。
- `node work/check-playback.mjs` 不要与其它开 Chrome/SwiftShader 的回归并行跑，CPU 抢占会把 150ms 定时器拖崩导致假失败；按顺序单跑。
- `work/*.mjs` 的 `tab.evaluate(fn, arg)` 只接收一个参数；`finally` 里直接 `process.exit` 会吞异常，需先 `catch` 打印。`work/check-*.mjs` 是已跟踪脚本，临时脚本别覆盖同名文件，用完清掉并 `git status` 检查。
- `file://` 下本地字体不要加 `<link rel="preload" ... crossorigin>`；CDN 只用 npmmirror（jsDelivr 超时）。
- 测 3D 开关前先把 `#soundButton[data-state]` 弄回 `off`，否则首次点击其实是「关机」。

## 待办

- 可选：3D 场景雨夜冷光联动；镜头进入动画与材质微调。
- npm 自动发包（2FA/邮件验证码流程繁琐）暂缓，当前继续用本地内嵌 `assets/models/*.glb.js` + 静态部署。
