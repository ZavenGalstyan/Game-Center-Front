/**
 * Supermarket Rush — small procedural canvas textures (generated once and
 * cached): stocked-shelf facings for the decorative gondola runs, the wire
 * mesh of the shopping carts, product package labels and the floor tiles.
 * Each is tiny (≤256 px) so they cost next to nothing in memory or upload.
 */
import * as THREE from "three";

const cache = new Map();

function canvasTexture(key, w, h, draw, setup) {
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  setup?.(tex);
  cache.set(key, tex);
  return tex;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const PACK_COLORS = {
  breakfast: ["#e2b23c", "#c0392b", "#d9a05b", "#3d2618", "#f2e2b8", "#2f6d3a"],
  drinks: ["#c0392b", "#e08b1e", "#2f8fc4", "#bfe3ee", "#4f9d5b", "#f2c230"],
  snacks: ["#e8c33e", "#2f5fa8", "#5a3320", "#d0452f", "#8a4fae", "#f08a24"],
  household: ["#f4f1ea", "#4f9d5b", "#2f8fc4", "#7bc4d9", "#e06d9a", "#f2c230"],
  dairy: ["#f7f7f2", "#3b82c4", "#f0c94d", "#c4527a", "#e9eef2", "#78b04a"],
};

/**
 * One gondola section's worth of stocked product facings (4 shelf rows),
 * tiled horizontally along filler runs. `aisle` picks the palette.
 */
export function stockTexture(aisle = "snacks") {
  const palette = PACK_COLORS[aisle] || PACK_COLORS.snacks;
  return canvasTexture(`stock-${aisle}`, 256, 256, (ctx, w, h) => {
    const r = rng(aisle.length * 977 + aisle.charCodeAt(0) * 31);
    ctx.fillStyle = aisle === "dairy" ? "#dbe7ee" : "#ece8e0";
    ctx.fillRect(0, 0, w, h);
    const rows = 4;
    const rowH = h / rows;
    for (let row = 0; row < rows; row++) {
      const base = (row + 1) * rowH - 10;
      let x = 2;
      while (x < w - 6) {
        const pw = 14 + Math.floor(r() * 16);
        const ph = rowH * (0.48 + r() * 0.36);
        const color = palette[Math.floor(r() * palette.length)];
        const n = 1 + Math.floor(r() * 3); // a few identical facings in a row
        for (let k = 0; k < n && x < w - 6; k++) {
          const cw = Math.min(pw, w - 4 - x);
          ctx.fillStyle = color;
          ctx.fillRect(x, base - ph, cw - 2, ph);
          // label band + a light edge so packs read as separate items
          ctx.fillStyle = "rgba(255,255,255,0.75)";
          ctx.fillRect(x + 2, base - ph * 0.62, cw - 6, ph * 0.2);
          ctx.fillStyle = "rgba(0,0,0,0.14)";
          ctx.fillRect(x + cw - 4, base - ph, 2, ph);
          x += cw;
        }
        x += 2;
      }
      // shelf board + price strip
      ctx.fillStyle = "#b9bec6";
      ctx.fillRect(0, base, w, 4);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, base + 4, w, 6);
      ctx.fillStyle = "#f2c230";
      for (let t = 10; t < w; t += 44) ctx.fillRect(t, base + 4, 14, 6);
    }
  }, (tex) => {
    tex.wrapS = THREE.RepeatWrapping;
  });
}

/** Transparent wire grid for cart baskets (used with alphaTest). */
export function wireTexture() {
  return canvasTexture("wire", 64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = "#d9dee3";
    ctx.lineWidth = 3;
    for (let i = 0; i <= w; i += 8) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
  }, (tex) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
  });
}

/** Package art for one product: base colour, white label band, brand mark. */
export function productLabelTexture(productId, color) {
  return canvasTexture(`label-${productId}`, 64, 64, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    const light = isLight(color);
    ctx.fillStyle = light ? "rgba(0,0,0,0.10)" : "rgba(255,255,255,0.16)";
    ctx.fillRect(0, 0, w, h * 0.18);
    ctx.fillStyle = light ? "#2f8fc4" : "#ffffff";
    ctx.fillRect(0, h * 0.36, w, h * 0.3);
    ctx.fillStyle = light ? "#ffffff" : color;
    ctx.font = "bold 18px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(productId.slice(0, 1).toUpperCase(), w / 2, h * 0.52);
    ctx.fillStyle = light ? "rgba(0,0,0,0.18)" : "rgba(0,0,0,0.22)";
    ctx.fillRect(0, h * 0.86, w, h * 0.14);
  });
}

function isLight(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return r * 0.299 + g * 0.587 + b * 0.114 > 186;
}

/** Polished vinyl floor tiles with a subtle two-tone checker. */
export function floorTexture() {
  return canvasTexture("floor", 256, 256, (ctx, w, h) => {
    const t = w / 2;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? "#e9e6df" : "#f4f2ed";
        ctx.fillRect(i * t, j * t, t, t);
      }
    }
    const r = rng(7);
    for (let k = 0; k < 220; k++) {
      ctx.fillStyle = `rgba(120,110,95,${0.05 + r() * 0.06})`;
      ctx.fillRect(r() * w, r() * h, 2, 2);
    }
    ctx.strokeStyle = "#d3cfc6";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, w, h);
    ctx.beginPath();
    ctx.moveTo(t, 0); ctx.lineTo(t, h); ctx.moveTo(0, t); ctx.lineTo(w, t);
    ctx.stroke();
  }, (tex) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  });
}

export const AISLE_COLORS = {
  breakfast: "#e07a2e",
  drinks: "#2f8fc4",
  snacks: "#d0452f",
  household: "#4f9d5b",
  dairy: "#3b82c4",
};
