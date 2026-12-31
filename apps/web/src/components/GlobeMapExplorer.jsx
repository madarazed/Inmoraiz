import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Plus,
  Minus,
  Globe,
  Crosshair,
  X,
  Bed,
  Bath,
  Maximize,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowDown,
  ArrowRight,
  ExternalLink,
  Home,
  KeyRound,
  Handshake,
} from 'lucide-react';
import WhatsAppIcon from '@/components/WhatsAppIcon.jsx';
import { GEO_RAW, BARRIOS_IBAGUE, IBAGUE_CENTER } from '@/data/geoData.js';
import {
  D2R,
  TAU,
  clamp,
  lerp,
  smooth,
  easeInOut,
  easeOut,
  reducedMotion,
  isDesktop,
  lonToX,
  latToY,
  xToLon,
  yToLat,
  decodeLayer,
  makeGraticule,
  layerBBox,
  pointInLayer,
  flightPath,
  resolvePropertyCoords,
  formatShortPrice,
  formatFullPrice,
} from '@/lib/geoUtils.js';
import { getPropertyImages } from '@/lib/pocketbaseClient.js';
import { buildWhatsAppLink } from '@/lib/paymentsConfig.js';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { useTheme } from '@/contexts/ThemeContext.jsx';
import { Button } from '@/components/ui/button';
import './GlobeMapExplorer.css';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=600&h=400&fit=crop';

// OpenStreetMap + Esri World Imagery (both reliable, CORS-enabled, and full detail over Ibagué)
const TILE_PROVIDERS = [
  {
    id: 'street',
    name: 'OpenStreetMap',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    subdomains: '',
    maxZoom: 19,
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
  },
  {
    id: 'satellite',
    name: 'Esri World Imagery',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    subdomains: '',
    maxZoom: 18,
    attribution:
      '© <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> · Earthstar Geographics',
  },
];

const MAP_CFG = {
  maxZoom: 18.5,
  switchZoom: 4.8,
  cityMaxZoom: 13.6,
  propertyZoom: 15.8,
  showPropertiesFrom: 9.2,
  intro: { lon: -55, lat: 14 },
};

function getPropertyImage(property) {
  const imgs = getPropertyImages(property, { thumb: '400x300' });
  if (imgs.length > 0) {
    return imgs[0];
  }
  return property?._photoUrl || FALLBACK_IMAGE;
}

/**
 * Progressively loads Esri World Imagery satellite tiles into an offscreen Mercator canvas:
 * - Level Z=2 (1024x1024, 16 tiles) renders almost immediately.
 * - Level Z=3 (2048x2048, 64 tiles) upgrades Earth sharpness 4x in the background.
 */
