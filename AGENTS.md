# 全球深夜电台（radio）

## 定位与状态

- 纯静态单页，无构建、无框架；8 套年代皮肤 + 25 路网络电台（国内音乐台 6 路）+ 收藏电台 + 实时天气/月相 + 拟物旋钮/开关音效 + 3D 播放弹动。**页面只呈现 3D 机身**：原 2D 机身 DOM（`section.radio#console`）保留但永久 `display:none`，仅作为数据/逻辑源。
- 8 套皮肤全部接入 3D 整机：`models/<name>.sculta` → Sculta 导出 GLB → `tools/pack-model.mjs` 生成内嵌 `assets/models/<name>.glb.js` → `assets/radio3d.js` 按当前 `html[data-skin]` 渲染。
- 当前验证基线（2026-12-30）：`check-3d`（默认即 3D、无 2D 切换、8 套桌面交互 + 侧面机身遮挡控件不可误触 + 移动端）全绿；`check-favorites`（收藏 / 换台键 / 拟物音效 / 3D 旋钮棘轮 / 播放态 / 移动端顶栏）全绿；`check-playback`（开机延迟 150ms / 3D 左右键切台 / 8 套喇叭组播放脉冲与停播回位）全绿；`check-file` 8 套 `file://` 全绿；`check-skins`（皮肤面板 + 3D 模型跟随）、`check-input`（3D 旋钮拖拽）、`measure golden`（3D 移动端适配）、`audit-models`（含 8 套喇叭动效防越界/防穿模）通过。
- 页面运行时不引入构建工具；Three.js 走 `index.html` importmap 指向 npmmirror：`https://registry.npmmirror.com/three/0.169.0/files/`（`three` 与 `three/addons/`）；hls.js 1.7.5 同样走 npmmirror：`https://registry.npmmirror.com/hls.js/1.7.5/files/dist/hls.min.js`，本地不再保留 `assets/vendor/hls.min.js`。
- 页面入口：`index.html` + `app.js` + `styles.css`（基础机身与 3D 覆盖层）+ `skins.css`（换肤面板与其余皮肤）。
- 线上部署：`https://radio.impyc.cn`（域名 A 记录指向 `fund-ecs`），静态根 `/var/www/radio`，Nginx `/etc/nginx/conf.d/radio.conf`（443，gzip，`Cache-Control: no-cache`），证书 `/etc/nginx/certs/radio-impyc.crt|.key` 由 acme.sh（`dns_ali`）自动续期（到期 2027-03-30，`Le_ReloadCmd=systemctl reload nginx`）；80 端口由 `/etc/nginx/sites-available/default` 统一 301 到 HTTPS。当前线上已同步到 `8e52ed4`，线上 Chrome 冒烟通过（space 模型加载、npmmirror CDN、正面 hover、侧面遮挡不误触、无控制台/网络错误）。发布流程：先 commit + push GitHub，再用 `git archive` 只打包运行文件 `index.html app.js styles.css skins.css assets/`（`assets/` 含 `radio3d.js`、字体与 `assets/models/*.glb.js`，不含 `models/`、`work/`、`tools/`）上传解压到 `/var/www/radio`，最后 `nginx -t && systemctl reload nginx`；完整命令见 `HANDOFF.md`。注意 `assets/models/*.glb` 原始导出也会随目录上传但运行时只加载 `.glb.js`。
- 交接摘要：`HANDOFF.md` 记录当前基线、部署步骤、常见坑与待办，状态变化时同步更新。

## 模型对应

| skin | Sculta 源 | 导出/打包名 | 内嵌全局变量 |
| --- | --- | --- | --- |
| `gothic` | `models/gothic-1926.sculta` | `gothic-1926` | `__RADIO_GLB_GOTHIC_1926__` |
| `golden` | `models/golden-1938.sculta` | `golden-1938` | `__RADIO_GLB_GOLDEN_1938__` |
| `seafoam` | `models/seafoam-1958.sculta` | `seafoam-1958` | `__RADIO_GLB_SEAFOAM_1958__` |
| `space` | `models/space-1968.sculta` | `space-1968` | `__RADIO_GLB_SPACE_1968__` |
| `neon` | `models/neon-1984.sculta` | `neon-1984` | `__RADIO_GLB_NEON_1984__` |
| `clear` | `models/clear-1996.sculta` | `clear-1996` | `__RADIO_GLB_CLEAR_1996__` |
| `alu` | `models/alu-2014.sculta` | `alu-2014` | `__RADIO_GLB_ALU_2014__` |
| `prism` | `models/prism-2024.sculta` | `prism-2024` | `__RADIO_GLB_PRISM_2024__` |

