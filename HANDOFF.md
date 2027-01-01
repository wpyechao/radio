# HANDOFF · 全球深夜电台（radio）

> 状态快照：2026-12-31，线上已部署 `653e377`（已提交 + 推送 + 部署）：新增 20 城地标建筑背景（`assets/landmarks.js`，随电台城市 0.55s 叠化，桌面/手机/昼夜/雨雪雾适配）。已上线 `01b8771`（已提交 + 推送 + 部署）：① 手机端地标与舞台共用 `horizonY=0.49h` 修复错位；② 机顶溅水改用 `Radio3D.getScreenMetrics().roof`（机顶投影多边形）并在窄扁斜视角下给水花加 `riseCap/sideCap`，不再冲出屋顶轮廓；③ 引入 esbuild：`npm run build` 将业务源码打包为经典 IIFE `assets/app.bundle.js`；Three.js 降到 0.160.0 走 CDN UMD `three.min.js`（GLTFLoader 从 npm 打进 bundle），hls.js 仍走 CDN UMD；所有回归已串行通过。此前已部署 `f1be085`（已提交 + 推送 + 部署）：新增浙江之声 FM88（`zj-voice`，27 路 / 国内 13 路，杭州组 88→968→107），`WEATHER_KEY` 改为按排序后电台列表 `id:lat:lon` 自动算 FNV-1a 指纹（`night-radio:weather:b6bdd32b`，增删/调序/改坐标自动失效，无需手动升版本号；`NightRadio.getState().weatherKey` 可读，测试共用 `work/weather-key.mjs` 复算）。此前线上历史：`ba2145a` 浙江城市之声 FM107（`zj-city`）+ 城市分组重排 + 睡眠定时器（30/60/90 分钟，最后 10 秒渐弱关机）+ Media Session（锁屏/通知栏，不走 PWA）；`a61e8b1` 禁止浏览器整页双指缩放（viewport `maximum-scale=1, user-scalable=no` + `html/body touch-action: pan-x pan-y` + `app.js` 拦 iOS `gesture*` 事件；canvas 模型双指缩放保留）；`46547e7` 移动端竖屏清晰度提升（高 DPR 按预算跑 3x、低端机静态降档、掉帧自动退档、舞台两层与屏幕贴图升分辨率）+ 手机端（≤720px）底部左右切台键；`e531ec6` 真实扫台 / 音频驱动信号柱 / 电子管预热 / 啸叫·雨底噪·信号柱配色优化 / 5 台信号柱几何修复 / 音量锁 0.68 / 常驻天气昼夜面板（8 项，“雨”= drizzle，机顶溅水加强） / 2D 舞台 + 机身前前景层 + 3D 屏幕天气 + 直接光与闪电联动；雨夜冷光已移除、`envIntensity` 恒 0.68；小雪机顶积雪两版尝试后已整块回滚。详细约定、材质参数与验证脚本见 `AGENTS.md` / `README.md`。

## 定位

- 纯静态单页，无运行时框架；业务源码经 esbuild 打包为经典 IIFE `assets/app.bundle.js`（`npm run build`，产物提交）；用户可见界面只有全屏 3D 机身 + 背景城市地标天际线。
- 8 套年代皮肤（1926–2024）、27 路网络电台（13 路国内，按城市分组排序）、收藏面板、睡眠定时器（右上 `[睡眠][收藏]`，30/60/90 分钟倒计时 + 最后 10 秒渐弱自动关机）、Media Session 锁屏/通知栏控制（非 PWA，封面 `assets/media-art.png`）、实时天气/月相、常驻天气/昼夜面板（8 天气 + 自动/白天/夜晚，默认实时+自动）、2D 舞台天气（背景天空+机身前前景雨雪/机顶溅水/闪电）、3D 屏幕天气、3D 直接光随天气联动、拟物音效、快捷键、3D 播放轻弹、真实扫台（随机化啸叫/底噪/邻台预听）、音频驱动 SIGNAL 柱（每皮肤专属高对比色 + 阶梯点亮）、按年代区分的电子管预热。

