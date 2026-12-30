let THREE = null;
let GLTFLoader = null;
let RoomEnvironment = null;
let TARGET = null;
let FIT_POINTS = [];

const SERIF = '"Noto Serif SC", "Songti SC", "SimSun", serif';
const MONO = '"DM Mono", "Barlow Condensed", monospace';
const FOV = 28;
const FOV_TAN = Math.tan((FOV * Math.PI) / 360);
const HOME = { az: 0.36, pol: 1.3, zoom: 1 };
const POL_MIN = 1.05;
const POL_MAX = 1.5;
const ZOOM_MIN = 0.68;
const ZOOM_MAX = 1.85;
const FIT_MARGIN_X = 0.93;
const FIT_MARGIN_Y = 0.88;
const SKIN_FALLBACK = "golden";

// 播放时参与“喇叭呼吸”的可见前脸组件；scale 为最大 XY 缩放增量，push 为最大 +Z 前移（米）
// gothic / alu 前方紧贴铭牌与玫瑰窗，只做 XY 呼吸不前推，避免穿帮
const SPEAKER_MOTION = {
  gothic: { parts: ["speaker_cloth", "grille_bars", "rose_glass", "rose_spokes", "rose_rings", "rose_gems", "rose_hub", "rose_hub_gem"], scale: 0.018, push: 0 },
  golden: { parts: ["speaker_rings", "speaker_dust"], scale: 0.020, push: 0.0018 },
  seafoam: { parts: ["grille_center", "grille_hub", "hub_rings", "hub_dot"], scale: 0.020, push: 0.0018 },
  space: { parts: ["speaker_ring", "speaker_bar", "speaker_dust", "speaker_dust_ring"], scale: 0.020, push: 0.0018 },
  neon: { parts: ["speaker_outer_rings", "speaker_recess", "speaker_inner", "speaker_neon_left", "speaker_neon_right", "speaker_orb"], scale: 0.020, push: 0.0018 },
  clear: { parts: ["speaker_cone_outer", "speaker_ring", "speaker_mid", "speaker_mid_ring", "speaker_inner", "speaker_dust"], scale: 0.020, push: 0.0018 },
  alu: { parts: ["speaker_cloth", "weave_cross", "weave_ribs"], scale: 0.016, push: 0 },
  prism: { parts: ["speaker_cone", "speaker_orange_ring", "speaker_cream_ring", "speaker_brass_ring", "speaker_gold_disc", "speaker_coil_ring", "speaker_coil", "speaker_coil_rings", "speaker_dust"], scale: 0.020, push: 0.0018 }
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// ---------- 铭牌配色 ----------
const PLATE = {
  gothic: {
    stops: ["#2f5c49", "#1d4032", "#122b21", "#2a5443", "#0e221a"],
    lineLight: "rgba(240,220,160,0.10)", lineDark: "rgba(0,0,0,0.16)",
    sheenTop: "rgba(255,245,210,0.14)", sheenBottom: "rgba(0,0,0,0.36)",
    borderOuter: "rgba(208,174,108,0.85)", borderInner: "rgba(232,204,144,0.30)",
    borderW: 3, text: "#f2e0b4", textShadow: "rgba(0,0,0,0.55)"
  },
  golden: {
    stops: ["#f2dba7", "#cbaa70", "#b08b52", "#e2c48c", "#947041"],
    lineLight: "rgba(255,246,220,0.16)", lineDark: "rgba(58,34,12,0.13)",
    sheenTop: "rgba(255,250,230,0.24)", sheenBottom: "rgba(32,16,4,0.42)",
    borderOuter: "rgba(38,20,6,0.72)", borderInner: "rgba(255,246,220,0.36)",
    borderW: 5, text: "#1b0d05", textShadow: "rgba(255,236,194,0.42)"
  },
  seafoam: {
    stops: ["#f6f5ef", "#d5d9d4", "#eef0eb", "#b9c0bc", "#dfe3df"],
    lineLight: "rgba(255,255,255,0.30)", lineDark: "rgba(70,90,86,0.10)",
    sheenTop: "rgba(255,255,255,0.42)", sheenBottom: "rgba(50,65,62,0.28)",
    borderOuter: "rgba(60,82,76,0.62)", borderInner: "rgba(255,255,255,0.45)",
    borderW: 4, text: "#153a34", textShadow: "rgba(255,255,255,0.55)"
  },
  space: {
    stops: ["#f6f7f6", "#dfe3e3", "#f3f4f3", "#c3c9ca", "#e6e9e9"],
    lineLight: "rgba(255,255,255,0.35)", lineDark: "rgba(70,82,90,0.10)",
    sheenTop: "rgba(255,255,255,0.45)", sheenBottom: "rgba(40,50,58,0.30)",
    borderOuter: "rgba(90,102,110,0.55)", borderInner: "rgba(255,255,255,0.50)",
    borderW: 4, text: "#18222a", textShadow: "rgba(255,255,255,0.60)"
  },
  neonBrand: {
    stops: ["#0e1c20", "#071013", "#0b1619", "#050b0d", "#0a1316"],
    lineLight: "rgba(120,230,225,0.06)", lineDark: "rgba(0,0,0,0.22)",
    sheenTop: "rgba(160,245,240,0.08)", sheenBottom: "rgba(0,0,0,0.40)",
    borderOuter: null, borderInner: null, borderW: 0,
    text: "#d6fffb", textShadow: "rgba(40,220,215,0.55)",
    deco: { color: "rgba(70,235,228,0.9)", radius: 0.034, inset: 0.075 }
  },
  neonStation: {
    stops: ["#081416", "#0c1d20", "#071012", "#0a1719", "#050c0e"],
    lineLight: "rgba(120,230,225,0.05)", lineDark: "rgba(0,0,0,0.20)",
    sheenTop: "rgba(160,245,240,0.06)", sheenBottom: "rgba(0,0,0,0.35)",
    borderOuter: null, borderInner: null, borderW: 0,
    text: "#e2fffc", textShadow: "rgba(30,190,190,0.50)",
    deco: { color: "rgba(250,90,150,0.85)", radius: 0.030, inset: 0.055 }
  },
  clear: {
    stops: ["#f4f5f3", "#cfd3d1", "#e9ebe8", "#b2b7b8", "#dde0de"],
    lineLight: "rgba(255,255,255,0.30)", lineDark: "rgba(60,75,70,0.09)",
    sheenTop: "rgba(255,255,255,0.40)", sheenBottom: "rgba(45,60,56,0.28)",
    borderOuter: "rgba(80,96,92,0.55)", borderInner: "rgba(255,255,255,0.45)",
    borderW: 4, text: "#1e362c", textShadow: "rgba(255,255,255,0.45)"
  },
  alu: {
    stops: ["#f4f2ec", "#ddd9cf", "#efede6", "#c8c4b8", "#e6e2d9"],
    lineLight: "rgba(255,255,255,0.35)", lineDark: "rgba(110,104,88,0.10)",
    sheenTop: "rgba(255,255,250,0.45)", sheenBottom: "rgba(100,94,80,0.25)",
    borderOuter: "rgba(150,144,130,0.60)", borderInner: "rgba(255,255,255,0.50)",
    borderW: 3, text: "#1e2124", textShadow: "rgba(255,255,255,0.55)"
  },
  prismBrand: {
    stops: ["#ffa050", "#ff7026", "#f85a18", "#d8480c", "#ff8a3c"],
    lineLight: "rgba(255,230,200,0.22)", lineDark: "rgba(90,28,4,0.16)",
    sheenTop: "rgba(255,235,210,0.30)", sheenBottom: "rgba(80,24,2,0.36)",
    borderOuter: "rgba(80,26,4,0.72)", borderInner: "rgba(255,214,170,0.38)",
    borderW: 4, text: "#1c0b03", textShadow: "rgba(255,220,180,0.35)"
  },
  prismStation: {
    stops: ["#101815", "#0a100e", "#0d1412", "#070b0a", "#0c1311"],
    lineLight: "rgba(255,190,120,0.06)", lineDark: "rgba(0,0,0,0.20)",
    sheenTop: "rgba(255,200,140,0.06)", sheenBottom: "rgba(0,0,0,0.34)",
    borderOuter: null, borderInner: null, borderW: 0,
    text: "#f4ead8", textShadow: "rgba(255,120,40,0.45)",
    deco: { color: "rgba(255,120,40,0.9)", radius: 0.030, inset: 0.055 }
  }
};

const MODELS = {
  gothic: {
    skin: "gothic", file: "gothic-1926", global: "__RADIO_GLB_GOTHIC_1926__",
    label: "1926 黑檀教堂", loading: "正在装配 1926 黑檀教堂…",
    leverTravel: 0.005, leverOn: 0.62, leverOff: 0.10, signalOn: 1.05, signalOff: 0.16,
    brandAspect: 5.29, stationAspect: 5.17,
    brand: PLATE.gothic, station: PLATE.gothic,
    brandPbr: [0.45, 0.42], stationPbr: [0.45, 0.42],
    dialTint: [0.30, 0.36, 0.32], dialEmissive: 0.80, dialPbr: [0.03, 0.62], dialEnv: 0.10,
    glow: { color: 0x7fdcae, intensity: 0.42 },
    lights: { key: 0xffe4c8, keyI: 2.20, fill: 0xa9c1e6, fillI: 0.34, rim: 0xffb066, rimI: 1.15, hemiSky: 0xffe2bf, hemiGround: 0x140c07, hemiI: 0.55 },
    dial: {
      bg: ["#2a5c46", "#173d2e", "#0b2118"],
      glow: ["rgba(150,225,170,0.26)", "rgba(90,180,130,0.08)", "rgba(60,140,100,0)"],
      glowAt: [640, 40, 520],
      label: "rgba(214,226,178,0.62)", line: "rgba(212,222,170,0.34)",
      tickMajor: "rgba(250,240,198,0.92)", tickMid: "rgba(226,226,172,0.64)", tickMinor: "rgba(206,212,158,0.42)",
      number: "#f6e8b2",
      pinDot: "rgba(244,220,156,0.85)", pinText: "rgba(218,214,166,0.72)",
      needle: "#f4d892", needleGlow: "rgba(230,180,80,0.90)", needleTip: "#fcebc0",
      freq: "#ffe8ac", freqGlow: "rgba(226,170,70,0.80)",
      unit: "rgba(214,204,156,0.68)",
      sheenTop: "rgba(230,255,235,0.10)", shadeBottom: "rgba(0,0,0,0.34)",
      border: "rgba(0,0,0,0.55)", titleLeft: "SHORTWAVE", titleRight: "WORLD SERVICE"
    }
  },
  golden: {
    skin: "golden", file: "golden-1938", global: "__RADIO_GLB_GOLDEN_1938__",
    label: "1938 黄金年代", loading: "正在装配 1938 胡桃木柜…",
    wood: true,
    leverTravel: 0.0065, leverEmissive: [1, 0.56, 0.22], leverOn: 0.55, leverOff: 0,
    signalOn: 1.10, signalOff: 0.16,
    brandAspect: 4.58, stationAspect: 7.07,
    brand: PLATE.golden, station: PLATE.golden,
    brandPbr: [0.82, 0.30], stationPbr: [0.72, 0.34],
    dialTint: [0.24, 0.22, 0.20], dialEmissive: 0.86, dialPbr: [0.03, 0.64], dialEnv: 0.10,
    glow: { color: 0xffb266, intensity: 0.55 },
    lights: { key: 0xffd7aa, keyI: 2.25, fill: 0xa9c1e6, fillI: 0.36, rim: 0xffa45c, rimI: 1.25, hemiSky: 0xffe2bf, hemiGround: 0x140c07, hemiI: 0.55 },
    dial: {
      bg: ["#463320", "#2e2013", "#1b1109"],
      glow: ["rgba(255,196,112,0.30)", "rgba(255,170,80,0.10)", "rgba(255,170,80,0)"],
      glowAt: [820, -30, 560],
      label: "rgba(238,207,152,0.60)", line: "rgba(238,205,148,0.34)",
      tickMajor: "rgba(248,218,164,0.90)", tickMid: "rgba(242,206,148,0.62)", tickMinor: "rgba(236,198,136,0.42)",
      number: "#f3d6a0",
      pinDot: "rgba(255,214,148,0.85)", pinText: "rgba(242,214,168,0.78)",
      needle: "#ffc470", needleGlow: "rgba(255,176,72,0.95)", needleTip: "#ffdda2",
      freq: "#ffcf82", freqGlow: "rgba(255,146,46,0.85)",
      unit: "rgba(240,205,148,0.72)",
      sheenTop: "rgba(255,246,224,0.09)", shadeBottom: "rgba(0,0,0,0.30)",
      border: "rgba(0,0,0,0.50)", titleLeft: "SHORTWAVE", titleRight: "WORLD SERVICE"
    }
  },
  seafoam: {
    skin: "seafoam", file: "seafoam-1958", global: "__RADIO_GLB_SEAFOAM_1958__",
    label: "1958 海沫提箱", loading: "正在装配 1958 海沫提箱…",
    leverTravel: 0.010, leverOn: 0.70, leverOff: 0.16, signalOn: 1.05, signalOff: 0.16,
    brandAspect: 5.00, stationAspect: 5.72,
    brand: PLATE.seafoam, station: PLATE.seafoam,
    brandPbr: [0.75, 0.30], stationPbr: [0.30, 0.50],
    dialTint: [0.04, 0.04, 0.035], dialEmissive: 0.95, dialPbr: [0.0, 0.96], dialEnv: 0.10,
    glow: { color: 0xfff0d2, intensity: 0.18 },
    lights: { key: 0xfff1de, keyI: 2.35, fill: 0xb4d2e8, fillI: 0.40, rim: 0xffd2a6, rimI: 1.05, hemiSky: 0xfff3e0, hemiGround: 0x10161a, hemiI: 0.60 },
    dial: {
      bg: ["#e7dcc3", "#d4c6a7", "#bcaa87"],
      glow: ["rgba(255,248,230,0.22)", "rgba(255,244,220,0.08)", "rgba(255,240,210,0)"],
      glowAt: [760, 10, 520],
      label: "rgba(26,72,64,0.74)", line: "rgba(28,78,70,0.44)",
      tickMajor: "rgba(18,66,58,0.95)", tickMid: "rgba(24,76,68,0.72)", tickMinor: "rgba(30,84,76,0.52)",
      number: "#12463e",
      pinDot: "rgba(196,70,44,0.88)", pinText: "rgba(30,78,70,0.80)",
      needle: "#cf3f22", needleGlow: "rgba(207,63,34,0.42)", needleTip: "#b8341c",
      freq: "#154b42", freqGlow: "rgba(20,70,60,0.16)",
      unit: "rgba(26,74,66,0.78)",
      sheenTop: "rgba(255,255,250,0.14)", shadeBottom: "rgba(90,70,40,0.16)",
      border: "rgba(90,74,48,0.46)", titleLeft: "SHORTWAVE", titleRight: "WORLD SERVICE"
    }
  },
  space: {
    skin: "space", file: "space-1968", global: "__RADIO_GLB_SPACE_1968__",
    label: "1968 银橙太空", loading: "正在装配 1968 银橙太空舱…",
    leverTravel: 0.008, leverOn: 0.72, leverOff: 0.14, signalOn: 1.05, signalOff: 0.15,
    brandAspect: 5.77, stationAspect: 9.83,
    brand: PLATE.space, station: PLATE.space,
    brandPbr: [0.60, 0.30], stationPbr: [0.65, 0.34],
    dialTint: [0.35, 0.38, 0.40], dialEmissive: 0.92, dialPbr: [0.03, 0.62], dialEnv: 0.10,
    glow: { color: 0x7fd4ff, intensity: 0.45 },
    lights: { key: 0xfff3e8, keyI: 2.35, fill: 0xa9d4ff, fillI: 0.50, rim: 0xff8a3c, rimI: 1.15, hemiSky: 0xe8f1ff, hemiGround: 0x0a0e14, hemiI: 0.60 },
    dial: {
      bg: ["#1a3542", "#0e1f2b", "#060d15"],
      glow: ["rgba(90,190,230,0.20)", "rgba(60,150,200,0.07)", "rgba(40,120,180,0)"],
      glowAt: [700, 10, 520],
      label: "rgba(150,206,222,0.60)", line: "rgba(160,214,230,0.32)",
      tickMajor: "rgba(214,240,248,0.90)", tickMid: "rgba(170,216,230,0.62)", tickMinor: "rgba(130,184,204,0.42)",
      number: "#d8f3fb",
      pinDot: "rgba(255,150,70,0.90)", pinText: "rgba(170,210,222,0.72)",
      needle: "#ff7a24", needleGlow: "rgba(255,110,20,0.85)", needleTip: "#ffc08a",
      freq: "#e8fbff", freqGlow: "rgba(90,200,240,0.55)",
      unit: "rgba(150,200,216,0.70)",
      sheenTop: "rgba(200,240,255,0.08)", shadeBottom: "rgba(0,0,0,0.34)",
      border: "rgba(0,0,0,0.55)", titleLeft: "SHORTWAVE", titleRight: "WORLD SERVICE", scan: 0.05
    }
  },
  neon: {
    skin: "neon", file: "neon-1984", global: "__RADIO_GLB_NEON_1984__",
    label: "1984 霓虹收录机", loading: "正在装配 1984 霓虹收录机…",
    leverTravel: 0.010, leverOn: 0.78, leverOff: 0.16, signalOn: 1.05, signalOff: 0.15,
    brandAspect: 5.62, stationAspect: 7.13,
    brand: PLATE.neonBrand, station: PLATE.neonStation,
    brandPbr: [0.45, 0.35], stationPbr: [0.40, 0.38],
    dialTint: [0.30, 0.34, 0.36], dialEmissive: 0.92, dialPbr: [0.03, 0.62], dialEnv: 0.10,
    glow: { color: 0x3fe0dc, intensity: 0.50 },
    lights: { key: 0xfff0e2, keyI: 2.15, fill: 0x5ad8e8, fillI: 0.42, rim: 0xff4fa0, rimI: 0.95, hemiSky: 0xdfe9f2, hemiGround: 0x08080c, hemiI: 0.50 },
    dial: {
      bg: ["#0d2229", "#071319", "#02080b"],
      glow: ["rgba(40,240,225,0.18)", "rgba(30,170,170,0.06)", "rgba(20,120,130,0)"],
      glowAt: [740, 20, 520],
      label: "rgba(110,220,220,0.62)", line: "rgba(70,210,210,0.32)",
      tickMajor: "rgba(120,246,238,0.95)", tickMid: "rgba(90,210,210,0.62)", tickMinor: "rgba(70,170,175,0.42)",
      number: "#c8fff8",
      pinDot: "rgba(250,90,150,0.85)", pinText: "rgba(140,220,220,0.70)",
      needle: "#ff3d86", needleGlow: "rgba(255,60,130,0.90)", needleTip: "#ff9fc4",
      freq: "#d8fffb", freqGlow: "rgba(60,230,220,0.65)",
      unit: "rgba(110,200,204,0.72)",
      sheenTop: "rgba(180,250,245,0.06)", shadeBottom: "rgba(0,0,0,0.36)",
      border: "rgba(0,0,0,0.60)", titleLeft: "SHORTWAVE", titleRight: "WORLD SERVICE", scan: 0.08
    }
  },
  clear: {
    skin: "clear", file: "clear-1996", global: "__RADIO_GLB_CLEAR_1996__",
    label: "1996 烟灰组合音响", loading: "正在装配 1996 烟灰组合音响…",
    leverTravel: 0.010, leverOn: 0.66, leverOff: 0.12, signalOn: 1.05, signalOff: 0.14,
    brandAspect: 6.84, stationAspect: 8.56,
    brand: PLATE.clear, station: PLATE.clear,
    brandPbr: [0.78, 0.28], stationPbr: [0.65, 0.34],
    dialTint: [0.36, 0.40, 0.38], dialEmissive: 0.96, dialPbr: [0.03, 0.62], dialEnv: 0.10,
    glow: { color: 0x8cff70, intensity: 0.42 },
    lights: { key: 0xfff4ec, keyI: 2.35, fill: 0xb9e0d6, fillI: 0.42, rim: 0x8fe0b0, rimI: 0.90, hemiSky: 0xeef4f0, hemiGround: 0x080c0a, hemiI: 0.58 },
    dial: {
      bg: ["#12241a", "#0a1610", "#040a07"],
      glow: ["rgba(120,255,120,0.20)", "rgba(80,220,90,0.06)", "rgba(50,160,60,0)"],
      glowAt: [700, 10, 520],
      label: "rgba(150,230,150,0.60)", line: "rgba(100,220,120,0.30)",
      tickMajor: "rgba(150,255,132,0.92)", tickMid: "rgba(110,230,110,0.62)", tickMinor: "rgba(80,180,90,0.42)",
      number: "#a8ff90",
      pinDot: "rgba(180,255,150,0.85)", pinText: "rgba(140,220,140,0.72)",
      needle: "#9dff6a", needleGlow: "rgba(120,255,90,0.90)", needleTip: "#d2ffb8",
      freq: "#b4ff92", freqGlow: "rgba(110,255,80,0.65)",
      unit: "rgba(130,210,130,0.72)",
      sheenTop: "rgba(210,255,220,0.07)", shadeBottom: "rgba(0,0,0,0.36)",
      border: "rgba(0,0,0,0.58)", titleLeft: "SHORTWAVE", titleRight: "WORLD SERVICE", scan: 0.10
    }
  },
  alu: {
    skin: "alu", file: "alu-2014", global: "__RADIO_GLB_ALU_2014__",
    label: "2014 极简铝白", loading: "正在装配 2014 极简铝白…",
    leverTravel: 0.008, leverOn: 0.34, leverOff: 0.04, signalOn: 1.05, signalOff: 0.16,
    brandAspect: 6.59, stationAspect: 8.5,
    brand: PLATE.alu, station: PLATE.alu,
    brandPbr: [0.30, 0.46], stationPbr: [0.38, 0.42],
    dialTint: [0.30, 0.30, 0.30], dialEmissive: 0.95, dialPbr: [0.03, 0.66], dialEnv: 0.08,
    glow: { color: 0xffe6c8, intensity: 0.25 },
    lights: { key: 0xfff7ec, keyI: 2.40, fill: 0xdbe6ff, fillI: 0.50, rim: 0xffc8a0, rimI: 0.95, hemiSky: 0xf5f1e8, hemiGround: 0x0e0d0b, hemiI: 0.62 },
    dial: {
      bg: ["#1b1d20", "#0e1012", "#050607"],
      glow: ["rgba(255,150,80,0.12)", "rgba(255,140,70,0.04)", "rgba(255,130,60,0)"],
      glowAt: [720, 14, 460],
      label: "rgba(206,206,202,0.55)", line: "rgba(220,220,215,0.30)",
      tickMajor: "rgba(248,246,240,0.95)", tickMid: "rgba(220,218,212,0.62)", tickMinor: "rgba(170,168,164,0.40)",
      number: "#f6f4ee",
      pinDot: "rgba(255,150,70,0.90)", pinText: "rgba(200,200,195,0.68)",
      needle: "#ff8a3d", needleGlow: "rgba(255,120,50,0.80)", needleTip: "#ffc39a",
      freq: "#fbfaf6", freqGlow: "rgba(255,255,255,0.28)",
      unit: "rgba(190,188,182,0.72)",
      sheenTop: "rgba(255,255,255,0.07)", shadeBottom: "rgba(0,0,0,0.30)",
      border: "rgba(0,0,0,0.60)", titleLeft: "SHORTWAVE", titleRight: "WORLD SERVICE"
    }
  },
  prism: {
    skin: "prism", file: "prism-2024", global: "__RADIO_GLB_PRISM_2024__",
    label: "2024 透明机械", loading: "正在装配 2024 透明机械…",
    leverTravel: 0.008, leverOn: 0.78, leverOff: 0.16, signalOn: 1.05, signalOff: 0.15,
    brandAspect: 5.18, stationAspect: 12.33,
    brand: PLATE.prismBrand, station: PLATE.prismStation,
    brandPbr: [0.35, 0.36], stationPbr: [0.40, 0.40],
    dialTint: [0.33, 0.32, 0.30], dialEmissive: 0.92, dialPbr: [0.03, 0.64], dialEnv: 0.10,
    glow: { color: 0xff9a4a, intensity: 0.45 },
    lights: { key: 0xfff0e0, keyI: 2.25, fill: 0x9fd0ff, fillI: 0.48, rim: 0xff7a30, rimI: 1.20, hemiSky: 0xe6f1f5, hemiGround: 0x07090b, hemiI: 0.56 },
    dial: {
      bg: ["#1b211d", "#0e1310", "#050807"],
      glow: ["rgba(255,120,30,0.12)", "rgba(255,110,30,0.05)", "rgba(255,100,20,0)"],
      glowAt: [720, 12, 480],
      label: "rgba(170,200,180,0.50)", line: "rgba(170,190,170,0.28)",
      tickMajor: "rgba(255,214,160,0.90)", tickMid: "rgba(200,190,160,0.60)", tickMinor: "rgba(140,150,130,0.42)",
      number: "#ffd9a0",
      pinDot: "rgba(255,120,40,0.90)", pinText: "rgba(170,190,170,0.66)",
      needle: "#ff6a1f", needleGlow: "rgba(255,100,20,0.85)", needleTip: "#ffc196",
      freq: "#ffe7c4", freqGlow: "rgba(255,130,40,0.55)",
      unit: "rgba(190,180,150,0.72)",
      sheenTop: "rgba(255,230,200,0.06)", shadeBottom: "rgba(0,0,0,0.34)",
      border: "rgba(0,0,0,0.58)", titleLeft: "SHORTWAVE", titleRight: "WORLD SERVICE", matrix: 0.055
    }
  }
};

const modelScripts = new Map();

async function loadThree() {
  const [three, loader, environment] = await Promise.all([
    import("three"),
    import("three/addons/loaders/GLTFLoader.js"),
    import("three/addons/environments/RoomEnvironment.js")
  ]);
  THREE = three;
  GLTFLoader = loader.GLTFLoader;
  RoomEnvironment = environment.RoomEnvironment;
}

function loadModelData(cfg) {
  if (typeof window[cfg.global] === "string") return Promise.resolve(window[cfg.global]);
  if (modelScripts.has(cfg.file)) return modelScripts.get(cfg.file);
  const pending = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `assets/models/${cfg.file}.glb.js`;
    script.dataset.radio3dModel = cfg.file;
    script.onload = () => {
      if (typeof window[cfg.global] === "string") resolve(window[cfg.global]);
      else reject(new Error(`${cfg.label}模型数据为空`));
    };
    script.onerror = () => {
      script.remove();
      reject(new Error(`${cfg.label}模型数据加载失败`));
    };
    document.head.appendChild(script);
  });
  pending.catch(() => modelScripts.delete(cfg.file));
  modelScripts.set(cfg.file, pending);
  return pending;
}

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function trackedText(ctx, text, x, y, tracking = 0, align = "left") {
  const chars = Array.from(text);
  let width = 0;
  for (const char of chars) width += ctx.measureText(char).width;
  width += tracking * Math.max(0, chars.length - 1);
  let cursor = align === "center" ? x - width / 2 : align === "right" ? x - width : x;
  const previous = ctx.textAlign;
  ctx.textAlign = "left";
  for (const char of chars) {
    ctx.fillText(char, cursor, y);
    cursor += ctx.measureText(char).width + tracking;
  }
  ctx.textAlign = previous;
  return width;
}