- Sculta 源：Z-up、米制、正面 `-Y`；GLB：three.js Y-up、正面 `+Z`。各台宽高深不同（如 alu 0.80m 宽、prism 近方形），运行时以 GLB 实际 `Box3` 与采样顶点计算 `TARGET` / `FIT_POINTS`，勿写死 golden 坐标。
- 每台 `.sculta` 均以 `--scene --strict` 导出为多部件水密模型；只允许出现 `bevel clamped` 类无害警告。

## 3D 接入约定

- **常驻 3D**：`<html data-view="3d">` 写死在 `index.html`；`#radio3d` 无 `hidden`；`radio3d.js` 启动末尾无条件 `show()`（`show()` 幂等、负责 `root.dataset.view="3d"`、`viewer.hidden=false`、`canvas.focus()`）；没有 `#view3dToggle` / `返回 2D` 按钮，`Radio3D` 不再暴露 `hide()`，`?view=2d` 不再有效（`?view=3d` 仍兼容但无作用）。`html[data-view="3d"]` 下 `.radio`、`.cabinet-shadow` 永久 `display:none`。
- 2D 机身 DOM（`#console` 及内部 `#frequency`、`.station-pin`、`#cityName`、`#stationName`、`#knob`、`#soundButton`、`#stationJump` 等）必须保留：`app.js` 继续驱动它们，`radio3d.js` 的 `readLive()` 从中读实时数据，`#console.is-playing` 是 3D 弹动的播放信号。隐藏 DOM 上的 JS `.click()` / 合成事件仍可用（测试脚本依赖这一点），但用户界面里不可见、不可直接操作。
- `assets/radio3d.js` 用一个 renderer/scene/camera。`MODELS` 按 skin 注册：模型 `file`/`global`、加载文案、灯光、开关行程与自发光（`leverTravel/leverOn/leverOff/signalOn/signalOff`）、铭牌宽高比（`brandAspect/stationAspect`）、PBR 参数、刻度盘与铭牌配色主题、`glow`。
- `loadModelData(cfg)` 按当前 `data-skin` 懒加载 `assets/models/<file>.glb.js`，按文件缓存；脚本只插入一次。`setupModel()` 应用每套材质与控件引用；`disposeModel()` 释放旧几何/材质/纹理。
- 切换皮肤：`app.js` 派发 `nightradio:skin` → `radio3d.js` 调 `switchSkin()` 实时替换为对应模型，**不重建 renderer**。`getState().skin/targetSkin/model` 可读当前已加载模型。皮肤面板（`#skinDock` z-index 60）在 3D 上方可点。
- 材质：`gothic/golden/seafoam/space/neon/clear/alu/prism` 都按各自 GLB 原材质；**只有 `golden`（`cfg.wood === true`）** 做胡桃木盒式 UV 与织纹喇叭布覆盖。`dial_glass`/`night_glass`/`station_plate`/`brand_plate` 用平面归一化 UV + Canvas 纹理，配色取 `MODELS[skin].dial` 与 `PLATE`（`gothic/golden/seafoam/space/neonBrand/neonStation/clear/alu/prismBrand/prismStation`）。
- 材质细节：`assets/radio3d.js` 内置程序化材质管线（不依赖外部贴图，`file://` 可用）。`makeStudioEnvironment()` 生成暗色摄影棚 + 多块柔光箱/条形灯/轮廓灯 PMREM，替代 `RoomEnvironment`，`scene.environmentIntensity = 0.68`；`detailCanvases(kind)` / `getDetailTexture()` / `setDetail()` 以 CanvasTexture 生成拉丝金属 `brushed`、微颗粒 `grain`、皮革 `leather`、织物 `weave`、金属包浆 `patina`、锥盆纸纤 `paper`、乌木 `ebony` 的 map / roughness / bump；`finishMaterials(meshes, cfg)` 在模型加载后按部件名重置真实 PBR：镀铬/亮银 `metalness 1 / roughness 0.1~0.24`、黄铜/铜 `0.96 / 0.2~0.36 + patina`、拉丝铝 `0.93 / 0.3~0.42 + brushed`、皮革 `roughness 0.56 + leather`、喇叭布 `roughness 0.95 + weave`、橡胶/开关槽 `roughness 0.84~0.9 + grain`、塑料壳/胶木按光泽 `0.28~0.56 + grain`。`dial_glass/night_glass/station_plate/brand_plate` 提前跳过保持哑光丝印；`walnut` 继续走专用木纹 UV，不被 grain 覆盖。共享纹理走 `detailTextureCache`，`finishMaterials()` 开头与 `disposeModel()` 时清空。
- 模型实体硬件细节（2026-12-30）：8 台 `.sculta` 均追加了贴合机身的实体件并重导 GLB——`golden` 黄铜嵌线、面板/刻度/铭牌/开关螺丝、旋钮中心同心车纹；`gothic` 柜体嵌线黄铜乳钉、刻度/观测窗乳钉、旋钮宝石盖与同心纹、开关螺丝；`seafoam` 正面镀铬包边铆钉、喇叭/窗/开关螺丝、旋钮金属箍、提手金属束带、脚垫金属箍；`space` 喇叭/窗/开关螺丝、旋钮玫瑰盘金属边、顶部散热镀铬压条、天线金属箍；`neon` 左右面板/开关螺丝、旋钮金属箍、提手橡胶握把、天线金属箍；`clear` 面板四角拆分为 `panel_screw_bl/br/rm/ru`、旋钮同心纹、LED 金属圈、顶部散热槽；`alu` 喇叭/刻度/观测窗金属光环、旋钮玫瑰盘细边、电源开关橙色装饰环、脚垫金属箍、顶部散热槽；`prism` PCB 细走线/SMD 焊盘/丝印、旋钮同心纹、顶壳黄铜螺丝与螺丝槽、顶部散热槽。
- 实时数据源：`#frequency`、`.station-pin`、`#cityName`、`#timePeriod`、`#localClock`、`#weatherTemp`、`#weatherDesc`、`#moonName`、`#stationName`、`#nightScene[data-rain|data-day]`；`radio3d.js` 每 420ms 轮询刷新纹理与指针。
- 交互：空白拖动直接改 `view.az/pol`（无缓动、无 idle sway，拖拽中 `az===taz`）；滚轮/双指/`+` `-` 缩放；双击空白或 `Home`/`0` 复位；`↑`/`↓` 调整俯仰，`←`/`→` 切电台（`NightRadio.stepStation(±1)`，不再转视角；页面加载 `show()` 即 `canvas.focus()`，canvas 失焦时 `radio3d.js` 的 document keydown 兜底）；空格或点击 `switch_plate|switch_well|switch_lever` 开关机；拖动所有 `knob_*` 网格调台（`knob_pointer` 以 `knob_rose` 中心为轴绕 Z 旋转；按投影圆心算角度增量，拖动中 `NightRadio.tunePreview()`，松手 `NightRadio.tuneCommit()`）。`pickControl()` 必须对整机 `refs.pickMeshes` 做射线检测并只认升序第一个命中，且命中名属于 `SWITCH_NAMES` 或 `knob_*`；侧面/背面被机身挡住的旋钮、开关不会 hover 也不会响应点击。
- 电源同步：`syncPower()` 只在 `#soundButton[data-state="on"]` 时把拨杆移到 `cfg.leverTravel`、杆自发光 `cfg.leverOn`、信号柱 `cfg.signalOn`；`off`/`error` 回落 `0` / `cfg.leverOff` / `cfg.signalOff`。开关位置由 `switch_lever` 包围盒实时投影，不写死屏幕坐标。
- 全屏/相机：`#radio3d` 是 `position: fixed; inset: 0; height: 100dvh` 覆盖层；`#radio3dFullscreen` 调原生 Fullscreen API（全屏中 `#viewDock`/`#skinDock` 不可见，靠浮层「退出全屏」或 Esc）。相机由 `orbitFit(az, pol)` 对当前模型 `FIT_POINTS` 逐点求最小安全距离（`FIT_MARGIN_X=0.93 / FIT_MARGIN_Y=0.88`），极角 `[1.05, 1.5]`、缩放 `[0.68, 1.85]`。
- API：`app.js` 暴露 `window.NightRadio = { getState, togglePower, setPower, stepStation, tunePreview, tuneCommit }`；`radio3d.js` 暴露 `window.Radio3D = { show, resetView, locate(), getState() }`。`getState()` 返回 `on/ready/loading/skin/targetSkin/model/power/powerKey/leverX/leverTravel/signalEmissive/pointerRot/vibe/speakerParts/speakerScale/speakerZ/bodyY/bodyZ/view`；其中 `speakerParts` 是当前活动组组件数、`speakerScale` 是第一件的 XY 缩放、`speakerZ` 是实际 +Z 前推量；`locate()` 返回当前模型旋钮/开关投影坐标与 canvas rect，供验收脚本用。`NightRadio.getState()` 含 `powerOn/powerFailed/powerLoading/playing/powerState/stationIndex/...`。
- 3D 播放弹动（`advanceVibration(dt)`，tick 每帧调用）：以 `#console.is-playing` 为触发/停止信号，`state.vibe` 做平滑包络（attack 约 6/s、release 约 4.5/s）；**这是柔和低频的“正在播放”轻弹，不是高频抖动**：`pulse = |sin(t*3.7)|^1.8`（约 0.8s 一次，≈1.2Hz）、`breathe = 0.86 + 0.14*sin(t*1.7)`；整机 `model` 只做 `y += pulse*1.4mm*amp`、`z += pulse*0.4mm*amp`，**不旋转**。活动喇叭组来自 `assets/radio3d.js` 顶部 `SPEAKER_MOTION`（gothic：speaker_cloth+grille_bars+rose_glass/spokes/rings/gems/hub/hub_gem 共 8 件 1.8%/不前推；golden：speaker_rings+speaker_dust 2.0%/1.8mm；seafoam：grille_center+grille_hub+hub_rings+hub_dot 2.0%/1.8mm；space：speaker_ring+speaker_bar+speaker_dust+speaker_dust_ring 2.0%/1.8mm；neon：speaker_outer_rings+speaker_recess+speaker_inner+speaker_neon_left/right+speaker_orb 共 6 件 2.0%/1.8mm；clear：speaker_cone_outer+speaker_ring+speaker_mid+speaker_mid_ring+speaker_inner+speaker_dust 2.0%/1.8mm；alu：speaker_cloth+weave_cross+weave_ribs 1.6%/不前推；prism：cone/orange/cream/brass/gold/coil/coil_ring/coil_rings/dust 共 9 件 2.0%/1.8mm）。`setupModel()` 按组合 `Box3` 中心算 `refs.speakerParts` 的 pivot，动画只缩放 mesh 的 X/Y（Z 不变）绕组合中心，位置补偿只用 `(pivot-basePos)*(1-scale)` 于 X/Y，**Z 轴绝不能加 `pivot.z*(1-scale)`**，只叠加 `pushAxis*pulse*motion.push*amp`（否则组件会往布面里退，space 右缘/中心圆会看着穿模）。`disposeModel()` 清空 `bodyBase/speakerParts/speakerMotion/vibe`。停播后包络归零、位置/缩放精确回到基准（scale=base、position=base）。`tick` 每帧还调 `syncPower()`，开关/切台自动开机时拨杆与信号柱立即响应。

