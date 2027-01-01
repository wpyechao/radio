(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const DIAL_MIN = 3;
  const DIAL_MAX = 12;
  const FREQ_START = 3.45;
  const FREQ_END = 11.85;
  const LOCK_MHZ = 0.065;
  const MAGNET_MHZ = 0.11;
  const WEATHER_TTL = 15 * 60 * 1000;
  const FAV_KEY = "night-radio:favorites:v1";
  const SKIN_KEY = "night-radio:skin";
  const SKIN_ORDER = ["gothic", "golden", "seafoam", "space", "neon", "clear", "alu", "prism"];
  const SKIN_META = {
    gothic: { year: "1926", name: "黑檀", struct: "cathedral" },
    golden: { year: "1938", name: "黄金", struct: "classic" },
    seafoam: { year: "1958", name: "海沫", struct: "portable" },
    space: { year: "1968", name: "太空", struct: "space" },
    neon: { year: "1984", name: "霓虹", struct: "portable" },
    clear: { year: "1996", name: "烟灰", struct: "space" },
    alu: { year: "2014", name: "铝白", struct: "space" },
    prism: { year: "2024", name: "透明", struct: "cathedral" }
  };
  const SKIN_SFX = {
    gothic: "tube", golden: "tube", seafoam: "tube", space: "tube",
    neon: "crt", clear: "crt", alu: "led", prism: "led"
  };
  const NON_TAP_HOSTS = new Set(["stream.utvarpsaga.is", "stream0.wfmu.org"]);
  const SYNODIC_MONTH = 29.530588853;
  const NEW_MOON_REF = Date.UTC(2000, 0, 6, 18, 14, 0);

  const RAW_STATIONS = [
    {
      id: "cnr1",
      code: "CNR",
      city: "北京",
      cityEn: "BEIJING",
      region: "北京 · 中国",
      station: "CNR-1 中国之声",
      genre: "国家级新闻与综合",
      lat: 39.9042,
      lon: 116.4074,
      tz: "Asia/Shanghai",
      stream: "https://satellitepull.cnr.cn/live/wxzgzs/playlist.m3u8",
      codec: "AAC",
      bitrate: 64,
      sky: ["#18171d", "#38302d"],
      glow: "#d4a26c",
      seed: 15
    },
    {
      id: "beijing",
      code: "BJW",
      city: "北京",
      cityEn: "BEIJING",
      region: "北京 · 中国",
      station: "北京文艺广播",
      genre: "文艺、音乐与夜话",
      lat: 39.9042,
      lon: 116.4074,
      tz: "Asia/Shanghai",
      stream: "https://brtv-radiolive.rbc.cn/alive/fm876.m3u8",
      codec: "AAC",
      bitrate: 96,
      sky: ["#12151f", "#302e3d"],
      glow: "#d8ac76",
      seed: 16
    },
    {
      id: "shanghai",
      code: "SHA",
      city: "上海",
      cityEn: "SHANGHAI",
      region: "上海 · 中国",
      station: "上海经典音乐广播 FM94.7",
      genre: "古典音乐与深夜陪伴",
      lat: 31.2304,
      lon: 121.4737,
      tz: "Asia/Shanghai",
      stream: "https://rs.ajmide.com/r_10/10.m3u8",
      codec: "AAC",
      bitrate: 64,
      sky: ["#111522", "#332e43"],
      glow: "#d7aa78",
      seed: 17
    },
    {
      id: "foshan",
      code: "FSH",
      city: "佛山",
      cityEn: "FOSHAN",
      region: "广东 · 中国",
      station: "佛山电台真爱946",
      genre: "粤语音乐与夜间陪伴",
      lat: 23.0218,
      lon: 113.1219,
      tz: "Asia/Shanghai",
      stream: "https://radiopull.radiofoshan.com.cn/live/1400389414_BSID_46_audio.m3u8",
      codec: "AAC",
      bitrate: 96,
      sky: ["#0c1920", "#263335"],
      glow: "#d5b47a",
      seed: 18
    },
    {
      id: "shenzhen",
      code: "SZX",
      city: "深圳",
      cityEn: "SHENZHEN",
      region: "广东 · 中国",
      station: "深圳飞扬971",
      genre: "音乐与城市夜话",
      lat: 22.5431,
      lon: 114.0579,
      tz: "Asia/Shanghai",
      stream: "https://satellitepull.cnr.cn/live/wxszfy971/playlist.m3u8",
      codec: "AAC",
      bitrate: 64,
      sky: ["#081620", "#1d3340"],
      glow: "#d1b786",
      seed: 19
    },
    {
      id: "cnr-music",
      code: "YYZ",
      city: "北京",
      cityEn: "BEIJING",
      region: "北京 · 中国",
      station: "CNR-3 音乐之声",
      genre: "国家级流行音乐",
      lat: 39.9042,
      lon: 116.4074,
      tz: "Asia/Shanghai",
      stream: "https://satellitepull.cnr.cn/live/wxyyzs/playlist.m3u8",
      codec: "AAC",
      bitrate: 224,
      sky: ["#0d1521", "#2c2c3e"],
      glow: "#d9ad7a",
      seed: 20
    },
    {
      id: "bj-music",
      code: "BJM",
      city: "北京",
      cityEn: "BEIJING",
      region: "北京 · 中国",
      station: "北京音乐广播 FM97.4",
      genre: "流行金曲与现场音乐",
      lat: 39.9042,
      lon: 116.4074,
      tz: "Asia/Shanghai",
      stream: "https://brtv-radiolive.rbc.cn/alive/fm974.m3u8",
      codec: "AAC",
      bitrate: 96,
      sky: ["#101522", "#2f2c3d"],
      glow: "#e0b27c",
      seed: 21
    },
    {
      id: "sh-donggan101",
      code: "101",
      city: "上海",
      cityEn: "SHANGHAI",
      region: "上海 · 中国",
      station: "上海动感101 FM101.7",
      genre: "流行音乐与城市热歌",
      lat: 31.2304,
      lon: 121.4737,
      tz: "Asia/Shanghai",
      stream: "https://rs.ajmide.com/r_11/11.m3u8",
      codec: "AAC",
      bitrate: 64,
      sky: ["#14141d", "#37293c"],
      glow: "#e2a878",
      seed: 22
    },
    {
      id: "sh-love103",
      code: "LOV",
      city: "上海",
      cityEn: "SHANGHAI",
      region: "上海 · 中国",
      station: "上海 Love Radio 103.7",
      genre: "经典情歌与都市情调",
      lat: 31.2304,
      lon: 121.4737,
      tz: "Asia/Shanghai",
      stream: "https://rs.ajmide.com/r_2/2.m3u8",
      codec: "AAC",
      bitrate: 64,
      sky: ["#17131f", "#3a2a3e"],
      glow: "#e3a07a",
      seed: 23
    },
    {
      id: "gd-music",
      code: "GDM",
      city: "广州",
      cityEn: "GUANGZHOU",
      region: "广东 · 中国",
      station: "广东音乐之声",
      genre: "粤语流行与华语金曲",
      lat: 23.1291,
      lon: 113.2644,
      tz: "Asia/Shanghai",
      stream: "https://satellitepull.cnr.cn/live/wxgdyyzs/playlist.m3u8",
      codec: "AAC",
      bitrate: 224,
      sky: ["#0c1820", "#28333b"],
      glow: "#dbb582",
      seed: 24
    },
    {
      id: "zj-voice",
      code: "88",
      city: "杭州",
      cityEn: "HANGZHOU",
      region: "浙江 · 中国",
      station: "浙江之声 FM88",
      genre: "新闻资讯与城市陪伴",
      lat: 30.2741,
      lon: 120.1551,
      tz: "Asia/Shanghai",
      stream: "https://ali-m-l.cztv.com/channels/lantian/fm88/128k.m3u8",
      codec: "AAC",
      bitrate: 128,
      sky: ["#101a24", "#2a3848"],
      glow: "#9ec1dd",
      seed: 27
    },
    {
      id: "zj-music",
      code: "968",
      city: "杭州",
      cityEn: "HANGZHOU",
      region: "浙江 · 中国",
      station: "浙江音乐调频 968",
      genre: "流行音乐与华语新歌",
      lat: 30.2741,
      lon: 120.1551,
      tz: "Asia/Shanghai",
      stream: "https://ali-m-l.cztv.com/channels/lantian/fm968/128k.m3u8",
      codec: "AAC",
      bitrate: 128,
      sky: ["#0b1721", "#223642"],
      glow: "#d2b78a",
      seed: 25
    },
    {
      id: "zj-city",
      code: "107",
      city: "杭州",
      cityEn: "HANGZHOU",
      region: "浙江 · 中国",
      station: "浙江城市之声 FM107",
      genre: "城市交通与音乐陪伴",
      lat: 30.2741,
      lon: 120.1551,
      tz: "Asia/Shanghai",
      stream: "https://ali-m-l.cztv.com/channels/lantian/fm107/128k.m3u8",
      codec: "AAC",
      bitrate: 128,
      sky: ["#1b141f", "#3a2a3c"],
      glow: "#e6a27a",
      seed: 26
    },
    {
      id: "reykjavik",
      code: "REY",
      city: "雷克雅未克",
      cityEn: "REYKJAVÍK",
      region: "首都区 · 冰岛",
      station: "Útvarp Saga",
      genre: "冰岛语谈话与新闻",
      lat: 64.1466,
      lon: -21.9426,
      tz: "Atlantic/Reykjavik",
      stream: "https://stream.utvarpsaga.is/Hljodver",
      codec: "MP3",
      bitrate: 192,
      sky: ["#06131f", "#173242"],
      glow: "#c8a268",
      seed: 1
    },
    {
      id: "london",
      code: "LDN",
      city: "伦敦",
      cityEn: "LONDON",
      region: "英格兰 · 英国",
      station: "Capital FM",
      genre: "流行榜首与城市秀",
      lat: 51.5074,
      lon: -0.1278,
      tz: "Europe/London",
      stream: "https://media-ssl.musicradio.com/CapitalUK",
      codec: "AAC",
      bitrate: 48,
      sky: ["#0b131d", "#2b2633"],
      glow: "#d4a167",
      seed: 2
    },
    {
      id: "paris",
      code: "PAR",
      city: "巴黎",
      cityEn: "PARIS",
      region: "法兰西岛 · 法国",
      station: "Nostalgie",
      genre: "法式怀旧金曲",
      lat: 48.8566,
      lon: 2.3522,
      tz: "Europe/Paris",
      stream: "https://streaming.nrjaudio.fm/oua8a3w2dqao?origine=playernostalgie",
      codec: "AAC",
      bitrate: 320,
      sky: ["#0b111f", "#29243a"],
      glow: "#e0a56f",
      seed: 3
    },
    {
      id: "lagos",
      code: "LAG",
      city: "拉各斯",
      cityEn: "LAGOS",
      region: "拉各斯州 · 尼日利亚",
      station: "Eagle 7 103.7 FM",
      genre: "Afrobeats 与体育谈话",
      lat: 6.5244,
      lon: 3.3792,
      tz: "Africa/Lagos",
      stream: "https://eagle7fm-atunwadigital.streamguys1.com/eagle7fm",
      codec: "MP3",
      bitrate: 128,
      sky: ["#1b1413", "#3a2a22"],
      glow: "#e2a35f",
      seed: 4
    },
    {
      id: "capetown",
      code: "CPT",
      city: "开普敦",
      cityEn: "CAPE TOWN",
      region: "西开普 · 南非",
      station: "Good Hope FM",
      genre: "开普敦城市之声",
      lat: -33.9249,
      lon: 18.4241,
      tz: "Africa/Johannesburg",
      stream: "https://playerservices.streamtheworld.com/api/livestream-redirect/GOODHOPEFM.mp3",
      codec: "MP3",
      bitrate: 64,
      sky: ["#071722", "#1d3448"],
      glow: "#a6c1d6",
      seed: 5
    },
    {
      id: "mumbai",
      code: "BOM",
      city: "孟买",
      cityEn: "MUMBAI",
      region: "马哈拉施特拉 · 印度",
      station: "Chillwave Radio",
      genre: "独立氛围与 Chillout",
      lat: 19.076,
      lon: 72.8777,
      tz: "Asia/Kolkata",
      stream: "https://radio.rklab.co.in/stream.mp3",
      codec: "MP3",
      bitrate: 320,
      sky: ["#0d1920", "#26332d"],
      glow: "#d8b572",
      seed: 6
    },
    {
      id: "shonan",
      code: "SHO",
      city: "湘南",
      cityEn: "SHONAN",
      region: "神奈川 · 日本",
      station: "Shonan Beach FM 78.9",
      genre: "海边社区电台",
      lat: 35.3093,
      lon: 139.4875,
      tz: "Asia/Tokyo",
      stream: "https://shonanbeachfm.out.airtime.pro/shonanbeachfm_a",
      codec: "MP3",
      bitrate: 128,
      sky: ["#061a25", "#153747"],
      glow: "#cfb385",
      seed: 7
    },
    {
      id: "sydney",
      code: "SYD",
      city: "悉尼",
      cityEn: "SYDNEY",
      region: "新南威尔士 · 澳大利亚",
      station: "2GB 873 AM",
      genre: "新闻与夜间谈话",
      lat: -33.8688,
      lon: 151.2093,
      tz: "Australia/Sydney",
      stream: "https://playerservices.streamtheworld.com/api/livestream-redirect/2GB.mp3",
      codec: "MP3",
      bitrate: 48,
      sky: ["#071624", "#233a4d"],
      glow: "#b8c7d4",
      seed: 8
    },
    {
      id: "auckland",
      code: "AKL",
      city: "奥克兰",
      cityEn: "AUCKLAND",
      region: "奥克兰大区 · 新西兰",
      station: "The Breeze 93.4",
      genre: "轻松成人当代",
      lat: -36.8485,
      lon: 174.7633,
      tz: "Pacific/Auckland",
      stream: "https://mediaworks.streamguys1.com/breeze-akl-high_icy",
      codec: "AAC",
      bitrate: 130,
      sky: ["#081a25", "#1d3a45"],
      glow: "#c5b18d",
      seed: 9
    },
    {
      id: "honolulu",
      code: "HNL",
      city: "檀香山",
      cityEn: "HONOLULU",
      region: "夏威夷 · 美国",
      station: "KUMU 94.7",
      genre: "岛屿成人当代",
      lat: 21.3069,
      lon: -157.8583,
      tz: "Pacific/Honolulu",
      stream: "https://pacificmedia.cdnstream1.com/2783_64.aac",
      codec: "AAC+",
      bitrate: 64,
      sky: ["#071d29", "#163e4e"],
      glow: "#e3bb7f",
      seed: 10
    },
    {
      id: "losangeles",
      code: "LAX",
      city: "洛杉矶",
      cityEn: "LOS ANGELES",
      region: "加利福尼亚 · 美国",
      station: "KCRW 89.9",
      genre: "公共电台 · 音乐与文化",
      lat: 34.0522,
      lon: -118.2437,
      tz: "America/Los_Angeles",
      stream: "https://streams.kcrw.com/kcrw_mp3",
      codec: "MP3",
      bitrate: 128,
      sky: ["#121321", "#392b34"],
      glow: "#e8a46e",
      seed: 11
    },
    {
      id: "newyork",
      code: "NYC",
      city: "纽约",
      cityEn: "NEW YORK",
      region: "纽约 / 新泽西 · 美国",
      station: "WFMU 91.1",
      genre: "自由形式独立电台",
      lat: 40.7128,
      lon: -74.006,
      tz: "America/New_York",
      stream: "https://stream0.wfmu.org/freeform-128k.mp3",
      codec: "MP3",
      bitrate: 128,
      sky: ["#0b1422", "#252c40"],
      glow: "#d6ae78",
      seed: 12
    },
    {
      id: "saopaulo",
      code: "SAO",
      city: "圣保罗",
      cityEn: "SÃO PAULO",
      region: "圣保罗州 · 巴西",
      station: "Kiss FM 92.5",
      genre: "摇滚与另类",
      lat: -23.5505,
      lon: -46.6333,
      tz: "America/Sao_Paulo",
      stream: "https://playerservices.streamtheworld.com/api/livestream-redirect/RADIO_KISSFM_ADP.aac",
      codec: "AAC+",
      bitrate: 128,
      sky: ["#151320", "#35283e"],
      glow: "#e6a378",
      seed: 13
    },
    {
      id: "buenosaires",
      code: "BUE",
      city: "布宜诺斯艾利斯",
      cityEn: "BUENOS AIRES",
      region: "布宜诺斯艾利斯 · 阿根廷",
      station: "La 100 99.9",
      genre: "流行与深夜陪伴",
      lat: -34.6037,
      lon: -58.3816,
      tz: "America/Argentina/Buenos_Aires",
      stream: "https://playerservices.streamtheworld.com/api/livestream-redirect/FM999_56.mp3",
      codec: "MP3",
      bitrate: 96,
      sky: ["#10151f", "#2c2f3c"],
      glow: "#d8b175",
      seed: 14
    }
  ];

  // 按城市分组：国内城市在前（拼音序），海外按大洲顺序（亚洲→欧洲→非洲→大洋洲→北美→南美），
  // 同城台保持 RAW_STATIONS 中的相对顺序；新城市未列入时自动排到末尾。
  const CITY_GROUP_ORDER = [
    "北京", "佛山", "广州", "杭州", "上海", "深圳",
    "孟买", "湘南",
    "巴黎", "雷克雅未克", "伦敦",
    "开普敦", "拉各斯",
    "奥克兰", "悉尼",
    "洛杉矶", "纽约", "檀香山",
    "布宜诺斯艾利斯", "圣保罗"
  ];
  const ORDERED_STATIONS = RAW_STATIONS.slice().sort((a, b) => {
    const orderA = CITY_GROUP_ORDER.indexOf(a.city);
    const orderB = CITY_GROUP_ORDER.indexOf(b.city);
    return (orderA < 0 ? CITY_GROUP_ORDER.length : orderA) - (orderB < 0 ? CITY_GROUP_ORDER.length : orderB);
  });
  const FREQ_STEP = (FREQ_END - FREQ_START) / (ORDERED_STATIONS.length - 1);
  const STATIONS = ORDERED_STATIONS.map((station, index) => ({
    ...station,
    freq: Number((FREQ_START + index * FREQ_STEP).toFixed(2))
  }));
  // 缓存键由电台顺序、id 与坐标派生：增删电台、调整顺序或修改坐标时自动失效。
  const WEATHER_KEY = (() => {
    const source = STATIONS.map((station) => `${station.id}:${station.lat}:${station.lon}`).join("|");
    let hash = 0x811c9dc5;
    for (let i = 0; i < source.length; i += 1) {
      hash ^= source.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return `night-radio:weather:${(hash >>> 0).toString(16).padStart(8, "0")}`;
  })();

  const WEATHER_CODES = {
    0: { label: "晴", category: "clear" },
    1: { label: "大致晴朗", category: "clear" },
    2: { label: "局部多云", category: "cloud" },
    3: { label: "阴", category: "cloud" },
    45: { label: "雾", category: "fog" },
    48: { label: "雾凇", category: "fog" },
    51: { label: "毛毛雨", category: "rain" },
    53: { label: "毛毛雨", category: "rain" },
    55: { label: "毛毛雨", category: "rain" },
    56: { label: "冻毛毛雨", category: "rain" },
    57: { label: "冻毛毛雨", category: "rain" },
    61: { label: "小雨", category: "rain" },
    63: { label: "中雨", category: "rain" },
    65: { label: "大雨", category: "rain" },
    66: { label: "冻雨", category: "rain" },
    67: { label: "冻雨", category: "rain" },
    71: { label: "小雪", category: "snow" },
    73: { label: "中雪", category: "snow" },
    75: { label: "大雪", category: "snow" },
    77: { label: "米雪", category: "snow" },
    80: { label: "阵雨", category: "rain" },
    81: { label: "阵雨", category: "rain" },
    82: { label: "强阵雨", category: "rain" },
    85: { label: "阵雪", category: "snow" },
    86: { label: "强阵雪", category: "snow" },
    95: { label: "雷雨", category: "storm" },
    96: { label: "雷雨伴冰雹", category: "storm" },
    99: { label: "强雷雨", category: "storm" }
  };

  const WEATHER_PRESETS = [
    { key: "live", label: "实时" },
    { key: "clear", label: "晴", code: 0, temp: 18, cloud: 8 },
    { key: "partly", label: "多云", code: 2, temp: 15, cloud: 55 },
    { key: "overcast", label: "阴", code: 3, temp: 12, cloud: 94 },
    { key: "fog", label: "雾", code: 45, temp: 9, cloud: 82 },
    { key: "drizzle", label: "雨", code: 61, temp: 11, rain: 0.4, precip: 0.4, cloud: 88 },
    { key: "storm", label: "雷雨", code: 95, temp: 22, rain: 4.2, precip: 4.2, cloud: 100 },
    { key: "snow", label: "小雪", code: 71, temp: -2, cloud: 88 }
  ];

  const DAY_PRESETS = [
    { key: "auto", label: "自动", aria: "跟随当地昼夜" },
    { key: "day", label: "白天", aria: "强制白天", value: 1 },
    { key: "night", label: "夜晚", aria: "强制夜晚", value: 0 }
  ];

  // Scene mood shared by the full-screen stage and the 3D radio display
  const MOOD_BY_KIND = {
    clear: { cloud: 0.08, rain: 0, snow: 0, fog: 0, storm: 0 },
    partly: { cloud: 0.5, rain: 0, snow: 0, fog: 0, storm: 0 },
    overcast: { cloud: 0.92, rain: 0, snow: 0, fog: 0.08, storm: 0 },
    fog: { cloud: 0.86, rain: 0, snow: 0, fog: 0.92, storm: 0 },
    drizzle: { cloud: 0.8, rain: 0.3, snow: 0, fog: 0.04, storm: 0 },
    rain: { cloud: 0.94, rain: 0.6, snow: 0, fog: 0.08, storm: 0 },
    downpour: { cloud: 1, rain: 0.92, snow: 0, fog: 0.15, storm: 0 },
    storm: { cloud: 1, rain: 0.95, snow: 0, fog: 0.1, storm: 1 },
    snow: { cloud: 0.9, rain: 0, snow: 0.62, fog: 0.12, storm: 0 }
  };
  const PROGRAM_GAIN = 0.68;
  const SLEEP_OPTIONS = [30, 60, 90];
  const SLEEP_FADE_MS = 10000;
  const SLEEP_TICK_MS = 200;

  const $ = (id) => document.getElementById(id);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const pad2 = (value) => String(value).padStart(2, "0");
  const stationPos = (station) => (station.freq - DIAL_MIN) / (DIAL_MAX - DIAL_MIN);
  const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function mulberry32(seed) {
    let value = seed >>> 0;
    return () => {
      value += 0x6d2b79f5;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(hex) {
    const raw = hex.replace("#", "");
    const value = raw.length === 3
      ? raw.split("").map((char) => char + char).join("")
      : raw;
    return [
      parseInt(value.slice(0, 2), 16),
      parseInt(value.slice(2, 4), 16),
      parseInt(value.slice(4, 6), 16)
    ];
  }

  function rgba(hex, alpha) {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
  }

  function mixHex(first, second, amount) {
    const t = clamp(amount, 0, 1);
    const a = hexToRgb(first);
    const b = hexToRgb(second);
    const mixed = a.map((channel, index) => Math.round(channel + (b[index] - channel) * t));
    return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
  }

  function getWeatherInfo(code) {
    return WEATHER_CODES[Number(code)] || { label: "天气变化中", category: "other" };
  }

  function isRainWeather(code) {
    const category = getWeatherInfo(code).category;
    return category === "rain" || category === "storm";
  }

  function getRainPresence(weather) {
    if (!weather) return 0;
    const precipitation = Math.max(
      Number(weather.rain) || 0,
      Number(weather.showers) || 0,
      Number(weather.precip) || 0
    );
    return clamp(0.68 + Math.min(precipitation, 2) * 0.14, 0.68, 1);
  }

  function getMoonInfo(date) {
    const days = (date.getTime() - NEW_MOON_REF) / 86400000;
    const phase = ((days / SYNODIC_MONTH) % 1 + 1) % 1;
    const illumination = Math.round(((1 - Math.cos(TAU * phase)) / 2) * 100);

    let name = "残月";
    if (phase < 0.025 || phase >= 0.975) name = "新月";
    else if (phase < 0.225) name = "娥眉月";
    else if (phase < 0.275) name = "上弦月";
    else if (phase < 0.475) name = "盈凸月";
    else if (phase < 0.525) name = "满月";
    else if (phase < 0.725) name = "亏凸月";
    else if (phase < 0.775) name = "下弦月";

    return { phase, illumination, name };
  }

  function periodForHour(hour) {
    if (hour < 5) return "凌晨";
    if (hour < 7) return "清晨";
    if (hour < 12) return "上午";
    if (hour < 14) return "正午";
    if (hour < 18) return "午后";
    if (hour < 22) return "夜晚";
    return "深夜";
  }

  const WEEKDAY_MAP = {
    Mon: "周一",
    Tue: "周二",
    Wed: "周三",
    Thu: "周四",
    Fri: "周五",
    Sat: "周六",
    Sun: "周日"
  };
  const zoneFormatterCache = new Map();

  function getZoneFormatter(tz) {
    let formatter = zoneFormatterCache.get(tz);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat("en-GB", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
        weekday: "short"
      });
      zoneFormatterCache.set(tz, formatter);
    }
    return formatter;
  }

  function getZonedDate(tz, date) {
    const parts = {};
    for (const part of getZoneFormatter(tz).formatToParts(date)) {
      if (part.type !== "literal") parts[part.type] = part.value;
    }
    let hour = Number(parts.hour);
    if (hour === 24) hour = 0;
    return {
      year: Number(parts.year),
      month: Number(parts.month),
      day: Number(parts.day),
      hour,
      minute: Number(parts.minute),
      second: Number(parts.second),
      weekday: WEEKDAY_MAP[parts.weekday] || parts.weekday
    };
  }

  function formatOffsetSeconds(seconds) {
    if (!Number.isFinite(seconds)) return "";
    const sign = seconds < 0 ? "-" : "+";
    const absolute = Math.abs(seconds);
    return `UTC${sign}${pad2(Math.floor(absolute / 3600))}:${pad2(Math.floor((absolute % 3600) / 60))}`;
  }

  function getUtcOffsetLabel(station, weather, date) {
    if (weather && Number.isFinite(weather.utcOffset)) {
      return formatOffsetSeconds(weather.utcOffset);
    }
    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: station.tz,
        timeZoneName: "longOffset"
      }).formatToParts(date);
      const zoneName = parts.find((part) => part.type === "timeZoneName")?.value || "";
      const match = /GMT([+-])(\d{2}):?(\d{2})?/.exec(zoneName);
      if (!match) return "UTC+00:00";
      return `UTC${match[1]}${match[2]}:${match[3] || "00"}`;
    } catch (error) {
      return "";
    }
  }

  function formatCoords(lat, lon) {
    const latSide = lat >= 0 ? "N" : "S";
    const lonSide = lon >= 0 ? "E" : "W";
    return `${Math.abs(lat).toFixed(2)}°${latSide} / ${Math.abs(lon).toFixed(2)}°${lonSide}`;
  }

  function worldPosition(station) {
    return {
      x: ((station.lon + 180) / 360) * 100,
      y: ((80 - station.lat) / 136) * 100
    };
  }

  // DOM references
  const page = $("page");
  const receiver = $("console");
  const knob = $("knob");
  const knobRotor = $("knobRotor");
  const dialTrack = $("dialTrack");
  const dialNeedle = $("dialNeedle");
  const dialTicks = $("dialTicks");
  const dialStations = $("dialStations");
  const dialNumbers = $("dialNumbers");
  const frequencyReadout = $("frequency");
  const knobTicks = $("knobTicks");
  const stationName = $("stationName");
  const stationCity = $("stationCity");
  const stationGenre = $("stationGenre");
  const stationKicker = $("stationKicker");
  const onairDot = $("onairDot");
  const signalMeter = $("signalMeter");
  const signalText = $("signalText");
  const streamState = $("streamState");
  const streamNote = $("streamNote");
  const soundButton = $("soundButton");
  const soundLabel = $("soundLabel");
  const weatherPill = $("weatherPill");
  const weatherPillText = $("weatherPillText");
  const cityName = $("cityName");
  const cityEn = $("cityEn");
  const cityRegion = $("cityRegion");
  const timePeriod = $("timePeriod");
  const timeZone = $("timeZone");
  const localClock = $("localClock");
  const localSeconds = $("localSeconds");
  const localDate = $("localDate");
  const nightSceneEl = $("nightScene");
  const skyCanvas = $("skyCanvas");
  const rainCanvas = $("rainCanvas");
  const rainTag = $("rainTag");
  const sceneMood = $("sceneMood");
  const scenePhase = $("scenePhase");
  const weatherTemp = $("weatherTemp");
  const weatherDesc = $("weatherDesc");
  const weatherRain = $("weatherRain");
  const moonName = $("moonName");
  const staticCanvas = $("staticCanvas");
  const worldCoords = $("worldCoords");
  const worldViewport = $("worldViewport");
  const worldMarkers = $("worldMarkers");
  const stationJump = $("stationJump");
  const audio = $("radioAudio");
  const tapAudio = document.createElement("audio");
  tapAudio.preload = "none";
  tapAudio.playsInline = true;
  tapAudio.setAttribute("playsinline", "");
  tapAudio.setAttribute("aria-hidden", "true");
  tapAudio.crossOrigin = "anonymous";
  tapAudio.hidden = true;
  document.body.appendChild(tapAudio);
  const skinDock = $("skinDock");
  const skinToggle = $("skinToggle");
  const skinPanel = $("skinPanel");
  const skinToggleYear = $("skinToggleYear");
  const skinToggleName = $("skinToggleName");
  const skinKeys = Array.from(document.querySelectorAll(".skin-key"));
  const viewDock = $("viewDock");
  const favToggle = $("favToggle");
  const favPanel = $("favPanel");
  const favList = $("favList");
  const favEmpty = $("favEmpty");
  const favCount = $("favCount");
  const favCurrent = $("favCurrent");
  const favCurrentLabel = $("favCurrentLabel");
  const favCurrentMini = $("favCurrentMini");
  const weatherLab = $("weatherLab");
  const sleepDock = $("sleepDock");
  const sleepToggle = $("sleepToggle");
  const sleepPanel = $("sleepPanel");
  const sleepLabel = $("sleepLabel");
  const sleepRemaining = $("sleepRemaining");
  const sleepOptions = Array.from(document.querySelectorAll(".sleep-option"));
  const sleepCancel = $("sleepCancel");
  const sleepStatus = $("sleepStatus");

  // State
  const params = new URLSearchParams(window.location.search);
  const requestedStation = params.get("station");
  const requestedIndex = STATIONS.findIndex((station) => station.id === requestedStation);
  const DEFAULT_STATION_ID = "shanghai";
  const defaultIndex = Math.max(0, STATIONS.findIndex((station) => station.id === DEFAULT_STATION_ID));
  const initialIndex = requestedIndex >= 0 ? requestedIndex : defaultIndex;
  const state = {
    activeIndex: initialIndex,
    shownIndex: initialIndex,
    displayPos: stationPos(STATIONS[initialIndex]),
    rawPos: stationPos(STATIONS[initialIndex]),
    searching: false,
    dragging: false,
    hasInteracted: false,
    lockedByQuery: requestedIndex >= 0,
    autoScanDone: false,
    weatherApplied: false,
    weatherError: false,
    weather: new Array(STATIONS.length).fill(null),
    weatherOverride: null,
    dayOverride: null,
    scene: null,
    moon: getMoonInfo(new Date()),
    skin: document.documentElement.dataset.skin || "golden",
    currentPeriod: "夜晚",
    currentRain: 0,
    staticLevel: 0
  };
  const favorites = new Set(readFavorites());

  const audioState = {
    on: false,
    loading: false,
    playing: false,
    failed: false,
    pausedForTune: false,
    notice: ""
  };
  const POWER_ON_DELAY = 150;
  let userMuted = false;

  let dialPins = [];
  let worldDots = [];
  let tuneAnimation = null;
  let streamToken = 0;
  let streamTimer = 0;
  let powerOnTimer = 0;
  let reModelTimer = 0;
  let hlsInstance = null;
  let hlsRecovered = 0;
  let lastPowerOffAt = 0;
  let sleepTimer = null;
  let sleepDuck = 1;
  let lastMediaKey = "";

  // Audio routing: tapped streams run through Web Audio for live level metering.
  const audioTap = {
    ctx: null,
    source: null,
    gain: null,
    analyser: null,
    data: null,
    ready: false,
    failed: false
  };
  let activeEl = audio;
  let activeTapped = false;
  let streamGainCurrent = 0;
  let streamGainTarget = 0;
  let signalLevel = 0;
  let signalRaf = 0;
  let signalLast = 0;
  let signalEstimateTime = 0;
  let signalShownBars = -1;
  let signalLabelShown = "";
  let tuneDetuneMhz = 0;

  // Build controls and maps
  function buildKnobTicks() {
    const lines = [];
    for (let index = 0; index <= 24; index += 1) {
      const angle = ((-135 + (index / 24) * 270) * Math.PI) / 180;
      const major = index % 4 === 0;
      const innerRadius = major ? 95 : 100;
      const outerRadius = 109;
      const x1 = 120 + Math.sin(angle) * innerRadius;
      const y1 = 120 - Math.cos(angle) * innerRadius;
      const x2 = 120 + Math.sin(angle) * outerRadius;
      const y2 = 120 - Math.cos(angle) * outerRadius;
      lines.push(
        `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"${major ? ' class="is-major"' : ""}/>`
      );
    }
    knobTicks.innerHTML = lines.join("");
  }

  function buildDial() {
    const ticks = [];
    for (let step = 0; step <= 90; step += 1) {
      const freq = DIAL_MIN + step * 0.1;
      const major = Math.abs(freq - Math.round(freq)) < 0.001;
      const mid = !major && step % 5 === 0;
      ticks.push(
        `<span class="tick${major ? " is-major" : mid ? " is-mid" : ""}" style="left:${((step / 90) * 100).toFixed(3)}%"></span>`
      );
    }
    dialTicks.innerHTML = ticks.join("");

    const numbers = [];
    for (let freq = DIAL_MIN; freq <= DIAL_MAX; freq += 1) {
      const left = ((freq - DIAL_MIN) / (DIAL_MAX - DIAL_MIN)) * 100;
      numbers.push(`<span class="dial-number" style="--left:${left.toFixed(3)}%">${freq}</span>`);
    }
    dialNumbers.innerHTML = numbers.join("");

    dialStations.innerHTML = STATIONS.map((station, index) => {
      const left = stationPos(station) * 100;
      const label = `调到${station.city}，${station.station}`;
      return `<button class="station-pin" type="button" data-index="${index}" style="--left:${left.toFixed(3)}%" aria-label="${label}"><span class="pin-code">${station.code}</span><span class="pin-mark"></span></button>`;
    }).join("");
    dialPins = Array.from(dialStations.querySelectorAll(".station-pin"));

    worldMarkers.innerHTML = STATIONS.map((station, index) => {
      const position = worldPosition(station);
      const label = `${station.city}，${station.station}`;
      return `<button class="world-dot" type="button" data-index="${index}" style="--x:${position.x.toFixed(2)}%;--y:${position.y.toFixed(2)}%" aria-label="${label}"><span class="world-label">${station.city}</span></button>`;
    }).join("");
    worldDots = Array.from(worldMarkers.querySelectorAll(".world-dot"));

    stationJump.innerHTML = STATIONS.map(
      (station, index) => `<option value="${index}">${station.city} · ${station.station}</option>`
    ).join("");
  }

  // Scene renderer
  class NightScene {
    constructor(sky, rain) {
      this.sky = sky;
      this.rainCanvas = rain;
      this.skyCtx = sky.getContext("2d");
      this.rainCtx = rain.getContext("2d");
      this.stationIndex = initialIndex;
      this.moonPhase = state.moon;
      this.rainTarget = 0;
      this.rainMix = 0;
      this.day = false;
      this.w = 0;
      this.h = 0;
      this.dpr = 1;
      this.drops = [];
      this.beads = [];
      this.looping = false;
      this.raf = 0;
      this.lastTime = 0;
      this.motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.reduced = this.motionQuery.matches;
      this.onMotionChange = (event) => {
        this.reduced = event.matches;
        if (this.reduced) {
          this.stopLoop();
          this.rainMix = this.rainTarget;
          this.drawRain(0, true);
        } else if (this.rainTarget > 0.003 || this.rainMix > 0.003) {
          this.startLoop();
        }
      };
      if (this.motionQuery.addEventListener) {
        this.motionQuery.addEventListener("change", this.onMotionChange);
      }
      this.resize = this.resize.bind(this);
      if ("ResizeObserver" in window) {
        this.observer = new ResizeObserver(() => {
          if (this.resizeRaf) return;
          this.resizeRaf = requestAnimationFrame(() => {
            this.resizeRaf = 0;
            this.resize();
          });
        });
        this.observer.observe(this.sky.parentElement);
      }
      window.addEventListener("resize", this.resize);
      this.resize();
    }

    resize() {
      const rect = this.sky.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) return;
      this.w = rect.width;
      this.h = rect.height;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(this.w * this.dpr);
      const height = Math.round(this.h * this.dpr);
      for (const canvas of [this.sky, this.rainCanvas]) {
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
      }
      this.buildDrops();
      this.drawScene();
      this.drawRain(0, true);
    }

    setStation(index) {
      this.stationIndex = index;
      this.buildDrops();
      this.drawScene();
      if (this.reduced) this.drawRain(0, true);
    }

    setAtmosphere(rainTarget, day) {
      this.rainTarget = clamp(rainTarget, 0, 1);
      this.day = Boolean(day);
      this.drawScene();
      if (this.reduced) {
        this.rainMix = this.rainTarget;
        this.drawRain(0, true);
        return;
      }
      if (this.rainTarget <= 0.003 && this.rainMix <= 0.003) {
        this.rainMix = 0;
        this.clearRain();
        this.stopLoop();
        return;
      }
      this.startLoop();
    }

    buildDrops() {
      const station = STATIONS[this.stationIndex] || STATIONS[0];
      const rng = mulberry32(station.seed * 97 + 5);
      this.drops = Array.from({ length: 56 }, () => ({
        x: rng() * 1.14 - 0.07,
        y: rng() * 1.14 - 0.1,
        len: 0.055 + rng() * 0.1,
        speed: 0.7 + rng() * 0.78,
        alpha: 0.08 + rng() * 0.22,
        width: 0.55 + rng() * 0.8
      }));
      this.beads = Array.from({ length: 17 }, () => ({
        x: rng() * 1.04 - 0.02,
        y: rng() * 0.98 + 0.02,
        len: 0.018 + rng() * 0.062,
        radius: 1.2 + rng() * 2.3,
        speed: 0.004 + rng() * 0.011
      }));
    }

    clearRain() {
      const ctx = this.rainCtx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.rainCanvas.width, this.rainCanvas.height);
    }

    stopLoop() {
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.looping = false;
    }

    startLoop() {
      if (this.reduced) {
        this.rainMix = this.rainTarget;
        this.drawRain(0, true);
        return;
      }
      if (this.looping) return;
      this.looping = true;
      this.lastTime = 0;
      this.raf = requestAnimationFrame((time) => this.tick(time));
    }

    tick(time) {
      if (!this.looping) return;
      if (this.reduced) {
        this.looping = false;
        this.raf = 0;
        this.rainMix = this.rainTarget;
        this.drawRain(0, true);
        return;
      }
      if (!this.lastTime) this.lastTime = time;
      const dt = Math.min(0.05, Math.max(0.001, (time - this.lastTime) / 1000));
      this.lastTime = time;
      const blend = 1 - Math.exp(-dt * 3.2);
      this.rainMix += (this.rainTarget - this.rainMix) * blend;
      if (Math.abs(this.rainTarget - this.rainMix) < 0.0025) this.rainMix = this.rainTarget;

      if (this.rainMix > 0.003) this.drawRain(dt, false);
      else this.clearRain();

      if (this.rainMix <= 0.003 && this.rainTarget <= 0.003) {
        this.rainMix = 0;
        this.looping = false;
        this.raf = 0;
        this.clearRain();
        return;
      }
      this.raf = requestAnimationFrame((nextTime) => this.tick(nextTime));
    }

    drawScene() {
      if (this.w < 1 || this.h < 1) return;
      const ctx = this.skyCtx;
      const w = this.w;
      const h = this.h;
      const station = STATIONS[this.stationIndex];
      const rain = clamp(this.rainMix, 0, 1);
      const day = this.day ? 1 : 0;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = 1;

      let top = mixHex(station.sky[0], "#0a222b", rain * 0.68);
      let mid = mixHex(station.sky[1], "#35545d", rain * 0.48);
      if (day) {
        top = mixHex(top, "#213b49", 0.3);
        mid = mixHex(mid, "#726754", 0.3);
      }
      const low = mixHex(mid, "#061016", 0.42);
      const skyGradient = ctx.createLinearGradient(0, 0, 0, h);
      skyGradient.addColorStop(0, top);
      skyGradient.addColorStop(0.58, mid);
      skyGradient.addColorStop(1, low);
      ctx.fillStyle = skyGradient;
      ctx.fillRect(0, 0, w, h);

      const moonX = w * 0.735;
      const moonY = h * 0.295;
      const moonRadius = clamp(Math.min(w * 0.23, h * 0.225), 33, 64);
      const hazeColor = rain > 0.32 ? "#a9ced0" : station.glow;

      const skyGlow = ctx.createRadialGradient(
        moonX,
        moonY,
        moonRadius * 0.3,
        moonX,
        moonY,
        Math.max(w, h) * 0.62
      );
      skyGlow.addColorStop(0, rgba(hazeColor, 0.16 + rain * 0.06 + day * 0.03));
      skyGlow.addColorStop(0.42, rgba(hazeColor, 0.04 + rain * 0.03));
      skyGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = skyGlow;
      ctx.fillRect(0, 0, w, h);

      const rng = mulberry32(station.seed * 104729 + 17);
      const starFade = Math.pow(1 - rain * 0.95, 1.25) * (1 - day * 0.52);
      if (starFade > 0.015) {
        for (let index = 0; index < 64; index += 1) {
          const sx = rng() * w;
          const sy = rng() * h * 0.68;
          const radius = 0.38 + rng() * 1.05;
          const brightness = 0.2 + rng() * 0.62;
          ctx.beginPath();
          ctx.arc(sx, sy, radius, 0, TAU);
          ctx.fillStyle = rgba("#f3ead8", brightness * starFade);
          ctx.fill();
        }
      }

      for (let index = 0; index < 4; index += 1) {
        const cloudX = rng() * w;
        const cloudY = h * (0.16 + index * 0.105 + rng() * 0.05);
        const cloudRadius = w * (0.28 + rng() * 0.28);
        const cloudAlpha = 0.028 + rain * 0.085 + day * 0.018 + (index === 1 ? 0.018 : 0);
        const cloud = ctx.createRadialGradient(
          cloudX,
          cloudY,
          0,
          cloudX,
          cloudY,
          cloudRadius
        );
        cloud.addColorStop(0, rgba(rain > 0.4 ? "#9cbcc0" : "#cab59c", cloudAlpha));
        cloud.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.save();
        ctx.translate(cloudX, cloudY);
        ctx.scale(1, 0.25);
        ctx.translate(-cloudX, -cloudY);
        ctx.fillStyle = cloud;
        ctx.fillRect(cloudX - cloudRadius, cloudY - cloudRadius, cloudRadius * 2, cloudRadius * 2);
        ctx.restore();
      }

      this.drawMoon(ctx, moonX, moonY, moonRadius, rain, day, hazeColor);
      this.drawSkyline(ctx, w, h, station, rain);

      const bottomFade = ctx.createLinearGradient(0, h * 0.72, 0, h);
      bottomFade.addColorStop(0, "rgba(3, 7, 9, 0)");
      bottomFade.addColorStop(1, "rgba(3, 7, 9, 0.78)");
      ctx.fillStyle = bottomFade;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
    }

    drawMoon(ctx, cx, cy, radius, rain, day, haloColor) {
      const phase = this.moonPhase ? this.moonPhase.phase : 0.35;
      const station = STATIONS[this.stationIndex];
      ctx.save();
      if (station && station.lat < 0) {
        ctx.translate(cx, 0);
        ctx.scale(-1, 1);
        ctx.translate(-cx, 0);
      }
      const halo = ctx.createRadialGradient(
        cx,
        cy,
        radius * 0.55,
        cx,
        cy,
        radius * 3.1
      );
      halo.addColorStop(0, rgba(haloColor, 0.21 + rain * 0.04 - day * 0.04));
      halo.addColorStop(0.35, rgba(haloColor, 0.085 + rain * 0.025));
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(cx - radius * 3.2, cy - radius * 3.2, radius * 6.4, radius * 6.4);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, TAU);
      ctx.fillStyle = day ? "#1a272b" : "#0e1b21";
      ctx.fill();
      ctx.restore();

      const cosine = Math.cos(TAU * phase);
      const ellipseRadius = Math.max(0.001, Math.abs(cosine) * radius);

      const traceLitPath = () => {
        ctx.beginPath();
        if (phase <= 0.5) {
          ctx.arc(cx, cy, radius, -Math.PI / 2, Math.PI / 2, false);
        } else {
          ctx.arc(cx, cy, radius, -Math.PI / 2, Math.PI / 2, true);
        }
        ctx.ellipse(
          cx,
          cy,
          ellipseRadius,
          radius,
          0,
          Math.PI / 2,
          -Math.PI / 2,
          cosine >= 0
        );
        ctx.closePath();
      };

      const lit = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
      lit.addColorStop(0, "#f3e7cf");
      lit.addColorStop(0.58, "#d9c9ad");
      lit.addColorStop(1, "#aa987e");

      ctx.save();
      traceLitPath();
      ctx.fillStyle = lit;
      ctx.globalAlpha = 0.95 - rain * 0.12;
      ctx.fill();
      ctx.globalAlpha = 1;
      traceLitPath();
      ctx.clip();

      const craters = [
        [-0.27, -0.24, 0.19],
        [-0.08, 0.26, 0.16],
        [0.24, 0.1, 0.13],
        [0.07, -0.38, 0.09],
        [-0.09, -0.04, 0.1],
        [0.36, -0.27, 0.075]
      ];
      for (const [cxRatio, cyRatio, crRatio] of craters) {
        ctx.beginPath();
        ctx.arc(cx + cxRatio * radius, cy + cyRatio * radius, crRatio * radius, 0, TAU);
        ctx.fillStyle = rgba("#564632", 0.105 + rain * 0.02);
        ctx.fill();
      }
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, TAU);
      ctx.strokeStyle = rgba("#f5e7cc", 0.22 - rain * 0.06);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    drawSkyline(ctx, w, h, station, rain) {
      const rng = mulberry32(station.seed * 7919 + 321);

      const layer = (base, maxHeight, color, alpha, windows) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        let x = -w * 0.025;
        while (x < w + w * 0.03) {
          const buildingWidth = w * (0.035 + rng() * 0.062);
          const buildingHeight = h * (0.07 + rng() * maxHeight);
          const top = base - buildingHeight;
          ctx.fillStyle = color;
          ctx.fillRect(x, top, buildingWidth + 1, buildingHeight + 5);

          if (rng() > 0.58) {
            ctx.fillRect(
              x + buildingWidth * 0.18,
              top - h * 0.018,
              buildingWidth * 0.64,
              h * 0.023
            );
          }
          if (rng() > 0.8) {
            ctx.fillRect(
              x + buildingWidth * (0.28 + rng() * 0.42),
              top - h * 0.055,
              1.2,
              h * 0.058
            );
          }

          if (windows) {
            const cols = Math.max(1, Math.floor(buildingWidth / 9));
            const rows = Math.max(1, Math.floor(buildingHeight / 11));
            const gapX = buildingWidth / (cols + 1);
            const windowColor = mixHex("#d3ad75", "#a8ced1", rain * 0.24);
            for (let col = 0; col < cols; col += 1) {
              for (let row = 0; row < rows; row += 1) {
                if (rng() > 0.77) {
                  ctx.fillStyle = rgba(windowColor, 0.26 + rng() * 0.32 + rain * 0.06);
                  ctx.fillRect(
                    x + gapX * (col + 1) - 1.1,
                    top + 8 + row * 9.5,
                    2.2,
                    2.5
                  );
                }
              }
            }
          }
          x += buildingWidth - rng() * 2.2;
        }
        ctx.restore();
      };

      const backColor = mixHex(station.sky[1], "#8ea3a1", 0.24 + rain * 0.08);
      layer(h * 0.89, 0.1, backColor, 0.72, false);
      layer(h * 0.985, 0.165, "#03080a", 0.98, true);

      const mist = ctx.createLinearGradient(0, h * 0.73, 0, h * 0.96);
      mist.addColorStop(0, "rgba(3, 7, 9, 0)");
      mist.addColorStop(0.6, rgba(rain > 0.35 ? "#1b343b" : "#0a1215", 0.45));
      mist.addColorStop(1, "rgba(3, 7, 9, 0.78)");
      ctx.fillStyle = mist;
      ctx.fillRect(0, h * 0.73, w, h * 0.27);
    }

    drawRain(dt, staticFrame) {
      if (this.w < 1 || this.h < 1) return;
      const ctx = this.rainCtx;
      const w = this.w;
      const h = this.h;
      const rain = clamp(this.rainMix, 0, 1);
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (rain <= 0.002) return;

      const animate = dt > 0 && !this.reduced && !staticFrame;
      if (animate) {
        for (const drop of this.drops) {
          drop.x -= drop.speed * dt * 0.096;
          drop.y += drop.speed * dt * 0.56;
          if (drop.y > 1.12) {
            drop.y = -0.08;
            drop.x = (drop.x + 0.37) % 1.08;
          }
          if (drop.x < -0.08) drop.x += 1.1;
        }
        for (const bead of this.beads) {
          bead.y += bead.speed * dt;
          if (bead.y > 1.035) {
            bead.y = -0.025;
            bead.x = (bead.x + 0.28) % 1.03;
          }
        }
      }

      ctx.lineCap = "round";
      for (const drop of this.drops) {
        const startX = drop.x * w;
        const startY = drop.y * h;
        const slope = 0.034 + drop.speed * 0.018;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(startX - slope * w * (drop.len / 0.1), startY + drop.len * h);
        ctx.strokeStyle = rgba("#bcdde0", drop.alpha * rain);
        ctx.lineWidth = drop.width;
        ctx.stroke();
      }

      for (const bead of this.beads) {
        const x = bead.x * w;
        const y = bead.y * h;
        const trailLength = bead.len * h;
        const trail = ctx.createLinearGradient(x, y - trailLength, x, y);
        trail.addColorStop(0, "rgba(188, 221, 224, 0)");
        trail.addColorStop(1, rgba("#bcdde0", 0.115 * rain));
        ctx.beginPath();
        ctx.moveTo(x, y - trailLength);
        ctx.lineTo(x, y);
        ctx.strokeStyle = trail;
        ctx.lineWidth = Math.max(0.7, bead.radius * 0.36);
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(x, y, bead.radius * 1.05, bead.radius * 1.55, 0, 0, TAU);
        ctx.fillStyle = rgba("#c5e2e3", 0.18 * rain);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x - bead.radius * 0.28, y - bead.radius * 0.4, Math.max(0.5, bead.radius * 0.3), 0, TAU);
        ctx.fillStyle = rgba("#f0ffff", 0.34 * rain);
        ctx.fill();
      }

      const glassSheen = ctx.createLinearGradient(0, 0, 0, h);
      glassSheen.addColorStop(0, rgba("#b4d8dc", 0.02 * rain));
      glassSheen.addColorStop(0.7, "rgba(0, 0, 0, 0)");
      glassSheen.addColorStop(1, rgba("#8fb9be", 0.08 * rain));
      ctx.fillStyle = glassSheen;
      ctx.fillRect(0, 0, w, h);
    }

    setMoon(moon) {
      this.moonPhase = moon;
      this.drawScene();
    }
  }

  // One shared AudioContext for sfx, noise bed and level metering
  const audioHub = { ctx: null, failed: false };
  function sharedAudioContext() {
    if (audioHub.ctx && audioHub.ctx.state !== "closed") return audioHub.ctx;
    if (audioHub.failed) return null;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      audioHub.failed = true;
      return null;
    }
    try {
      audioHub.ctx = new AudioContextClass();
      return audioHub.ctx;
    } catch (error) {
      audioHub.failed = true;
      return null;
    }
  }

  // Web Audio noise bed + shortwave tuning synthesis
  class NoiseBed {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.limiter = null;
      this.noiseBuffer = null;
      this.staticGain = null;
      this.rainGain = null;
      this.whistleGain = null;
      this.whistleFlutter = null;
      this.whistleAirFilter = null;
      this.whistleFm = null;
      this.whistleOsc = null;
      this.whistleOsc2 = null;
      this.whistleHarmonic = null;
      this.staticLevel = -1;
      this.rainLevel = -1;
      this.duck = 1;
      this.whistleHz = 0;
      this.whistleBaseHz = 80;
      this.whistleBeatHz = 4;
      this.whistleDrift = 0;
      this.whistleTarget = 0;
      this.whistleLastDist = -1;
      this.flutterPhase = 0;
      this.wobbleTimer = 0;
      this.enabled = false;
    }

    makeNoiseBuffer(context) {
      if (this.noiseBuffer && this.noiseBuffer.sampleRate === context.sampleRate) return this.noiseBuffer;
      const length = Math.floor(context.sampleRate * 3);
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) {
        data[index] = (Math.random() * 2 - 1) * 0.65;
      }
      this.noiseBuffer = buffer;
      return buffer;
    }

    makeNoise(context, destination, highpass, lowpass) {
      const source = context.createBufferSource();
      source.buffer = this.makeNoiseBuffer(context);
      source.loop = true;
      const hpf = context.createBiquadFilter();
      hpf.type = "highpass";
      hpf.frequency.value = highpass;
      const lpf = context.createBiquadFilter();
      lpf.type = "lowpass";
      lpf.frequency.value = lowpass;
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(hpf);
      hpf.connect(lpf);
      lpf.connect(gain);
      gain.connect(destination);
      source.start();
      return gain;
    }

    ensure() {
      if (this.ctx) return true;
      const context = sharedAudioContext();
      if (!context) return false;
      try {
        this.ctx = context;
        this.master = this.ctx.createGain();
        this.master.gain.value = 0;
        if (typeof this.ctx.createDynamicsCompressor === "function") {
          this.limiter = this.ctx.createDynamicsCompressor();
          this.limiter.threshold.value = -14;
          this.limiter.knee.value = 10;
          this.limiter.ratio.value = 5;
          this.limiter.attack.value = 0.004;
          this.limiter.release.value = 0.16;
          this.master.connect(this.limiter);
          this.limiter.connect(this.ctx.destination);
        } else {
          this.master.connect(this.ctx.destination);
        }
        this.staticGain = this.makeNoise(this.ctx, this.master, 560, 3400);
        this.rainGain = this.makeNoise(this.ctx, this.master, 900, 5200);
        // Shortwave heterodyne: two beating carriers, a strained harmonic, breathy air noise and noisy FM.
        this.whistleGain = this.ctx.createGain();
        this.whistleGain.gain.value = 0;
        this.whistleFlutter = this.ctx.createGain();
        this.whistleFlutter.gain.value = 0.78;
        this.whistleGain.connect(this.whistleFlutter);
        this.whistleFlutter.connect(this.master);

        const carrierGain1 = this.ctx.createGain();
        carrierGain1.gain.value = 0.5;
        this.whistleOsc = this.ctx.createOscillator();
        this.whistleOsc.type = "sine";
        this.whistleOsc.frequency.value = 80;
        this.whistleOsc.connect(carrierGain1);
        carrierGain1.connect(this.whistleGain);
        this.whistleOsc.start();

        const carrierGain2 = this.ctx.createGain();
        carrierGain2.gain.value = 0.42;
        this.whistleOsc2 = this.ctx.createOscillator();
        this.whistleOsc2.type = "sine";
        this.whistleOsc2.frequency.value = 84;
        this.whistleOsc2.connect(carrierGain2);
        carrierGain2.connect(this.whistleGain);
        this.whistleOsc2.start();

        this.whistleHarmonic = this.ctx.createOscillator();
        this.whistleHarmonic.type = "sine";
        this.whistleHarmonic.frequency.value = 190;
        const harmonicGain = this.ctx.createGain();
        harmonicGain.gain.value = 0.14;
        this.whistleHarmonic.connect(harmonicGain);
        harmonicGain.connect(this.whistleGain);
        this.whistleHarmonic.start();

        const air = this.ctx.createBufferSource();
        air.buffer = this.makeNoiseBuffer(this.ctx);
        air.loop = true;
        this.whistleAirFilter = this.ctx.createBiquadFilter();
        this.whistleAirFilter.type = "bandpass";
        this.whistleAirFilter.frequency.value = 360;
        this.whistleAirFilter.Q.value = 2.6;
        const airGain = this.ctx.createGain();
        airGain.gain.value = 0.34;
        air.connect(this.whistleAirFilter);
        this.whistleAirFilter.connect(airGain);
        airGain.connect(this.whistleGain);
        air.start(0, Math.random() * 2);

        const fmNoise = this.ctx.createBufferSource();
        fmNoise.buffer = this.makeNoiseBuffer(this.ctx);
        fmNoise.loop = true;
        const fmLowpass = this.ctx.createBiquadFilter();
        fmLowpass.type = "lowpass";
        fmLowpass.frequency.value = 7;
        this.whistleFm = this.ctx.createGain();
        this.whistleFm.gain.value = 0;
        fmNoise.connect(fmLowpass);
        fmLowpass.connect(this.whistleFm);
        this.whistleFm.connect(this.whistleOsc.frequency);
        this.whistleFm.connect(this.whistleOsc2.frequency);
        this.whistleFm.connect(this.whistleHarmonic.frequency);
        fmNoise.start(0, Math.random() * 2);
        return true;
      } catch (error) {
        this.ctx = null;
        this.master = null;
        this.limiter = null;
        this.noiseBuffer = null;
        return false;
      }
    }

    enable() {
      if (!this.ensure()) return;
      this.enabled = true;
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0.92 * this.duck, now, 0.08);
      this.apply();
    }

    disable() {
      this.enabled = false;
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0, now, 0.06);
      this.duck = 1;
      this.clearTuning();
    }

    setStatic(level) {
      let next = clamp(level, 0, 1);
      if (next < 0.004) next = 0;
      if (Math.abs(next - this.staticLevel) < 0.004) return;
      this.staticLevel = next;
      this.apply();
    }

    setRain(level) {
      const next = clamp(level, 0, 1);
      if (Math.abs(next - this.rainLevel) < 0.004) return;
      this.rainLevel = next;
      this.apply();
    }

    setDuck(level) {
      const next = clamp(level, 0, 1);
      this.duck = next;
      if (!this.ctx || !this.master || !this.enabled) return;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0.92 * next, now, 0.07);
    }

    setTuning(distanceMhz) {
      const dist = Math.max(0, Number(distanceMhz) || 0);
      if (dist <= LOCK_MHZ) {
        this.clearTuning();
        return;
      }
      const gapSpan = Math.max(0.01, FREQ_STEP * 0.5 - LOCK_MHZ);
      const t = clamp((dist - LOCK_MHZ) / gapSpan, 0, 1.3);
      const baseHz = 80 + dist * 6200;
      const whistleLevel = clamp(Math.pow(Math.min(1, t), 0.72) * 0.058, 0, 0.058);
      this.whistleHz = Math.round(baseHz);
      this.whistleBaseHz = baseHz;
      this.whistleTarget = whistleLevel;
      if (this.whistleLastDist < 0 || Math.abs(dist - this.whistleLastDist) > 0.06) {
        this.whistleLastDist = dist;
        this.whistleDrift = (Math.random() - 0.5) * baseHz * 0.02;
        this.whistleBeatHz = 3 + Math.min(13, baseHz * 0.007) + Math.random() * 2.6;
      }
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const peak = Math.max(40, baseHz + this.whistleDrift);
      this.whistleOsc.frequency.setTargetAtTime(peak, now, 0.03);
      this.whistleOsc2.frequency.setTargetAtTime(peak + this.whistleBeatHz, now, 0.03);
      this.whistleHarmonic.frequency.setTargetAtTime(peak * 2.37, now, 0.045);
      this.whistleAirFilter.frequency.setTargetAtTime(clamp(peak * 2.1 + 260, 240, 9000), now, 0.05);
      this.whistleFm.gain.setTargetAtTime(baseHz * 1.5 + 80, now, 0.09);
      this.whistleGain.gain.setTargetAtTime(whistleLevel, now, 0.055);
      this.startWobble();
    }

    startWobble() {
      if (this.wobbleTimer) return;
      const tick = () => {
        this.wobbleTimer = 0;
        if (!this.ctx || !this.enabled || this.whistleTarget <= 0.0005) return;
        const now = this.ctx.currentTime;
        const base = this.whistleBaseHz;
        this.whistleDrift = this.whistleDrift * 0.72 + (Math.random() - 0.5) * (base * 0.04 + 8);
        this.whistleBeatHz = clamp(this.whistleBeatHz + (Math.random() - 0.5) * 2.4, 2.2, 17);
        const drift = this.whistleDrift;
        const peak = Math.max(40, base + drift);
        this.whistleOsc.frequency.setTargetAtTime(peak, now, 0.035);
        this.whistleOsc2.frequency.setTargetAtTime(peak + this.whistleBeatHz, now, 0.035);
        this.whistleHarmonic.frequency.setTargetAtTime(peak * 2.37, now, 0.05);
        this.whistleAirFilter.frequency.setTargetAtTime(clamp(peak * 2.1 + 260, 240, 9000), now, 0.06);
        this.flutterPhase += 0.55 + Math.random() * 1.1;
        let flutter = 0.78 + 0.17 * Math.sin(this.flutterPhase) + 0.09 * Math.sin(this.flutterPhase * 2.63 + 1.3);
        if (Math.random() < 0.16) flutter *= 0.45 + Math.random() * 0.3;
        this.whistleFlutter.gain.setTargetAtTime(clamp(flutter, 0.18, 1.05), now, 0.045);
        this.wobbleTimer = window.setTimeout(tick, 65 + Math.random() * 115);
      };
      this.wobbleTimer = window.setTimeout(tick, 45);
    }

    stopWobble() {
      if (!this.wobbleTimer) return;
      window.clearTimeout(this.wobbleTimer);
      this.wobbleTimer = 0;
    }

    clearTuning() {
      this.whistleTarget = 0;
      this.whistleLastDist = -1;
      this.stopWobble();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.whistleGain.gain.setTargetAtTime(0, now, 0.06);
    }

    apply() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const staticTarget = 0.008 + clamp(this.staticLevel, 0, 1) * 0.13;
      const rainTarget = clamp(this.rainLevel || 0, 0, 1) * 0.02;
      this.staticGain.gain.setTargetAtTime(staticTarget, now, 0.045);
      this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.25);
    }

    getTuningInfo() {
      return {
        whistleHz: this.whistleHz,
        whistleLevel: this.whistleTarget || 0,
        whistleDrift: Math.round(this.whistleDrift * 10) / 10,
        whistleBeatHz: Math.round(this.whistleBeatHz * 100) / 100,
        staticLevel: clamp(this.staticLevel || 0, 0, 1)
      };
    }
  }

  // Mechanical click / ratchet synthesis for knob and power switch
  class TactileSfx {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noise = null;
      this.lastTickPos = null;
    }

    ensure() {
      if (this.ctx) return true;
      const context = sharedAudioContext();
      if (!context) return false;
      try {
        this.ctx = context;
        this.master = this.ctx.createGain();
        this.master.gain.value = 1;
        if (typeof this.ctx.createDynamicsCompressor === "function") {
          this.limiter = this.ctx.createDynamicsCompressor();
          this.limiter.threshold.value = -9;
          this.limiter.knee.value = 8;
          this.limiter.ratio.value = 4;
          this.limiter.attack.value = 0.002;
          this.limiter.release.value = 0.12;
          this.master.connect(this.limiter);
          this.limiter.connect(this.ctx.destination);
        } else {
          this.master.connect(this.ctx.destination);
        }
        const length = Math.floor(this.ctx.sampleRate * 0.4);
        const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let index = 0; index < length; index += 1) {
          data[index] = Math.random() * 2 - 1;
        }
        this.noise = buffer;
        return true;
      } catch (error) {
        this.ctx = null;
        this.master = null;
        this.limiter = null;
        this.noise = null;
        return false;
      }
    }

    unlock() {
      if (!this.ensure()) return;
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    }

    ready() {
      if (!this.ensure()) return false;
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return true;
    }

    burst({ when = 0, duration = 0.03, gain = 0.12, frequency = 1600, q = 1.4 }) {
      const ctx = this.ctx;
      const source = ctx.createBufferSource();
      source.buffer = this.noise;
      source.loop = false;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const amp = ctx.createGain();
      const start = ctx.currentTime + when;
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.exponentialRampToValueAtTime(gain, start + 0.002);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      source.connect(filter);
      filter.connect(amp);
      amp.connect(this.master);
      source.start(start, Math.random() * 0.3, duration + 0.02);
    }

    tone({ when = 0, duration = 0.05, gain = 0.08, from = 200, to = 90, type = "sine" }) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = type;
      const amp = ctx.createGain();
      const start = ctx.currentTime + when;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.exponentialRampToValueAtTime(gain, start + 0.004);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(amp);
      amp.connect(this.master);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    }

    hum({ when = 0, duration = 0.8, gain = 0.05, freq = 50 }) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const amp = ctx.createGain();
      const start = ctx.currentTime + when;
      const peakAt = start + Math.min(0.28, duration * 0.35);
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.linearRampToValueAtTime(gain, peakAt);
      amp.gain.setValueAtTime(gain, start + duration * 0.55);
      amp.gain.linearRampToValueAtTime(0.0001, start + duration);
      osc.connect(amp);
      amp.connect(this.master);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    }

    trackKnob(position) {
      if (this.lastTickPos === null) {
        this.lastTickPos = position;
        return;
      }
      const delta = position - this.lastTickPos;
      const step = 0.019;
      if (Math.abs(delta) < step) return;
      const direction = Math.sign(delta);
      const steps = Math.floor(Math.abs(delta) / step);
      this.lastTickPos += direction * steps * step;
      if (!this.ctx || this.ctx.state !== "running") return;
      const pitch = 3100 + Math.random() * 800 + direction * 260;
      this.burst({ duration: 0.016, gain: 0.3, frequency: pitch, q: 2.4 });
      this.burst({ duration: 0.03, gain: 0.17, frequency: 880 + Math.random() * 160, q: 1.1 });
      this.tone({ duration: 0.034, gain: 0.11, from: 215, to: 82, type: "triangle" });
    }

    detent() {
      if (!this.ready()) return;
      this.burst({ duration: 0.03, gain: 0.52, frequency: 2400, q: 1.0 });
      this.burst({ duration: 0.05, gain: 0.4, frequency: 520, q: 1.0 });
      this.tone({ duration: 0.085, gain: 0.34, from: 230, to: 74, type: "sine" });
      this.tone({ duration: 0.03, gain: 0.2, from: 3500, to: 1100, type: "triangle" });
    }

    powerOn(profile = "tube", hot = false) {
      if (!this.ready()) return;
      this.burst({ duration: 0.014, gain: 0.58, frequency: 3100, q: 0.9 });
      this.burst({ duration: 0.034, gain: 0.46, frequency: 1200, q: 1.0 });
      this.tone({ duration: 0.11, gain: 0.42, from: 155, to: 56, type: "sine" });
      this.tone({ duration: 0.03, gain: 0.2, from: 2700, to: 1250, type: "triangle" });
      this.burst({ when: 0.07, duration: 0.05, gain: 0.26, frequency: 4200, q: 1.2 });
      this.tone({ when: 0.07, duration: 0.34, gain: 0.14, from: 88, to: 104, type: "sine" });
      if (profile === "tube") {
        const duration = hot ? 0.5 : 1.55;
        this.hum({ when: 0.05, duration, gain: hot ? 0.034 : 0.06, freq: 50 });
        this.hum({ when: 0.1, duration: duration * 0.9, gain: hot ? 0.016 : 0.026, freq: 100 });
        this.hum({ when: 0.16, duration: duration * 0.55, gain: 0.011, freq: 150 });
        if (!hot) {
          this.tone({ when: 0.08, duration: 0.3, gain: 0.045, from: 2600, to: 3100, type: "sine" });
          this.burst({ when: 0.26 + Math.random() * 0.28, duration: 0.028, gain: 0.085, frequency: 3200, q: 2.2 });
          this.burst({ when: 0.74 + Math.random() * 0.36, duration: 0.02, gain: 0.055, frequency: 1900, q: 2.0 });
        }
      } else if (profile === "crt") {
        const duration = hot ? 0.22 : 0.5;
        this.hum({ when: 0.02, duration, gain: 0.04, freq: 62 });
        this.tone({ when: 0.02, duration: 0.2, gain: 0.03, from: 72, to: 118, type: "sine" });
        this.tone({ when: 0.05, duration: 0.32, gain: 0.025, from: 5200, to: 14600, type: "sine" });
      }
    }

    powerOff(profile = "tube") {
      if (!this.ready()) return;
      this.burst({ duration: 0.016, gain: 0.5, frequency: 2200, q: 0.9 });
      this.burst({ duration: 0.036, gain: 0.38, frequency: 900, q: 1.0 });
      this.tone({ duration: 0.12, gain: 0.4, from: 138, to: 42, type: "sine" });
      this.tone({ duration: 0.034, gain: 0.18, from: 1650, to: 600, type: "triangle" });
      if (profile === "tube") {
        this.tone({ when: 0.04, duration: 0.36, gain: 0.05, from: 66, to: 28, type: "sine" });
      } else if (profile === "crt") {
        this.tone({ when: 0.03, duration: 0.22, gain: 0.03, from: 3200, to: 160, type: "sine" });
      }
    }
  }

  // Canvas static overlay
  class StaticField {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.canvas.width = 260;
      this.canvas.height = 150;
      this.current = 0;
      this.target = 0;
      this.looping = false;
      this.raf = 0;
      this.lastTime = 0;
    }

    set(level) {
      this.target = clamp(level, 0, 1);
      if (!this.looping && this.target > 0.002) {
        this.looping = true;
        this.lastTime = 0;
        this.raf = requestAnimationFrame((time) => this.frame(time));
      }
    }

    burst(level) {
      this.target = Math.max(this.target, level);
      if (!this.looping) {
        this.looping = true;
        this.lastTime = 0;
        this.raf = requestAnimationFrame((time) => this.frame(time));
      }
    }

    frame(time) {
      if (!this.lastTime) this.lastTime = time;
      const dt = Math.min(0.05, Math.max(0.001, (time - this.lastTime) / 1000));
      this.lastTime = time;
      const blend = 1 - Math.exp(-dt * 12);
      this.current += (this.target - this.current) * blend;
      if (this.current < 0.002 && this.target < 0.002) {
        this.current = 0;
        this.target = 0;
        this.looping = false;
        this.raf = 0;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        return;
      }
      this.draw();
      this.raf = requestAnimationFrame((nextTime) => this.frame(nextTime));
    }

    draw() {
      const w = this.canvas.width;
      const h = this.canvas.height;
      const image = this.ctx.createImageData(w, h);
      const data = image.data;
      const level = clamp(this.current, 0, 1);
      const rowNoise = new Float32Array(h);
      for (let y = 0; y < h; y += 1) rowNoise[y] = 0.75 + Math.random() * 0.55;

      for (let y = 0; y < h; y += 1) {
        const rowStrength = rowNoise[y] * (y % 3 === 0 ? 0.74 : 1);
        for (let x = 0; x < w; x += 1) {
          const index = (y * w + x) * 4;
          const random = Math.random();
          const value = random > 0.52 ? 248 : 150 + Math.floor(random * 58);
          data[index] = value;
          data[index + 1] = Math.max(0, value - 10);
          data[index + 2] = Math.max(0, value - 25);
          data[index + 3] = Math.floor(Math.random() * 255 * level * rowStrength * 0.58);
        }
      }
      this.ctx.putImageData(image, 0, 0);

      if (level > 0.38) {
        this.ctx.fillStyle = rgba("#f4ead8", 0.08 * level);
        const bandCount = 2 + Math.floor(Math.random() * 3);
        for (let index = 0; index < bandCount; index += 1) {
          const y = Math.random() * h;
          const bandHeight = 1 + Math.random() * 3;
          this.ctx.fillRect(Math.random() * -40, y, w + 80, bandHeight);
        }
      }
    }
  }

  const nightScene = new NightScene(skyCanvas, rainCanvas);
  nightScene.setMoon(state.moon);
  const noiseBed = new NoiseBed();
  const sfx = new TactileSfx();
  const staticField = new StaticField(staticCanvas);

  // Weather helpers
  function effectiveWeather(index) {
    return state.weatherOverride || state.weather[index] || null;
  }

  function weatherOverrideEntry(preset) {
    return {
      temp: preset.temp,
      code: preset.code,
      isDay: null,
      precip: preset.precip || 0,
      rain: preset.rain || 0,
      showers: 0,
      cloud: preset.cloud || 0,
      wind: 0,
      utcOffset: null,
      label: preset.label,
      key: preset.key
    };
  }

  function weatherMoodFor(weather) {
    if (!weather) return { kind: "clear", ...MOOD_BY_KIND.clear };
    const info = getWeatherInfo(weather.code);
    const precip = Math.max(Number(weather.rain) || 0, Number(weather.showers) || 0, Number(weather.precip) || 0);
    const cloudRaw = Number(weather.cloud);
    const cloudPct = Number.isFinite(cloudRaw) ? cloudRaw : null;
    const code = Number(weather.code);
    let kind;
    if (info.category === "storm") kind = "storm";
    else if (info.category === "snow") kind = "snow";
    else if (info.category === "fog") kind = "fog";
    else if (info.category === "rain") {
      if (code === 65 || code === 82 || precip >= 2.2) kind = "downpour";
      else if (code === 63 || code === 81 || code === 66 || code === 67 || precip >= 0.9) kind = "rain";
      else kind = "drizzle";
    } else if (info.category === "cloud") {
      kind = code === 3 || (cloudPct !== null && cloudPct >= 80) ? "overcast" : "partly";
    } else if (cloudPct !== null && cloudPct >= 80) {
      kind = "overcast";
    } else if (cloudPct !== null && cloudPct >= 40) {
      kind = "partly";
    } else {
      kind = "clear";
    }
    return { kind, ...MOOD_BY_KIND[kind] };
  }

  function computeSceneMood(index) {
    const station = STATIONS[index];
    const weather = effectiveWeather(index);
    const now = new Date();
    const zoned = getZonedDate(station.tz, now);
    const isDay = state.dayOverride === 0 || state.dayOverride === 1
      ? state.dayOverride === 1
      : weather && (weather.isDay === 0 || weather.isDay === 1)
        ? weather.isDay === 1
        : zoned.hour >= 6 && zoned.hour < 18;
    return { ...weatherMoodFor(weather), day: isDay ? 1 : 0 };
  }

  function setupWeatherLab() {
    if (!weatherLab) return;
    const fragment = document.createDocumentFragment();
    WEATHER_PRESETS.forEach((preset) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "weather-lab-key";
      button.dataset.weather = preset.key;
      button.textContent = preset.label;
      button.setAttribute("aria-pressed", preset.key === "live" ? "true" : "false");
      button.setAttribute("aria-label", preset.key === "live" ? "天气：跟随实时天气" : `天气：${preset.label}`);
      button.addEventListener("click", () => {
        state.weatherOverride = preset.key === "live" ? null : weatherOverrideEntry(preset);
        weatherLab.querySelectorAll(".weather-lab-key").forEach((key) => {
          key.setAttribute("aria-pressed", key === button ? "true" : "false");
        });
        applyStationWeather(state.shownIndex);
      });
      fragment.appendChild(button);
    });
    const separator = document.createElement("span");
    separator.className = "weather-lab-sep";
    separator.setAttribute("aria-hidden", "true");
    fragment.appendChild(separator);
    DAY_PRESETS.forEach((preset) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "weather-lab-key weather-lab-daykey";
      button.dataset.daykind = preset.key;
      button.textContent = preset.label;
      button.setAttribute("aria-pressed", preset.key === "auto" ? "true" : "false");
      button.setAttribute("aria-label", `昼夜：${preset.aria}`);
      button.addEventListener("click", () => {
        state.dayOverride = preset.key === "auto" ? null : preset.value;
        weatherLab.querySelectorAll(".weather-lab-daykey").forEach((key) => {
          key.setAttribute("aria-pressed", key === button ? "true" : "false");
        });
        applyStationWeather(state.shownIndex);
      });
      fragment.appendChild(button);
    });
    weatherLab.appendChild(fragment);
    weatherLab.hidden = false;
  }

  function setWeatherPill(kind, text) {
    weatherPill.dataset.state = kind;
    weatherPillText.textContent = text;
  }

  function readWeatherCache() {
    try {
      const raw = window.localStorage.getItem(WEATHER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.data) || parsed.data.length !== STATIONS.length) return null;
      return parsed;
    } catch (error) {
      return null;
    }
  }

  function writeWeatherCache(data) {
    try {
      window.localStorage.setItem(
        WEATHER_KEY,
        JSON.stringify({ savedAt: Date.now(), data })
      );
    } catch (error) {
      // Storage can be disabled for local files; the live data still works.
    }
  }

  async function fetchWeatherData() {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", STATIONS.map((station) => station.lat).join(","));
    url.searchParams.set("longitude", STATIONS.map((station) => station.lon).join(","));
    url.searchParams.set(
      "current",
      "temperature_2m,weather_code,is_day,precipitation,rain,showers,cloud_cover,wind_speed_10m"
    );
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("forecast_days", "1");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 13000);
    try {
      const response = await fetch(url.toString(), { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error(`Weather request failed: ${response.status}`);
      const raw = await response.json();
      const rows = Array.isArray(raw) ? raw : [raw];
      return STATIONS.map((station, index) => {
        const row = rows[index];
        if (!row || !row.current) return null;
        const current = row.current;
        return {
          temp: Number(current.temperature_2m),
          code: Number(current.weather_code),
          isDay: Number(current.is_day),
          precip: Number(current.precipitation) || 0,
          rain: Number(current.rain) || 0,
          showers: Number(current.showers) || 0,
          cloud: Number(current.cloud_cover) || 0,
          wind: Number(current.wind_speed_10m) || 0,
          utcOffset: Number.isFinite(row.utc_offset_seconds) ? row.utc_offset_seconds : null
        };
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  function chooseRainyStation() {
    const candidates = [];
    STATIONS.forEach((station, index) => {
      const weather = state.weather[index];
      if (weather && isRainWeather(weather.code)) {
        const hour = getZonedDate(station.tz, new Date()).hour;
        candidates.push({ index, night: hour >= 0 && hour < 5, precip: Number(weather.precip) || 0 });
      }
    });
    if (!candidates.length) return -1;
    candidates.sort((a, b) => Number(b.night) - Number(a.night) || b.precip - a.precip);
    return candidates[0].index;
  }

  // Dial / tuning
  function clearTuneAnimation() {
    if (tuneAnimation) {
      cancelAnimationFrame(tuneAnimation.raf);
      tuneAnimation = null;
    }
  }

  function setVisualPosition(position, { ariaText = "", dragging = false } = {}) {
    const next = clamp(position, 0, 1);
    state.displayPos = next;
    const freq = DIAL_MIN + next * (DIAL_MAX - DIAL_MIN);
    frequencyReadout.textContent = freq.toFixed(2).padStart(5, "0");
    dialTrack.style.setProperty("--pos", `${(next * 100).toFixed(4)}%`);
    knobRotor.style.transform = `rotate(${(-135 + next * 270).toFixed(2)}deg)`;
    knob.setAttribute("aria-valuenow", freq.toFixed(2));
    if (ariaText) knob.setAttribute("aria-valuetext", ariaText);
    if (!dragging) knob.dataset.position = next.toFixed(4);
    sfx.trackKnob(next);
  }

  function nearestStation(rawPosition) {
    let bestIndex = 0;
    let bestDistance = Infinity;
    STATIONS.forEach((station, index) => {
      const distance = Math.abs(rawPosition - stationPos(station));
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    });
    return {
      index: bestIndex,
      distance: bestDistance,
      distanceMhz: bestDistance * (DIAL_MAX - DIAL_MIN)
    };
  }

  function applyMagnet(rawPosition) {
    const nearest = nearestStation(rawPosition);
    const radius = MAGNET_MHZ / (DIAL_MAX - DIAL_MIN);
    if (nearest.distance >= radius) return rawPosition;
    const target = stationPos(STATIONS[nearest.index]);
    const direction = Math.sign(rawPosition - target);
    if (direction === 0) return target;
    const pull = 0.6 * radius * (1 - nearest.distance / radius);
    return rawPosition - direction * pull;
  }

  function tuningGap(rawPosition) {
    const nearest = nearestStation(rawPosition);
    const inTune = nearest.distanceMhz <= LOCK_MHZ;
    const gapSpan = Math.max(0.001, FREQ_STEP * 0.5 - LOCK_MHZ);
    const gapNoise = inTune
      ? 0
      : clamp(0.16 + 0.84 * ((nearest.distanceMhz - LOCK_MHZ) / gapSpan), 0, 1);
    return { nearest, inTune, gapNoise };
  }

  function updateDialPins(activeIndex) {
    dialPins.forEach((pin, index) => {
      const active = index === activeIndex;
      pin.classList.toggle("is-active", active);
      if (active) pin.setAttribute("aria-current", "true");
      else pin.removeAttribute("aria-current");
    });
  }

  function updateWorldDots(activeIndex) {
    worldDots.forEach((dot, index) => {
      const active = index === activeIndex;
      dot.classList.toggle("is-active", active);
      if (active) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
  }

  function updateActiveMarkers(index) {
    updateDialPins(index);
    updateWorldDots(index);
    if (index >= 0) stationJump.value = String(index);
  }

  function readFavorites() {
    try {
      const raw = window.localStorage.getItem(FAV_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const known = new Set(RAW_STATIONS.map((station) => station.id));
      const unique = [];
      parsed.forEach((id) => {
        if (typeof id === "string" && known.has(id) && !unique.includes(id)) unique.push(id);
      });
      return unique;
    } catch (error) {
      return [];
    }
  }

  function persistFavorites() {
    try {
      window.localStorage.setItem(FAV_KEY, JSON.stringify([...favorites]));
    } catch (error) {
      // Storage can be disabled; keep favorites for the current session.
    }
  }

  function toggleFavorite(id) {
    if (!id) return;
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    persistFavorites();
    renderFavorites();
  }

  function renderFavorites() {
    const currentId = STATIONS[state.shownIndex]?.id || "";
    const currentSaved = favorites.has(currentId);
    favCount.textContent = String(favorites.size);
    favCount.hidden = favorites.size === 0;

    favCurrent.setAttribute("aria-pressed", String(currentSaved));
    favCurrentLabel.textContent = currentSaved ? "已收藏当前" : "收藏当前";
    favCurrent.title = currentSaved ? "取消收藏当前电台" : "收藏当前电台";

    favCurrentMini.setAttribute("aria-pressed", String(currentSaved));
    favCurrentMini.setAttribute("aria-label", currentSaved ? "取消收藏当前电台" : "收藏当前电台");
    favCurrentMini.title = currentSaved ? "取消收藏" : "收藏当前电台";

    const order = [...favorites];
    const savedStations = STATIONS
      .map((station, index) => ({ station, index }))
      .filter(({ station }) => favorites.has(station.id))
      .sort((a, b) => order.indexOf(a.station.id) - order.indexOf(b.station.id));

    favEmpty.hidden = savedStations.length > 0;
    favList.hidden = savedStations.length === 0;
    favList.innerHTML = savedStations.map(({ station, index }) => {
      const active = index === state.shownIndex ? " is-active" : "";
      return `<div class="fav-item${active}" role="listitem" data-id="${station.id}">
        <button class="fav-jump" type="button" data-index="${index}" aria-label="切换到${station.city}，${station.station}">
          <span class="fav-code">${station.code}</span>
          <span class="fav-meta"><strong>${station.station}</strong><small>${station.city} · ${station.freq.toFixed(2)} MHz</small></span>
        </button>
        <button class="fav-remove" type="button" data-remove="${station.id}" aria-label="取消收藏${station.station}" title="取消收藏">×</button>
      </div>`;
    }).join("");
  }

  function clearActiveMarkers() {
    updateDialPins(-1);
    updateWorldDots(-1);
  }

  function syncMapAccessibility() {
    const narrow = window.matchMedia("(max-width: 760px)").matches;
    worldDots.forEach((dot) => {
      if (narrow) dot.tabIndex = -1;
      else dot.removeAttribute("tabindex");
    });
  }

  function centerActiveWorldDot() {
    if (worldViewport.scrollWidth <= worldViewport.clientWidth + 1) return;
    const active = worldDots[state.activeIndex];
    if (!active) return;
    const left = active.offsetLeft + 13 - worldViewport.clientWidth / 2;
    const maxLeft = worldViewport.scrollWidth - worldViewport.clientWidth;
    worldViewport.scrollTo({
      left: clamp(left, 0, maxLeft),
      behavior: prefersReducedMotion() ? "auto" : "smooth"
    });
  }

  // Weather/clock UI
  function updateSceneMood() {
    const station = STATIONS[state.shownIndex];
    const weather = effectiveWeather(state.shownIndex);
    if (weather) {
      sceneMood.textContent = `${state.currentPeriod} · ${weather.label || getWeatherInfo(weather.code).label}`;
    } else {
      sceneMood.textContent = `${state.currentPeriod} · 夜空与月相`;
    }
    scenePhase.textContent = `月相 ${state.moon.name} · ${state.moon.illumination}%`;
    if (station) {
      skyCanvas.setAttribute(
        "aria-label",
        `${station.city}当地夜空、${state.moon.name}与城市剪影`
      );
    }
  }

  function updateClock() {
    const station = STATIONS[state.shownIndex];
    if (!station) return;
    const now = new Date();
    const zoned = getZonedDate(station.tz, now);
    const weather = effectiveWeather(state.shownIndex);
    state.currentPeriod = periodForHour(zoned.hour);

    localClock.textContent = `${pad2(zoned.hour)}:${pad2(zoned.minute)}`;
    localClock.setAttribute(
      "datetime",
      `${zoned.year}-${pad2(zoned.month)}-${pad2(zoned.day)}T${pad2(zoned.hour)}:${pad2(zoned.minute)}:${pad2(zoned.second)}`
    );
    localSeconds.textContent = `:${pad2(zoned.second)}`;
    localDate.textContent = `${zoned.month}月${zoned.day}日 · ${zoned.weekday}`;
    timePeriod.textContent = `当地${state.currentPeriod}`;
    timeZone.textContent = getUtcOffsetLabel(station, weather, now);
    updateSceneMood();
    if (state.scene) {
      const mood = computeSceneMood(state.shownIndex);
      if (mood.kind !== state.scene.kind || mood.day !== state.scene.day) {
        applyStationWeather(state.shownIndex);
      }
    }
  }

  function applyStationWeather(index) {
    const station = STATIONS[index];
    const weather = effectiveWeather(index);
    const info = weather ? getWeatherInfo(weather.code) : null;
    const rainy = Boolean(weather && isRainWeather(weather.code));
    const rainPresence = rainy ? getRainPresence(weather) : 0;
    const mood = computeSceneMood(index);
    const isDay = mood.day === 1;

    state.currentRain = rainPresence;
    state.scene = {
      ...mood,
      city: station.city,
      cityEn: station.cityEn,
      moonName: state.moon.name,
      moonIllumination: state.moon.illumination
    };
    page.dataset.rain = rainy ? "true" : "false";
    page.dataset.day = isDay ? "day" : "night";
    page.dataset.weather = mood.kind;
    page.style.setProperty("--rain", rainPresence.toFixed(2));
    nightSceneEl.dataset.rain = rainy ? "true" : "false";
    nightSceneEl.dataset.day = isDay ? "true" : "false";
    nightSceneEl.dataset.weather = mood.kind;

    weatherTemp.textContent = weather ? `${Math.round(weather.temp)}°` : "--°";
    weatherDesc.textContent = weather
      ? weather.label || info.label
      : state.weatherError
        ? "未接通"
        : "同步中";

    if (weather) {
      const precipitation = Math.max(Number(weather.rain) || 0, Number(weather.precip) || 0);
      weatherRain.textContent = `${precipitation < 1 ? precipitation.toFixed(2) : precipitation.toFixed(1)} mm`;
    } else {
      weatherRain.textContent = "-- mm";
    }

    moonName.textContent = state.moon.name;
    scenePhase.textContent = `月相 ${state.moon.name} · ${state.moon.illumination}%`;
    updateSceneMood();

    nightScene.setStation(index);
    nightScene.setAtmosphere(rainPresence, isDay);
    noiseBed.setRain(rainPresence);
    window.StageWeather?.setMood?.(state.scene);
    skyCanvas.setAttribute(
      "aria-label",
      `${station.city}当地夜空，${state.moon.name}，${weather ? weather.label || info.label : "天气同步中"}`
    );
    worldDots.forEach((dot, dotIndex) => {
      const dotWeather = effectiveWeather(dotIndex);
      dot.classList.toggle("is-rainy", Boolean(dotWeather && isRainWeather(dotWeather.code)));
    });
    dialPins.forEach((pin, pinIndex) => {
      const pinWeather = effectiveWeather(pinIndex);
      pin.classList.toggle("is-rainy", Boolean(pinWeather && isRainWeather(pinWeather.code)));
    });
  }

  function showStation(index) {
    const station = STATIONS[index];
    if (!station) return;
    state.shownIndex = index;
    receiver.classList.remove("is-searching");
    page.dataset.search = "false";

    stationName.textContent = station.station;
    stationCity.textContent = station.region;
    stationGenre.textContent = station.genre;
    cityName.textContent = station.city;
    cityEn.textContent = station.cityEn;
    cityRegion.textContent = station.region;
    worldCoords.textContent = formatCoords(station.lat, station.lon);
    updateActiveMarkers(index);
    updateClock();
    applyStationWeather(index);
    renderFavorites();
    renderAudioUI();
  }

  function enterSearchState() {
    if (state.searching) return;
    state.searching = true;
    receiver.classList.add("is-searching");
    page.dataset.search = "true";
    clearActiveMarkers();
    stationName.textContent = "短波噪声";
    stationCity.textContent = "信号间隙";
    stationGenre.textContent = "继续转动";
    renderAudioUI();
  }

  // Audio
  function clearStreamTimer() {
    if (streamTimer) {
      clearTimeout(streamTimer);
      streamTimer = 0;
    }
  }

  function clearPowerOnTimer() {
    if (powerOnTimer) {
      clearTimeout(powerOnTimer);
      powerOnTimer = 0;
    }
  }

  function destroyHls() {
    if (!hlsInstance) return;
    const instance = hlsInstance;
    hlsInstance = null;
    try {
      instance.destroy();
    } catch (error) {
      // The media instance is already gone.
    }
  }

  function stationCanTap(station) {
    try {
      const host = new URL(station.stream, window.location.href).hostname;
      return !NON_TAP_HOSTS.has(host);
    } catch (error) {
      return false;
    }
  }

  function ensureAudioTap() {
    if (audioTap.ready) return true;
    if (audioTap.failed) return false;
    const context = sharedAudioContext();
    if (!context) {
      audioTap.failed = true;
      return false;
    }
    try {
      audioTap.ctx = context;
      audioTap.source = audioTap.ctx.createMediaElementSource(tapAudio);
      audioTap.gain = audioTap.ctx.createGain();
      audioTap.gain.gain.value = 0;
      audioTap.analyser = audioTap.ctx.createAnalyser();
      audioTap.analyser.fftSize = 512;
      audioTap.analyser.smoothingTimeConstant = 0.5;
      audioTap.data = new Uint8Array(audioTap.analyser.fftSize);
      audioTap.source.connect(audioTap.gain);
      audioTap.gain.connect(audioTap.analyser);
      audioTap.analyser.connect(audioTap.ctx.destination);
      audioTap.ready = true;
      return true;
    } catch (error) {
      audioTap.ctx = null;
      audioTap.source = null;
      audioTap.gain = null;
      audioTap.analyser = null;
      audioTap.data = null;
      audioTap.failed = true;
      return false;
    }
  }

  function resumeAudioTap() {
    const context = sharedAudioContext();
    if (context && context.state === "suspended") {
      context.resume().catch(() => {});
    }
  }

  function stopRawElement(el) {
    try {
      el.pause();
      el.removeAttribute("src");
      el.load();
    } catch (error) {
      // No loaded source.
    }
  }

  function stopAudioSource() {
    destroyHls();
    stopRawElement(audio);
    stopRawElement(tapAudio);
    streamGainCurrent = 0;
    streamGainTarget = 0;
    if (audioTap.ready && audioTap.gain) audioTap.gain.gain.value = 0;
    audio.volume = 0;
    tapAudio.volume = 1;
  }

  function applyStreamGain() {
    const value = clamp(streamGainCurrent * sleepDuck, 0, 1);
    if (activeTapped && audioTap.ready && audioTap.gain) {
      audioTap.gain.gain.value = value;
      tapAudio.volume = 1;
    } else {
      audio.volume = value;
    }
  }

  function syncStreamGainTarget() {
    if (!audioState.on || audioState.failed) {
      streamGainTarget = 0;
      return;
    }
    if (state.dragging) {
      streamGainTarget = audioState.playing ? (state.searching ? 0.03 : 0.12) : 0;
      return;
    }
    if (audioState.loading || !audioState.playing) {
      streamGainTarget = 0;
      return;
    }
    if (tuneAnimation) {
      streamGainTarget = 0.14;
      return;
    }
    streamGainTarget = PROGRAM_GAIN;
  }

  function applySleepDuck() {
    applyStreamGain();
    noiseBed.setDuck(sleepDuck);
  }

  function formatSleepClock(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
  }

  function renderSleepUI() {
    const active = Boolean(sleepTimer);
    if (sleepToggle) {
      sleepToggle.classList.toggle("is-active", active);
      sleepToggle.setAttribute(
        "aria-label",
        active ? `睡眠定时器，剩余 ${formatSleepClock(sleepTimer.endsAt - Date.now())}` : "睡眠定时器"
      );
    }
    if (sleepLabel) {
      sleepLabel.classList.toggle("is-counting", active);
      sleepLabel.textContent = active ? formatSleepClock(sleepTimer.endsAt - Date.now()) : "睡眠";
    }
    if (sleepRemaining) {
      sleepRemaining.textContent = active
        ? `剩余 ${formatSleepClock(sleepTimer.endsAt - Date.now())}`
        : "未开启";
    }
    if (sleepCancel) sleepCancel.hidden = !active;
    sleepOptions.forEach((option) => {
      const pressed = active && Number(option.dataset.sleepMinutes) === sleepTimer.minutes;
      option.setAttribute("aria-pressed", pressed ? "true" : "false");
    });
  }

  function paintSleepCountdown(remaining) {
    if (sleepLabel) sleepLabel.textContent = formatSleepClock(remaining);
    if (sleepRemaining) sleepRemaining.textContent = `剩余 ${formatSleepClock(remaining)}`;
  }

  function clearSleepInterval() {
    if (!sleepTimer || !sleepTimer.timer) return;
    window.clearInterval(sleepTimer.timer);
    sleepTimer.timer = 0;
  }

  function finishSleepTimer() {
    if (!sleepTimer) return;
    clearSleepInterval();
    sleepTimer = null;
    sleepDuck = 1;
    applySleepDuck();
    const wasOn = audioState.on;
    if (wasOn) {
      disableSound({ rememberMute: false });
      audioState.notice = "睡眠定时已到 · 已自动关机";
      renderAudioUI();
    }
    renderSleepUI();
    if (sleepStatus) {
      sleepStatus.textContent = wasOn ? "睡眠定时已到，收音机已自动关机" : "睡眠定时已到";
    }
  }

  function cancelSleepTimer({ announce = false } = {}) {
    if (!sleepTimer) {
      if (sleepDuck !== 1) {
        sleepDuck = 1;
        applySleepDuck();
      }
      return;
    }
    clearSleepInterval();
    sleepTimer = null;
    sleepDuck = 1;
    applySleepDuck();
    renderSleepUI();
    if (announce && sleepStatus) sleepStatus.textContent = "睡眠定时已取消";
  }

  function startSleepTimer(minutes) {
    if (!SLEEP_OPTIONS.includes(minutes)) return;
    clearSleepInterval();
    sleepDuck = 1;
    applySleepDuck();
    sleepTimer = { minutes, endsAt: Date.now() + minutes * 60000, timer: 0 };
    const tick = () => {
      if (!sleepTimer) return;
      const remaining = sleepTimer.endsAt - Date.now();
      if (remaining <= 0) {
        finishSleepTimer();
        return;
      }
      const nextDuck = remaining <= SLEEP_FADE_MS
        ? Math.pow(remaining / SLEEP_FADE_MS, 1.5)
        : 1;
      if (Math.abs(nextDuck - sleepDuck) > 0.0005) {
        sleepDuck = nextDuck;
        applySleepDuck();
      }
      paintSleepCountdown(remaining);
    };
    sleepTimer.timer = window.setInterval(tick, SLEEP_TICK_MS);
    paintSleepCountdown(minutes * 60000);
    renderSleepUI();
    if (sleepStatus) sleepStatus.textContent = `睡眠定时 ${minutes} 分钟已开启，到点前 10 秒音量渐弱`;
  }

  function setSleepPanel(open) {
    if (!sleepToggle || !sleepPanel) return;
    sleepPanel.hidden = !open;
    sleepToggle.setAttribute("aria-expanded", open ? "true" : "false");
    sleepDock.classList.toggle("is-open", open);
    if (open) renderSleepUI();
  }

  function syncMediaSession() {
    const session = navigator.mediaSession;
    if (!session) return;
    const station = STATIONS[state.shownIndex] || STATIONS[state.activeIndex];
    if (station && lastMediaKey !== station.id) {
      lastMediaKey = station.id;
      const meta = {
        title: station.station,
        artist: `${station.city} · ${station.genre}`,
        album: `全球深夜电台 · ${station.region}`,
        artwork: [{ src: new URL("assets/media-art.png", window.location.href).href, sizes: "512x512", type: "image/png" }]
      };
      try {
        session.metadata = typeof window.MediaMetadata === "function"
          ? new window.MediaMetadata(meta)
          : meta;
      } catch (error) {
        try {
          session.metadata = meta;
        } catch (_) {}
      }
    }
    const playback = !audioState.on || audioState.failed
      ? "none"
      : audioState.playing && !audioState.loading
        ? "playing"
        : "paused";
    if (session.playbackState !== playback) {
      try {
        session.playbackState = playback;
      } catch (error) {}
    }
  }

  function setupMediaSession() {
    const session = navigator.mediaSession;
    if (!session) return;
    const setHandler = (action, handler) => {
      try {
        session.setActionHandler(action, handler);
      } catch (error) {}
    };
    setHandler("play", () => {
      if (!audioState.on) enableSound();
    });
    setHandler("pause", () => {
      if (audioState.on) disableSound({ rememberMute: true });
    });
    setHandler("stop", () => {
      if (audioState.on) disableSound({ rememberMute: true });
    });
    const step = (delta) => {
      const next = clamp(state.activeIndex + delta, 0, STATIONS.length - 1);
      if (next === state.activeIndex) return;
      jumpToStation(next, { gesture: true });
    };
    setHandler("previoustrack", () => step(-1));
    setHandler("nexttrack", () => step(1));
    syncMediaSession();
  }

  function readTapRms() {
    if (!audioTap.analyser || !audioTap.data) return 0;
    audioTap.analyser.getByteTimeDomainData(audioTap.data);
    const data = audioTap.data;
    let sum = 0;
    for (let index = 0; index < data.length; index += 1) {
      const value = (data[index] - 128) / 128;
      sum += value * value;
    }
    return Math.sqrt(sum / data.length);
  }

  function rmsToSignal(rms) {
    if (!(rms > 0.00005)) return 0.05;
    const db = 20 * Math.log10(rms);
    return clamp(Math.pow(clamp((db + 48) / 40, 0, 1), 0.85), 0.05, 1);
  }

  function estimateSignalLevel() {
    const t = signalEstimateTime;
    const walk =
      Math.sin(t * 1.73) * 0.16 +
      Math.sin(t * 3.11 + 1.2) * 0.11 +
      Math.sin(t * 6.7 + 0.4) * 0.06 +
      Math.sin(t * 11.3 + 2.1) * 0.035;
    return clamp(0.58 + walk, 0.22, 0.96);
  }

  function computeSignalTarget(dt) {
    if (!audioState.on || audioState.failed) return 0;
    if (state.searching) {
      signalEstimateTime += dt * 6;
      return clamp(0.12 + 0.1 * Math.abs(Math.sin(signalEstimateTime * 7.3)) + Math.random() * 0.05, 0, 0.3);
    }
    if (!audioState.playing) {
      signalEstimateTime += dt;
      return audioState.loading ? 0.1 : 0;
    }
    if (state.dragging) {
      signalEstimateTime += dt;
      return clamp(0.16 + 0.08 * Math.abs(Math.sin(signalEstimateTime * 8.1)), 0, 0.3);
    }
    if (activeTapped && audioTap.ready && audioTap.analyser) {
      return rmsToSignal(readTapRms());
    }
    signalEstimateTime += dt;
    return estimateSignalLevel();
  }

  function signalFrame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - (signalLast || now)) / 1000));
    signalLast = now;
    const target = computeSignalTarget(dt);
    const tau = target > signalLevel ? 0.035 : 0.2;
    signalLevel += (target - signalLevel) * (1 - Math.exp(-dt / tau));
    if (signalLevel < 0.002 && target < 0.002) signalLevel = 0;

    const gainTau = streamGainTarget > streamGainCurrent ? 0.07 : 0.11;
    streamGainCurrent += (streamGainTarget - streamGainCurrent) * (1 - Math.exp(-dt / gainTau));
    if (Math.abs(streamGainTarget - streamGainCurrent) < 0.002) streamGainCurrent = streamGainTarget;
    applyStreamGain();

    const bars = Math.min(5, Math.max(0, Math.ceil((signalLevel - 0.02) * 5.4)));
    if (bars !== signalShownBars) {
      signalShownBars = bars;
      signalMeter.querySelectorAll("i").forEach((bar, index) => {
        bar.classList.toggle("is-on", index < bars);
      });
    }
    const label = state.searching
      ? "噪声"
      : !audioState.on || audioState.failed
        ? "待机"
        : audioState.loading
          ? "接入中"
          : audioState.playing
            ? (bars >= 4 ? "信号强" : bars >= 2 ? "信号中" : "信号弱")
            : "待机";
    if (label !== signalLabelShown) {
      signalLabelShown = label;
      if (signalText) signalText.textContent = label;
    }

    const keepGoing = audioState.on && !audioState.failed;
    if (keepGoing || signalLevel > 0.002 || Math.abs(streamGainCurrent) > 0.002) {
      signalRaf = requestAnimationFrame(signalFrame);
    } else {
      signalRaf = 0;
      signalLast = 0;
      applyStreamGain();
    }
  }

  function startSignalLoop() {
    if (!signalRaf) {
      signalLast = 0;
      signalRaf = requestAnimationFrame(signalFrame);
    }
  }

  function handlePlayFailure(token, error) {
    if (token !== streamToken) return;
    if (error && error.name === "AbortError") return;
    if (error && error.name === "NotAllowedError") {
      clearStreamTimer();
      streamToken += 1;
      cancelSleepTimer();
      audioState.on = false;
      audioState.loading = false;
      audioState.playing = false;
      audioState.notice = "浏览器拦住了自动播放 · 拨动电源开关开机";
      stopAudioSource();
      noiseBed.disable();
      syncStreamGainTarget();
      renderAudioUI();
      return;
    }
    handleStreamFailure(token);
  }

  function handleStreamFailure(token) {
    if (token !== streamToken) return;
    clearStreamTimer();
    streamToken += 1;
    cancelSleepTimer();
    audioState.on = false;
    audioState.loading = false;
    audioState.playing = false;
    audioState.failed = true;
    audioState.pausedForTune = false;
    stopAudioSource();
    noiseBed.disable();
    noiseBed.clearTuning();
    syncStreamGainTarget();
    renderAudioUI();
  }

  function loadStreamForStation(index, { autoplay = true } = {}) {
    if (!audioState.on) return;
    clearPowerOnTimer();
    const station = STATIONS[index];
    const token = ++streamToken;
    clearStreamTimer();
    destroyHls();
    hlsRecovered = 0;
    audioState.loading = true;
    audioState.playing = false;
    audioState.failed = false;
    audioState.pausedForTune = false;
    audioState.notice = "";

    stopRawElement(audio);
    stopRawElement(tapAudio);
    const canTap = stationCanTap(station) && ensureAudioTap();
    const el = canTap ? tapAudio : audio;
    activeEl = el;
    activeTapped = canTap;
    streamGainCurrent = 0;
    streamGainTarget = 0;
    if (canTap) {
      resumeAudioTap();
      if (audioTap.gain) audioTap.gain.gain.value = 0;
      tapAudio.volume = 1;
    } else {
      audio.volume = 0;
    }
    noiseBed.clearTuning();
    if (noiseBed.enabled) noiseBed.setStatic(0.22);
    renderAudioUI();

    const isHls = /\.m3u8(\?|$)/i.test(station.stream);
    const HlsCtor = window.Hls;
    const useHlsJs = isHls
      && HlsCtor
      && typeof HlsCtor.isSupported === "function"
      && HlsCtor.isSupported();

    if (useHlsJs) {
      el.removeAttribute("src");
      try {
        el.load();
      } catch (error) {
        // The element had no source yet.
      }
      const instance = new HlsCtor({
        enableWorker: false,
        lowLatencyMode: false,
        backBufferLength: 0,
        maxBufferLength: 20,
        liveSyncDurationCount: 2,
        liveMaxLatencyDurationCount: 6,
        manifestLoadingMaxRetry: 3,
        levelLoadingMaxRetry: 4,
        fragLoadingMaxRetry: 5
      });
      hlsInstance = instance;
      instance.on(HlsCtor.Events.MEDIA_ATTACHED, () => {
        if (token !== streamToken || instance !== hlsInstance) return;
        instance.loadSource(station.stream);
      });
      instance.on(HlsCtor.Events.MANIFEST_PARSED, () => {
        if (token !== streamToken || instance !== hlsInstance || !autoplay) return;
        const playPromise = el.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch((error) => handlePlayFailure(token, error));
        }
      });
      instance.on(HlsCtor.Events.ERROR, (_event, data) => {
        if (token !== streamToken || instance !== hlsInstance) return;
        if (!data || !data.fatal) return;
        if (data.type === HlsCtor.ErrorTypes.MEDIA_ERROR && hlsRecovered < 1) {
          hlsRecovered += 1;
          try {
            instance.recoverMediaError();
            return;
          } catch (error) {
            // Fall through to a clean retry.
          }
        }
        handleStreamFailure(token);
      });
      instance.attachMedia(el);
    } else {
      el.src = station.stream;
      el.load();
      if (autoplay) {
        const playPromise = el.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch((error) => handlePlayFailure(token, error));
        }
      }
    }

    streamTimer = setTimeout(() => {
      if (token === streamToken && audioState.on && (audioState.loading || el.paused)) {
        handleStreamFailure(token);
      }
    }, 15000);
  }

  function enableSound() {
    clearPowerOnTimer();
    const profile = SKIN_SFX[state.skin] || "led";
    const hot = lastPowerOffAt > 0 && Date.now() - lastPowerOffAt < 9000;
    sfx.powerOn(profile, hot);
    ensureAudioTap();
    resumeAudioTap();
    userMuted = false;
    audioState.notice = "";
    audioState.failed = false;
    audioState.pausedForTune = false;
    audioState.on = true;
    audioState.loading = true;
    audioState.playing = false;
    renderAudioUI();
    startSignalLoop();
    powerOnTimer = setTimeout(() => {
      powerOnTimer = 0;
      if (!audioState.on) return;
      noiseBed.enable();
      noiseBed.setStatic(0.16);
      noiseBed.setRain(state.currentRain);
      loadStreamForStation(state.activeIndex, { autoplay: true });
    }, POWER_ON_DELAY);
  }

  function disableSound({ rememberMute = true } = {}) {
    cancelSleepTimer();
    lastPowerOffAt = Date.now();
    const profile = SKIN_SFX[state.skin] || "led";
    sfx.powerOff(profile);
    clearPowerOnTimer();
    if (rememberMute) userMuted = true;
    streamToken += 1;
    clearStreamTimer();
    stopAudioSource();
    audioState.on = false;
    audioState.loading = false;
    audioState.playing = false;
    audioState.failed = false;
    audioState.pausedForTune = false;
    audioState.notice = "";
    noiseBed.clearTuning();
    noiseBed.setStatic(0);
    noiseBed.disable();
    syncStreamGainTarget();
    renderAudioUI();
  }

  function beginTuning() {
    if (audioState.on) audioState.pausedForTune = true;
    syncStreamGainTarget();
    renderAudioUI();
  }

  function renderAudioUI() {
    const station = STATIONS[state.shownIndex];
    const searching = state.searching;
    const failed = audioState.failed;
    const on = audioState.on;
    const loading = audioState.loading;
    const playing = audioState.playing;
    const pausedForTune = audioState.pausedForTune && state.dragging;
    receiver.classList.toggle(
      "is-playing",
      Boolean(on && playing && !searching && !failed && !pausedForTune)
    );

    soundButton.setAttribute("aria-pressed", String(on && !failed));
    soundButton.toggleAttribute("aria-busy", Boolean(on && loading));
    soundButton.dataset.state = failed ? "error" : on ? "on" : "off";
    soundLabel.textContent = failed
      ? "重试"
      : on
        ? loading
          ? "接入中"
          : "关机"
        : "开机";
    soundButton.setAttribute(
      "aria-label",
      failed ? "直播信号中断，点击重试" : on ? "关闭收音机" : "打开收音机"
    );

    onairDot.className = "onair-dot";
    stationKicker.textContent = "正在接收";

    if (searching) {
      onairDot.classList.add("is-search");
      stationKicker.textContent = "正在搜索";
    } else {
      if (failed) onairDot.classList.add("is-error");
      else if (on && playing) onairDot.classList.add("is-live");
    }

    let stateText = "待接入";
    let dataState = "idle";
    let note = "";

    if (searching) {
      stateText = "搜索中";
      dataState = "searching";
      note = "短波噪声 · 正在越过信号间隙";
    } else if (failed) {
      stateText = "直播流失联";
      dataState = "error";
      note = "当前网络流没有响应 · 拨动电源开关重试";
    } else if (on && loading) {
      stateText = "缓冲中";
      dataState = "connecting";
      note = `${station.codec} · ${station.bitrate} kbps · 正在接入公开网络流`;
    } else if (on && playing) {
      stateText = "直播中";
      dataState = "live";
      note = `${station.codec} · ${station.bitrate} kbps · 真实网络直播`;
    } else if (on && pausedForTune) {
      stateText = "待锁定";
      dataState = "connecting";
      note = `松开旋钮，接入 ${station.station}`;
    } else if (on) {
      stateText = "声音待命";
      dataState = "connecting";
      note = "点选一个城市电台，继续收听";
    } else {
      note = audioState.notice || (userMuted
        ? "已静音 · 拨动电源开关重新开机"
        : "转动旋钮或拨动电源开关开机");
    }

    streamState.textContent = stateText;
    streamState.dataset.state = dataState;
    streamNote.textContent = note;
    syncStreamGainTarget();
    syncMediaSession();
  }

  // Station changes
  function commitStation(index, { gesture = false, auto = false } = {}) {
    clearTuneAnimation();
    noiseBed.clearTuning();
    tuneDetuneMhz = 0;
    state.searching = false;
    state.dragging = false;
    state.activeIndex = index;
    state.shownIndex = index;
    state.rawPos = stationPos(STATIONS[index]);
    page.dataset.search = "false";
    receiver.classList.remove("is-searching");
    knob.classList.remove("is-dragging");
    showStation(index);
    staticField.burst(0.32);

    if (gesture) state.hasInteracted = true;
    if (gesture && !audioState.on && !userMuted) {
      enableSound();
    } else if (audioState.on) {
      audioState.failed = false;
      audioState.pausedForTune = false;
      loadStreamForStation(index, { autoplay: true });
    } else {
      renderAudioUI();
    }

    if (!auto) requestAnimationFrame(centerActiveWorldDot);
  }

  function animateTuneTo(targetPosition) {
    clearTuneAnimation();
    const startPosition = state.displayPos;
    const distance = Math.abs(targetPosition - startPosition);
    if (distance < 0.0005) {
      setVisualPosition(targetPosition, {
        ariaText: `${STATIONS[state.activeIndex].freq.toFixed(2)} 兆赫，${STATIONS[state.activeIndex].city}，${STATIONS[state.activeIndex].station}`
      });
      staticField.set(0);
      noiseBed.setStatic(0);
      noiseBed.clearTuning();
      tuneDetuneMhz = 0;
      syncStreamGainTarget();
      return;
    }

    if (prefersReducedMotion()) {
      setVisualPosition(targetPosition, {
        ariaText: `${STATIONS[state.activeIndex].freq.toFixed(2)} 兆赫，${STATIONS[state.activeIndex].city}，${STATIONS[state.activeIndex].station}`
      });
      staticField.set(0);
      noiseBed.setStatic(0);
      noiseBed.clearTuning();
      tuneDetuneMhz = 0;
      syncStreamGainTarget();
      return;
    }

    const duration = Math.min(920, 250 + distance * 880);
    const startTime = performance.now();
    const station = STATIONS[state.activeIndex];
    state.rawPos = targetPosition;
    knob.setAttribute(
      "aria-valuetext",
      `${station.freq.toFixed(2)} 兆赫，${station.city}，${station.station}`
    );

    const frame = (now) => {
      const progress = clamp((now - startTime) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const position = startPosition + (targetPosition - startPosition) * eased;
      setVisualPosition(position, { dragging: true });
      const noise = Math.sin(Math.PI * progress) * 0.52;
      staticField.set(noise);
      noiseBed.setStatic(noise);
      const near = nearestStation(position);
      tuneDetuneMhz = near.distanceMhz;
      noiseBed.setTuning(near.distanceMhz <= LOCK_MHZ ? 0 : near.distanceMhz);
      syncStreamGainTarget();

      if (progress < 1) {
        tuneAnimation = { raf: requestAnimationFrame(frame) };
      } else {
        tuneAnimation = null;
        setVisualPosition(targetPosition, {
          ariaText: `${station.freq.toFixed(2)} 兆赫，${station.city}，${station.station}`
        });
        staticField.set(0);
        noiseBed.setStatic(0);
        noiseBed.clearTuning();
        tuneDetuneMhz = 0;
        syncStreamGainTarget();
      }
    };

    tuneAnimation = { raf: requestAnimationFrame(frame) };
  }

  function jumpToStation(index, { gesture = true, auto = false } = {}) {
    if (state.dragging) return;
    index = clamp(index, 0, STATIONS.length - 1);
    const target = stationPos(STATIONS[index]);
    const sameStation = index === state.activeIndex
      && Math.abs(state.displayPos - target) < 0.0008
      && !audioState.pausedForTune;

    if (sameStation && gesture && audioState.on && !audioState.failed) {
      state.hasInteracted = true;
      state.searching = false;
      state.dragging = false;
      receiver.classList.remove("is-searching");
      page.dataset.search = "false";
      audioState.pausedForTune = false;
      staticField.set(0);
      noiseBed.setStatic(0);
      noiseBed.clearTuning();
      tuneDetuneMhz = 0;
      syncStreamGainTarget();
      renderAudioUI();
      return;
    }

    clearTuneAnimation();
    if (gesture) state.hasInteracted = true;
    commitStation(index, { gesture, auto });
    animateTuneTo(target);
    sfx.detent();
  }

  // Pointer drag on the rotary knob
  const drag = {
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    centerX: 0,
    centerY: 0,
    lastAngle: 0,
    rawPosition: state.rawPos,
    moved: false
  };

  function pointerAngle(event) {
    return Math.atan2(event.clientY - drag.centerY, event.clientX - drag.centerX);
  }

  function normalizeAngle(delta) {
    while (delta > Math.PI) delta -= TAU;
    while (delta < -Math.PI) delta += TAU;
    return delta;
  }

  knob.addEventListener("pointerdown", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    state.hasInteracted = true;
    clearTuneAnimation();
    state.rawPos = state.displayPos;
    drag.active = true;
    drag.pointerId = event.pointerId;
    drag.startX = event.clientX;
    drag.startY = event.clientY;
    drag.moved = false;
    drag.rawPosition = state.rawPos;
    const rect = knob.getBoundingClientRect();
    drag.centerX = rect.left + rect.width / 2;
    drag.centerY = rect.top + rect.height / 2;
    drag.lastAngle = pointerAngle(event);
    knob.setPointerCapture?.(event.pointerId);
  });

  knob.addEventListener("pointermove", (event) => {
    if (!drag.active || event.pointerId !== drag.pointerId) return;
    const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
    if (!drag.moved) {
      if (distance < 3) return;
      drag.moved = true;
      state.dragging = true;
      knob.classList.add("is-dragging");
      beginTuning();
    }

    const angle = pointerAngle(event);
    const delta = normalizeAngle(angle - drag.lastAngle);
    drag.lastAngle = angle;
    drag.rawPosition = clamp(
      drag.rawPosition + delta / (1.5 * Math.PI),
      0,
      1
    );
    state.rawPos = drag.rawPosition;

    const displayPosition = applyMagnet(drag.rawPosition);
    setVisualPosition(displayPosition, { dragging: true });
    const { nearest, inTune, gapNoise } = tuningGap(drag.rawPosition);
    tuneDetuneMhz = nearest.distanceMhz;
    state.staticLevel = gapNoise;
    staticField.set(gapNoise);
    noiseBed.setStatic(gapNoise);
    noiseBed.setTuning(inTune ? 0 : nearest.distanceMhz);
    syncStreamGainTarget();

    if (inTune) {
      const changed = state.searching || state.shownIndex !== nearest.index;
      if (state.searching) {
        state.searching = false;
        receiver.classList.remove("is-searching");
        page.dataset.search = "false";
      }
      knob.setAttribute(
        "aria-valuetext",
        `${STATIONS[nearest.index].freq.toFixed(2)} 兆赫，${STATIONS[nearest.index].city}，${STATIONS[nearest.index].station}`
      );
      if (changed) showStation(nearest.index);
    } else {
      knob.setAttribute("aria-valuetext", "正在搜索信号");
      if (!state.searching) enterSearchState();
    }
  });

  function finishPointerDrag(event, cancelled = false) {
    if (!drag.active || (event.pointerId !== undefined && event.pointerId !== drag.pointerId)) {
      return;
    }
    const moved = drag.moved;
    drag.active = false;
    drag.pointerId = null;
    drag.moved = false;
    knob.classList.remove("is-dragging");
    if (knob.hasPointerCapture?.(event.pointerId)) {
      knob.releasePointerCapture(event.pointerId);
    }

    if (!moved) {
      state.dragging = false;
      return;
    }

    const nearest = nearestStation(drag.rawPosition);
    const index = nearest.index;
    const target = stationPos(STATIONS[index]);
    state.dragging = false;
    staticField.burst(0.25);

    if (!cancelled) {
      tuneCommit(drag.rawPosition);
    } else {
      audioState.pausedForTune = false;
      noiseBed.clearTuning();
      noiseBed.setStatic(0);
      tuneDetuneMhz = 0;
      state.staticLevel = 0;
      commitStation(index, { gesture: false });
      animateTuneTo(target);
      syncStreamGainTarget();
      renderAudioUI();
    }
  }

  knob.addEventListener("pointerup", (event) => finishPointerDrag(event, false));
  knob.addEventListener("pointercancel", (event) => finishPointerDrag(event, true));
  knob.addEventListener("lostpointercapture", (event) => {
    if (drag.active) finishPointerDrag(event, false);
  });

  function nudgeStation(delta) {
    state.hasInteracted = true;
    const nextIndex = clamp(state.activeIndex + delta, 0, STATIONS.length - 1);

    const alreadyAtStation = nextIndex === state.activeIndex
      && Math.abs(state.displayPos - stationPos(STATIONS[nextIndex])) < 0.0008;
    if (alreadyAtStation && !audioState.failed && (audioState.on || userMuted)) return false;
    jumpToStation(nextIndex, { gesture: true });
    return true;
  }

  knob.addEventListener("keydown", (event) => {
    const key = event.key;
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(key)) {
      return;
    }
    event.preventDefault();
    let delta = 0;
    if (key === "ArrowRight" || key === "ArrowDown") delta = 1;
    else if (key === "ArrowLeft" || key === "ArrowUp") delta = -1;
    else if (key === "PageUp") delta = 3;
    else if (key === "PageDown") delta = -3;
    else if (key === "Home") delta = -state.activeIndex;
    else if (key === "End") delta = STATIONS.length - 1 - state.activeIndex;
    nudgeStation(delta);
  });

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (document.documentElement.dataset.view === "3d") return;
    const target = event.target instanceof Element ? event.target : null;
    if (target && target.closest("input, textarea, select, [contenteditable='true'], .skin-panel")) return;
    event.preventDefault();
    nudgeStation(event.key === "ArrowRight" ? 1 : -1);
  });

  function setSkinPanel(open) {
    if (!skinToggle || !skinPanel) return;
    if (open) setSleepPanel(false);
    skinPanel.hidden = !open;
    skinToggle.setAttribute("aria-expanded", open ? "true" : "false");
    skinDock.classList.toggle("is-open", open);
  }

  function setFavPanel(open) {
    if (!favToggle || !favPanel) return;
    if (open) setSleepPanel(false);
    favPanel.hidden = !open;
    favToggle.setAttribute("aria-expanded", open ? "true" : "false");
    viewDock.classList.toggle("is-open", open);
    if (open) {
      setSkinPanel(false);
      renderFavorites();
    }
  }

  function applySkin(skin, { persist = true, flash = false } = {}) {
    const next = SKIN_ORDER.includes(skin) ? skin : "golden";
    const meta = SKIN_META[next];
    state.skin = next;
    document.documentElement.dataset.skin = next;
    window.dispatchEvent(new CustomEvent("nightradio:skin", { detail: { skin: next } }));
    skinKeys.forEach((key) => {
      const active = key.dataset.skin === next;
      key.setAttribute("aria-checked", active ? "true" : "false");
      key.tabIndex = active ? 0 : -1;
    });
    if (skinToggleYear) skinToggleYear.textContent = meta.year;
    if (skinToggleName) skinToggleName.textContent = meta.name;
    if (persist) {
      try {
        window.localStorage.setItem(SKIN_KEY, next);
        window.localStorage.removeItem("night-radio:model");
      } catch (_) {}
    }
    if (flash) {
      window.clearTimeout(reModelTimer);
      page.classList.remove("is-remodeling");
      void page.offsetWidth;
      page.classList.add("is-remodeling");
      reModelTimer = window.setTimeout(() => page.classList.remove("is-remodeling"), 480);
    }
  }

  // Event wiring
  dialStations.addEventListener("click", (event) => {
    const pin = event.target.closest(".station-pin");
    if (!pin) return;
    jumpToStation(Number(pin.dataset.index), { gesture: true });
  });

  worldMarkers.addEventListener("click", (event) => {
    const dot = event.target.closest(".world-dot");
    if (!dot) return;
    jumpToStation(Number(dot.dataset.index), { gesture: true });
  });

  stationJump.addEventListener("change", () => {
    jumpToStation(Number(stationJump.value), { gesture: true });
  });

  favToggle.addEventListener("click", () => {
    setFavPanel(favPanel.hidden);
  });

  sleepToggle.addEventListener("click", () => {
    const willOpen = sleepPanel.hidden;
    if (willOpen) {
      setFavPanel(false);
      setSkinPanel(false);
    }
    setSleepPanel(willOpen);
  });

  sleepPanel.addEventListener("click", (event) => {
    const option = event.target.closest(".sleep-option");
    if (option) {
      state.hasInteracted = true;
      startSleepTimer(Number(option.dataset.sleepMinutes));
      setSleepPanel(false);
      sleepToggle.focus();
      return;
    }
    if (event.target.closest("#sleepCancel")) {
      cancelSleepTimer({ announce: true });
      setSleepPanel(false);
      sleepToggle.focus();
    }
  });

  favCurrent.addEventListener("click", () => {
    const station = STATIONS[state.shownIndex];
    if (station) toggleFavorite(station.id);
  });

  favCurrentMini.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const station = STATIONS[state.shownIndex];
    if (station) toggleFavorite(station.id);
  });

  favList.addEventListener("click", (event) => {
    const remove = event.target.closest(".fav-remove");
    if (remove) {
      toggleFavorite(remove.dataset.remove);
      const nextFocus = favList.querySelector(".fav-remove") || favCurrent;
      if (nextFocus) nextFocus.focus();
      return;
    }
    const jump = event.target.closest(".fav-jump");
    if (!jump) return;
    state.hasInteracted = true;
    jumpToStation(Number(jump.dataset.index), { gesture: true });
    if (window.matchMedia("(max-width: 720px)").matches) {
      setFavPanel(false);
      favToggle.focus();
    }
  });

  skinToggle.addEventListener("click", () => {
    const willOpen = skinPanel.hidden;
    if (willOpen) setFavPanel(false);
    setSkinPanel(willOpen);
    if (willOpen) {
      const active = skinKeys.find((key) => key.getAttribute("aria-checked") === "true") || skinKeys[0];
      window.setTimeout(() => active && active.focus(), 0);
    }
  });

  skinPanel.addEventListener("click", (event) => {
    const key = event.target.closest(".skin-key");
    if (!key) return;
    state.hasInteracted = true;
    applySkin(key.dataset.skin, { flash: true });
    if (window.matchMedia("(max-width: 720px)").matches) {
      setSkinPanel(false);
      skinToggle.focus();
    }
  });

  skinPanel.addEventListener("keydown", (event) => {
    const current = event.target.closest(".skin-key");
    if (!current) return;
    const deltas = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 };
    let nextIndex = -1;
    if (Object.prototype.hasOwnProperty.call(deltas, event.key)) {
      const currentIndex = skinKeys.indexOf(current);
      nextIndex = (currentIndex + deltas[event.key] + skinKeys.length) % skinKeys.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = skinKeys.length - 1;
    } else if (event.key === "Escape") {
      event.preventDefault();
      setSkinPanel(false);
      skinToggle.focus();
      return;
    }
    if (nextIndex < 0) return;
    event.preventDefault();
    const target = skinKeys[nextIndex];
    state.hasInteracted = true;
    target.focus();
    applySkin(target.dataset.skin, { flash: true });
  });

  document.addEventListener("pointerdown", (event) => {
    if (skinPanel.hidden || skinDock.contains(event.target)) return;
    setSkinPanel(false);
  });

  document.addEventListener("pointerdown", (event) => {
    if (favPanel.hidden || viewDock.contains(event.target)) return;
    setFavPanel(false);
  });

  document.addEventListener("pointerdown", (event) => {
    if (sleepPanel.hidden || sleepDock.contains(event.target)) return;
    setSleepPanel(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!sleepPanel.hidden) {
      setSleepPanel(false);
      sleepToggle.focus();
      return;
    }
    if (!favPanel.hidden) {
      setFavPanel(false);
      favToggle.focus();
      return;
    }
    if (!skinPanel.hidden) {
      setSkinPanel(false);
      skinToggle.focus();
    }
  });

  soundButton.addEventListener("click", () => {
    state.hasInteracted = true;
    if (audioState.on) {
      disableSound({ rememberMute: true });
    } else {
      enableSound();
    }
  });

  function bindStreamElement(el) {
    el.addEventListener("playing", () => {
      if (el !== activeEl || !audioState.on) return;
      clearStreamTimer();
      audioState.loading = false;
      audioState.playing = true;
      audioState.failed = false;
      audioState.notice = "";
      if (!state.dragging && !state.searching && !tuneAnimation) {
        noiseBed.setStatic(0);
      }
      syncStreamGainTarget();
      renderAudioUI();
    });

    const handleBuffering = () => {
      if (el !== activeEl || !audioState.on || state.searching || state.dragging) return;
      audioState.loading = true;
      audioState.playing = false;
      syncStreamGainTarget();
      renderAudioUI();
    };
    el.addEventListener("waiting", handleBuffering);
    el.addEventListener("stalled", handleBuffering);

    el.addEventListener("error", () => {
      if (el !== activeEl || !audioState.on) return;
      handleStreamFailure(streamToken);
    });
  }
  bindStreamElement(audio);
  bindStreamElement(tapAudio);

  let moonBucket = Math.floor(Date.now() / 600000);
  window.setInterval(() => {
    updateClock();
    const currentBucket = Math.floor(Date.now() / 600000);
    if (currentBucket !== moonBucket) {
      moonBucket = currentBucket;
      state.moon = getMoonInfo(new Date());
      nightScene.setMoon(state.moon);
      applyStationWeather(state.shownIndex);
    }
  }, 1000);

  window.addEventListener("resize", syncMapAccessibility, { passive: true });

  // Weather orchestration
  function applyWeatherData(data, { allowAuto = false } = {}) {
    state.weather = data.map((entry) => (entry ? { ...entry } : null));
    state.weatherApplied = true;
    state.weatherError = false;
    const validCount = state.weather.filter(Boolean).length;
    if (validCount > 0) {
      setWeatherPill("ready", `${validCount} 路天气已同步`);
    } else {
      setWeatherPill("error", "天气暂时不可用");
    }

    worldDots.forEach((dot, index) => {
      const weather = effectiveWeather(index);
      dot.classList.toggle("is-rainy", Boolean(weather && isRainWeather(weather.code)));
    });

    if (!state.searching && !state.dragging) {
      showStation(state.shownIndex);
    }

    if (allowAuto && !state.autoScanDone) {
      state.autoScanDone = true;
      const rainyIndex = chooseRainyStation();
      if (allowAuto && rainyIndex >= 0 && rainyIndex !== state.activeIndex && !state.lockedByQuery) {
        window.setTimeout(() => {
          if (!state.hasInteracted && !state.dragging && !state.searching) {
            jumpToStation(rainyIndex, { gesture: false, auto: true });
          }
        }, 550);
      }
    }
  }

  async function initWeather() {
    const cached = readWeatherCache();
    if (cached) {
      applyWeatherData(cached.data, { allowAuto: false });
      if (Date.now() - cached.savedAt < WEATHER_TTL) return;
    }

    try {
      const data = await fetchWeatherData();
      if (data.filter(Boolean).length === 0) throw new Error("No weather data");
      writeWeatherCache(data);
      applyWeatherData(data, { allowAuto: false });
    } catch (error) {
      state.weatherError = true;
      if (!state.weatherApplied) {
        setWeatherPill("error", "天气暂时不可用");
        if (!state.searching && !state.dragging) showStation(state.shownIndex);
      } else {
        setWeatherPill("error", "天气刷新失败 · 沿用缓存");
      }
    }
  }

  // Public control surface for the 3D cabinet
  function tunePreview(rawPosition) {
    clearTuneAnimation();
    state.hasInteracted = true;
    if (!state.dragging) {
      state.dragging = true;
      beginTuning();
    }
    const raw = clamp(rawPosition, 0, 1);
    state.rawPos = raw;
    setVisualPosition(applyMagnet(raw), { dragging: true });
    const { nearest, inTune, gapNoise } = tuningGap(raw);
    tuneDetuneMhz = nearest.distanceMhz;
    state.staticLevel = gapNoise;
    staticField.set(gapNoise);
    noiseBed.setStatic(gapNoise);
    noiseBed.setTuning(inTune ? 0 : nearest.distanceMhz);
    if (inTune) {
      const changed = state.searching || state.shownIndex !== nearest.index;
      if (state.searching) {
        state.searching = false;
        receiver.classList.remove("is-searching");
        page.dataset.search = "false";
      }
      knob.setAttribute(
        "aria-valuetext",
        `${STATIONS[nearest.index].freq.toFixed(2)} 兆赫，${STATIONS[nearest.index].city}，${STATIONS[nearest.index].station}`
      );
      if (changed) showStation(nearest.index);
    } else {
      knob.setAttribute("aria-valuetext", "正在搜索信号");
      if (!state.searching) enterSearchState();
    }
    syncStreamGainTarget();
  }

  function tuneCommit(rawPosition) {
    const nearest = nearestStation(clamp(rawPosition, 0, 1));
    const target = stationPos(STATIONS[nearest.index]);
    const keepStream = nearest.index === state.activeIndex && audioState.on && audioState.playing && !audioState.failed;
    state.rawPos = target;
    state.dragging = false;
    state.searching = false;
    receiver.classList.remove("is-searching");
    page.dataset.search = "false";
    audioState.pausedForTune = false;
    noiseBed.clearTuning();
    tuneDetuneMhz = 0;
    staticField.burst(0.25);
    if (keepStream) {
      state.hasInteracted = true;
      state.staticLevel = 0;
      setVisualPosition(target, {
        ariaText: `${STATIONS[nearest.index].freq.toFixed(2)} 兆赫，${STATIONS[nearest.index].city}，${STATIONS[nearest.index].station}`
      });
      staticField.set(0);
      noiseBed.setStatic(0);
      showStation(nearest.index);
      sfx.detent();
      syncStreamGainTarget();
      renderAudioUI();
      return;
    }
    jumpToStation(nearest.index, { gesture: true });
    syncStreamGainTarget();
    renderAudioUI();
  }

  window.NightRadio = Object.freeze({
    getState() {
      const station = STATIONS[state.activeIndex];
      return {
        powerOn: audioState.on && !audioState.failed,
        powerFailed: audioState.failed,
        powerLoading: audioState.loading,
        playing: audioState.playing,
        powerState: soundButton.dataset.state || "off",
        stationIndex: state.activeIndex,
        stationCount: STATIONS.length,
        station: station.station,
        city: station.city,
        freq: station.freq,
        dialPos: state.displayPos,
        rawPos: state.rawPos,
        searching: state.searching,
        dragging: state.dragging,
        signalLevel: Number(signalLevel.toFixed(3)),
        signalMode: activeTapped && audioTap.ready ? "live" : "estimate",
        streamTapped: activeTapped,
        streamGain: Number(streamGainCurrent.toFixed(3)),
        streamGainTarget: Number(streamGainTarget.toFixed(3)),
        programGain: PROGRAM_GAIN,
        weatherKey: WEATHER_KEY,
        outputGain: Number(clamp(streamGainCurrent * sleepDuck, 0, 1).toFixed(3)),
        sleepTimer: sleepTimer
          ? {
              active: true,
              minutes: sleepTimer.minutes,
              remainingMs: Math.max(0, sleepTimer.endsAt - Date.now()),
              fading: sleepDuck < 0.999
            }
          : null,
        sleepDuck: Number(sleepDuck.toFixed(3)),
        mediaSession: {
          supported: Boolean(navigator.mediaSession),
          title: navigator.mediaSession?.metadata?.title || "",
          playbackState: navigator.mediaSession?.playbackState || "none"
        },
        tapState: audioTap.ctx?.state || "none",
        tapRms: Number(readTapRms().toFixed(4)),
        tapPaused: activeEl.paused,
        tune: {
          detuneMhz: Number(tuneDetuneMhz.toFixed(3)),
          ...noiseBed.getTuningInfo()
        },
        favorites: [...favorites],
        weatherOverride: state.weatherOverride ? state.weatherOverride.key : "live",
        dayOverride: state.dayOverride === 1 ? "day" : state.dayOverride === 0 ? "night" : "auto",
        scene: state.scene ? { ...state.scene } : null
      };
    },
    getScene() {
      return state.scene
        ? { ...state.scene }
        : { kind: "clear", day: 1, cloud: 0.1, rain: 0, snow: 0, fog: 0, storm: 0 };
    },
    togglePower() {
      soundButton.click();
    },
    setPower(on) {
      if (Boolean(on) !== audioState.on) soundButton.click();
    },
    stepStation(delta) {
      const next = clamp(state.activeIndex + delta, 0, STATIONS.length - 1);
      if (next === state.activeIndex) return false;
      jumpToStation(next, { gesture: true });
      return true;
    },
    tunePreview,
    tuneCommit
  });

  // Initialize
  ["pointerdown", "keydown"].forEach((type) => {
    window.addEventListener(type, () => {
      sfx.unlock();
      resumeAudioTap();
    }, { capture: true, passive: true });
  });

  // 关掉浏览器整页双指缩放（iOS Safari 不认 user-scalable=no，靠 gesture 事件拦；
  // canvas 的 touch-action:none 与 pointer 事件不受影响，模型双指缩放照常）
  ["gesturestart", "gesturechange", "gestureend"].forEach((type) => {
    document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
  });

  applySkin(document.documentElement.dataset.skin || "golden", { persist: false });
  buildKnobTicks();
  buildDial();
  syncMapAccessibility();
  renderFavorites();
  setupMediaSession();
  renderSleepUI();
  setupWeatherLab();

  const initialStation = STATIONS[initialIndex];
  showStation(initialIndex);
  setVisualPosition(stationPos(initialStation), {
    ariaText: `${initialStation.freq.toFixed(2)} 兆赫，${initialStation.city}，${initialStation.station}`
  });
  updateClock();

  window.setInterval(() => {
    if (document.hidden) return;
    fetchWeatherData()
      .then((data) => {
        if (data.filter(Boolean).length === 0) return;
        writeWeatherCache(data);
        applyWeatherData(data, { allowAuto: false });
      })
      .catch(() => {});
  }, WEATHER_TTL);

  initWeather();
})();
