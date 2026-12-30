import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const modelsDir = path.join(root, "models");
const args = process.argv.slice(2);
const dump = args.includes("--dump");
const only = args.find((arg) => !arg.startsWith("--"));
const radioSource = fs.readFileSync(path.join(root, "assets/radio3d.js"), "utf8");
const motionMatch = radioSource.match(/const SPEAKER_MOTION = (\{[\s\S]*?\n\});/);
if (!motionMatch) throw new Error("SPEAKER_MOTION missing from assets/radio3d.js");
const SPEAKER_MOTION = Function(`"use strict"; return (${motionMatch[1]});`)();

// 活动组的边界与前方不可穿透的固定件；Sculta 坐标中 y0 越小越靠前
const SPEAKER_GUARDS = {
  gothic: {
    bounds: "speaker_frame",
    blockers: ["brand_back", "brand_plate"]
  },
  golden: { bounds: "speaker_frame", blockers: ["brand_plate", "brand_rivets"] },
  seafoam: { bounds: "speaker_frame", blockers: ["brand_plate"] },
  space: { bounds: "speaker_frame", blockers: ["brand_plate"] },
  neon: { bounds: "left_panel_edge", blockers: ["brand_plate", "brand_rim"] },
  clear: { bounds: "speaker_frame", blockers: ["brand_plate"] },
  alu: { bounds: "speaker_frame", blockers: ["brand_plate"] },
  prism: { bounds: "speaker_frame", blockers: ["brand_plate"] }
};

// 喇叭中心/前脸必须随活动组一起动的圆形及同心部件
const SPEAKER_CIRCLE_PARTS = {
  gothic: ["rose_glass", "rose_spokes", "rose_rings", "rose_gems", "rose_hub", "rose_hub_gem"],
  golden: ["speaker_rings", "speaker_dust"],
  seafoam: ["grille_center", "grille_hub", "hub_rings", "hub_dot"],
  space: ["speaker_ring", "speaker_dust_ring", "speaker_dust", "speaker_bar"],
  neon: ["speaker_outer_rings", "speaker_recess", "speaker_inner", "speaker_neon_left", "speaker_neon_right", "speaker_orb"],
  clear: ["speaker_cone_outer", "speaker_ring", "speaker_mid", "speaker_mid_ring", "speaker_inner", "speaker_dust"],
  alu: [],
  prism: ["speaker_cone", "speaker_orange_ring", "speaker_cream_ring", "speaker_brass_ring", "speaker_gold_disc", "speaker_coil_ring", "speaker_coil", "speaker_coil_rings", "speaker_dust"]
};

function parseGlb(file) {
  const buffer = fs.readFileSync(file);
  const jsonLength = buffer.readUInt32LE(12);
  const json = JSON.parse(buffer.subarray(20, 20 + jsonLength).toString("utf8"));
  return { json, buffer, binStart: 20 + jsonLength + 8 };
}

// 信号柱的安装面，以及必须避开的开关/螺丝/铆钉类前景件
const SIGNAL_MOUNTS = {
  gothic: "panel_dark",
  golden: "fascia_cream",
  seafoam: "front_panel",
  space: "front_panel",
  neon: "right_panel",
  clear: "front_panel",
  alu: "cabinet",
  prism: "front_pcb"
};
const SIGNAL_MOUNT_NAMES = new Set(Object.values(SIGNAL_MOUNTS));
const SIGNAL_COLLIDER = /(screw|rivet|stud|^switch_|^power_led|^led_bezel)/;

function pointInTri2D(px, pz, t) {
  const side = (ax, az, bx, bz, cx, cz) => (ax - cx) * (bz - cz) - (bx - cx) * (az - cz);
  const d1 = side(px, pz, t[2], t[3], t[0], t[1]);
  const d2 = side(px, pz, t[4], t[5], t[2], t[3]);
  const d3 = side(px, pz, t[0], t[1], t[4], t[5]);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

const identity = () => [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
  [0, 0, 0, 1]
];

function multiply(a, b) {
  const out = identity();
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      out[r][c] = a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c] + a[r][3] * b[3][c];
    }
  }
  return out;
}