## 电台、收藏与音效

- `RAW_STATIONS` 25 路：国内 11 路（`cnr1`、`beijing`、`shanghai`、`foshan`、`shenzhen` + 新增 `cnr-music`、`bj-music`、`sh-donggan101`、`sh-love103`、`gd-music`、`zj-music`），国际 14 路；`initialIndex` 仍为 2（上海经典音乐广播）。刻度盘 `FREQ_START=3.45`、`FREQ_END=11.85`，`FREQ_STEP=(FREQ_END-FREQ_START)/(RAW_STATIONS.length-1)`（当前 0.35）动态计算，加台只追加 `RAW_STATIONS`，勿改回固定步长；台数变化同步 README、`index.html` meta 与 `WEATHER_KEY` 版本（当前 `v3`）。
- 收藏：右上角 `#viewDock` 内 `#favToggle` + `#favPanel`（`#favList` / `#favEmpty` / `#favCurrent`），电台名旁 `#favCurrentMini` 只存在于隐藏 2D DOM（3D 中不可见，逻辑保留）；`localStorage` 键 `night-radio:favorites:v1` 存电台 `id` 数组（只保留已知 id、去重）。`showStation()` 调 `renderFavorites()` 刷新当前星标与列表高亮；桌面点收藏项保持面板打开快速连切，≤720px 选中/点外部/`Esc` 关闭并把焦点还给 `#favToggle`。`view-dock` z-index 60 高于 `#radio3d` 50，3D 下收藏面板可快速换台。
- 键盘：`html[data-view="3d"]` 常驻，`app.js` 的 document 全局 `←/→` 分支在 3D 下直接 return；统一由 `radio3d.js` 的 canvas keydown 与 document 兜底处理 `ArrowLeft/ArrowRight` → `NightRadio.stepStation(±1)`（canvas 已 `preventDefault`，document 层见 `defaultPrevented` 跳过，不重复；焦点不在 canvas 时兜底生效）；`↑/↓` 调俯仰，`Home`/`0` 复位，空格开关机；表单控件、`.skin-panel` 内不拦截。隐藏的 `#knob` 仍保留自己的 keydown 监听（`nudgeStation`、PageUp/PageDown/Home/End），仅合成事件/测试会触发。
- 拟物音效：`TactileSfx` 用独立 Web Audio 合成，不依赖外部音频文件。`master.gain = 1`，后接 `DynamicsCompressor`（threshold -9dB / knee 8 / ratio 4 / attack 2ms / release 120ms）软限幅防爆音；`trackKnob(position)` 在 `setVisualPosition()` 中按 0.019 归一化步进产生棘轮 tick（高频 click 3.1–3.9kHz + 中频 + 低频 body，只在 `ctx` 已 running 时发声，页面加载不会创建 AudioContext）；`jumpToStation()` 触发更重的 `detent()`；`enableSound()` / `disableSound()` 触发 `powerOn()` / `powerOff()`（拨杆弹片 click + 低频 thunk，开机 70ms 后叠加电源接通声；3D 电源同样走 `soundButton.click()`）；`window` capture 的 `pointerdown` / `keydown` 调 `sfx.unlock()` 创建/恢复 AudioContext。
- 开机延迟：`POWER_ON_DELAY = 150`。`enableSound()` 立即 `sfx.powerOn()` 并把 `audioState.on/loading = true`（UI 显示接入中、`is-playing` 为 false），150ms 后才 `noiseBed.enable()` + `loadStreamForStation(state.activeIndex)`；`disableSound()` 与 `loadStreamForStation()` 开头 `clearPowerOnTimer()`，延迟内关机/切台不会残留旧定时器；`powerOnTimer` 不会计入 15s 流超时。
- 播放动效：`renderAudioUI()` 仅在 `on && playing && !searching && !failed && !pausedForTune` 时给 `#console` 切 `is-playing`，这是 3D 弹动的唯一信号；原 2D CSS 动效（`.sound-ripple`、`.grille-bulge`、`.signal-meter`、`.onair-dot`）因 `.radio` 隐藏已不可见，规则保留但不再是用户可见动效。`prefers-reduced-motion` 由全局规则压掉动画（如需关 3D 弹动可在此判断）。

