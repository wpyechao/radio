# 全球深夜电台

一张页面就是一台摆在深夜里的短波收音机：27 路真实电台、20 座城市的本地地标天际线、当地月相与实时天气、短波噪点与雨夜氛围。页面直接呈现全屏 3D 机身，8 套不同年代的整机皮肤从 1926 换到 2024——换的是结构、材质与部件造型，拧旋钮收台这件事始终不变。

线上地址：<https://radio.impyc.cn/>。也可直接打开 `index.html`，或放进任意静态站点根目录（`assets/app.bundle.js` 已随仓库提交，静态部署无需再构建；改源文件后需 `npm install && npm run build`）。

## 操作

- 拖动机身右侧大旋钮换台；`←` / `→` 切电台（左减右增），`↑` / `↓` 调整俯仰，鼠标 / 单指拖动空白处旋转机身（跟手无缓动），滚轮 / 双指 / `+` `-` 缩放，双击空白或按 `Home` / `0` 复位视角，右下角有「全屏 / 复位」。
- 右上角「收藏」展开收藏面板，点「收藏当前」收藏当前台、点收藏项一键切换、`×` 取消，`Esc` / 点外部收起；收藏按电台 `id` 存 `localStorage`（`night-radio:favorites:v1`），刷新后保留。也可用 `?skin=…&station=…` 直接指定皮肤与电台。
- 右上角月亮按钮「睡眠」提供 30 / 60 / 90 分钟睡眠定时：选中后面板收起、按钮变为 `mm:ss` 倒计时；到点前最后 10 秒节目与底噪一起平滑渐弱，随后自动关机，并在提示行显示「睡眠定时已到 · 已自动关机」。手动关机或取消定时会立即停止倒计时并恢复原音量。
- 不需要 PWA/Service Worker 的 Media Session：正在收听时锁屏与系统通知栏会显示当前电台、城市/节目类型与专属封面（`assets/media-art.png`），并支持播放/暂停、上一台/下一台；熄屏后仍可用系统媒体控件切台。iPhone 上的锁屏上下台按钮取决于 Safari 版本。
- 点击 3D 机身电源开关或按空格开机；切台 / 拖旋钮松手也会自动开机。页面打开即显示当前皮肤的全屏 3D 机身，没有 2D 视图切换。
- 3D 控件有整机遮挡判定：只有视野里真正露出的旋钮与开关才能 hover / 点击，从侧面或背面看时机身挡住的控件不会响应，不会隔着机壳误触。
- 开关机与拧旋钮带有 Web Audio 合成的拟物音效：拨杆咔哒、棘轮走齿与到位吸附声（不依赖外部音频文件，增益对齐电台 BGM 并带软限幅）；开机先响拨杆声，约 150ms 后才接入并播放电台，延迟内关机不会漏出声音。电台真正播放时，3D 机身随节拍做很轻的上下弹动，8 套机身的可见喇叭组（含中心圆环、防尘帽、玫瑰窗、双霓虹外圈等圆形部件）都会整体做 1.6%–2.0% 的呼吸缩放并同步前移（gothic/alu 因铭牌紧贴只缩放、不前推，其余最多前推 1.8mm）；停播平滑回位（没有高频抖动、不穿模）。
- 转到当地正在下雨的台，观测窗、指针、机身冷光会一起转蓝。
- 切到不同城市的电台，背景里会叠化出当地地标建筑群（如北京天坛与央视总部、上海东方明珠与陆家嘴三件套、杭州雷峰塔与断桥、巴黎埃菲尔铁塔与凯旋门、纽约帝国大厦与克莱斯勒大厦等），并随昼夜与雨雪雾天气自动调色、加轮廓光与窗灯；桌面与手机竖屏分别构图。
- 左上角年代按钮展开换肤面板：点选或方向键切换，`Esc` / 点外部收起，选择会记住。`?skin=gothic|golden|seafoam|space|neon|clear|alu|prism` 可直接打开指定皮肤；旧 `?model=` 别名仍兼容。换肤会实时替换成另一台年代整机，不重建渲染器。

## 8 套年代整机

