import React, { useEffect, useRef } from 'react';

const TAU = Math.PI * 2;
const D2R = Math.PI / 180;

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

function createStarGlowSprite(r, g, b) {
  const size = 32;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.95)`);
  grad.addColorStop(0.28, `rgba(${r},${g},${b},0.48)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** Pre-renders an ultra-distant, faint spiral galaxy sprite (drawn once on mount). */
function createGalaxySprite(coreRgb, armRgb) {
  const size = 112;
  const half = size / 2;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Soft elliptical galactic halo
  const halo = ctx.createRadialGradient(half, half, 1, half, half, half * 0.88);
  halo.addColorStop(0, `rgba(${coreRgb}, 0.72)`);
  halo.addColorStop(0.22, `rgba(${coreRgb}, 0.3)`);
  halo.addColorStop(0.55, `rgba(${armRgb}, 0.12)`);
  halo.addColorStop(1, `rgba(${armRgb}, 0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Two delicate logarithmic spiral arms made of soft starlight dust
  let seed = 41;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let arm = 0; arm < 2; arm++) {
    const baseAng = arm * Math.PI;
    for (let i = 0; i < 65; i++) {
      const f = i / 65;
      const theta = baseAng + f * 3.1 + (rnd() - 0.5) * 0.38;
      const rad = 3 + f * (half * 0.76) + (rnd() - 0.5) * (4 + f * 6);
      const px = half + Math.cos(theta) * rad;
      const py = half + Math.sin(theta) * rad;
      const r = 0.55 + (1 - f) * 1.15 + rnd() * 0.5;
      const a = (1 - f) * 0.38 * (0.5 + rnd() * 0.5);
      ctx.fillStyle = f < 0.25 ? `rgba(${coreRgb}, ${a.toFixed(3)})` : `rgba(${armRgb}, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, TAU);
      ctx.fill();
    }
  }
  return c;
}

const CONSTELLATION_PATTERNS = [
  {
    // Cassiopeia (W) — high center-left sky (well above welcome copy)
    anchor: { nx: 0.43, ny: 0.13 },
    mobileAnchor: { nx: 0.22, ny: 0.16 },
    scale: 62,
    nodes: [
      [-0.95, -0.18],
      [-0.45, 0.28],
      [0.02, -0.05],
      [0.48, 0.32],
      [0.95, -0.22],
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  {
    // Lyra — upper-right sky
    anchor: { nx: 0.86, ny: 0.17 },
    mobileAnchor: { nx: 0.78, ny: 0.17 },
    scale: 54,
    nodes: [
      [-0.45, -0.72],
      [-0.12, -0.12],
      [0.48, -0.02],
      [0.34, 0.65],
      [-0.25, 0.56],
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]],
  },
  {
    // Crux (Southern Cross) — lower-right sky
    anchor: { nx: 0.88, ny: 0.83 },
    mobileAnchor: { nx: 0.8, ny: 0.26 },
    scale: 52,
    nodes: [
      [0.04, -0.82],
      [-0.58, -0.08],
      [0.54, 0.06],
      [-0.06, 0.85],
    ],
    edges: [[0, 3], [1, 2]],
  },
  {
    // Orion-inspired triad — upper-middle-right sky
    anchor: { nx: 0.78, ny: 0.13 },
    mobileAnchor: { nx: 0.52, ny: 0.14 },
    scale: 58,
    nodes: [
      [-0.78, -0.45],
      [0.65, -0.52],
      [-0.22, 0.06],
      [0.02, 0.0],
      [0.26, -0.06],
      [-0.55, 0.62],
      [0.58, 0.54],
    ],
    edges: [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]],
  },
];

const FLARE_SPOTS = [
  { nx: 0.45, ny: 0.11 },
  { nx: 0.84, ny: 0.14 },
  { nx: 0.92, ny: 0.36 },
  { nx: 0.89, ny: 0.82 },
  { nx: 0.48, ny: 0.9 },
];