## 命令与验证

- 重建任一模型（以 `alu-2014` 为例）：

```powershell
npx -y sculta-3d eval --scene --strict --out models/alu-2014.glb --render models/alu-2014-preview.png --view iso --size 1024 models/alu-2014.sculta
node tools/pack-model.mjs alu-2014
```

- 8 套批量截图：`node work/shot-3d.mjs`（可跟 `seafoam prism` 指定），输出 `work/3d/<skin>.png`。
- 模型几何审计：`node work/audit-models.mjs`（`--dump` 可输出全部包围盒到 `work/audit-dump.txt`）。直接读 GLB：非凸出件超出机身 XZ 边界 ≤0.5mm；`knob↔dial`、`knob↔station_plate`、`knob↔POWER/SIGNAL`、`POWER↔SIGNAL` 均 ≥4mm；标签↔`station_plate` ≥3mm；`knob↔window` ≥1.5mm；标签不被面板遮挡且与开关/信号柱对中（LED 可在信号柱旁）。另按 `SPEAKER_MOTION`/`SPEAKER_GUARDS`/`SPEAKER_CIRCLE_PARTS` 对 8 套活动组做最大脉冲审计：不得越出各自 `speaker_frame`/`left_panel_edge` 的 X/Z 轮廓，活动组必须在喇叭结构件最前层（铭牌除外），投影重叠时不得穿到 `brand_plate`/`brand_back`/`brand_rivets`/`brand_rim` 等前置固定件前面，所有中心圆形部件（gothic 玫瑰窗 6 件、neon 双外圈+双盆底圆盘、space 环/条/帽/环、clear/prism/golden/seafoam 同心组件）必须全部在活动组中。当前安全余量 alu 1.4mm、gothic 4.9mm、neon 0.4mm、prism 2.8mm、其余 ≥25mm；前置件最小净空 alu 0.4mm、gothic 2.0mm。审计 `EXTERIOR` 白名单已覆盖合法外凸件：`^antenna_`、`^handle_`、`^feet($|_)`、`^foot_`、`^legs$`、`^spire_`、`^wheel_`、`^top_bar_`、`^top_vent`、`^top_bolt`、`^top_screw`；新增此类件须沿用这些前缀，否则会被误判越界。改任何 `.sculta`、增删喇叭件或调 `SPEAKER_MOTION` 后必须重跑并全绿。
- 3D 全量回归：`node work/check-3d.mjs`（**无 `?view` 参数默认进入 3D**；8 套桌面 1440×960 + 移动端 390×844：全屏布局、无 2D 切换入口且 `.radio` 隐藏、实时数据同步、电源开关、旋钮拖动、跟手旋转/无漂移/极角、侧面机身后方的旋钮/开关不可 hover/点击且状态不变、原生全屏、3D 中实时换肤；截图写 `work/3d/desktop-*|side-*|live-*|mobile-*`）。
- `file://` 回归：`node work/check-file.mjs`（可跟单个 skin），验证 8 套内嵌模型、字体与无网络失败，截图写 `work/3d/file-*.png`。
- 收藏 / 快捷键 / 音效 / 动效回归：`node work/check-favorites.mjs`（在默认 3D 下运行：25 路列表、`←/→` 换台、Web Audio 合成调用计数、开关机音效、收藏持久化/快速切换/移除/外点/`Esc`、**拖 3D 旋钮触发棘轮音效**、播放态 `is-playing`、390×844 3D 顶栏与收藏面板不溢出；截图写 `work/3d/fav-*.png`）。
- 播放 / 3D 弹动 / 3D 键位回归：`node work/check-playback.mjs`（开机立即切换状态但 m3u8 请求延迟 100–600ms、延迟内关机取消加载、软限幅节点创建、3D 首屏即聚焦、3D `←/→` 切台且 `view.az` 不变、失焦兜底；golden 走真实播放验证 `vibe>0.4`、`speakerScale` 幅度 0.008–0.04、`speakerZ` 必须非负且前移峰值 >0.8mm、`bodyY` 有位移；其余 7 套直接加 `#console.is-playing` 验证组件挂载数量 `2/8/4/4/6/6/3/9`、缩放/前推脉冲，以及 8 套停播后精确回位；`speakerZ` 由第一件实际 `pushAxis·(position-basePos)` 算出，gothic/alu 必须恒为 0，其余不得为负）。**此脚本不要与其它开 Chrome/SwiftShader 的回归并行跑**：CPU 抢占会把 150ms 定时器拖到 2s 以上，延迟断言假失败；单独跑实测约 40–50s（7 套逐页加载 + 停播等待）。
- 电台直播可用性：`node work/check-streams.mjs`（遍历 25 路，逐个开机等待 `is-live`，输出 `LIVE/FAIL` 与汇总）。
- 其它回归：`node work/check-skins.mjs`（皮肤面板交互 + 每次换肤后 3D 模型跟随加载）、`node work/check-input.mjs`（拖 3D 旋钮实时换台并吸附）、`node work/measure.mjs golden`（3D 下 320/360/390 宽度：铺满、无滚动溢出、旋钮/开关在视口内、顶栏不重叠）。
- 本地 5173：`python -m http.server 5173 --bind 127.0.0.1 --directory .`；入口 `http://127.0.0.1:5173/index.html?skin=prism`（默认就是 3D）。

