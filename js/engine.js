import { findNearestColor, PALETTE_BY_CODE } from './palette.js';

// ============================================================
// Median Filter (3x3 — removes isolated single-bead noise)
// ============================================================
export function medianFilter(grid, gridW, gridH) {
  const out = grid.map(row => row.map(c => c));
  for (let y = 1; y < gridH - 1; y++) {
    for (let x = 1; x < gridW - 1; x++) {
      const center = grid[y][x];
      if (!center) continue;
      const neighbors = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const c = grid[y+dy][x+dx];
          if (c) neighbors.push(c);
        }
      }
      if (neighbors.length < 5) continue;
      // Count occurrences, pick most frequent
      const freq = {};
      for (const c of neighbors) freq[c.code] = (freq[c.code] || 0) + 1;
      let maxCode = center.code, maxCount = 0;
      for (const [code, count] of Object.entries(freq)) {
        if (count > maxCount) { maxCount = count; maxCode = code; }
      }
      if (maxCode !== center.code && maxCount >= 3) {
        out[y][x] = PALETTE_BY_CODE.get(maxCode);
      }
    }
  }
  return out;
}

// ============================================================
// Floyd-Steinberg Dithering
// ============================================================
// strength: 0..1 scales diffused error; serpentine scan reduces worm artifacts
export function ditherGrid(gridW, gridH, data, strength = 1, matcher = findNearestColor) {
  const grid = [];
  const errR = new Float32Array(gridW * gridH);
  const errG = new Float32Array(gridW * gridH);
  const errB = new Float32Array(gridW * gridH);

  for (let y = 0; y < gridH; y++)
    for (let x = 0; x < gridW; x++) {
      const i = (y * gridW + x) * 4;
      errR[y*gridW+x] = data[i]; errG[y*gridW+x] = data[i+1]; errB[y*gridW+x] = data[i+2];
    }

  for (let y = 0; y < gridH; y++) {
    const row = new Array(gridW).fill(null);
    const ltr = y % 2 === 0;
    for (let step = 0; step < gridW; step++) {
      const x = ltr ? step : gridW - 1 - step;
      const i = y * gridW + x;
      if (data[i*4+3] < 128) continue;

      const r = Math.max(0, Math.min(255, Math.round(errR[i])));
      const g = Math.max(0, Math.min(255, Math.round(errG[i])));
      const b = Math.max(0, Math.min(255, Math.round(errB[i])));
      const bead = matcher(r, g, b);
      row[x] = bead;

      const er = (r - bead.rgb[0]) * strength;
      const eg = (g - bead.rgb[1]) * strength;
      const eb = (b - bead.rgb[2]) * strength;
      const dx = ltr ? 1 : -1;
      const n = (xx,yy) => yy*gridW+xx;
      const spread = (xx, yy, f) => {
        if (xx < 0 || xx >= gridW || yy >= gridH) return;
        const j = n(xx, yy);
        errR[j] += er*f; errG[j] += eg*f; errB[j] += eb*f;
      };
      spread(x+dx, y,   7/16);
      spread(x-dx, y+1, 3/16);
      spread(x,    y+1, 5/16);
      spread(x+dx, y+1, 1/16);
    }
    grid.push(row);
  }
  return grid;
}
