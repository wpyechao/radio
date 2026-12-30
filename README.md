# 全球深夜电台

一张页面就是一台摆在深夜里的短波收音机：19 路真实电台、当地月相与实时天气、短波噪点与雨夜氛围。8 套不同年代的整机皮肤从 1926 换到 2024——换的是结构、材质与部件造型，拧旋钮收台这件事始终不变。

直接打开 `index.html` 即可，也可放进任意静态站点根目录。无需构建。

## 操作

- 拖动右侧大旋钮，或聚焦后用方向键 / `Home` / `End` 换台。
- 桌面点刻度上的台标，手机用机身底部的电台选择器（含 5 路国内电台）。
- 拨动 `POWER` 开关开机；首次转台也会自动开机。
- 转到当地正在下雨的台，观测窗、指针、机身冷光会一起转蓝。
- 左上角年代按钮展开换肤面板：点选或方向键切换，`Esc` / 点外部收起，选择会记住。`?skin=gothic|golden|seafoam|space|neon|clear|alu|prism` 可直接打开指定皮肤；旧 `?model=` 别名仍兼容。
- 右上角始终有「3D 机身」按钮：打开**当前年代皮肤**对应的全屏 3D 机身，`?view=3d` 可直接打开当前皮肤。3D 里可拖空白处旋转（跟手无缓动）、拖动右侧旋钮实时调台并吸附电台、点电源开关或按空格开关机、滚轮 / 双指 / `+` `-` 缩放，右下角有「全屏 / 复位」，双击空白或按 `Home` / `0` 也可复位。3D 状态下换肤会实时替换成另一台年代整机，不会退出 3D。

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

19 路公开网络直播，覆盖 18 座城市，其中 5 路国内电台：

- CNR-1 中国之声（北京）
- 北京文艺广播（北京）
- 上海经典音乐广播 FM94.7（上海）
- 佛山电台真爱946（佛山）
- 深圳飞扬971（深圳）

其余 14 路覆盖雷克雅未克、伦敦、巴黎、拉各斯、开普敦、孟买、湘南、悉尼、奥克兰、檀香山、洛杉矶、纽约、圣保罗、布宜诺斯艾利斯。

## 数据与实现

- 天气：Open-Meteo 实时当前天气，19 城批量请求，结果在 `localStorage` 缓存 15 分钟；失败时沿用缓存。
- 月相：本地计算朔望月周期；南半球台站自动左右镜像月相。
- 当地时间：`Intl.DateTimeFormat` 按台站 IANA 时区实时刷新。
- 声音：MP3 / AAC 直连；HLS 台站由 npmmirror 上的 `hls.js@1.7.5`（`https://registry.npmmirror.com/hls.js/1.7.5/files/dist/hls.min.js`，Apache-2.0）接入；调台间隙播放 Web Audio 合成的短波静电与雨声。
- 界面：纯 HTML / CSS / Canvas，无框架、无构建；`styles.css` 为 1938 黄金年代基础机身，`skins.css` 承载换肤面板与其余 7 台整机；字体文件及 OFL 许可位于 `assets/fonts/`。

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

- 运行时：`assets/radio3d.js`（经典脚本，无构建），按当前 `html[data-skin]` 按需加载对应 `assets/models/<file>.glb.js`，按文件缓存；首次点 3D 才下载 three.js 与模型。`index.html` 的 importmap 指向 npmmirror 阿里云源 `https://registry.npmmirror.com/three/0.169.0/files/`。
- 视图与相机：`#radio3d` 以 `position: fixed; inset: 0; height: 100dvh` 覆盖整个视口，「全屏」按钮再调用原生 Fullscreen API；相机由 `orbitFit(az, pol)` 按当前模型的实际包围盒与顶点逐角度求最小安全距离（横向 / 纵向分别留 7% / 12% 边距），任意机型、角度和俯仰下整机始终完整入镜。极角限制 `[1.05, 1.5]`，缩放 `[0.68, 1.85]`，拖拽时 `az/pol` 同步写入当前值与目标值（跟手无滞后、无自动晃动）。
- 交互拾取：所有 `knob_*` 网格组成调频旋钮（`knob_pointer` 绕 `knob_rose` 中心旋转），`switch_plate / switch_well / switch_lever` 为电源开关；控件屏幕坐标由模型投影实时计算，不写死位置。旋钮按投影圆心计算角度增量，拖动时 `NightRadio.tunePreview()` 实时换台并转动指针，松手 `tuneCommit()` 吸附电台；开关、空格调用 `NightRadio.togglePower()`。
- 状态联动：`syncPower()` 以 `#soundButton[data-state="on"]` 为准（仅 `on` 才算开机，`error` 时开关回落），按每台模型配置同步拨杆位移、杆与信号柱的自发光。`window.Radio3D.getState()` 返回当前 `skin / targetSkin / model / leverX / signalEmissive / pointerRot / view` 等状态，`locate()` 返回当前旋钮、开关的屏幕坐标。
- 材质与主题：每台有独立灯光、刻度盘与铭牌配色、PBR 参数；运行时用程序化 Canvas 纹理补齐拉丝金属、黄铜包浆、微颗粒漆面、皮革压纹、织物经纬、纸纤锥盆和乌木木纹，并按部件名重置金属度 / 粗糙度 / 环境反射（`finishMaterials`），配合自建暗色摄影棚环境贴图（`makeStudioEnvironment`）让金属高光与塑料粗糙度更接近真实材质，不依赖外部贴图、`file://` 可用。胡桃木与织纹喇叭布覆盖仅用于 `golden`。8 台模型还补齐了实体的螺丝、乳钉、旋钮车纹、金属箍、铆钉、散热槽、走线与焊盘等硬件细节。刻度与指针跟随当前频率，观测窗读取城市、当地时间、天气与月相，换台时同步刷新。
- 刻度盘为低金属度、高粗糙度的哑光丝印材质（`dialPbr` / `dialEnv` 见 `MODELS`），避免主光与环境贴图在玻璃上形成高光带遮挡数字；夜景观测窗保留轻微玻璃光泽。
- 3D 内换肤：切换皮肤时释放旧几何 / 材质 / 纹理并加载当前皮肤对应模型，保持 3D 视角不退出；返回 2D 后恢复对应年代 2D 机身。
- 重新生成任意模型（示例为 `alu-2014`；其余替换 `<name>` 即可）：

```bash
npx -y sculta-3d eval --scene --strict --out models/alu-2014.glb --render models/alu-2014-preview.png --view iso --size 1024 models/alu-2014.sculta
node tools/pack-model.mjs alu-2014
```

- 模型几何审计：`node work/audit-models.mjs`，检查 8 台 GLB 的越界、旋钮/刻度盘/观测窗/铭牌/标签间距、标签遮挡与对位；改任何 `.sculta` 并重导出后必须全绿。
- 视觉回归：`node work/shot-3d.mjs` 输出 8 台 3D 截图到 `work/3d/<skin>.png`；`node work/check-3d.mjs`、`node work/check-file.mjs` 覆盖交互、全屏、`file://` 与移动端。

公开网络流由第三方提供，部分源站首字节较慢；若某路临时断流，电源开关会变为「重试」状态。