function buildStars(count = 220) {
  let s = 17;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const tints = ['255,255,255', '255,255,255', '207,232,255', '186,230,253', '255,241,218'];
  const list = [];
  for (let i = 0; i < count; i++) {
    const tier = i < 118 ? 0 : i < 192 ? 1 : 2;
    const tintIdx = Math.floor(rnd() * tints.length);
    list.push({
      nx: rnd(),
      ny: rnd(),
      depth: tier,
      r: tier === 0 ? 0.45 + rnd() * 0.55 : tier === 1 ? 0.85 + rnd() * 0.72 : 1.35 + rnd() * 0.85,
      baseAlpha: tier === 0 ? 0.24 + rnd() * 0.26 : tier === 1 ? 0.42 + rnd() * 0.34 : 0.68 + rnd() * 0.3,
      speed: 0.75 + rnd() * 2.1,
      phase: rnd() * TAU,
      tintIdx,
      tint: tints[tintIdx],
    });
  }
  return list;
}

/**
 * Single continuous deep-space canvas kept mounted across Dark and Light theme toggles
 * so stars, twinkle, cosmic nebulas, drift, and shooting stars look 100% identical
 * and never reset or shift lighting when switching themes.
 */
const SpaceBackdrop = ({ hidden = false }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const stars = buildStars(220);
    const coolGlow = createStarGlowSprite(200, 232, 255);
    const warmGlow = createStarGlowSprite(255, 240, 214);
    const galaxyWarm = createGalaxySprite('255,240,214', '148,197,255');
    const galaxyCool = createGalaxySprite('210,235,255', '129,140,248');
    const shootingStars = [];
    let nextShootAt = performance.now() + 2200;
    let activeConstellation = null;
    let constellationIdx = 0;
    let nextConstellationAt = performance.now() + 6500;
    let activeFlare = null;
    let flareIdx = 0;
    let nextFlareAt = performance.now() + 14000;
    let rafId = 0;
    let w = 1;
    let h = 1;
    let dpr = 1;

    const resize = () => {
      w = Math.max(1, window.innerWidth);
      h = Math.max(1, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };

    const drawFrame = (now) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const tSec = now * 0.001;
      const scrollY = window.scrollY || 0;

      // Breathing cosmic nebulas — unified across Light & Dark modes so switching themes never alters space lighting
      const neb1X = w * (0.68 + Math.sin(tSec * 0.07) * 0.05);
      const neb1Y = h * (0.26 + Math.cos(tSec * 0.06) * 0.04);
      const neb1R = Math.max(w, h) * 0.56;
      const g1 = ctx.createRadialGradient(neb1X, neb1Y, 10, neb1X, neb1Y, neb1R);
      g1.addColorStop(0, 'rgba(6, 182, 212, 0.095)');
      g1.addColorStop(0.45, 'rgba(14, 72, 148, 0.055)');
      g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, h);

      const neb2X = w * (0.18 + Math.cos(tSec * 0.055) * 0.05);
      const neb2Y = h * (0.76 + Math.sin(tSec * 0.05) * 0.04);
      const neb2R = Math.max(w, h) * 0.5;
      const g2 = ctx.createRadialGradient(neb2X, neb2Y, 10, neb2X, neb2Y, neb2R);
      g2.addColorStop(0, 'rgba(30, 64, 175, 0.085)');
      g2.addColorStop(0.5, 'rgba(15, 23, 62, 0.04)');
      g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, w, h);

      // 2 ultra-distant faint spiral galaxies strictly outside the left hero welcome-text safe zone
      const isDesktopView = w >= 980;
      const distantGalaxies = isDesktopView
        ? [
            { sprite: galaxyWarm, nx: 0.9, ny: 0.16, r: 44, tiltY: 0.42, rot: -0.45 + tSec * 0.005, a: 0.21 },
            { sprite: galaxyCool, nx: 0.43, ny: 0.91, r: 34, tiltY: 0.36, rot: 0.38 - tSec * 0.004, a: 0.16 },
          ]
        : [
            { sprite: galaxyWarm, nx: 0.85, ny: 0.15, r: 30, tiltY: 0.42, rot: -0.4 + tSec * 0.005, a: 0.18 },
          ];
      for (const gx of distantGalaxies) {
        const px = gx.nx * w;
        const py = ((gx.ny * h - scrollY * 0.025) % h + h) % h;
        ctx.save();
        ctx.globalAlpha = gx.a;
        ctx.translate(px, py);
        ctx.rotate(gx.rot);
        ctx.scale(1, gx.tiltY);
        ctx.drawImage(gx.sprite, -gx.r, -gx.r, gx.r * 2, gx.r * 2);
        ctx.restore();
      }

      // 3-layer drifting & twinkling deep-space starfield with smooth scroll parallax
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const driftX = -tSec * (5 + st.depth * 11);
        const driftY = tSec * (1.2 + st.depth * 2.4) - scrollY * (0.04 + st.depth * 0.055);

        let sx = (st.nx * w + driftX) % w;
        if (sx < 0) sx += w;
        let sy = (st.ny * h + driftY) % h;
        if (sy < 0) sy += h;

        const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(tSec * st.speed * 1.35 + st.phase));
        const alpha = clamp(st.baseAlpha * twinkle, 0.12, 1);

        if (st.depth === 2) {
          const haloR = st.r * 5.0;
          const sprite = st.tintIdx === 4 ? warmGlow : coolGlow;
          ctx.globalAlpha = alpha * 0.72;
          ctx.drawImage(sprite, sx - haloR, sy - haloR, haloR * 2, haloR * 2);
          ctx.globalAlpha = 1;

          if (twinkle > 0.68) {
            const glint = st.r * 4.0 * ((twinkle - 0.68) / 0.32);
            ctx.strokeStyle = `rgba(${st.tint},${(alpha * 0.76).toFixed(3)})`;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(sx - glint, sy);
            ctx.lineTo(sx + glint, sy);
            ctx.moveTo(sx, sy - glint);
            ctx.lineTo(sx, sy + glint);
            ctx.stroke();
          }
        }

        ctx.fillStyle = `rgba(${st.tint},${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r, 0, TAU);
        ctx.fill();
      }

      // Periodic graceful shooting stars
      if (now >= nextShootAt) {
        nextShootAt = now + 2600 + Math.random() * 2800;
        const startX = w * (0.14 + Math.random() * 0.72);
        const startY = h * (0.05 + Math.random() * 0.48);
        const angle = (20 + Math.random() * 24) * D2R;
        const speed = 560 + Math.random() * 240;
        shootingStars.push({
          x: startX,
          y: startY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          born: now,
          life: 760,
          len: 90 + Math.random() * 50,
        });
      }

      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const sh = shootingStars[i];
        const age = now - sh.born;
        if (age >= sh.life) {
          shootingStars.splice(i, 1);
          continue;
        }
        const prog = age / sh.life;
        const fade = prog < 0.2 ? prog / 0.2 : 1 - (prog - 0.2) / 0.8;
        const px = sh.x + sh.vx * (age * 0.001);
        const py = sh.y + sh.vy * (age * 0.001);
        const mag = Math.hypot(sh.vx, sh.vy) || 1;
        const tx = px - (sh.vx / mag) * sh.len;
        const ty = py - (sh.vy / mag) * sh.len;

        const grad = ctx.createLinearGradient(tx, ty, px, py);
        grad.addColorStop(0, 'rgba(34, 211, 238, 0)');
        grad.addColorStop(0.5, `rgba(180, 228, 255, ${(fade * 0.52).toFixed(3)})`);
        grad.addColorStop(1, `rgba(255, 255, 255, ${(fade * 0.98).toFixed(3)})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(px, py);
        ctx.stroke();
      }

      // Ephemeral constellation whisper (1 at a time, ~2.8s every ~18-22s, strictly outside welcome text zone)
      if (!activeConstellation && now >= nextConstellationAt) {
        const pattern = CONSTELLATION_PATTERNS[constellationIdx % CONSTELLATION_PATTERNS.length];
        constellationIdx++;
        activeConstellation = { pattern, born: now, life: 2900 };
        nextConstellationAt = now + 18500 + Math.random() * 4500;
      }

      if (activeConstellation) {
        const age = now - activeConstellation.born;
        if (age >= activeConstellation.life) {
          activeConstellation = null;
        } else {
          const p = age / activeConstellation.life;
          const env = p < 0.25 ? p / 0.25 : p > 0.7 ? (1 - p) / 0.3 : 1;
          const traceProg = clamp(p / 0.42, 0, 1);
          const pat = activeConstellation.pattern;
          const anc = isDesktopView ? pat.anchor : pat.mobileAnchor;
          const scale = isDesktopView ? pat.scale : pat.scale * 0.68;
          const ox = anc.nx * w;
          const oy = anc.ny * h - scrollY * 0.03;

          const pts = pat.nodes.map(([dx, dy]) => [ox + dx * scale, oy + dy * scale]);
          const totalEdges = pat.edges.length;

          ctx.save();
          ctx.lineCap = 'round';
          // Fine silver-blue constellation lines tracing edge-by-edge
          for (let ei = 0; ei < totalEdges; ei++) {
            const segProg = clamp(traceProg * totalEdges - ei, 0, 1);
            if (segProg <= 0) continue;
            const [aIdx, bIdx] = pat.edges[ei];
            const [x0, y0] = pts[aIdx];
            const [x1, y1] = pts[bIdx];
            const ex = x0 + (x1 - x0) * segProg;
            const ey = y0 + (y1 - y0) * segProg;
            ctx.strokeStyle = `rgba(158, 218, 255, ${(env * 0.32).toFixed(3)})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(ex, ey);
            ctx.stroke();
          }

          // Luminous star nodes of the constellation
          for (let ni = 0; ni < pts.length; ni++) {
            const [nx, ny] = pts[ni];
            const nodeAlpha = env * 0.85;
            const glowR = 8.5;
            ctx.globalAlpha = nodeAlpha * 0.65;
            ctx.drawImage(coolGlow, nx - glowR, ny - glowR, glowR * 2, glowR * 2);
            ctx.globalAlpha = 1;
            ctx.fillStyle = `rgba(232, 246, 255, ${nodeAlpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(nx, ny, 1.55, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Occasional distant star micro-flare (~1.5s every ~28-34s, strictly outside welcome text zone)
      if (!activeFlare && now >= nextFlareAt) {
        const spot = FLARE_SPOTS[flareIdx % FLARE_SPOTS.length];
        flareIdx++;
        activeFlare = { spot, born: now, life: 1550 };
        nextFlareAt = now + 28000 + Math.random() * 7000;
      }

      if (activeFlare) {
        const age = now - activeFlare.born;
        if (age >= activeFlare.life) {
          activeFlare = null;
        } else {
          const p = age / activeFlare.life;
          const pulse = Math.sin(p * Math.PI);
          const fx = (isDesktopView ? activeFlare.spot.nx : Math.max(0.18, activeFlare.spot.nx)) * w;
          const fy = (isDesktopView ? activeFlare.spot.ny : Math.min(0.28, activeFlare.spot.ny)) * h - scrollY * 0.03;
          const arm = 12 * pulse;
          const glowR = 14 * pulse;

          ctx.save();
          ctx.globalAlpha = pulse * 0.72;
          ctx.drawImage(coolGlow, fx - glowR, fy - glowR, glowR * 2, glowR * 2);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = `rgba(224, 246, 255, ${(pulse * 0.85).toFixed(3)})`;
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.moveTo(fx - arm, fy);
          ctx.lineTo(fx + arm, fy);
          ctx.moveTo(fx, fy - arm);
          ctx.lineTo(fx, fy + arm);
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    const tick = (now) => {
      if (!document.hidden) {
        drawFrame(now);
      }
      rafId = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      className={
        hidden
          ? 'hidden'
          : 'fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#000000]'
      }
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};

export default SpaceBackdrop;
