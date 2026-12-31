import React, { useEffect, useRef } from 'react';
import { useTheme } from '@/contexts/ThemeContext.jsx';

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
 * so stars, twinkle, cosmic drift, and shooting stars never reset or jump when switching themes.
 * - Dark mode: visible across the entire page with subtle breathing cosmic nebulas.
 * - Light mode: visible seamlessly behind the Earth stage (pure black space without blue haze),
 *   while light sections below the hero cover it naturally.
 */
const SpaceBackdrop = ({ hidden = false }) => {
  const { isLight } = useTheme();
  const canvasRef = useRef(null);
  const isLightRef = useRef(isLight);

  useEffect(() => {
    isLightRef.current = isLight;
  }, [isLight]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const stars = buildStars(220);
    const coolGlow = createStarGlowSprite(200, 232, 255);
    const warmGlow = createStarGlowSprite(255, 240, 214);
    const shootingStars = [];
    let nextShootAt = performance.now() + 2200;
    let nebulaWeight = isLightRef.current ? 0 : 1;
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

      // Smoothly cross-fade nebula tint on theme switch without touching star continuity
      const targetNebula = isLightRef.current ? 0 : 1;
      nebulaWeight += (targetNebula - nebulaWeight) * 0.08;

      if (nebulaWeight > 0.005) {
        const neb1X = w * (0.68 + Math.sin(tSec * 0.07) * 0.05);
        const neb1Y = h * (0.26 + Math.cos(tSec * 0.06) * 0.04);
        const neb1R = Math.max(w, h) * 0.56;
        const g1 = ctx.createRadialGradient(neb1X, neb1Y, 10, neb1X, neb1Y, neb1R);
        g1.addColorStop(0, `rgba(6, 182, 212, ${(0.095 * nebulaWeight).toFixed(4)})`);
        g1.addColorStop(0.45, `rgba(14, 72, 148, ${(0.055 * nebulaWeight).toFixed(4)})`);
        g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, w, h);

        const neb2X = w * (0.18 + Math.cos(tSec * 0.055) * 0.05);
        const neb2Y = h * (0.76 + Math.sin(tSec * 0.05) * 0.04);
        const neb2R = Math.max(w, h) * 0.5;
        const g2 = ctx.createRadialGradient(neb2X, neb2Y, 10, neb2X, neb2Y, neb2R);
        g2.addColorStop(0, `rgba(30, 64, 175, ${(0.085 * nebulaWeight).toFixed(4)})`);
        g2.addColorStop(0.5, `rgba(15, 23, 62, ${(0.04 * nebulaWeight).toFixed(4)})`);
        g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, w, h);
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