## 已知坑

- Sculta 注释只能用 `#`，`//` 是整除运算符；被裁剪/相交的辅件（如 `_ray_clip`、`_weave_clip`）先 `rect2d` 建二维轮廓，再 `extrude2d`/`intersect`；`bevel` 过宽会被边界夹紧并 WARN。
- 模型部件命名是运行时契约：`knob_*` 全部可拾取，`knob_rose` 定指针轴心，`knob_pointer` 独立旋转，`switch_lever` 定位开关并做位移，`switch_plate/switch_well` 与 `knob_*` 共用拾取；`signal_bars`、`dial_glass`、`night_glass`、`station_plate`、`brand_plate` 缺一不可。
- 改模型尺寸后同步改 `MODELS[skin]`：`brandAspect/stationAspect` 与亮度/材质。几何基线（2026-12-30 审计修复）：neon 右下三条彩条必须左移到 `x=0.266/0.298/0.330`，否则超右边界约 4mm；clear 的 `POWER/SIGNAL` 文字下移到 `y=-0.0933`，否则被 `front_panel`（`y=-0.092..-0.085`）整块埋住；gothic `POWER/SIGNAL` 文字在 `x=0.154/0.194`、字高 `0.0058`，再宽会贴旋钮；seafoam 旋钮组整体下移到 `z=0.236`、space 到 `z=0.199`、prism 到 `z=0.080`，避免与刻度盘/观测窗挤压；alu `power_text x=0.2075` 且 `power_text/signal_text` 用 `ink` 材质。`golden` 的 `station_plate` 与 `night_bezel` 约 6mm 层叠是原设计。
- 刻度玻璃必须哑光丝印质感：`dial_glass` 用 `dialPbr [0.03, 0.62~0.66]`、`dialEnv 0.08~0.10`；seafoam 浅奶油刻度另压暗（`dialTint [0.04,0.04,0.035]`、`dialEmissive 0.95`、`dialPbr [0,0.96]`、`dialEnv 0.10`）。`metalness` 或 `dialEnv` 调高、`roughness` 调低都会让主光 + 室内环境贴图在刻度盘上打出大块高光带洗掉数字。`night_glass` 保持 `metalness 0.08 / roughness 0.36 / envMapIntensity 0.32` 的轻微玻璃感即可。
- 其它配色/版式细节：prism 电台条已缩小上移避开旋钮；alu 电台铭条为 0.238×0.028、`stationAspect 8.5`、深字 `#1e2124`、`stationPbr [0.38,0.42]`，再缩会看不清且与 POWER 视觉相撞；golden 铭条 `stationAspect 7.07`、`brandAspect 4.58`。
- 木纹 UV 盒式范围必须落在同一贴图周期（当前 `offset=(0.5,0.3)` 配 RepeatWrapping），否则侧面接缝；别改回镜像平铺。
- 相机不能退回固定距离公式；改模型凸出部件或 FOV 后确认 `FIT_POINTS` 由 GLB 顶点动态生成且覆盖旋钮/提手等最高最低点。地面阴影灯 `shadow.camera` 必须覆盖 ±1.15，否则阴影被视锥切出黑块。
- 旋钮拖动角度以「按下点距中心 >8px 时的角度」或首个有效移动角度为参考，避免按在圆心附近时 `atan2(0,0)` 跳变；`<6px` 移动忽略。`pointerRot = -(dialPos - 0.154) * 4.712`，供指针与调台同步。
- 3D 控件拾取不能只对 `knobTargets/switchTargets` 做 raycast：侧面/背面射线会直接穿过机身命中旋钮或开关。`refs.pickMeshes` 缓存当前模型全部 mesh，`pickControl()` 先 `model.updateMatrixWorld(true)` 再对整机 raycast，首个命中不是控件就返回 null；`disposeModel()` 要清空 `pickMeshes`。
- 拖 3D 旋钮松手、`←/→` 切台（自动开机）或对隐藏 `.station-pin` / `#stationJump` 的合成触发都可能自动开机；验收脚本测开关前要先把 `#soundButton[data-state]` 弄回 `off`，否则第一次点击其实是「关机」。
- 新增 6 路国内台后索引变化：`check-3d.mjs` 点 `.station-pin[8]`（现为上海 Love Radio 103.7）只依赖「换台前后有变化」，不要改回旧台名断言；`check-input.mjs` 已改为直接拖 3D 旋钮（不再用 `stationJump`）。国内源选型：上海三路（`shanghai` 94.7 / `sh-donggan101` 动感101 / `sh-love103` Love Radio 103.7）统一走阿基米德 `https://rs.ajmide.com/r_10|r_11|r_2/*.m3u8`（HTTPS + CORS `*`、HLS 分段约 5s、首包 150–390ms）；`satellitepull.cnr.cn` HLS（音乐之声 `wxyyzs` / 广东 `wxgdyyzs`，224k）、`brtv-radiolive.rbc.cn`（北京音乐 97.4，96k）、`ali-m-l.cztv.com`（浙江 968，128k）均实测稳定。**不要再加 `lhttp-hw.qtfm.cn` / `qingting.fm` 的慢速 MP3 台**（首字节 0.3–15s 抖动且常超时，旧 `shanghai` 的 qtfm 源已换掉）；`ls-hw.qtfm.cn` 的 HLS 无 CORS 响应头，hls.js 播不了。
- 收藏面板顶栏在 `≤380px` 隐藏「收藏」文字只留星标与计数，避免与左上皮肤按钮相撞；`fav-mini` 只在隐藏的 2D DOM 中，用户可见的是 3D 顶栏 `#favToggle` 与面板 `#favCurrent`。窄屏（≤720px）`.radio3d-hint` 隐藏最后的「←→切台」两项，避免与右下角「全屏/复位」按钮重叠。
- 模型数据较大（golden `.glb.js` 约 2.8MB，其余 1.0–1.6MB），现在页面加载即进入 3D 并加载当前皮肤 `.glb.js`，换肤只加载目标 `.glb.js`。`tools/pack-model.mjs` 默认名仍是 golden，打包其它 skin 必须显式传 `<name>`。
- 喇叭活动组只缩放 X/Y、不缩放 Z，因此位置补偿绝不能对 Z 加 `pivot.z*(1-scale)`；否则活动组会随缩放向后缩进 `speaker_cloth`，space 右侧环/条与中心圆会看起来穿进布面。`getState().speakerZ` 直接量测第一件的实际前推量（`pushAxis·(position-basePos)`），不要再改回只上报理论 `push` 或包含位置补偿的 `position.z`。
- CDN 实测（杭州）：npmmirror 100–400ms、CORS 回显 Origin（含 `null`，`file://` 可加载）；jsDelivr 主域/fastly 超时；BootCDN/Staticfile 约 5s，不要换回去。
- `file://` 下不要给本地字体加 `<link rel="preload" ... crossorigin>`：不透明 origin 会让 Chrome 报 `ERR_FAILED`；字体走 CSS `@font-face` 正常加载。
- `work/*.mjs` 用的 `tab.evaluate(fn, arg)` 只接收一个参数（`browser.mjs` 用 `JSON.stringify(arg)` 调用）；多值传对象。脚本 `finally` 里直接 `process.exit` 会吞异常，需先 `catch` 打印。`work/check-live.mjs` 等 `work/check-*.mjs` 是已跟踪脚本，别当临时文件名覆盖；临时脚本用完清掉并 `git status` 核对。

## 待办

- 可选：3D 场景接入雨夜冷光联动；镜头进入动画与更细的材质微调（不阻塞当前 8 套交付）。
- npm 自动发包（2FA/邮件验证码流程繁琐）暂缓，当前继续使用仓库内嵌 `assets/models/*.glb.js` 与本地静态部署。