| skin | 年代 | 机身 |
| --- | --- | --- |
| `gothic` | 1926 黑檀教堂 | 1:1 哥特拱顶柜，乌木竖格栅嵌金玫瑰窗，银行绿刻度玻璃 |
| `golden` | 1938 黄金年代 | 原版 12:7 横卧胡桃木柜，黄铜、米色面板与琥珀刻度灯（默认） |
| `seafoam` | 1958 海沫提箱 | 16:9 海沫绿皮纹提箱，奶油放射格栅、镀铬提手与伸缩天线、番茄红指针 |
| `space` | 1968 银橙太空 | 2.08:1 银色金属舱，炭黑椭圆喇叭舱、国际橙轨道环、卫星天线与外撇细腿 |
| `neon` | 1984 霓虹收录机 | 1.66:1 炭黑 Boombox，双圆喇叭青粉霓虹环、彩条、铬提手与柠檬黄刻度 |
| `clear` | 1996 烟灰组合音响 | 1.95:1 烟灰半透亚克力，拉丝银面板、透出的锥盆、冰蓝荧光绿 LCD |
| `alu` | 2014 极简铝白 | 2.25:1 阳极铝一体机，雾白织物喇叭面、黑玻璃 OLED、细滚花银旋钮 |
| `prism` | 2024 透明机械 | 1.05:1 透明 PC 方机，黑 PCB、黄铜线圈与螺丝、橙色排线、点阵刻度与裸露单元 |

## 电台

27 路公开网络直播，覆盖 20 座城市，其中 13 路国内电台。按城市分组排序：国内城市按拼音序，海外按大洲（亚洲 → 欧洲 → 非洲 → 大洋洲 → 北美洲 → 南美洲）再按城市拼音序；同城电台相邻。

- CNR-1 中国之声（北京）
- 北京文艺广播（北京）
- CNR-3 音乐之声（北京）
- 北京音乐广播 FM97.4（北京）
- 佛山电台真爱946（佛山）
- 广东音乐之声（广州）
- 浙江之声 FM88（杭州）
- 浙江音乐调频 968（杭州）
- 浙江城市之声 FM107（杭州）
- 上海经典音乐广播 FM94.7（上海）
- 上海动感101 FM101.7（上海）
- 上海 Love Radio 103.7（上海）
- 深圳飞扬971（深圳）

其余 14 路覆盖雷克雅未克、伦敦、巴黎、拉各斯、开普敦、孟买、湘南、悉尼、奥克兰、檀香山、洛杉矶、纽约、圣保罗、布宜诺斯艾利斯。

以上 20 座城市各有一套当地地标矢量插画（`assets/landmarks.js`），与电台城市字段联动，切台时 0.55 秒交叉叠化，随机楼群仍作为远景衬底。

刻度盘 3–12 MHz 上 27 路电台从 `FREQ_START = 3.45` 等距排到 `FREQ_END = 11.85`，`FREQ_STEP` 按台数动态计算；再加台只需追加 `RAW_STATIONS`（新城市补进 `CITY_GROUP_ORDER`，不补则排末尾），无需手调步长。

## 数据与实现

- 天气：Open-Meteo 实时当前天气，27 路台站坐标批量请求，结果在 `localStorage` 缓存 15 分钟；失败时沿用缓存。缓存键由电台顺序、id 与坐标自动派生（FNV-1a 指纹），增删电台或调整顺序、坐标时自动失效。
- 月相：本地计算朔望月周期；南半球台站自动左右镜像月相。
- 当地时间：`Intl.DateTimeFormat` 按台站 IANA 时区实时刷新。
- 声音：MP3 / AAC 直连；HLS 台站由 npmmirror 上的 `hls.js@1.7.5`（`https://registry.npmmirror.com/hls.js/1.7.5/files/dist/hls.min.js`，Apache-2.0）接入；调台间隙播放 Web Audio 合成的短波静电与雨声；旋钮棘轮、到位声与开关机拨杆声同样由 Web Audio 实时合成。
- 界面：纯 HTML / CSS / Canvas / WebGL，无运行时框架；业务脚本由 esbuild 打包成经典 IIFE `assets/app.bundle.js`；`styles.css` / `skins.css` 中的 2D 机身 DOM 保留但永久隐藏，仅作为数据源与无障碍文本；用户可见界面是 3D 机身 + 顶栏皮肤/睡眠/收藏 + 全屏/复位。字体文件及 OFL 许可位于 `assets/fonts/`。
- 城市地标背景：`assets/stage.js` 的 `#stageSky` 在 `drawSkyline` 之上、`drawFog` 之下调用 `window.StageLandmarks.draw(ctx, city, style, view)`；配色由舞台当前昼夜/天气调色板统一注入，20 城全部手绘矢量，无外部图片。

## 3D 机身（8 套年代整机）

8 套皮肤每台都有一份独立的 Sculta 建模脚本与 3D 模型，全部走同一流程：`models/<name>.sculta`（米制，Z-up，正面 `-Y`）→ `npx -y sculta-3d eval --scene --strict` 导出 `models/<name>.glb` → `tools/pack-model.mjs` 生成 base64 内嵌的 `assets/models/<name>.glb.js`（同时可独立使用 `.glb`），因此 HTTP 与 `file://` 双击都能加载。