function localMatrix(node) {
  if (node.matrix) {
    const m = node.matrix;
    const out = identity();
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) out[r][c] = m[c * 4 + r];
    }
    return out;
  }
  const [tx, ty, tz] = node.translation || [0, 0, 0];
  const [x, y, z, w] = node.rotation || [0, 0, 0, 1];
  const [sx, sy, sz] = node.scale || [1, 1, 1];
  const xx = x * x;
  const yy = y * y;
  const zz = z * z;
  const xy = x * y;
  const xz = x * z;
  const yz = y * z;
  const wx = w * x;
  const wy = w * y;
  const wz = w * z;
  return [
    [(1 - 2 * (yy + zz)) * sx, 2 * (xy - wz) * sy, 2 * (xz + wy) * sz, tx],
    [2 * (xy + wz) * sx, (1 - 2 * (xx + zz)) * sy, 2 * (yz - wx) * sz, ty],
    [2 * (xz - wy) * sx, 2 * (yz + wx) * sy, (1 - 2 * (xx + yy)) * sz, tz],
    [0, 0, 0, 1]
  ];
}

function transformPoint(m, x, y, z) {
  return [
    m[0][0] * x + m[0][1] * y + m[0][2] * z + m[0][3],
    m[1][0] * x + m[1][1] * y + m[1][2] * z + m[1][3],
    m[2][0] * x + m[2][1] * y + m[2][2] * z + m[2][3]
  ];
}

function auditModel(file) {
  const parsed = parseGlb(file);
  const gltf = parsed.json;
  const scene = gltf.scenes[gltf.scene ?? 0];
  const parts = new Map();
  const triSets = new Map();
  const solidTris = new Map();
  const visit = (nodeIndex, parent) => {
    const node = gltf.nodes[nodeIndex];
    const world = multiply(parent, localMatrix(node));
    if (node.mesh !== undefined) {
      const mesh = gltf.meshes[node.mesh];
      let min = [Infinity, Infinity, Infinity];
      let max = [-Infinity, -Infinity, -Infinity];
      for (const primitive of mesh.primitives) {
        const accessor = gltf.accessors[primitive.attributes.POSITION];
        const a = accessor.min;
        const b = accessor.max;
        for (let i = 0; i < 8; i += 1) {
          const p = transformPoint(world, i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]);
          for (let k = 0; k < 3; k += 1) {
            min[k] = Math.min(min[k], p[k]);
            max[k] = Math.max(max[k], p[k]);
          }
        }
      }
      // GLB（Y-up，正面 +Z）→ Sculta 坐标（X 宽、Y 深且正面为负、Z 高）
      const bbox = {
        x0: min[0], x1: max[0],
        y0: -max[2], y1: -min[2],
        z0: min[1], z1: max[1]
      };
      parts.set(node.name, bbox);
      const wantMount = SIGNAL_MOUNT_NAMES.has(node.name);
      const wantSolid = SIGNAL_COLLIDER.test(node.name);
      if ((wantMount || wantSolid) && !triSets.has(node.name) && !solidTris.has(node.name)) {
        const tris = [];
        const solids = [];
        for (const primitive of mesh.primitives) {
          const posAcc = gltf.accessors[primitive.attributes.POSITION];
          const posView = gltf.bufferViews[posAcc.bufferView];
          const posOff = parsed.binStart + (posView.byteOffset || 0) + (posAcc.byteOffset || 0);
          const stride = posView.byteStride || 12;
          const points = [];
          for (let i = 0; i < posAcc.count; i += 1) {
            const o = posOff + i * stride;
            const p = transformPoint(world, parsed.buffer.readFloatLE(o), parsed.buffer.readFloatLE(o + 4), parsed.buffer.readFloatLE(o + 8));
            points.push(p);
          }
          let indices = null;
          if (primitive.indices !== undefined) {
            const idxAcc = gltf.accessors[primitive.indices];
            const idxView = gltf.bufferViews[idxAcc.bufferView];
            const idxOff = parsed.binStart + (idxView.byteOffset || 0) + (idxAcc.byteOffset || 0);
            indices = [];
            for (let i = 0; i < idxAcc.count; i += 1) {
              if (idxAcc.componentType === 5123) indices.push(parsed.buffer.readUInt16LE(idxOff + i * 2));
              else if (idxAcc.componentType === 5125) indices.push(parsed.buffer.readUInt32LE(idxOff + i * 4));
              else indices.push(parsed.buffer.readUInt8(idxOff + i));
            }
          }
          const count = indices ? indices.length : points.length;
          for (let t = 0; t + 2 < count; t += 3) {
            const a = points[indices ? indices[t] : t];
            const b = points[indices ? indices[t + 1] : t + 1];
            const c = points[indices ? indices[t + 2] : t + 2];
            if (!a || !b || !c) continue;
            if (wantMount) {
              const area2 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
              if (Math.abs(area2) < 1e-12) continue;
              tris.push([a[0], a[1], b[0], b[1], c[0], c[1]]);
            }
            if (wantSolid) solids.push([a[0], -a[2], a[1], b[0], -b[2], b[1], c[0], -c[2], c[1]]);
          }
        }
        if (wantMount) triSets.set(node.name, tris);
        if (wantSolid) solidTris.set(node.name, solids);
      }
    }
    for (const child of node.children || []) visit(child, world);
  };
  visit(scene.nodes[0], identity());
  return { name: path.basename(file, ".glb"), parts, triSets, solidTris };
}

