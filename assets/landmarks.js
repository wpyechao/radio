(() => {
  "use strict";

  // 每座城市一套手绘矢量地标。局部坐标：原点在地标底部中心，y 向上为正。
  // 1 单位约等于 960px 高视口里的 1px；所有配色由 stage.js 按昼夜/天气注入。

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function rgba(c, a = 1) {
    return `rgba(${Math.round(clamp(c[0], 0, 255))},${Math.round(clamp(c[1], 0, 255))},${Math.round(clamp(c[2], 0, 255))},${clamp(a, 0, 1).toFixed(3)})`;
  }

  function mix(a, b, t) {
    const k = clamp(t, 0, 1);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }

  function hash(n) {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  }

  function site(g, view, x, extra, fn) {
    g.save();
    g.translate(x, view.baseY);
    g.scale(view.s * extra, -view.s * extra);
    fn(g);
    g.restore();
  }

  function poly(g, pts, close = true) {
    g.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      if (i === 0) g.moveTo(pts[i][0], pts[i][1]);
      else g.lineTo(pts[i][0], pts[i][1]);
    }
    if (close) g.closePath();
  }

  function box(g, x0, y0, x1, y1) {
    g.beginPath();
    g.rect(x0, y0, x1 - x0, y1 - y0);
  }

  function disc(g, x, y, r) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
  }

  function fillInk(g, S, a = 1) {
    g.fillStyle = rgba(S.ink, a);
    g.fill();
  }

  function fillCol(g, c, a = 1) {
    g.fillStyle = rgba(c, a);
    g.fill();
  }

  function line(g, pts, c, a = 1, w = 1.1) {
    g.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      if (i === 0) g.moveTo(pts[i][0], pts[i][1]);
      else g.lineTo(pts[i][0], pts[i][1]);
    }
    g.strokeStyle = rgba(c, a);
    g.lineWidth = w;
    g.lineJoin = "round";
    g.lineCap = "round";
    g.stroke();
  }

  function glow(g, x, y, r, c, a) {
    if (a <= 0.012) return;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, rgba(c, a));
    grad.addColorStop(0.45, rgba(c, a * 0.42));
    grad.addColorStop(1, rgba(c, 0));
    g.fillStyle = grad;
    disc(g, x, y, r);
    g.fill();
  }

  function windows(g, S, x0, y0, cols, rows, w, h, gapX, gapY, prob, seed, warmRatio = 0.7) {
    if (S.lit < 0.04) return;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const k = hash(seed + r * 13.71 + c * 7.33);
        if (k > prob) continue;
        const tone = hash(seed + r * 3.17 + c * 5.91 + 17.3);
        g.fillStyle = rgba(tone < warmRatio ? S.warm : S.cool, S.lit * (0.26 + 0.56 * tone));
        g.fillRect(x0 + c * (w + gapX), y0 + r * (h + gapY), w, h);
      }
    }
  }

  function snowLine(g, S, pts, w = 2.2, a = 0.82) {
    if (S.snowMix < 0.03) return;
    line(g, pts, S.snow, a * S.snowMix, w);
  }

  function snowBox(g, S, x0, y0, x1, y1, h = 2.4) {
    if (S.snowMix < 0.03) return;
    g.fillStyle = rgba(S.snow, 0.86 * S.snowMix);
    g.fillRect(x0, y1 - h * 0.6, x1 - x0, h);
  }

  function glowWarm(g, S, x, y, r, strength = 1, c = S.warm) {
    if (S.lit < 0.04) return;
    glow(g, x, y, r, c, 0.3 * S.lit * strength);
  }

  function rimStroke(g, S, w = 1.15, a = 0.42) {
    g.strokeStyle = rgba(S.rim, a);
    g.lineWidth = w;
    g.lineJoin = "round";
    g.stroke();
  }

  // ---------- 北京 ----------
  function beijing(g, S, V) {
    // 天坛祈年殿
    site(g, V, V.leftX, 1, (c) => {
      for (let i = 0; i < 3; i += 1) {
        const bay = 82 - i * 12;
        const y0 = i * 10;
        box(c, -bay, y0, bay, y0 + 10);
        fillCol(c, i === 2 ? mix(S.ink, S.rim, 0.18) : mix(S.ink, S.ink2, 0.4));
        // 汉白玉栏杆
        const rail = rgba(S.rim, 0.28 + 0.12 * S.day);
        c.strokeStyle = rail;
        c.lineWidth = 0.9;
        c.beginPath();
        for (let px = -bay + 5; px <= bay - 5; px += 7) {
          c.moveTo(px, y0 + 10);
          c.lineTo(px, y0 + 15);
        }
        c.stroke();
        line(c, [[-bay, y0 + 15], [bay, y0 + 15]], S.rim, 0.24, 0.9);
        snowBox(c, S, -bay, y0, bay, y0 + 10, 2);
      }
      // 殿身
      poly(c, [[-45, 30], [45, 30], [39, 82], [-39, 82]]);
      fillInk(c, S);
      // 朱红柱列
      for (let i = -3; i <= 3; i += 1) {
        const x = i * 11;
        line(c, [[x, 32], [x * 0.9, 78]], mix(S.ink, [150, 62, 46], 0.35 + 0.2 * S.day), 0.55, 2);
      }
      // 殿门暖光
      if (S.lit > 0.04) {
        for (let i = -1; i <= 1; i += 1) {
          const x = i * 16;
          box(c, x - 5, 33, x + 5, 56);
          fillCol(c, S.warm, 0.34 * S.lit);
        }
        glowWarm(c, S, 0, 46, 34, 0.7);
      }
      // 三重攒尖檐
      const eaves = [
        { y: 58, out: 66, top: 78 },
        { y: 82, out: 55, top: 100 },
        { y: 104, out: 42, top: 122 }
      ];
      for (let i = 0; i < eaves.length; i += 1) {
        const e = eaves[i];
        c.beginPath();
        c.moveTo(-e.out - 5, e.y + 8);
        c.quadraticCurveTo(-e.out + 2, e.y - 2, -e.out + 12, e.y - 2);
        c.lineTo(e.out - 12, e.y - 2);
        c.quadraticCurveTo(e.out - 2, e.y - 2, e.out + 5, e.y + 8);
        c.quadraticCurveTo(e.out * 0.52, e.top - 12, 0, e.top);
        c.quadraticCurveTo(-e.out * 0.52, e.top - 12, -e.out - 5, e.y + 8);
        c.closePath();
        c.fillStyle = rgba(mix(S.ink, [10, 14, 20], 0.25), 0.98);
        c.fill();
        // 檐口受光
        line(c, [[-e.out - 5, e.y + 8], [-e.out + 8, e.y - 1], [e.out - 8, e.y - 1], [e.out + 5, e.y + 8]], S.rim, 0.5, 1.3);
        // 瓦垄
        c.strokeStyle = rgba(S.rim, 0.17);
        c.lineWidth = 0.9;
        c.beginPath();
        for (let k = -3; k <= 3; k += 1) {
          c.moveTo(k * e.out * 0.2, e.y + 6);
          c.lineTo(k * e.out * 0.1, e.top - 4);
        }
        c.stroke();
        // 檐下灯火
        if (S.lit > 0.04) {
          line(c, [[-e.out + 9, e.y - 3], [e.out - 9, e.y - 3]], S.warm, 0.42 * S.lit, 1.6);
          glowWarm(c, S, 0, e.y - 2, e.out * 0.62, 0.55);
        }
        snowLine(c, S, [[-e.out + 6, e.y + 1], [0, e.top - 2], [e.out - 6, e.y + 1]], 2.4, 0.7);
      }
      // 鎏金宝顶
      disc(c, 0, 128, 6.4);
      fillCol(c, mix(S.warm, [255, 226, 158], 0.55), 0.9);
      disc(c, 0, 137, 4.6);
      fillCol(c, mix(S.warm, [255, 226, 158], 0.55), 0.9);
      poly(c, [[-1.7, 141], [1.7, 141], [0.6, 160], [0, 166], [-0.6, 160]]);
      fillCol(c, mix(S.warm, [255, 230, 168], 0.55), 0.92);
      glowWarm(c, S, 0, 138, 26, 0.85, mix(S.warm, [255, 232, 170], 0.4));
    });

    // 央视总部大楼
    site(g, V, V.rightX, 0.84, (c) => {
      // 左塔
      poly(c, [[-64, 0], [-34, 0], [-2, 104], [-22, 128]]);
      fillInk(c, S);
      // 顶部悬挑横梁
      poly(c, [[-22, 128], [42, 114], [40, 96], [-17, 110]]);
      fillInk(c, S);
      // 右塔
      poly(c, [[18, 0], [50, 0], [42, 98], [12, 104]]);
      fillInk(c, S);
      // 玻璃幕墙斜纹
      c.save();
      c.beginPath();
      c.moveTo(-64, 0); c.lineTo(-34, 0); c.lineTo(-2, 104); c.lineTo(-22, 128);
      c.moveTo(18, 0); c.lineTo(50, 0); c.lineTo(42, 98); c.lineTo(12, 104);
      c.clip();
      c.strokeStyle = rgba(S.cool, 0.2 + 0.12 * S.day);
      c.lineWidth = 1;
      c.beginPath();
      for (let k = -8; k < 26; k += 1) {
        c.moveTo(-70 + k * 8, 0);
        c.lineTo(-30 + k * 8, 140);
      }
      c.stroke();
      c.restore();
      // 轮廓受光
      line(c, [[-64, 0], [-22, 128], [42, 114]], S.rim, 0.42, 1.2);
      line(c, [[50, 0], [42, 98], [12, 104]], S.rim, 0.36, 1.2);
      // 窗灯点
      if (S.lit > 0.04) {
        for (let i = 0; i < 26; i += 1) {
          const row = Math.floor(hash(i * 41.7) * 22);
          const side = i % 2 === 0 ? -1 : 1;
          const t = row / 22;
          const x = side < 0 ? -47 + t * 25 + hash(i) * 16 : 32 - t * 9 + hash(i) * 12;
          const y = 12 + row * 4.8;
          c.fillStyle = rgba(hash(i * 7.1) < 0.6 ? S.warm : S.cool, S.lit * (0.22 + 0.4 * hash(i * 3.3)));
          c.fillRect(x, y, 1.6, 2.6);
        }
        // 悬挑层灯带（标志性的空中走廊）
        line(c, [[-16, 109], [39, 97]], S.cool, 0.4 * S.lit, 1.6);
        glowWarm(c, S, 10, 104, 34, 0.55);
      }
      line(c, [[-22, 128], [-20, 142]], S.rim, 0.42, 1.1);
      snowLine(c, S, [[-22, 129], [42, 115]], 2, 0.7);
      // 配楼
      box(c, -86, 0, -64, 30);
      fillInk(c, S, 0.92);
      box(c, 48, 0, 86, 42);
      fillInk(c, S, 0.92);
      windows(c, S, -82, 8, 2, 3, 3.2, 4, 4, 5, 0.6, 3.7);
      windows(c, S, 52, 8, 3, 5, 3, 4, 4.4, 4.6, 0.6, 9.1);
    });
  }

  // ---------- 上海 ----------
  function shanghai(g, S, V) {
    // 东方明珠
    site(g, V, V.leftX, 1, (c) => {
      // 斜撑与立柱
      poly(c, [[-34, 0], [-25, 0], [-6, 62], [-13, 66]]);
      fillInk(c, S);
      poly(c, [[34, 0], [25, 0], [6, 62], [13, 66]]);
      fillInk(c, S);
      poly(c, [[-13, 0], [-5, 0], [-2, 58], [-7, 58]]);
      fillInk(c, S);
      poly(c, [[13, 0], [5, 0], [2, 58], [7, 58]]);
      fillInk(c, S);
      box(c, -3.4, 0, 3.4, 186);
      fillInk(c, S);
      // 底座环
      c.beginPath();
      c.ellipse(0, 14, 34, 5, 0, 0, TAU);
      c.fillStyle = rgba(S.ink2, 0.9);
      c.fill();
      // 三颗球
      const balls = [[0, 76, 25], [0, 134, 17.5], [0, 180, 7.6]];
      for (let i = 0; i < balls.length; i += 1) {
        const [bx, by, br] = balls[i];
        disc(c, bx, by, br);
        fillInk(c, S);
        // 球体结构环与高光
        c.save();
        disc(c, bx, by, br - 0.5);
        c.clip();
        for (let k = -2; k <= 2; k += 1) {
          c.beginPath();
          c.ellipse(bx, by + k * br * 0.36, br * 1.02, br * 0.16, 0, 0, TAU);
          c.strokeStyle = rgba(S.rim, 0.26);
          c.lineWidth = 0.9;
          c.stroke();
        }
        c.fillStyle = rgba(S.cool, 0.16 + 0.2 * S.lit);
        c.fillRect(bx - br, by + br * 0.15, br * 2, br * 0.22);
        c.restore();
        c.beginPath();
        c.arc(bx, by, br, Math.PI * 0.15, Math.PI * 0.95);
        c.strokeStyle = rgba(mix(S.cool, S.warm, 0.35), 0.5 + 0.25 * S.lit);
        c.lineWidth = 1.5;
        c.stroke();
        if (S.lit > 0.04) glow(c, bx, by, br * (1.8 + S.lit), mix(S.cool, S.warm, 0.3), 0.24 * S.lit);
      }
      // 天线
      line(c, [[0, 187], [0, 224]], S.rim, 0.62, 1.5);
      line(c, [[0, 200], [0, 236]], S.rim, 0.4, 0.9);
      if (S.lit > 0.04) {
        glow(c, 0, 238, 10, S.hot, 0.5 * S.lit);
        c.fillStyle = rgba(S.hot, 0.7 + 0.3 * S.lit);
        disc(c, 0, 238, 1.7);
        c.fill();
        // 球体灯带亮点
        for (let i = 0; i < 7; i += 1) {
          const a = -Math.PI * 0.15 + i * 0.32;
          c.fillStyle = rgba(S.warm, 0.5 * S.lit);
          disc(c, Math.cos(a) * 25, 76 + Math.sin(a) * 16, 0.9);
          c.fill();
        }
      }
      snowLine(c, S, [[-22, 97], [0, 101.5], [22, 97]], 2.2, 0.68);
    });

    // 陆家嘴三件套
    site(g, V, V.rightX, 0.84, (c) => {
      // 上海中心（左）
      c.save();
      c.translate(-36, 0);
      c.beginPath();
      c.moveTo(-20, 0);
      c.lineTo(20, 0);
      c.bezierCurveTo(17, 90, 12, 160, 7, 212);
      c.lineTo(2, 230);
      c.lineTo(-6, 225);
      c.bezierCurveTo(-12, 160, -17, 90, -20, 0);
      c.closePath();
      fillInk(c, S);
      c.save();
      c.clip();
      c.strokeStyle = rgba(S.cool, 0.2 + 0.1 * S.day);
      c.lineWidth = 1.1;
      for (let k = -3; k <= 3; k += 1) {
        c.beginPath();
        c.moveTo(k * 5.4, 2);
        c.bezierCurveTo(k * 5.4 + 9, 70, k * 4.6 - 7, 160, k * 2.4 + 2, 228);
        c.stroke();
      }
      c.restore();
      line(c, [[-20, 0], [-6, 225], [2, 230]], S.rim, 0.46, 1.15);
      line(c, [[20, 0], [7, 212]], S.rim, 0.34, 1.1);
      windows(c, S, -12, 14, 5, 22, 2.2, 3.4, 4.4, 7.2, 0.5, 21.4, 0.45);
      c.restore();

      // 环球金融中心（中，开瓶器）
      c.save();
      c.translate(4, 0);
      c.beginPath();
      c.moveTo(-13, 0);
      c.lineTo(13, 0);
      c.lineTo(10, 208);
      c.lineTo(-10, 208);
      c.closePath();
      // 风洞
      c.moveTo(-6.2, 184);
      c.lineTo(6.2, 184);
      c.lineTo(4.6, 201);
      c.lineTo(-4.6, 201);
      c.closePath();
      c.fillStyle = rgba(S.ink, 0.98);
      c.fill("evenodd");
      // 风洞边缘受光
      line(c, [[-6.2, 184], [-4.6, 201], [4.6, 201], [6.2, 184]], S.cool, 0.5, 1.2);
      line(c, [[-13, 0], [-10, 208]], S.rim, 0.42, 1.05);
      line(c, [[13, 0], [10, 208]], S.rim, 0.32, 1.05);
      for (let k = -3; k <= 3; k += 1) {
        line(c, [[k * 3.3, 4], [k * 2.6, 180]], S.cool, 0.13 + 0.06 * S.day, 0.9);
      }
      windows(c, S, -8.4, 12, 4, 24, 2, 3.2, 3.6, 6.8, 0.44, 33.2, 0.4);
      c.restore();

      // 金茂大厦（右）
      c.save();
      c.translate(38, 0);
      const tiers = [[15, 0, 62], [12.6, 62, 98], [10.4, 98, 130], [8.4, 130, 158], [6.2, 158, 176]];
      for (let i = 0; i < tiers.length; i += 1) {
        const [tw, y0, y1] = tiers[i];
        box(c, -tw, y0, tw, y1);
        fillInk(c, S);
        line(c, [[-tw - 1.6, y1], [tw + 1.6, y1]], S.rim, 0.4, 1.1);
        for (let k = -2; k <= 2; k += 1) {
          line(c, [[k * tw * 0.32, y0 + 3], [k * tw * 0.32, y1 - 2]], S.cool, 0.11 + 0.05 * S.day, 0.8);
        }
      }
      poly(c, [[-2.6, 176], [2.6, 176], [0.7, 205], [0, 214], [-0.7, 205]]);
      fillCol(c, mix(S.ink, S.rim, 0.22));
      line(c, [[-15, 0], [-6.2, 176]], S.rim, 0.32, 1);
      windows(c, S, -9.5, 8, 5, 26, 1.8, 3, 2.8, 6.2, 0.38, 47.8, 0.66);
      if (S.lit > 0.04) glow(c, 0, 182, 16, S.warm, 0.3 * S.lit);
      c.restore();
      // 底部裙楼
      box(c, -58, 0, 58, 10);
      fillInk(c, S, 0.9);
      windows(c, S, -52, 2, 12, 1, 4, 3, 4.4, 2, 0.55, 51.2);
    });
  }

  // ---------- 杭州 ----------
  function hangzhou(g, S, V) {
    // 雷峰塔
    site(g, V, V.leftX, 1, (c) => {
      const gold = mix(S.warm, [255, 226, 150], 0.5);
      box(c, -60, 0, 60, 10);
      fillCol(c, mix(S.ink, S.rim, 0.14));
      box(c, -52, 10, 52, 20);
      fillCol(c, mix(S.ink, S.rim, 0.2));
      snowBox(c, S, -60, 0, 60, 10, 2.2);
      snowBox(c, S, -52, 10, 52, 20, 2);
      line(c, [[-52, 20], [52, 20]], S.rim, 0.3, 0.9);

      const tiers = [
        [39, 20, 50],
        [35, 51, 78],
        [31, 80, 105],
        [27, 108, 131],
        [23, 134, 155]
      ];
      for (let i = 0; i < tiers.length; i += 1) {
        const [w, y0, y1] = tiers[i];
        // 塔身
        box(c, -w, y0, w, y1);
        fillInk(c, S);
        // 窗与拱门
        const winW = i === 0 ? 6 : 4.6;
        for (let k = -1; k <= 1; k += 1) {
          if (i === 0 && k === 0) continue;
          const wx = k * (w * 0.56);
          box(c, wx - winW, y0 + 9, wx + winW, y0 + 22);
          if (S.lit > 0.04) fillCol(c, S.warm, 0.5 * S.lit);
          else fillCol(c, mix(S.ink, S.rim, 0.25), 0.8);
        }
        if (i === 0) {
          box(c, -6.5, y0, 6.5, y0 + 26);
          fillCol(c, S.warm, 0.34 + 0.22 * S.lit);
        }
        // 檐板 + 翘角
        const eaveY = y1;
        poly(c, [[-w - 8, eaveY], [w + 8, eaveY], [w + 5.4, eaveY + 5.4], [-w - 5.4, eaveY + 5.4]]);
        fillCol(c, mix(S.ink, S.rim, 0.1));
        poly(c, [[-w - 8, eaveY], [-w - 14.5, eaveY + 5.8], [-w - 5.4, eaveY + 5.4]]);
        fillInk(c, S);
        poly(c, [[w + 8, eaveY], [w + 14.5, eaveY + 5.8], [w + 5.4, eaveY + 5.4]]);
        fillInk(c, S);
        line(c, [[-w - 14.5, eaveY + 5.8], [-w - 5.4, eaveY + 5.4], [w + 5.4, eaveY + 5.4], [w + 14.5, eaveY + 5.8]], S.rim, 0.5, 1.2);
        // 塔檐金灯
        if (S.lit > 0.04) {
          line(c, [[-w - 10, eaveY - 1.4], [w + 10, eaveY - 1.4]], gold, 0.62 * S.lit, 1.5);
          glowWarm(c, S, 0, eaveY, w * 0.95, 0.42, gold);
        }
        // 檐下斗拱刻线
        c.strokeStyle = rgba(S.rim, 0.2);
        c.lineWidth = 0.8;
        c.beginPath();
        for (let px = -w; px <= w; px += 6) {
          c.moveTo(px, eaveY);
          c.lineTo(px, eaveY - 4);
        }
        c.stroke();
        snowLine(c, S, [[-w - 9, eaveY + 5.5], [0, eaveY + 7.2], [w + 9, eaveY + 5.5]], 2.2, 0.72);
      }
      // 塔刹
      box(c, -7, 160, 7, 167);
      fillCol(c, mix(S.ink, S.rim, 0.22));
      const rings = [[0, 172, 6.4], [0, 179, 5.2], [0, 185, 4.2], [0, 190.5, 3.2]];
      for (const [rx, ry, rr] of rings) {
        disc(c, rx, ry, rr);
        fillCol(c, mix(S.ink, gold, 0.42 + 0.3 * S.lit));
      }
      line(c, [[0, 193], [0, 207]], S.rim, 0.6, 1.4);
      glowWarm(c, S, 0, 182, 30, 0.7, gold);
    });

    // 保俶塔 + 断桥
    site(g, V, V.rightX, 0.9, (c) => {
      // 保俶塔（右侧）
      c.save();
      c.translate(52, 0);
      for (let i = 0; i < 7; i += 1) {
        const w = 12.5 - i * 0.95;
        const y0 = i * 18.6;
        box(c, -w, y0, w, y0 + 15.6);
        fillInk(c, S);
        box(c, -w - 3.2, y0 + 14, w + 3.2, y0 + 18.2);
        fillCol(c, mix(S.ink, S.rim, 0.12));
        line(c, [[-w - 3.2, y0 + 18.2], [w + 3.2, y0 + 18.2]], S.rim, 0.42, 1);
        line(c, [[-w + 2.4, y0 + 2], [w - 2.4, y0 + 2]], S.rim, 0.16, 0.8);
        if (S.lit > 0.04 && i % 2 === 0) {
          c.fillStyle = rgba(S.warm, 0.36 * S.lit);
          c.fillRect(-1.2, y0 + 5, 2.4, 4.4);
        }
      }
      box(c, -3.2, 132, 3.2, 142);
      fillCol(c, mix(S.ink, S.rim, 0.26));
      line(c, [[0, 142], [0, 172]], S.rim, 0.58, 1.4);
      disc(c, 0, 150, 2.4);
      fillCol(c, S.rim, 0.55);
      snowLine(c, S, [[-4, 132.4], [4, 132.4]], 1.8, 0.7);
      c.restore();

      // 断桥（左侧）
      c.save();
      c.translate(-34, 0);
      c.beginPath();
      c.moveTo(-92, 10);
      c.quadraticCurveTo(-50, 30, 0, 31);
      c.quadraticCurveTo(50, 30, 92, 10);
      c.lineTo(92, 2);
      c.quadraticCurveTo(50, 21, 0, 22);
      c.quadraticCurveTo(-50, 21, -92, 2);
      c.closePath();
      fillInk(c, S);
      // 桥洞
      c.beginPath();
      c.moveTo(-30, 2);
      c.quadraticCurveTo(-26, 15.5, 0, 15.5);
      c.quadraticCurveTo(26, 15.5, 30, 2);
      c.closePath();
      c.fillStyle = rgba(S.groundFog || S.far, 0.5);
      c.fill();
      line(c, [[-92, 10], [0, 31], [92, 10]], S.rim, 0.54, 1.25);
      if (S.lit > 0.04) {
        for (const k of [-0.72, -0.36, 0, 0.36, 0.72]) {
          const bx = k * 92;
          const by = 10 + 21 * (1 - Math.pow(Math.abs(k), 1.6)) + 6.5;
          c.fillStyle = rgba(S.warm, 0.62 * S.lit);
          disc(c, bx, by, 1.5);
          c.fill();
          glow(c, bx, by, 9, S.warm, 0.34 * S.lit);
        }
      }
      // 桥栏
      c.strokeStyle = rgba(S.rim, 0.25);
      c.lineWidth = 0.8;
      c.beginPath();
      for (let px = -84; px <= 84; px += 8) {
        const t = 1 - Math.abs(px) / 92;
        const y = 11 + 17 * (1 - Math.pow(1 - t, 1.5));
        c.moveTo(px, y);
        c.lineTo(px, y + 4.2);
      }
      c.stroke();
      // 桥墩
      box(c, -56, 0, -48, 20);
      fillInk(c, S);
      box(c, 48, 0, 56, 20);
      fillInk(c, S);
      snowLine(c, S, [[-88, 11], [0, 31.5], [88, 11]], 2, 0.62);
      // 三潭印月
      for (let i = 0; i < 3; i += 1) {
        const tx = 74 + i * 12;
        const ty = 6 + (i % 2) * 1.5;
        box(c, tx - 2.2, ty, tx + 2.2, ty + 7);
        fillInk(c, S);
        disc(c, tx, ty + 9.6, 3);
        fillInk(c, S);
        if (S.lit > 0.04) {
          c.fillStyle = rgba(S.warm, 0.75 * S.lit);
          c.fillRect(tx - 1.1, ty + 3.2, 2.2, 2.6);
          glow(c, tx, ty + 4.4, 9, S.warm, 0.4 * S.lit);
        }
      }
      // 水面波光
      line(c, [[-98, 1.2], [98, 1.2]], S.rim, 0.14, 0.9);
      line(c, [[-70, -3], [64, -3]], S.cool, 0.12, 0.9);
      c.restore();
    });
  }

  // ---------- 广州 ----------
  function guangzhou(g, S, V) {
    // 广州塔（小蛮腰）
    site(g, V, V.leftX, 1, (c) => {
      c.beginPath();
      c.moveTo(-25, 0);
      c.bezierCurveTo(-12, 42, -7.6, 82, -7.6, 112);
      c.bezierCurveTo(-7.6, 148, -10, 180, -17, 204);
      c.lineTo(17, 204);
      c.bezierCurveTo(10, 180, 7.6, 148, 7.6, 112);
      c.bezierCurveTo(7.6, 82, 12, 42, 25, 0);
      c.closePath();
      fillInk(c, S);
      // 塔身斜交网格
      c.save();
      c.clip();
      c.strokeStyle = rgba(S.cool, 0.2 + 0.14 * S.lit);
      c.lineWidth = 0.95;
      c.beginPath();
      for (let k = -320; k < 320; k += 11) {
        c.moveTo(k, 0);
        c.lineTo(k + 120, 208);
        c.moveTo(k + 120, 0);
        c.lineTo(k, 208);
      }
      c.stroke();
      c.restore();
      // 腰线与轮廓光
      line(c, [[-25, 0], [-7.6, 112], [-17, 204]], S.rim, 0.5, 1.25);
      line(c, [[25, 0], [7.6, 112], [17, 204]], S.rim, 0.4, 1.2);
      if (S.lit > 0.04) {
        line(c, [[-10, 16], [-4.6, 110], [-9, 196]], S.warm, 0.3 * S.lit, 1.6);
        line(c, [[10, 16], [4.6, 110], [9, 196]], S.cool, 0.42 * S.lit, 1.6);
        glow(c, 0, 112, 26, S.warm, 0.16 * S.lit);
      }
      // 顶台与天线
      c.beginPath();
      c.ellipse(0, 205, 17.5, 4.6, 0, 0, TAU);
      c.fillStyle = rgba(S.ink2, 0.96);
      c.fill();
      line(c, [[-17, 205], [0, 209.6], [17, 205]], S.rim, 0.5, 1.2);
      line(c, [[0, 209], [0, 248]], S.rim, 0.62, 1.6);
      line(c, [[0, 226], [0, 258]], S.rim, 0.42, 0.9);
      if (S.lit > 0.04) {
        glow(c, 0, 259, 9, S.hot, 0.5 * S.lit);
        c.fillStyle = rgba(S.hot, 0.75 + 0.25 * S.lit);
        disc(c, 0, 259, 1.6);
        c.fill();
        line(c, [[-12, 206], [0, 209], [12, 206]], S.warm, 0.5 * S.lit, 1.4);
      }
      // 基座
      box(c, -30, 0, 30, 7);
      fillInk(c, S, 0.95);
      snowLine(c, S, [[-25, 0.5], [25, 0.5]], 2, 0.35);
    });

    // 珠江新城东西塔
    site(g, V, V.rightX, 0.8, (c) => {
      // 西塔（广州国际金融中心，斜顶）
      c.save();
      c.translate(-22, 0);
      poly(c, [[-17, 0], [17, 0], [15, 152], [8, 198], [-13, 190]]);
      fillInk(c, S);
      c.save();
      c.clip();
      c.strokeStyle = rgba(S.cool, 0.16 + 0.08 * S.day);
      c.lineWidth = 0.9;
      c.beginPath();
      for (let k = -16; k <= 16; k += 4) {
        c.moveTo(k, 0);
        c.lineTo(k * 0.86, 200);
      }
      c.stroke();
      c.restore();
      line(c, [[-17, 0], [-13, 190], [8, 198], [15, 152]], S.rim, 0.46, 1.2);
      windows(c, S, -12, 12, 6, 18, 2, 3.2, 3.6, 7.8, 0.46, 61.3, 0.42);
      if (S.lit > 0.04) line(c, [[-12, 190.5], [8, 198]], S.warm, 0.55 * S.lit, 1.5);
      c.restore();

      // 东塔（周大福金融中心，阶梯退台）
      c.save();
      c.translate(24, 0);
      const steps = [[17, 0, 74], [15, 74, 124], [12.6, 124, 166], [10, 166, 196], [7.4, 196, 214]];
      for (let i = 0; i < steps.length; i += 1) {
        const [tw, y0, y1] = steps[i];
        box(c, -tw, y0, tw, y1);
        fillInk(c, S);
        line(c, [[-tw - 1.4, y1], [tw + 1.4, y1]], S.rim, 0.42, 1.1);
      }
      // 塔顶
      poly(c, [[-5, 214], [5, 214], [0, 226]]);
      fillCol(c, mix(S.ink, S.rim, 0.3));
      line(c, [[0, 226], [0, 240]], S.rim, 0.5, 1.2);
      c.save();
      box(c, -17, 0, 17, 214);
      c.clip();
      c.strokeStyle = rgba(S.cool, 0.14 + 0.07 * S.day);
      c.lineWidth = 0.9;
      c.beginPath();
      for (let k = -16; k <= 16; k += 4) {
        c.moveTo(k, 0);
        c.lineTo(k * 0.52, 216);
      }
      c.stroke();
      c.restore();
      windows(c, S, -11, 12, 5, 20, 2, 3.2, 3.4, 8.2, 0.4, 73.1, 0.62);
      if (S.lit > 0.04) {
        line(c, [[-10, 198], [0, 214], [10, 198]], S.warm, 0.5 * S.lit, 1.4);
        glow(c, 0, 212, 18, S.warm, 0.26 * S.lit);
      }
      c.restore();
      // 底部裙楼
      box(c, -52, 0, 52, 9);
      fillInk(c, S, 0.9);
      windows(c, S, -46, 2, 10, 1, 4, 3, 5, 2, 0.5, 83.7);
    });
  }

  // ---------- 深圳 ----------
  function shenzhen(g, S, V) {
    // 平安金融中心
    site(g, V, V.leftX, 1, (c) => {
      poly(c, [[-23, 0], [23, 0], [10, 208], [7, 232], [2, 240], [0, 262], [-2, 240], [-7, 232], [-10, 208]]);
      fillInk(c, S);
      // 收分棱线
      c.save();
      c.clip();
      for (let k = -3; k <= 3; k += 1) {
        if (k === 0) continue;
        line(c, [[k * 6.6, 0], [k * 2.5, 232]], S.cool, 0.16 + 0.08 * S.day, 0.95);
      }
      c.strokeStyle = rgba(S.rim, 0.09);
      c.lineWidth = 0.8;
      c.beginPath();
      for (let y = 12; y < 232; y += 11) {
        const half = 23 - (y / 232) * 15.5;
        c.moveTo(-half, y);
        c.lineTo(half, y);
      }
      c.stroke();
      c.restore();
      line(c, [[-23, 0], [-10, 208], [-7, 232], [0, 262]], S.rim, 0.5, 1.25);
      line(c, [[23, 0], [10, 208], [7, 232]], S.rim, 0.38, 1.15);
      windows(c, S, -17, 10, 6, 24, 2.2, 3.2, 4, 8.2, 0.42, 91.6, 0.58);
      if (S.lit > 0.04) {
        line(c, [[-6.4, 233], [0, 258], [6.4, 233]], S.warm, 0.6 * S.lit, 1.6);
        glow(c, 0, 236, 20, S.warm, 0.3 * S.lit);
        line(c, [[0, 246], [0, 262]], S.cool, 0.5 * S.lit, 1.2);
      }
      box(c, -32, 0, 32, 7);
      fillInk(c, S, 0.95);
      snowLine(c, S, [[-23, 1], [23, 1]], 2, 0.35);
    });

    // 春笋（华润大厦）
    site(g, V, V.rightX, 0.86, (c) => {
      c.beginPath();
      c.moveTo(-28, 0);
      c.bezierCurveTo(-24, 96, -13, 190, 0, 236);
      c.bezierCurveTo(13, 190, 24, 96, 28, 0);
      c.closePath();
      fillInk(c, S);
      // 竖向钢肋
      c.save();
      c.clip();
      const ribs = [-20, -11, -4, 4, 11, 20];
      for (let i = 0; i < ribs.length; i += 1) {
        const bx = ribs[i];
        c.beginPath();
        c.moveTo(bx, 0);
        c.bezierCurveTo(bx * 0.72, 92, bx * 0.34, 186, 0, 234);
        c.strokeStyle = rgba(S.rim, 0.2 + 0.12 * S.day);
        c.lineWidth = 1.05;
        c.stroke();
      }
      // 横向环纹
      c.strokeStyle = rgba(S.rim, 0.1);
      c.lineWidth = 0.8;
      c.beginPath();
      for (let y = 16; y < 220; y += 14) {
        const half = 27 * Math.sqrt(Math.max(0.02, 1 - Math.pow(y / 238, 1.7)));
        c.moveTo(-half, y);
        c.lineTo(half, y);
      }
      c.stroke();
      c.restore();
      line(c, [[-28, 0], [-12, 192], [0, 236]], S.rim, 0.55, 1.3);
      line(c, [[28, 0], [12, 192], [0, 236]], S.rim, 0.42, 1.2);
      windows(c, S, -18, 12, 5, 20, 2, 3, 4.6, 9.4, 0.36, 103.4, 0.7);
      if (S.lit > 0.04) {
        line(c, [[-8, 26], [-4, 150], [0, 232]], S.warm, 0.4 * S.lit, 1.5);
        line(c, [[8, 26], [4, 150], [0, 232]], S.cool, 0.42 * S.lit, 1.5);
        glow(c, 0, 232, 22, S.warm, 0.34 * S.lit);
      }
      line(c, [[0, 236], [0, 250]], S.rim, 0.5, 1.3);
      box(c, -20, 0, 20, 6);
      fillInk(c, S, 0.9);
    });
  }

  // ---------- 佛山 ----------
  function foshan(g, S, V) {
    // 佛山祖庙（镬耳山墙 + 硬山顶）
    site(g, V, V.leftX, 0.98, (c) => {
      // 台基
      box(c, -96, 0, 96, 8);
      fillCol(c, mix(S.ink, S.rim, 0.14));
      box(c, -88, 8, 88, 13);
      fillCol(c, mix(S.ink, S.rim, 0.08));
      snowBox(c, S, -96, 0, 96, 8, 2);

      // 两侧镬耳山墙
      for (const side of [-1, 1]) {
        const x0 = side * 82;
        const x1 = side * 60;
        c.beginPath();
        c.moveTo(x0, 8);
        c.lineTo(x0, 54);
        c.quadraticCurveTo(x0, 80, x0 - side * 11, 80);
        c.quadraticCurveTo(x1, 80, x1, 58);
        c.lineTo(x1, 8);
        c.closePath();
        fillInk(c, S);
        // 山墙灰塑边
        c.beginPath();
        c.moveTo(x0, 54);
        c.quadraticCurveTo(x0, 80, x0 - side * 11, 80);
        c.quadraticCurveTo(x1, 80, x1, 58);
        rimStroke(c, S, 1.15, 0.42);
        snowLine(c, S, [[x0, 56], [x0 - side * 11, 80.5], [x1, 58]], 2.1, 0.66);
      }

      // 硬山顶屋面
      poly(c, [[-74, 58], [-58, 82], [58, 82], [74, 58], [64, 54], [-64, 54]]);
      fillCol(c, mix(S.ink, [8, 11, 16], 0.3));
      line(c, [[-58, 82], [58, 82]], S.rim, 0.5, 1.4);
      line(c, [[-74, 58], [-58, 82]], S.rim, 0.32, 1);
      line(c, [[74, 58], [58, 82]], S.rim, 0.32, 1);
      // 屋脊灰塑宝珠与鳌鱼
      disc(c, 0, 86, 4);
      fillCol(c, mix(S.ink, S.rim, 0.3));
      poly(c, [[-58, 82], [-66, 88], [-52, 84]]);
      fillInk(c, S);
      poly(c, [[58, 82], [66, 88], [52, 84]]);
      fillInk(c, S);
      // 瓦垄
      c.strokeStyle = rgba(S.rim, 0.16);
      c.lineWidth = 0.85;
      c.beginPath();
      for (let px = -54; px <= 54; px += 6) {
        c.moveTo(px, 82);
        c.lineTo(px * 1.24, 58);
      }
      c.stroke();
      snowLine(c, S, [[-62, 82.6], [0, 83.4], [62, 82.6]], 2.6, 0.72);

      // 殿身与廊柱
      box(c, -58, 13, 58, 56);
      fillInk(c, S);
      for (const px of [-58, -32, -8, 8, 32, 58]) {
        box(c, px - 2.4, 13, px + 2.4, 54);
        fillCol(c, mix(S.ink, [156, 60, 44], 0.34 + 0.16 * S.day));
      }
      // 中间大门（暖光）
      box(c, -7, 13, 7, 48);
      fillCol(c, S.warm, 0.28 + 0.36 * S.lit);
      // 两侧花窗
      for (const sx of [-1, 1]) {
        box(c, sx * 34 - 11, 24, sx * 34 + 11, 44);
        fillCol(c, S.warm, 0.14 + 0.34 * S.lit);
        c.strokeStyle = rgba(S.ink, 0.75);
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(sx * 34, 24);
        c.lineTo(sx * 34, 44);
        c.moveTo(sx * 34 - 11, 34);
        c.lineTo(sx * 34 + 11, 34);
        c.stroke();
      }
      // 檐下红灯笼
      for (const lx of [-48, 48]) {
        disc(c, lx, 51, 4.2);
        fillCol(c, [214, 82, 58], 0.78 + 0.2 * S.lit);
        line(c, [[lx, 55], [lx, 58]], S.rim, 0.5, 0.9);
        if (S.lit > 0.04) glow(c, lx, 51, 15, [255, 128, 84], 0.5 * S.lit);
      }
      glowWarm(c, S, 0, 36, 44, 0.55);
      // 门口石狮剪影
      for (const sx of [-1, 1]) {
        box(c, sx * 26 - 5, 8, sx * 26 + 5, 18);
        fillInk(c, S);
        disc(c, sx * 26, 21, 4.6);
        fillInk(c, S);
      }
    });

    // 世纪莲体育中心
    site(g, V, V.rightX, 0.8, (c) => {
      // 碗身
      c.beginPath();
      c.moveTo(-88, 0);
      c.quadraticCurveTo(-76, 42, -60, 58);
      c.quadraticCurveTo(0, 70, 60, 58);
      c.quadraticCurveTo(76, 42, 88, 0);
      c.closePath();
      fillInk(c, S);
      // 碗口
      c.beginPath();
      c.ellipse(0, 58, 60, 11, 0, 0, TAU);
      c.fillStyle = rgba(S.ink2, 0.95);
      c.fill();
      line(c, [[-60, 58], [0, 69], [60, 58]], S.rim, 0.34, 1.1);
      // 莲花花瓣
      for (let i = 0; i < 7; i += 1) {
        const a = (-54 + i * 18) * Math.PI / 180;
        const px = Math.sin(a) * 74;
        const py = 44 + Math.cos(a) * 20;
        c.save();
        c.translate(px, py);
        c.rotate(a * 0.95);
        c.beginPath();
        c.moveTo(0, -8);
        c.bezierCurveTo(-15, 12, -12, 42, 0, 58);
        c.bezierCurveTo(12, 42, 15, 12, 0, -8);
        c.closePath();
        c.fillStyle = rgba(mix(S.ink, S.rim, 0.2 + 0.12 * S.day), 0.97);
        c.fill();
        c.strokeStyle = rgba(S.rim, 0.46);
        c.lineWidth = 1.1;
        c.stroke();
        c.beginPath();
        c.moveTo(0, 2);
        c.lineTo(0, 48);
        c.strokeStyle = rgba(S.rim, 0.2);
        c.lineWidth = 0.8;
        c.stroke();
        if (S.lit > 0.04) {
          c.beginPath();
          c.moveTo(-4, 20);
          c.quadraticCurveTo(0, 52, 0, 60);
          c.strokeStyle = rgba(i % 2 ? S.warm : S.cool, 0.4 * S.lit);
          c.lineWidth = 1.3;
          c.stroke();
        }
        c.restore();
      }
      snowLine(c, S, [[-58, 59], [0, 70], [58, 59]], 2.2, 0.5);
      // 碗身肋条
      c.strokeStyle = rgba(S.rim, 0.15);
      c.lineWidth = 0.9;
      c.beginPath();
      for (let k = -4; k <= 4; k += 1) {
        c.moveTo(k * 17, 2);
        c.quadraticCurveTo(k * 15, 34, k * 12.6, 59);
      }
      c.stroke();
      // 底部亮灯
      for (let k = -3; k <= 3; k += 1) {
        c.fillStyle = rgba(k % 2 ? S.cool : S.warm, (0.22 + 0.42 * S.lit) * 0.8);
        c.fillRect(k * 16 - 5, 6, 10, 2);
      }
    });
  }

  // ---------- 孟买 ----------
  function mumbai(g, S, V) {
    // 印度门
    site(g, V, V.leftX, 1, (c) => {
      box(c, -86, 0, 86, 8);
      fillCol(c, mix(S.ink, S.rim, 0.15));
      snowBox(c, S, -86, 0, 86, 8, 1.6);
      // 主体（外框 + 中央大拱 + 两侧小拱）
      c.beginPath();
      c.rect(-70, 8, 140, 86);
      // 中央大拱
      c.moveTo(23, 8);
      c.lineTo(23, 50);
      c.arc(0, 50, 23, 0, Math.PI);
      c.lineTo(-23, 8);
      c.closePath();
      // 两侧小拱
      for (const sx of [-1, 1]) {
        const cx = sx * 48;
        c.moveTo(cx + 7, 8);
        c.lineTo(cx + 7, 27);
        c.arc(cx, 27, 7, 0, Math.PI);
        c.lineTo(cx - 7, 8);
        c.closePath();
      }
      c.fillStyle = rgba(S.ink, 0.99);
      c.fill("evenodd");
      // 线脚与立柱
      line(c, [[-70, 90], [70, 90]], S.rim, 0.42, 1.3);
      line(c, [[-70, 82], [70, 82]], S.rim, 0.24, 0.9);
      for (const px of [-62, -36, 36, 62]) {
        line(c, [[px, 10], [px, 80]], S.rim, 0.16, 1.2);
      }
      // 大拱轮廓高光
      c.beginPath();
      c.moveTo(-23, 8);
      c.lineTo(-23, 50);
      c.arc(0, 50, 23, Math.PI, 0);
      c.strokeStyle = rgba(S.rim, 0.42);
      c.lineWidth = 1.2;
      c.stroke();
      // 拱内暖灯
      if (S.lit > 0.04) {
        glow(c, 0, 26, 34, S.warm, 0.34 * S.lit);
        c.fillStyle = rgba(S.warm, 0.34 * S.lit);
        c.fillRect(-17, 44, 34, 2.2);
      }
      // 中央穹顶 + 顶饰
      c.beginPath();
      c.moveTo(-21, 94);
      c.bezierCurveTo(-22, 114, -8, 122, 0, 126);
      c.bezierCurveTo(8, 122, 22, 114, 21, 94);
      c.closePath();
      fillInk(c, S);
      box(c, -24, 90, 24, 95);
      fillCol(c, mix(S.ink, S.rim, 0.14));
      line(c, [[-21, 95], [-8, 118], [0, 126], [8, 118], [21, 95]], S.rim, 0.4, 1.1);
      line(c, [[0, 126], [0, 138]], S.rim, 0.55, 1.4);
      disc(c, 0, 132, 2.6);
      fillCol(c, mix(S.ink, S.rim, 0.4));
      snowLine(c, S, [[-18, 100], [0, 126], [18, 100]], 1.8, 0.5);
      // 四角小亭
      for (const sx of [-1, 1]) {
        const cx = sx * 58;
        box(c, cx - 8, 92, cx + 8, 98);
        fillInk(c, S);
        for (const dx of [-6, 0, 6]) {
          box(c, cx + dx - 1.2, 98, cx + dx + 1.2, 112);
          fillInk(c, S);
        }
        c.beginPath();
        c.moveTo(cx - 9, 112);
        c.quadraticCurveTo(cx, 126, cx + 9, 112);
        c.closePath();
        fillInk(c, S);
        line(c, [[cx, 122], [cx, 130]], S.rim, 0.45, 1);
      }
    });

    // 泰姬玛哈酒店
    site(g, V, V.rightX, 0.86, (c) => {
      // 主楼
      box(c, -74, 0, 74, 72);
      fillInk(c, S);
      // 两翼塔楼
      for (const sx of [-1, 1]) {
        const tx = sx * 79;
        box(c, tx - 8, 0, tx + 8, 86);
        fillInk(c, S);
        c.beginPath();
        c.moveTo(tx - 9, 86);
        c.quadraticCurveTo(tx, 104, tx + 9, 86);
        c.closePath();
        fillInk(c, S);
        line(c, [[tx, 102], [tx, 112]], S.rim, 0.5, 1.2);
      }
      // 中央穹顶与鼓座
      box(c, -25, 72, 25, 82);
      fillCol(c, mix(S.ink, S.rim, 0.12));
      c.beginPath();
      c.moveTo(-25, 82);
      c.bezierCurveTo(-27, 104, -10, 112, 0, 122);
      c.bezierCurveTo(10, 112, 27, 104, 25, 82);
      c.closePath();
      fillInk(c, S);
      line(c, [[-25, 82], [-14, 106], [0, 122], [14, 106], [25, 82]], S.rim, 0.42, 1.15);
      line(c, [[0, 122], [0, 136]], S.rim, 0.55, 1.4);
      // 两侧小穹顶
      for (const sx of [-1, 1]) {
        const dx = sx * 46;
        c.beginPath();
        c.moveTo(dx - 13, 80);
        c.quadraticCurveTo(dx, 104, dx + 13, 80);
        c.closePath();
        fillInk(c, S);
        line(c, [[dx, 96], [dx, 104]], S.rim, 0.45, 1.1);
      }
      // 立面拱窗
      const bays = [-56, -38, -20, 0, 20, 38, 56];
      for (let i = 0; i < bays.length; i += 1) {
        const bx = bays[i];
        const w = i === 3 ? 9 : 7;
        c.beginPath();
        c.moveTo(bx - w, 14);
        c.lineTo(bx - w, 38);
        c.arc(bx, 38, w, 0, Math.PI);
        c.lineTo(bx + w, 14);
        c.closePath();
        if (S.lit > 0.04) {
          c.fillStyle = rgba(S.warm, (i === 3 ? 0.6 : 0.4) * S.lit);
          c.fill();
        }
        c.strokeStyle = rgba(S.rim, 0.26);
        c.lineWidth = 0.9;
        c.stroke();
      }
      line(c, [[-74, 66], [74, 66]], S.rim, 0.32, 1);
      line(c, [[-74, 10], [74, 10]], S.rim, 0.2, 0.9);
      if (S.lit > 0.04) {
        glow(c, 0, 50, 48, S.warm, 0.26 * S.lit);
        glow(c, 0, 84, 26, S.warm, 0.24 * S.lit);
      }
      snowLine(c, S, [[-28, 72], [28, 72]], 1.8, 0.5);
      snowLine(c, S, [[-23, 86], [0, 122], [23, 86]], 1.8, 0.5);
      // 棕榈树
      for (const [tx, th] of [[-104, 68], [104, 62]]) {
        c.beginPath();
        c.moveTo(tx, 0);
        c.quadraticCurveTo(tx + 4, th * 0.55, tx, th);
        c.strokeStyle = rgba(S.ink, 0.98);
        c.lineWidth = 3;
        c.stroke();
        for (let k = -2; k <= 2; k += 1) {
          c.beginPath();
          c.moveTo(tx, th);
          c.quadraticCurveTo(tx + k * 12, th + 10 - Math.abs(k) * 3, tx + k * 22, th - 4 + Math.abs(k) * 3);
          c.strokeStyle = rgba(S.ink, 0.95);
          c.lineWidth = 2.4;
          c.stroke();
        }
      }
    });
  }

  // ---------- 湘南（江之岛） ----------
  function shonan(g, S, V) {
    // 江之岛 + Sea Candle
    site(g, V, V.leftX, 1, (c) => {
      // 岛体
      c.beginPath();
      c.moveTo(-128, 0);
      c.quadraticCurveTo(-92, 38, -46, 44);
      c.quadraticCurveTo(-14, 54, 20, 42);
      c.quadraticCurveTo(72, 38, 128, 0);
      c.closePath();
      c.fillStyle = rgba(mix(S.ink, S.far, 0.42), 0.97);
      c.fill();
      // 山脊与树丛
      c.strokeStyle = rgba(S.rim, 0.12);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-104, 8);
      c.quadraticCurveTo(-50, 40, 0, 44);
      c.quadraticCurveTo(52, 38, 104, 8);
      c.stroke();
      for (let i = 0; i < 14; i += 1) {
        const tx = -108 + i * 16 + hash(i * 3.1) * 6;
        const t = 1 - Math.abs(tx) / 128;
        const ty = 34 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.5) + 12 * t;
        if (ty < 6) continue;
        c.fillStyle = rgba(mix(S.ink, [22, 34, 34], 0.4 + 0.25 * S.day), 0.95);
        disc(c, tx, ty + 4, 5 + hash(i * 9.7) * 3);
        c.fill();
      }
      // 岛上小屋
      for (const [hx, hy, hw] of [[56, 22, 16], [76, 16, 13], [38, 30, 11]]) {
        box(c, hx, hy, hx + hw, hy + 10);
        fillInk(c, S);
        poly(c, [[hx - 2, hy + 10], [hx + hw * 0.5, hy + 18], [hx + hw + 2, hy + 10]]);
        fillInk(c, S);
        if (S.lit > 0.04) {
          c.fillStyle = rgba(S.warm, 0.5 * S.lit);
          c.fillRect(hx + 3, hy + 3, 3, 3.4);
          c.fillRect(hx + hw - 6, hy + 3, 3, 3.4);
        }
      }
      // Sea Candle 灯塔
      c.save();
      c.translate(-6, 44);
      poly(c, [[-5.5, 0], [5.5, 0], [4.6, 66], [-4.6, 66]]);
      fillInk(c, S);
      c.beginPath();
      c.ellipse(0, 68, 14.5, 4.2, 0, 0, TAU);
      c.fillStyle = rgba(mix(S.ink, S.rim, 0.16), 0.98);
      c.fill();
      box(c, -11, 68, 11, 74);
      fillInk(c, S);
      box(c, -3.6, 74, 3.6, 94);
      fillInk(c, S);
      poly(c, [[-4.6, 94], [4.6, 94], [0, 108]]);
      fillInk(c, S);
      line(c, [[0, 108], [0, 124]], S.rim, 0.55, 1.5);
      // 塔身受光与灯
      line(c, [[-5, 4], [-4.2, 64]], S.rim, 0.42, 1.1);
      line(c, [[5, 4], [4.2, 64]], S.rim, 0.32, 1);
      if (S.lit > 0.04) {
        line(c, [[-13, 71.6], [13, 71.6]], S.warm, 0.62 * S.lit, 1.8);
        glow(c, 0, 72, 26, S.warm, 0.42 * S.lit);
        glow(c, 0, 102, 16, S.cool, 0.34 * S.lit);
        c.fillStyle = rgba(S.cool, 0.7 * S.lit);
        disc(c, 0, 100, 1.8);
        c.fill();
      }
      snowLine(c, S, [[-14, 69.5], [0, 73], [14, 69.5]], 1.8, 0.55);
      c.restore();
      // 水面
      line(c, [[-128, 1], [128, 1]], S.rim, 0.14, 1);
    });

    // 鸟居 + 松
    site(g, V, V.rightX, 0.86, (c) => {
      // 鸟居立柱
      for (const sx of [-1, 1]) {
        poly(c, [[sx * 26, 0], [sx * 15, 0], [sx * 13, 78], [sx * 21, 78]]);
        fillInk(c, S);
        line(c, [[sx * 25, 2], [sx * 20.6, 78]], S.rim, 0.34, 1.2);
      }
      // 笠木（上横梁，两端上翘）
      c.beginPath();
      c.moveTo(-46, 84);
      c.quadraticCurveTo(0, 76, 46, 84);
      c.lineTo(46, 77);
      c.quadraticCurveTo(0, 69, -46, 77);
      c.closePath();
      fillInk(c, S);
      line(c, [[-46, 84], [0, 78.4], [46, 84]], S.rim, 0.44, 1.3);
      // 贯（下横梁）与额束
      box(c, -38, 62, 38, 69);
      fillInk(c, S);
      box(c, -4.5, 69, 4.5, 78);
      fillInk(c, S);
      line(c, [[-37, 68.4], [37, 68.4]], S.rim, 0.36, 1.1);
      // 柱子朱红受光
      for (const sx of [-1, 1]) {
        c.fillStyle = rgba([176, 64, 44], 0.3 + 0.22 * S.day);
        c.fillRect(sx * 20 - 2.2, 2, 3.2, 60);
      }
      if (S.lit > 0.04) {
        glow(c, -30, 60, 16, S.warm, 0.3 * S.lit);
        glow(c, 30, 60, 16, S.warm, 0.3 * S.lit);
      }
      snowLine(c, S, [[-44, 84.5], [0, 78.6], [44, 84.5]], 2, 0.7);
      // 礁石
      poly(c, [[-46, 0], [-30, 12], [-18, 8], [-8, 0]]);
      fillInk(c, S, 0.95);
      poly(c, [[12, 0], [26, 9], [40, 12], [52, 0]]);
      fillInk(c, S, 0.95);
      // 松树
      for (const [tx, th, tw] of [[-70, 96, 28], [70, 84, 24]]) {
        box(c, tx - 2.4, 0, tx + 2.4, th * 0.62);
        fillInk(c, S);
        for (let k = 0; k < 3; k += 1) {
          const ry = th * (0.46 + k * 0.18);
          const rw = tw * (1 - k * 0.22);
          c.beginPath();
          c.moveTo(tx - rw, ry - 6);
          c.quadraticCurveTo(tx - rw * 0.4, ry + 8, tx, ry + 12);
          c.quadraticCurveTo(tx + rw * 0.4, ry + 8, tx + rw, ry - 6);
          c.quadraticCurveTo(tx, ry - 1, tx - rw, ry - 6);
          c.closePath();
          fillInk(c, S);
        }
        snowLine(c, S, [[tx - tw * 0.6, th * 0.9], [tx, th * 1.04], [tx + tw * 0.6, th * 0.9]], 1.8, 0.4);
      }
      // 水面波光
      line(c, [[-84, 1.2], [84, 1.2]], S.rim, 0.16, 1);
      line(c, [[-64, -3], [70, -3]], S.cool, 0.12, 1);
    });
  }

  // ---------- 巴黎 ----------
  function paris(g, S, V) {
    // 埃菲尔铁塔
    site(g, V, V.leftX, 1, (c) => {
      const tower = () => {
        c.beginPath();
        c.moveTo(-50, 0);
        c.quadraticCurveTo(-41, 30, -36, 58);
        c.lineTo(-41, 60);
        c.lineTo(-41, 67);
        c.lineTo(-30, 69);
        c.quadraticCurveTo(-25, 92, -23, 118);
        c.lineTo(-27, 120);
        c.lineTo(-27, 127);
        c.lineTo(-17, 129);
        c.quadraticCurveTo(-13, 148, -11, 166);
        c.lineTo(-16, 168);
        c.lineTo(-16, 174);
        c.lineTo(-8.5, 176);
        c.lineTo(-5.4, 198);
        c.lineTo(-3, 201);
        c.lineTo(-1.5, 248);
        c.lineTo(0, 268);
        c.lineTo(1.5, 248);
        c.lineTo(3, 201);
        c.lineTo(5.4, 198);
        c.lineTo(8.5, 176);
        c.lineTo(16, 174);
        c.lineTo(16, 168);
        c.lineTo(11, 166);
        c.quadraticCurveTo(13, 148, 17, 129);
        c.lineTo(27, 127);
        c.lineTo(27, 120);
        c.lineTo(23, 118);
        c.quadraticCurveTo(25, 92, 30, 69);
        c.lineTo(41, 67);
        c.lineTo(41, 60);
        c.lineTo(36, 58);
        c.quadraticCurveTo(41, 30, 50, 0);
        c.lineTo(33, 0);
        c.quadraticCurveTo(29, 22, 22, 46);
        c.quadraticCurveTo(12, 34, 0, 34);
        c.quadraticCurveTo(-12, 34, -22, 46);
        c.quadraticCurveTo(-29, 22, -33, 0);
        c.closePath();
      };
      tower();
      fillInk(c, S);
      if (S.lit > 0.04) {
        tower();
        c.fillStyle = rgba(S.warm, 0.1 * S.lit);
        c.fill();
      }
      // 内部桁架
      c.save();
      tower();
      c.clip();
      c.strokeStyle = rgba(S.warm, 0.16 + 0.2 * S.lit);
      c.lineWidth = 0.85;
      c.beginPath();
      for (let k = -3; k <= 3; k += 1) {
        c.moveTo(k * 9, 60);
        c.lineTo(k * 4.2, 196);
      }
      for (let y = 76; y < 190; y += 11) {
        const half = 36 - (y - 60) * 0.24;
        c.moveTo(-half, y);
        c.lineTo(half, y);
      }
      c.stroke();
      c.restore();
      // 平台与轮廓高光
      line(c, [[-50, 0], [-36, 58], [-41, 67]], S.rim, 0.48, 1.25);
      line(c, [[50, 0], [36, 58], [41, 67]], S.rim, 0.38, 1.15);
      line(c, [[-30, 69], [-23, 118], [-27, 127]], S.rim, 0.38, 1.05);
      line(c, [[30, 69], [23, 118], [27, 127]], S.rim, 0.3, 1);
      line(c, [[-17, 129], [-11, 166], [-16, 174]], S.rim, 0.4, 1.05);
      line(c, [[17, 129], [11, 166], [16, 174]], S.rim, 0.32, 1);
      line(c, [[-41, 67], [41, 67]], S.rim, 0.46, 1.3);
      line(c, [[-27, 127], [27, 127]], S.rim, 0.46, 1.25);
      line(c, [[-16, 174], [16, 174]], S.rim, 0.46, 1.2);
      // 拱
      c.beginPath();
      c.moveTo(-24, 2);
      c.quadraticCurveTo(-19, 38, 0, 38);
      c.quadraticCurveTo(19, 38, 24, 2);
      c.strokeStyle = rgba(S.rim, 0.36);
      c.lineWidth = 1.5;
      c.stroke();
      if (S.lit > 0.04) {
        glow(c, 0, 18, 28, S.warm, 0.34 * S.lit);
        glow(c, 0, 262, 16, S.warm, 0.55 * S.lit);
        c.fillStyle = rgba([255, 236, 196], 0.72 * S.lit);
        disc(c, 0, 258, 2.6);
        c.fill();
      }
      snowLine(c, S, [[-40, 68], [40, 68]], 1.8, 0.5);
      snowLine(c, S, [[-26, 128], [26, 128]], 1.6, 0.5);
      snowLine(c, S, [[-15, 175], [15, 175]], 1.5, 0.5);
    });

    // 凯旋门 + 梧桐
    site(g, V, V.rightX, 1.0, (c) => {
      // 主体（evenodd 挖出三个拱门）
      c.beginPath();
      c.rect(-66, 0, 132, 78);
      c.rect(-72, 78, 144, 10);
      c.rect(-60, 88, 120, 6);
      // 中央大拱
      c.moveTo(19, 0);
      c.lineTo(19, 50);
      c.arc(0, 50, 19, 0, Math.PI);
      c.lineTo(-19, 0);
      c.closePath();
      // 两侧小拱
      for (const sx of [-1, 1]) {
        const cx = sx * 46;
        c.moveTo(cx + 6.4, 0);
        c.lineTo(cx + 6.4, 30);
        c.arc(cx, 30, 6.4, 0, Math.PI);
        c.lineTo(cx - 6.4, 0);
        c.closePath();
      }
      c.fillStyle = rgba(mix(S.ink, S.warm, 0.07 + 0.07 * S.lit), 0.99);
      c.fill("evenodd");
      if (S.lit > 0.04) {
        // 泛光灯下微微发暖
        c.beginPath();
        c.rect(-66, 0, 132, 78);
        c.rect(-72, 78, 144, 10);
        c.moveTo(19, 0);
        c.lineTo(19, 50);
        c.arc(0, 50, 19, 0, Math.PI);
        c.lineTo(-19, 0);
        c.closePath();
        c.fillStyle = rgba(S.warm, 0.16 * S.lit);
        c.fill("evenodd");
      }
      // 拱边高光与雕饰
      c.beginPath();
      c.moveTo(-19, 0);
      c.lineTo(-19, 50);
      c.arc(0, 50, 19, Math.PI, 0);
      c.strokeStyle = rgba(S.rim, 0.5);
      c.lineWidth = 1.3;
      c.stroke();
      line(c, [[-72, 88], [72, 88]], S.rim, 0.46, 1.3);
      line(c, [[-66, 78], [66, 78]], S.rim, 0.3, 1);
      line(c, [[-60, 94], [60, 94]], S.rim, 0.36, 1.1);
      // 四角浮雕
      for (const sx of [-1, 1]) {
        for (const [fx, fy, fw, fh] of [[sx * 44, 54, 20, 14], [sx * 44, 15, 16, 12]]) {
          box(c, fx - fw / 2, fy, fx + fw / 2, fy + fh);
          c.strokeStyle = rgba(S.rim, 0.18);
          c.lineWidth = 0.9;
          c.stroke();
        }
      }
      if (S.lit > 0.04) {
        glow(c, 0, 46, 46, S.warm, 0.52 * S.lit);
        c.fillStyle = rgba(S.warm, 0.5 * S.lit);
        c.fillRect(-2, 62, 4, 2);
      }
      snowLine(c, S, [[-72, 88.6], [0, 89.2], [72, 88.6]], 2.2, 0.66);
      // 梧桐树
      for (const [tx, th, tw] of [[-92, 64, 24], [92, 60, 22]]) {
        box(c, tx - 2, 0, tx + 2, th * 0.6);
        c.fillStyle = rgba(S.ink, 0.96);
        c.fill();
        for (let k = 0; k < 3; k += 1) {
          disc(c, tx + (k - 1) * 9, th * (0.62 + k * 0.1) + (k === 1 ? 10 : 0), tw * 0.62);
          c.fillStyle = rgba(mix(S.ink, [24, 42, 34], 0.35 + 0.2 * S.day), 0.94);
          c.fill();
        }
      }
    });
  }

  // ---------- 雷克雅未克 ----------
  function reykjavik(g, S, V) {
    // 哈尔格林姆斯大教堂
    site(g, V, V.leftX, 1, (c) => {
      // 中央塔身 + 尖顶
      poly(c, [[-16, 0], [16, 0], [13, 142], [-13, 142]]);
      fillInk(c, S);
      poly(c, [[-13, 142], [13, 142], [0, 208]]);
      fillInk(c, S);
      line(c, [[-13, 142], [0, 208], [13, 142]], S.rim, 0.46, 1.25);
      line(c, [[-16, 0], [-13, 142]], S.rim, 0.42, 1.2);
      line(c, [[16, 0], [13, 142]], S.rim, 0.32, 1.1);
      // 两侧玄武岩柱群
      const heights = [120, 102, 86, 71];
      for (const side of [-1, 1]) {
        for (let i = 0; i < heights.length; i += 1) {
          const bw = 9.4;
          const h = heights[i];
          const cx = side * (20.6 + i * 11.6);
          box(c, cx - bw / 2, 0, cx + bw / 2, h);
          fillInk(c, S);
          // 朝中心一侧受光
          const litX = cx - side * (bw / 2 - 1.2);
          line(c, [[litX, 4], [litX, h - 3]], S.rim, 0.34, 1.1);
          line(c, [[cx - bw / 2, h], [cx + bw / 2, h]], S.rim, 0.4, 1.2);
          snowLine(c, S, [[cx - bw / 2, h + 0.4], [cx + bw / 2, h + 0.4]], 1.8, 0.68);
        }
      }
      // 钟面
      disc(c, 0, 124, 7);
      fillCol(c, mix(S.ink, S.rim, 0.28 + 0.22 * S.lit));
      c.strokeStyle = rgba(S.rim, 0.58);
      c.lineWidth = 1.1;
      c.stroke();
      line(c, [[0, 124], [0, 129]], S.warm, 0.65 + 0.3 * S.lit, 1.2);
      line(c, [[0, 124], [3.4, 122]], S.warm, 0.65 + 0.3 * S.lit, 1.2);
      // 窄窗
      for (const sx of [-1, 1]) {
        box(c, sx * 6 - 1.3, 78, sx * 6 + 1.3, 100);
        fillCol(c, S.cool, 0.16 + 0.4 * S.lit);
        box(c, sx * 6 - 1.3, 44, sx * 6 + 1.3, 62);
        fillCol(c, S.cool, 0.14 + 0.32 * S.lit);
      }
      // 正门拱洞暖光
      c.beginPath();
      c.moveTo(-6.4, 0);
      c.lineTo(-6.4, 24);
      c.arc(0, 24, 6.4, 0, Math.PI);
      c.lineTo(6.4, 0);
      c.closePath();
      fillCol(c, S.warm, 0.42 + 0.34 * S.lit);
      glowWarm(c, S, 0, 20, 34, 0.7);
      // 柱群底部灯
      if (S.lit > 0.04) {
        for (const side of [-1, 1]) {
          for (let i = 0; i < 4; i += 1) {
            const cx = side * (20.6 + i * 11.6);
            c.fillStyle = rgba(S.warm, 0.36 * S.lit);
            c.fillRect(cx - 2, 3, 4, 1.6);
          }
        }
      }
      snowLine(c, S, [[-10, 160], [0, 206], [10, 160]], 1.6, 0.55);
    });

    // 太阳航海者 + 彩色小屋
    site(g, V, V.rightX, 0.9, (c) => {
      // 彩色小屋
      const houses = [
        [-78, 34, [196, 88, 72]],
        [-48, 42, [70, 140, 178]],
        [-14, 36, [226, 188, 98]],
        [18, 44, [96, 160, 126]],
        [50, 32, [188, 112, 78]]
      ];
      for (let i = 0; i < houses.length; i += 1) {
        const [hx, hh, col] = houses[i];
        const hw = 24;
        box(c, hx, 0, hx + hw, hh);
        fillCol(c, mix(S.ink, col, 0.52 + 0.2 * S.day + 0.06 * S.lit));
        poly(c, [[hx - 2.5, hh], [hx + hw / 2, hh + 15], [hx + hw + 2.5, hh]]);
        fillCol(c, mix(S.ink, mix(col, [30, 36, 46], 0.55), 0.9));
        snowLine(c, S, [[hx - 2.5, hh + 1], [hx + hw / 2, hh + 15], [hx + hw + 2.5, hh + 1]], 1.8, 0.72);
        if (S.lit > 0.04) {
          c.fillStyle = rgba(S.warm, 0.82 * S.lit);
          c.fillRect(hx + 5, hh * 0.35, 4.4, 5.6);
          c.fillRect(hx + hw - 9.4, hh * 0.35, 4.4, 5.6);
        }
      }
      // 太阳航海者（不锈钢船骨架）
      c.save();
      c.translate(-2, 9);
      c.scale(1.12, 1.12);
      // 底座
      box(c, -62, -8, 62, 5);
      fillCol(c, mix(S.ink, S.rim, 0.1));
      line(c, [[-62, 5], [62, 5]], S.rim, 0.32, 1);
      // 龙骨
      c.beginPath();
      c.moveTo(-62, 26);
      c.quadraticCurveTo(-42, 5, 0, 5);
      c.quadraticCurveTo(42, 5, 62, 26);
      c.strokeStyle = rgba(mix(S.ink, S.rim, 0.5));
      c.lineWidth = 3;
      c.stroke();
      c.strokeStyle = rgba(S.rim, 0.52 + 0.2 * S.lit);
      c.lineWidth = 1.3;
      c.stroke();
      // 肋骨
      for (let i = 0; i < 9; i += 1) {
        const rx = -48 + i * 12;
        const h = 18 + 22 * Math.pow(Math.abs(rx) / 48, 1.5);
        c.beginPath();
        c.moveTo(rx, 7);
        c.quadraticCurveTo(rx + 2.5, 7 + h * 0.6, rx, 7 + h);
        c.strokeStyle = rgba(mix(S.ink, S.rim, 0.58));
        c.lineWidth = 2.2;
        c.stroke();
        c.strokeStyle = rgba(S.rim, 0.56 + 0.22 * S.lit);
        c.lineWidth = 0.85;
        c.stroke();
      }
      // 船首船尾高翘
      line(c, [[-62, 26], [-60, 44]], mix(S.ink, S.rim, 0.42), 0.95, 2.6);
      line(c, [[62, 26], [60, 44]], mix(S.ink, S.rim, 0.42), 0.95, 2.6);
      c.restore();
      // 水面
      line(c, [[-92, -1], [92, -1]], S.rim, 0.16, 1);
    });
  }

  // ---------- 伦敦 ----------
  function london(g, S, V) {
    // 大本钟（伊丽莎白塔）+ 威斯敏斯特宫侧翼
    site(g, V, V.leftX, 1, (c) => {
      // 侧翼哥特建筑群（塔右侧）
      for (const [bx, bw, bh] of [[22, 34, 44], [48, 26, 36], [66, 20, 30]]) {
        box(c, bx, 0, bx + bw, bh);
        fillInk(c, S);
        // 小尖塔与窗
        for (let px = bx + 4; px < bx + bw - 2; px += 8) {
          poly(c, [[px - 2, bh], [px, bh + 9], [px + 2, bh]]);
          fillInk(c, S);
        }
        windows(c, S, bx + 4, 10, Math.max(1, Math.floor(bw / 9)), Math.max(1, Math.floor((bh - 14) / 12)), 2.6, 5, 3.4, 6.2, 0.55, bx * 3.1, 0.8);
        line(c, [[bx, bh], [bx + bw, bh]], S.rim, 0.32, 1);
      }
      // 塔身
      box(c, -19, 0, 19, 150);
      fillInk(c, S);
      for (let k = -2; k <= 2; k += 1) {
        line(c, [[k * 7, 8], [k * 7, 146]], S.rim, 0.16 + 0.05 * S.day, 1.2);
      }
      // 窄窗
      for (let k = 0; k < 4; k += 1) {
        box(c, -4, 24 + k * 30, 4, 40 + k * 30);
        fillCol(c, k % 2 ? S.cool : S.warm, 0.14 + 0.3 * S.lit);
      }
      // 钟楼段
      box(c, -23, 150, 23, 194);
      fillInk(c, S);
      line(c, [[-23, 150], [23, 150]], S.rim, 0.4, 1.2);
      line(c, [[-19, 146], [19, 146]], S.rim, 0.3, 1);
      // 钟面
      disc(c, 0, 172, 15.6);
      fillCol(c, mix(S.warm, [255, 244, 210], 0.6), 0.28 + 0.58 * S.lit);
      c.strokeStyle = rgba(S.rim, 0.72);
      c.lineWidth = 1.6;
      c.stroke();
      c.strokeStyle = rgba(mix(S.ink, S.warm, 0.4), 0.5 + 0.3 * S.lit);
      c.lineWidth = 0.9;
      c.beginPath();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * TAU;
        c.moveTo(Math.cos(a) * 12.6, 172 + Math.sin(a) * 12.6);
        c.lineTo(Math.cos(a) * 14.2, 172 + Math.sin(a) * 14.2);
      }
      c.stroke();
      // 指针（10:10）
      c.strokeStyle = rgba(mix(S.ink, [40, 28, 18], 0.6), 0.82);
      c.lineWidth = 1.8;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(0, 172);
      c.lineTo(-6.6, 176.8);
      c.moveTo(0, 172);
      c.lineTo(8, 180.4);
      c.stroke();
      disc(c, 0, 172, 1.5);
      fillCol(c, mix(S.ink, [40, 28, 18], 0.6), 0.85);
      // 四角小尖塔
      for (const sx of [-1, 1]) {
        poly(c, [[sx * 23 - 3, 194], [sx * 23, 208], [sx * 23 + 3, 194]]);
        fillInk(c, S);
        line(c, [[sx * 23, 208], [sx * 23, 213]], S.rim, 0.5, 1);
      }
      // 顶部屋顶与尖针
      poly(c, [[-22, 194], [22, 194], [15, 205], [-15, 205]]);
      fillInk(c, S);
      poly(c, [[-14, 205], [14, 205], [4.4, 217], [-4.4, 217]]);
      fillInk(c, S);
      poly(c, [[-4.6, 217], [4.6, 217], [0, 234]]);
      fillInk(c, S);
      line(c, [[0, 232], [0, 242]], S.rim, 0.55, 1.3);
      line(c, [[-19, 5], [-19, 148], [-23, 152], [-23, 192]], S.rim, 0.46, 1.25);
      line(c, [[19, 5], [19, 148], [23, 152], [23, 192]], S.rim, 0.34, 1.1);
      if (S.lit > 0.04) {
        glow(c, 0, 172, 34, S.warm, 0.42 * S.lit);
        line(c, [[-21, 151], [21, 151]], S.warm, 0.34 * S.lit, 1.4);
      }
      snowLine(c, S, [[-22, 195], [0, 205], [22, 195]], 1.8, 0.52);
      snowLine(c, S, [[-19, 150], [19, 150]], 1.6, 0.36);
    });

    // 伦敦眼
    site(g, V, V.rightX, 1, (c) => {
      const cx = 0;
      const cy = 142;
      const R = 86;
      const rot = V.time * 0.07;
      // 支架
      c.beginPath();
      c.moveTo(-34, 0);
      c.lineTo(-6, cy);
      c.lineTo(-1, cy);
      c.lineTo(-26, 0);
      c.closePath();
      fillInk(c, S);
      c.beginPath();
      c.moveTo(34, 0);
      c.lineTo(6, cy);
      c.lineTo(1, cy);
      c.lineTo(26, 0);
      c.closePath();
      fillInk(c, S);
      // 后排支撑
      line(c, [[0, 0], [0, cy]], S.rim, 0.26, 2.4);
      // 外圈双环
      c.beginPath();
      c.arc(cx, cy, R, 0, TAU);
      c.strokeStyle = rgba(S.ink, 0.98);
      c.lineWidth = 4.6;
      c.stroke();
      c.beginPath();
      c.arc(cx, cy, R, 0, TAU);
      c.strokeStyle = rgba(S.cool, 0.34 + 0.3 * S.lit);
      c.lineWidth = 2;
      c.stroke();
      c.beginPath();
      c.arc(cx, cy, R - 5.2, 0, TAU);
      c.strokeStyle = rgba(S.cool, 0.2 + 0.26 * S.lit);
      c.lineWidth = 1.1;
      c.stroke();
      // 辐条
      for (let i = 0; i < 16; i += 1) {
        const a = rot + (i / 16) * TAU;
        line(c, [[cx, cy], [cx + Math.cos(a) * (R - 5), cy + Math.sin(a) * (R - 5)]], S.rim, 0.22 + 0.1 * S.lit, 0.9);
      }
      // 胶囊舱
      for (let i = 0; i < 16; i += 1) {
        const a = rot + (i / 16) * TAU;
        const nx = cx + Math.cos(a) * R;
        const ny = cy + Math.sin(a) * R;
        c.beginPath();
        c.ellipse(nx, ny, 6.2, 4.6, 0, 0, TAU);
        c.fillStyle = rgba(S.ink, 0.99);
        c.fill();
        c.strokeStyle = rgba(i % 2 ? S.warm : S.cool, 0.4 + 0.45 * S.lit);
        c.lineWidth = 1.2;
        c.stroke();
      }
      // 中心轴
      disc(c, cx, cy, 5.2);
      fillCol(c, mix(S.ink, S.rim, 0.2));
      disc(c, cx, cy, 2.4);
      fillCol(c, S.warm, 0.4 + 0.4 * S.lit);
      if (S.lit > 0.04) {
        glow(c, cx, cy, R + 18, S.cool, 0.12 * S.lit);
        glow(c, cx, cy, 22, S.warm, 0.24 * S.lit);
      }
    });
  }

  // ---------- 开普敦 ----------
  function capetown(g, S, V) {
    // 桌山
    site(g, V, V.leftX, 1, (c) => {
      c.beginPath();
      c.moveTo(-142, 0);
      c.bezierCurveTo(-118, 20, -100, 62, -80, 92);
      c.lineTo(-70, 104);
      c.lineTo(70, 104);
      c.lineTo(80, 92);
      c.bezierCurveTo(100, 62, 118, 20, 142, 0);
      c.closePath();
      c.fillStyle = rgba(mix(S.ink, S.far, 0.36), 0.98);
      c.fill();
      // 岩层
      c.save();
      c.beginPath();
      c.moveTo(-142, 0);
      c.bezierCurveTo(-118, 20, -100, 62, -80, 92);
      c.lineTo(-70, 104);
      c.lineTo(70, 104);
      c.lineTo(80, 92);
      c.bezierCurveTo(100, 62, 118, 20, 142, 0);
      c.closePath();
      c.clip();
      c.strokeStyle = rgba(S.rim, 0.12 + 0.06 * S.day);
      c.lineWidth = 1.1;
      for (let k = -4; k <= 4; k += 1) {
        c.beginPath();
        c.moveTo(k * 34 - 20, -2);
        c.quadraticCurveTo(k * 28, 56, k * 20 + 8, 108);
        c.stroke();
      }
      for (let y = 30; y < 104; y += 22) {
        const half = 78 - (104 - y) * 0.42;
        c.beginPath();
        c.moveTo(-half, y);
        c.quadraticCurveTo(0, y + 6, half, y);
        c.stroke();
      }
      c.restore();
      // 山顶受光
      line(c, [[-70, 104], [70, 104]], S.rim, 0.42, 1.3);
      line(c, [[-142, 0], [-80, 96], [-70, 104], [70, 104], [80, 96], [142, 0]], S.rim, 0.3, 1.3);
      // 桌布云
      const cloth = 0.44 + 0.22 * S.day + 0.2 * clamp(S.fog + S.cloudA + S.rain * 0.5, 0, 1);
      c.fillStyle = rgba(mix(S.far, [232, 238, 246], 0.66), clamp(cloth, 0, 0.84));
      c.beginPath();
      c.ellipse(-34, 109, 34, 6, 0, 0, TAU);
      c.ellipse(16, 112, 44, 7.5, 0, 0, TAU);
      c.ellipse(52, 107, 24, 5, 0, 0, TAU);
      c.fill();
      c.fillStyle = rgba(mix(S.far, [242, 246, 252], 0.74), clamp(cloth + 0.08, 0, 0.9));
      c.beginPath();
      c.ellipse(-4, 114, 46, 4.4, 0, 0, TAU);
      c.fill();
      // 缆车
      line(c, [[-22, 8], [-44, 102]], S.rim, 0.26, 0.8);
      for (const t of [0.42, 0.72]) {
        const lx = -22 + (-44 + 22) * t;
        const ly = 8 + 94 * t;
        box(c, lx - 4, ly, lx + 4, ly + 6);
        fillInk(c, S, 0.95);
        line(c, [[lx - 4, ly + 6], [lx + 4, ly + 6]], S.rim, 0.42, 1);
      }
      // 山脚市区
      const blocks = [[-122, 22, 26], [-100, 16, 44], [-82, 14, 32], [-66, 20, 50], [58, 16, 36], [76, 22, 54], [100, 18, 30], [120, 22, 40]];
      for (let i = 0; i < blocks.length; i += 1) {
        const [bx, bw, bh] = blocks[i];
        box(c, bx, 0, bx + bw, bh);
        fillInk(c, S, 0.96);
        windows(c, S, bx + 3, 5, Math.max(1, Math.floor(bw / 7)), Math.max(1, Math.floor(bh / 11)), 2.2, 3.4, 2.6, 4.4, 0.5, bx * 1.7, 0.75);
      }
      snowLine(c, S, [[-68, 104.6], [0, 105.2], [68, 104.6]], 2, 0.42);
    });

    // 开普敦体育场
    site(g, V, V.rightX, 0.9, (c) => {
      // 碗体
      c.beginPath();
      c.moveTo(-96, 0);
      c.bezierCurveTo(-94, 42, -60, 84, 0, 94);
      c.bezierCurveTo(60, 84, 94, 42, 96, 0);
      c.closePath();
      c.fillStyle = rgba(mix(S.ink, S.rim, 0.16 + 0.1 * S.day), 0.98);
      c.fill();
      // 碗口
      c.beginPath();
      c.ellipse(0, 92, 62, 11, 0, 0, TAU);
      c.fillStyle = rgba(mix(S.ink, [0, 0, 0], 0.42), 0.96);
      c.fill();
      c.beginPath();
      c.ellipse(0, 92, 62, 11, 0, Math.PI, TAU);
      c.strokeStyle = rgba(S.rim, 0.56);
      c.lineWidth = 1.5;
      c.stroke();
      // 外壳放射肋
      c.save();
      c.beginPath();
      c.moveTo(-96, 0);
      c.bezierCurveTo(-94, 42, -60, 84, 0, 94);
      c.bezierCurveTo(60, 84, 94, 42, 96, 0);
      c.closePath();
      c.clip();
      c.strokeStyle = rgba(S.rim, 0.3 + 0.12 * S.day);
      c.lineWidth = 1.2;
      for (let k = -6; k <= 6; k += 1) {
        c.beginPath();
        c.moveTo(k * 13, 0);
        c.quadraticCurveTo(k * 15, 52, k * 9.4, 100);
        c.stroke();
      }
      c.strokeStyle = rgba(S.rim, 0.14);
      c.beginPath();
      for (let y = 18; y < 90; y += 16) {
        const half = 90 * Math.sqrt(Math.max(0.02, 1 - Math.pow((94 - y) / 96, 2)));
        c.moveTo(-half, y);
        c.quadraticCurveTo(0, y + 8, half, y);
      }
      c.stroke();
      c.restore();
      if (S.lit > 0.04) {
        c.beginPath();
        c.ellipse(0, 92, 62, 11, 0, Math.PI, TAU);
        c.strokeStyle = rgba(S.cool, 0.44 * S.lit);
        c.lineWidth = 2.2;
        c.stroke();
        glow(c, 0, 88, 66, S.cool, 0.16 * S.lit);
      }
      // 棕榈
      for (const [tx, th] of [[-108, 62], [108, 56]]) {
        c.beginPath();
        c.moveTo(tx, 0);
        c.quadraticCurveTo(tx + 4, th * 0.55, tx, th);
        c.strokeStyle = rgba(S.ink, 0.98);
        c.lineWidth = 3;
        c.stroke();
        for (let k = -2; k <= 2; k += 1) {
          c.beginPath();
          c.moveTo(tx, th);
          c.quadraticCurveTo(tx + k * 11, th + 9 - Math.abs(k) * 2.4, tx + k * 20, th - 4 + Math.abs(k) * 2.6);
          c.strokeStyle = rgba(S.ink, 0.95);
          c.lineWidth = 2.2;
          c.stroke();
        }
      }
    });
  }

  // ---------- 拉各斯 ----------
  function lagos(g, S, V) {
    // Lekki-Ikoyi 斜拉桥
    site(g, V, V.leftX, 1, (c) => {
      // 桥墩
      for (const px of [-92, 34, 104]) {
        box(c, px - 4.4, 0, px + 4.4, 44);
        fillInk(c, S);
      }
      // 桥面
      box(c, -140, 44, 140, 50);
      fillInk(c, S);
      line(c, [[-140, 50], [140, 50]], S.rim, 0.42, 1.2);
      line(c, [[-140, 44], [140, 44]], S.rim, 0.22, 1);
      // 桥塔
      poly(c, [[-14, 0], [-5, 0], [3, 122], [-3, 132], [-10, 126]]);
      fillInk(c, S);
      line(c, [[-14, 0], [-10, 126], [-3, 132], [3, 122]], S.rim, 0.45, 1.25);
      // 斜拉索
      const top = [-3, 126];
      c.strokeStyle = rgba(S.rim, 0.34);
      c.lineWidth = 0.95;
      c.beginPath();
      for (let i = 0; i < 6; i += 1) {
        c.moveTo(top[0], top[1]);
        c.lineTo(14 + i * 21, 51);
      }
      for (let i = 0; i < 4; i += 1) {
        c.moveTo(top[0], top[1]);
        c.lineTo(-24 - i * 21, 51);
      }
      c.stroke();
      // 桥面路灯
      for (let px = -128; px <= 128; px += 21) {
        if (px > -18 && px < 6) continue;
        line(c, [[px, 50], [px, 60]], S.ink, 0.95, 1.4);
        c.fillStyle = rgba(S.warm, 0.5 + 0.4 * S.lit);
        disc(c, px, 61, 1.7);
        c.fill();
        glowWarm(c, S, px, 61, 9, 0.55);
      }
      // 车流灯
      if (S.lit > 0.04) {
        for (let i = 0; i < 9; i += 1) {
          const cx = -126 + hash(i * 17.3) * 250;
          const col = i % 2 ? S.hot : mix(S.warm, [255, 244, 214], 0.5);
          c.fillStyle = rgba(col, 0.72 * S.lit);
          c.fillRect(cx, 48.4, 3.4, 1.5);
        }
        glow(c, -3, 130, 22, S.warm, 0.4 * S.lit);
      }
      // 水面
      for (let i = 0; i < 4; i += 1) {
        line(c, [[-120 + i * 12, 4 - i * 4], [112 - i * 16, 4 - i * 4]], S.rim, 0.12 - i * 0.02, 1);
      }
    });

    // 拉各斯国家大剧院
    site(g, V, V.rightX, 0.9, (c) => {
      // 台基
      box(c, -82, 0, 82, 9);
      fillCol(c, mix(S.ink, S.rim, 0.14));
      // 外挑碗形屋顶
      c.beginPath();
      c.moveTo(-40, 9);
      c.bezierCurveTo(-54, 22, -76, 38, -74, 56);
      c.bezierCurveTo(-62, 68, -34, 73, 0, 73);
      c.bezierCurveTo(34, 73, 62, 68, 74, 56);
      c.bezierCurveTo(76, 38, 54, 22, 40, 9);
      c.closePath();
      fillInk(c, S);
      // 顶部环与穹顶
      c.beginPath();
      c.ellipse(0, 73, 34, 8.4, 0, 0, TAU);
      c.fillStyle = rgba(S.ink2, 0.96);
      c.fill();
      c.beginPath();
      c.ellipse(0, 73, 34, 8.4, 0, Math.PI, TAU);
      c.strokeStyle = rgba(S.rim, 0.5);
      c.lineWidth = 1.3;
      c.stroke();
      c.beginPath();
      c.ellipse(0, 88, 20, 14, 0, 0, TAU);
      c.fillStyle = rgba(mix(S.ink, S.ink2, 0.4), 0.98);
      c.fill();
      line(c, [[-20, 88], [0, 102], [20, 88]], S.rim, 0.4, 1.15);
      // 放射肋
      for (let i = -3; i <= 3; i += 1) {
        c.beginPath();
        c.moveTo(i * 5, 80);
        c.quadraticCurveTo(i * 22, 64, i * 34 + (i < 0 ? -38 : 38), 16);
        if (i === 0) continue;
        c.strokeStyle = rgba(S.rim, 0.18);
        c.lineWidth = 1.1;
        c.stroke();
      }
      // 檐下灯带
      c.beginPath();
      c.moveTo(-66, 52);
      c.quadraticCurveTo(0, 78, 66, 52);
      c.strokeStyle = rgba(S.warm, 0.22 + 0.48 * S.lit);
      c.lineWidth = 1.6;
      c.stroke();
      // 底部柱廊
      for (let px = -34; px <= 34; px += 9) {
        line(c, [[px, 9], [px, 30]], S.rim, 0.24, 1.2);
      }
      if (S.lit > 0.04) {
        glow(c, 0, 48, 62, S.warm, 0.3 * S.lit);
        glow(c, 0, 96, 22, S.cool, 0.18 * S.lit);
      }
      snowLine(c, S, [[-68, 58], [0, 73], [68, 58]], 1.8, 0.4);
      // 棕榈
      for (const [tx, th] of [[-98, 78], [98, 72]]) {
        c.beginPath();
        c.moveTo(tx, 0);
        c.quadraticCurveTo(tx + 4, th * 0.55, tx, th);
        c.strokeStyle = rgba(S.ink, 0.98);
        c.lineWidth = 3.2;
        c.stroke();
        for (let k = -2; k <= 2; k += 1) {
          c.beginPath();
          c.moveTo(tx, th);
          c.quadraticCurveTo(tx + k * 13, th + 11 - Math.abs(k) * 3, tx + k * 23, th - 4 + Math.abs(k) * 3);
          c.strokeStyle = rgba(S.ink, 0.95);
          c.lineWidth = 2.4;
          c.stroke();
        }
      }
    });
  }

  // ---------- 奥克兰 ----------
  function auckland(g, S, V) {
    // 天空塔
    site(g, V, V.leftX, 1, (c) => {
      // 裙楼与斜撑
      box(c, -32, 0, 32, 20);
      fillInk(c, S);
      poly(c, [[-24, 20], [-14, 20], [-9, 54], [-15, 54]]);
      fillInk(c, S);
      poly(c, [[24, 20], [14, 20], [9, 54], [15, 54]]);
      fillInk(c, S);
      // 塔身
      poly(c, [[-14, 20], [14, 20], [8, 196], [-8, 196]]);
      fillInk(c, S);
      line(c, [[-14, 20], [-8, 196]], S.rim, 0.46, 1.25);
      line(c, [[14, 20], [8, 196]], S.rim, 0.34, 1.1);
      line(c, [[-4, 26], [-2.4, 190]], S.cool, 0.16 + 0.1 * S.day, 1);
      line(c, [[4, 26], [2.4, 190]], S.cool, 0.16 + 0.1 * S.day, 1);
      // 主塔盘
      c.beginPath();
      c.ellipse(0, 202, 25, 9, 0, 0, TAU);
      c.fillStyle = rgba(S.ink, 0.99);
      c.fill();
      box(c, -24, 196, 24, 208);
      fillInk(c, S);
      // 小塔盘
      c.beginPath();
      c.ellipse(0, 218, 13.5, 4.8, 0, 0, TAU);
      fillInk(c, S);
      // 天线
      line(c, [[0, 220], [0, 262]], S.rim, 0.62, 1.7);
      line(c, [[0, 240], [0, 274]], S.rim, 0.42, 0.9);
      // 塔盘灯带
      line(c, [[-24, 201.6], [24, 201.6]], S.cool, 0.32 + 0.46 * S.lit, 1.8);
      line(c, [[-13, 218], [13, 218]], S.warm, 0.26 + 0.4 * S.lit, 1.4);
      if (S.lit > 0.04) {
        glow(c, 0, 202, 38, S.cool, 0.26 * S.lit);
        glow(c, 0, 272, 12, S.hot, 0.52 * S.lit);
        c.fillStyle = rgba(S.hot, 0.7 + 0.3 * S.lit);
        disc(c, 0, 272, 1.8);
        c.fill();
      }
      windows(c, S, -16, 4, 4, 2, 4.6, 4, 4.4, 4.4, 0.52, 211.7, 0.7);
      snowLine(c, S, [[-24, 206], [0, 210.6], [24, 206]], 1.8, 0.4);
    });

    // 奥克兰海港大桥 + 帆船
    site(g, V, V.rightX, 0.88, (c) => {
      // 桥墩
      for (const px of [-78, 0, 78]) {
        box(c, px - 6, 0, px + 6, 46);
        fillInk(c, S);
      }
      // 桥面
      box(c, -126, 44, 126, 51);
      fillInk(c, S);
      line(c, [[-126, 51], [126, 51]], S.rim, 0.44, 1.2);
      // 上弦拱与桁架
      c.beginPath();
      c.moveTo(-120, 50);
      c.quadraticCurveTo(-52, 96, 0, 96);
      c.quadraticCurveTo(52, 96, 120, 50);
      c.strokeStyle = rgba(S.ink, 0.98);
      c.lineWidth = 5;
      c.stroke();
      c.strokeStyle = rgba(S.rim, 0.48);
      c.lineWidth = 1.2;
      c.stroke();
      c.strokeStyle = rgba(S.rim, 0.22);
      c.lineWidth = 0.9;
      c.beginPath();
      for (let i = 0; i < 14; i += 1) {
        const t = i / 13;
        const x = -116 + t * 232;
        const archY = 50 + 46 * Math.sin(t * Math.PI);
        c.moveTo(x, 51);
        c.lineTo(x, archY);
        if (i < 13) {
          const nx = -116 + ((i + 1) / 13) * 232;
          const nArch = 50 + 46 * Math.sin(((i + 1) / 13) * Math.PI);
          c.moveTo(x, 51);
          c.lineTo(nx, nArch);
          c.moveTo(x, archY);
          c.lineTo(nx, 51);
        }
      }
      c.stroke();
      // 灯与车流
      for (let px = -112; px <= 112; px += 28) {
        line(c, [[px, 51], [px, 60]], S.ink, 0.95, 1.3);
        c.fillStyle = rgba(S.warm, 0.5 + 0.4 * S.lit);
        disc(c, px, 61, 1.6);
        c.fill();
        glowWarm(c, S, px, 61, 9, 0.5);
      }
      if (S.lit > 0.04) {
        for (let i = 0; i < 7; i += 1) {
          const cx = -110 + hash(i * 23.7) * 220;
          c.fillStyle = rgba(i % 2 ? S.hot : S.warm, 0.7 * S.lit);
          c.fillRect(cx, 49, 3, 1.4);
        }
      }
      snowLine(c, S, [[-116, 53], [-58, 88], [0, 95], [58, 88], [116, 53]], 1.6, 0.3);
      // 帆船
      for (const [fx, fh, fw] of [[-64, 26, 9], [-18, 34, 11], [40, 22, 8], [74, 30, 10]]) {
        poly(c, [[fx, 10], [fx + fw * 0.72, 10 + fh], [fx + fw, 10]]);
        c.fillStyle = rgba(mix(S.rim, [238, 240, 228], 0.3), 0.34 + 0.34 * S.day);
        c.fill();
        line(c, [[fx - 3, 8], [fx + fw + 3, 8]], S.rim, 0.4, 1.4);
      }
      // 水面
      line(c, [[-110, 2], [110, 2]], S.rim, 0.14, 1);
      line(c, [[-84, -3], [84, -3]], S.cool, 0.1, 1);
    });
  }

  // ---------- 悉尼 ----------
  function sydney(g, S, V) {
    // 悉尼歌剧院
    site(g, V, V.leftX, 1, (c) => {
      // 基座
      box(c, -132, 0, 132, 17);
      fillCol(c, mix(S.ink, S.rim, 0.14));
      line(c, [[-132, 17], [132, 17]], S.rim, 0.42, 1.2);
      for (let px = -120; px <= 120; px += 30) {
        line(c, [[px, 3], [px, 15]], S.rim, 0.14, 1.2);
      }
      if (S.lit > 0.04) {
        line(c, [[-124, 15], [124, 15]], S.warm, 0.26 * S.lit, 1.4);
        glow(c, 0, 24, 110, S.warm, 0.24 * S.lit);
      }
      // 帆壳
      const shells = [
        [-104, 50, 44, 0.34],
        [-76, 58, 70, 0.36],
        [-42, 64, 100, 0.34],
        [0, 70, 114, 0.3],
        [44, 64, 94, 0.26],
        [82, 56, 68, 0.22],
        [112, 44, 42, 0.2]
      ];
      for (let i = 0; i < shells.length; i += 1) {
        const [bx, w, h, lean] = shells[i];
        c.beginPath();
        c.moveTo(bx - w * 0.5, 17);
        c.bezierCurveTo(bx - w * 0.42, 17 + h * 0.46, bx - w * 0.2 + lean * 16, 17 + h, bx + lean * w, 17 + h);
        c.bezierCurveTo(bx + w * 0.36, 17 + h * 0.56, bx + w * 0.44, 17 + h * 0.26, bx + w * 0.5, 17);
        c.closePath();
        c.fillStyle = rgba(mix(S.ink, S.rim, 0.11 + 0.06 * (i % 2) + 0.09 * S.lit + 0.05 * S.day), 0.985);
        c.fill();
        // 壳面洗墙光
        c.beginPath();
        c.moveTo(bx - w * 0.44, 17);
        c.bezierCurveTo(bx - w * 0.3, 17 + h * 0.42, bx - w * 0.1 + lean * 10, 17 + h * 0.94, bx + lean * w, 17 + h);
        c.lineTo(bx - w * 0.06, 17);
        c.closePath();
        c.fillStyle = rgba(mix(S.rim, S.warm, 0.22), 0.08 + 0.18 * S.lit + 0.07 * S.day);
        c.fill();
        // 帆面受光
        c.beginPath();
        c.moveTo(bx - w * 0.5, 17);
        c.bezierCurveTo(bx - w * 0.42, 17 + h * 0.46, bx - w * 0.2 + lean * 16, 17 + h, bx + lean * w, 17 + h);
        c.strokeStyle = rgba(S.rim, 0.46 + 0.14 * S.lit);
        c.lineWidth = 1.3;
        c.stroke();
        // 壳脊
        c.beginPath();
        c.moveTo(bx - w * 0.12, 19);
        c.quadraticCurveTo(bx - w * 0.06 + lean * 8, 17 + h * 0.55, bx + lean * w, 17 + h);
        c.strokeStyle = rgba(S.rim, 0.16);
        c.lineWidth = 0.9;
        c.stroke();
      }
      // 前部小壳
      for (const [bx, w, h] of [[-58, 32, 40], [-24, 36, 52], [12, 34, 48]]) {
        c.beginPath();
        c.moveTo(bx - w * 0.5, 17);
        c.quadraticCurveTo(bx - w * 0.36, 17 + h * 0.72, bx + w * 0.16, 17 + h);
        c.quadraticCurveTo(bx + w * 0.42, 17 + h * 0.5, bx + w * 0.5, 17);
        c.closePath();
        c.fillStyle = rgba(mix(S.ink, S.ink2, 0.34), 0.98);
        c.fill();
        line(c, [[bx - w * 0.5, 17], [bx + w * 0.16, 17 + h]], S.rim, 0.4, 1.1);
      }
      if (S.lit > 0.04) glow(c, 0, 74, 56, S.cool, 0.1 * S.lit);
      snowLine(c, S, [[-108, 18], [-88, 56], [-76, 86], [-42, 117], [0, 131], [44, 111], [82, 84], [112, 58], [122, 18]], 1.6, 0.26);
      // 水面光
      line(c, [[-118, -4], [118, -4]], S.cool, 0.14, 1.1);
      line(c, [[-72, -9], [64, -9]], S.warm, 0.12, 1);
    });

    // 海港大桥
    site(g, V, V.rightX, 0.86, (c) => {
      // 桥墩
      for (const px of [-92, 92]) {
        box(c, px - 7, 0, px + 7, 42);
        fillInk(c, S);
      }
      // 桥面
      box(c, -128, 42, 128, 49);
      fillInk(c, S);
      line(c, [[-128, 49], [128, 49]], S.rim, 0.42, 1.2);
      // 大拱带（外弧 + 内弧）
      c.beginPath();
      c.moveTo(-116, 18);
      c.bezierCurveTo(-90, 76, -48, 126, 0, 138);
      c.bezierCurveTo(48, 126, 90, 76, 116, 18);
      c.lineTo(104, 18);
      c.bezierCurveTo(80, 70, 44, 112, 0, 122);
      c.bezierCurveTo(-44, 112, -80, 70, -104, 18);
      c.closePath();
      fillInk(c, S);
      line(c, [[-116, 18], [-56, 102], [0, 138], [56, 102], [116, 18]], S.rim, 0.5, 1.4);
      line(c, [[-104, 18], [-48, 92], [0, 122], [48, 92], [104, 18]], S.rim, 0.26, 1);
      // 拱内桁架
      c.strokeStyle = rgba(S.rim, 0.18);
      c.lineWidth = 0.9;
      c.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const t0 = i / 10;
        const t1 = (i + 1) / 10;
        const x0 = -110 + t0 * 220;
        const x1 = -110 + t1 * 220;
        const y0 = 50 + 82 * Math.pow(Math.sin(t0 * Math.PI), 0.86);
        const y1 = 50 + 82 * Math.pow(Math.sin(t1 * Math.PI), 0.86);
        c.moveTo(x0, 50);
        c.lineTo(x1, y1 - 6);
        c.moveTo(x0, y0 - 6);
        c.lineTo(x1, 50);
      }
      c.stroke();
      // 吊杆
      c.strokeStyle = rgba(S.ink, 0.9);
      c.lineWidth = 1.2;
      c.beginPath();
      for (let i = 1; i < 12; i += 1) {
        const t = i / 12;
        const x = -112 + t * 224;
        const y = 48 + 86 * Math.pow(Math.sin(t * Math.PI), 0.86);
        c.moveTo(x, 49);
        c.lineTo(x, y);
      }
      c.stroke();
      // 桥塔
      for (const sx of [-1, 1]) {
        const tx = sx * 74;
        box(c, tx - 6.5, 0, tx + 6.5, 86);
        fillCol(c, mix(S.ink, S.ink2, 0.42));
        line(c, [[tx - 6.5, 0], [tx - 6.5, 86]], S.rim, 0.34, 1.1);
        poly(c, [[tx - 7.5, 86], [tx + 7.5, 86], [tx + 5, 96], [tx - 5, 96]]);
        fillInk(c, S);
        line(c, [[tx - 5, 96], [tx + 5, 96]], S.rim, 0.4, 1.1);
      }
      // 灯带与车流
      if (S.lit > 0.04) {
        c.beginPath();
        c.moveTo(-116, 20);
        c.bezierCurveTo(-90, 78, -48, 128, 0, 140);
        c.bezierCurveTo(48, 128, 90, 78, 116, 20);
        c.strokeStyle = rgba(S.warm, 0.42 * S.lit);
        c.lineWidth = 1.4;
        c.stroke();
      }
      for (let px = -112; px <= 112; px += 24) {
        c.fillStyle = rgba(S.warm, 0.5 + 0.4 * S.lit);
        disc(c, px, 50.6, 1.4);
        c.fill();
      }
      for (let i = 0; i < 8; i += 1) {
        const cx = -112 + hash(i * 19.3) * 224;
        c.fillStyle = rgba(i % 2 ? S.hot : S.warm, 0.42 + 0.34 * S.lit);
        c.fillRect(cx, 47, 3, 1.4);
      }
      snowLine(c, S, [[-104, 19], [-52, 96], [0, 122], [52, 96], [104, 19]], 1.4, 0.22);
      // 水面
      line(c, [[-112, 1], [112, 1]], S.rim, 0.14, 1);
      line(c, [[-70, -4], [70, -4]], S.cool, 0.1, 1);
    });
  }

  // ---------- 洛杉矶 ----------
  function losangeles(g, S, V) {
    // 联邦银行大厦
    site(g, V, V.leftX, 1, (c) => {
      // 旁侧矮楼
      for (const [bx, bw, bh] of [[-72, 28, 74], [42, 30, 92]]) {
        box(c, bx, 0, bx + bw, bh);
        fillInk(c, S, 0.95);
        windows(c, S, bx + 3, 8, Math.floor(bw / 7), Math.floor(bh / 11), 2.2, 3.6, 3.2, 4.8, 0.5, bx * 2.3, 0.64);
      }
      // 主塔
      poly(c, [[-21, 0], [21, 0], [17.6, 150], [16, 196], [-16, 196], [-17.6, 150]]);
      fillInk(c, S);
      c.save();
      c.clip();
      c.strokeStyle = rgba(S.rim, 0.16);
      c.lineWidth = 0.95;
      c.beginPath();
      for (let k = -2; k <= 2; k += 1) {
        if (k === 0) continue;
        c.moveTo(k * 7.6, 0);
        c.lineTo(k * 5.6, 196);
      }
      c.stroke();
      c.restore();
      // 塔冠：圆盘 + 尖针
      box(c, -17, 196, 17, 203);
      fillCol(c, mix(S.ink, S.ink2, 0.4));
      c.beginPath();
      c.ellipse(0, 203, 15.5, 6.4, 0, 0, TAU);
      fillInk(c, S);
      poly(c, [[-4, 207], [4, 207], [1.2, 244], [-1.2, 244]]);
      fillInk(c, S);
      line(c, [[0, 242], [0, 256]], S.rim, 0.55, 1.3);
      line(c, [[-17.6, 150], [-21, 0]], S.rim, 0.46, 1.25);
      line(c, [[16, 196], [17.6, 150]], S.rim, 0.34, 1.1);
      line(c, [[-16, 196], [16, 196]], S.rim, 0.46, 1.2);
      windows(c, S, -14, 10, 6, 20, 2.4, 3.4, 3.2, 8, 0.44, 231.9, 0.66);
      if (S.lit > 0.04) {
        c.fillStyle = rgba(S.warm, 0.5 * S.lit);
        c.fillRect(-14, 197.4, 28, 2.4);
        glow(c, 0, 206, 26, S.warm, 0.34 * S.lit);
        glow(c, 0, 250, 10, S.hot, 0.5 * S.lit);
      }
      snowLine(c, S, [[-16, 196.6], [16, 196.6]], 1.6, 0.3);
    });

    // 国会唱片大厦 + 棕榈
    site(g, V, V.rightX, 0.9, (c) => {
      // 棕榈树
      for (const [tx, th, lean] of [[-64, 112, -6], [62, 96, 7], [84, 76, 4]]) {
        c.beginPath();
        c.moveTo(tx, 0);
        c.quadraticCurveTo(tx + lean, th * 0.5, tx + lean * 0.6, th);
        c.strokeStyle = rgba(S.ink, 0.98);
        c.lineWidth = 3.2;
        c.stroke();
        const topX = tx + lean * 0.6;
        for (let k = -3; k <= 3; k += 1) {
          c.beginPath();
          c.moveTo(topX, th);
          c.quadraticCurveTo(topX + k * 10, th + 16 - Math.abs(k) * 3.4, topX + k * 20, th + 2 - Math.abs(k) * 4.4);
          c.strokeStyle = rgba(S.ink, 0.96);
          c.lineWidth = 2.6;
          c.stroke();
        }
      }
      // Capitol Records
      c.save();
      c.translate(6, 0);
      // 塔身
      box(c, -22, 0, 22, 90);
      fillInk(c, S);
      // 层叠唱片阳台
      for (let y = 10; y <= 86; y += 8.4) {
        line(c, [[-23.5, y], [23.5, y]], S.rim, 0.3, 1.25);
        line(c, [[-22, y - 1.4], [22, y - 1.4]], S.rim, 0.12, 0.8);
      }
      // 檐口
      box(c, -25.5, 90, 25.5, 96);
      fillCol(c, mix(S.ink, S.rim, 0.16));
      line(c, [[-25.5, 96], [25.5, 96]], S.rim, 0.46, 1.25);
      // 锥顶 + 塔针
      poly(c, [[-19, 96], [19, 96], [4.6, 112], [-4.6, 112]]);
      fillInk(c, S);
      line(c, [[-19, 96], [-4.6, 112], [0, 112], [4.6, 112], [19, 96]], S.rim, 0.42, 1.1);
      line(c, [[0, 112], [0, 152]], S.rim, 0.56, 1.5);
      // 广播波纹
      if (S.lit > 0.04) {
        c.strokeStyle = rgba(S.cool, 0.24 * S.lit);
        c.lineWidth = 1.1;
        for (let k = 1; k <= 3; k += 1) {
          c.beginPath();
          c.arc(0, 146, 8 + k * 9, Math.PI * 0.14, Math.PI * 0.86);
          c.stroke();
        }
        glow(c, 0, 146, 12, S.hot, 0.5 * S.lit);
        c.fillStyle = rgba(S.hot, 0.8 * S.lit);
        disc(c, 0, 148, 1.6);
        c.fill();
        glow(c, 0, 44, 34, S.warm, 0.28 * S.lit);
      }
      // 竖条窗
      for (const wx of [-14, -5, 5, 14]) {
        box(c, wx - 1.9, 18, wx + 1.9, 82);
        fillCol(c, S.cool, 0.14 + 0.3 * S.lit);
      }
      line(c, [[-22, 0], [-22, 90]], S.rim, 0.46, 1.2);
      snowLine(c, S, [[-25, 96.6], [25, 96.6]], 1.6, 0.4);
      c.restore();
    });
  }

  // ---------- 纽约 ----------
  function newyork(g, S, V) {
    // 帝国大厦
    site(g, V, V.leftX, 1, (c) => {
      // 旁楼
      for (const [bx, bw, bh] of [[-76, 30, 66], [40, 34, 86]]) {
        box(c, bx, 0, bx + bw, bh);
        fillInk(c, S, 0.95);
        windows(c, S, bx + 3, 8, Math.floor(bw / 7), Math.floor(bh / 11), 2.2, 3.4, 3, 4.6, 0.48, bx * 1.9, 0.62);
      }
      // 主体退台
      const tiers = [
        [-33, 0, 46],
        [-26, 50, 118],
        [-19, 122, 186]
      ];
      for (let i = 0; i < tiers.length; i += 1) {
        const [half, y0, y1] = tiers[i];
        box(c, -half, y0, half, y1);
        fillInk(c, S);
        // 檐口
        box(c, -half - 2.4, y1 - 3.4, half + 2.4, y1);
        fillCol(c, mix(S.ink, S.rim, 0.12));
        line(c, [[-half - 2.4, y1], [half + 2.4, y1]], S.rim, 0.4, 1.15);
        // 装饰艺术竖线
        c.strokeStyle = rgba(S.rim, 0.13 + 0.05 * S.day);
        c.lineWidth = 0.95;
        c.beginPath();
        const step = i === 0 ? 9 : 6.5;
        for (let k = -3; k <= 3; k += 1) {
          c.moveTo(k * step, y0 + 4);
          c.lineTo(k * step, y1 - 4);
        }
        c.stroke();
        windows(c, S, -half + 4, y0 + 6, Math.max(3, Math.floor((half * 2 - 8) / 6.4)), Math.max(2, Math.floor((y1 - y0 - 10) / 7.6)), 2.2, 3.2, 3, 4.4, 0.42, 300 + i * 11.7, 0.6);
      }
      // 塔冠
      box(c, -14, 190, 14, 206);
      fillInk(c, S);
      line(c, [[-14, 206], [14, 206]], S.rim, 0.44, 1.15);
      poly(c, [[-10.6, 206], [10.6, 206], [6.6, 222], [-6.6, 222]]);
      fillInk(c, S);
      // 尖塔
      poly(c, [[-4.6, 222], [4.6, 222], [1.6, 246], [0.6, 272], [0, 278], [-0.6, 272], [-1.6, 246]]);
      fillInk(c, S);
      line(c, [[-33, 0], [-33, 44]], S.rim, 0.46, 1.25);
      line(c, [[-26, 52], [-26, 116]], S.rim, 0.4, 1.15);
      line(c, [[-19, 124], [-19, 184]], S.rim, 0.4, 1.1);
      if (S.lit > 0.04) {
        glow(c, 0, 212, 30, S.warm, 0.42 * S.lit);
        c.fillStyle = rgba(S.warm, 0.56 * S.lit);
        c.fillRect(-10, 208, 20, 2.4);
        glow(c, 0, 268, 12, mix(S.warm, [255, 240, 200], 0.5), 0.56 * S.lit);
        c.fillStyle = rgba(mix(S.warm, [255, 244, 214], 0.6), 0.8 * S.lit);
        disc(c, 0, 268, 2);
        c.fill();
      }
      snowLine(c, S, [[-12, 206.6], [12, 206.6]], 1.4, 0.26);
    });

    // 克莱斯勒大厦
    site(g, V, V.rightX, 0.84, (c) => {
      // 旁楼
      box(c, -66, 0, -30, 78);
      fillInk(c, S, 0.95);
      windows(c, S, -63, 8, 4, 6, 2.8, 4, 3.4, 5, 0.46, 411.2, 0.58);
      // 塔身
      poly(c, [[-17, 0], [17, 0], [14.4, 118], [10.4, 164], [-10.4, 164], [-14.4, 118]]);
      fillInk(c, S);
      c.save();
      c.clip();
      c.strokeStyle = rgba(S.rim, 0.16);
      c.lineWidth = 0.9;
      c.beginPath();
      for (let k = -2; k <= 2; k += 1) {
        c.moveTo(k * 6.4, 0);
        c.lineTo(k * 4.2, 164);
      }
      c.stroke();
      c.restore();
      line(c, [[-17, 0], [-10.4, 164]], S.rim, 0.46, 1.25);
      line(c, [[17, 0], [10.4, 164]], S.rim, 0.34, 1.1);
      // 装饰艺术风格三角窗
      for (let i = 0; i < 3; i += 1) {
        const wy = 34 + i * 34;
        for (const sx of [-1, 1]) {
          poly(c, [[sx * 4.6, wy], [sx * 10, wy + 8], [sx * 4.6, wy + 8]]);
          fillCol(c, i % 2 ? S.cool : S.warm, 0.2 + 0.36 * S.lit);
        }
      }
      // 塔冠扇形鳞片
      const crown = [[13.4, 164], [12.2, 174], [10.6, 183], [8.6, 191], [6.2, 198], [3.4, 204]];
      for (let i = 0; i < crown.length; i += 1) {
        const [rw, cy] = crown[i];
        c.beginPath();
        c.ellipse(0, cy, rw, 8.4 - i * 0.8, 0, 0, Math.PI);
        c.fillStyle = rgba(mix(S.ink, S.rim, 0.14 + 0.16 * S.lit + i * 0.02), 0.98);
        c.fill();
        c.strokeStyle = rgba(S.rim, 0.5 + 0.1 * S.lit);
        c.lineWidth = 1.05;
        c.stroke();
        // 放射鳞纹
        c.strokeStyle = rgba(S.rim, 0.26);
        c.lineWidth = 0.8;
        c.beginPath();
        for (let k = -2; k <= 2; k += 1) {
          c.moveTo(k * rw * 0.28, cy);
          c.lineTo(k * rw * 0.5, cy + (8.4 - i * 0.8) * 0.86);
        }
        c.stroke();
      }
      // 尖针
      poly(c, [[-2.4, 210], [2.4, 210], [0.7, 236], [0, 262], [-0.7, 236]]);
      fillInk(c, S);
      if (S.lit > 0.04) {
        glow(c, 0, 190, 30, S.cool, 0.3 * S.lit);
        glow(c, 0, 250, 10, S.cool, 0.46 * S.lit);
      }
      snowLine(c, S, [[-9, 164.6], [9, 164.6]], 1.4, 0.24);
    });
  }

  // ---------- 檀香山 ----------
  function honolulu(g, S, V) {
    // 钻石头山
    site(g, V, V.leftX, 1, (c) => {
      c.beginPath();
      c.moveTo(-138, 0);
      c.bezierCurveTo(-118, 22, -100, 58, -78, 80);
      c.lineTo(-58, 90);
      c.quadraticCurveTo(-36, 74, -12, 80);
      c.quadraticCurveTo(10, 96, 34, 90);
      c.quadraticCurveTo(58, 84, 80, 70);
      c.bezierCurveTo(104, 48, 122, 20, 138, 0);
      c.closePath();
      c.fillStyle = rgba(mix(S.ink, S.far, 0.34), 0.98);
      c.fill();
      // 火山口纹理
      c.save();
      c.clip();
      c.strokeStyle = rgba(S.rim, 0.2 + 0.06 * S.day);
      c.lineWidth = 1.1;
      for (let k = 0; k < 5; k += 1) {
        c.beginPath();
        c.moveTo(-10 + k * 12, 74);
        c.quadraticCurveTo(-30 + k * 22, 44, -64 + k * 34, -4);
        c.stroke();
      }
      // 植被暗块
      for (let i = 0; i < 9; i += 1) {
        const vx = -112 + i * 27;
        const vy = 12 + hash(i * 7.7) * 34 + (1 - Math.abs(vx) / 140) * 18;
        c.fillStyle = rgba(mix(S.ink, [18, 34, 32], 0.45 + 0.2 * S.day), 0.8);
        disc(c, vx, vy, 9 + hash(i * 3.3) * 6);
        c.fill();
      }
      c.restore();
      // 火山口内壁受光面
      c.beginPath();
      c.moveTo(-58, 90);
      c.quadraticCurveTo(-36, 74, -12, 80);
      c.quadraticCurveTo(10, 96, 34, 90);
      c.quadraticCurveTo(10, 84, -8, 70);
      c.quadraticCurveTo(-30, 62, -58, 90);
      c.closePath();
      c.fillStyle = rgba(mix(S.ink, S.rim, 0.14 + 0.08 * S.day), 0.85);
      c.fill();
      // 山脊受光
      line(c, [[-138, 0], [-78, 80], [-58, 90], [-36, 78], [-12, 80], [12, 96], [36, 90], [58, 84], [80, 70], [138, 0]], S.rim, 0.36, 1.3);
      line(c, [[-58, 90], [-34, 78], [-10, 82], [12, 96], [36, 90], [58, 84]], S.rim, 0.44, 1.5);
      // 山顶观景台
      box(c, 22, 94, 36, 99);
      fillInk(c, S);
      if (S.lit > 0.04) {
        c.fillStyle = rgba(S.warm, 0.5 * S.lit);
        c.fillRect(24, 96, 10, 1.6);
        glow(c, 29, 97, 14, S.warm, 0.3 * S.lit);
      }
      // 山脚威基基楼群
      const hotels = [[-118, 18, 30], [-98, 16, 44], [-78, 16, 56], [78, 16, 48], [98, 18, 36], [120, 16, 26]];
      for (let i = 0; i < hotels.length; i += 1) {
        const [hx, hw, hh] = hotels[i];
        box(c, hx, 0, hx + hw, hh);
        fillInk(c, S, 0.95);
        windows(c, S, hx + 3, 6, Math.max(1, Math.floor(hw / 7)), Math.max(1, Math.floor(hh / 11)), 2.2, 3.4, 2.6, 4.6, 0.46, hx * 1.3, 0.78);
      }
      // 棕榈
      for (const [tx, th] of [[-116, 84], [118, 76]]) {
        c.beginPath();
        c.moveTo(tx, 0);
        c.quadraticCurveTo(tx + 5, th * 0.55, tx, th);
        c.strokeStyle = rgba(S.ink, 0.98);
        c.lineWidth = 2.8;
        c.stroke();
        for (let k = -2; k <= 2; k += 1) {
          c.beginPath();
          c.moveTo(tx, th);
          c.quadraticCurveTo(tx + k * 11, th + 10 - Math.abs(k) * 2.8, tx + k * 21, th - 3 + Math.abs(k) * 3);
          c.strokeStyle = rgba(S.ink, 0.94);
          c.lineWidth = 2.3;
          c.stroke();
        }
      }
      snowLine(c, S, [[-30, 80], [12, 97], [36, 91]], 1.4, 0.2);
    });

    // 威基基酒店群
    site(g, V, V.rightX, 0.9, (c) => {
      const towers = [
        [-58, 30, 112],
        [-22, 34, 152],
        [18, 30, 126],
        [52, 26, 88]
      ];
      for (let i = 0; i < towers.length; i += 1) {
        const [bx, bw, bh] = towers[i];
        box(c, bx, 0, bx + bw, bh);
        fillCol(c, mix(S.ink, S.rim, 0.1 + 0.06 * S.day));
        // 阳台横线
        for (let y = 12; y < bh - 4; y += 7.4) {
          line(c, [[bx + 2, y], [bx + bw - 2, y]], S.rim, 0.26, 1.05);
        }
        // 顶檐
        line(c, [[bx - 1.6, bh], [bx + bw + 1.6, bh]], S.rim, 0.5, 1.3);
        // 窗灯（成排）
        windows(c, S, bx + 4, 10, Math.max(2, Math.floor((bw - 8) / 6.6)), Math.max(3, Math.floor((bh - 16) / 9.4)), 2.6, 3, 3.4, 6.4, 0.52, 500 + i * 9.7, 0.82);
        if (S.lit > 0.04) {
          line(c, [[bx + 2, bh - 3.4], [bx + bw - 2, bh - 3.4]], S.warm, 0.34 * S.lit, 1.4);
          glow(c, bx + bw / 2, bh * 0.6, bw * 1.1, S.warm, 0.14 * S.lit);
        }
        snowLine(c, S, [[bx - 1.6, bh + 0.6], [bx + bw + 1.6, bh + 0.6]], 1.4, 0.22);
      }
      // 前景棕榈
      for (const [tx, th, lean] of [[-80, 120, -8], [82, 104, 8]]) {
        c.beginPath();
        c.moveTo(tx, 0);
        c.quadraticCurveTo(tx + lean, th * 0.52, tx + lean * 0.6, th);
        c.strokeStyle = rgba(S.ink, 0.99);
        c.lineWidth = 3.6;
        c.stroke();
        const topX = tx + lean * 0.6;
        for (let k = -3; k <= 3; k += 1) {
          c.beginPath();
          c.moveTo(topX, th);
          c.quadraticCurveTo(topX + k * 11, th + 15 - Math.abs(k) * 3, topX + k * 22, th + 1 - Math.abs(k) * 4.4);
          c.strokeStyle = rgba(S.ink, 0.97);
          c.lineWidth = 2.8;
          c.stroke();
        }
      }
      // 海岸线
      line(c, [[-92, 1.4], [92, 1.4]], S.rim, 0.18, 1);
      line(c, [[-66, -3], [70, -3]], S.cool, 0.12, 1);
    });
  }

  // ---------- 布宜诺斯艾利斯 ----------
  function buenosaires(g, S, V) {
    // 方尖碑
    site(g, V, V.leftX, 1, (c) => {
      // 背景矮楼
      for (const [bx, bw, bh] of [[-66, 26, 58], [38, 30, 70]]) {
        box(c, bx, 0, bx + bw, bh);
        fillInk(c, S, 0.92);
        windows(c, S, bx + 3, 6, Math.floor(bw / 7), Math.floor(bh / 11), 2.2, 3.4, 3.2, 4.8, 0.48, bx * 1.1, 0.72);
      }
      // 台阶基座
      for (let i = 0; i < 3; i += 1) {
        const half = 29 - i * 6;
        box(c, -half, i * 6, half, i * 6 + 6);
        fillCol(c, mix(S.ink, S.rim, 0.08 + i * 0.04));
      }
      // 碑身
      poly(c, [[-14, 18], [14, 18], [9.4, 180], [-9.4, 180]]);
      fillInk(c, S);
      // 暖色泛光
      if (S.lit > 0.04) {
        c.save();
        poly(c, [[-14, 18], [14, 18], [9.4, 180], [-9.4, 180]]);
        c.clip();
        c.fillStyle = rgba(S.warm, 0.13 * S.lit);
        c.fillRect(-14, 0, 16, 200);
        c.restore();
      }
      // 碑尖
      poly(c, [[-9.4, 180], [9.4, 180], [0, 206]]);
      fillInk(c, S);
      // 竖槽
      line(c, [[-4.6, 22], [-3.2, 178]], S.rim, 0.2, 1);
      line(c, [[4.6, 22], [3.2, 178]], S.rim, 0.2, 1);
      // 小窗与门
      box(c, -4, 30, 4, 48);
      fillCol(c, S.warm, 0.2 + 0.36 * S.lit);
      box(c, -2.2, 146, 2.2, 158);
      fillCol(c, S.warm, 0.24 + 0.34 * S.lit);
      // 轮廓光
      line(c, [[-14, 18], [-9.4, 180], [0, 206]], S.rim, 0.5, 1.25);
      line(c, [[14, 18], [9.4, 180]], S.rim, 0.34, 1.1);
      if (S.lit > 0.04) {
        glow(c, 0, 36, 26, S.warm, 0.34 * S.lit);
        glow(c, -8, 100, 24, S.warm, 0.2 * S.lit);
        // 广场路灯
        for (const lx of [-44, 44]) {
          line(c, [[lx, 0], [lx, 18]], S.ink, 0.95, 1.6);
          c.fillStyle = rgba(S.warm, 0.62 + 0.3 * S.lit);
          disc(c, lx, 19.6, 2.2);
          c.fill();
          glow(c, lx, 20, 13, S.warm, 0.44 * S.lit);
        }
      }
      snowLine(c, S, [[-9.4, 180.6], [0, 204], [9.4, 180.6]], 1.5, 0.3);
    });

    // 女人桥 + 科隆剧院穹顶
    site(g, V, V.rightX, 0.9, (c) => {
      // 科隆剧院穹顶（远景）
      c.save();
      c.translate(-84, 0);
      box(c, -20, 0, 20, 34);
      fillInk(c, S, 0.92);
      c.beginPath();
      c.ellipse(0, 34, 15, 15, 0, 0, Math.PI);
      c.fillStyle = rgba(S.ink, 0.95);
      c.fill();
      line(c, [[-15, 34], [0, 49], [15, 34]], S.rim, 0.34, 1);
      line(c, [[0, 49], [0, 62]], S.rim, 0.5, 1.2);
      if (S.lit > 0.04) glow(c, 0, 34, 22, S.warm, 0.24 * S.lit);
      c.restore();

      // 女人桥：斜塔
      poly(c, [[14, 18], [20, 18], [-24, 128], [-31, 126]]);
      fillCol(c, mix(S.ink, S.rim, 0.34 + 0.12 * S.day));
      line(c, [[20, 18], [-24, 128]], S.rim, 0.58, 1.3);
      // 斜拉索
      const top = [-27, 124];
      c.strokeStyle = rgba(S.rim, 0.5 + 0.12 * S.day);
      c.lineWidth = 1;
      c.beginPath();
      const anchors = [-86, -62, -38, -12, 14, 40, 66, 88];
      for (let i = 0; i < anchors.length; i += 1) {
        c.moveTo(top[0], top[1]);
        c.lineTo(anchors[i], 30 + (1 - Math.abs(anchors[i]) / 110) * 6);
      }
      c.stroke();
      // 桥面（弧形白桥）
      c.beginPath();
      c.moveTo(-112, 23);
      c.quadraticCurveTo(0, 38, 112, 23);
      c.lineTo(112, 16);
      c.quadraticCurveTo(0, 31, -112, 16);
      c.closePath();
      c.fillStyle = rgba(mix(S.ink, S.rim, 0.32 + 0.14 * S.day), 0.99);
      c.fill();
      line(c, [[-112, 23], [0, 37.4], [112, 23]], S.rim, 0.58, 1.3);
      // 桥墩
      box(c, -62, 0, -56, 20);
      fillInk(c, S);
      box(c, 58, 0, 64, 20);
      fillInk(c, S);
      if (S.lit > 0.04) {
        glow(c, -28, 126, 20, S.cool, 0.34 * S.lit);
        line(c, [[-96, 22], [96, 22]], S.cool, 0.24 * S.lit, 1.2);
        c.fillStyle = rgba(S.cool, 0.7 * S.lit);
        disc(c, -27, 126, 1.6);
        c.fill();
      }
      snowLine(c, S, [[-108, 23.4], [0, 37.4], [108, 23.4]], 1.6, 0.38);
      // 水面
      line(c, [[-104, 2], [104, 2]], S.rim, 0.16, 1);
      line(c, [[-76, -3], [78, -3]], S.cool, 0.12, 1);
    });
  }

  // ---------- 圣保罗 ----------
  function saopaulo(g, S, V) {
    // MASP 圣保罗艺术博物馆
    site(g, V, V.leftX, 1, (c) => {
      const red = mix(S.ink, [196, 54, 42], 0.5 + 0.26 * S.day + 0.12 * S.lit);
      const redDark = mix(S.ink, [150, 42, 34], 0.5 + 0.22 * S.day + 0.08 * S.lit);
      // 背景楼
      box(c, -112, 0, -86, 46);
      fillInk(c, S, 0.9);
      box(c, 86, 0, 116, 60);
      fillInk(c, S, 0.9);
      windows(c, S, 89, 6, 4, 5, 2.4, 3.4, 3.2, 5, 0.5, 611.3, 0.6);
      // 两根门式红柱（挖出长孔）
      for (const sx of [-1, 1]) {
        c.beginPath();
        c.rect(sx > 0 ? 72 : -94, 0, 22, 88);
        c.rect(sx > 0 ? 79 : -87, 0, 8, 62);
        c.fillStyle = rgba(redDark, 0.99);
        c.fill("evenodd");
      }
      line(c, [[-94, 0], [-94, 86]], S.rim, 0.38, 1.15);
      line(c, [[94, 0], [94, 86]], S.rim, 0.34, 1.1);
      // 悬空红盒
      box(c, -100, 44, 100, 86);
      fillCol(c, red, 0.99);
      // 底缘阴影
      box(c, -100, 44, 100, 48);
      fillCol(c, mix(S.ink, [90, 26, 22], 0.6), 0.9);
      // 玻璃幕墙
      const glowA = 0.2 + 0.46 * S.lit;
      for (let i = 0; i < 14; i += 1) {
        const gx = -94 + i * 13.2;
        box(c, gx, 50, gx + 11.4, 82);
        const warmPane = i % 3 !== 1;
        fillCol(c, warmPane ? S.warm : S.cool, glowA * (0.72 + 0.3 * hash(i * 4.4)));
        if (S.lit < 0.04) {
          box(c, gx, 50, gx + 11.4, 82);
          fillCol(c, mix(S.ink, S.cool, 0.3 + 0.2 * S.day), 0.45);
        }
      }
      // 玻璃竖框
      for (let i = 0; i <= 14; i += 1) {
        line(c, [[-94 + i * 13.2 - 0.9, 48.6], [-94 + i * 13.2 - 0.9, 83]], S.rim, 0.36, 1.1);
      }
      line(c, [[-100, 86], [100, 86]], S.rim, 0.55, 1.4);
      line(c, [[-100, 44], [100, 44]], S.rim, 0.4, 1.2);
      line(c, [[-100, 48], [-100, 86]], S.rim, 0.46, 1.2);
      if (S.lit > 0.04) {
        glow(c, 0, 66, 96, S.warm, 0.22 * S.lit);
        // 广场地灯
        for (const lx of [-64, -22, 22, 64]) {
          c.fillStyle = rgba(S.warm, 0.52 * S.lit);
          disc(c, lx, 3, 1.7);
          c.fill();
          glow(c, lx, 4, 12, S.warm, 0.36 * S.lit);
        }
      }
      snowLine(c, S, [[-100, 86.6], [100, 86.6]], 2, 0.5);
      snowLine(c, S, [[-94, 0.4], [-72, 0.4]], 1.6, 0.36);
      snowLine(c, S, [[72, 0.4], [94, 0.4]], 1.6, 0.36);
    });

    // 圣保罗主教座堂
    site(g, V, V.rightX, 0.86, (c) => {
      // 台阶
      box(c, -52, 0, 52, 5);
      fillCol(c, mix(S.ink, S.rim, 0.12));
      // 侧塔
      for (const sx of [-1, 1]) {
        const tx = sx * 27;
        poly(c, [[tx - 7.4, 0], [tx + 7.4, 0], [tx + 6, 138], [tx, 176], [tx - 6, 138]]);
        fillInk(c, S);
        line(c, [[tx - 7.4, 0], [tx - 6, 138], [tx, 176]], S.rim, 0.42, 1.15);
        line(c, [[tx + 7.4, 0], [tx + 6, 138]], S.rim, 0.3, 1);
        // 侧塔窄窗
        for (let k = 0; k < 3; k += 1) {
          box(c, tx - 1.8, 34 + k * 30, tx + 1.8, 48 + k * 30);
          fillCol(c, k === 1 ? S.warm : S.cool, 0.16 + 0.36 * S.lit);
        }
        // 小尖饰
        for (const px of [tx - 5, tx + 5]) {
          poly(c, [[px - 1.6, 52], [px, 66], [px + 1.6, 52]]);
          fillInk(c, S);
        }
      }
      // 中央塔与尖顶
      poly(c, [[-11, 0], [11, 0], [9.6, 130], [0, 204], [-9.6, 130]]);
      fillInk(c, S);
      line(c, [[-11, 0], [-9.6, 130], [0, 204]], S.rim, 0.46, 1.25);
      line(c, [[11, 0], [9.6, 130]], S.rim, 0.34, 1.1);
      // 玫瑰窗
      disc(c, 0, 92, 9.4);
      fillCol(c, mix(S.warm, S.cool, 0.3), 0.24 + 0.5 * S.lit);
      c.strokeStyle = rgba(S.rim, 0.62);
      c.lineWidth = 1.4;
      c.stroke();
      c.strokeStyle = rgba(S.rim, 0.32);
      c.lineWidth = 0.8;
      c.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TAU;
        c.moveTo(0, 92);
        c.lineTo(Math.cos(a) * 9, 92 + Math.sin(a) * 9);
      }
      c.stroke();
      // 尖拱大门
      c.beginPath();
      c.moveTo(-7, 5);
      c.lineTo(-7, 30);
      c.quadraticCurveTo(0, 48, 7, 30);
      c.lineTo(7, 5);
      c.closePath();
      fillCol(c, S.warm, 0.34 + 0.36 * S.lit);
      c.strokeStyle = rgba(S.rim, 0.5);
      c.lineWidth = 1.1;
      c.stroke();
      for (const sx of [-1, 1]) {
        c.beginPath();
        c.moveTo(sx * 20 - 4, 5);
        c.lineTo(sx * 20 - 4, 24);
        c.quadraticCurveTo(sx * 20, 36, sx * 20 + 4, 24);
        c.lineTo(sx * 20 + 4, 5);
        c.closePath();
        fillCol(c, S.warm, 0.2 + 0.3 * S.lit);
        c.strokeStyle = rgba(S.rim, 0.36);
        c.lineWidth = 1;
        c.stroke();
      }
      // 扶壁竖线
      for (const vx of [-16, 16]) {
        line(c, [[vx, 6], [vx, 60]], S.rim, 0.16, 1.2);
      }
      if (S.lit > 0.04) {
        glow(c, 0, 30, 30, S.warm, 0.4 * S.lit);
        glow(c, 0, 92, 24, S.warm, 0.3 * S.lit);
      }
      snowLine(c, S, [[0, 202], [-8, 130], [-10, 0]], 1.6, 0.36);
      snowLine(c, S, [[0, 202], [8, 130], [10, 0]], 1.6, 0.3);
      snowLine(c, S, [[-27, 174], [-21, 138], [-20, 0]], 1.5, 0.3);
      snowLine(c, S, [[27, 174], [21, 138], [20, 0]], 1.5, 0.3);
    });
  }

  const CITIES = {
    "北京": beijing,
    "上海": shanghai,
    "杭州": hangzhou,
    "广州": guangzhou,
    "深圳": shenzhen,
    "佛山": foshan,
    "孟买": mumbai,
    "湘南": shonan,
    "巴黎": paris,
    "雷克雅未克": reykjavik,
    "伦敦": london,
    "开普敦": capetown,
    "拉各斯": lagos,
    "奥克兰": auckland,
    "悉尼": sydney,
    "洛杉矶": losangeles,
    "纽约": newyork,
    "檀香山": honolulu,
    "布宜诺斯艾利斯": buenosaires,
    "圣保罗": saopaulo
  };

  window.StageLandmarks = { draw, cities: Object.keys(CITIES) };

  function draw(ctx, city, style, view) {
    const fn = CITIES[city];
    if (!fn) return false;
    ctx.save();
    fn(ctx, style, view);
    ctx.restore();
    return true;
  }
})();