| skin | 3D 模型 | 说明 |
| --- | --- | --- |
| `gothic` | `gothic-1926` | 哥特拱顶柜，乌木竖格栅嵌金玫瑰窗，绿玻璃刻度 |
| `golden` | `golden-1938` | 胡桃木柜、黄铜、米色面板与琥珀刻度灯 |
| `seafoam` | `seafoam-1958` | 海沫提箱、奶油放射格栅、镀铬提手与伸缩天线 |
| `space` | `space-1968` | 银色金属舱、炭黑椭圆喇叭舱、橙轨道环、卫星天线与外撇腿 |
| `neon` | `neon-1984` | 炭黑收录机、双圆喇叭青粉霓虹环、铬提手与柠檬黄刻度 |
| `clear` | `clear-1996` | 烟灰半透亚克力、拉丝银面板、锥盆与冰蓝荧光绿 LCD |
| `alu` | `alu-2014` | 阳极铝一体机、雾白织物喇叭面、黑玻璃 OLED、滚花银旋钮 |
| `prism` | `prism-2024` | 透明 PC 方机、黑 PCB、黄铜线圈与螺丝、橙色排线与裸露单元 |

- 运行时：`assets/app.bundle.js` 是 esbuild 打包出的经典 IIFE（target es2017），由 `index.html` 以 `<script defer>` 加载，不再使用 importmap / ES module；页面加载后自动进入 3D，按当前 `html[data-skin]` 加载对应 `assets/models/<file>.glb.js`，按文件缓存；换肤只加载目标模型。Three.js 走 npmmirror 上 **0.160.0** 的 UMD `three.min.js`（最后一个提供 `three.min.js` 的版本），GLTFLoader 从 npm 的 `three@0.160.0` 打进 bundle 并复用 `window.THREE`；hls.js 走 CDN UMD。

- 视图与相机：`#radio3d` 以 `position: fixed; inset: 0; height: 100dvh` 覆盖整个视口，「全屏」按钮再调用原生 Fullscreen API；相机由 `orbitFit(az, pol)` 按当前模型的实际包围盒与顶点逐角度求最小安全距离（横向 / 纵向分别留 7% / 12% 边距），任意机型、角度和俯仰下整机始终完整入镜。极角限制 `[1.05, 1.5]`，缩放 `[0.68, 1.85]`，拖拽时 `az/pol` 同步写入当前值与目标值（跟手无滞后、无自动晃动）。
- 交互拾取：所有 `knob_*` 网格组成调频旋钮（`knob_pointer` 绕 `knob_rose` 中心旋转），`switch_plate / switch_well / switch_lever` 为电源开关；控件屏幕坐标由模型投影实时计算，不写死位置。拾取对当前模型全部 mesh 做射线检测，只认第一个命中且必须是开关/旋钮，因此侧面与背面被机身挡住时不会误触。旋钮按投影圆心计算角度增量，拖动时 `NightRadio.tunePreview()` 实时换台并转动指针，松手 `tuneCommit()` 吸附电台；开关、空格调用 `NightRadio.togglePower()`。
- 状态联动：`syncPower()` 以 `#soundButton[data-state="on"]` 为准（仅 `on` 才算开机，`error` 时开关回落），按每台模型配置同步拨杆位移、杆与信号柱的自发光；`tick` 每帧同步一次，开关与切台自动开机时拨杆、信号柱立即响应。`window.Radio3D.getState()` 返回当前 `skin / targetSkin / model / leverX / signalEmissive / pointerRot / vibe / speakerParts / speakerScale / speakerZ / bodyY / bodyZ / view` 等状态，`locate()` 返回当前旋钮、开关的屏幕坐标。
- 播放弹动：`advanceVibration(dt)` 读 `#console.is-playing` 做平滑淡入淡出；约 0.8 秒一次的柔和脉冲让整机上下轻弹约 1.4mm、前后约 0.4mm（无旋转）。每套皮肤按 `SPEAKER_MOTION` 把可见喇叭前脸与全部中心圆形部件一起成组呼吸：`gothic` 为格栅条+喇叭布+整座玫瑰窗（1.8%/不前推）、`golden` 为同心纹+防尘帽（2.0%/1.8mm）、`seafoam` 为中央格栅盘+轮毂+同心环+中心点（2.0%/1.8mm）、`space` 为轨道环+横杆+防尘帽+防尘帽银环（2.0%/1.8mm）、`neon` 为双外圈+双盆底圆盘+双霓虹环+内盘+中心球（2.0%/1.8mm）、`clear` 为锥盆组（2.0%/1.8mm）、`alu` 为喇叭布+编织压线（1.6%/不前推）、`prism` 为锥盆/多环/线圈/防尘帽（2.0%/1.8mm）。缩放只作用于 X/Y 并绕组合包围盒中心，Z 轴不做缩放补偿、只叠加真实前推；停播后平滑回到基准位置/缩放，组件在动画中不会越出喇叭舱、不会退进喇叭布或穿到铭牌前面。
- 材质与主题：每台有独立灯光、刻度盘与铭牌配色、PBR 参数；运行时用程序化 Canvas 纹理补齐拉丝金属、黄铜包浆、微颗粒漆面、皮革压纹、织物经纬、纸纤锥盆和乌木木纹，并按部件名重置金属度 / 粗糙度 / 环境反射（`finishMaterials`），配合自建暗色摄影棚环境贴图（`makeStudioEnvironment`）让金属高光与塑料粗糙度更接近真实材质，不依赖外部贴图、`file://` 可用。胡桃木与织纹喇叭布覆盖仅用于 `golden`。8 台模型还补齐了实体的螺丝、乳钉、旋钮车纹、金属箍、铆钉、散热槽、走线与焊盘等硬件细节。刻度与指针跟随当前频率，观测窗读取城市、当地时间、天气与月相，换台时同步刷新。
- 刻度盘为低金属度、高粗糙度的哑光丝印材质（`dialPbr` / `dialEnv` 见 `MODELS`），避免主光与环境贴图在玻璃上形成高光带遮挡数字；夜景观测窗保留轻微玻璃光泽。
- 换肤：切换皮肤时释放旧几何 / 材质 / 纹理并加载当前皮肤对应模型，保持当前 3D 视角与渲染器。
- 重新生成任意模型（示例为 `alu-2014`；其余替换 `<name>` 即可）：