function fitText(ctx, text, maxWidth, startSize, weight, family) {
  let size = startSize;
  while (size > 10) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 1;
  }
  return size;
}

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function makeWoodCanvas() {
  const canvas = makeCanvas(1024, 512);
  const g = canvas.getContext("2d");
  const random = seeded(1938);
  const base = g.createLinearGradient(0, 0, 1024, 420);
  base.addColorStop(0, "#3b2113");
  base.addColorStop(0.3, "#4a2a17");
  base.addColorStop(0.55, "#3d2112");
  base.addColorStop(0.78, "#4d2c18");
  base.addColorStop(1, "#331b0e");
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 20; i += 1) {
    const y = random() * 512;
    const h = 18 + random() * 78;
    const dark = random() > 0.5;
    const band = g.createLinearGradient(0, y, 0, y + h);
    band.addColorStop(0, "rgba(0,0,0,0)");
    band.addColorStop(0.5, dark ? "rgba(16,7,3,0.11)" : "rgba(128,72,38,0.08)");
    band.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = band;
    g.fillRect(0, y, 1024, h);
  }

  for (let i = 0; i < 260; i += 1) {
    const y = random() * 512;
    const thickness = 0.6 + random() * 2.4;
    const light = random() > 0.48;
    const alpha = 0.025 + random() * 0.10;
    g.strokeStyle = light ? `rgba(158, 98, 54, ${alpha})` : `rgba(18, 8, 3, ${alpha})`;
    g.lineWidth = thickness;
    g.beginPath();
    const freq = 0.006 + random() * 0.01;
    const phase = random() * 6.2;
    const amp = 1.4 + random() * 3.8;
    for (let x = -16; x <= 1040; x += 24) {
      const y2 = y + Math.sin(x * freq + phase) * amp + Math.sin(x * 0.019 + i * 0.4) * 0.9;
      if (x === -16) g.moveTo(x, y2);
      else g.lineTo(x, y2);
    }
    g.stroke();
  }

  for (let i = 0; i < 2200; i += 1) {
    const x = random() * 1024;
    const y = random() * 512;
    const length = 4 + random() * 22;
    g.strokeStyle = random() > 0.45 ? "rgba(14, 6, 2, 0.15)" : "rgba(170, 110, 60, 0.08)";
    g.lineWidth = 0.5 + random() * 0.7;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + length, y + (random() - 0.5) * 1.2);
    g.stroke();
  }

  for (const [cx, cy, rx, ry] of [[255, 150, 36, 16], [742, 330, 44, 19]]) {
    for (let ring = 0; ring < 5; ring += 1) {
      g.strokeStyle = `rgba(20, 8, 3, ${0.13 - ring * 0.02})`;
      g.lineWidth = 1.4;
      g.beginPath();
      g.ellipse(cx, cy, rx + ring * 9, ry + ring * 4, -0.03, 0, Math.PI * 2);
      g.stroke();
    }
    const knot = g.createRadialGradient(cx, cy, 1, cx, cy, rx);
    knot.addColorStop(0, "rgba(20, 8, 3, 0.42)");
    knot.addColorStop(1, "rgba(20, 8, 3, 0)");
    g.fillStyle = knot;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, -0.03, 0, Math.PI * 2);
    g.fill();
  }

  const sheen = g.createLinearGradient(0, 0, 0, 512);
  sheen.addColorStop(0, "rgba(255, 212, 160, 0.05)");
  sheen.addColorStop(0.45, "rgba(255, 212, 160, 0)");
  sheen.addColorStop(1, "rgba(0, 0, 0, 0.20)");
  g.fillStyle = sheen;
  g.fillRect(0, 0, 1024, 512);
  return canvas;
}