## 入口与架构

- 源码入口：`src/main.js`（import `src/gltf-bridge.js` → `assets/radio3d.js` → `assets/landmarks.js` → `assets/stage.js` → `app.js`）→ `tools/build.mjs`（esbuild，target es2017、IIFE、minify）→ `assets/app.bundle.js`。`index.html` 只加载 `assets/app.bundle.js`（defer），`app.js`/`assets/radio3d.js`/`assets/stage.js`/`assets/landmarks.js` 保留为源文件，运行时不再直接加载。**改这些源文件或 `src/*` 后先 `npm run build` 再测/部署。**
- 2D 机身 DOM `section.radio#console` 永久 `display:none`，只作数据/逻辑源与无障碍文本，必须保留。
- 3D：`assets/radio3d.js` 单 renderer/scene/camera；按 `html[data-skin]` 懒加载 `assets/models/<name>.glb.js`；换肤只替换模型，不重建 renderer。
- 模型链路：`models/<name>.sculta` → `npx -y sculta-3d eval --scene --strict --out models/<name>.glb ...` → `node tools/pack-model.mjs <name>` → `assets/models/<name>.glb.js`；`tools/pack-model.mjs` 默认名是 golden，其它皮肤必须显式传名。
- 外部 CDN：Three.js **0.160.0** UMD `https://registry.npmmirror.com/three/0.160.0/files/build/three.min.js`（最后一个带 `three.min.js` 的版本；r161+ 无 UMD，r160 也无 `examples/js` GLTFLoader，所以 GLTFLoader 从 npm 的 `three@0.160.0` 打进 bundle，经 `tools/build.mjs` 的 `three-global-bridge` 复用 `window.THREE`）；hls.js 1.7.5 UMD `https://registry.npmmirror.com/hls.js/1.7.5/files/dist/hls.min.js`。`index.html` 无 importmap。
- 运行时 API：`window.NightRadio`（`getState/togglePower/setPower/stepStation/tunePreview/tuneCommit/getScene`）；`window.Radio3D`（`show/resetView/locate/getState/getScreenMetrics`）；`window.StageWeather`（`setMood/getFlash/getState`）。
- 交互：方向键 `←/→` 切电台、`↑/↓` 俯仰、`Home/0` 复位、空格开关机；拖 `knob_*` 调台（松手才切台，同台不重载），点 `switch_plate|switch_well|switch_lever` 开关机；空白拖动旋转、滚轮/双指缩放；**手机端（≤720px）底部居中有一对左右切台键** `.radio3d-step`（`#radio3dPrev/#radio3dNext`，click → `NightRadio.stepStation(∓1)`，桌面隐藏，皮肤强调色 `--step-accent`）。
- API：`NightRadio.getState()` 含 `signalLevel/signalMode/streamTapped/streamGain/streamGainTarget/tapState/tapRms/tapPaused/tune{...}`，另有 `programGain/weatherKey/outputGain/sleepTimer{active,minutes,remainingMs,fading}/sleepDuck/mediaSession{supported,title,playbackState}/weatherOverride/dayOverride/scene`；`Radio3D.getState()` 含 `signalLevel/signalTarget/powerLevel/powerElapsed/warmup/warmupStyle/envIntensity/pixelRatio/ratioCap/shadowSize/perfDrops/lowEnd/coarse/dialEmissive/nightEmissive/leverEmissive/weatherLight{wet,cool,keyI,fillI,rimI,hemiI,flash,exposure}/screenBox/screenMood`（雨夜冷光已移除，`envIntensity` 恒 0.68）。
- 睡眠 / Media Session：右上 `#viewDock` 内 `[睡眠][收藏]`，`#sleepToggle/#sleepPanel/#sleepCancel/#sleepLabel/#sleepRemaining/#sleepStatus`；30/60/90 分钟 `startSleepTimer()`，200ms interval，最后 10 秒 `sleepDuck=(remaining/10000)^1.5` 同时压节目与 `NoiseBed`，到点 `finishSleepTimer()` 调 `disableSound({rememberMute:false})` 并在 `streamNote` 提示「睡眠定时已到 · 已自动关机」；手动关机/流失败会 `cancelSleepTimer()`，取消与过期后 `sleepDuck` 回 1。Media Session 独立于 PWA：`setupMediaSession()` 注册 play/pause/stop/previoustrack/nexttrack，`syncMediaSession()` 跟着 `renderAudioUI()` 同步 metadata 与 `playbackState`。回归 `node work/check-sleep.mjs`。
- 移动端清晰度：`radio3d.js` 的 `pixelRatioFor` 按像素预算给 WebGL 分辨率（普通设备 `min(dpr,3,sqrt(650 万/(w*h)))`，390×844@3x → 3.0/1170×2532；低端机内存≤3GB 或核数≤2 → 预算 260 万、上限 2.0），`resize()` 每次重算；粗指针/低端机阴影贴图 1024，其余 2048；`watchPerf` 在 2.4s 预热后统计 48 帧，均值 >29ms 就 ×0.8 退档并写入 `ratioCap`（最低 1.0，`perfDrops` 计数）；`stage.js` 背景 `min(dpr,2,sqrt(320 万/(w*h)))`、前景 `min(dpr,2,sqrt(200 万/(w*h)))`（390×844@3x 两层都 780×1688）；`night_glass` 贴图 960×672（逻辑坐标仍 640×448，`paintNight` 用 `setTransform(canvas.width/640)`）。
- 天气/昼夜面板（**常驻**，无 `?test=true` 门槛）：左上角皮肤按钮下方一排芯片——天气 `实时/晴/多云/阴/雾/雨/雷雨/小雪` + 分隔线 + 昼夜 `自动/白天/夜晚`。默认 `实时 + 自动`；手动覆盖存 `state.weatherOverride/dayOverride`，切台保持、点回 `实时/自动` 才释放；覆盖不写查询结果和缓存。“雨”= `drizzle` preset（code 61、rain 0.3），`label` 字段覆盖展示文案；中雨/大雨 preset 已删，实时天气仍按 `WEATHER_CODES` 原始标签显示。回归 `node work/check-weather-lab.mjs`。
- 舞台/前景/灯光：`#stageSky`（z 0，背景）在 `#radio3dCanvas`（z 1，透明）之下，`#stageFx`（z 1，DOM 紧随 canvas 后、`pointer-events:none`）在机身之前画前景雨/雪/雾/尘、机顶溅水与闪电。机顶溅水落点用 `Radio3D.getScreenMetrics().roof`（`refs.roofHull` 逐帧投影的屋顶凸包多边形），`drawTopSplashes()` 用 `roofBandAt()` 取屋顶上下边；每颗水花带 `riseCap/sideCap`（按落点到屋顶边缘距离），斜视角下也不会冲出屋顶轮廓飘到背景。无 `roof` 时才回退机身 AABB 顶边。`applyAppearance()` 用 `live.mood` 调 `keyLight/fillLight/rimLight/hemiLight/dialGlow` 并在闪电时同步爆亮 + 提 `toneMappingExposure`；r160 无 `scene.environmentIntensity`，`setupModel()` 把 `0.68` 折算进各材质 `envMapIntensity`，`getState().envIntensity` 恒为 `0.68`。回归 `node work/check-stage.mjs`。
- 城市地标：`assets/landmarks.js` 为 20 座城市各画一套矢量地标（`window.StageLandmarks = { draw, cities }`，配色全部由 `stage.js` 的 `landmarkStyle()` 按昼夜/天气注入，无外部图片）。`draw()` 在 `drawSkyline` 后、`drawFog` 前调用；**地标 `baseY` 恒等于 `horizonY`**，整条舞台地平线在 `resize()` 里统一算 `horizonY = height * (width <= 720 ? 0.49 : 0.68)`，地面/随机楼群/地标/雾带共用；窄屏随机楼群高度 ×2.2 从机身后露出、云层 y 固定按 `height*0.68` 分布；窄屏 `leftX=10.5%/rightX=89.5%`、缩放 `clamp(h/800,.98,1.42)`，桌面 `leftX=8%/rightX=92%`、缩放 `clamp(h/830,.9,1.3)`。切台城市变化时 `prevCityKey→cityKey` 用 0.55s 叠化，`StageWeather.getState()` 暴露 `city/cityPrev/cityMix/horizon/landmarkBase`，`NightRadio.getScene()` 带 `city/cityEn`。回归 `node work/check-landmarks.mjs`。

