import React, { useEffect, useRef } from 'react';
import { useTheme } from '@/contexts/ThemeContext.jsx';

const TAU = Math.PI * 2;
const D2R = Math.PI / 180;

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

function buildStars(count = 220) {
  let s = 17;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const tints = ['255,255,255', '255,255,255', '207,232,255', '224,244,255', '255,241,218'];
  const list = [];
  for (let i = 0; i < count; i++) {
    const tier = i < 118 ? 0 : i < 194 ? 1 : 2;
    list.push({
      nx: rnd(),
      ny: rnd(),
      depth: tier,
      r: tier === 0 ? 0.45 + rnd() * 0.55 : tier === 1 ? 0.85 + rnd() * 0.72 : 1.35 + rnd() * 0.85,
      baseAlpha: tier === 0 ? 0.22 + rnd() * 0.25 : tier === 1 ? 0.4 + rnd() * 0.34 : 0.66 + rnd() * 0.32,
      speed: 0.7 + rnd() * 2.0,
      phase: rnd() * TAU,
      tint: tints[Math.floor(rnd() * tints.length)],
    });
  }
  return list;
}

const SpaceBackdrop = () => {
  const { isLight } = useTheme();
  const canvasRef = useRef(null);

  useEffect(() => {
    if (isLight) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const stars = buildStars(220);
    const shootingStars = [];
    let nextShootAt = performance.now() + 2400;
    let rafId = 0;
    let w = 1;
    let h = 1;
    let dpr = 1;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

      const tSec = reducedMotion ? 0 : now * 0.001;
      const scrollY = window.scrollY || 0;

      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const driftX = -tSec * (4.5 + st.depth * 10);
        const driftY = tSec * (1.1 + st.depth * 2.2) - scrollY * (0.04 + st.depth * 0.055);

        let sx = (st.nx * w + driftX) % w;
        if (sx < 0) sx += w;
        let sy = (st.ny * h + driftY) % h;
        if (sy < 0) sy += h;

        const twinkle = reducedMotion
          ? 0.85
          : 0.46 + 0.54 * (0.5 + 0.5 * Math.sin(tSec * st.speed * 1.35 + st.phase));
        const alpha = clamp(st.baseAlpha * twinkle, 0.1, 1);

        if (st.depth === 2) {
          const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, st.r * 4.6);
          halo.addColorStop(0, `rgba(${st.tint},${(alpha * 0.62).toFixed(3)})`);
          halo.addColorStop(1, `rgba(${st.tint},0)`);
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(sx, sy, st.r * 4.6, 0, TAU);
          ctx.fill();

          if (!reducedMotion && twinkle > 0.7) {
            const glint = st.r * 3.8 * ((twinkle - 0.7) / 0.3);
            ctx.strokeStyle = `rgba(${st.tint},${(alpha * 0.72).toFixed(3)})`;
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

      if (!reducedMotion) {
        if (now >= nextShootAt) {
          nextShootAt = now + 3200 + Math.random() * 3400;
          const startX = w * (0.1 + Math.random() * 0.75);
          const startY = h * (0.05 + Math.random() * 0.45);
          const angle = (20 + Math.random() * 24) * D2R;
          const speed = 540 + Math.random() * 220;
          shootingStars.push({
            x: startX,
            y: startY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            born: now,
            life: 720,
            len: 85 + Math.random() * 45,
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
          grad.addColorStop(0.5, `rgba(180, 228, 255, ${(fade * 0.48).toFixed(3)})`);
          grad.addColorStop(1, `rgba(255, 255, 255, ${(fade * 0.95).toFixed(3)})`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(px, py);
          ctx.stroke();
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
    if (reducedMotion) {
      drawFrame(performance.now());
    } else {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isLight]);

  if (isLight) return null;

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#000000]"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[radial-gradient(82%_68%_at_65%_22%,rgba(6,182,212,0.11),transparent_62%),radial-gradient(70%_62%_at_16%_78%,rgba(14,72,148,0.10),transparent_64%)]" />
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};

export default SpaceBackdrop;