function makeClothCanvas() {
  const canvas = makeCanvas(256, 256);
  const g = canvas.getContext("2d");
  const random = seeded(1958);
  g.fillStyle = "#4a392a";
  g.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 8) {
    g.fillStyle = "rgba(22, 15, 10, 0.46)";
    g.fillRect(x, 0, 2.4, 256);
    g.fillStyle = "rgba(150, 122, 90, 0.2)";
    g.fillRect(x + 3, 0, 1.4, 256);
  }
  for (let y = 0; y < 256; y += 8) {
    for (let x = 0; x < 256; x += 8) {
      const over = ((x + y) / 8) % 2 === 0;
      g.fillStyle = over ? "rgba(132, 105, 76, 0.3)" : "rgba(18, 12, 8, 0.34)";
      g.fillRect(x, y, 8, 2.6);
      g.fillStyle = over ? "rgba(200, 168, 124, 0.08)" : "rgba(200, 168, 124, 0.03)";
      g.fillRect(x, y + 3, 8, 1.2);
    }
  }
  for (let i = 0; i < 1400; i += 1) {
    const v = random();
    g.fillStyle = v > 0.5 ? "rgba(255, 225, 180, 0.045)" : "rgba(0, 0, 0, 0.09)";
    g.fillRect(random() * 256, random() * 256, 1 + random() * 1.6, 1 + random() * 1.6);
  }
  return canvas;
}

function makeDialCanvas() {
  return makeCanvas(1024, 196);
}

function drawDial(g, live, t) {
  const W = 1024;
  const H = 196;
  g.clearRect(0, 0, W, H);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, t.bg[0]);
  bg.addColorStop(0.46, t.bg[1]);
  bg.addColorStop(1, t.bg[2]);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  const [gx, gy, gr] = t.glowAt || [820, -30, 560];
  const glow = g.createRadialGradient(gx, gy, 10, gx, gy, gr);
  glow.addColorStop(0, t.glow[0]);
  glow.addColorStop(0.5, t.glow[1]);
  glow.addColorStop(1, t.glow[2]);
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  const grainSeed = seeded(1938);
  for (let i = 0; i < 90; i += 1) {
    const gy = grainSeed() * H;
    g.strokeStyle = grainSeed() > 0.5 ? "rgba(255,255,255,0.022)" : "rgba(0,0,0,0.03)";
    g.lineWidth = 0.8 + grainSeed() * 1.6;
    g.beginPath();
    g.moveTo(0, gy);
    g.lineTo(W, gy + (grainSeed() - 0.5) * 1.6);
    g.stroke();
  }

  if (t.matrix) {
    g.fillStyle = `rgba(255, 190, 120, ${t.matrix})`;
    for (let y = 12; y < H - 8; y += 4) {
      for (let x = 24; x < W - 14; x += 4) g.fillRect(x, y, 1.4, 1.4);
    }
  }
  if (t.scan) {
    g.fillStyle = `rgba(0, 0, 0, ${t.scan})`;
    for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.6);
  }

  g.textBaseline = "alphabetic";
  g.font = `500 14px ${MONO}`;
  g.fillStyle = t.label;
  trackedText(g, t.titleLeft || "SHORTWAVE", 36, 25, 2.6);
  trackedText(g, t.titleRight || "WORLD SERVICE", 990, 25, 2.6, "right");

  const x0 = 36;
  const x1 = 790;
  const lineY = 122;
  g.strokeStyle = t.line;
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(x0, lineY);
  g.lineTo(x1, lineY);
  g.stroke();

  for (let i = 0; i <= 90; i += 1) {
    const freq = 3 + i * 0.1;
    const x = x0 + (i / 90) * (x1 - x0);
    const major = i % 10 === 0;
    const mid = i % 5 === 0;
    g.strokeStyle = major ? t.tickMajor : mid ? t.tickMid : t.tickMinor;
    g.lineWidth = major ? 2.2 : mid ? 1.6 : 1.1;
    g.beginPath();
    g.moveTo(x, lineY);
    g.lineTo(x, lineY - (major ? 19 : mid ? 11 : 6));
    g.stroke();
    if (major) {
      g.font = `600 25px ${MONO}`;
      g.fillStyle = t.number;
      g.textAlign = "center";
      g.fillText(String(freq), x, lineY + 39);
    }
  }
  g.textAlign = "left";

  for (const pin of live.pins) {
    if (!Number.isFinite(pin.pos)) continue;
    const x = x0 + clamp(pin.pos, 0, 1) * (x1 - x0);
    g.fillStyle = t.pinDot;
    g.beginPath();
    g.arc(x, lineY - 32, 1.9, 0, Math.PI * 2);
    g.fill();
    g.font = `500 10.5px ${MONO}`;
    g.textAlign = "center";
    g.fillStyle = t.pinText;
    g.fillText(pin.code, x, lineY - 43);
  }
  g.textAlign = "left";

  const freq = clamp(live.freq, 3, 12);
  const nx = x0 + ((freq - 3) / 9) * (x1 - x0);
  g.save();
  g.shadowColor = t.needleGlow;
  g.shadowBlur = 15;
  g.strokeStyle = t.needle;
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(nx, lineY - 42);
  g.lineTo(nx, lineY + 32);
  g.stroke();
  g.fillStyle = t.needleTip;
  g.beginPath();
  g.moveTo(nx, lineY - 48);
  g.lineTo(nx - 5, lineY - 38);
  g.lineTo(nx + 5, lineY - 38);
  g.closePath();
  g.fill();
  g.restore();

  g.save();
  g.textAlign = "right";
  g.font = `600 66px ${MONO}`;
  g.fillStyle = t.freq;
  g.shadowColor = t.freqGlow;
  g.shadowBlur = 12;
  g.fillText(live.freq.toFixed(2).padStart(5, "0"), 998, 130);
  g.shadowBlur = 0;
  g.font = `500 17px ${MONO}`;
  g.fillStyle = t.unit;
  trackedText(g, "MHz", 997, 168, 2.4, "right");
  g.restore();

  const glass = g.createLinearGradient(0, 0, 0, H);
  glass.addColorStop(0, t.sheenTop);
  glass.addColorStop(0.22, "rgba(255, 255, 255, 0)");
  glass.addColorStop(1, t.shadeBottom);
  g.fillStyle = glass;
  g.fillRect(0, 0, W, H);
  const edgeShade = g.createLinearGradient(0, 0, 0, H);
  edgeShade.addColorStop(0, "rgba(0,0,0,0.30)");
  edgeShade.addColorStop(0.12, "rgba(0,0,0,0)");
  edgeShade.addColorStop(0.86, "rgba(0,0,0,0)");
  edgeShade.addColorStop(1, "rgba(0,0,0,0.34)");
  g.fillStyle = edgeShade;
  g.fillRect(0, 0, W, H);
  const sideShade = g.createLinearGradient(0, 0, W, 0);
  sideShade.addColorStop(0, "rgba(0,0,0,0.26)");
  sideShade.addColorStop(0.05, "rgba(0,0,0,0)");
  sideShade.addColorStop(0.94, "rgba(0,0,0,0)");
  sideShade.addColorStop(1, "rgba(0,0,0,0.26)");
  g.fillStyle = sideShade;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = t.border;
  g.lineWidth = 8;
  g.strokeRect(4, 4, W - 8, H - 8);
}

function makeNightCanvas() {
  return makeCanvas(640, 448);
}

function moonPhase(name) {
  const text = name || "";
  if (text.includes("新")) return { f: 0.03, waxing: true };
  if (text.includes("蛾眉")) return { f: 0.24, waxing: true };
  if (text.includes("上弦")) return { f: 0.5, waxing: true };
  if (text.includes("盈凸")) return { f: 0.78, waxing: true };
  if (text.includes("满")) return { f: 1, waxing: true };
  if (text.includes("亏凸")) return { f: 0.78, waxing: false };
  if (text.includes("下弦")) return { f: 0.5, waxing: false };
  if (text.includes("残")) return { f: 0.24, waxing: false };
  return { f: 0.78, waxing: true };
}