## 当前状态

- 线上（最新）：<https://radio.impyc.cn/> 已同步 `01b8771`（2026-12-31 部署）；`index.html` 200 且无 importmap、引 `three/0.160.0/files/build/three.min.js` 与 `assets/app.bundle.js`；`assets/app.bundle.js` 200（含 `zj-voice`）。线上 Chrome 冒烟 `?skin=golden&station=zj-voice`：`station=浙江之声 FM88`、27 台、`model=golden-1938`、`env=0.68`、`playing=true`/`tapped=true`/`signalMode=live`、`weatherKey=night-radio:weather:b6bdd32b`、`city=杭州`、ISSUES 空；截图 `work/3d/live-smoke-01b8771.png`。
- 线上（上一版）：<https://radio.impyc.cn/>，已同步 `653e377`（2026-12-31 部署，`git archive` 已排除 `assets/models/*.glb` 原始导出，只传 `.glb.js`）；HTTPS 200、gzip、`Cache-Control: no-cache` 正常；`assets/landmarks.js` 200，`app.js` 含 `cityEn`，`assets/stage.js` 含 `drawLandmarks`。线上浏览器冒烟（`?skin=golden&station=shanghai` → 切浙江之声）：3D 就绪、27 台、20 城地标注册、初始 `city=上海`、切换约 110ms 时 `city=杭州/cityPrev=上海/0<cityMix<1`、约 1s 后 `city=杭州/cityMix=1/cityPrev=null`、无页面/控制台错误；线上截图 `work/3d/live-landmark-hangzhou.png` 肉眼可见雷峰塔、保俶塔与断桥。
- 本地回归全绿（2026-12-31，地标改动后串行复跑）：`check-landmarks`（20 城地标/叠化/像素差异/手机端）、`check-stage`、`check-weather-lab`、`check-3d`（8 套桌面 + 移动端）、`check-file`（8 套 `file://`）、`check-favorites`（27 路）；`check-tuning`、`check-sleep`、`check-playback`、`check-skins`、`check-input`、`measure golden` 在本轮加台后同一套代码上已通过，地标改动未触及音频/模型；本轮未改模型，`audit-models` 此前全绿。`zj-voice`（浙江之声 FM88）本地与线上实测均 `playing=true`、`streamTapped=true`、`signalMode=live`。线上 Chrome 冒烟通过（见上）。
- 本轮改动（地标背景）：新增 `assets/landmarks.js`（20 城手绘矢量地标：北京天坛/央视、上海东方明珠/陆家嘴三件套、杭州雷峰塔/保俶塔/断桥、广州塔/东西塔、深圳平安/春笋、佛山祖庙/世纪莲、孟买印度门/泰姬玛哈、湘南江之岛/Sea Candle、巴黎埃菲尔/凯旋门、雷克雅未克教堂/太阳航海者、伦敦大本钟/伦敦眼、开普敦桌山/体育场、拉各斯斜拉桥/国家大剧院、奥克兰天空塔/海港大桥、悉尼歌剧院/海港大桥、洛杉矶联邦银行/国会唱片、纽约帝国大厦/克莱斯勒、檀香山钻石头山、布宜诺斯艾利斯方尖碑/女人桥、圣保罗 MASP/主教座堂）；`app.js` 的 `state.scene` 补 `city/cityEn`；`index.html` 引入 `assets/landmarks.js`；`assets/stage.js` 加 `landmarkStyle/drawLandmarks` 与 0.55s 切城叠化；新增 `work/check-landmarks.mjs`。
- 本轮上线（`01b8771`）：① 手机端（`width<=720`）地标与地面/远景楼群原本地平线不一致，现统一 `horizonY = height * (width<=720 ? 0.49 : 0.68)`、地标 `baseY=horizonY`，窄屏随机楼群高度 ×2.2、云层 y 按 `height*0.68`；`getState()` 暴露 `horizon/landmarkBase`，`check-landmarks` 增加对齐断言。② 机顶溅水改用屋顶投影多边形（`refs.roofHull`/`live.roof`）+ 水花 `riseCap/sideCap`，修斜视角（az≈1.94）水花飘出屋顶；`check-stage` 增加屋顶多边形/斜面/手机内缩断言。③ esbuild 打包 + Three 0.160 UMD CDN + GLTFLoader 桥接（`package.json` `esbuild ^0.28.2`、`three 0.160.0`，`npm run build`，产物 `assets/app.bundle.js` 需提交）。本地已串行全绿：`check-3d`、`check-file`、`check-stage`、`check-weather-lab`、`check-landmarks`、`check-tuning`、`check-favorites`、`check-sleep`、`check-skins`、`check-input`、`measure golden`、`check-playback`、`audit-models`；已上线。
- 本轮改动（`f1be085`）：`app.js` 新增 `zj-voice` 浙江之声 FM88（杭州，`https://ali-m-l.cztv.com/channels/lantian/fm88/128k.m3u8`，HTTPS + CORS `*` + HLS AAC 128k，走 tapped 通路）；`WEATHER_KEY` 从手写 `v4/v5` 改为 `STATIONS` 排序后 `${id}:${lat}:${lon}` 的 FNV-1a 32 位指纹（当前 `b6bdd32b`），`getState().weatherKey` 暴露；新增 `work/weather-key.mjs` 从 `app.js` 解析电台并复算同一个键，`check-tuning/check-weather-lab/check-stage` 改用它 seed 缓存与断言；文档/README/`index.html` meta 同步 27 路。
- 此前大轮（`e531ec6`）：真实扫台、音频驱动信号柱、电子管预热；啸叫随机化（双正弦拍频 + 谐波 + 气流噪 + 随机停顿/漂移）、雨底噪 0.058→0.02、信号柱每皮肤专属配色 + `aBarTh` 阶梯点亮、移除雨夜冷光；5 台（gothic/golden/space/clear/neon）信号柱穿模/越界修复并重导 GLB；修复三个 AudioContext 导致 HLS 流请求延迟（共享后 ~190ms）与同台松手重载；锁台增益 0.84→0.68；天气/昼夜面板常驻；`assets/stage.js` 舞台 + 前景层 + 3D 屏幕天气 + 直接光/闪电联动；天气面板 10→8 项并“雨”档机顶溅水加强；小雪机顶积雪两版实现（2D 凸包 / 3D 上表面 shell）均因观感不达标整块移除，代码与文档已清干净。