function loadSatelliteEarthTexture(onReady) {
  const loadZoom = (Z, onDone) => {
    const N = 1 << Z;
    const canvas = document.createElement('canvas');
    canvas.width = N * 256;
    canvas.height = N * 256;
    const ctx = canvas.getContext('2d');
    let loaded = 0;
    let failed = 0;

    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          ctx.drawImage(img, x * 256, y * 256, 256, 256);
          loaded++;
          if (loaded + failed === N * N && loaded > 0) {
            try {
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              onDone(imgData, Z);
            } catch {
              // CORS blocked pixel readback; fallback shading remains active
            }
          }
        };
        img.onerror = () => {
          failed++;
        };
        img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${Z}/${y}/${x}`;
      }
    }
  };

  loadZoom(2, (imgData) => {
    onReady(imgData, 2);
    // Upgrade silently to 2048x2048 2K texture once fast base texture is visible
    loadZoom(3, (hdData) => {
      onReady(hdData, 3);
    });
  });
}

/**
 * Generates a tileable atmospheric cloud density map (Uint8Array 0..255)
 * using periodic multi-octave value noise + latitude trade-wind shear.
 */
function createCloudTexture(w = 512, h = 256) {
  const out = new Uint8Array(w * h);
  const hash = (ix, iy, periodX) => {
    const wx = ((ix % periodX) + periodX) % periodX;
    const n = Math.sin(wx * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };
  const smoothNoise = (u, v, freqX, freqY) => {
    const x = u * freqX;
    const y = v * freqY;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy, freqX);
    const b = hash(ix + 1, iy, freqX);
    const c = hash(ix, iy + 1, freqX);
    const d = hash(ix + 1, iy + 1, freqX);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };

  for (let py = 0; py < h; py++) {
    const v = py / h;
    // Slightly favor mid-latitude storm belts and ITCZ equatorial cloud band
    const latWeight = 0.85 + 0.18 * Math.cos((v - 0.5) * Math.PI * 3.2);
    for (let px = 0; px < w; px++) {
      const u = px / w;
      const warp = smoothNoise(u, v, 6, 3) * 0.08;
      const n1 = smoothNoise((u + warp) % 1, v, 8, 4);
      const n2 = smoothNoise((u + warp * 1.4) % 1, v, 16, 8);
      const n3 = smoothNoise(u, v, 32, 16);
      const n4 = smoothNoise(u, v, 64, 32);
      const fbm = (n1 * 0.48 + n2 * 0.28 + n3 * 0.16 + n4 * 0.08) * latWeight;
      // Threshold to wispy cloud formations leaving oceans & continents crisp
      const density = clamp((fbm - 0.53) / 0.34, 0, 1);
      out[py * w + px] = Math.round(density * density * 255);
    }
  }
  return { width: w, height: h, data: out };
}

/**
 * Generates a horizontally tileable procedural fBm aurora curtain texture
 * composed of fine silky vertical solar-wind striations, soft smoky clouds,
 * and an organic billowing upper silhouette (zero hard edges or spiky tips).
 * - 'emerald': primary Oxygen emission (bright emerald-lime base -> cyan -> violet tip)
 * - 'violet': high-altitude Nitrogen/Oxygen emission (cyan -> royal purple/violet -> subtle magenta crest)
 */
function createAuroraTexture(w = 320, h = 160, variant = 'emerald') {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const isViolet = variant === 'violet';
  const pShift = isViolet ? 1.85 : 0;

  for (let px = 0; px < w; px++) {
    const ang = (px / w) * TAU;

    // Macro organic curtain clusters with natural dark misty gaps
    const m1 = 0.5 + 0.5 * Math.sin(ang * 2 + 0.45 + pShift);
    const m2 = 0.5 + 0.5 * Math.cos(ang * 3 - 0.85 - pShift * 0.7);
    const m3 = 0.5 + 0.5 * Math.sin(ang * 5 + 1.9 + pShift * 1.3);
    const macro = Math.pow(clamp(m1 * 0.46 + m2 * 0.34 + m3 * 0.28, 0, 1), isViolet ? 1.45 : 1.3);

    // Fine vertical silk filaments (layered high-frequency harmonics)
    const f1 = 0.5 + 0.5 * Math.sin(ang * 13 + 0.7 + pShift);
    const f2 = 0.5 + 0.5 * Math.sin(ang * 23 - 1.4 - pShift);
    const f3 = 0.5 + 0.5 * Math.sin(ang * 37 + 2.3 + pShift * 0.6);
    const f4 = 0.5 + 0.5 * Math.sin(ang * 59 - 0.5);
    const filaments = 0.3 + 0.7 * Math.pow(f1 * 0.36 + f2 * 0.28 + f3 * 0.22 + f4 * 0.14, 1.15);

    // Billowing upper edge & gentle undulating lower ribbon edge
    const colTop = clamp(
      (isViolet ? 0.62 : 0.58) +
        0.2 * Math.sin(ang * 3 + 0.3 + pShift) +
        0.13 * Math.cos(ang * 7 - 1.1 - pShift) +
        0.08 * Math.sin(ang * 11 + 2.0),
      0.4,
      0.99
    );
    const colBase = clamp(
      (isViolet ? 0.1 : 0.04) + 0.05 * Math.sin(ang * 4 - 0.6 + pShift) + 0.03 * Math.cos(ang * 9 + 1.2),
      0.02,
      0.22
    );
    const colSpan = Math.max(0.25, colTop - colBase);

    for (let py = 0; py < h; py++) {
      // v = 0 at bottom (near Earth), v = 1 at top (high thermosphere)
      const v = 1 - py / (h - 1);
      const nv = (v - colBase) / colSpan;
      if (nv <= 0 || nv >= 1) continue;

      // Soft feathered base fade-in -> bright core -> long silky upper decay
      const baseFade = smooth(0, isViolet ? 0.24 : 0.16, nv);
      const topDecay = Math.pow(1 - nv, isViolet ? 1.55 : 1.65);
      const verticalShimmer = 0.84 + 0.16 * Math.sin(ang * 19 + nv * 5.2 + pShift);

      const density = (macro * 0.34 + macro * filaments * 0.9) * baseFade * topDecay * verticalShimmer;
      const alpha = clamp(density * (isViolet ? 1.05 : 1.22), 0, 1);
      if (alpha <= 0.004) continue;

      let r;
      let g;
      let b;
      if (isViolet) {
        // High-altitude aurora palette: cyan-teal base -> royal purple/violet -> subtle aurora magenta peak
        if (nv < 0.32) {
          const k = nv / 0.32;
          r = lerp(46, 134, k);
          g = lerp(220, 112, k);
          b = lerp(236, 248, k);
        } else if (nv < 0.7) {
          const k = (nv - 0.32) / 0.38;
          r = lerp(134, 198, k);
          g = lerp(112, 92, k);
          b = lerp(248, 246, k);
        } else {
          const k = (nv - 0.7) / 0.3;
          r = lerp(198, 236, k);
          g = lerp(92, 116, k);
          b = lerp(246, 232, k);
        }
      } else {
        // Primary Oxygen aurora palette: bright mint-emerald base -> vivid green -> cyan -> violet tip
        if (nv < 0.26) {
          const k = nv / 0.26;
          r = lerp(172, 68, k);
          g = lerp(255, 248, k);
          b = lerp(206, 152, k);
        } else if (nv < 0.62) {
          const k = (nv - 0.26) / 0.36;
          r = lerp(68, 42, k);
          g = lerp(248, 214, k);
          b = lerp(152, 234, k);
        } else {
          const k = (nv - 0.62) / 0.38;
          r = lerp(42, 162, k);
          g = lerp(214, 108, k);
          b = lerp(234, 248, k);
        }
      }

      const idx = (py * w + px) * 4;
      d[idx] = Math.round(r);
      d[idx + 1] = Math.round(g);
      d[idx + 2] = Math.round(b);
      d[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  return c;
}

class GlobeEngine {
  constructor({ stage, surface, stars, canvas, overlayCanvas, tilePane, markerPane, geo, callbacks }) {
    this.stage = stage;
    this.surface = surface;
    this.stars = stars;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.overlayCanvas = overlayCanvas;
    this.octx = overlayCanvas.getContext('2d');
    this.tilePane = tilePane;
    this.markerPane = markerPane;
    this.geo = geo;
    this.cb = callbacks;

    this.view = { lon: MAP_CFG.intro.lon, lat: MAP_CFG.intro.lat, zoom: 2 };
    this.W = 0;
    this.H = 0;
    this.dpr = 1;
    this.minZoom = 1.5;
    this.flat = false;
    this.props = [];
    this.selectedId = null;
    this.markers = new Map();
    this.clusterPool = [];
    this.tiles = new Map();
    this.provider = 0;
    this.tileOk = 0;
    this.tileErr = 0;
    this.tilesFailed = false;
    this.pointers = new Map();
    this.anim = null;
    this.inertia = null;
    this.idleSpin = true;
    this.idleRaf = 0;
    this.starRaf = 0;
    this.starsVisible = true;
    this.starList = [];
    this.shootingStars = [];
    this.nextShootAt = performance.now() + 2600;
    this.moonEpoch = performance.now();
    this.auroraEpoch = performance.now() - 2500;
    this.prevStarZoom = this.view.zoom;
    this.starWarp = 0;
    this.frame = 0;
    this.destroyed = false;
    this.cleanupFns = [];

    // Offscreen 3D satellite sphere buffer (dynamically sized for HiDPI sharpness)
    this.earthTexture = null;
    this.earthTextureZoom = 0;
    this.cloudTexture = createCloudTexture(512, 256);
    this.auroraTexture = createAuroraTexture(320, 160, 'emerald');
    this.auroraTextureViolet = createAuroraTexture(320, 160, 'violet');
    this.emblemImg = new Image();
    this.emblemImg.src = '/inmoraiz-emblem.png';
    this.cloudDrift = 0.08;
    this.sphereSize = 0;
    this.sphereCanvas = document.createElement('canvas');
    this.sphereCtx = this.sphereCanvas.getContext('2d');
    this.sphereImage = null;
    this.sphereGeom = null;
    this.lastSphereKey = '';
    this.ensureSphereSize(isDesktop() ? 400 : 320);

    this.initStarfield();
    this.cityMarker = this.makeCityMarker();
    this.bindEvents();
    this.resize();

    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        ([entry]) => {
          this.starsVisible = Boolean(entry?.isIntersecting);
          if (this.starsVisible && !this.flat) {
            this.startStarsLoop();
          }
        },
        { threshold: 0.05 }
      );
      io.observe(this.stage);
      this.cleanupFns.push(() => io.disconnect());
    }

    loadSatelliteEarthTexture((imgData, zoomLevel) => {
      if (this.destroyed) return;
      if (zoomLevel >= this.earthTextureZoom) {
        this.earthTexture = imgData;
        this.earthTextureZoom = zoomLevel;
        this.lastSphereKey = '';
        this.requestRender();
      }
    });

    if (this.idleSpin) {
      this.startIdleSpin();
    }
    this.startStarsLoop();
  }

  ensureSphereSize(targetSize) {
    const S = clamp(Math.round(targetSize), 300, 440);
    if (S === this.sphereSize && this.sphereGeom) return;
    this.sphereSize = S;
    this.sphereCanvas.width = S;
    this.sphereCanvas.height = S;
    this.sphereImage = this.sphereCtx.createImageData(S, S);

    const half = S / 2;
    const total = S * S;
    const inside = new Uint8Array(total);
    const nxSc = new Float32Array(total);
    const nySc = new Float32Array(total);
    const ccArr = new Float32Array(total);
    const lightArr = new Float32Array(total);
    const specArr = new Float32Array(total);
    const limbArr = new Float32Array(total);
    const twilightArr = new Float32Array(total);

    // Directional solar key light (upper-left) & Blinn-Phong half vector for ocean glint
    const lx = -0.48;
    const ly = -0.34;
    const lz = 0.81;
    const hLen = Math.hypot(lx, ly, lz + 1) || 1;
    const hx = lx / hLen;
    const hy = ly / hLen;
    const hz = (lz + 1) / hLen;

    for (let py = 0; py < S; py++) {
      const ny = -(py - half + 0.5) / half;
      const ny2 = ny * ny;
      for (let px = 0; px < S; px++) {
        const idx = py * S + px;
        const nx = (px - half + 0.5) / half;
        const r2 = nx * nx + ny2;
        if (r2 > 1) {
          inside[idx] = 0;
          continue;
        }
        inside[idx] = 1;
        const nz = Math.sqrt(1 - r2);
        const rho = Math.sqrt(r2);

        if (rho < 1e-6) {
          nxSc[idx] = 0;
          nySc[idx] = 0;
          ccArr[idx] = 1;
        } else {
          const c = Math.asin(rho);
          const scOverRho = Math.sin(c) / rho;
          nxSc[idx] = nx * scOverRho;
          nySc[idx] = ny * scOverRho;
          ccArr[idx] = Math.cos(c);
        }

        const ndotl = nx * lx - ny * ly + nz * lz;
        const sun = Math.max(0, ndotl);
        // Deep realistic night shadow + smooth terminator curve
        lightArr[idx] = 0.16 + 0.96 * Math.pow(sun, 0.82);

        // Specular glint on oceans (facing sun half-vector)
        const ndoth = Math.max(0, nx * hx - ny * hy + nz * hz);
        specArr[idx] = Math.pow(ndoth, 34) * 0.45;

        // Atmospheric Fresnel limb scattering (stronger toward horizon edge)
        limbArr[idx] = Math.pow(1 - nz, 2.25) * (0.45 + 0.65 * sun);

        // Soft warm golden-blue twilight band right along the day/night terminator
        const term = Math.exp(-Math.pow((ndotl - 0.04) * 5.5, 2));
        twilightArr[idx] = term * 0.16;
      }
    }

    this.sphereGeom = {
      inside,
      nxSc,
      nySc,
      cc: ccArr,
      light: lightArr,
      spec: specArr,
      limb: limbArr,
      twilight: twilightArr,
    };
    this.lastSphereKey = '';
  }

  startIdleSpin() {
    let last = performance.now();
    const spin = (now) => {
      if (this.destroyed || !this.idleSpin || this.flat) return;
      const dt = Math.min(now - last, 60);
      last = now;
      if (!this.anim && !this.inertia && this.pointers.size === 0) {
        this.view.lon = ((this.view.lon + dt * 0.0045 + 540) % 360) - 180;
        this.cloudDrift = (this.cloudDrift + dt * 0.0000045) % 1;
        this.render();
      }
      this.idleRaf = requestAnimationFrame(spin);
    };
    this.idleRaf = requestAnimationFrame(spin);
  }

  stopIdleSpin() {
    this.idleSpin = false;
    if (this.idleRaf) {
      cancelAnimationFrame(this.idleRaf);
      this.idleRaf = 0;
    }
  }

  destroy() {
    this.destroyed = true;
    this.stopIdleSpin();
    this.stopStarsLoop();
    this.cancelAnim();
    if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
    this.clearTiles();
    this.markers.forEach((el) => el.remove());
    this.markers.clear();
    this.clusterPool.forEach((el) => el.remove());
    this.clusterPool = [];
    this.cityMarker.remove();
    this.cleanupFns.forEach((fn) => fn());
    this.cleanupFns = [];
  }

  resize() {
    if (this.destroyed) return;
    this.W = Math.max(1, this.stage.clientWidth);
    this.H = Math.max(1, this.stage.clientHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.overlayCanvas.width = Math.round(this.W * this.dpr);
    this.overlayCanvas.height = Math.round(this.H * this.dpr);
    const fit = isDesktop()
      ? Math.min(this.W * 0.255, this.H * 0.345)
      : Math.min(this.W * 0.41, this.H * 0.24);
    this.minZoom = Math.log2((fit * TAU) / 256);
    this.view.zoom = clamp(this.view.zoom, this.minZoom, MAP_CFG.maxZoom);
    this.ensureSphereSize(Math.min(this.W, this.H) * (isDesktop() ? 0.62 : 0.8) * this.dpr);
    this.prevStarZoom = this.view.zoom;
    this.starWarp = 0;
    this.drawStars();
    this.render();
  }

  padLeft(z = this.view.zoom) {
    if (!isDesktop()) return 0;
    return Math.min(this.W * 0.44, 620) * (1 - smooth(6.3, 7.5, z));
  }
  padTop(z = this.view.zoom) {
    if (!isDesktop()) {
      return -this.H * 0.12 * (1 - smooth(2.6, 4.0, z));
    }
    return 64 * (1 - smooth(2.8, 4.4, z));
  }
  cx() {
    return (this.W + this.padLeft()) / 2;
  }
  cy() {
    return (this.H + this.padTop()) / 2;
  }

  globe() {
    const z = this.view.zoom;
    const lat0 = this.view.lat * D2R;
    const k = lerp(
      1,
      1 / Math.max(Math.cos(lat0), 0.25),
      smooth(MAP_CFG.switchZoom - 1.6, MAP_CFG.switchZoom, z)
    );
    return {
      R: ((256 * Math.pow(2, z)) / TAU) * k,
      lam0: this.view.lon * D2R,
      sp0: Math.sin(lat0),
      cp0: Math.cos(lat0),
      cx: this.cx(),
      cy: this.cy(),
    };
  }

  plane() {
    const ws = 256 * Math.pow(2, this.view.zoom);
    return {
      ws,
      ox: lonToX(this.view.lon) * ws - this.cx(),
      oy: latToY(this.view.lat) * ws - this.cy(),
    };
  }

  project(lon, lat) {
    if (!this.flat) {
      const g = this.globe();
      const p = lat * D2R;
      const dl = lon * D2R - g.lam0;
      const cp = Math.cos(p);
      const sp = Math.sin(p);
      const cdl = Math.cos(dl);
      const cosc = g.sp0 * sp + g.cp0 * cp * cdl;
      return {
        x: g.cx + g.R * cp * Math.sin(dl),
        y: g.cy - g.R * (g.cp0 * sp - g.sp0 * cp * cdl),
        v: cosc > 0.02,
      };
    }
    const m = this.plane();
    return { x: lonToX(lon) * m.ws - m.ox, y: latToY(lat) * m.ws - m.oy, v: true };
  }

  unproject(x, y) {
    if (!this.flat) {
      const g = this.globe();
      const px = (x - g.cx) / g.R;
      const py = -(y - g.cy) / g.R;
      const rho = Math.hypot(px, py);
      if (rho > 1) return null;
      if (rho < 1e-9) return { lon: this.view.lon, lat: this.view.lat };
      const c = Math.asin(rho);
      const sc = Math.sin(c);
      const cc = Math.cos(c);
      const lat = Math.asin(cc * g.sp0 + (py * sc * g.cp0) / rho) / D2R;
      const lon = (g.lam0 + Math.atan2(px * sc, rho * cc * g.cp0 - py * sc * g.sp0)) / D2R;
      return { lon: ((lon + 540) % 360) - 180, lat };
    }
    const m = this.plane();
    return { lon: xToLon((x + m.ox) / m.ws), lat: yToLat((y + m.oy) / m.ws) };
  }

  setView(v) {
    if (v.zoom != null) this.view.zoom = clamp(v.zoom, this.minZoom, MAP_CFG.maxZoom);
    if (v.lon != null) this.view.lon = ((v.lon + 540) % 360) - 180;
    if (v.lat != null) this.view.lat = clamp(v.lat, -82, 82);
    this.flat = this.view.zoom >= MAP_CFG.switchZoom;
    this.requestRender();
  }

  panBy(dx, dy) {
    if (!this.flat) {
      const g = this.globe();
      this.setView({
        lon: this.view.lon - dx / (g.R * Math.max(g.cp0, 0.3)) / D2R,
        lat: this.view.lat + dy / g.R / D2R,
      });
    } else {
      const ws = 256 * Math.pow(2, this.view.zoom);
      const x = lonToX(this.view.lon) * ws - dx;
      const y = clamp(latToY(this.view.lat) * ws - dy, 0, ws);
      this.setView({ lon: xToLon(x / ws), lat: yToLat(y / ws) });
    }
  }

  zoomAround(x, y, z) {
    const before = this.unproject(x, y);
    this.setView({ zoom: z });
    if (!before) return;
    for (let k = 0; k < 2; k++) {
      const p = this.project(before.lon, before.lat);
      if (!p.v) break;
      this.panBy(x - p.x, y - p.y);
    }
  }

  cancelAnim() {
    if (this.anim) {
      cancelAnimationFrame(this.anim.raf);
      const r = this.anim.resolve;
      this.anim = null;
      r(false);
    }
    this.stopInertia();
  }

  animate(duration, step) {
    this.cancelAnim();
    return new Promise((resolve) => {
      if (this.destroyed || duration <= 0) {
        step(1);
        this.renderNow();
        resolve(true);
        return;
      }
      const a = { resolve, t0: performance.now(), raf: 0 };
      const tick = (now) => {
        if (this.destroyed || this.anim !== a) return;
        const t = clamp((now - a.t0) / duration, 0, 1);
        step(t);
        this.renderNow();
        if (t < 1) {
          a.raf = requestAnimationFrame(tick);
        } else {
          this.anim = null;
          resolve(true);
        }
      };
      this.anim = a;
      a.raf = requestAnimationFrame(tick);
    });
  }

  flyTo(target, opts = {}) {
    const W = this.W;
    const x0 = lonToX(this.view.lon);
    const y0 = latToY(this.view.lat);
    let x1 = lonToX(target.lon);
    const y1 = latToY(target.lat);
    if (x1 - x0 > 0.5) x1 -= 1;
    else if (x0 - x1 > 0.5) x1 += 1;
    const z1 = clamp(target.zoom, this.minZoom, MAP_CFG.maxZoom);
    const path = flightPath(
      [x0, y0, W / (256 * Math.pow(2, this.view.zoom))],
      [x1, y1, W / (256 * Math.pow(2, z1))]
    );
    const dur = opts.duration || clamp(path.duration * (opts.speed || 1), 650, 3400);
    return this.animate(dur, (t) => {
      const [x, y, w] = path(easeInOut(t));
      this.setView({ lon: xToLon(x), lat: yToLat(y), zoom: Math.log2(W / (256 * w)) });
    });
  }

  zoomBy(dz) {
    this.stopIdleSpin();
    const z0 = this.view.zoom;
    const z1 = clamp(z0 + dz, this.minZoom, MAP_CFG.maxZoom);
    const x = this.cx();
    const y = this.cy();
    return this.animate(260, (t) => this.zoomAround(x, y, lerp(z0, z1, easeOut(t))));
  }

  fit(b, pad = 40, maxZoom = MAP_CFG.maxZoom, bottomUI = 0) {
    const ins = isDesktop()
      ? { t: 96, r: 90, b: 40 + bottomUI, l: 40 }
      : { t: 96, r: 64, b: 24 + bottomUI, l: 12 };
    const dx = Math.max(lonToX(b[2]) - lonToX(b[0]), 0.0001);
    const dy = Math.max(latToY(b[1]) - latToY(b[3]), 0.0001);
    const availH = Math.max(100, this.H - pad * 2 - ins.t - ins.b);
    let zoom = maxZoom;
    for (let k = 0; k < 2; k++) {
      const availW = Math.max(100, this.W - pad * 2 - ins.l - ins.r - this.padLeft(zoom));
      zoom = clamp(
        Math.min(maxZoom, Math.log2(Math.min(availW / (dx * 256), availH / (dy * 256)))),
        this.minZoom,
        maxZoom
      );
    }
    const ws = 256 * Math.pow(2, zoom);
    const cx = ((lonToX(b[0]) + lonToX(b[2])) / 2) * ws + (ins.r - ins.l) / 2;
    const cy = ((latToY(b[1]) + latToY(b[3])) / 2) * ws + (ins.b - ins.t) / 2;
    return { lon: xToLon(cx / ws), lat: yToLat(cy / ws), zoom };
  }

  centerFor(lon, lat, zoom) {
    const ws = 256 * Math.pow(2, zoom);
    let x = lonToX(lon) * ws;
    let y = latToY(lat) * ws;
    if (isDesktop()) x += 190;
    else y += 110;
    return { lon: xToLon(x / ws), lat: yToLat(y / ws), zoom };
  }

  setProvider(idx) {
    if (this.provider === idx) return;
    this.provider = idx;
    this.clearTiles();
    this.tileOk = 0;
    this.tileErr = 0;
    this.tilesFailed = false;
    this.requestRender();
  }

  bindEvents() {
    const s = this.surface;
    const on = (el, evt, fn, opts) => {
      el.addEventListener(evt, fn, opts);
      this.cleanupFns.push(() => el.removeEventListener(evt, fn, opts));
    };
    const local = (e) => {
      const r = s.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    on(s, 'pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.stopIdleSpin();
      this.cancelAnim();
      this.cb.onInteract();
      try {
        s.setPointerCapture(e.pointerId);
      } catch {}
      const p = local(e);
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size === 1) {
        this.drag = {
          last: p,
          start: p,
          t: performance.now(),
          moved: false,
          samples: [{ ...p, t: performance.now() }],
        };
      } else if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        this.pinch = {
          d0: Math.hypot(a.x - b.x, a.y - b.y),
          z0: this.view.zoom,
          mid,
          anchor: this.unproject(mid.x, mid.y),
        };
        if (this.drag) this.drag.moved = true;
      }
    });

    on(s, 'pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      const p = local(e);
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size >= 2 && this.pinch) {
        const [a, b] = [...this.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const z = this.pinch.z0 + Math.log2(d / Math.max(this.pinch.d0, 1));
        this.setView({ zoom: z });
        const anc = this.pinch.anchor;
        if (anc) {
          for (let k = 0; k < 2; k++) {
            const q = this.project(anc.lon, anc.lat);
            if (!q.v) break;
            this.panBy(mid.x - q.x, mid.y - q.y);
          }
        } else {
          this.panBy(mid.x - this.pinch.mid.x, mid.y - this.pinch.mid.y);
        }
        this.pinch.mid = mid;
        return;
      }
      if (this.drag) {
        const dx = p.x - this.drag.last.x;
        const dy = p.y - this.drag.last.y;
        if (!this.drag.moved && Math.hypot(p.x - this.drag.start.x, p.y - this.drag.start.y) > 6) {
          this.drag.moved = true;
        }
        if (this.drag.moved) this.panBy(dx, dy);
        this.drag.last = p;
        const now = performance.now();
        this.drag.samples.push({ ...p, t: now });
        while (this.drag.samples.length > 2 && now - this.drag.samples[0].t > 90) {
          this.drag.samples.shift();
        }
      }
    });

    const up = (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.pinch = null;
      if (this.pointers.size === 1) {
        const p = [...this.pointers.values()][0];
        this.drag = { last: p, start: p, t: performance.now(), moved: true, samples: [{ ...p, t: performance.now() }] };
        return;
      }
      if (this.pointers.size === 0 && this.drag) {
        const d = this.drag;
        this.drag = null;
        if (!d.moved && performance.now() - d.t < 400 && e.type === 'pointerup') {
          this.onTap(d.start.x, d.start.y);
          return;
        }
        const s0 = d.samples[0];
        const s1 = d.samples[d.samples.length - 1];
        const dt = s1.t - s0.t;
        if (dt > 0 && !reducedMotion()) this.startInertia((s1.x - s0.x) / dt, (s1.y - s0.y) / dt);
      }
    };
    on(s, 'pointerup', up);
    on(s, 'pointercancel', up);

    on(s, 'dblclick', (e) => {
      this.stopIdleSpin();
      const p = local(e);
      this.cancelAnim();
      const z0 = this.view.zoom;
      this.animate(300, (t) => this.zoomAround(p.x, p.y, z0 + easeOut(t)));
    });

    on(
      s,
      'wheel',
      (e) => {
        if (!(e.ctrlKey || e.metaKey)) {
          this.cb.onWheelHint();
          return;
        }
        e.preventDefault();
        this.stopIdleSpin();
        this.cancelAnim();
        this.cb.onInteract();
        const p = local(e);
        const k = e.deltaMode === 1 ? 0.05 : 0.0032;
        this.zoomAround(p.x, p.y, this.view.zoom - clamp(e.deltaY * k, -1, 1));
      },
      { passive: false }
    );

    on(s, 'keydown', (e) => {
      const step = 90;
      const map = {
        ArrowLeft: [step, 0],
        ArrowRight: [-step, 0],
        ArrowUp: [0, step],
        ArrowDown: [0, -step],
      };
      if (map[e.key]) {
        e.preventDefault();
        this.stopIdleSpin();
        this.cancelAnim();
        this.cb.onInteract();
        const [dx, dy] = map[e.key];
        let last = 0;
        this.animate(220, (t) => {
          const v = easeOut(t);
          this.panBy(dx * (v - last), dy * (v - last));
          last = v;
        });
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        this.cb.onInteract();
        this.zoomBy(1);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        this.cb.onInteract();
        this.zoomBy(-1);
      } else if (e.key === '0') {
        e.preventDefault();
        this.cb.onReset();
      }
    });
  }

  startInertia(vx, vy) {
    if (Math.hypot(vx, vy) < 0.25) return;
    let last = performance.now();
    const step = (now) => {
      if (this.destroyed) return;
      const dt = Math.min(now - last, 40);
      last = now;
      this.panBy(vx * dt, vy * dt);
      const f = Math.pow(0.93, dt / 16);
      vx *= f;
      vy *= f;
      this.renderNow();
      if (Math.hypot(vx, vy) > 0.02) this.inertia = requestAnimationFrame(step);
      else this.inertia = null;
    };
    this.inertia = requestAnimationFrame(step);
  }

  stopInertia() {
    if (this.inertia) {
      cancelAnimationFrame(this.inertia);
      this.inertia = null;
    }
  }

  onTap(x, y) {
    this.stopIdleSpin();
    const g = this.unproject(x, y);
    if (!g || this.view.zoom >= 9.6) return;
    if (pointInLayer(this.geo.tolima, g.lon, g.lat)) {
      this.cb.onRegion(this.view.zoom < 6.4 ? 'tolima' : 'city');
    } else if (pointInLayer(this.geo.colombia, g.lon, g.lat)) {
      this.cb.onRegion(this.view.zoom < 4.4 ? 'colombia' : 'tolima');
    }
  }

  requestRender() {
    if (this.destroyed || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  }

  renderNow() {
    if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
    this.render();
  }

  render() {
    if (this.destroyed) return;
    const ctx = this.ctx;
    const octx = this.octx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    octx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    octx.clearRect(0, 0, this.W, this.H);

    this.flat = this.view.zoom >= MAP_CFG.switchZoom;
    this.stage.classList.toggle('is-flat', this.flat);
    this.stage.classList.toggle('is-near', this.view.zoom >= 3.5);

    if (this.flat) {
      this.drawFlatBackground(ctx);
      this.updateTiles();
      this.drawFlatOverlay(octx);
    } else {
      this.tilePane.style.visibility = 'hidden';
      this.drawGlobe(ctx);
      this.drawMoon(performance.now(), this.stars?.getContext('2d'), false);
      if (this.starsVisible) {
        this.startStarsLoop();
      }
    }
    this.updateMarkers();
    this.cb.onView(this.view, this.minZoom, this);
  }

  /** Projects satellite Earth texture onto HiDPI sphere with bilinear sampling, ocean glint, relief & clouds */
  renderSatelliteSphere(lam0, sp0, cp0) {
    if (!this.earthTexture || !this.sphereGeom) return false;
    const cloudKey = Math.floor(this.cloudDrift * 2000);
    const key = `${lam0.toFixed(3)}|${sp0.toFixed(3)}|${this.earthTextureZoom}|${cloudKey}`;
    if (key === this.lastSphereKey) return true;
    this.lastSphereKey = key;

    const S = this.sphereSize;
    const geom = this.sphereGeom;
    const { inside, nxSc, nySc, cc: ccArr, light: lightArr, spec: specArr, limb: limbArr } = geom;

    const tex = this.earthTexture;
    const tw = tex.width;
    const th = tex.height;
    const twMax = tw - 1.001;
    const thMax = th - 1.001;
    const src = tex.data;
    const dst = this.sphereImage.data;

    const clouds = this.cloudTexture;
    const cw = clouds.width;
    const ch = clouds.height;
    const cData = clouds.data;
    const cDrift = this.cloudDrift;

    const inv2Pi = 1 / TAU;
    const inv4Pi = 1 / (4 * Math.PI);
    const total = S * S;

    for (let idx = 0; idx < total; idx++) {
      const outIdx = idx * 4;
      if (!inside[idx]) {
        dst[outIdx + 3] = 0;
        continue;
      }

      const nxs = nxSc[idx];
      const nys = nySc[idx];
      const cc = ccArr[idx];

      let sinLat = cc * sp0 + nys * cp0;
      if (sinLat > 0.9962) sinLat = 0.9962;
      else if (sinLat < -0.9962) sinLat = -0.9962;

      const lon = lam0 + Math.atan2(nxs, cc * cp0 - nys * sp0);

      let mx = (lon * inv2Pi + 0.5) % 1;
      if (mx < 0) mx += 1;
      let my = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) * inv4Pi;
      if (my < 0) my = 0;
      else if (my > 0.9999) my = 0.9999;

      // Bilinear texture lookup for razor-sharp coastlines & mountain relief
      const u = mx * twMax;
      const v = my * thMax;
      const x0 = u | 0;
      const y0 = v | 0;
      const fx = u - x0;
      const fy = v - y0;
      const ifx = 1 - fx;
      const ify = 1 - fy;

      const i00 = (y0 * tw + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + tw * 4;
      const i11 = i01 + 4;

      const w00 = ifx * ify;
      const w10 = fx * ify;
      const w01 = ifx * fy;
      const w11 = fx * fy;

      let r = src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11;
      let g = src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11;
      let b = src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11;

      // Ocean detection (for specular glint) vs Land (for subtle topographic micro-relief)
      const oceanScore = (b - r - 6) * 0.045;
      const oceanMask = oceanScore < 0 ? 0 : oceanScore > 1 ? 1 : oceanScore;
      const landMask = 1 - oceanMask;

      if (landMask > 0.05) {
        const lum0 = src[i00] * 0.3 + src[i00 + 1] * 0.59 + src[i00 + 2] * 0.11;
        const lumX = src[i10] * 0.3 + src[i10 + 1] * 0.59 + src[i10 + 2] * 0.11;
        const lumY = src[i01] * 0.3 + src[i01 + 1] * 0.59 + src[i01 + 2] * 0.11;
        const relief = 1 + ((lum0 - lumX) + (lum0 - lumY)) * 0.0042 * landMask;
        r *= relief;
        g *= relief;
        b *= relief;
      }

      const light = lightArr[idx];
      const spec = specArr[idx] * oceanMask;
      const limb = limbArr[idx];

      // Sample drifting cloud layer & blend softly on sunlit hemisphere
      let cmx = mx + cDrift;
      if (cmx >= 1) cmx -= 1;
      const cxIdx = ((my * (ch - 1)) | 0) * cw + ((cmx * (cw - 1)) | 0);
      const cloudAlpha = (cData[cxIdx] / 255) * 0.42 * (0.25 + 0.75 * Math.min(1, light));

      let fr = r * light + spec * 235 + limb * 64;
      let fg = g * light + spec * 242 + limb * 150;
      let fb = b * light + spec * 255 + limb * 250;

      if (cloudAlpha > 0.01) {
        const cloudShade = Math.min(1.05, 0.45 + light * 0.65);
        const cr = 244 * cloudShade;
        const cg = 248 * cloudShade;
        const cb = 255 * cloudShade;
        fr = fr * (1 - cloudAlpha) + cr * cloudAlpha;
        fg = fg * (1 - cloudAlpha) + cg * cloudAlpha;
        fb = fb * (1 - cloudAlpha) + cb * cloudAlpha;
      }

      dst[outIdx] = fr > 255 ? 255 : fr < 0 ? 0 : fr;
      dst[outIdx + 1] = fg > 255 ? 255 : fg < 0 ? 0 : fg;
      dst[outIdx + 2] = fb > 255 ? 255 : fb < 0 ? 0 : fb;
      dst[outIdx + 3] = 255;
    }
    this.sphereCtx.putImageData(this.sphereImage, 0, 0);
    return true;
  }

  traceGlobe(ctx, layer, g, fill) {
    const { R, lam0, sp0, cp0, cx, cy } = g;
    const buf = this._buf || (this._buf = new Float64Array(20000));
    for (const r of layer) {
      const n = r.n;
      let any = false;
      if (fill) {
        for (let i = 0; i < n; i++) {
          const dl = r.lam[i] - lam0;
          const cdl = Math.cos(dl);
          const cp = r.cosp[i];
          const sp = r.sinp[i];
          let x = cp * Math.sin(dl);
          let y = cp0 * sp - sp0 * cp * cdl;
          if (sp0 * sp + cp0 * cp * cdl < 0) {
            const l = Math.hypot(x, y) || 1;
            x /= l;
            y /= l;
          } else {
            any = true;
          }
          buf[i * 2] = cx + R * x;
          buf[i * 2 + 1] = cy - R * y;
        }
        if (!any) continue;
        ctx.moveTo(buf[0], buf[1]);
        for (let i = 1; i < n; i++) ctx.lineTo(buf[i * 2], buf[i * 2 + 1]);
        ctx.closePath();
      } else {
        let pen = false;
        for (let i = 0; i < n; i++) {
          const dl = r.lam[i] - lam0;
          const cdl = Math.cos(dl);
          const cp = r.cosp[i];
          const sp = r.sinp[i];
          if (sp0 * sp + cp0 * cp * cdl < 0) {
            pen = false;
            continue;
          }
          const X = cx + R * cp * Math.sin(dl);
          const Y = cy - R * (cp0 * sp - sp0 * cp * cdl);
          if (pen) ctx.lineTo(X, Y);
          else {
            ctx.moveTo(X, Y);
            pen = true;
          }
        }
      }
    }
  }

  drawGlobe(ctx) {
    const g = this.globe();
    const { R, cx, cy, lam0, sp0, cp0 } = g;
    const z = this.view.zoom;
    const G = this.geo;
    const now = performance.now();

    // Outer concentric atmospheric Rayleigh Fresnel halo (perfectly centered around Earth)
    // Intermittent Earth dipole magnetic field (once every 60s) drawn behind the planet
    this.drawMagneticField(ctx, g, now);

    const atm = ctx.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.11);
    atm.addColorStop(0, 'rgba(92, 192, 255, 0.56)');
    atm.addColorStop(0.35, 'rgba(42, 146, 242, 0.25)');
    atm.addColorStop(0.7, 'rgba(16, 72, 148, 0.08)');
    atm.addColorStop(1, 'rgba(6, 28, 68, 0)');
    ctx.fillStyle = atm;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.11, 0, TAU);
    ctx.fill();

    const hasSat = this.renderSatelliteSphere(lam0, sp0, cp0);

    if (hasSat) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.sphereCanvas, cx - R, cy - R, R * 2, R * 2);

      // Subtle country borders and bright Colombia + Tolima focus
      ctx.beginPath();
      this.traceGlobe(ctx, G.borders, g, false);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 0.6;
      ctx.stroke();

      ctx.beginPath();
      this.traceGlobe(ctx, G.colombia, g, true);
      ctx.fillStyle = 'rgba(127, 206, 29, 0.18)';
      ctx.fill('evenodd');
      ctx.strokeStyle = '#7FCE1D';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const da = smooth(2.8, 3.8, z);
      if (da > 0) {
        ctx.beginPath();
        this.traceGlobe(ctx, G.deps, g, false);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.32 * da})`;
        ctx.lineWidth = 0.7;
        ctx.stroke();

        ctx.beginPath();
        this.traceGlobe(ctx, G.tolima, g, true);
        ctx.fillStyle = `rgba(127, 206, 29, ${0.35 * da})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.9 * da})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // Rich biome-shaded fallback while satellite tiles load or offline
      const oc = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.1, cx, cy, R);
      oc.addColorStop(0, '#1D5E96');
      oc.addColorStop(0.65, '#0F3A68');
      oc.addColorStop(1, '#061C38');
      ctx.fillStyle = oc;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R + 0.5, 0, TAU);
      ctx.clip();

      const landGrad = ctx.createLinearGradient(cx, cy - R, cx, cy + R);
      landGrad.addColorStop(0, '#D8E3E8');
      landGrad.addColorStop(0.22, '#5F7F52');
      landGrad.addColorStop(0.5, '#3C6E3B');
      landGrad.addColorStop(0.78, '#6F8B58');
      landGrad.addColorStop(1, '#D8E3E8');

      ctx.beginPath();
      this.traceGlobe(ctx, G.land, g, true);
      ctx.fillStyle = landGrad;
      ctx.fill('evenodd');
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      ctx.beginPath();
      this.traceGlobe(ctx, G.borders, g, false);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 0.6;
      ctx.stroke();

      ctx.beginPath();
      this.traceGlobe(ctx, G.colombia, g, true);
      ctx.fillStyle = 'rgba(127, 206, 29, 0.35)';
      ctx.fill('evenodd');
      ctx.strokeStyle = '#7FCE1D';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    // Concentric atmospheric horizon rim (keeps outer glow symmetric; 3D sphere handles day/night shadow)
    const rim = ctx.createRadialGradient(cx, cy, R * 0.84, cx, cy, R);
    rim.addColorStop(0, 'rgba(90, 185, 255, 0)');
    rim.addColorStop(0.72, 'rgba(56, 165, 245, 0.09)');
    rim.addColorStop(0.94, 'rgba(86, 195, 255, 0.24)');
    rim.addColorStop(1, 'rgba(145, 222, 255, 0.44)');
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.fill();

    // Intermittent geographic Aurora Borealis curtains over Arctic / northern polar oval
    this.drawAuroras(ctx, g, now);

    this.label(ctx, 'Colombia', -72.4, 7.4, smooth(3.0, 3.6, z) * (1 - smooth(5.6, 6.4, z)), 15, true);
    this.label(ctx, 'Tolima', -75.05, 3.75, smooth(3.5, 4.2, z) * (1 - smooth(8.8, 9.6, z)), 13, true);
  }

  getAuroraActivity(now) {
    // 22-second intermittent solar-wind cycle: ~11.5s shimmering curtains, ~10.5s calm sky
    const cycleSec = ((now - this.auroraEpoch) / 1000) % 22;
    if (cycleSec < 0 || cycleSec > 11.5) return 0;
    const envelope = Math.sin((cycleSec / 11.5) * Math.PI);
    return Math.pow(Math.max(0, envelope), 0.72);
  }

  getMagneticFieldActivity(now) {
    // Synchronized with Moon/Satellite 34s orbit (24s visible, 10s hidden behind Earth):
    // Never runs on initial load; fires right at ~1 min (58.5s-67.5s) and every ~68s
    // strictly inside the 9s window when NEITHER the Moon NOR the Satellite is visible.
    const elapsed = (now - this.moonEpoch) * 0.001;
    if (elapsed < 58) return 0;
    const cycleSec = 34;
    const orbitIndex = Math.floor(elapsed / cycleSec);
    if (orbitIndex % 2 !== 1) return 0;
    const phaseTime = elapsed % cycleSec;
    const winStart = 24.5;
    const winDur = 9.0;
    if (phaseTime < winStart || phaseTime > winStart + winDur) return 0;
    const envelope = Math.sin(((phaseTime - winStart) / winDur) * Math.PI);
    return Math.pow(Math.max(0, envelope), 0.78);
  }

  drawMagneticField(ctx, g, now) {
    const zoomFade = 1 - smooth(2.6, 3.5, this.view.zoom);
    if (zoomFade <= 0.02) return;

    const activity = this.getMagneticFieldActivity(now);
    if (activity <= 0.01) return;

    const { R, cx, cy, sp0, cp0 } = g;
    const t = (now - this.moonEpoch) * 0.001;
    const alphaBase = activity * zoomFade;
    const desktop = isDesktop();
    const stretchX = desktop ? 0.98 : 0.78;
    const stretchY = 1.12;
    const shells = [1.3, 1.54, 1.8, 2.08, 2.38];

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Luminous polar cusp energy glow at North & South magnetic poles
    const northY = cy - R * cp0 * 0.98;
    const southY = cy + R * cp0 * 0.98;
    for (const py of [northY, southY]) {
      const cusp = ctx.createRadialGradient(cx, py, R * 0.04, cx, py, R * 0.5);
      cusp.addColorStop(0, `rgba(125, 236, 255, ${(alphaBase * 0.34).toFixed(3)})`);
      cusp.addColorStop(0.45, `rgba(14, 165, 233, ${(alphaBase * 0.16).toFixed(3)})`);
      cusp.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = cusp;
      ctx.beginPath();
      ctx.arc(cx, py, R * 0.5, 0, TAU);
      ctx.fill();
    }

    const sampleCount = 60;
    const tiltShiftY = R * sp0 * 0.07;

    for (let sIdx = 0; sIdx < shells.length; sIdx++) {
      const L = shells[sIdx];
      const shellFade = 1 - sIdx * 0.11;
      const breathe = 1 + 0.022 * Math.sin(t * 1.35 - sIdx * 0.65);
      const maxTheta = Math.acos(Math.sqrt(clamp(0.9 / L, 0.08, 0.96)));

      for (const side of [-1, 1]) {
        const pts = [];
        for (let i = 0; i <= sampleCount; i++) {
          const u = i / sampleCount;
          const theta = -maxTheta + u * (maxTheta * 2);
          const ct = Math.cos(theta);
          const st = Math.sin(theta);
          const r = L * R * breathe * ct * ct;
          const x = cx + side * r * ct * stretchX;
          const y = cy - r * st * stretchY + tiltShiftY * (1 - ct);
          pts.push([x, y]);
        }

        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);

        // Pass 1: Wide diffused cyan-blue neon outer bloom
        ctx.strokeStyle = `rgba(14, 165, 233, ${(alphaBase * shellFade * 0.22).toFixed(3)})`;
        ctx.lineWidth = Math.max(9, 17 - sIdx * 1.5);
        ctx.stroke();

        // Pass 2: Medium bright cyan glow
        ctx.strokeStyle = `rgba(56, 189, 248, ${(alphaBase * shellFade * 0.4).toFixed(3)})`;
        ctx.lineWidth = Math.max(3.4, 6.0 - sIdx * 0.48);
        ctx.stroke();

        // Pass 3: Crisp luminous filament core
        ctx.strokeStyle = `rgba(186, 242, 255, ${(alphaBase * shellFade * 0.78).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.25, 2.05 - sIdx * 0.14);
        ctx.stroke();

        // Traveling geomagnetic energy pulse from North to South pole
        const pulseCenter = ((t * 0.34 + sIdx * 0.19 + (side > 0 ? 0.5 : 0)) % 1);
        const startIdx = Math.max(0, Math.floor((pulseCenter - 0.15) * sampleCount));
        const endIdx = Math.min(sampleCount, Math.ceil((pulseCenter + 0.15) * sampleCount));
        if (endIdx > startIdx + 1) {
          const pA = pts[startIdx];
          const pB = pts[endIdx];
          const pGrad = ctx.createLinearGradient(pA[0], pA[1], pB[0], pB[1]);
          const pAlpha = alphaBase * shellFade * 0.9;
          pGrad.addColorStop(0, 'rgba(224, 249, 255, 0)');
          pGrad.addColorStop(0.5, `rgba(224, 249, 255, ${pAlpha.toFixed(3)})`);
          pGrad.addColorStop(1, 'rgba(224, 249, 255, 0)');
          ctx.beginPath();
          ctx.moveTo(pA[0], pA[1]);
          for (let i = startIdx + 1; i <= endIdx; i++) ctx.lineTo(pts[i][0], pts[i][1]);
          ctx.strokeStyle = pGrad;
          ctx.lineWidth = Math.max(2.2, 3.2 - sIdx * 0.22);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }

  drawAuroras(ctx, g, now) {
    const zoomFade = 1 - smooth(2.9, 3.9, this.view.zoom);
    if (zoomFade <= 0.02) return;

    const auroraAct = this.getAuroraActivity(now);
    const magAct = this.getMagneticFieldActivity(now);
    const baseActivity = Math.min(1.28, Math.max(auroraAct * (1 + magAct * 0.24), magAct * 0.75));
    if (baseActivity <= 0.01) return;

    const texGreen = this.auroraTexture;
    const texViolet = this.auroraTextureViolet;
    if (!texGreen || !texViolet) return;

    const { R, cx, cy } = g;
    const elapsedSec = (now - this.auroraEpoch) / 1000;
    const t = elapsedSec;
    const cycleIndex = Math.floor(elapsedSec / 22);
    const cycleSec = elapsedSec % 22;
    const waveProg = clamp(cycleSec / 11.5, 0, 1);
    const alphaBase = baseActivity * zoomFade;
    const stormScale = 1 + magAct * 0.16;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // 1. Soft reflected emerald-cyan-violet atmospheric glow over polar clouds inside the Earth disc
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.clip();
    for (const [py, strength] of [
      [cy - R * 0.86, 0.48],
      [cy + R * 0.88, 0.34],
    ]) {
      const groundGlow = ctx.createRadialGradient(cx, py, R * 0.04, cx, py, R * 0.58);
      groundGlow.addColorStop(0, `rgba(74, 255, 148, ${(alphaBase * strength).toFixed(3)})`);
      groundGlow.addColorStop(0.45, `rgba(34, 211, 218, ${(alphaBase * strength * 0.48).toFixed(3)})`);
      groundGlow.addColorStop(0.78, `rgba(168, 85, 247, ${(alphaBase * strength * 0.18).toFixed(3)})`);
      groundGlow.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = groundGlow;
      ctx.beginPath();
      ctx.arc(cx, py, R * 0.58, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // 2. Project 3 counter-scrolling multi-color procedural curtains over North & South poles
    const strips = 56;
    const poles = [
      { pole: 1, baseAngle: -Math.PI / 2, spreadDeg: 48, heightScale: 0.5, strength: 1.0 },
      { pole: -1, baseAngle: Math.PI / 2, spreadDeg: 44, heightScale: 0.4, strength: 0.84 },
    ];

    const layers = [
      // Tall ethereal high-altitude violet/cyan/magenta crown floating above the green
      {
        tex: texViolet,
        speed: 0.015,
        phase: 0.23,
        hMul: 1.24,
        rInset: 0.93,
        alphaMul: 0.64,
        repeat: 0.92,
      },
      // Broad emerald-cyan veil hugging the polar cap / Greenland
      {
        tex: texGreen,
        speed: 0.02,
        phase: 0.11,
        hMul: 1.06,
        rInset: 0.87,
        alphaMul: 0.68,
        repeat: 0.85,
      },
      // Crisp counter-scrolling foreground emerald-cyan silk filaments
      {
        tex: texGreen,
        speed: -0.028,
        phase: 0.58,
        hMul: 0.94,
        rInset: 0.92,
        alphaMul: 0.94,
        repeat: 1.12,
      },
    ];

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    for (const cfg of poles) {
      // Dynamically reposition each polar aurora arc per cycle + gentle organic drift
      const dynamicCenterDeg =
        Math.sin(cycleIndex * 2.15 + cfg.pole * 1.1) * 11.5 + Math.sin(t * 0.22 * cfg.pole) * 4.2;
      const spreadDeg = cfg.spreadDeg + Math.cos(cycleIndex * 1.7 + cfg.pole) * 5;
      const spreadRad = spreadDeg * D2R;
      const centerAngle = cfg.baseAngle + dynamicCenterDeg * D2R;
      const arcLen = R * spreadRad * 2;
      const stripW = (arcLen / strips) * 1.4;

      for (const layer of layers) {
        const tex = layer.tex;
        const texW = tex.width;
        const texH = tex.height;
        const scroll = ((t * layer.speed * cfg.pole + layer.phase + cycleIndex * 0.17) % 1 + 1) % 1;

        for (let i = 0; i < strips; i++) {
          const frac = (i + 0.5) / strips;
          const normPos = frac * 2 - 1;
          const angle = centerAngle + normPos * spreadRad;

          // Smooth Gaussian taper at left & right edges -> zero hard cutoffs
          const edgeFade = Math.pow(Math.max(0, Math.cos(normPos * Math.PI * 0.5)), 1.55);
          if (edgeFade <= 0.015) continue;

          // Traveling wave ignition across the polar arc
          const waveEnv =
            auroraAct > 0.01
              ? Math.sin(clamp((waveProg * 1.38 - frac * 0.38) * Math.PI, 0, Math.PI))
              : 1;
          const ignition = Math.max(magAct * 0.8, Math.pow(Math.max(0, waveEnv), 0.65));

          const stripAlpha = alphaBase * cfg.strength * layer.alphaMul * edgeFade * ignition;
          if (stripAlpha <= 0.012) continue;

          const radialOffset = R * (layer.rInset + 0.08 * Math.abs(normPos));
          const bx = cx + Math.cos(angle) * radialOffset;
          const by = cy + Math.sin(angle) * radialOffset;

          // Rise smoothly upward from the polar limb with organic zonal height waves
          const tiltAngle =
            (normPos * spreadRad + dynamicCenterDeg * D2R * 0.35) * 0.54 * cfg.pole +
            (cfg.pole < 0 ? Math.PI : 0);
          const heightWave =
            0.84 +
            0.16 * Math.sin(t * 1.05 + frac * 7.5 + cfg.pole) +
            0.09 * Math.cos(t * 0.7 - frac * 12);
          const curtainH =
            R *
            cfg.heightScale *
            layer.hMul *
            stormScale *
            (0.72 + 0.28 * edgeFade) *
            heightWave;

          const uTex = ((frac * layer.repeat + scroll) % 1 + 1) % 1;
          const srcX = Math.floor(uTex * (texW - 3));
          const srcW = Math.max(2, Math.ceil((texW * layer.repeat) / strips));
          const safeSrcW = Math.min(srcW, texW - srcX);

          ctx.save();
          ctx.globalAlpha = clamp(stripAlpha, 0, 1);
          ctx.translate(bx, by);
          ctx.rotate(tiltAngle);
          ctx.drawImage(tex, srcX, 0, safeSrcW, texH, -stripW * 0.5, -curtainH, stripW, curtainH);
          ctx.restore();
        }
      }
    }

    ctx.restore();
  }

  label(ctx, text, lon, lat, alpha, size, lightText = false) {
    if (alpha <= 0.02) return;
    const p = this.project(lon, lat);
    if (!p.v) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${size}px Figtree, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = lightText ? 'rgba(2, 18, 38, 0.85)' : 'rgba(255, 255, 255, 0.9)';
    ctx.lineJoin = 'round';
    ctx.strokeText(text, p.x, p.y);
    ctx.fillStyle = lightText ? '#FFFFFF' : '#073B70';
    ctx.fillText(text, p.x, p.y);
    ctx.restore();
  }

  tracePlane(ctx, layer, m, closed, vb) {
    for (const r of layer) {
      const b = r.bbox;
      if (b[2] < vb[0] || b[0] > vb[2] || b[3] < vb[1] || b[1] > vb[3]) continue;
      ctx.moveTo(r.mx[0] * m.ws - m.ox, r.my[0] * m.ws - m.oy);
      for (let i = 1; i < r.n; i++) ctx.lineTo(r.mx[i] * m.ws - m.ox, r.my[i] * m.ws - m.oy);
      if (closed) ctx.closePath();
    }
  }

  /** Drawn BEHIND map tiles so tiles are immediately visible as soon as each one loads */
  drawFlatBackground(ctx) {
    const m = this.plane();
    const z = this.view.zoom;
    const G = this.geo;
    const tl = this.unproject(0, 0);
    const br = this.unproject(this.W, this.H);
    const vb = [tl.lon - 1, br.lat - 1, br.lon + 1, tl.lat + 1];

    ctx.fillStyle = this.provider === 1 ? '#0E2439' : '#DFECEF';
    ctx.fillRect(0, 0, this.W, this.H);
    ctx.beginPath();
    this.tracePlane(ctx, G.land, m, true, vb);
    ctx.fillStyle = this.provider === 1 ? '#29402E' : '#F3F2EC';
    ctx.fill('evenodd');
    if (this.tilesFailed && z >= 9) {
      this.drawOfflineCity(ctx, m);
    }
  }

  /** Transparent vector border overlay drawn ON TOP of tiles (never blocks street imagery) */
  drawFlatOverlay(ctx) {
    const m = this.plane();
    const z = this.view.zoom;
    const G = this.geo;
    const tl = this.unproject(0, 0);
    const br = this.unproject(this.W, this.H);
    const vb = [tl.lon - 1, br.lat - 1, br.lon + 1, tl.lat + 1];

    const ca = 1 - smooth(7.4, 8.6, z);
    if (ca > 0) {
      ctx.beginPath();
      this.tracePlane(ctx, G.colombia, m, true, vb);
      ctx.strokeStyle = `rgba(39, 167, 25, ${ca})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    const dpa = 1 - smooth(8.4, 9.6, z);
    if (dpa > 0) {
      ctx.beginPath();
      this.tracePlane(ctx, G.deps, m, false, vb);
      ctx.strokeStyle = `rgba(7, 59, 112, ${0.4 * dpa})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const ta = 1 - smooth(10.2, 11.4, z);
    if (ta > 0) {
      ctx.beginPath();
      this.tracePlane(ctx, G.tolima, m, true, vb);
      ctx.fillStyle = `rgba(127, 206, 29, ${0.14 * ta})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(28, 122, 18, ${0.85 * ta})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    this.label(ctx, 'Colombia', -72.4, 7.4, 1 - smooth(5.6, 6.4, z), 15, this.provider === 1);
    this.label(ctx, 'Tolima', -75.05, 3.75, 1 - smooth(8.8, 9.6, z), 14, this.provider === 1);
  }

  drawOfflineCity(ctx, m) {
    const z = this.view.zoom;
    const step = z > 14 ? 0.002 : z > 12 ? 0.01 : 0.05;
    const tl = this.unproject(0, 0);
    const br = this.unproject(this.W, this.H);
    ctx.beginPath();
    for (let lo = Math.floor(tl.lon / step) * step; lo <= br.lon; lo += step) {
      const x = lonToX(lo) * m.ws - m.ox;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.H);
    }
    for (let la = Math.floor(br.lat / step) * step; la <= tl.lat; la += step) {
      const y = latToY(la) * m.ws - m.oy;
      ctx.moveTo(0, y);
      ctx.lineTo(this.W, y);
    }
    ctx.strokeStyle = 'rgba(7,59,112,.08)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (z < 12) return;
    for (const [name, c] of Object.entries(BARRIOS_IBAGUE)) {
      const p = this.project(c.lon, c.lat);
      const r = 600 / ((156543.03 * Math.cos(c.lat * D2R)) / Math.pow(2, z));
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, TAU);
      ctx.fillStyle = 'rgba(39,167,25,.08)';
      ctx.fill();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(39,167,25,.45)';
      ctx.stroke();
      ctx.setLineDash([]);
      if (z >= 12.8) {
        ctx.font = '600 12px Figtree, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(7,59,112,.8)';
        ctx.fillText(name, p.x, p.y - r - 6);
      }
    }
  }

  initStarfield() {
    let s = 17;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const tints = ['255,255,255', '255,255,255', '207,232,255', '224,244,255', '255,241,218'];
    const list = [];
    for (let i = 0; i < 210; i++) {
      const tier = i < 115 ? 0 : i < 190 ? 1 : 2;
      list.push({
        nx: rnd(),
        ny: rnd(),
        depth: tier,
        r: tier === 0 ? 0.45 + rnd() * 0.55 : tier === 1 ? 0.85 + rnd() * 0.7 : 1.35 + rnd() * 0.85,
        baseAlpha: tier === 0 ? 0.2 + rnd() * 0.25 : tier === 1 ? 0.38 + rnd() * 0.35 : 0.65 + rnd() * 0.32,
        speed: 0.7 + rnd() * 2.1,
        phase: rnd() * TAU,
        tint: tints[Math.floor(rnd() * tints.length)],
      });
    }
    this.starList = list;
  }

  startStarsLoop() {
    if (this.starRaf || this.destroyed) return;
    const tick = (now) => {
      if (this.destroyed || this.flat || !this.starsVisible) {
        this.starRaf = 0;
        return;
      }
      this.drawStarsFrame(now);
      if (
        !this.idleSpin &&
        !this.anim &&
        !this.inertia &&
        this.pointers.size === 0 &&
        (this.getAuroraActivity(now) > 0.01 || this.getMagneticFieldActivity(now) > 0.01)
      ) {
        this.requestRender();
      }
      this.starRaf = requestAnimationFrame(tick);
    };
    this.starRaf = requestAnimationFrame(tick);
  }

  stopStarsLoop() {
    if (this.starRaf) {
      cancelAnimationFrame(this.starRaf);
      this.starRaf = 0;
    }
  }

  drawStars() {
    const c = this.stars;
    const d = this.dpr;
    c.width = Math.round(this.W * d);
    c.height = Math.round(this.H * d);
    this.drawStarsFrame(performance.now());
  }

  drawStarsFrame(now) {
    const c = this.stars;
    if (!c || !this.W || !this.H) return;
    const ctx = c.getContext('2d');
    const d = this.dpr;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);

    // Subtle cosmic nebula glow anchored behind the Earth in BOTH Light & Dark modes
    const gcx = this.cx();
    const gcy = this.cy();
    const nebRadius = Math.min(this.W, this.H) * 0.42;
    const neb = ctx.createRadialGradient(gcx, gcy, 20, gcx, gcy, nebRadius);
    neb.addColorStop(0, 'rgba(8, 120, 206, 0.14)');
    neb.addColorStop(0.5, 'rgba(18, 72, 138, 0.05)');
    neb.addColorStop(1, 'rgba(2, 16, 36, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, this.W, this.H);

    // Zoom warp intensity (only during deep user-triggered inward flight, never during initial intro settle)
    const dz = this.anim && this.view.zoom > this.minZoom + 0.55 ? Math.max(0, this.view.zoom - this.prevStarZoom) : 0;
    this.prevStarZoom = this.view.zoom;
    this.starWarp = clamp(this.starWarp * 0.82 + dz * 14, 0, 1);

    // Single unified SpaceBackdrop renders the continuous stars & shooting stars in BOTH Dark and Light modes
    // so toggling themes never switches or resets the space animation.
    // Here we only render deep-zoom warp streaks (when flying into a region) and the orbiting 3D Moon.
    if (this.starWarp > 0.08) {
      const tSec = now * 0.001;
      const lonShift = (this.view.lon / 180) * 32;
      const latShift = (this.view.lat / 90) * 16;
      const zoomScale = 1 + Math.max(0, this.view.zoom - this.minZoom) * 0.055;

      for (let i = 0; i < this.starList.length; i++) {
        const st = this.starList[i];
        const depthFactor = st.depth === 0 ? 0.35 : st.depth === 1 ? 0.78 : 1.3;
        const driftX = -tSec * (5 + st.depth * 11);
        const driftY = tSec * (1.2 + st.depth * 2.5);

        let sx = st.nx * this.W + driftX + lonShift * depthFactor;
        let sy = st.ny * this.H + driftY - latShift * depthFactor;
        sx = gcx + (sx - gcx) * zoomScale;
        sy = gcy + (sy - gcy) * zoomScale;
        sx = ((sx % this.W) + this.W) % this.W;
        sy = ((sy % this.H) + this.H) % this.H;

        const dx = sx - gcx;
        const dy = sy - gcy;
        const dist = Math.hypot(dx, dy) || 1;
        const streakLen = (5 + st.depth * 8) * this.starWarp;
        ctx.strokeStyle = `rgba(${st.tint},${(st.baseAlpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = st.r * 1.1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (dx / dist) * streakLen, sy + (dy / dist) * streakLen);
        ctx.stroke();
      }
    }

    // Periodic orbiting Moon passing around the Earth
    this.drawMoon(now, ctx, true);
  }

  /** Renders a subtle 3D Moon that periodically orbits around the Earth globe */
  drawMoon(now, starsCtx, clearOverlay = true) {
    if (this.destroyed || this.flat) return;
    const d = this.dpr;
    if (clearOverlay && this.octx) {
      this.octx.setTransform(d, 0, 0, d, 0, 0);
      this.octx.clearRect(0, 0, this.W, this.H);
    }

    const zoomFade = 1 - smooth(this.minZoom + 0.55, this.minZoom + 1.35, this.view.zoom);
    if (zoomFade <= 0.01) return;

    const cycleSec = 34;
    const activeSec = 24;
    const elapsed = (now - this.moonEpoch) * 0.001;
    const orbitIndex = Math.floor(elapsed / cycleSec);
    const isSatellite = ((orbitIndex % 2) + 2) % 2 === 1;
    const phaseTime = ((elapsed % cycleSec) + cycleSec) % cycleSec;
    if (phaseTime >= activeSec) return;

    const p = phaseTime / activeSec;
    // Start and end directly behind the center of the Earth (-PI/2 -> +3PI/2) so the planet naturally eclipses entry & exit
    const angle = -Math.PI * 0.5 + p * TAU;
    const orbitX = Math.cos(angle);
    const orbitZ = Math.sin(angle); // > 0 in front of Earth, <= 0 behind Earth
    // Fade only while completely hidden behind the Earth's center (never in empty space)
    const edgeFade = smooth(0, 0.05, p) * (1 - smooth(0.95, 1, p));
    const alpha = zoomFade * edgeFade;
    if (alpha <= 0.01) return;

    const g = this.globe();
    // Tight realistic orbital ellipse hugging the Earth (stays clear of the left hero welcome copy)
    const rx = Math.min(g.R * 1.46, Math.max(g.R * 1.28, this.W * 0.34));
    const ry = g.R * 0.44;
    const tilt = -0.24;
    const px0 = orbitX * rx;
    const py0 = orbitZ * ry;
    const mx = g.cx + px0 * Math.cos(tilt) - py0 * Math.sin(tilt);
    const my = g.cy + px0 * Math.sin(tilt) + py0 * Math.cos(tilt);
    const depthScale = 0.76 + 0.36 * ((orbitZ + 1) * 0.5);
    const moonR = clamp(g.R * 0.068 * depthScale, 8, 18);

    const targetCtx = orbitZ > 0 ? this.octx : starsCtx;
    if (!targetCtx) return;

    if (isSatellite) {
      const satR = clamp(g.R * 0.074 * depthScale, 9, 20);
      const satTilt = -0.22 + orbitZ * 0.14;
      this.drawInmoraizSatellite(targetCtx, d, mx, my, satR, alpha, satTilt, now);
      return;
    }

    targetCtx.save();
    targetCtx.setTransform(d, 0, 0, d, 0, 0);

    // Subtle crisp lunar corona matching upper-left illumination
    const halo = targetCtx.createRadialGradient(
      mx - moonR * 0.25,
      my - moonR * 0.25,
      moonR * 0.7,
      mx,
      my,
      moonR * 2.4
    );
    halo.addColorStop(0, `rgba(226, 232, 240, ${(0.34 * alpha).toFixed(3)})`);
    halo.addColorStop(0.45, `rgba(186, 230, 253, ${(0.12 * alpha).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(186, 230, 253, 0)');
    targetCtx.fillStyle = halo;
    targetCtx.beginPath();
    targetCtx.arc(mx, my, moonR * 2.4, 0, TAU);
    targetCtx.fill();

    // Draw cached photorealistic lunar sphere sprite
    const sprite = this.getMoonSprite();
    targetCtx.globalAlpha = alpha;
    targetCtx.imageSmoothingEnabled = true;
    targetCtx.imageSmoothingQuality = 'high';
    targetCtx.drawImage(sprite, mx - moonR, my - moonR, moonR * 2, moonR * 2);

    targetCtx.restore();
  }

  /** Renders a sleek aerospace Inmoraiz satellite alternating every other orbit with the Moon */
  drawInmoraizSatellite(ctx, dpr, mx, my, r, alpha, tiltAngle, now) {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(mx, my);

    // Soft orbital telemetry halo
    const halo = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.8);
    halo.addColorStop(0, `rgba(127, 206, 29, ${(0.24 * alpha).toFixed(3)})`);
    halo.addColorStop(0.5, `rgba(56, 189, 248, ${(0.12 * alpha).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.8, 0, TAU);
    ctx.fill();

    ctx.rotate(tiltAngle);
    ctx.globalAlpha = alpha;

    // Titanium connecting booms for left & right solar arrays
    const panelGap = r * 1.12;
    const panelW = r * 1.38;
    const panelH = r * 0.78;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = Math.max(1.2, r * 0.11);
    ctx.beginPath();
    ctx.moveTo(-panelGap - panelW * 0.15, 0);
    ctx.lineTo(panelGap + panelW * 0.15, 0);
    ctx.stroke();

    // Left & Right sapphire-blue photovoltaic solar wings
    for (const side of [-1, 1]) {
      const px = side > 0 ? panelGap : -panelGap - panelW;
      const py = -panelH * 0.5;
      const wingGrad = ctx.createLinearGradient(px, py, px + panelW, py + panelH);
      wingGrad.addColorStop(0, '#0a2b5c');
      wingGrad.addColorStop(0.5, '#13529c');
      wingGrad.addColorStop(1, '#082044');
      ctx.fillStyle = wingGrad;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
      ctx.lineWidth = Math.max(0.8, r * 0.06);
      ctx.beginPath();
      ctx.rect(px, py, panelW, panelH);
      ctx.fill();
      ctx.stroke();

      // Fine photovoltaic cell grid
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px + panelW, 0);
      for (let k = 1; k <= 3; k++) {
        const gx = px + (panelW * k) / 4;
        ctx.moveTo(gx, py);
        ctx.lineTo(gx, py + panelH);
      }
      ctx.stroke();
    }

    // Top telemetry antenna mast + pulsing Inmoraiz green beacon LED
    const antTopY = -r * 1.48;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.92);
    ctx.lineTo(0, antTopY);
    ctx.stroke();

    const blink = 0.45 + 0.55 * Math.sin(now * 0.007);
    ctx.fillStyle = `rgba(74, 222, 128, ${(blink * 0.45).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, antTopY, r * 0.34, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#86efac';
    ctx.beginPath();
    ctx.arc(0, antTopY, Math.max(1.5, r * 0.13), 0, TAU);
    ctx.fill();

    // Central brushed metallic spacecraft bus
    const busGrad = ctx.createLinearGradient(-r, -r, r, r);
    busGrad.addColorStop(0, '#e2e8f0');
    busGrad.addColorStop(0.55, '#64748b');
    busGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = busGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.02, 0, TAU);
    ctx.fill();

    // Crisp circular white Inmoraiz emblem medallion
    const shieldR = r * 0.86;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, shieldR, 0, TAU);
    ctx.fill();

    if (this.emblemImg && this.emblemImg.complete && this.emblemImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, shieldR * 0.96, 0, TAU);
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.emblemImg, -shieldR, -shieldR, shieldR * 2, shieldR * 2);
      ctx.restore();
    }

    // Subtle metallic emerald-silver bezel ring
    ctx.strokeStyle = 'rgba(127, 206, 29, 0.78)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, shieldR, 0, TAU);
    ctx.stroke();

    ctx.restore();
  }

  /** Builds a cached procedural 3D-lit lunar sphere sprite (Lommel-Seeliger + basalt maria + craters) */
  getMoonSprite() {
    if (this.moonSprite) return this.moonSprite;

    const S = 96;
    const half = S / 2;
    const canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(S, S);
    const dst = img.data;

    // Upper-left sunlight matching Earth's satellite illumination
    const lx = -0.52;
    const ly = -0.34;
    const lz = 0.78;

    // Deterministic value noise for lunar highlands vs maria
    const hash = (ix, iy) => {
      const h = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
      return h - Math.floor(h);
    };
    const vnoise = (x, y) => {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const fx = x - ix;
      const fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx);
      const uy = fy * fy * (3 - 2 * fy);
      const a = hash(ix, iy);
      const b = hash(ix + 1, iy);
      const c = hash(ix, iy + 1);
      const d = hash(ix + 1, iy + 1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    };
    const fbm = (x, y) =>
      0.55 * vnoise(x, y) + 0.3 * vnoise(x * 2.1 + 3.1, y * 2.1 + 1.7) + 0.15 * vnoise(x * 4.7, y * 4.7);

    // Distinct impact craters: [nx, ny, radius, brightRays]
    const craters = [
      [-0.3, -0.22, 0.14, false],
      [0.2, -0.32, 0.11, false],
      [-0.08, 0.34, 0.15, true],
      [0.36, 0.12, 0.09, false],
      [-0.44, 0.16, 0.08, false],
      [0.06, -0.05, 0.07, false],
      [-0.22, 0.06, 0.06, false],
    ];

    for (let py = 0; py < S; py++) {
      const ny = -(py - half + 0.5) / (half - 1);
      for (let px = 0; px < S; px++) {
        const nx = (px - half + 0.5) / (half - 1);
        const r2 = nx * nx + ny * ny;
        const idx = (py * S + px) * 4;
        if (r2 > 1) {
          dst[idx + 3] = 0;
          continue;
        }
        const nz = Math.sqrt(1 - r2);
        // Spherical surface coords for realistic curvature near limb
        const u = Math.asin(clamp(nx / Math.max(Math.sqrt(1 - ny * ny), 0.05), -1, 1));
        const v = Math.asin(clamp(ny, -1, 1));

        // Large-scale lunar maria (dark basalt plains biased to upper/right nearside)
        const mareNoise = fbm(u * 2.2 + 1.4, v * 2.2 - 0.6);
        const detail = fbm(u * 7.5 - 2.1, v * 7.5 + 4.3);
        let albedo = 0.72 + (mareNoise - 0.5) * 0.44 + (detail - 0.5) * 0.14;
        if (mareNoise < 0.46) {
          albedo *= 0.72;
        }

        // Subtle crater basins + bright ejecta rims
        for (const [cxOff, cyOff, cr, rays] of craters) {
          const dist = Math.hypot(nx - cxOff, ny - cyOff) / cr;
          if (dist < 1.25) {
            if (dist < 0.75) {
              albedo *= 0.84 + 0.14 * dist;
            } else if (dist < 1.05) {
              albedo *= 1.14;
            }
          } else if (rays && dist < 2.2) {
            albedo += 0.08 * (1 - (dist - 1.25) / 0.95);
          }
        }

        albedo = clamp(albedo, 0.34, 0.98);

        // Lommel-Seeliger + Lambertian regolith reflectance + subtle earthshine on night side
        const ndotl = Math.max(0, nx * lx - ny * ly + nz * lz);
        const lommel = ndotl > 0 ? ndotl / (ndotl + Math.max(nz, 0.08) * 0.55) : 0;
        const sunTerm = Math.pow(ndotl, 0.65) * 0.45 + lommel * 0.68;
        const earthshine = 0.055;
        const lit = earthshine + sunTerm;

        // Warm neutral sunlit regolith + cool earthshine tint in deep shadow
        const rCol = Math.min(255, Math.round(albedo * (238 * lit + 6)));
        const gCol = Math.min(255, Math.round(albedo * (241 * lit + 10)));
        const bCol = Math.min(255, Math.round(albedo * (247 * lit + 18)));

        // Anti-aliased soft edge over outer 1px
        const edgeAA = r2 > 0.94 ? clamp((1 - r2) / 0.06, 0, 1) : 1;

        dst[idx] = rCol;
        dst[idx + 1] = gCol;
        dst[idx + 2] = bCol;
        dst[idx + 3] = Math.round(255 * edgeAA);
      }
    }

    ctx.putImageData(img, 0, 0);
    this.moonSprite = canvas;
    return canvas;
  }

  tileUrl(prov, z, x, y) {
    const n = 1 << z;
    const nx = ((x % n) + n) % n;
    const sub = prov.subdomains ? prov.subdomains[(nx + y) % prov.subdomains.length] : '';
    return prov.url
      .replace('{s}', sub)
      .replace('{z}', z)
      .replace('{x}', nx)
      .replace('{y}', y);
  }

  updateTiles() {
    if (this.tilesFailed) {
      this.tilePane.style.visibility = 'hidden';
      this.cb.onTileLoading(false);
      return;
    }
    this.tilePane.style.visibility = 'visible';
    const prov = TILE_PROVIDERS[this.provider];
    const z = this.view.zoom;
    const tz = clamp(Math.round(z), 0, prov.maxZoom);
    const scale = Math.pow(2, z - tz);
    const n = 1 << tz;
    const cx = lonToX(this.view.lon) * 256 * n;
    const cy = latToY(this.view.lat) * 256 * n;
    const ox = this.cx();
    const oy = this.cy();
    const x0 = Math.floor((cx - ox / scale) / 256);
    const x1 = Math.floor((cx + (this.W - ox) / scale) / 256);
    const y0 = Math.max(0, Math.floor((cy - oy / scale) / 256));
    const y1 = Math.min(n - 1, Math.floor((cy + (this.H - oy) / scale) / 256));
    const need = new Set();
    let visible = 0;
    let loaded = 0;
    const size = 256 * scale;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const key = `${this.provider}/${tz}/${x}/${y}`;
        need.add(key);
        let t = this.tiles.get(key);
        if (!t) t = this.makeTile(key, prov, tz, x, y);
        visible++;
        if (t.loaded) loaded++;
        this.placeTile(t, (x * 256 - cx) * scale + ox, (y * 256 - cy) * scale + oy, size, 2);
      }
    }
    const complete = loaded === visible;
    for (const [key, t] of this.tiles) {
      if (need.has(key)) continue;
      if (complete || !t.loaded || this.tiles.size > 260) {
        this.removeTile(key, t);
        continue;
      }
      const s2 = Math.pow(2, z - t.z);
      const n2 = 1 << t.z;
      const cx2 = lonToX(this.view.lon) * 256 * n2;
      const cy2 = latToY(this.view.lat) * 256 * n2;
      const left = (t.x * 256 - cx2) * s2 + ox;
      const top = (t.y * 256 - cy2) * s2 + oy;
      const sz = 256 * s2;
      if (left > this.W || top > this.H || left + sz < 0 || top + sz < 0) {
        this.removeTile(key, t);
        continue;
      }
      this.placeTile(t, left, top, sz, 1);
    }
    this.cb.onTileLoading(!complete);
  }

  placeTile(t, left, top, size, zi) {
    const s = size / 256;
    t.img.style.transform = `translate3d(${left.toFixed(2)}px,${top.toFixed(2)}px,0) scale(${(s * 1.002).toFixed(5)})`;
    if (t.zi !== zi) {
      t.img.style.zIndex = zi;
      t.zi = zi;
    }
  }

  makeTile(key, prov, z, x, y) {
    const img = new Image();
    img.className = 'ir-tile';
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    img.referrerPolicy = 'strict-origin-when-cross-origin';
    const t = { img, z, x, y, loaded: false };
    img.onload = () => {
      if (this.destroyed) return;
      t.loaded = true;
      img.classList.add('is-loaded');
      this.tileOk++;
      this.requestRender();
    };
    img.onerror = () => {
      if (this.destroyed) return;
      img.style.visibility = 'hidden';
      this.tileErr++;
      this.onTileError();
    };
    img.src = this.tileUrl(prov, z, x, y);
    this.tilePane.appendChild(img);
    this.tiles.set(key, t);
    return t;
  }

  removeTile(key, t) {
    t.img.onload = null;
    t.img.onerror = null;
    t.img.removeAttribute('src');
    t.img.remove();
    this.tiles.delete(key);
  }

  clearTiles() {
    for (const [k, t] of this.tiles) this.removeTile(k, t);
  }

  onTileError() {
    if (this.tileOk > 0 || this.tileErr < 4) return;
    this.clearTiles();
    this.tileErr = 0;
    const next = (this.provider + 1) % TILE_PROVIDERS.length;
    if (next === 0) {
      this.tilesFailed = true;
      this.cb.onTileStatus('failed', TILE_PROVIDERS[0]);
    } else {
      this.provider = next;
      this.cb.onTileStatus('fallback', TILE_PROVIDERS[this.provider]);
    }
    this.requestRender();
  }

  retryTiles() {
    this.clearTiles();
    this.tileOk = 0;
    this.tileErr = 0;
    this.tilesFailed = false;
    this.cb.onTileStatus('retry', TILE_PROVIDERS[this.provider]);
    this.requestRender();
  }

  makeCityMarker() {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ir-mk ir-mk--city';
    b.innerHTML =
      '<span class="ir-mk__pulse"></span><span class="ir-mk__in"><span class="ir-mk__label">Ibagué</span><span class="ir-mk__badge">0</span></span>';
    b.addEventListener('click', () => {
      this.stopIdleSpin();
      this.cb.onCityMarker();
    });
    this.markerPane.appendChild(b);
    return b;
  }

  setProperties(list) {
    this.props = list;
    const ids = new Set(list.map((p) => p.id));
    for (const [id, el] of this.markers) {
      if (!ids.has(id)) {
        el.remove();
        this.markers.delete(id);
      }
    }
    list.forEach((p) => {
      if (this.markers.has(p.id)) return;
      const b = document.createElement('button');
      const op = p.listing_type === 'arriendo' ? 'arriendo' : 'venta';
      b.type = 'button';
      b.className = `ir-mk ir-mk--${op}`;
      const priceLabel = formatShortPrice(p.price, p.location_country, op);
      b.setAttribute('aria-label', `${p.title || ''} ${priceLabel}`);
      b.innerHTML = `<span class="ir-mk__base"></span><span class="ir-mk__in"><span class="ir-mk__dot"></span>${priceLabel}</span>`;
      let lastTrigger = 0;
      let downPt = null;
      const fireSelect = (e) => {
        e.stopPropagation();
        const now = performance.now();
        if (now - lastTrigger < 280) return;
        lastTrigger = now;
        this.cb.onMarkerClick(p.id);
      };
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        downPt = { x: e.clientX, y: e.clientY };
      });
      b.addEventListener('pointerup', (e) => {
        e.stopPropagation();
        if (downPt && Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) < 14) {
          fireSelect(e);
        }
        downPt = null;
      });
      b.addEventListener('click', fireSelect);
      this.markerPane.appendChild(b);
      this.markers.set(p.id, b);
    });
    this.requestRender();
  }

  setSelected(id) {
    this.selectedId = id;
    this.markers.forEach((el, k) => el.classList.toggle('is-selected', k === id));
    this.requestRender();
  }

  updateMarkers() {
    const z = this.view.zoom;
    const showProps =
      z >= MAP_CFG.showPropertiesFrom || this.props.some((p) => p.location_country === 'US' && z >= 4.2);

    const c = this.project(IBAGUE_CENTER.lon, IBAGUE_CENTER.lat);
    const cm = this.cityMarker;
    const cityOn = !showProps && c.v && z >= this.minZoom - 0.01;
    cm.classList.toggle('is-on', cityOn);
    if (cityOn) {
      cm.style.transform = `translate3d(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px,0)`;
      const far = z < 3.4;
      const label = far ? 'Colombia' : 'Ibagué';
      if (cm._label !== label) {
        cm._label = label;
        cm.querySelector('.ir-mk__label').textContent = label;
      }
      const cnt = String(this.props.length);
      if (cm._cnt !== cnt) {
        cm._cnt = cnt;
        cm.querySelector('.ir-mk__badge').textContent = cnt;
      }
    }

    const pts = [];
    this.props.forEach((p) => {
      const el = this.markers.get(p.id);
      if (!el) return;
      const s = this.project(p._coords.lon, p._coords.lat);
      const on = showProps && s.v && s.x > -60 && s.x < this.W + 60 && s.y > -60 && s.y < this.H + 60;
      if (!on) {
        el.classList.remove('is-on');
        el._shown = false;
        return;
      }
      pts.push({ p, el, x: s.x, y: s.y });
    });

    const compact = z < 12.2;
    this.markerPane.classList.toggle('is-compact', compact);
    const radius = compact ? 13 : z < 13.6 ? 46 : 0;
    const clusters = [];

    pts.forEach((pt) => {
      if (pt.p.id === this.selectedId || radius === 0) {
        clusters.push({ x: pt.x, y: pt.y, items: [pt] });
        return;
      }
      const hit = clusters.find(
        (cl) =>
          cl.items[0].p.id !== this.selectedId &&
          (compact
            ? Math.hypot(cl.x - pt.x, cl.y - pt.y) < radius * 2
            : Math.abs(cl.x - pt.x) < radius * 1.7 && Math.abs(cl.y - pt.y) < radius * 0.85)
      );
      if (hit) {
        hit.items.push(pt);
        hit.x = (hit.x * (hit.items.length - 1) + pt.x) / hit.items.length;
        hit.y = (hit.y * (hit.items.length - 1) + pt.y) / hit.items.length;
      } else {
        clusters.push({ x: pt.x, y: pt.y, items: [pt] });
      }
    });

    let ci = 0;
    let stagger = 0;
    clusters.forEach((cl) => {
      if (cl.items.length === 1) {
        const { el, x, y, p } = cl.items[0];
        el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
        el.style.zIndex = Math.round(y) + (p.id === this.selectedId ? 10000 : 0);
        if (!el._shown) {
          el._shown = true;
          el.classList.add('is-on', 'is-enter');
          el.style.setProperty('--d', `${stagger++ * 40}ms`);
          setTimeout(() => el.classList.remove('is-enter'), 900);
        }
        return;
      }
      cl.items.forEach((it) => {
        it.el.classList.remove('is-on');
        it.el._shown = false;
      });
      let el = this.clusterPool[ci];
      if (!el) {
        el = document.createElement('button');
        el.type = 'button';
        el.className = 'ir-mk ir-mk--cluster';
        el.innerHTML = '<span class="ir-mk__in"></span>';
        let lastClusterTap = 0;
        let clusterDown = null;
        const fireCluster = (e) => {
          e.stopPropagation();
          const now = performance.now();
          if (now - lastClusterTap < 280) return;
          lastClusterTap = now;
          const d = el._data;
          if (d) this.cb.onCluster(d);
        };
        el.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          clusterDown = { x: e.clientX, y: e.clientY };
        });
        el.addEventListener('pointerup', (e) => {
          e.stopPropagation();
          if (clusterDown && Math.hypot(e.clientX - clusterDown.x, e.clientY - clusterDown.y) < 14) {
            fireCluster(e);
          }
          clusterDown = null;
        });
        el.addEventListener('click', fireCluster);
        this.markerPane.appendChild(el);
        this.clusterPool[ci] = el;
      }
      ci++;
      el._data = { x: cl.x, y: cl.y, ids: cl.items.map((i) => i.p.id) };
      const txt = String(cl.items.length);
      if (el._txt !== txt) {
        el._txt = txt;
        el.firstChild.textContent = txt;
      }
      el.classList.add('is-on');
      el.style.transform = `translate3d(${cl.x.toFixed(1)}px,${cl.y.toFixed(1)}px,0)`;
      el.style.zIndex = Math.round(cl.y) + 500;
    });
    for (let i = ci; i < this.clusterPool.length; i++) {
      this.clusterPool[i].classList.remove('is-on');
    }
  }
}

const GlobeMapExplorer = ({ properties = [], hasDemoData = false, onExploreClick, focusRequest, isPreloading = false }) => {
  const { t, locale } = useLanguage();
  const { isLight } = useTheme();
  const heroRef = useRef(null);
  const stageRef = useRef(null);
  const surfaceRef = useRef(null);
  const starsRef = useRef(null);
  const canvasRef = useRef(null);
  const overlayRef = useRef(null);
  const tilePaneRef = useRef(null);
  const markerPaneRef = useRef(null);
  const engineRef = useRef(null);
  const wheelTimerRef = useRef(null);

  const [selectedId, setSelectedId] = useState(null);
  const [activeBarrio, setActiveBarrio] = useState('all');
  const [mapStyle, setMapStyle] = useState('street');
  const [zoom, setZoom] = useState(2);
  const [minZoom, setMinZoom] = useState(1.5);
  const [altitudeText, setAltitudeText] = useState('');
  const [tileLoading, setTileLoading] = useState(false);
  const [tileNotice, setTileNotice] = useState('');
  const [attribHtml, setAttribHtml] = useState('Natural Earth · Esri');
  const [wheelHintOn, setWheelHintOn] = useState(false);
  const [interacted, setInteracted] = useState(false);

  const geo = useMemo(
    () => ({
      land: decodeLayer(GEO_RAW.land, 100),
      borders: decodeLayer(GEO_RAW.borders, 100),
      colombia: decodeLayer(GEO_RAW.colombia, 100),
      deps: decodeLayer(GEO_RAW.deps, 1000),
      tolima: decodeLayer(GEO_RAW.tolima, 1000),
      graticule: makeGraticule(),
    }),
    []
  );

  const enrichedProps = useMemo(
    () =>
      properties.map((p) => ({
        ...p,
        _coords: resolvePropertyCoords(p),
      })),
    [properties]
  );

  const enrichedPropsRef = useRef(enrichedProps);
  enrichedPropsRef.current = enrichedProps;

  const selectedProperty = useMemo(
    () => enrichedProps.find((p) => p.id === selectedId) || null,
    [enrichedProps, selectedId]
  );

  const goLevel = (level) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.stopIdleSpin();
    setActiveBarrio('all');

    if (level === 0) {
      setSelectedId(null);
      engine.setSelected(null);
      engine.flyTo({ lon: MAP_CFG.intro.lon, lat: MAP_CFG.intro.lat, zoom: engine.minZoom });
    } else if (level === 1) {
      setSelectedId(null);
      engine.setSelected(null);
      engine.flyTo(engine.fit(layerBBox(geo.colombia), 36, 6.8));
    } else if (level === 2) {
      setSelectedId(null);
      engine.setSelected(null);
      engine.flyTo(engine.fit(layerBBox(geo.tolima), 36, 9));
    } else if (level >= 3) {
      setSelectedId(null);
      engine.setSelected(null);
      const currentProps = enrichedPropsRef.current;
      const ibagueProps = currentProps.filter((p) =>
        String(p.location_city || '').toLowerCase().includes('ibag')
      );
      if (ibagueProps.length > 0) {
        const b = [180, 90, -180, -90];
        ibagueProps.forEach((p) => {
          b[0] = Math.min(b[0], p._coords.lon);
          b[1] = Math.min(b[1], p._coords.lat);
          b[2] = Math.max(b[2], p._coords.lon);
          b[3] = Math.max(b[3], p._coords.lat);
        });
        const pad = ibagueProps.length === 1 ? 0.025 : 0.012;
        b[0] -= pad;
        b[1] -= pad;
        b[2] += pad;
        b[3] += pad;
        engine.flyTo(engine.fit(b, 40, MAP_CFG.cityMaxZoom, 80));
      } else {
        engine.flyTo({ lon: IBAGUE_CENTER.lon, lat: IBAGUE_CENTER.lat, zoom: 13.2 });
      }
    }
  };

  const jumpToBarrio = (name) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.stopIdleSpin();
    setInteracted(true);
    setSelectedId(null);
    engine.setSelected(null);
    setActiveBarrio(name);

    if (name === 'all') {
      engine.flyTo({ lon: IBAGUE_CENTER.lon, lat: IBAGUE_CENTER.lat, zoom: 13.0 }, { duration: 750 });
      return;
    }
    const coords = BARRIOS_IBAGUE[name];
    if (coords) {
      engine.flyTo({ lon: coords.lon, lat: coords.lat, zoom: 15.0 }, { duration: 750 });
    }
  };

  const selectProperty = (id, shouldFly = true) => {
    const p = enrichedPropsRef.current.find((x) => x.id === id);
    const engine = engineRef.current;
    if (!p || !engine) return;
    engine.stopIdleSpin();
    setSelectedId(id);
    engine.setSelected(id);
    if (shouldFly) {
      engine.flyTo(engine.centerFor(p._coords.lon, p._coords.lat, MAP_CFG.propertyZoom), {
        duration: 850,
      });
    }
  };

  const jumpToUS = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.stopIdleSpin();
    setInteracted(true);
    setSelectedId(null);
    engine.setSelected(null);
    engine.flyTo({ lon: -95.7, lat: 37.1, zoom: 3.6 }, { duration: 1000 });
  };

  const handleStyleChange = (styleId) => {
    setMapStyle(styleId);
    const idx = styleId === 'satellite' ? 1 : 0;
    engineRef.current?.setProvider(idx);
  };

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const engine = new GlobeEngine({
      stage,
      surface: surfaceRef.current,
      stars: starsRef.current,
      canvas: canvasRef.current,
      overlayCanvas: overlayRef.current,
      tilePane: tilePaneRef.current,
      markerPane: markerPaneRef.current,
      geo,
      callbacks: {
        onInteract: () => setInteracted(true),
        onWheelHint: () => {
          setWheelHintOn(true);
          clearTimeout(wheelTimerRef.current);
          wheelTimerRef.current = setTimeout(() => setWheelHintOn(false), 1600);
        },
        onReset: () => goLevel(0),
        onRegion: (region) => {
          if (region === 'colombia') goLevel(1);
          else if (region === 'tolima') goLevel(2);
          else goLevel(3);
        },
        onCityMarker: () => {
          setInteracted(true);
          const eng = engineRef.current;
          if (!eng) return;
          if (eng.view.zoom < 3.4) goLevel(1);
          else goLevel(3);
        },
        onMarkerClick: (id) => selectProperty(id, true),
        onCluster: (d) => {
          const eng = engineRef.current;
          if (!eng) return;
          eng.stopIdleSpin();
          setInteracted(true);
          setSelectedId(null);
          eng.setSelected(null);
          const items = enrichedPropsRef.current.filter((p) => d.ids.includes(p.id));
          if (!items.length) return;
          const b = [180, 90, -180, -90];
          let sumLon = 0;
          let sumLat = 0;
          items.forEach((p) => {
            sumLon += p._coords.lon;
            sumLat += p._coords.lat;
            b[0] = Math.min(b[0], p._coords.lon);
            b[1] = Math.min(b[1], p._coords.lat);
            b[2] = Math.max(b[2], p._coords.lon);
            b[3] = Math.max(b[3], p._coords.lat);
          });
          const span = Math.max(b[2] - b[0], b[3] - b[1]);
          if (eng.view.zoom >= MAP_CFG.maxZoom - 0.5 || span < 0.0005) {
            selectProperty(items[0].id, true);
            return;
          }
          const geoPad = 0.0018;
          b[0] -= geoPad;
          b[1] -= geoPad;
          b[2] += geoPad;
          b[3] += geoPad;
          const fitted = eng.fit(b, isDesktop() ? 44 : 24, MAP_CFG.maxZoom, isDesktop() ? 70 : 120);
          const targetZoom = clamp(
            Math.max(fitted.zoom, eng.view.zoom + 1.8, 14.3),
            eng.minZoom,
            MAP_CFG.maxZoom
          );
          const target =
            targetZoom > fitted.zoom + 0.15
              ? { lon: sumLon / items.length, lat: sumLat / items.length, zoom: targetZoom }
              : { ...fitted, zoom: targetZoom };
          eng.flyTo(target, { duration: 680 });
        },
        onTileLoading: (loading) => setTileLoading(loading),
        onTileStatus: (status, prov) => {
          if (status === 'fallback') {
            setTileNotice('noticeFallback');
            setAttribHtml(prov.attribution);
          } else if (status === 'failed') {
            setTileNotice('noticeOffline');
            setAttribHtml('Natural Earth');
          } else {
            setTileNotice('');
            setAttribHtml(prov.attribution);
          }
        },
        onView: (v, mz, inst) => {
          setZoom(v.zoom);
          setMinZoom(mz);
          const mpp = (156543.03 * Math.cos(v.lat * D2R)) / Math.pow(2, v.zoom);
          const alt = (mpp * (inst?.H || 600)) / 1.15;
          const formatted =
            alt > 10000
              ? `${Math.round(alt / 1000).toLocaleString(locale)} km`
              : alt > 1000
              ? `${(alt / 1000).toFixed(1).replace('.', ',')} km`
              : `${Math.round(alt / 10) * 10} m`;
          setAltitudeText(formatted);
          setAttribHtml(
            v.zoom >= MAP_CFG.switchZoom && inst && !inst.tilesFailed
              ? TILE_PROVIDERS[inst.provider].attribution
              : 'Natural Earth · Esri'
          );
          if (heroRef.current) {
            const midThreshold = Math.max(2.75, mz + 0.7);
            const deepThreshold = Math.max(3.2, mz + 1.2);
            heroRef.current.classList.toggle('is-mid', v.zoom >= midThreshold);
            heroRef.current.classList.toggle('is-deep', v.zoom >= deepThreshold);
          }
        },
      },
    });

    engineRef.current = engine;
    engine.setProperties(enrichedPropsRef.current);

    // Subtle initial intro rotation toward Americas / Colombia
    const introTimer = setTimeout(() => {
      if (engineRef.current && !engineRef.current.destroyed) {
        const targetZoom = isDesktop()
          ? Math.max(engine.minZoom + 0.12, 2.05)
          : engine.minZoom + 0.06;
        engine.flyTo({ lon: -74.5, lat: 6.5, zoom: targetZoom }, { duration: 1600 });
      }
    }, 300);

    const ro = new ResizeObserver(() => engine.resize());
    ro.observe(stage);

    return () => {
      clearTimeout(introTimer);
      clearTimeout(wheelTimerRef.current);
      ro.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo]);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setProperties(enrichedProps);
      if (selectedId && !enrichedProps.some((p) => p.id === selectedId)) {
        setSelectedId(null);
        engineRef.current.setSelected(null);
      }
    }
  }, [enrichedProps, selectedId]);

  useEffect(() => {
    if (focusRequest?.id) {
      selectProperty(focusRequest.id, true);
    } else if (focusRequest?.type === 'fit-all') {
      goLevel(3);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest]);

  const currentLevel = zoom < 3.4 ? 0 : zoom < 5.6 ? 1 : zoom < 8.4 ? 2 : zoom < 13.6 ? 3 : 4;
  const pct = clamp((zoom - minZoom) / Math.max(0.1, MAP_CFG.maxZoom - minZoom), 0, 1);

  const selectedIndex = selectedProperty
    ? enrichedProps.findIndex((p) => p.id === selectedProperty.id)
    : -1;

  const cycleProperty = (delta) => {
    if (!enrichedProps.length || selectedIndex < 0) return;
    const nextIdx = (selectedIndex + delta + enrichedProps.length) % enrichedProps.length;
    selectProperty(enrichedProps[nextIdx].id, true);
  };

  const hintText = !interacted
    ? currentLevel === 0
      ? t('map.hintGlobe')
      : currentLevel === 1
      ? t('map.hintColombia')
      : currentLevel === 2
      ? t('map.hintTolima')
      : t('map.hintCity')
    : '';

  const crumbs = [
    { level: 0, label: t('map.crumbEarth') },
    { level: 1, label: 'Colombia' },
    { level: 2, label: 'Tolima' },
    { level: 3, label: 'Ibagué' },
    ...(currentLevel >= 4 ? [{ level: 4, label: t('map.crumbNeighborhood') }] : []),
  ];

  const isFlatMode = zoom >= MAP_CFG.switchZoom;
  const showBarrios = zoom >= MAP_CFG.showPropertiesFrom;
  const showStrip = showBarrios && !selectedProperty && enrichedProps.length > 0;

  useEffect(() => {
    document.body.classList.toggle('ir-map-strip-open', Boolean(showStrip));
    document.body.classList.toggle('ir-map-card-open', Boolean(selectedProperty));
    return () => {
      document.body.classList.remove('ir-map-strip-open', 'ir-map-card-open');
    };
  }, [showStrip, selectedProperty]);

  const useStripScroll = (active, itemCount) => {
    const ref = useRef(null);
    const [arrows, setArrows] = useState({ prev: false, next: false });

    const update = useCallback(() => {
      const el = ref.current;
      if (!el) return;
      const prev = el.scrollLeft > 4;
      const next = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setArrows((s) => (s.prev === prev && s.next === next ? s : { prev, next }));
    }, []);

    useEffect(() => {
      if (!active) return;
      const raf = requestAnimationFrame(update);
      const t1 = setTimeout(update, 200);
      window.addEventListener('resize', update);
      return () => {
        cancelAnimationFrame(raf);
        clearTimeout(t1);
        window.removeEventListener('resize', update);
      };
    }, [active, itemCount, update]);

    const scrollBy = useCallback(
      (delta) => {
        const el = ref.current;
        if (!el) return;
        const dir = delta < 0 ? -1 : 1;
        const step = Math.max(Math.abs(delta), Math.round(el.clientWidth * 0.78));
        el.scrollTo({ left: Math.max(0, el.scrollLeft + dir * step), behavior: 'smooth' });
        setTimeout(update, 360);
      },
      [update]
    );

    return { ref, arrows, update, scrollBy };
  };

  const barrioCount = Object.keys(BARRIOS_IBAGUE).length;
  const barrioStrip = useStripScroll(showBarrios, barrioCount);
  const propStrip = useStripScroll(showStrip, enrichedProps.length);

  const scrollToSearchSection = () => {
    document.getElementById('buscar')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="ir-globe-shell overflow-hidden">
      <motion.section
        className="ir-globe-hero"
        ref={heroRef}
        id="explorar"
        aria-label={t('map.ariaLabel')}
        initial={{ scale: 0.97 }}
        animate={{ scale: isPreloading ? 0.97 : 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="ir-globe-hero__copy">
        <div className="ir-hero-brand-row">
          <div className="ir-hero-brand-lockup">
            <span className="ir-hero-medallion">
              <img src="/inmoraiz-emblem.png" alt="Inmoraiz" />
            </span>
            <span className="ir-hero-wordmark" aria-label="Inmoraiz">
              <span className="text-white">inmo</span>
              <span className="text-[#4ade80] relative inline-block">
                rai
                <span className="relative inline-block">
                  z
                  <svg
                    viewBox="0 0 24 16"
                    className="ir-hero-leaf"
                    aria-hidden="true"
                  >
                    <path
                      d="M11 14C9.5 8.5 5.2 4.5 1 3.5c1.8 5.2 5.4 8.8 10 10.5Z"
                      fill="#7FCE1D"
                    />
                    <path
                      d="M12.5 14C14.2 7.8 18.6 3.2 23 1.8c-1.4 5.8-5.1 10.2-10.5 12.2Z"
                      fill="#4ade80"
                    />
                  </svg>
                </span>
              </span>
            </span>
          </div>
          <div className="ir-hero-badge">
            <span className="ir-hero-badge__dot" aria-hidden="true" />
            <span>{t('map.liveBadgeShort', { count: enrichedProps.length })}</span>
          </div>
        </div>
        <p className="ir-globe-hero__slogan">{t('brand.slogan')}</p>
        <h1>
          <span className="block text-white">{t('home.heroTitleLine1')}</span>
          <span className="block ir-hero-headline-accent">{t('home.heroTitleLine2')}</span>
        </h1>
        <p className="ir-globe-hero__lead">{t('home.heroSubtitle')}</p>
        <div className="ir-globe-hero__actions">
          <Button
            type="button"
            size="lg"
            className="ir-hero-btn-primary rounded-full bg-gradient-to-r from-[#27A719] to-[#2fc41e] hover:from-[#229616] hover:to-[#27A719] text-white font-bold px-7 h-12 gap-2 shadow-[0_0_28px_-4px_rgba(47,196,30,0.68)] transition-all hover:-translate-y-0.5 active:scale-95"
            onClick={() => {
              setInteracted(true);
              goLevel(3);
              onExploreClick?.();
            }}
          >
            <span>{t('map.ctaExplore')}</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={scrollToSearchSection}
            className="ir-hero-btn-secondary hidden lg:inline-flex items-center gap-2 rounded-full border-white/25 bg-white/[0.08] backdrop-blur-md text-white hover:bg-white/15 hover:text-white font-semibold px-6 h-12 transition-all hover:-translate-y-0.5"
          >
            <span>{t('map.ctaSearch')}</span>
            <ArrowDown className="w-4 h-4 ir-scroll-bounce" />
          </Button>
          <button
            type="button"
            onClick={scrollToSearchSection}
            aria-label={t('map.ctaSearch')}
            title={t('map.ctaSearch')}
            className="ir-mobile-down-btn inline-flex lg:hidden items-center justify-center gap-1.5 h-10 px-4 rounded-full border border-white/30 bg-white/12 backdrop-blur-md text-white text-xs font-bold shadow-md active:scale-95 transition-all"
          >
            <ChevronDown className="w-4 h-4 ir-scroll-bounce text-[#7FCE1D]" />
          </button>
        </div>
        <div className="ir-hero-quick">
          <button
            type="button"
            className="ir-hero-chip"
            onClick={() => {
              setInteracted(true);
              goLevel(3);
            }}
          >
            Ibagué
          </button>
          <button
            type="button"
            className="ir-hero-chip"
            onClick={() => {
              setInteracted(true);
              goLevel(1);
            }}
          >
            Colombia
          </button>
          <button type="button" className="ir-hero-chip" onClick={jumpToUS}>
            {t('map.quickUS')}
          </button>
        </div>
        <div className="ir-hero-pillars" aria-label="Inmoraiz">
          <span className="ir-hero-pillar">
            <span className="ir-hero-pillar__icon ir-hero-pillar__icon--green">
              <Home className="w-3.5 h-3.5" />
            </span>
            <span>{t('map.pillarSale')}</span>
          </span>
          <span className="ir-hero-pillars__sep" aria-hidden="true" />
          <span className="ir-hero-pillar">
            <span className="ir-hero-pillar__icon ir-hero-pillar__icon--blue">
              <KeyRound className="w-3.5 h-3.5" />
            </span>
            <span>{t('map.pillarRent')}</span>
          </span>
          <span className="ir-hero-pillars__sep" aria-hidden="true" />
          <span className="ir-hero-pillar">
            <span className="ir-hero-pillar__icon ir-hero-pillar__icon--green">
              <Handshake className="w-3.5 h-3.5" />
            </span>
            <span>{t('map.pillarTrust')}</span>
          </span>
        </div>
      </div>

      <div className="ir-stage" ref={stageRef}>
        <canvas className="ir-stage__stars" ref={starsRef} aria-hidden="true" />
        <div
          className="ir-map-surface"
          ref={surfaceRef}
          tabIndex={0}
          role="application"
          aria-label={t('map.ariaLabel')}
        >
          <canvas className="ir-map-canvas" ref={canvasRef} aria-hidden="true" />
          <div className="ir-map-tiles" ref={tilePaneRef} aria-hidden="true" />
          <canvas className="ir-map-overlay" ref={overlayRef} aria-hidden="true" />
        </div>
        <div className="ir-map-markers" ref={markerPaneRef} />
        <div className="ir-globe-hero__scrim" aria-hidden="true" />

        <div className="ir-map-ui">
          <div className="ir-crumbs">
            <div className="ir-crumbs__row">
              <nav className="ir-crumbs__bar ir-glass ir-glass--auto" aria-label={t('map.crumbLabel')}>
                {crumbs.map((c, idx) => (
                  <React.Fragment key={c.level}>
                    {idx > 0 && <span className="ir-crumb-sep" aria-hidden="true">›</span>}
                    <button
                      type="button"
                      className={`ir-crumb ${currentLevel === c.level ? 'is-current' : ''}`}
                      onClick={() => {
                        setInteracted(true);
                        goLevel(c.level);
                      }}
                    >
                      {c.label}
                    </button>
                  </React.Fragment>
                ))}
              </nav>

              {isFlatMode && (
                <div className="ir-style-toggle ir-glass" role="group" aria-label="Map style">
                  <button
                    type="button"
                    className={`ir-style-btn ${mapStyle === 'street' ? 'is-active' : ''}`}
                    onClick={() => handleStyleChange('street')}
                  >
                    {t('map.styleStreet')}
                  </button>
                  <button
                    type="button"
                    className={`ir-style-btn ${mapStyle === 'satellite' ? 'is-active' : ''}`}
                    onClick={() => handleStyleChange('satellite')}
                  >
                    {t('map.styleSatellite')}
                  </button>
                </div>
              )}
            </div>

            <span className="ir-altitude ir-glass ir-glass--auto">
              {t('map.altitude', { distance: altitudeText })}
            </span>

            {showBarrios && (
              <div className="ir-barrio-wrap">
                {barrioStrip.arrows.prev && (
                  <button
                    type="button"
                    className="ir-barrio-arrow ir-barrio-arrow--prev"
                    onClick={() => barrioStrip.scrollBy(-220)}
                    aria-label={t('common.previous')}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                )}
                <div
                  ref={barrioStrip.ref}
                  onScroll={barrioStrip.update}
                  className={`ir-barrio-bar ${barrioStrip.arrows.prev ? 'has-prev' : ''} ${
                    barrioStrip.arrows.next ? 'has-next' : ''
                  }`}
                  role="navigation"
                  aria-label="Ibagué neighborhoods"
                >
                  <button
                    type="button"
                    className={`ir-barrio-pill ${activeBarrio === 'all' ? 'is-active' : ''}`}
                    onClick={() => jumpToBarrio('all')}
                  >
                    {t('map.allIbague')}
                  </button>
                  {Object.keys(BARRIOS_IBAGUE).map((barrio) => (
                    <button
                      key={barrio}
                      type="button"
                      className={`ir-barrio-pill ${activeBarrio === barrio ? 'is-active' : ''}`}
                      onClick={() => jumpToBarrio(barrio)}
                    >
                      {barrio}
                    </button>
                  ))}
                </div>
                {barrioStrip.arrows.next && (
                  <button
                    type="button"
                    className="ir-barrio-arrow ir-barrio-arrow--next"
                    onClick={() => barrioStrip.scrollBy(220)}
                    aria-label={t('common.next')}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="ir-controls">
            <div className="ir-ctl-group ir-glass ir-glass--auto">
              <button
                type="button"
                className="ir-ctl"
                onClick={() => {
                  setInteracted(true);
                  engineRef.current?.zoomBy(1);
                }}
                aria-label={t('map.zoomIn')}
              >
                <Plus className="w-5 h-5" />
              </button>
              <button
                type="button"
                className="ir-ctl"
                onClick={() => {
                  setInteracted(true);
                  engineRef.current?.zoomBy(-1);
                }}
                aria-label={t('map.zoomOut')}
              >
                <Minus className="w-5 h-5" />
              </button>
            </div>
            <div className="ir-gauge ir-glass ir-glass--auto" aria-hidden="true">
              <div className="ir-gauge__track">
                <div className="ir-gauge__fill" style={{ height: `${Math.round(pct * 100)}%` }} />
              </div>
            </div>
            <div className="ir-ctl-group ir-glass ir-glass--auto">
              <button
                type="button"
                className="ir-ctl"
                onClick={() => {
                  setInteracted(true);
                  goLevel(3);
                }}
                aria-label={t('map.goCity')}
                title={t('map.goCity')}
              >
                <Crosshair className="w-5 h-5" />
              </button>
              <button
                type="button"
                className="ir-ctl"
                onClick={() => {
                  setInteracted(true);
                  goLevel(0);
                }}
                aria-label={t('map.resetGlobe')}
                title={t('map.resetGlobe')}
              >
                <Globe className="w-5 h-5" />
              </button>
            </div>
          </div>

          {tileLoading && isFlatMode && (
            <div className="ir-tile-loading ir-glass" aria-hidden="true">
              <span className="ir-spinner" />
              <span>{t('map.loadingStreets')}</span>
            </div>
          )}

          {tileNotice && (
            <div className="ir-notice ir-glass" role="status">
              <span>{t(`map.${tileNotice}`)}</span>
              <button type="button" onClick={() => engineRef.current?.retryTiles()}>
                {t('map.retry')}
              </button>
            </div>
          )}

          {hintText && !selectedProperty && currentLevel > 0 && (
            <p className="ir-map-hint ir-glass ir-glass--auto">{hintText}</p>
          )}

          <div className={`ir-wheel-hint ${wheelHintOn ? 'is-on' : ''}`} aria-hidden="true">
            {t('map.wheelHint')}
          </div>

          {showStrip && (
            <div className="ir-strip-wrap">
              {propStrip.arrows.prev && (
                <button
                  type="button"
                  className="ir-strip-arrow ir-strip-arrow--prev"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    propStrip.scrollBy(-310);
                  }}
                  aria-label={t('common.previous')}
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <div
                ref={propStrip.ref}
                className={`ir-strip ${propStrip.arrows.prev ? 'has-prev' : ''} ${
                  propStrip.arrows.next ? 'has-next' : ''
                }`}
                onScroll={propStrip.update}
                aria-label={t('map.stripLabel')}
              >
                {enrichedProps.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="ir-mini"
                    onClick={() => selectProperty(p.id, true)}
                  >
                    <img
                      src={getPropertyImage(p)}
                      alt={p.title || ''}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_IMAGE;
                      }}
                    />
                    <span className="min-w-0">
                      <span className="block font-bold text-sm text-navy truncate">
                        {formatFullPrice(p.price, p.location_country)}
                      </span>
                      <span className="block text-xs text-muted-foreground truncate">
                        {p.location_neighborhood || p.location_city} · {p.bedrooms || 0} {t('map.bedsShort')}
                      </span>
                      <span
                        className={`inline-block text-[11px] font-bold mt-0.5 ${
                          isLight
                            ? p.listing_type === 'arriendo'
                              ? 'text-brand-blue'
                              : 'text-brand-green-ink'
                            : p.listing_type === 'arriendo'
                            ? 'text-amber-300'
                            : 'text-cyan-400'
                        }`}
                      >
                        {p.listing_type === 'arriendo' ? t('detail.rent') : t('detail.sale')}
                      </span>
                    </span>
                  </button>
                ))}
              </div>

              {propStrip.arrows.next && (
                <button
                  type="button"
                  className="ir-strip-arrow ir-strip-arrow--next"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    propStrip.scrollBy(310);
                  }}
                  aria-label={t('common.next')}
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
          )}

          {selectedProperty && (
            <article className="ir-map-card" aria-live="polite">
              <div className="relative">
                <img
                  src={getPropertyImage(selectedProperty)}
                  alt={selectedProperty.title || ''}
                  className="w-full h-36 md:h-44 object-cover"
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_IMAGE;
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null);
                    engineRef.current?.setSelected(null);
                  }}
                  aria-label={t('map.closeCard')}
                  className={`absolute right-2.5 top-2.5 w-9 h-9 rounded-full backdrop-blur-md shadow-md flex items-center justify-center transition-colors ${
                    isLight
                      ? 'bg-white/95 text-[#073B70] hover:bg-white'
                      : 'bg-black/75 border border-white/15 text-white hover:bg-black hover:border-cyan-400/50'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="absolute left-3 top-3 flex gap-1.5">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold shadow ${
                      isLight
                        ? selectedProperty.listing_type === 'arriendo'
                          ? 'bg-brand-blue text-white'
                          : 'bg-primary text-white'
                        : selectedProperty.listing_type === 'arriendo'
                        ? 'bg-amber-400 text-black'
                        : 'bg-cyan-400 text-black'
                    }`}
                  >
                    {selectedProperty.listing_type === 'arriendo' ? t('detail.rent') : t('detail.sale')}
                  </span>
                  {selectedProperty._demo && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-navy-900/85 text-white">
                      Demo
                    </span>
                  )}
                </div>
              </div>
              <div className="p-4">
                <p className="font-display text-xl font-extrabold text-navy leading-tight">
                  {formatFullPrice(selectedProperty.price, selectedProperty.location_country)}
                  {selectedProperty.listing_type === 'arriendo' && (
                    <span className="text-xs font-semibold text-muted-foreground ml-1">
                      {t('common.perMonth')}
                    </span>
                  )}
                </p>
                <h3 className={`font-semibold text-sm truncate mt-0.5 ${isLight ? 'text-[#0B192C]' : 'text-white'}`}>
                  {selectedProperty.title}
                </h3>
                <p className="text-xs text-muted-foreground truncate">
                  {[selectedProperty.location_neighborhood, selectedProperty.location_city]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                <div className={`flex items-center gap-4 text-xs text-muted-foreground mt-3 pt-3 border-t ${isLight ? 'border-slate-200' : 'border-white/10'}`}>
                  <span className="inline-flex items-center gap-1">
                    <Bed className={`w-3.5 h-3.5 ${isLight ? 'text-brand-blue' : 'text-cyan-400'}`} /> {selectedProperty.bedrooms || 0}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Bath className={`w-3.5 h-3.5 ${isLight ? 'text-brand-blue' : 'text-cyan-400'}`} /> {selectedProperty.bathrooms || 0}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Maximize className={`w-3.5 h-3.5 ${isLight ? 'text-brand-blue' : 'text-amber-400'}`} /> {selectedProperty.area || 0} m²
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  {!selectedProperty._demo && (
                    <Link to={`/property/${selectedProperty.id}`} className="flex-1">
                      <Button
                        size="sm"
                        className={`w-full rounded-full font-bold gap-1.5 ${
                          isLight
                            ? 'bg-[#073B70] hover:bg-[#04223F] text-white'
                            : 'bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 text-black'
                        }`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        {t('map.viewListing')}
                      </Button>
                    </Link>
                  )}
                  <a
                    href={buildWhatsAppLink(
                      t('map.waMessage', {
                        title: selectedProperty.title || '',
                        location:
                          selectedProperty.location_neighborhood || selectedProperty.location_city || '',
                        price: formatFullPrice(selectedProperty.price, selectedProperty.location_country),
                      })
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={selectedProperty._demo ? 'flex-1' : ''}
                  >
                    <Button
                      size="sm"
                      className={`rounded-full bg-[#25D366] hover:bg-[#1fb858] text-white gap-1.5 ${
                        selectedProperty._demo ? 'w-full' : ''
                      }`}
                    >
                      <WhatsAppIcon className="w-4 h-4" />
                      WhatsApp
                    </Button>
                  </a>
                </div>
                {enrichedProps.length > 1 && (
                  <div className="flex items-center justify-between mt-2.5 text-xs text-muted-foreground">
                    <button
                      type="button"
                      onClick={() => cycleProperty(-1)}
                      className="inline-flex items-center gap-0.5 text-brand-blue font-semibold hover:underline"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> {t('common.previous')}
                    </button>
                    <span>
                      {selectedIndex + 1} / {enrichedProps.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => cycleProperty(1)}
                      className="inline-flex items-center gap-0.5 text-brand-blue font-semibold hover:underline"
                    >
                      {t('common.next')} <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </article>
          )}

          {hasDemoData && <span className="ir-demo-flag">{t('map.demoFlag')}</span>}
          <div className="ir-attrib" dangerouslySetInnerHTML={{ __html: attribHtml }} />
        </div>
      </div>

      <button
        type="button"
        onClick={scrollToSearchSection}
        className="ir-scroll-down"
        aria-label={t('map.ctaSearch')}
        title={t('map.ctaSearch')}
      >
        <ChevronDown className="w-5 h-5 ir-scroll-bounce" />
      </button>
      </motion.section>
    </div>
  );
};

export default GlobeMapExplorer;