function drawNight(g, live, moonCache) {
  const W = 640;
  const H = 448;
  const random = seeded(live.day ? 410 : 271);
  g.clearRect(0, 0, W, H);
  const sky = g.createLinearGradient(0, 0, 0, H);
  if (live.rain) {
    sky.addColorStop(0, "#08131f");
    sky.addColorStop(0.56, "#172a3d");
    sky.addColorStop(1, "#2b3d4f");
  } else if (live.day) {
    sky.addColorStop(0, "#111b2d");
    sky.addColorStop(0.56, "#243149");
    sky.addColorStop(1, "#3f4557");
  } else {
    sky.addColorStop(0, "#09111e");
    sky.addColorStop(0.56, "#18243b");
    sky.addColorStop(1, "#303b55");
  }
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  for (let i = 0; i < 110; i += 1) {
    const x = random() * W;
    const y = random() * H * 0.72;
    const r = 0.5 + random() * 1.3;
    const starAlpha = (0.18 + random() * 0.55) * (live.rain ? 0.4 : 1) * (live.day ? 0.55 : 1);
    g.fillStyle = `rgba(244, 236, 214, ${starAlpha})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  for (let i = 0; i < 10; i += 1) {
    const cx = random() * W;
    const cy = 30 + random() * 150;
    const rx = 70 + random() * 150;
    const ry = 5 + random() * 9;
    const cloud = g.createRadialGradient(cx, cy, 1, cx, cy, rx);
    cloud.addColorStop(0, live.rain ? "rgba(124,156,188,0.16)" : "rgba(128,150,192,0.11)");
    cloud.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = cloud;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  }

  const horizon = g.createLinearGradient(0, H * 0.46, 0, H * 0.84);
  if (live.rain) {
    horizon.addColorStop(0, "rgba(120,146,176,0)");
    horizon.addColorStop(1, "rgba(120,146,176,0.16)");
  } else if (live.day) {
    horizon.addColorStop(0, "rgba(196,150,128,0)");
    horizon.addColorStop(1, "rgba(206,156,126,0.16)");
  } else {
    horizon.addColorStop(0, "rgba(232,150,92,0)");
    horizon.addColorStop(1, "rgba(232,150,92,0.2)");
  }
  g.fillStyle = horizon;
  g.fillRect(0, H * 0.46, W, H * 0.4);

  {
    const mx = 448;
    const my = 126;
    const mr = 58;
    const halo = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 3.2);
    halo.addColorStop(0, `rgba(255, 238, 204, ${live.day ? 0.18 : 0.28})`);
    halo.addColorStop(0.45, "rgba(220, 220, 220, 0.08)");
    halo.addColorStop(1, "rgba(180, 200, 255, 0)");
    g.fillStyle = halo;
    g.fillRect(mx - mr * 3.4, my - mr * 3.4, mr * 6.8, mr * 6.8);

    const phase = moonPhase(live.moonName);
    const size = 160;
    if (!moonCache.night) {
      moonCache.night = makeCanvas(size, size);
    }
    const mg = moonCache.night.getContext("2d");
    mg.clearRect(0, 0, size, size);
    const lit = mg.createRadialGradient(64, 62, 6, 80, 80, mr);
    lit.addColorStop(0, "#fbf5e6");
    lit.addColorStop(0.72, "#e9e0ca");
    lit.addColorStop(1, "#c9c0aa");
    mg.fillStyle = lit;
    mg.beginPath();
    mg.arc(80, 80, mr, 0, Math.PI * 2);
    mg.fill();
    mg.fillStyle = "rgba(148, 138, 120, 0.25)";
    for (const [cx, cy, cr] of [[62, 62, 9], [92, 92, 12], [100, 58, 6], [60, 100, 7], [82, 112, 4]]) {
      mg.beginPath();
      mg.arc(cx, cy, cr, 0, Math.PI * 2);
      mg.fill();
    }
    mg.fillStyle = "rgba(140, 130, 112, 0.14)";
    for (const [cx, cy, cr] of [[74, 74, 16], [96, 74, 9], [56, 84, 7], [86, 52, 5], [72, 104, 6], [104, 98, 5]]) {
      mg.beginPath();
      mg.ellipse(cx, cy, cr, cr * 0.72, 0.4, 0, Math.PI * 2);
      mg.fill();
    }
    const limb = mg.createRadialGradient(68, 68, 8, 80, 80, mr);
    limb.addColorStop(0, "rgba(255,252,238,0.18)");
    limb.addColorStop(0.72, "rgba(255,246,224,0)");
    limb.addColorStop(1, "rgba(60,54,44,0.26)");
    mg.fillStyle = limb;
    mg.beginPath();
    mg.arc(80, 80, mr, 0, Math.PI * 2);
    mg.fill();
    if (phase.f < 0.99) {
      mg.globalCompositeOperation = "destination-out";
      mg.beginPath();
      const offset = phase.waxing ? -2 * mr * phase.f : 2 * mr * phase.f;
      mg.arc(80 + offset, 80, mr + 0.6, 0, Math.PI * 2);
      mg.fill();
      mg.globalCompositeOperation = "source-over";
    }
    g.drawImage(moonCache.night, mx - 80, my - 80);
  }

  // 远处天际线
  g.fillStyle = live.rain ? "rgba(10, 22, 34, 0.9)" : "rgba(11, 18, 32, 0.9)";
  let bx = -10;
  while (bx < W) {
    const bw = 18 + random() * 46;
    const bh = 22 + random() * 56;
    g.fillRect(bx, 344 - bh, bw, bh + 4);
    if (random() > 0.55) {
      g.fillRect(bx + bw * 0.32, 344 - bh - 8 - random() * 10, 1.6, 8 + random() * 10);
    }
    bx += bw + 2;
  }
  // 近处楼群与零星窗灯
  g.fillStyle = "#060b13";
  bx = -8;
  while (bx < W) {
    const bw = 30 + random() * 58;
    const bh = 30 + random() * 68;
    const top = 356 - bh;
    g.fillRect(bx, top, bw, bh + 8);
    if (random() > 0.6) {
      const tx = bx + bw * (0.2 + random() * 0.6);
      g.fillRect(tx, top - 7, 2, 7);
      g.fillRect(tx - 3, top - 9, 8, 2.4);
    }
    if (random() > 0.42) {
      const cols = Math.max(1, Math.floor(bw / 12));
      const rows = Math.max(1, Math.floor(bh / 15));
      g.shadowColor = "rgba(255,186,96,0.75)";
      g.shadowBlur = 5;
      for (let c = 0; c < cols; c += 1) {
        for (let r = 0; r < rows; r += 1) {
          if (random() > 0.68) {
            const warm = random() > 0.16;
            g.fillStyle = warm
              ? `rgba(248, 196, 112, ${0.32 + random() * 0.45})`
              : `rgba(170, 208, 232, ${0.28 + random() * 0.35})`;
            g.fillRect(bx + 6 + c * 11, top + 7 + r * 14, 3.2, 4.2);
          }
        }
      }
      g.shadowBlur = 0;
      g.shadowColor = "rgba(0,0,0,0)";
      g.fillStyle = "#060b13";
    }
    bx += bw + 3 + random() * 8;
  }

  if (live.rain) {
    g.strokeStyle = "rgba(150, 196, 232, 0.28)";
    g.lineWidth = 1;
    for (let i = 0; i < 75; i += 1) {
      const x = random() * (W + 80);
      const y = random() * H * 0.8;
      const len = 12 + random() * 26;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - len * 0.42, y + len);
      g.stroke();
    }
  }

  const fade = g.createLinearGradient(0, H * 0.58, 0, H);
  fade.addColorStop(0, "rgba(4, 7, 12, 0)");
  fade.addColorStop(1, "rgba(4, 7, 12, 0.7)");
  g.fillStyle = fade;
  g.fillRect(0, H * 0.58, W, H * 0.42);

  const vignette = g.createRadialGradient(W * 0.5, H * 0.46, H * 0.34, W * 0.5, H * 0.5, H * 0.84);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.4)");
  g.fillStyle = vignette;
  g.fillRect(0, 0, W, H);

  g.save();
  g.textBaseline = "alphabetic";
  g.shadowColor = "rgba(0, 0, 0, 0.85)";
  g.shadowBlur = 8;
  g.fillStyle = "#f6efe0";
  g.font = `700 32px ${SERIF}`;
  g.textAlign = "left";
  g.fillText(live.city, 26, 48);

  if (live.rain) {
    g.textAlign = "right";
    g.font = `600 15px ${SERIF}`;
    g.fillStyle = "rgba(168, 218, 255, 0.92)";
    g.fillText("当地正在下雨", 616, 38);
  }

  g.textAlign = "left";
  g.shadowBlur = 6;
  g.font = `600 15px ${SERIF}`;
  g.fillStyle = "rgba(245, 235, 215, 0.82)";
  g.fillText(live.period, 26, 380);
  g.font = `600 47px ${MONO}`;
  g.fillStyle = "#f8f3e7";
  g.fillText(live.clock, 25, 428);

  g.textAlign = "right";
  g.font = `700 36px ${SERIF}`;
  g.fillStyle = "#f5ecd8";
  g.fillText(live.temp, 616, 396);
  g.font = `600 16px ${SERIF}`;
  g.fillStyle = "rgba(244, 230, 206, 0.78)";
  g.fillText(live.desc, 616, 424);
  g.restore();

  g.strokeStyle = "rgba(0, 0, 0, 0.55)";
  g.lineWidth = 8;
  g.strokeRect(4, 4, W - 8, H - 8);
}

function drawPlateBase(g, W, H, theme, seed) {
  const random = seeded(seed);
  const { stops } = theme;
  const base = g.createLinearGradient(0, 0, W, H);
  stops.forEach((color, index) => {
    base.addColorStop(stops.length === 1 ? 0 : index / (stops.length - 1), color);
  });
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  const count = Math.round(80 + H * 0.32);
  for (let i = 0; i < count; i += 1) {
    const y = random() * H;
    const x = random() * W * 0.4;
    const w = W * (0.3 + random() * 0.7);
    g.strokeStyle = random() > 0.5 ? theme.lineLight : theme.lineDark;
    g.lineWidth = (0.5 + random() * 1.2) * (0.55 + H / 300);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + w, y + (random() - 0.5) * 2);
    g.stroke();
  }
  const sheen = g.createLinearGradient(0, 0, 0, H);
  sheen.addColorStop(0, theme.sheenTop);
  sheen.addColorStop(0.35, "rgba(255, 255, 255, 0)");
  sheen.addColorStop(1, theme.sheenBottom);
  g.fillStyle = sheen;
  g.fillRect(0, 0, W, H);
  if (theme.borderOuter) {
    const lw = Math.max(2, H * 0.036);
    g.strokeStyle = theme.borderOuter;
    g.lineWidth = lw;
    g.strokeRect(lw * 0.55, lw * 0.55, W - lw * 1.1, H - lw * 1.1);
  }
  if (theme.borderInner) {
    const lw = Math.max(1, H * 0.014);
    g.strokeStyle = theme.borderInner;
    g.lineWidth = lw;
    g.strokeRect(lw * 3.2, lw * 3.2, W - lw * 6.4, H - lw * 6.4);
  }
  if (theme.deco) {
    g.fillStyle = theme.deco.color;
    const radius = H * theme.deco.radius;
    for (const x of [W * theme.deco.inset, W * (1 - theme.deco.inset)]) {
      g.beginPath();
      g.arc(x, H / 2, radius, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function drawBrand(g, theme) {
  const W = g.canvas.width;
  const H = g.canvas.height;
  g.clearRect(0, 0, W, H);
  drawPlateBase(g, W, H, theme, 1938);
  const text = "全球深夜电台";
  const size = Math.min(H * 0.41, (W * 0.84) / 7.2);
  const tracking = size * 0.234;
  g.font = `700 ${size}px ${SERIF}`;
  g.textBaseline = "middle";
  g.fillStyle = theme.textShadow;
  trackedText(g, text, W / 2 + size * 0.024, H / 2 + size * 0.045, tracking, "center");
  g.fillStyle = theme.text;
  trackedText(g, text, W / 2, H / 2 + size * 0.015, tracking, "center");
}

function drawStation(g, live, theme) {
  const W = g.canvas.width;
  const H = g.canvas.height;
  g.clearRect(0, 0, W, H);
  drawPlateBase(g, W, H, theme, 1939);
  const text = live.station || "上海经典音乐广播 FM94.7";
  g.textBaseline = "middle";
  const size = fitText(g, text, W * 0.86, H * 0.46, 700, SERIF);
  g.fillStyle = theme.textShadow;
  g.textAlign = "center";
  g.fillText(text, W / 2 + Math.max(1, size * 0.03), H / 2 + Math.max(1.2, size * 0.07));
  g.fillStyle = theme.text;
  g.fillText(text, W / 2, H / 2 + size * 0.02);
}

function makeEnvironmentBlob() {
  const canvas = makeCanvas(256, 128);
  const g = canvas.getContext("2d");
  const grad = g.createRadialGradient(128, 64, 12, 128, 64, 124);
  grad.addColorStop(0, "rgba(0, 0, 0, 0.62)");
  grad.addColorStop(0.55, "rgba(0, 0, 0, 0.34)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.save();
  g.translate(128, 64);
  g.scale(1, 0.46);
  g.translate(-128, -64);
  g.fillStyle = grad;
  g.fillRect(-60, -110, 380, 400);
  g.restore();
  return canvas;
}

function makeStudioEnvironment() {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x33363c);
  const target = [0, 0.2, 0];
  const panel = (w, h, pos, rgb, gain) => {
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    mat.color.setRGB(rgb[0] * gain, rgb[1] * gain, rgb[2] * gain);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(target[0], target[1], target[2]);
    env.add(mesh);
  };
  panel(5.0, 4.0, [-3.6, 1.6, 1.8], [0.52, 0.5, 0.47], 0.9);
  panel(4.4, 4.0, [3.8, 1.4, 1.4], [0.44, 0.52, 0.62], 0.85);
  panel(6.0, 4.0, [0, 1.6, -4.2], [0.42, 0.42, 0.46], 0.78);
  panel(6.0, 4.0, [0, 3.8, 0], [0.5, 0.48, 0.45], 0.62);
  panel(3.4, 1.9, [-2.4, 2.8, 2.2], [1, 0.88, 0.74], 4.6);
  panel(2.2, 2.8, [2.9, 1.4, 1.6], [0.72, 0.84, 1.0], 2.2);
  panel(4.6, 0.34, [0.2, 3.4, 0.4], [1, 0.96, 0.9], 5.6);
  panel(0.34, 2.8, [1.9, 1.2, -3.0], [1, 0.72, 0.44], 4.8);
  panel(0.26, 2.4, [-2.1, 1.3, -2.8], [0.6, 0.78, 1.0], 3.6);
  panel(0.16, 2.2, [-2.6, 1.1, 1.4], [1, 0.94, 0.86], 6.0);
  panel(0.16, 2.0, [2.4, 1.0, 0.6], [0.86, 0.92, 1.0], 5.2);
  panel(3.0, 0.9, [0, -1.2, 2.2], [0.5, 0.46, 0.42], 1.1);
  return env;
}

function applyBoxUV(geometry, tile) {
  const pos = geometry.getAttribute("position");
  const nor = geometry.getAttribute("normal");
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(nor.getX(i));
    const ny = Math.abs(nor.getY(i));
    const nz = Math.abs(nor.getZ(i));
    let u;
    let v;
    if (nx >= ny && nx >= nz) {
      u = z * tile;
      v = y * tile;
    } else if (ny >= nx && ny >= nz) {
      u = x * tile;
      v = z * tile;
    } else {
      u = x * tile;
      v = y * tile;
    }
    uv[i * 2] = u;
    uv[i * 2 + 1] = v;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

function applyPlanarUV(geometry) {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const pos = geometry.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  const width = Math.max(1e-6, box.max.x - box.min.x);
  const height = Math.max(1e-6, box.max.y - box.min.y);
  for (let i = 0; i < pos.count; i += 1) {
    uv[i * 2] = (pos.getX(i) - box.min.x) / width;
    uv[i * 2 + 1] = (pos.getY(i) - box.min.y) / height;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

const detailCanvasCache = new Map();
const detailTextureCache = new Map();
let detailAnisotropy = 4;

function detailCanvases(kind) {
  if (detailCanvasCache.has(kind)) return detailCanvasCache.get(kind);
  const result = {};
  if (kind === "brushed") {
    const W = 512;
    const H = 512;
    const height = makeCanvas(W, H);
    const h = height.getContext("2d");
    h.fillStyle = "rgb(128,128,128)";
    h.fillRect(0, 0, W, H);
    const rough = makeCanvas(W, H);
    const r = rough.getContext("2d");
    r.fillStyle = "rgb(232,232,232)";
    r.fillRect(0, 0, W, H);
    const random = seeded(404);
    for (let i = 0; i < 26; i += 1) {
      const y = random() * H;
      const bh = 2 + random() * 10;
      const a = 0.03 + random() * 0.05;
      r.fillStyle = random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(120,120,120,${a})`;
      r.fillRect(0, y, W, bh);
    }
    for (let i = 0; i < 3200; i += 1) {
      const y = Math.floor(random() * H);
      const x = random() * W;
      const len = 40 + random() * 460;
      const a = 0.04 + random() * 0.16;
      const light = random() > 0.5;
      const lw = 0.5 + random() * 1.4;
      h.strokeStyle = light ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
      h.lineWidth = lw;
      h.beginPath();
      h.moveTo(x, y);
      h.lineTo(x + len, y + (random() - 0.5) * 1.6);
      h.stroke();
      r.strokeStyle = light ? `rgba(255,255,255,${a * 1.1})` : `rgba(120,120,120,${a * 1.2})`;
      r.lineWidth = lw;
      r.beginPath();
      r.moveTo(x, y);
      r.lineTo(x + len, y + (random() - 0.5) * 1.6);
      r.stroke();
    }
    result.height = height;
    result.rough = rough;
  } else if (kind === "grain") {
    const W = 256;
    const H = 256;
    const height = makeCanvas(W, H);
    const h = height.getContext("2d");
    const img = h.createImageData(W, H);
    const rnd = seeded(88);
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const i = (y * W + x) * 4;
        const peel = Math.sin(x * 0.045) * Math.cos(y * 0.052) * 10 + Math.sin((x + y) * 0.03) * 8;
        const v = Math.max(0, Math.min(255, 128 + peel + (rnd() - 0.5) * 40));
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    h.putImageData(img, 0, 0);
    const rough = makeCanvas(W, H);
    const r = rough.getContext("2d");
    const img2 = r.createImageData(W, H);
    const rnd2 = seeded(89);
    for (let i = 0; i < W * H; i += 1) {
      const v = Math.max(0, Math.min(255, 236 + (rnd2() - 0.5) * 26));
      img2.data[i * 4] = v;
      img2.data[i * 4 + 1] = v;
      img2.data[i * 4 + 2] = v;
      img2.data[i * 4 + 3] = 255;
    }
    r.putImageData(img2, 0, 0);
    result.height = height;
    result.rough = rough;
  } else if (kind === "leather") {
    const W = 256;
    const H = 256;
    const height = makeCanvas(W, H);
    const h = height.getContext("2d");
    h.fillStyle = "rgb(74,74,74)";
    h.fillRect(0, 0, W, H);
    const random = seeded(1958);
    for (let i = 0; i < 150; i += 1) {
      const cx = random() * W;
      const cy = random() * H;
      const rad = 7 + random() * 11;
      for (const ox of [-W, 0, W]) {
        for (const oy of [-H, 0, H]) {
          const x = cx + ox;
          const y = cy + oy;
          if (x + rad < 0 || x - rad > W || y + rad < 0 || y - rad > H) continue;
          const grad = h.createRadialGradient(x - rad * 0.2, y - rad * 0.2, rad * 0.12, x, y, rad);
          grad.addColorStop(0, "rgba(226,226,226,0.92)");
          grad.addColorStop(0.62, "rgba(158,158,158,0.82)");
          grad.addColorStop(1, "rgba(38,38,38,0.88)");
          h.fillStyle = grad;
          h.beginPath();
          h.ellipse(x, y, rad, rad * (0.72 + random() * 0.26), random() * 3.1, 0, Math.PI * 2);
          h.fill();
        }
      }
    }
    const rough = makeCanvas(W, H);
    const r = rough.getContext("2d");
    r.fillStyle = "rgb(224,224,224)";
    r.fillRect(0, 0, W, H);
    const rnd = seeded(1960);
    for (let i = 0; i < 2500; i += 1) {
      const v = rnd() > 0.5 ? 255 : 168;
      r.fillStyle = `rgba(${v},${v},${v},${0.08 + rnd() * 0.14})`;
      r.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    result.height = height;
    result.rough = rough;
  } else if (kind === "weave") {
    const W = 256;
    const H = 256;
    const height = makeCanvas(W, H);
    const h = height.getContext("2d");
    const map = makeCanvas(W, H);
    const m = map.getContext("2d");
    h.fillStyle = "rgb(92,92,92)";
    h.fillRect(0, 0, W, H);
    m.fillStyle = "rgb(224,216,204)";
    m.fillRect(0, 0, W, H);
    const pitch = 8;
    for (let y = 0; y < H; y += pitch) {
      for (let x = 0; x < W; x += pitch) {
        const over = (x / pitch + y / pitch) % 2 === 0;
        h.fillStyle = over ? "rgba(222,222,222,0.6)" : "rgba(128,128,128,0.58)";
        h.fillRect(x, y + 1.5, pitch, 4.4);
        h.fillStyle = over ? "rgba(50,50,50,0.5)" : "rgba(200,200,200,0.28)";
        h.fillRect(x, y + 6.2, pitch, 1.8);
        m.fillStyle = over ? "rgba(255,252,244,0.26)" : "rgba(96,86,74,0.16)";
        m.fillRect(x, y + 1.5, pitch, 4.4);
        m.fillStyle = over ? "rgba(88,78,66,0.2)" : "rgba(255,248,238,0.14)";
        m.fillRect(x, y + 6.2, pitch, 1.8);
      }
    }
    for (let x = 0; x < W; x += pitch) {
      h.fillStyle = "rgba(255,255,255,0.10)";
      h.fillRect(x + 2, 0, 1.4, H);
      h.fillStyle = "rgba(0,0,0,0.12)";
      h.fillRect(x + 6, 0, 1.4, H);
    }
    const rnd = seeded(1984);
    for (let i = 0; i < 1800; i += 1) {
      const v = rnd() > 0.5 ? "rgba(255,248,236,0.05)" : "rgba(20,14,10,0.08)";
      m.fillStyle = v;
      m.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.8, 1 + rnd() * 1.8);
      h.fillStyle = v;
      h.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.6, 1 + rnd() * 1.6);
    }
    result.map = map;
    result.height = height;
  } else if (kind === "patina") {
    const W = 512;
    const H = 512;
    const map = makeCanvas(W, H);
    const m = map.getContext("2d");
    const rough = makeCanvas(W, H);
    const r = rough.getContext("2d");
    m.fillStyle = "rgb(240,234,222)";
    m.fillRect(0, 0, W, H);
    r.fillStyle = "rgb(222,222,222)";
    r.fillRect(0, 0, W, H);
    const random = seeded(1938);
    for (let i = 0; i < 110; i += 1) {
      const x = random() * W;
      const y = random() * H;
      const rad = 24 + random() * 88;
      const dark = random() > 0.34;
      const grad = m.createRadialGradient(x, y, 2, x, y, rad);
      grad.addColorStop(0, dark ? `rgba(96,62,30,${0.05 + random() * 0.10})` : `rgba(255,250,238,${0.04 + random() * 0.08})`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      m.fillStyle = grad;
      m.beginPath();
      m.arc(x, y, rad, 0, Math.PI * 2);
      m.fill();
      const grad2 = r.createRadialGradient(x, y, 2, x, y, rad);
      grad2.addColorStop(0, dark ? `rgba(255,255,255,${0.10 + random() * 0.22})` : `rgba(110,110,110,${0.05 + random() * 0.12})`);
      grad2.addColorStop(1, "rgba(0,0,0,0)");
      r.fillStyle = grad2;
      r.beginPath();
      r.arc(x, y, rad, 0, Math.PI * 2);
      r.fill();
    }
    for (let i = 0; i < 3200; i += 1) {
      const x = random() * W;
      const y = random() * H;
      const s = 0.6 + random() * 1.6;
      m.fillStyle = random() > 0.5 ? "rgba(255,250,240,0.06)" : "rgba(70,44,20,0.06)";
      m.fillRect(x, y, s, s);
      r.fillStyle = random() > 0.5 ? "rgba(255,255,255,0.10)" : "rgba(130,130,130,0.08)";
      r.fillRect(x, y, s, s);
    }
    result.map = map;
    result.rough = rough;
  } else if (kind === "paper") {
    const W = 256;
    const H = 256;
    const height = makeCanvas(W, H);
    const h = height.getContext("2d");
    const img = h.createImageData(W, H);
    const rnd = seeded(1955);
    for (let i = 0; i < W * H; i += 1) {
      const v = Math.max(0, Math.min(255, 128 + (rnd() - 0.5) * 36));
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    h.putImageData(img, 0, 0);
    for (let i = 0; i < 650; i += 1) {
      const x = rnd() * W;
      const y = rnd() * H;
      const len = 4 + rnd() * 18;
      const a = rnd() * Math.PI;
      h.strokeStyle = rnd() > 0.5 ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.14)";
      h.lineWidth = 0.6 + rnd() * 0.8;
      h.beginPath();
      h.moveTo(x, y);
      h.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      h.stroke();
    }
    const rough = makeCanvas(W, H);
    const r = rough.getContext("2d");
    r.fillStyle = "rgb(238,238,238)";
    r.fillRect(0, 0, W, H);
    result.height = height;
    result.rough = rough;
  } else if (kind === "ebony") {
    const W = 512;
    const H = 256;
    const map = makeCanvas(W, H);
    const g = map.getContext("2d");
    const base = g.createLinearGradient(0, 0, W, H * 0.7);
    base.addColorStop(0, "#1c1511");
    base.addColorStop(0.35, "#261c15");
    base.addColorStop(0.62, "#17110d");
    base.addColorStop(0.84, "#241a13");
    base.addColorStop(1, "#120d0a");
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    const random = seeded(1926);
    for (let i = 0; i < 90; i += 1) {
      const y = random() * H;
      const light = random() > 0.45;
      g.strokeStyle = light ? `rgba(92,64,42,${0.05 + random() * 0.16})` : `rgba(0,0,0,${0.12 + random() * 0.22})`;
      g.lineWidth = 0.7 + random() * 2.6;
      g.beginPath();
      for (let x = -12; x <= W + 12; x += 26) {
        const y2 = y + Math.sin(x * 0.012 + i * 0.7) * (2.4 + random() * 3.4);
        if (x === -12) g.moveTo(x, y2);
        else g.lineTo(x, y2);
      }
      g.stroke();
    }
    for (let i = 0; i < 750; i += 1) {
      const x = random() * W;
      const y = random() * H;
      const len = 5 + random() * 26;
      g.strokeStyle = random() > 0.5 ? "rgba(0,0,0,0.24)" : "rgba(120,86,58,0.10)";
      g.lineWidth = 0.6 + random() * 0.7;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + len, y + (random() - 0.5) * 1.4);
      g.stroke();
    }
    const sheen = g.createLinearGradient(0, 0, 0, H);
    sheen.addColorStop(0, "rgba(255,224,184,0.045)");
    sheen.addColorStop(0.45, "rgba(255,224,184,0)");
    sheen.addColorStop(1, "rgba(0,0,0,0.2)");
    g.fillStyle = sheen;
    g.fillRect(0, 0, W, H);
    result.map = map;
  }
  detailCanvasCache.set(kind, result);
  return result;
}