const r3 = (v) => (Math.round(v * 10000) / 10000).toFixed(4);
const box = (b) => `x[${r3(b.x0)}..${r3(b.x1)}] y[${r3(b.y0)}..${r3(b.y1)}] z[${r3(b.z0)}..${r3(b.z1)}]`;

const union = (...boxes) => {
  const list = boxes.filter(Boolean);
  if (!list.length) return null;
  return {
    x0: Math.min(...list.map((b) => b.x0)),
    x1: Math.max(...list.map((b) => b.x1)),
    y0: Math.min(...list.map((b) => b.y0)),
    y1: Math.max(...list.map((b) => b.y1)),
    z0: Math.min(...list.map((b) => b.z0)),
    z1: Math.max(...list.map((b) => b.z1))
  };
};

// 两个矩形在 XZ 平面上的间距：正数为分离距离（含对角），负数为重叠深度
const xzGap = (a, b) => {
  const dx = Math.max(a.x0 - b.x1, b.x0 - a.x1);
  const dz = Math.max(a.z0 - b.z1, b.z0 - a.z1);
  if (dx >= 0 && dz >= 0) return Math.hypot(dx, dz);
  if (dx >= 0) return dx;
  if (dz >= 0) return dz;
  return Math.max(dx, dz);
};

const EXTERIOR = [/^antenna_/, /^handle_/, /^feet($|_)/, /^foot_/, /^legs$/, /^spire_/, /^wheel_/, /^top_bar_/, /^top_vent/, /^top_bolt/, /^top_screw/];
const isExterior = (name) => EXTERIOR.some((re) => re.test(name));