## 线上部署

- 主机：`fund-ecs`（SSH 别名，阿里云 ECS），`radio.impyc.cn` A 记录指向该机。
- 静态根：`/var/www/radio`；Nginx：`/etc/nginx/conf.d/radio.conf`（443、gzip、`Cache-Control: no-cache`）；80 默认 server 301 到 HTTPS。
- 证书：`/etc/nginx/certs/radio-impyc.crt` / `.key`，acme.sh（`dns_ali`）签发并自动续期，`Le_ReloadCmd=systemctl reload nginx`，到期 2027-03-30。
- 发布流程（仓库根目录 PowerShell）：

```powershell
# 先 npm run build（如改了源文件）→ commit + push → 确认 HEAD == origin/main
git archive --format=tar.gz -o work/radio-site.tar.gz HEAD index.html app.js styles.css skins.css assets
scp work/radio-site.tar.gz fund-ecs:/tmp/radio-site.tar.gz
ssh fund-ecs 'mkdir -p /var/www/radio && tar -xzf /tmp/radio-site.tar.gz -C /var/www/radio && rm -f /tmp/radio-site.tar.gz && nginx -t && systemctl reload nginx'
Remove-Item -LiteralPath work/radio-site.tar.gz
```

- 只发布 `index.html`、`app.js`、`styles.css`、`skins.css`、`assets/`（`assets/` 含 `app.bundle.js`、`radio3d.js`、`stage.js`、`landmarks.js`、字体与 `assets/models/*.glb.js`）；`models/`、`tools/`、`work/`、`node_modules/` 不上线。`assets/models/*.glb` 原始导出可排除。`package.json`/`src/`/`tools/` 只在仓库里，线上跑的是已构建的 `assets/app.bundle.js`。
- 部署后验证：`https://radio.impyc.cn/` 返回 200；`assets/app.bundle.js`、`assets/models/<skin>.glb.js` 返回 200 且 gzip；Chrome 冒烟能进 3D 且无报错（`index.html` 已 CDN 引 `three@0.160.0/build/three.min.js`）。