```bash
npx -y sculta-3d eval --scene --strict --out models/alu-2014.glb --render models/alu-2014-preview.png --view iso --size 1024 models/alu-2014.sculta
node tools/pack-model.mjs alu-2014
```

- 模型几何审计：`node work/audit-models.mjs`，检查 8 台 GLB 的越界、旋钮/刻度盘/观测窗/铭牌/标签间距、标签遮挡与对位，以及每套 `SPEAKER_MOTION` 活动组在最大播放幅度下是否越出喇叭舱、是否穿到铭牌等前置固定件前面、中心圆形部件是否全部纳入活动组；改任何 `.sculta`、增删部件或调 `SPEAKER_MOTION` 后必须全绿。
- 回归：`node work/shot-3d.mjs` 输出 8 台 3D 截图到 `work/3d/<skin>.png`；`node work/check-3d.mjs`（默认即 3D、无 2D 入口、8 套桌面+移动端）、`node work/check-file.mjs`（`file://`）覆盖交互、全屏与移动端；`node work/check-landmarks.mjs` 覆盖 20 城地标注册、切城叠化中间态、20 城像素指纹差异与手机端构图；`node work/check-favorites.mjs` 覆盖收藏/换台键/音效/3D 旋钮棘轮；`node work/check-playback.mjs` 覆盖开机延迟、3D 左右键切台、金机实际播放弹动，以及其余 7 套喇叭组件的脉冲/停播回位；`node work/check-skins.mjs`、`node work/check-input.mjs`、`node work/measure.mjs golden` 分别覆盖皮肤面板与 3D 模型跟随、3D 旋钮拖拽、3D 移动端视口适配。

公开网络流由第三方提供，部分源站首字节较慢；若某路临时断流，电源开关会变为「重试」状态。

## 部署

线上运行于 ECS `fund-ecs` 的 `/var/www/radio`，由 Nginx `/etc/nginx/conf.d/radio.conf` 提供 `https://radio.impyc.cn` 静态服务（80 端口 301 到 HTTPS）；证书 `/etc/nginx/certs/radio-impyc.crt|.key` 由 acme.sh 的 `dns_ali` 自动续期。发布时只同步运行文件 `index.html`、`app.js`、`styles.css`、`skins.css` 与整个 `assets/`（含 `app.bundle.js`、`radio3d.js`、字体、`assets/models/*.glb.js`），无需上传 `models/`、`work/`、`tools/`、`node_modules/`；改源文件后先 `npm run build` 再提交/发布。

## 构建

```powershell
npm install
npm run build   # src/main.js → assets/app.bundle.js（esbuild，target es2017、minify）
npm run watch   # 可选：监听重建
```

- 业务源码位于 `app.js`、`assets/radio3d.js`、`assets/stage.js`、`assets/landmarks.js`；入口 `src/main.js`，`src/gltf-bridge.js` 暴露 `window.__RADIO_GLTFLoader`，`tools/build.mjs` 负责打包与 `three` → `window.THREE` 桥接。改源文件后必须重跑 `npm run build` 并提交 `assets/app.bundle.js`（`index.html` 只加载该 bundle，不再直接加载 `radio3d.js` 等源文件）。