function getDetailTexture(kind, part, srgb = false) {
  const key = `${kind}:${part}`;
  if (detailTextureCache.has(key)) return detailTextureCache.get(key);
  const parts = detailCanvases(kind);
  const source = parts[part];
  if (!source) return null;
  const tex = new THREE.CanvasTexture(source);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = detailAnisotropy;
  detailTextureCache.set(key, tex);
  return tex;
}

function setDetail(mesh, mat, kind, tile, opts = {}) {
  const geo = mesh.geometry;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (!bb) return;
  const maxDim = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z);
  if (maxDim < (opts.minSize ?? 0.016)) return;
  const parts = detailCanvases(kind);
  applyBoxUV(geo, tile);
  if (opts.map && parts.map) mat.map = getDetailTexture(kind, "map", true);
  if (opts.rough && parts.rough) mat.roughnessMap = getDetailTexture(kind, "rough", false);
  if (opts.bump && parts.height) {
    mat.bumpMap = getDetailTexture(kind, "height", false);
    mat.bumpScale = opts.bump;
  }
  if (opts.rough && parts.rough && opts.roughComp) mat.roughness = Math.min(1, opts.roughComp / 0.9);
}

function finishMaterials(meshes, cfg) {
  detailTextureCache.clear();
  for (const mesh of meshes) {
    const mat = mesh.material;
    if (!mat || !mat.isMeshStandardMaterial) continue;
    const meshN = (mesh.name || "").toLowerCase();
    const matN = (mat.name || "").toLowerCase();
    const n = `${meshN} ${matN}`;
    if (/^(dial_glass|night_glass|station_plate|brand_plate)$/.test(meshN)) {
      mat.envMapIntensity = 0.2;
      continue;
    }
    const om = mat.metalness ?? 0;
    const or = mat.roughness ?? 0.5;

    if (/smoked_glass/.test(matN)) {
      mat.metalness = 0.12;
      mat.roughness = 0.1;
      mat.envMapIntensity = 1.0;
    } else if (/(speaker_cloth|speaker_fabric|speaker_mesh|weave_rib|weave_cross)/.test(n)) {
      mat.metalness = 0;
      mat.roughness = 0.95;
      mat.envMapIntensity = 0.35;
      if (/(weave_rib|weave_cross)/.test(n)) {
        setDetail(mesh, mat, "paper", 42, { bump: 0.0008, minSize: 0.02 });
      } else {
        setDetail(mesh, mat, "weave", 32, { bump: 0.0014, map: true, minSize: 0.05 });
      }
    } else if (/(leather|handle_grip)/.test(n)) {
      mat.metalness = 0;
      mat.roughness = 0.56;
      mat.envMapIntensity = 0.55;
      setDetail(mesh, mat, "leather", 15, { bump: 0.0024, rough: true, roughComp: 0.56, minSize: 0.03 });
    } else if (/(rubber_feet|switch_well|vent_shadow|screw_slot)/.test(n)) {
      mat.metalness = 0;
      mat.roughness = /switch_well/.test(n) ? 0.84 : 0.9;
      mat.envMapIntensity = 0.28;
      setDetail(mesh, mat, "grain", 30, { bump: 0.0012, minSize: 0.008 });
    } else if (/(^ink_|_ink$)/.test(n)) {
      mat.metalness = 0.02;
      mat.roughness = 0.62;
      mat.envMapIntensity = 0.3;
    } else if (
      /(speaker_cone|speaker_dust|speaker_recess|speaker_inner|cone_outer|cone_inner|cone_mid|cone_void|cone_dust|cone_ring_cream|cone_coil_dark|satellite_cap)/.test(n) &&
      !/(speaker_dust_ring|satellite_cap_ring|ring_brass|ring_silver|ring_orange|gold_plate|cone_ring_mid|cone_ring_silver)/.test(n)
    ) {
      mat.metalness = 0;
      mat.roughness = /cone_coil_dark/.test(n) ? 0.62 : 0.8;
      mat.envMapIntensity = 0.42;
      setDetail(mesh, mat, "paper", 34, { bump: 0.0011, rough: true, roughComp: 0.8, minSize: 0.024 });
    } else if (/polycarbonate_clear/.test(n)) {
      mat.metalness = 0.04;
      mat.roughness = 0.12;
      mat.envMapIntensity = 1.15;
    } else if (/ebony/.test(n)) {
      applyBoxUV(mesh.geometry, 2.1);
      mat.map = getDetailTexture("ebony", "map", true);
      mat.bumpMap = getDetailTexture("ebony", "map", false);
      mat.bumpScale = 0.0012;
      mat.color.setRGB(1, 1, 1);
      mat.metalness = 0;
      mat.roughness = 0.44;
      mat.envMapIntensity = 0.55;
    } else if (
      /(pointer_|signal_bars|knob_tick|knob_ring_cyan|knob_ring_green|knob_cap_dot|led_|bar_|neon_|edge_|bezel_teal_glow|orbit_orange|rose_gem|rose_glass|rose_hub_gem|wheel_hub|pad_copper|coil_copper_bright|brand_rim_cyan|hub_teal|cone_ring_orange|knob_cap_ring_lime|knob_cap_orange|knob_cap_copper|orb_lime)/.test(n)
    ) {
      const litMetal = /(brass|copper|silver|gold)/.test(matN);
      mat.metalness = litMetal ? 0.9 : 0.05;
      mat.roughness = litMetal ? 0.28 : 0.26;
      mat.envMapIntensity = litMetal ? 1.05 : 0.6;
    } else if (
      /(chrome|brass|copper|silver|steel|bronze|nickel|gunmetal|anodized|alumin|_alu|alu_|metal|knurl|knob_ring|knob_rose|knob_cap_ring|knob_cap_silver|knob_cap_brass|knob_cap_copper|rose_hub|rose_ring|spire|satellite_cap_ring|handle_bracket|antenna|switch_plate)/.test(n) &&
      !/(knob_rose_cream|knob_rose_black|knob_rose_pcb|knob_knurl|speaker_outer_gray)/.test(n)
    ) {
      const brushed = /(brushed|anodized|alumin|_alu|alu_|back_metal|panel_silver|bezel_alu|bezel_gunmetal|bezel_graphite|bezel_black|gunmetal|fabric_recess_frame|panel_groove|back_silver|back_alu)/.test(n);
      const brassLike = /(brass|bronze|gold)/.test(n);
      const copperLike = /copper/.test(n);
      if (brushed) {
        mat.metalness = 0.93;
        mat.roughness = Math.min(0.42, Math.max(0.3, or));
        mat.envMapIntensity = 1.12;
        setDetail(mesh, mat, "brushed", 16, { bump: 0.0005, rough: true, roughComp: mat.roughness, minSize: 0.02 });
      } else if (brassLike || copperLike) {
        mat.metalness = 0.96;
        mat.roughness = Math.min(0.36, Math.max(0.2, or * 0.92));
        mat.envMapIntensity = 1.18;
        if (brassLike && !/knob_cap_brass/.test(n)) {
          setDetail(mesh, mat, "patina", 9, { map: true, bump: 0.0004, rough: true, roughComp: mat.roughness, minSize: 0.022 });
        }
      } else if (/(chrome|silver|steel|nickel|grip_silver|knob_cap_silver|knob_cap_ring|rose_ring|rose_hub|antenna|hub)/.test(n)) {
        mat.metalness = 1.0;
        mat.roughness = Math.min(0.24, Math.max(0.1, or * 0.85));
        mat.envMapIntensity = 1.3;
      } else {
        mat.metalness = 0.95;
        mat.roughness = Math.min(0.38, Math.max(0.2, or));
        mat.envMapIntensity = 1.12;
      }
    } else if (om >= 0.55 && !/(speaker_outer_gray|knob_rose_black|knob_rose_pcb|knob_rose_cream|knob_knurl)/.test(n)) {
      mat.metalness = 0.95;
      mat.roughness = Math.min(0.38, Math.max(0.2, or));
      mat.envMapIntensity = 1.12;
    } else {
      const bakelite = /(bakelite|knob_rose_cream|knob_knurl|knob_stripe|knob_rose_black|knob_rose_pcb)/.test(n);
      const glossy = /(handle_gloss|boombox_shell|panel_dark|pcb_black|pcb_back|bay_black|bay_frame_dark|grille_cream|grille_teal|speaker_outer_gray)/.test(n);
      mat.metalness = 0;
      mat.roughness = bakelite ? 0.38 : glossy ? 0.4 : or <= 0.34 ? 0.28 : or <= 0.5 ? 0.45 : 0.56;
      mat.envMapIntensity = bakelite ? 0.72 : mat.roughness <= 0.4 ? 0.7 : 0.5;
      if (!/^walnut/.test(n)) {
        setDetail(mesh, mat, "grain", 26, { bump: 0.0008, rough: true, roughComp: mat.roughness, minSize: 0.018 });
      }
    }
    mat.needsUpdate = true;
  }
}

