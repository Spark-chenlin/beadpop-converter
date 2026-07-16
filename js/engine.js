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
export function ditherGrid(gridW, gridH, data) {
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
    const row = [];
    for (let x = 0; x < gridW; x++) {
      const i = y * gridW + x;
      if (data[i*4+3] < 128) { row.push(null); continue; }

      const r = Math.max(0, Math.min(255, Math.round(errR[i])));
      const g = Math.max(0, Math.min(255, Math.round(errG[i])));
      const b = Math.max(0, Math.min(255, Math.round(errB[i])));
      const bead = findNearestColor(r, g, b);
      row.push(bead);

      const er = r - bead.rgb[0], eg = g - bead.rgb[1], eb = b - bead.rgb[2];
      const n = (xx,yy) => yy*gridW+xx;
      if (x+1<gridW)            { errR[n(x+1,y)]+=er*7/16; errG[n(x+1,y)]+=eg*7/16; errB[n(x+1,y)]+=eb*7/16; }
      if (x>0 && y+1<gridH)     { errR[n(x-1,y+1)]+=er*3/16; errG[n(x-1,y+1)]+=eg*3/16; errB[n(x-1,y+1)]+=eb*3/16; }
      if (y+1<gridH)            { errR[n(x,y+1)]+=er*5/16; errG[n(x,y+1)]+=eg*5/16; errB[n(x,y+1)]+=eb*5/16; }
      if (x+1<gridW && y+1<gridH){ errR[n(x+1,y+1)]+=er/16; errG[n(x+1,y+1)]+=eg/16; errB[n(x+1,y+1)]+=eb/16; }
    }
    grid.push(row);
  }
  return grid;
}
