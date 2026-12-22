/* ==========================================================================
   Christmas Greetings — script
   Pure Canvas 2D card renderer (no libraries) + page snow + PNG download.
   ========================================================================== */

(() => {
  'use strict';

  /* ---------- Constants ---------- */

  const CARD = { w: 1080, h: 1350 };

  const GREETINGS = [
    'Merry Christmas and a Happy New Year!',
    'Wishing you joy, peace, and love this Christmas.',
    'May your holidays be filled with warmth and laughter.',
    'Wishing you a magical Christmas and a wonderful year ahead.',
    'Here\u2019s to a bright and joyful New Year!'
  ];

  const COLORS = {
    navyTop: '#13294d',
    navyMid: '#0b1a36',
    navyBottom: '#060f22',
    cream: '#f7f1e6',
    creamSoft: '#d7e2ef',
    gold: '#e6c877',
    red: '#c9453d',
    white: '#eef6fd'
  };

  const FONT_DISPLAY = '"Playfair Display", Georgia, "Times New Roman", serif';
  const FONT_BODY = 'Inter, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  const FONT_SCRIPT = '"Great Vibes", "Playfair Display", cursive';

  const GREENS = ['#0a3227', '#0e3f2f', '#145039', '#1a6045', '#217252', '#2b8560', '#38976d'];

  const TREE = { cx: 540, top: 346, bottom: 744, tiers: 13, maxHalf: 296 };
  const STAR = { x: 540, y: 268, outer: 46, inner: 19 };

  /* ---------- DOM ---------- */

  const els = {
    layout: document.getElementById('layout'),
    formPanel: document.getElementById('form-panel'),
    toggleForm: document.getElementById('toggle-form'),
    toggleFormLabel: document.getElementById('toggle-form-label'),
    card: document.getElementById('card'),
    to: document.getElementById('to-name'),
    from: document.getElementById('from-name'),
    greeting: document.getElementById('greeting'),
    download: document.getElementById('download'),
    snowToggle: document.getElementById('snow-toggle'),
    status: document.getElementById('status'),
    pageSnow: document.getElementById('page-snow')
  };

  const ctx = els.card.getContext('2d');

  /* ---------- Canvas helpers ---------- */

  function fontString(weight, style, size, family) {
    return `${style ? style + ' ' : ''}${weight} ${size}px ${family}`;
  }

  function drawSparkle(c, x, y, r, color, alpha = 1) {
    const inner = r * 0.26;
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? r : inner;
      const a = -Math.PI / 2 + (i * Math.PI) / 4;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
    c.restore();
  }

  function drawSnowflake(c, x, y, r, color, alpha, lineWidth = 2.2, rotation = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(rotation);
    c.globalAlpha = alpha;
    c.strokeStyle = color;
    c.lineWidth = lineWidth;
    c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -r);
      c.stroke();
      const b1 = r * 0.42;
      const b2 = r * 0.68;
      c.beginPath();
      c.moveTo(0, -b1);
      c.lineTo(r * 0.2, -b1 - r * 0.2);
      c.moveTo(0, -b1);
      c.lineTo(-r * 0.2, -b1 - r * 0.2);
      c.moveTo(0, -b2);
      c.lineTo(r * 0.13, -b2 - r * 0.13);
      c.moveTo(0, -b2);
      c.lineTo(-r * 0.13, -b2 - r * 0.13);
      c.stroke();
    }
    c.restore();
  }

  function drawSpacedText(c, text, x, y, spacing, align) {
    const chars = Array.from(text);
    const widths = chars.map((ch) => c.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1);
    let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    const prevAlign = c.textAlign;
    c.textAlign = 'left';
    chars.forEach((ch, i) => {
      c.fillText(ch, cursor, y);
      cursor += widths[i] + spacing;
    });
    c.textAlign = prevAlign;
    return total;
  }

  function wrapText(c, text, maxWidth) {
    const clean = String(text).replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    const words = clean.split(' ');
    const lines = [];
    let line = '';

    const pushWord = (word) => {
      const test = line ? `${line} ${word}` : word;
      if (c.measureText(test).width <= maxWidth) {
        line = test;
        return;
      }
      if (line) {
        lines.push(line);
        line = '';
      }
      if (c.measureText(word).width <= maxWidth) {
        line = word;
        return;
      }
      let chunk = '';
      for (const ch of Array.from(word)) {
        if (chunk && c.measureText(chunk + ch).width > maxWidth) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      line = chunk;
    };

    words.forEach(pushWord);
    if (line) lines.push(line);
    return lines;
  }

  function fitSingleLine(c, text, opts) {
    let size = opts.start;
    for (; size > opts.min; size -= 2) {
      c.font = fontString(opts.weight, opts.style, size, opts.family);
      if (c.measureText(text).width <= opts.maxWidth) break;
    }
    const finalSize = Math.max(size, opts.min);
    c.font = fontString(opts.weight, opts.style, finalSize, opts.family);
    return finalSize;
  }

  /* ---------- Seeded static art (stable across redraws) ---------- */

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const seeded = mulberry32(20261225);

  /* -- Sky -- */

  const SKY_DOTS = Array.from({ length: 190 }, () => ({
    x: 18 + seeded() * 1044,
    y: 18 + seeded() * 1314,
    r: 0.7 + seeded() * 1.9,
    a: 0.16 + seeded() * 0.68,
    warm: seeded() > 0.86
  }));

  const SKY_SPARKLES = Array.from({ length: 16 }, () => ({
    x: 56 + seeded() * 968,
    y: 56 + seeded() * 1238,
    r: 5 + seeded() * 9,
    a: 0.36 + seeded() * 0.46,
    gold: seeded() > 0.45
  }));

  const SKY_FLAKES = Array.from({ length: 9 }, () => ({
    x: 50 + seeded() * 980,
    y: 70 + seeded() * 660,
    r: 14 + seeded() * 18,
    a: 0.1 + seeded() * 0.12,
    rot: seeded() * Math.PI
  }));

  /* -- Tree geometry -- */

  const TIER_JITTER_L = Array.from({ length: TREE.tiers }, () => 0.9 + seeded() * 0.16);
  const TIER_JITTER_R = Array.from({ length: TREE.tiers }, () => 0.9 + seeded() * 0.16);

  function tierGeom(i) {
    const t = i / (TREE.tiers - 1);
    const base = 22 + Math.pow(t, 1.22) * (TREE.maxHalf - 22);
    return {
      t,
      y: TREE.top + Math.pow(t, 1.14) * (TREE.bottom - TREE.top),
      halfL: base * TIER_JITTER_L[i],
      halfR: base * TIER_JITTER_R[i],
      droop: 22 + t * 24
    };
  }

  function tierAt(t) {
    return {
      y: TREE.top + Math.pow(t, 1.14) * (TREE.bottom - TREE.top),
      half: 22 + Math.pow(t, 1.22) * (TREE.maxHalf - 22)
    };
  }

  /* -- Boughs: feathery fronds, snow patches, baubles -- */

  const TIER_ART = [];
  for (let i = 0; i < TREE.tiers; i++) {
    const g = tierGeom(i);
    const art = { fronds: [], snow: [] };

    [-1, 1].forEach((side) => {
      const half = side === -1 ? g.halfL : g.halfR;

      /* Dense dark under-fronds to give the bough body */
      for (let k = 0; k < 4; k++) {
        const frac = (k + 0.5) / 4;
        const down = 0.16 + frac * 0.32;
        const angle = side === 1 ? down : Math.PI - down;
        const len = half * (0.78 - 0.12 * frac) * (0.9 + seeded() * 0.18);
        art.fronds.push({
          x0: TREE.cx + side * 6,
          y0: g.y + 8 + frac * 8,
          angle,
          len,
          width: 13 + g.t * 16,
          curl: 0.3 + seeded() * 0.25,
          color: GREENS[Math.floor(seeded() * 3)],
          alpha: 0.96,
          hi: false
        });
      }

      /* Feathery main fronds fanning outward and drooping */
      const kMain = 6 + Math.round(g.t * 2);
      for (let k = 0; k < kMain; k++) {
        const frac = k / (kMain - 1);
        const down = 0.08 + frac * 0.30;
        const angle = side === 1 ? down : Math.PI - down;
        const len = half * (1.02 - 0.34 * frac) * (0.88 + seeded() * 0.2);
        const idx = Math.min(
          GREENS.length - 1,
          Math.max(0, Math.floor((1 - frac) * 2.4 + seeded() * 3.2))
        );
        art.fronds.push({
          x0: TREE.cx + side * (3 + frac * 10),
          y0: g.y + 4 + frac * 12,
          angle,
          len,
          width: 8 + g.t * 10 + seeded() * 5,
          curl: 0.32 + seeded() * 0.3,
          color: GREENS[idx],
          alpha: 0.94 + seeded() * 0.06,
          hi: seeded() > 0.55
        });
      }

      /* Snow resting on the boughs */
      const snowCount = 1 + Math.round(seeded() * 2 + g.t);
      for (let k = 0; k < snowCount; k++) {
        const f = 0.18 + seeded() * 0.62;
        art.snow.push({
          x: TREE.cx + side * half * f,
          y: g.y + 6 + f * f * g.droop * 0.55 + seeded() * 5,
          rx: (12 + seeded() * 20) * (0.55 + 0.45 * g.t),
          ry: 4 + seeded() * 4.5,
          rot: (side === 1 ? 1 : -1) * (0.08 + seeded() * 0.2)
        });
      }
    });

    TIER_ART.push(art);
  }

  const BAUBLES = [];
  for (let n = 0; n < 17; n++) {
    const i = 1 + Math.floor(seeded() * (TREE.tiers - 2));
    const g = tierGeom(i);
    const side = seeded() > 0.5 ? 1 : -1;
    const half = side === 1 ? g.halfR : g.halfL;
    const f = 0.18 + seeded() * 0.62;
    BAUBLES.push({
      x: TREE.cx + side * half * f,
      y: g.y + 12 + f * f * g.droop * 0.6 + seeded() * 10,
      r: 7 + seeded() * 4.5,
      gold: seeded() > 0.8
    });
  }

  /* -- Beaded garland swags -- */

  const BEAD_TONES = ['#f4d892', '#dda850', '#bd8535'];
  const BEADS = [];
  [0.16, 0.38, 0.6, 0.8].forEach((t0, si) => {
    const g = tierAt(t0);
    const R = g.half * 0.84;
    const yEdge = g.y + 26;
    const sag = 30 + t0 * 26;
    const samples = [];
    let total = 0;
    let prev = null;
    for (let k = 0; k <= 160; k++) {
      const u = -1 + (2 * k) / 160;
      const x = TREE.cx + R * u;
      const y = yEdge + sag * (1 - u * u);
      if (prev) total += Math.hypot(x - prev.x, y - prev.y);
      const pt = { x, y, d: total };
      samples.push(pt);
      prev = pt;
    }
    const spacing = 13;
    let next = spacing * 0.5;
    let bi = 0;
    samples.forEach((pt) => {
      if (pt.d >= next) {
        BEADS.push({ x: pt.x, y: pt.y, r: 3.4 + (bi % 2) * 0.7, tone: (bi + si) % 3 });
        bi++;
        next += spacing;
      }
    });
  });

  const SNOW_SPARKLES = Array.from({ length: 26 }, () => ({
    x: 190 + seeded() * 700,
    y: 778 + seeded() * 72,
    r: 1 + seeded() * 2.2,
    a: 0.3 + seeded() * 0.45
  }));

  /* ---------- Card renderer ---------- */

  function drawNightSky(c) {
    const W = CARD.w;
    const H = CARD.h;

    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, COLORS.navyTop);
    bg.addColorStop(0.5, COLORS.navyMid);
    bg.addColorStop(1, COLORS.navyBottom);
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    const halo = c.createRadialGradient(540, 470, 60, 540, 470, 700);
    halo.addColorStop(0, 'rgba(94,158,214,0.13)');
    halo.addColorStop(0.55, 'rgba(94,158,214,0.04)');
    halo.addColorStop(1, 'rgba(94,158,214,0)');
    c.fillStyle = halo;
    c.fillRect(0, 0, W, H);

    const warm = c.createRadialGradient(540, H, 40, 540, H, 520);
    warm.addColorStop(0, 'rgba(196,74,66,0.14)');
    warm.addColorStop(1, 'rgba(196,74,66,0)');
    c.fillStyle = warm;
    c.fillRect(0, 0, W, H);

    SKY_DOTS.forEach((d) => {
      c.beginPath();
      c.fillStyle = d.warm
        ? `rgba(246,226,170,${d.a.toFixed(3)})`
        : `rgba(238,246,253,${d.a.toFixed(3)})`;
      c.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      c.fill();
    });

    SKY_FLAKES.forEach((f) =>
      drawSnowflake(c, f.x, f.y, f.r, COLORS.white, f.a, 1.6, f.rot)
    );

    SKY_SPARKLES.forEach((s) =>
      drawSparkle(c, s.x, s.y, s.r, s.gold ? COLORS.gold : COLORS.white, s.a)
    );
  }

  function drawFrond(c, f) {
    const cos = Math.cos(f.angle);
    const sin = Math.sin(f.angle);
    const x1 = f.x0 + cos * f.len;
    const y1 = f.y0 + sin * f.len + f.curl * f.len * 0.3;
    const ux = f.x0 + cos * f.len * 0.55;
    const uy = f.y0 + sin * f.len * 0.55 - f.width * 0.55;
    const lx = f.x0 + cos * f.len * 0.46;
    const ly = f.y0 + sin * f.len * 0.46 + f.width * 1.05 + f.curl * f.len * 0.1;

    c.beginPath();
    c.moveTo(f.x0, f.y0);
    c.quadraticCurveTo(ux, uy, x1, y1);
    c.quadraticCurveTo(lx, ly, f.x0, f.y0);
    c.closePath();
    c.fillStyle = f.color;
    c.globalAlpha = f.alpha;
    c.fill();

    if (f.hi) {
      c.globalAlpha = 0.24;
      c.strokeStyle = '#a6e3c0';
      c.lineWidth = 1.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(f.x0, f.y0);
      c.quadraticCurveTo(ux, uy, x1, y1);
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  function drawGoldStar(c, x, y, outer, inner) {
    const glow = c.createRadialGradient(x, y, 2, x, y, outer * 2.7);
    glow.addColorStop(0, 'rgba(250,228,160,0.45)');
    glow.addColorStop(0.5, 'rgba(250,228,160,0.12)');
    glow.addColorStop(1, 'rgba(250,228,160,0)');
    c.save();
    c.fillStyle = glow;
    c.beginPath();
    c.arc(x, y, outer * 2.7, 0, Math.PI * 2);
    c.fill();
    c.restore();

    const pts = [];
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? outer : inner;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push([x + Math.cos(a) * rad, y + Math.sin(a) * rad]);
    }

    const outline = () => {
      c.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? c.moveTo(px, py) : c.lineTo(px, py)));
      c.closePath();
    };

    const grad = c.createLinearGradient(x - outer, y - outer, x + outer, y + outer);
    grad.addColorStop(0, '#fbe7a8');
    grad.addColorStop(0.45, '#eec572');
    grad.addColorStop(1, '#b97f2c');
    outline();
    c.fillStyle = grad;
    c.fill();

    /* Facets for a painted, dimensional look */
    for (let i = 0; i < 10; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % 10];
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(p1[0], p1[1]);
      c.lineTo(p2[0], p2[1]);
      c.closePath();
      c.fillStyle = i % 2 === 0 ? 'rgba(255,246,214,0.30)' : 'rgba(120,74,18,0.20)';
      c.fill();
    }

    outline();
    c.strokeStyle = 'rgba(255,240,190,0.55)';
    c.lineWidth = 2;
    c.stroke();
  }

  function drawTree(c) {
    const cx = TREE.cx;

    /* Warm green glow behind the tree */
    const glow = c.createRadialGradient(cx, 540, 40, cx, 540, 430);
    glow.addColorStop(0, 'rgba(74,182,138,0.16)');
    glow.addColorStop(0.6, 'rgba(74,182,138,0.05)');
    glow.addColorStop(1, 'rgba(74,182,138,0)');
    c.fillStyle = glow;
    c.fillRect(cx - 430, 180, 860, 720);

    /* Dark under-layer hugging the bough tips, so gaps read as depth */
    c.save();
    const silhouette = c.createLinearGradient(0, TREE.top, 0, TREE.bottom);
    silhouette.addColorStop(0, '#0b3025');
    silhouette.addColorStop(1, '#071f18');
    c.fillStyle = silhouette;
    c.beginPath();
    c.moveTo(cx, TREE.top - 16);
    for (let i = 0; i < TREE.tiers; i++) {
      const g = tierGeom(i);
      c.lineTo(cx + g.halfR - 14, g.y + 12);
    }
    const last = tierGeom(TREE.tiers - 1);
    c.quadraticCurveTo(cx, last.y + last.droop + 34, cx - (last.halfL - 14), last.y + 12);
    for (let i = TREE.tiers - 1; i >= 0; i--) {
      const g = tierGeom(i);
      c.lineTo(cx - g.halfL + 14, g.y + 12);
    }
    c.closePath();
    c.fill();
    c.restore();

    /* Trunk */
    c.save();
    const trunk = c.createLinearGradient(522, 700, 562, 846);
    trunk.addColorStop(0, '#6a4527');
    trunk.addColorStop(1, '#3a2514');
    c.fillStyle = trunk;
    c.beginPath();
    c.moveTo(524, 712);
    c.lineTo(556, 712);
    c.lineTo(566, 846);
    c.lineTo(514, 846);
    c.closePath();
    c.fill();
    c.restore();

    /* Boughs + snow, bottom to top */
    for (let i = TREE.tiers - 1; i >= 0; i--) {
      const art = TIER_ART[i];
      c.save();
      art.fronds.forEach((f) => drawFrond(c, f));
      art.snow.forEach((s) => {
        c.save();
        c.translate(s.x, s.y);
        c.rotate(s.rot);
        c.beginPath();
        c.ellipse(0, 0, s.rx, s.ry, 0, 0, Math.PI * 2);
        c.fillStyle = 'rgba(244,250,255,0.92)';
        c.fill();
        c.beginPath();
        c.ellipse(-s.rx * 0.25, -s.ry * 0.2, s.rx * 0.55, s.ry * 0.55, 0, 0, Math.PI * 2);
        c.fillStyle = 'rgba(255,255,255,0.85)';
        c.fill();
        c.restore();
      });
      c.restore();
    }

    /* Beaded garland swags */
    BEADS.forEach((b) => {
      c.beginPath();
      c.fillStyle = 'rgba(90,56,14,0.55)';
      c.arc(b.x, b.y + 1.5, b.r + 1.1, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.fillStyle = BEAD_TONES[b.tone];
      c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.fillStyle = 'rgba(255,250,225,0.8)';
      c.arc(b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.32, 0, Math.PI * 2);
      c.fill();
    });

    /* Baubles */
    BAUBLES.forEach((b) => {
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.45)';
      c.shadowBlur = 10;
      c.shadowOffsetY = 4;
      c.beginPath();
      c.fillStyle = b.gold ? '#e6c877' : '#c9453d';
      c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      c.fill();
      c.restore();

      c.beginPath();
      c.strokeStyle = b.gold ? 'rgba(140,95,25,0.55)' : 'rgba(96,20,18,0.55)';
      c.lineWidth = 1.6;
      c.arc(b.x, b.y, b.r - 1, 0, Math.PI * 2);
      c.stroke();

      c.beginPath();
      c.fillStyle = 'rgba(255,240,225,0.8)';
      c.ellipse(b.x - b.r * 0.32, b.y - b.r * 0.38, b.r * 0.26, b.r * 0.18, -0.6, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = b.gold ? '#a9792a' : '#8e7a55';
      c.fillRect(b.x - 2.4, b.y - b.r - 3.5, 4.8, 4.6);
    });

    /* Star topper */
    drawGoldStar(c, STAR.x, STAR.y, STAR.outer, STAR.inner);
  }

  function drawSnowDrift(c) {
    c.save();

    /* Soft snow drift fading into the night sky */
    c.beginPath();
    c.moveTo(-20, 868);
    c.lineTo(-20, 836);
    c.bezierCurveTo(140, 790, 330, 770, 540, 770);
    c.bezierCurveTo(750, 770, 940, 790, 1100, 836);
    c.lineTo(1100, 868);
    c.closePath();
    const snow = c.createLinearGradient(0, 764, 0, 868);
    snow.addColorStop(0, 'rgba(242,249,255,0.85)');
    snow.addColorStop(0.28, 'rgba(212,231,246,0.62)');
    snow.addColorStop(0.6, 'rgba(165,195,222,0.22)');
    snow.addColorStop(1, 'rgba(130,160,196,0)');
    c.fillStyle = snow;
    c.fill();

    c.beginPath();
    c.moveTo(-20, 836);
    c.bezierCurveTo(140, 790, 330, 770, 540, 770);
    c.bezierCurveTo(750, 770, 940, 790, 1100, 836);
    c.strokeStyle = 'rgba(255,255,255,0.32)';
    c.lineWidth = 2;
    c.stroke();

    SNOW_SPARKLES.forEach((s) => {
      c.beginPath();
      c.fillStyle = `rgba(255,255,255,${s.a.toFixed(3)})`;
      c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      c.fill();
    });
    c.restore();
  }

  function drawToBlock(c, toName) {
    const left = 84;

    /* Label */
    c.save();
    c.textBaseline = 'middle';
    c.fillStyle = COLORS.gold;
    c.font = fontString(700, '', 24, FONT_BODY);
    drawSpacedText(c, 'TO', left + 4, 102, 8, 'left');
    c.restore();

    /* Highlighted recipient name */
    c.save();
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillStyle = '#fdf7e9';
    c.shadowColor = 'rgba(230,200,119,0.55)';
    c.shadowBlur = 26;
    c.shadowOffsetY = 0;
    fitSingleLine(c, toName, {
      weight: 700,
      style: '',
      family: FONT_DISPLAY,
      maxWidth: 470,
      start: 72,
      min: 34
    });
    const w = c.measureText(toName).width;
    c.fillText(toName, left, 168);
    c.restore();

    /* Gold underline accent */
    const lineW = Math.max(w, 130);
    const grad = c.createLinearGradient(left, 0, left + lineW, 0);
    grad.addColorStop(0, 'rgba(230,200,119,0.95)');
    grad.addColorStop(1, 'rgba(230,200,119,0)');
    c.save();
    c.strokeStyle = grad;
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(left, 214);
    c.lineTo(left + lineW, 214);
    c.stroke();
    c.restore();
    drawSparkle(c, left + lineW + 18, 214, 8, COLORS.gold, 0.9);
  }

  function drawFromBlock(c, fromName, right) {
    c.save();
    c.textBaseline = 'middle';
    c.fillStyle = COLORS.gold;
    c.font = fontString(600, '', 22, FONT_BODY);
    drawSpacedText(c, 'FROM', right, 1158, 7, 'right');
    c.restore();

    c.save();
    c.textBaseline = 'middle';
    c.textAlign = 'right';
    c.fillStyle = 'rgba(247,241,230,0.94)';
    c.shadowColor = 'rgba(0,0,0,0.35)';
    c.shadowBlur = 10;
    c.shadowOffsetY = 3;
    fitSingleLine(c, fromName, {
      weight: 600,
      style: '',
      family: FONT_DISPLAY,
      maxWidth: 500,
      start: 52,
      min: 28
    });
    c.fillText(fromName, right, 1222);
    c.restore();
  }

  function drawCard(c, state) {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, CARD.w, CARD.h);

    drawNightSky(c);

    /* Clip the tree at the snow line so low boughs tuck into the drift */
    c.save();
    c.beginPath();
    c.moveTo(-20, -20);
    c.lineTo(CARD.w + 20, -20);
    c.lineTo(CARD.w + 20, 836);
    c.bezierCurveTo(940, 790, 750, 770, 540, 770);
    c.bezierCurveTo(330, 770, 140, 790, -20, 836);
    c.closePath();
    c.clip();
    drawTree(c);
    c.restore();

    drawSnowDrift(c);

    /* Recipient, top-left and highlighted */
    const toName = state.to.trim() || 'Friend';
    drawToBlock(c, toName);

    /* Script heading */
    c.save();
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillStyle = COLORS.cream;
    c.shadowColor = 'rgba(230,200,119,0.45)';
    c.shadowBlur = 20;
    c.shadowOffsetY = 2;
    fitSingleLine(c, 'Merry Christmas', {
      weight: 400,
      style: '',
      family: FONT_SCRIPT,
      maxWidth: 840,
      start: 120,
      min: 78
    });
    c.fillText('Merry Christmas', 540, 984);
    c.restore();

    /* Greeting */
    c.save();
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillStyle = COLORS.creamSoft;
    c.font = fontString(500, 'italic', 31, FONT_DISPLAY);
    const gLines = wrapText(c, state.greeting, 790);
    const gLineHeight = 43;
    const gTopCenter = 1064;
    gLines.forEach((line, i) => {
      c.fillText(line, 540, gTopCenter + i * gLineHeight);
    });
    c.restore();

    /* Sender, bottom-right */
    const fromName = state.from.trim();
    if (fromName) {
      drawFromBlock(c, fromName, 996);
    }

    /* Bottom ornament */
    c.save();
    c.strokeStyle = COLORS.gold;
    c.globalAlpha = 0.5;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(474, 1302);
    c.lineTo(520, 1302);
    c.moveTo(560, 1302);
    c.lineTo(606, 1302);
    c.stroke();
    c.restore();
    drawSparkle(c, 540, 1302, 9, COLORS.gold, 0.85);

    /* Attribution */
    c.save();
    c.textBaseline = 'middle';
    c.textAlign = 'right';
    c.fillStyle = 'rgba(243, 224, 168, 0.96)';
    c.shadowColor = 'rgba(0, 0, 0, 0.5)';
    c.shadowBlur = 6;
    c.shadowOffsetY = 2;
    c.font = fontString(600, '', 20, FONT_BODY);
    c.fillText('Created by Xiaomi MiMo V2.6', 996, 94);
    c.restore();

    c.restore();
  }

  /* ---------- Page state & UI ---------- */

  function populateGreetings() {
    GREETINGS.forEach((text) => {
      const opt = document.createElement('option');
      opt.value = text;
      opt.textContent = text;
      els.greeting.appendChild(opt);
    });
  }

  function readState() {
    return {
      to: els.to.value,
      from: els.from.value,
      greeting: els.greeting.value
    };
  }

  let drawQueued = false;
  function queueDraw() {
    if (drawQueued) return;
    drawQueued = true;
    requestAnimationFrame(() => {
      drawQueued = false;
      drawCard(ctx, readState());
    });
  }

  function slugify(value) {
    return String(value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40)
      .replace(/-+$/g, '');
  }

  function buildFilename(state) {
    return `christmas-card-to-${slugify(state.to) || 'friend'}.png`;
  }

  function downloadBlob() {
    return new Promise((resolve, reject) => {
      if (typeof ctx.canvas.toBlob === 'function') {
        ctx.canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Empty blob'))), 'image/png');
        return;
      }
      try {
        const parts = ctx.canvas.toDataURL('image/png').split(',');
        const bin = atob(parts[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        resolve(new Blob([bytes], { type: 'image/png' }));
      } catch (err) {
        reject(err);
      }
    });
  }

  async function handleDownload() {
    els.status.textContent = '';
    const state = readState();
    drawCard(ctx, state);
    const filename = buildFilename(state);
    try {
      const blob = await downloadBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      els.status.textContent = `Saved ${filename}`;
    } catch (err) {
      els.status.textContent = 'Could not generate the image. Please try again.';
    }
  }

  function ensureFonts() {
    if (!('fonts' in document) || typeof document.fonts.load !== 'function') {
      return Promise.resolve();
    }
    const loads = [
      document.fonts.load(`400 120px "Great Vibes"`),
      document.fonts.load(`700 72px "Playfair Display"`),
      document.fonts.load(`600 52px "Playfair Display"`),
      document.fonts.load(`italic 500 31px "Playfair Display"`),
      document.fonts.load(`600 23px "Inter"`),
      document.fonts.load(`600 20px "Inter"`)
    ].map((p) => p.catch(() => []));
    const timeout = new Promise((resolve) => setTimeout(resolve, 3000));
    const ready = Promise.all(loads)
      .then(() => document.fonts.ready)
      .catch(() => undefined);
    return Promise.race([ready, timeout]);
  }

  /* ---------- Personalisation panel (button above the preview) ---------- */

  function setEditing(on) {
    els.layout.classList.toggle('is-editing', on);
    els.formPanel.hidden = !on;
    els.toggleForm.setAttribute('aria-expanded', String(on));
    els.toggleFormLabel.textContent = on ? 'Hide personalisation' : 'Personalise your card';
    if (on) {
      els.to.focus({ preventScroll: true });
    }
  }

  /* ---------- Page snow ---------- */

  const snow = {
    ctx: els.pageSnow.getContext('2d'),
    flakes: [],
    w: 0,
    h: 0,
    raf: null,
    lastTime: 0,
    enabled: true,
    userToggled: false,
    reduceQuery: window.matchMedia('(prefers-reduced-motion: reduce)')
  };

  function seedFlakes() {
    const count = Math.max(36, Math.min(110, Math.round(snow.w / 14)));
    snow.flakes = Array.from({ length: count }, () => ({
      x: Math.random() * snow.w,
      y: Math.random() * snow.h,
      r: 0.8 + Math.random() * 2.4,
      speed: 16 + Math.random() * 38,
      drift: 8 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      freq: 0.4 + Math.random() * 0.9,
      alpha: 0.22 + Math.random() * 0.5
    }));
  }

  function resizePageSnow() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    snow.w = window.innerWidth;
    snow.h = window.innerHeight;
    els.pageSnow.width = Math.max(1, Math.round(snow.w * dpr));
    els.pageSnow.height = Math.max(1, Math.round(snow.h * dpr));
    snow.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedFlakes();
    drawFlakes(0, performance.now());
  }

  function drawFlakes(dt, now) {
    const c = snow.ctx;
    c.clearRect(0, 0, snow.w, snow.h);
    for (const f of snow.flakes) {
      if (dt > 0) {
        f.y += f.speed * dt;
        f.x += Math.sin((now / 1000) * f.freq + f.phase) * f.drift * dt;
        if (f.y - f.r * 2 > snow.h) {
          f.y = -f.r * 2;
          f.x = Math.random() * snow.w;
        }
        if (f.x < -12) f.x = snow.w + 12;
        else if (f.x > snow.w + 12) f.x = -12;
      }
      c.beginPath();
      c.fillStyle = `rgba(248,241,227,${f.alpha.toFixed(3)})`;
      c.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      c.fill();
    }
  }

  function snowTick(now) {
    if (!snow.enabled) {
      snow.raf = null;
      return;
    }
    const dt = Math.min(Math.max((now - snow.lastTime) / 1000, 0), 0.05);
    snow.lastTime = now;
    drawFlakes(dt, now);
    snow.raf = requestAnimationFrame(snowTick);
  }

  function startSnow() {
    if (snow.raf !== null) return;
    snow.lastTime = performance.now();
    snow.raf = requestAnimationFrame(snowTick);
  }

  function stopSnow() {
    if (snow.raf !== null) {
      cancelAnimationFrame(snow.raf);
      snow.raf = null;
    }
    drawFlakes(0, performance.now());
  }

  function setSnow(on) {
    snow.enabled = Boolean(on);
    els.snowToggle.setAttribute('aria-pressed', String(snow.enabled));
    if (snow.enabled) startSnow();
    else stopSnow();
  }

  /* ---------- Init ---------- */

  function init() {
    populateGreetings();
    els.greeting.value = GREETINGS[1];

    [els.to, els.from, els.greeting].forEach((el) => {
      el.addEventListener('input', () => {
        els.status.textContent = '';
        queueDraw();
      });
      el.addEventListener('change', queueDraw);
    });

    els.download.addEventListener('click', handleDownload);

    els.toggleForm.addEventListener('click', () => {
      setEditing(els.formPanel.hidden);
    });

    els.snowToggle.addEventListener('click', () => {
      snow.userToggled = true;
      setSnow(!snow.enabled);
    });

    snow.enabled = !snow.reduceQuery.matches;
    els.snowToggle.setAttribute('aria-pressed', String(snow.enabled));
    resizePageSnow();
    if (snow.enabled) startSnow();

    window.addEventListener('resize', resizePageSnow);

    const onReduceChange = (e) => {
      if (!snow.userToggled) setSnow(!e.matches);
    };
    if (typeof snow.reduceQuery.addEventListener === 'function') {
      snow.reduceQuery.addEventListener('change', onReduceChange);
    } else if (typeof snow.reduceQuery.addListener === 'function') {
      snow.reduceQuery.addListener(onReduceChange);
    }

    drawCard(ctx, readState());
    ensureFonts().then(queueDraw);
    if ('fonts' in document && document.fonts && document.fonts.addEventListener) {
      document.fonts.addEventListener('loadingdone', queueDraw);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