## 常见坑（接手先看）

- Sculta 注释只用 `#`，`//` 是整除；改任何 `.sculta` 或 `SPEAKER_MOTION` 后必须重跑 `node work/audit-models.mjs`。部件名是运行时契约（`knob_*`、`knob_rose`、`knob_pointer`、`switch_*`、`signal_bars`、`dial_glass`、`night_glass`、`station_plate`、`brand_plate`）。
- 控件拾取必须整机遮挡：`refs.pickMeshes = meshes.slice()`，`pickControl()` 先 `model.updateMatrixWorld(true)` 再 raycast 全部 mesh，首个命中不是控件就返回 null；`disposeModel()` 清空 `pickMeshes`。
- 喇叭活动组只缩放 X/Y，Z 轴绝不能加 `pivot.z*(1-scale)`，否则组件退进喇叭布/看起来穿模；`getState().speakerZ` 直接量测实际前推量。
- 刻度玻璃保持哑光丝印（低 `metalness`、高 `roughness`、低 `dialEnv`），否则高光带洗掉数字；`night_glass` 保持轻微玻璃感。
- 相机距离由 GLB 顶点动态 `FIT_POINTS` 求安全距离，别退回固定距离；地面阴影灯 `shadow.camera` 覆盖 ±1.15。
- `node work/check-playback.mjs` 不要与其它开 Chrome/SwiftShader 的回归并行跑，CPU 抢占会把 150ms 定时器拖崩导致假失败；按顺序单跑。
- `work/*.mjs` 的 `tab.evaluate(fn, arg)` 只接收一个参数；`finally` 里直接 `process.exit` 会吞异常，需先 `catch` 打印。`work/check-*.mjs` 是已跟踪脚本，临时脚本别覆盖同名文件，用完清掉并 `git status` 检查。
- `file://` 下本地字体不要加 `<link rel="preload" ... crossorigin>`；CDN 只用 npmmirror（jsDelivr 超时）。
- 改了 `app.js`/`assets/radio3d.js`/`assets/stage.js`/`assets/landmarks.js`/`src/*` 忘了 `npm run build` 是头号坑：`index.html` 加载的是 `assets/app.bundle.js`，不是源文件。回归脚本走的也是 bundle。
- r160：`scene.environmentIntensity` 不存在（r163+），已在 `setupModel()` 折算到 `envMapIntensity`；`getState().envIntensity` 靠 `refs.envBase` 返回 0.68。`three.min.js` 的弃用 warning 由 `index.html` head 里 `console.warn` 过滤（`check-file` 把 warning 计为 issue）。GLTFLoader 源码从 `node_modules/three@0.160.0` 打进 bundle，`tools/build.mjs` 的 `three-global-bridge` 扫描其 `import {...} from "three"` 生成 `window.THREE` 桥接；升级 three 时须同步 `package.json`、CDN 版本、bridge 文件列表并重跑全部回归。
- 测 3D 开关前先把 `#soundButton[data-state]` 弄回 `off`，否则首次点击其实是「关机」。
- 全站只用一个 `AudioContext`（`sharedAudioContext()`）；禁止各自 `new AudioContext()`，否则 HLS 请求会被拖到 1s+。
- `NON_TAP_HOSTS`（`stream.utvarpsaga.is`、`stream0.wfmu.org`）无 CORS，不能 `createMediaElementSource`，走原生 `<audio>` + `estimate` 信号电平；新增电台若实测无 `Access-Control-Allow-Origin` 要加进来。
- 信号柱 3D 着色器按 `signal_bars` 几何 y 包围盒算 `uBarMinY/uBarSpan`，5 根柱逐柱用 `aBarTh`（顶点属性，按各自高度档位）阶梯点亮，别退回整柱扫光；每皮肤颜色取 `MODELS[skin].signalColor`；开机验收等 `powerLevel` 到位，不要只等状态切换。改信号柱几何后必须跑 `audit-models`（四角落在安装面三角轮廓内、≥0.8mm 凸出、开关 ≥2mm、螺丝/铆钉 ≥1.5mm、按三角面算距）。
- 天气/灯光：`scene.environmentIntensity` 必须恒 0.68（`check-tuning` 断言），天气只调直接光；`stageFx` 在 DOM 里必须紧跟 `#radio3dCanvas` 且 `pointer-events:none`，否则会挡 3D 拖拽/点击；`check-stage` 会等一次闪电（≤8s）校验 `StageWeather.getFlash()` 与 `weatherLight` 同步。
- 睡眠定时：`sleepDuck` 只能在取消/过期/重新设置时回 1，`NoiseBed.disable()` 也重置 `duck=1`，否则下次开机静音；`cancelSleepTimer()` 必须先于 `disableSound()`（流失败分支手动调用）；`check-sleep` 用覆盖 `Date.now` 模拟最后 10 秒与到点，勿改成等待真 30 分钟。
- Media Session：Chrome/Edge/Android 原生支持；iOS Safari 的支持度取决于系统版本（曲目信息基本可用，锁屏上下台不一定有按钮）。不要为此引入 PWA/manifest/Service Worker；`assets/media-art.png` 是封面，部署时随 `assets/` 上传。
- 电台排序：`STATIONS` 是 `ORDERED_STATIONS`（按 `CITY_GROUP_ORDER` 稳定排序）再映射 `freq`，不是 `RAW_STATIONS` 原顺序；`initialIndex` 按 `id="shanghai"` 查（当前索引 9），加城/改序后同步检查 `index.html` meta、README 与测试里的天气 mock 索引/步长。`WEATHER_KEY` 自动派生自 `STATIONS` 的 `id:lat:lon` 序列（FNV-1a 32 位，`night-radio:weather:<8位hex>`，当前 `b6bdd32b`），增删/调序/改坐标自动换键，不需要手改版本号；三个天气相关测试通过 `work/weather-key.mjs` 从 `app.js` 复算同一个键。

## 待办

- 可选：镜头进入动画与材质微调；雨夜冷光待以后单独开专项（本次只做直接光调制+闪电同步，`envIntensity` 保持 0.68）；小雪机顶积雪如需重做必须换全新方案（见 AGENTS.md）。移动端清晰度、底部切台键、禁整页缩放、睡眠定时器、Media Session、浙江城市之声与城市分组均已上线（`46547e7` / `a61e8b1` / `ba2145a`）；浙江之声 FM88 与自动天气缓存键本轮上线。
- npm 自动发包（2FA/邮件验证码流程繁琐）暂缓，当前继续用本地内嵌 `assets/models/*.glb.js` + 静态部署。