function boot() {
  const root = document.documentElement;
  const page = document.getElementById("page");
  const viewer = document.getElementById("radio3d");
  const canvas = document.getElementById("radio3dCanvas");
  const resetBtn = document.getElementById("radio3dReset");
  const fullscreenBtn = document.getElementById("radio3dFullscreen");
  const loading = document.getElementById("radio3dLoading");
  if (!viewer || !canvas) return;

  const state = {
    on: false,
    ready: false,
    loading: false,
    failed: false,
    running: false,
    raf: 0,
    lastTime: 0,
    lastPoll: 0,
    pointerRot: 0,
    pointerTarget: 0,
    vibe: 0,
    vibeTime: 0,
    powerKey: "",
    skin: SKIN_FALLBACK,
    loadedSkin: null,
    loadToken: 0
  };
  const view = {
    az: HOME.az,
    pol: HOME.pol,
    zoom: HOME.zoom,
    taz: HOME.az,
    tpol: HOME.pol,
    tzoom: HOME.zoom,
    dragging: false,
    lastX: 0,
    lastY: 0,
    lastInput: 0
  };
  const pointers = new Map();
  let pinchDist = 0;
  let gesture = null;
  let renderer;
  let scene;
  let camera;
  let hemiLight;
  let keyLight;
  let fillLight;
  let rimLight;
  let dialGlow;
  let model;
  let pointerPivot;
  let raycaster = null;
  let pointerNdc = null;
  let resizeObserver;
  let fontsReady = false;
  const refs = {
    lever: null,
    leverMat: null,
    leverTravel: 0.0065,
    signalMat: null,
    knobTargets: [],
    switchTargets: [],
    pickMeshes: [],
    knobWorld: null,
    knobHit: null,
    switchWorld: null,
    bodyBase: null,
    speakerParts: [],
    speakerMotion: null,
    blob: null,
    floor: null,
    cfg: null,
    hoverAt: 0
  };
  const SWITCH_NAMES = new Set(["switch_plate", "switch_well", "switch_lever"]);
  const live = {
    dialCtx: null,
    dialTex: null,
    nightCtx: null,
    nightTex: null,
    stationCtx: null,
    stationTex: null,
    brandCtx: null,
    brandTex: null,
    dialSig: "",
    nightSig: "",
    stationSig: "",
    brandSig: ""
  };
  const moonCache = {};

  function targetSkin() {
    const skin = root.dataset.skin || SKIN_FALLBACK;
    return MODELS[skin] ? skin : SKIN_FALLBACK;
  }

  document.fonts?.ready?.then(() => {
    fontsReady = true;
    if (state.ready && state.on) refreshTextures(true);
  });

  function readLive() {
    const text = (id, fallback) => {
      const el = document.getElementById(id);
      return el ? el.textContent.trim() : fallback;
    };
    const freqRaw = text("frequency", "04.39");
    const freqNum = parseFloat(freqRaw.replace(",", "."));
    const pins = Array.from(document.querySelectorAll(".station-pin")).map((pin) => ({
      code: (pin.querySelector(".pin-code")?.textContent || "").trim(),
      pos: parseFloat(pin.style.getPropertyValue("--left")) / 100
    }));
    const night = document.getElementById("nightScene");
    return {
      freq: Number.isFinite(freqNum) ? freqNum : 4.39,
      pins,
      city: text("cityName", "上海"),
      period: text("timePeriod", "当地深夜"),
      clock: text("localClock", "00:00"),
      temp: text("weatherTemp", "--°"),
      desc: text("weatherDesc", "同步中"),
      moonName: text("moonName", "盈凸月"),
      station: text("stationName", "上海经典音乐广播 FM94.7"),
      rain: night?.dataset.rain === "true" || page?.dataset.rain === "true",
      day: night?.dataset.day === "true"
    };
  }

  function syncPower() {
    const button = document.getElementById("soundButton");
    const key = button?.dataset.state || "off";
    if (key === state.powerKey) return;
    state.powerKey = key;
    const on = key === "on";
    const cfg = refs.cfg;
    if (refs.lever) refs.lever.position.x = on ? refs.leverTravel : 0;
    if (refs.leverMat) refs.leverMat.emissiveIntensity = on ? cfg?.leverOn ?? 0.55 : cfg?.leverOff ?? 0;
    if (refs.signalMat) refs.signalMat.emissiveIntensity = on ? cfg?.signalOn ?? 1.05 : cfg?.signalOff ?? 0.16;
  }

  function refreshTextures(force = false) {
    const cfg = refs.cfg;
    if (!live.dialCtx || !cfg) return;
    const data = readLive();
    const pinSig = data.pins.map((pin) => `${pin.code}:${pin.pos.toFixed(3)}`).join(",");
    const dialSig = `${data.freq.toFixed(2)}|${pinSig}|${fontsReady ? 1 : 0}`;
    if (force || dialSig !== live.dialSig) {
      live.dialSig = dialSig;
      drawDial(live.dialCtx, data, cfg.dial);
      live.dialTex.needsUpdate = true;
      const ratio = (clamp(data.freq, 3, 12) - 3) / 9;
      state.pointerTarget = -(ratio - 0.154) * 4.712;
    }
    const stationSig = `${data.station}|${fontsReady ? 1 : 0}`;
    if (force || stationSig !== live.stationSig) {
      live.stationSig = stationSig;
      drawStation(live.stationCtx, data, cfg.station);
      live.stationTex.needsUpdate = true;
    }
    const nightSig = [
      data.city,
      data.period,
      data.clock,
      data.temp,
      data.desc,
      data.moonName,
      data.rain ? 1 : 0,
      data.day ? 1 : 0,
      fontsReady ? 1 : 0
    ].join("|");
    if (force || nightSig !== live.nightSig) {
      live.nightSig = nightSig;
      drawNight(live.nightCtx, data, moonCache);
      live.nightTex.needsUpdate = true;
    }
    const brandSig = `brand|${fontsReady ? 1 : 0}`;
    if (force || brandSig !== live.brandSig) {
      live.brandSig = brandSig;
      drawBrand(live.brandCtx, cfg.brand);
      live.brandTex.needsUpdate = true;
    }
    syncPower();
  }

  function useCanvasTexture(canvasEl, wrap = false) {
    const texture = new THREE.CanvasTexture(canvasEl);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (wrap) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
    }
    return texture;
  }

  function resetLive() {
    live.dialCtx = null;
    live.dialTex = null;
    live.nightCtx = null;
    live.nightTex = null;
    live.stationCtx = null;
    live.stationTex = null;
    live.brandCtx = null;
    live.brandTex = null;
    live.dialSig = "";
    live.nightSig = "";
    live.stationSig = "";
    live.brandSig = "";
  }

  function disposeGltfScene(gltf) {
    gltf?.scene?.traverse?.((object) => {
      if (!object.isMesh) return;
      object.geometry?.dispose?.();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const mat of materials) mat?.dispose?.();
    });
  }

  function disposeModel() {
    if (model) {
      model.traverse((object) => {
        if (!object.isMesh) return;
        object.geometry?.dispose?.();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const mat of materials) {
          if (!mat) continue;
          for (const key of ["map", "emissiveMap", "bumpMap", "normalMap", "roughnessMap", "metalnessMap"]) {
            mat[key]?.dispose?.();
          }
          mat.dispose?.();
        }
      });
      scene.remove(model);
      model = null;
      detailTextureCache.clear();
    }
    pointerPivot = null;
    for (const key of ["blob", "floor"]) {
      const mesh = refs[key];
      if (!mesh) continue;
      scene.remove(mesh);
      mesh.geometry?.dispose?.();
      mesh.material?.map?.dispose?.();
      mesh.material?.dispose?.();
      refs[key] = null;
    }
    refs.lever = null;
    refs.leverMat = null;
    refs.leverTravel = 0.0065;
    refs.signalMat = null;
    refs.knobTargets = [];
    refs.switchTargets = [];
    refs.pickMeshes = [];
    refs.knobWorld = null;
    refs.knobHit = null;
    refs.switchWorld = null;
    refs.bodyBase = null;
    refs.speakerParts = [];
    refs.speakerMotion = null;
    refs.cfg = null;
    state.powerKey = "";
    state.vibe = 0;
    state.vibeTime = 0;
    resetLive();
  }

  function createStage() {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    detailAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = makeStudioEnvironment();
    scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    envScene.traverse((object) => {
      object.geometry?.dispose?.();
      object.material?.dispose?.();
    });
    pmrem.dispose();
    if ("environmentIntensity" in scene) scene.environmentIntensity = 0.68;

    TARGET = new THREE.Vector3(0, 0.18, 0);
    camera = new THREE.PerspectiveCamera(FOV, 12 / 7, 0.05, 20);
    camera.position.set(0.45, 0.52, 1.1);
    camera.lookAt(TARGET);

    hemiLight = new THREE.HemisphereLight(0xffe2bf, 0x140c07, 0.55);
    scene.add(hemiLight);

    keyLight = new THREE.DirectionalLight(0xffd7aa, 2.25);
    keyLight.position.set(-0.38, 1.55, 0.95);
    keyLight.target.position.set(0, 0.17, 0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -1.15;
    keyLight.shadow.camera.right = 1.15;
    keyLight.shadow.camera.top = 1.15;
    keyLight.shadow.camera.bottom = -1.15;
    keyLight.shadow.camera.near = 0.2;
    keyLight.shadow.camera.far = 3.8;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.0025;
    keyLight.shadow.radius = 6;
    scene.add(keyLight);
    scene.add(keyLight.target);

    fillLight = new THREE.DirectionalLight(0xa9c1e6, 0.36);
    fillLight.position.set(0.95, 0.55, 0.8);
    scene.add(fillLight);

    rimLight = new THREE.DirectionalLight(0xffa45c, 1.25);
    rimLight.position.set(0.65, 0.62, -1.1);
    scene.add(rimLight);

    dialGlow = new THREE.PointLight(0xffb266, 0.55, 1.2, 2);
    dialGlow.position.set(0.11, 0.29, 0.36);
    scene.add(dialGlow);

    resizeObserver = new ResizeObserver(() => {
      if (state.ready) resize();
    });
    resizeObserver.observe(viewer);
  }

  function setupModel(gltf, cfg) {
    disposeModel();
    refs.cfg = cfg;
    model = gltf.scene;
    model.updateMatrixWorld(true);
    scene.add(model);
    refs.bodyBase = {
      x: model.position.x,
      y: model.position.y,
      z: model.position.z,
      rx: model.rotation.x,
      ry: model.rotation.y,
      rz: model.rotation.z
    };
    const byName = new Map();
    const meshes = [];
    let totalVerts = 0;
    model.traverse((object) => {
      if (!object.isMesh) return;
      byName.set(object.name, object);
      meshes.push(object);
      object.castShadow = true;
      object.receiveShadow = true;
      totalVerts += object.geometry.getAttribute("position")?.count || 0;
    });

    const own = (name) => {
      const mesh = byName.get(name);
      if (!mesh) return null;
      mesh.material = mesh.material.clone();
      return mesh.material;
    };

    finishMaterials(meshes, cfg);

    if (cfg.wood) {
      const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      const woodCanvas = makeWoodCanvas();
      const woodTex = useCanvasTexture(woodCanvas, true);
      woodTex.anisotropy = maxAniso;
      woodTex.offset.set(0.5, 0.3);
      const woodBump = useCanvasTexture(woodCanvas, true);
      woodBump.colorSpace = THREE.NoColorSpace;
      woodBump.offset.set(0.5, 0.3);
      const clothCanvas = makeClothCanvas();
      const clothTex = useCanvasTexture(clothCanvas, true);
      clothTex.anisotropy = maxAniso;
      const clothBump = useCanvasTexture(clothCanvas, true);
      clothBump.colorSpace = THREE.NoColorSpace;

      for (const [name, tint] of [
        ["cabinet_walnut", [0.84, 0.76, 0.7]],
        ["front_trim", [0.42, 0.34, 0.29]],
        ["back_board", [0.38, 0.3, 0.26]]
      ]) {
        const mesh = byName.get(name);
        if (!mesh) continue;
        const mat = own(name);
        applyBoxUV(mesh.geometry, 1.55);
        mat.map = woodTex;
        mat.bumpMap = woodBump;
        mat.bumpScale = 0.0022;
        mat.color.setRGB(tint[0], tint[1], tint[2]);
        mat.metalness = 0;
        mat.roughness = name === "cabinet_walnut" ? 0.42 : 0.48;
        mat.envMapIntensity = 0.55;
        mat.needsUpdate = true;
      }

      const clothMesh = byName.get("speaker_cloth");
      if (clothMesh) {
        const mat = own("speaker_cloth");
        applyBoxUV(clothMesh.geometry, 62);
        mat.map = clothTex;
        mat.bumpMap = clothBump;
        mat.bumpScale = 0.0014;
        mat.color.setRGB(1, 1, 1);
        mat.metalness = 0.02;
        mat.roughness = 0.93;
        mat.envMapIntensity = 0.28;
        mat.needsUpdate = true;
      }
    }

    const dialMesh = byName.get("dial_glass");
    if (dialMesh) {
      applyPlanarUV(dialMesh.geometry);
      live.dialCtx = makeDialCanvas().getContext("2d");
      live.dialTex = useCanvasTexture(live.dialCtx.canvas);
      const mat = own("dial_glass");
      mat.map = live.dialTex;
      mat.emissiveMap = live.dialTex;
      const tint = cfg.dialTint || [0.24, 0.22, 0.20];
      mat.color.setRGB(tint[0], tint[1], tint[2]);
      mat.emissive.setRGB(1, 1, 1);
      mat.emissiveIntensity = cfg.dialEmissive ?? 0.86;
      const pbr = cfg.dialPbr || [0.03, 0.64];
      mat.metalness = pbr[0];
      mat.roughness = pbr[1];
      mat.envMapIntensity = cfg.dialEnv ?? 0.10;
      mat.needsUpdate = true;
    }

    const nightMesh = byName.get("night_glass");
    if (nightMesh) {
      applyPlanarUV(nightMesh.geometry);
      live.nightCtx = makeNightCanvas().getContext("2d");
      live.nightTex = useCanvasTexture(live.nightCtx.canvas);
      const mat = own("night_glass");
      mat.map = live.nightTex;
      mat.emissiveMap = live.nightTex;
      mat.color.setRGB(0.22, 0.24, 0.28);
      mat.emissive.setRGB(1, 1, 1);
      mat.emissiveIntensity = 0.95;
      mat.metalness = 0.08;
      mat.roughness = 0.36;
      mat.envMapIntensity = 0.32;
      mat.needsUpdate = true;
    }

    const stationMesh = byName.get("station_plate");
    if (stationMesh) {
      applyPlanarUV(stationMesh.geometry);
      const canvas = makeCanvas(768, Math.max(40, Math.round(768 / cfg.stationAspect)));
      live.stationCtx = canvas.getContext("2d");
      live.stationTex = useCanvasTexture(live.stationCtx.canvas);
      const mat = own("station_plate");
      mat.map = live.stationTex;
      mat.color.setRGB(1, 1, 1);
      mat.metalness = cfg.stationPbr?.[0] ?? 0.72;
      mat.roughness = cfg.stationPbr?.[1] ?? 0.34;
      mat.envMapIntensity = 0.95;
      mat.needsUpdate = true;
    }

    const brandMesh = byName.get("brand_plate");
    if (brandMesh) {
      applyPlanarUV(brandMesh.geometry);
      const canvas = makeCanvas(720, Math.max(48, Math.round(720 / cfg.brandAspect)));
      live.brandCtx = canvas.getContext("2d");
      live.brandTex = useCanvasTexture(live.brandCtx.canvas);
      const mat = own("brand_plate");
      mat.map = live.brandTex;
      mat.color.setRGB(1, 1, 1);
      mat.metalness = cfg.brandPbr?.[0] ?? 0.82;
      mat.roughness = cfg.brandPbr?.[1] ?? 0.3;
      mat.envMapIntensity = 1.0;
      mat.needsUpdate = true;
    }

    const leverMat = own("switch_lever");
    if (leverMat) {
      refs.lever = byName.get("switch_lever");
      refs.leverMat = leverMat;
      refs.leverTravel = cfg.leverTravel ?? 0.0065;
      if (cfg.leverEmissive) {
        leverMat.emissive.setRGB(cfg.leverEmissive[0], cfg.leverEmissive[1], cfg.leverEmissive[2]);
      }
      leverMat.emissiveIntensity = 0;
      leverMat.needsUpdate = true;
    }
    const signalMat = own("signal_bars");
    if (signalMat) refs.signalMat = signalMat;

    refs.knobTargets = meshes.filter((mesh) => mesh.name.startsWith("knob_"));
    refs.switchTargets = Array.from(SWITCH_NAMES).map((name) => byName.get(name)).filter(Boolean);
    refs.pickMeshes = meshes.slice();
    const motion = SPEAKER_MOTION[cfg.skin];
    if (motion) {
      const parts = [...new Set(motion.parts.map((name) => byName.get(name)).filter(Boolean))];
      if (parts.length) {
        model.updateMatrixWorld(true);
        const groupBox = new THREE.Box3();
        for (const part of parts) groupBox.expandByObject(part);
        const centerWorld = groupBox.getCenter(new THREE.Vector3());
        const pivot = new THREE.Vector3();
        const pushAxis = new THREE.Vector3(0, 0, 1);
        refs.speakerParts = parts.map((mesh) => {
          const parent = mesh.parent || model;
          parent.updateWorldMatrix(true, false);
          pivot.copy(centerWorld).applyMatrix4(parent.matrixWorld.clone().invert());
          const parentQuat = parent.getWorldQuaternion(new THREE.Quaternion());
          return {
            mesh,
            basePos: mesh.position.clone(),
            baseScale: mesh.scale.clone(),
            pivot: pivot.clone(),
            pushAxis: pushAxis.clone().applyQuaternion(parentQuat.invert())
          };
        });
        refs.speakerMotion = motion;
      }
    }

    // 以旋钮罩中心为轴，指针绕 Z 旋转
    const roseMesh = byName.get("knob_rose") || byName.get("knob_grip");
    const pointerMesh = byName.get("knob_pointer");
    if (roseMesh) {
      const roseCenter = new THREE.Box3().setFromObject(roseMesh).getCenter(new THREE.Vector3());
      const pointerCenter = pointerMesh
        ? new THREE.Box3().setFromObject(pointerMesh).getCenter(new THREE.Vector3())
        : roseCenter.clone();
      refs.knobWorld = new THREE.Vector3(roseCenter.x, roseCenter.y, pointerCenter.z);
      refs.knobHit = roseCenter.clone();
      if (pointerMesh) {
        pointerPivot = new THREE.Group();
        model.add(pointerPivot);
        pointerPivot.position.copy(model.worldToLocal(refs.knobWorld.clone()));
        pointerPivot.updateMatrixWorld(true);
        pointerPivot.attach(pointerMesh);
      }
    }
    const leverMesh = byName.get("switch_lever");
    if (leverMesh) {
      refs.switchWorld = new THREE.Box3().setFromObject(leverMesh).getCenter(new THREE.Vector3());
    }

    // 包围盒与采样顶点：相机按当前模型自适应取景
    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    TARGET = center.clone();
    FIT_POINTS = [];
    const stride = Math.max(1, Math.ceil(totalVerts / 1400));
    const vertex = new THREE.Vector3();
    model.traverse((object) => {
      if (!object.isMesh) return;
      const position = object.geometry.getAttribute("position");
      if (!position) return;
      const matrix = object.matrixWorld;
      for (let i = 0; i < position.count; i += stride) {
        vertex.fromBufferAttribute(position, i).applyMatrix4(matrix);
        FIT_POINTS.push([vertex.x - TARGET.x, vertex.y - TARGET.y, vertex.z - TARGET.z]);
      }
    });

    // 按皮肤微调灯光
    if (keyLight) {
      const l = cfg.lights || {};
      hemiLight.color.setHex(l.hemiSky ?? 0xffe2bf);
      hemiLight.groundColor.setHex(l.hemiGround ?? 0x140c07);
      hemiLight.intensity = l.hemiI ?? 0.55;
      keyLight.color.setHex(l.key ?? 0xffd7aa);
      keyLight.intensity = l.keyI ?? 2.25;
      keyLight.target.position.copy(TARGET);
      keyLight.target.updateMatrixWorld();
      fillLight.color.setHex(l.fill ?? 0xa9c1e6);
      fillLight.intensity = l.fillI ?? 0.36;
      rimLight.color.setHex(l.rim ?? 0xffa45c);
      rimLight.intensity = l.rimI ?? 1.25;
    }
    if (dialGlow) {
      const glow = cfg.glow || { color: 0xffb266, intensity: 0.55 };
      dialGlow.color.setHex(glow.color);
      dialGlow.intensity = glow.intensity;
      if (dialMesh) {
        const dialCenter = new THREE.Box3().setFromObject(dialMesh).getCenter(new THREE.Vector3());
        dialGlow.position.set(dialCenter.x, dialCenter.y, dialCenter.z + 0.22);
      }
    }

    const blobTex = new THREE.CanvasTexture(makeEnvironmentBlob());
    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(0.92, size.x * 1.72), Math.max(0.44, size.z * 1.78)),
      new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.85, depthWrite: false })
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(center.x + 0.006, bounds.min.y - 0.004, center.z + 0.01);
    scene.add(blob);
    refs.blob = blob;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 4.6),
      new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.3 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(center.x, bounds.min.y - 0.006, center.z);
    floor.receiveShadow = true;
    scene.add(floor);
    refs.floor = floor;

    raycaster = new THREE.Raycaster();
    pointerNdc = new THREE.Vector2();
    state.powerKey = "";
    state.pointerRot = 0;
    state.pointerTarget = 0;
    refreshTextures(true);
    state.pointerRot = state.pointerTarget;
    if (pointerPivot) pointerPivot.rotation.z = state.pointerRot;
    syncPower();
    state.ready = true;
    state.loading = false;
    state.failed = false;
    state.loadedSkin = cfg.skin;
    viewer.classList.add("is-ready");
    if (loading) loading.textContent = "";
    canvas.setAttribute(
      "aria-label",
      `${cfg.label}收音机 3D 模型。拖动空白处旋转，拖动旋钮换台，点击电源开关或按空格开机，滚轮或加减号缩放，上下方向键调整俯仰，左右方向键切换电台`
    );
    resize();
    if (state.on) startLoop();
  }

  async function loadSkinModel(skin) {
    const cfg = MODELS[skin] || MODELS[SKIN_FALLBACK];
    const token = ++state.loadToken;
    state.loading = true;
    state.failed = false;
    state.skin = cfg.skin;
    if (loading) loading.textContent = cfg.loading;
    let encoded;
    try {
      encoded = await loadModelData(cfg);
    } catch (error) {
      if (token === state.loadToken) fail(error);
      return;
    }
    if (token !== state.loadToken) return;
    let bytes;
    try {
      const binary = atob(encoded);
      bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    } catch (error) {
      fail(error);
      return;
    }
    const loader = new GLTFLoader();
    loader.parse(
      bytes.buffer,
      "",
      (gltf) => {
        if (token !== state.loadToken) {
          disposeGltfScene(gltf);
          return;
        }
        try {
          setupModel(gltf, cfg);
        } catch (error) {
          fail(error);
        }
      },
      (error) => {
        if (token === state.loadToken) fail(error);
      }
    );
  }

  async function init() {
    if (state.loading || state.ready) return;
    state.failed = false;
    if (!renderer) {
      state.loading = true;
      if (loading) loading.textContent = "正在加载 3D 引擎…";
      try {
        if (!THREE) await loadThree();
        createStage();
      } catch (error) {
        fail(error);
        return;
      }
      state.loading = false;
    }
    await loadSkinModel(targetSkin());
  }

  function fail(error) {
    state.loading = false;
    state.failed = true;
    if (loading) {
      loading.textContent = THREE
        ? "3D 模型加载失败，请刷新重试"
        : "3D 引擎加载失败，请检查网络后重试";
    }
    console.error("[Radio3D]", error);
  }

  function resize() {
    if (!renderer || !camera || !viewer) return;
    const width = viewer.clientWidth;
    const height = viewer.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function orbitFit(az, pol) {
    if (!FIT_POINTS.length) return 2;
    const sinAz = Math.sin(az);
    const cosAz = Math.cos(az);
    const sinPol = Math.sin(pol);
    const cosPol = Math.cos(pol);
    const fx = -sinPol * sinAz;
    const fy = -cosPol;
    const fz = -sinPol * cosAz;
    const rx = cosAz;
    const rz = -sinAz;
    const ux = -rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy;
    const tanH = FOV_TAN * camera.aspect;
    let dist = 0;
    for (const point of FIT_POINTS) {
      const px = point[0];
      const py = point[1];
      const pz = point[2];
      const vr = px * rx + pz * rz;
      const vu = px * ux + py * uy + pz * uz;
      const vf = px * fx + py * fy + pz * fz;
      dist = Math.max(
        dist,
        Math.abs(vr) / (FIT_MARGIN_X * tanH) - vf,
        Math.abs(vu) / (FIT_MARGIN_Y * FOV_TAN) - vf
      );
    }
    return dist;
  }

  function startLoop() {
    if (state.running || !state.ready) return;
    state.running = true;
    state.lastTime = performance.now();
    state.raf = requestAnimationFrame(tick);
  }

  function stopLoop() {
    state.running = false;
    cancelAnimationFrame(state.raf);
  }

  function advanceVibration(dt) {
    const sounding = document.getElementById("console")?.classList.contains("is-playing") === true;
    const target = sounding ? 1 : 0;
    const previous = state.vibe;
    if (target === 0 && previous === 0) return;
    state.vibe += (target - state.vibe) * (1 - Math.exp(-dt * (target > state.vibe ? 6 : 4.5)));
    if (target === 0 && state.vibe < 0.002) state.vibe = 0;
    if (state.vibe > 0) state.vibeTime += dt;
    const amp = state.vibe;
    const t = state.vibeTime;
    const pulse = Math.pow(Math.abs(Math.sin(t * 3.7)), 1.8);
    const breathe = 0.86 + 0.14 * Math.sin(t * 1.7);
    const body = refs.bodyBase;
    if (model && body) {
      model.position.set(body.x, body.y + pulse * 0.0014 * amp, body.z + pulse * 0.0004 * amp);
      model.rotation.set(body.rx, body.ry, body.rz);
    }
    const motion = refs.speakerMotion;
    if (motion && refs.speakerParts.length) {
      const scale = 1 + pulse * motion.scale * amp * breathe;
      const push = pulse * motion.push * amp;
      for (const part of refs.speakerParts) {
        const { mesh, basePos, baseScale, pivot, pushAxis } = part;
        mesh.scale.set(baseScale.x * scale, baseScale.y * scale, baseScale.z);
        mesh.position.set(
          basePos.x + (pivot.x - basePos.x) * (1 - scale) + pushAxis.x * push,
          basePos.y + (pivot.y - basePos.y) * (1 - scale) + pushAxis.y * push,
          basePos.z + pushAxis.z * push
        );
      }
    }
  }

  function tick(now) {
    if (!state.running) return;
    state.raf = requestAnimationFrame(tick);
    if (!state.ready || !model || !TARGET) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - state.lastTime) / 1000));
    state.lastTime = now;
    if (now - state.lastPoll > 420) {
      state.lastPoll = now;
      refreshTextures();
    }
    syncPower();
    advanceVibration(dt);
    const ease = 1 - Math.exp(-dt * 8.5);
    view.az += (view.taz - view.az) * ease;
    view.pol += (view.tpol - view.pol) * ease;
    view.zoom += (view.tzoom - view.zoom) * ease;
    if (pointerPivot) {
      state.pointerRot += (state.pointerTarget - state.pointerRot) * (1 - Math.exp(-dt * 10));
      pointerPivot.rotation.z = state.pointerRot;
    }
    const az = view.az;
    const r = orbitFit(az, view.pol) * view.zoom;
    camera.position.set(
      TARGET.x + r * Math.sin(view.pol) * Math.sin(az),
      TARGET.y + r * Math.cos(view.pol),
      TARGET.z + r * Math.sin(view.pol) * Math.cos(az)
    );
    camera.lookAt(TARGET);
    renderer.render(scene, camera);
  }

  function resetView() {
    view.taz = HOME.az;
    view.tpol = HOME.pol;
    view.tzoom = HOME.zoom;
    view.lastInput = performance.now();
  }

  function projectPoint(x, y, z) {
    if (!camera) return null;
    camera.updateMatrixWorld();
    const point = new THREE.Vector3(x, y, z).project(camera);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: rect.left + (point.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-point.y * 0.5 + 0.5) * rect.height
    };
  }

  function readDialPos() {
    const liveState = window.NightRadio?.getState?.();
    if (liveState && Number.isFinite(liveState.dialPos)) return clamp(liveState.dialPos, 0, 1);
    const raw = parseFloat((document.getElementById("frequency")?.textContent || "04.39").replace(",", "."));
    return clamp(((Number.isFinite(raw) ? raw : 4.39) - 3) / 9, 0, 1);
  }

  function pickControl(event) {
    if (!raycaster || !camera) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    model?.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(refs.pickMeshes, false);
    if (!hits.length) return null;
    const name = hits[0].object.name;
    if (SWITCH_NAMES.has(name)) return { kind: "power", name };
    if (name.startsWith("knob_")) return { kind: "knob", name };
    return null;
  }

  function switchSkin(skin) {
    if (!MODELS[skin]) return;
    resetView();
    viewer.classList.remove("is-ready");
    state.ready = false;
    state.failed = false;
    loadSkinModel(skin);
  }

  function show() {
    if (state.on) return;
    state.on = true;
    root.dataset.view = "3d";
    viewer.hidden = false;
    requestAnimationFrame(() => {
      resize();
      canvas.focus({ preventScroll: true });
      const skin = targetSkin();
      if (!renderer) {
        if (!state.loading) init();
        return;
      }
      if (state.loading) {
        if (state.skin !== skin) loadSkinModel(skin);
        return;
      }
      if (state.ready && state.loadedSkin !== skin) {
        switchSkin(skin);
        return;
      }
      if (state.ready) startLoop();
      else init();
    });
  }

  resetBtn?.addEventListener("click", resetView);

  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    if (gesture) return;
    const hit = pickControl(event);
    const now = performance.now();
    if (hit?.kind === "power") {
      gesture = { mode: "power", id: event.pointerId, sx: event.clientX, sy: event.clientY, moved: false };
      canvas.setPointerCapture?.(event.pointerId);
      viewer.classList.add("is-power");
      viewer.removeAttribute("data-hover");
      return;
    }
    if (hit?.kind === "knob") {
      const center = refs.knobWorld
        ? projectPoint(refs.knobWorld.x, refs.knobWorld.y, refs.knobWorld.z)
        : null;
      if (!center) return;
      const ox = event.clientX - center.x;
      const oy = event.clientY - center.y;
      gesture = {
        mode: "knob",
        id: event.pointerId,
        sx: event.clientX,
        sy: event.clientY,
        moved: false,
        center,
        lastAngle: Math.hypot(ox, oy) > 8 ? Math.atan2(oy, ox) : null,
        pos: readDialPos(),
        lastPaint: 0
      };
      canvas.setPointerCapture?.(event.pointerId);
      viewer.classList.add("is-knob");
      viewer.removeAttribute("data-hover");
      return;
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture?.(event.pointerId);
    if (pointers.size === 1) {
      view.dragging = true;
      view.lastX = event.clientX;
      view.lastY = event.clientY;
      pinchDist = 0;
    } else if (pointers.size === 2) {
      view.dragging = false;
      const [a, b] = Array.from(pointers.values());
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
    view.lastInput = now;
    viewer.classList.add("is-grabbing");
  });

  canvas.addEventListener("pointermove", (event) => {
    if (gesture) {
      if (gesture.id !== event.pointerId) return;
      if (gesture.mode === "power") {
        if (Math.hypot(event.clientX - gesture.sx, event.clientY - gesture.sy) > 6) gesture.moved = true;
        return;
      }
      if (gesture.mode === "knob") {
        const ox = event.clientX - gesture.center.x;
        const oy = event.clientY - gesture.center.y;
        if (Math.hypot(ox, oy) < 6) return;
        const angle = Math.atan2(oy, ox);
        if (gesture.lastAngle === null) {
          gesture.lastAngle = angle;
          return;
        }
        if (!gesture.moved) {
          if (Math.hypot(event.clientX - gesture.sx, event.clientY - gesture.sy) < 3) return;
          gesture.moved = true;
          window.NightRadio?.tunePreview?.(gesture.pos);
        }
        let delta = angle - gesture.lastAngle;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        gesture.lastAngle = angle;
        gesture.pos = clamp(gesture.pos + delta / (1.5 * Math.PI), 0, 1);
        window.NightRadio?.tunePreview?.(gesture.pos);
        state.pointerTarget = -(gesture.pos - 0.154) * 4.712;
        state.pointerRot = state.pointerTarget;
        const now = performance.now();
        if (now - gesture.lastPaint > 42) {
          gesture.lastPaint = now;
          refreshTextures();
        }
        view.lastInput = now;
        return;
      }
    }
    if (pointers.has(event.pointerId)) {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      view.lastInput = performance.now();
      if (pointers.size >= 2) {
        const [a, b] = Array.from(pointers.values());
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDist > 0 && distance > 0) {
          view.tzoom = clamp(view.tzoom * (pinchDist / distance), ZOOM_MIN, ZOOM_MAX);
        }
        pinchDist = distance;
        return;
      }
      if (!view.dragging) return;
      const dx = event.clientX - view.lastX;
      const dy = event.clientY - view.lastY;
      view.lastX = event.clientX;
      view.lastY = event.clientY;
      view.taz -= dx * 0.0062;
      view.tpol = clamp(view.tpol - dy * 0.0052, POL_MIN, POL_MAX);
      view.az = view.taz;
      view.pol = view.tpol;
      return;
    }
    if (event.pointerType === "mouse" && !gesture && pointers.size === 0) {
      const now = performance.now();
      if (now - refs.hoverAt > 70) {
        refs.hoverAt = now;
        const hover = pickControl(event);
        if (hover?.kind === "knob") viewer.dataset.hover = "knob";
        else if (hover?.kind === "power") viewer.dataset.hover = "power";
        else viewer.removeAttribute("data-hover");
      }
    }
  });

  const finishPointer = (event, cancelled = false) => {
    if (gesture && gesture.id === event.pointerId) {
      const active = gesture;
      gesture = null;
      viewer.classList.remove("is-grabbing", "is-knob", "is-power");
      try {
        if (canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      } catch (_) {}
      if (active.mode === "power") {
        if (!cancelled && !active.moved) {
          window.NightRadio?.togglePower?.();
          state.powerKey = "";
          syncPower();
          window.setTimeout(() => {
            state.powerKey = "";
            syncPower();
            refreshTextures();
          }, 140);
        }
      } else if (active.mode === "knob" && active.moved) {
        window.NightRadio?.tuneCommit?.(active.pos);
        refreshTextures();
      }
      return;
    }
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    pinchDist = 0;
    if (pointers.size === 1) {
      const remaining = Array.from(pointers.values())[0];
      view.dragging = true;
      view.lastX = remaining.x;
      view.lastY = remaining.y;
    } else if (pointers.size === 0) {
      view.dragging = false;
      viewer.classList.remove("is-grabbing");
    }
  };
  canvas.addEventListener("pointerup", (event) => finishPointer(event, false));
  canvas.addEventListener("pointercancel", (event) => finishPointer(event, true));
  canvas.addEventListener("pointerleave", () => {
    if (!gesture && pointers.size === 0) viewer.removeAttribute("data-hover");
  });
  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      view.tzoom = clamp(view.tzoom * Math.exp(event.deltaY * 0.0011), ZOOM_MIN, ZOOM_MAX);
      view.lastInput = performance.now();
    },
    { passive: false }
  );
  canvas.addEventListener("dblclick", (event) => {
    if (!pickControl(event)) resetView();
  });
  canvas.addEventListener("keydown", (event) => {
    if (event.key === " ") {
      event.preventDefault();
      window.NightRadio?.togglePower?.();
      state.powerKey = "";
      syncPower();
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      window.NightRadio?.stepStation?.(event.key === "ArrowRight" ? 1 : -1);
      syncPower();
      return;
    }
    const actions = {
      ArrowUp: () => (view.tpol = clamp(view.tpol - 0.07, POL_MIN, POL_MAX)),
      ArrowDown: () => (view.tpol = clamp(view.tpol + 0.07, POL_MIN, POL_MAX)),
      "+": () => (view.tzoom = clamp(view.tzoom * 0.9, ZOOM_MIN, ZOOM_MAX)),
      "=": () => (view.tzoom = clamp(view.tzoom * 0.9, ZOOM_MIN, ZOOM_MAX)),
      "-": () => (view.tzoom = clamp(view.tzoom * 1.1, ZOOM_MIN, ZOOM_MAX)),
      Home: resetView,
      "0": resetView
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
    view.lastInput = performance.now();
  });

  document.addEventListener("keydown", (event) => {
    if (!state.on || event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const target = event.target instanceof Element ? event.target : null;
    if (target && target.closest("input, textarea, select, [contenteditable='true']")) return;
    event.preventDefault();
    window.NightRadio?.stepStation?.(event.key === "ArrowRight" ? 1 : -1);
    syncPower();
  });

  fullscreenBtn?.addEventListener("click", () => {
    if (document.fullscreenElement) {
      const pending = document.exitFullscreen?.();
      pending?.catch?.(() => {});
    } else {
      const pending = viewer.requestFullscreen?.();
      pending?.catch?.(() => {});
    }
  });

  document.addEventListener("fullscreenchange", () => {
    if (fullscreenBtn) fullscreenBtn.textContent = document.fullscreenElement ? "退出全屏" : "全屏";
    requestAnimationFrame(() => {
      if (state.ready) resize();
    });
  });

  window.Radio3D = {
    show,
    resetView,
    locate() {
      if (!state.ready || !refs.knobWorld || !refs.switchWorld) return null;
      const rect = canvas.getBoundingClientRect();
      return {
        knob: projectPoint(refs.knobWorld.x, refs.knobWorld.y, refs.knobWorld.z),
        power: projectPoint(refs.switchWorld.x, refs.switchWorld.y, refs.switchWorld.z),
        rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height }
      };
    },
    getState() {
      const speaker = refs.speakerParts[0];
      const speakerZ = speaker
        ? speaker.pushAxis.dot(speaker.mesh.position.clone().sub(speaker.basePos))
        : 0;
      return {
        on: state.on,
        ready: state.ready,
        loading: state.loading,
        skin: state.loadedSkin,
        targetSkin: state.skin,
        model: refs.cfg?.file ?? null,
        power: document.getElementById("soundButton")?.dataset.state || "off",
        powerKey: state.powerKey,
        leverX: refs.lever?.position.x ?? 0,
        leverTravel: refs.leverTravel,
        signalEmissive: refs.signalMat?.emissiveIntensity ?? 0,
        pointerRot: state.pointerRot,
        vibe: state.vibe,
        speakerParts: refs.speakerParts.length,
        speakerZ,
        speakerScale: speaker ? speaker.mesh.scale.x / speaker.baseScale.x : 1,
        bodyY: model?.position.y ?? 0,
        bodyZ: model?.position.z ?? 0,
        view: { az: view.az, pol: view.pol, zoom: view.zoom }
      };
    }
  };

  window.addEventListener("nightradio:skin", (event) => {
    if (!state.on) return;
    const skin = event.detail?.skin || targetSkin();
    if (!MODELS[skin]) return;
    if (state.ready && state.loadedSkin === skin) return;
    if (state.loading && state.skin === skin) return;
    if (!renderer) {
      if (!state.loading) init();
      return;
    }
    switchSkin(skin);
  });

  document.addEventListener("visibilitychange", () => {
    if (!state.on) return;
    if (document.hidden) stopLoop();
    else if (state.ready) startLoop();
  });

  show();
}

boot();