function auditRules(model) {
  const { parts } = model;
  const failures = [];
  const notes = [];
  const cabEntry = [...parts.entries()].find(([name]) => /^cabinet/.test(name));
  if (!cabEntry) {
    return { failures: ["missing cabinet part"], notes };
  }
  const cab = cabEntry[1];

  // 1) 除天线/提手/脚/顶饰/顶彩条/顶散热外，所有部件（含旋钮、文字、彩条）都必须落在机身 XZ 轮廓内
  for (const [name, b] of parts) {
    if (isExterior(name)) continue;
    const margins = [b.x0 - cab.x0, cab.x1 - b.x1, b.z0 - cab.z0, cab.z1 - b.z1];
    const worst = Math.min(...margins);
    if (worst < -0.0005) {
      const side = margins.indexOf(worst);
      failures.push(`bounds: ${name} outside cabinet ${["left", "right", "bottom", "top"][side]} by ${(-worst * 1000).toFixed(1)}mm`);
    }
  }

  const get = (name) => parts.get(name) || null;
  const prefix = (re) => union(...[...parts.entries()].filter(([name]) => re.test(name)).map(([, b]) => b));
  const modules = {
    dial: union(get("dial_bezel"), get("dial_glass")),
    window: union(get("night_bezel"), get("night_glass"), get("night_bezel_inner")),
    station: get("station_plate"),
    brand: get("brand_plate"),
    knob: prefix(/^knob_|^dial_ticks_static$/),
    powerSwitch: prefix(/^switch_/),
    powerLabel: get("power_text"),
    signalLabel: get("signal_text"),
    signalBars: get("signal_bars"),
    led: get("power_led"),
    speaker: union(get("speaker_frame"), get("speaker_cloth"))
  };

  // 2) 旋钮与刻度盘/观测窗/铭牌/标签保持净距
  const gapRule = (label, a, b, min) => {
    if (!a || !b) return;
    const gap = xzGap(a, b);
    if (gap < min) failures.push(`spacing: ${label} gap ${(gap * 1000).toFixed(1)}mm < ${(min * 1000).toFixed(1)}mm`);
  };
  gapRule("knob↔dial", modules.knob, modules.dial, 0.004);
  gapRule("knob↔stationPlate", modules.knob, modules.station, 0.004);
  gapRule("knob↔powerLabel", modules.knob, modules.powerLabel, 0.004);
  gapRule("knob↔signalLabel", modules.knob, modules.signalLabel, 0.004);
  gapRule("powerLabel↔signalLabel", modules.powerLabel, modules.signalLabel, 0.004);
  gapRule("powerLabel↔stationPlate", modules.powerLabel, modules.station, 0.003);
  gapRule("signalLabel↔stationPlate", modules.signalLabel, modules.station, 0.003);
  gapRule("knob↔window", modules.knob, modules.window, 0.0015);

  // 3) 标签必须真的露在面板前面（不能被整块面板包住/盖住）
  for (const labelName of ["power_text", "signal_text"]) {
    const l = parts.get(labelName);
    if (!l) continue;
    for (const [name, b] of parts) {
      if (name === labelName || /^back/.test(name)) continue;
      const covers = b.x0 <= l.x0 + 0.0005 && b.x1 >= l.x1 - 0.0005 && b.z0 <= l.z0 + 0.0005 && b.z1 >= l.z1 - 0.0005;
      const enclosesDepth = b.y0 < l.y0 - 0.0002 && b.y1 > l.y0 + 0.0002;
      if (covers && enclosesDepth) failures.push(`visibility: ${labelName} buried behind ${name}`);
    }
  }

  // 4) 标签与对应控件对中
  const center = (b, axis = "x") => (axis === "x" ? (b.x0 + b.x1) / 2 : (b.z0 + b.z1) / 2);
  if (modules.powerLabel && modules.powerSwitch) {
    const offset = Math.abs(center(modules.powerLabel) - center(modules.powerSwitch));
    notes.push(`power label Δx=${(offset * 1000).toFixed(1)}mm`);
    if (offset > 0.02) failures.push(`align: power label off switch center by ${(offset * 1000).toFixed(1)}mm`);
  }
  if (modules.signalLabel && modules.signalBars) {
    const offset = Math.abs(center(modules.signalLabel) - center(modules.signalBars));
    const ledBlocks = modules.led && modules.led.x1 > modules.signalBars.x0 - 0.01;
    notes.push(`signal label Δx=${(offset * 1000).toFixed(1)}mm${ledBlocks ? " (LED beside bars)" : ""}`);
    if (offset > 0.02 && !ledBlocks) failures.push(`align: signal label off bars center by ${(offset * 1000).toFixed(1)}mm`);
  }
  // 5) 旋钮/铭牌/窗口等关键净距输出，便于审阅
  const pairNote = (name, a, b) => {
    if (a && b) notes.push(`${name}=${(xzGap(a, b) * 1000).toFixed(1)}mm`);
  };
  pairNote("knob-dial", modules.knob, modules.dial);
  pairNote("knob-window", modules.knob, modules.window);
  pairNote("knob-station", modules.knob, modules.station);
  pairNote("station-window", modules.station, modules.window);
  pairNote("dial-window", modules.dial, modules.window);

  const skin = model.name.replace(/-\d+$/, "");
  // 6) 信号柱：必须完整落在安装面上，且避开开关/螺丝/铆钉等前景件
  if (modules.signalBars) {
    const mountName = SIGNAL_MOUNTS[skin];
    const mountBox = get(mountName);
    const mountTris = model.triSets.get(mountName);
    if (!mountName || !mountBox || !mountTris?.length) {
      failures.push(`signal-bars: missing mount ${mountName || "?"} for ${skin}`);
    } else {
      const eps = 0.0005;
      const corners = [
        [modules.signalBars.x0 + eps, modules.signalBars.z0 + eps],
        [modules.signalBars.x1 - eps, modules.signalBars.z0 + eps],
        [modules.signalBars.x0 + eps, modules.signalBars.z1 - eps],
        [modules.signalBars.x1 - eps, modules.signalBars.z1 - eps]
      ];
      let outside = 0;
      for (const [cx, cz] of corners) {
        if (cx < mountBox.x0 || cx > mountBox.x1 || cz < mountBox.z0 || cz > mountBox.z1) outside += 1;
        else if (!mountTris.some((t) => pointInTri2D(cx, cz, t))) outside += 1;
      }
      const proud = mountBox.y0 - modules.signalBars.y0;
      notes.push(`signal on ${mountName} overhang=${outside} proud=${(proud * 1000).toFixed(1)}mm`);
      if (outside > 0) failures.push(`signal-bars: ${outside} corner(s) overhang ${mountName} (out of bounds/clipping)`);
      if (proud < 0.0008) failures.push(`signal-bars: sunk into ${mountName} (only ${(proud * 1000).toFixed(1)}mm proud)`);
    }
    // 逐个三角面算距：同类螺丝/铆钉常合并成一个网格，按整体包围盒会误报
    let hitName = "";
    let hitGap = Infinity;
    let hitRule = 0;
    for (const [name, tris] of model.solidTris) {
      const min = /^switch_/.test(name) ? 0.002 : 0.0015;
      for (const t of tris) {
        if (Math.min(t[1], t[4], t[7]) >= modules.signalBars.y1) continue;
        const triBox = {
          x0: Math.min(t[0], t[3], t[6]),
          x1: Math.max(t[0], t[3], t[6]),
          z0: Math.min(t[2], t[5], t[8]),
          z1: Math.max(t[2], t[5], t[8])
        };
        const gap = xzGap(modules.signalBars, triBox);
        if (gap < hitGap) {
          hitGap = gap;
          hitName = name;
          hitRule = min;
        }
      }
    }
    if (hitGap < hitRule) {
      failures.push(`signal-bars: collides with ${hitName} (gap ${(hitGap * 1000).toFixed(1)}mm < ${(hitRule * 1000).toFixed(1)}mm)`);
    }
  }

  // 7) 播放弹动：8 套皮肤的活动喇叭组在最大幅度下不得越出喇叭舱，也不得穿到前置固定件前面
  const motion = SPEAKER_MOTION[skin];
  const guard = SPEAKER_GUARDS[skin];
  if (!motion || !guard) {
    failures.push(`speaker-motion: missing config for ${skin}`);
  } else {
    const active = [];
    for (const partName of motion.parts) {
      const b = parts.get(partName);
      if (!b) failures.push(`speaker-motion: missing part ${partName}`);
      else active.push([partName, b]);
    }
    for (const partName of SPEAKER_CIRCLE_PARTS[skin] || []) {
      if (!parts.has(partName)) failures.push(`speaker-motion: missing round part ${partName}`);
      else if (!motion.parts.includes(partName)) failures.push(`speaker-motion: round part ${partName} must move with speaker`);
    }
    const bounds = parts.get(guard.bounds);
    if (!bounds) failures.push(`speaker-motion: missing bounds ${guard.bounds}`);
    if (!active.length || !bounds) return { failures, notes, cabinet: cabEntry[0] };
    const activeUnion = union(...active.map(([, b]) => b));
    const cx = (activeUnion.x0 + activeUnion.x1) / 2;
    const cz = (activeUnion.z0 + activeUnion.z1) / 2;
    const activeNames = new Set(motion.parts);
    const activeFront = Math.min(...active.map(([, b]) => b.y0));
    for (const [name, b] of parts) {
      if (activeNames.has(name) || !/^(speaker_|grille_|weave_|hub_|left_panel$)/.test(name)) continue;
      if (/^(brand_|rose_)/.test(name)) continue;
      if (activeFront > b.y0 + 0.0005) {
        failures.push(`speaker-motion: active group sits behind fixed ${name} by ${((activeFront - b.y0) * 1000).toFixed(1)}mm`);
      }
    }
    const scale = 1 + motion.scale;
    const push = motion.push || 0;
    const moved = active.map(([name, b]) => {
      const out = {
        x0: cx + (b.x0 - cx) * scale,
        x1: cx + (b.x1 - cx) * scale,
        z0: cz + (b.z0 - cz) * scale,
        z1: cz + (b.z1 - cz) * scale,
        y0: b.y0 - push,
        y1: b.y1 - push
      };
      const margins = [out.x0 - bounds.x0, bounds.x1 - out.x1, out.z0 - bounds.z0, bounds.z1 - out.z1];
      const worst = Math.min(...margins);
      if (worst < -0.0002) {
        failures.push(`speaker-motion: ${name} exceeds ${guard.bounds} by ${(-worst * 1000).toFixed(1)}mm at max pulse`);
      }
      return [name, out, worst];
    });
    let minMargin = Math.min(...moved.map(([, , margin]) => margin));
    let minBlockClear = Infinity;
    for (const blockerName of guard.blockers) {
      const blocker = parts.get(blockerName);
      if (!blocker) {
        failures.push(`speaker-motion: missing blocker ${blockerName}`);
        continue;
      }
      for (const [name, out] of moved) {
        if (xzGap(out, blocker) >= 0) continue;
        const clearance = out.y0 - blocker.y0;
        minBlockClear = Math.min(minBlockClear, clearance);
        if (clearance < -0.00005) {
          failures.push(`speaker-motion: ${name} protrudes ${(-clearance * 1000).toFixed(1)}mm past ${blockerName} at max pulse`);
        }
      }
    }
    const blockNote = Number.isFinite(minBlockClear) ? ` blocker-clear=${(minBlockClear * 1000).toFixed(1)}mm` : "";
    notes.push(`speaker-motion=${(motion.scale * 100).toFixed(1)}%/${(motion.push * 1000).toFixed(1)}mm bounds-margin=${(minMargin * 1000).toFixed(1)}mm${blockNote}`);
  }
  return { failures, notes, cabinet: cabEntry[0] };
}

const files = fs.readdirSync(modelsDir).filter((name) => name.endsWith(".glb") && (!only || name.startsWith(only))).sort();
let failedModels = 0;
for (const name of files) {
  const model = auditModel(path.join(modelsDir, name));
  if (dump) {
    console.log(`\n=== ${model.name} ===`);
    for (const [part, b] of [...model.parts.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      console.log(`${part.padEnd(22)} ${box(b)}`);
    }
  } else {
    const result = auditRules(model);
    const ok = result.failures.length === 0;
    if (!ok) failedModels += 1;
    console.log(`${ok ? "OK  " : "FAIL"} ${model.name}`);
    if (result.notes.length) console.log(`     ${result.notes.join(" · ")}`);
    for (const failure of result.failures) console.log(`     - ${failure}`);
  }
}
if (!dump) {
  console.log(failedModels === 0 ? "ALL MODEL AUDITS PASSED" : `${failedModels} MODEL(S) FAILED AUDIT`);
  process.exit(failedModels ? 1 : 0);
}
