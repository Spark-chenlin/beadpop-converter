import { state, $, canvasArea, clamp, doneCells } from './state.js';
import { findNearestColor, availableColorCount, PALETTE_LAB, rgbToOklab } from './palette.js';
import { resetHistory } from './history.js';
import { ditherGrid, medianFilter } from './engine.js';
import { render, centerGrid } from './render.js';
import { updateLegend } from './legend.js';
import { saveHistory } from './history.js';
import { showToast } from './ui.js';

// ============================================================
// Image Adjustments
// ============================================================
const ADJUSTMENT_DEFAULTS = {
  cropX: 0,
  cropY: 0,
  imageScale: 100,
  brightness: 100,
  contrast: 100,
  saturation: 100,
};

export function setupImageAdjustments() {
  const ids = Object.keys(ADJUSTMENT_DEFAULTS);
  ids.forEach(id => {
    const input = $(id);
    const output = $(`${id}Value`);
    const updateOutput = () => {
      output.textContent = id === 'cropX' || id === 'cropY' ? input.value : `${input.value}%`;
    };
    input.addEventListener('input', () => { updateOutput(); scheduleConvert(); });
    updateOutput();
  });

  $('btnResetAdjustments').addEventListener('click', () => {
    ids.forEach(id => {
      $(id).value = ADJUSTMENT_DEFAULTS[id];
      $(`${id}Value`).textContent = id === 'cropX' || id === 'cropY' ? ADJUSTMENT_DEFAULTS[id] : `${ADJUSTMENT_DEFAULTS[id]}%`;
    });
    scheduleConvert();
  });

  // 转换参数控件：改动即实时重新生成
  $('maxColors').addEventListener('change', scheduleConvert);
  $('outlineMode').addEventListener('change', scheduleConvert);
  $('enableDither').addEventListener('change', () => {
    $('ditherStrengthRow').style.display = $('enableDither').checked ? 'grid' : 'none';
    scheduleConvert();
  });
  $('ditherStrength').addEventListener('input', () => {
    $('ditherStrengthValue').textContent = `${$('ditherStrength').value}%`;
    scheduleConvert();
  });
  $('removeBg').addEventListener('change', () => {
    $('bgToleranceRow').style.display = $('removeBg').checked ? 'grid' : 'none';
    scheduleConvert();
  });
  $('bgTolerance').addEventListener('input', () => {
    $('bgToleranceValue').textContent = $('bgTolerance').value;
    scheduleConvert();
  });
}

// ============================================================
// Live preview: any parameter change re-converts (debounced).
// Only runs after a pattern has been generated at least once.
// ============================================================
let convertTimer = null;
let warnedDirty = false;
export function scheduleConvert() {
  if (!state.originalImage || !state.grid) return;
  // Once the user has hand-edited, don't let a parameter tweak silently
  // regenerate over their work — they must explicitly click 生成 to reconvert.
  if (state.dirtyEdits) {
    if (!warnedDirty) {
      showToast('已手动编辑：改动参数需点「生成拼豆图案」重新生成（会覆盖编辑）');
      warnedDirty = true;
    }
    return;
  }
  clearTimeout(convertTimer);
  // Re-check dirtyEdits when the debounce fires: the user may have started
  // hand-editing during the 250ms window — don't overwrite their work.
  convertTimer = setTimeout(() => { if (!state.dirtyEdits) convertImage(); }, 250);
}

export function getImageAdjustments() {
  return {
    cropX: parseInt($('cropX').value, 10) || 0,
    cropY: parseInt($('cropY').value, 10) || 0,
    scale: Math.max(1, (parseInt($('imageScale').value, 10) || 100) / 100),
    brightness: parseInt($('brightness').value, 10) || 100,
    contrast: parseInt($('contrast').value, 10) || 100,
    saturation: parseInt($('saturation').value, 10) || 100,
  };
}

// ============================================================
// Upload
// ============================================================
export function setupUpload() {
  const zone = $('uploadZone');
  const input = $('fileInput');

  zone.addEventListener('click', () => input.click());
  // The empty canvas hint is the only upload target visible on phones
  $('emptyHint').addEventListener('click', () => input.click());
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('dragover'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
  zone.addEventListener('drop', e => {
    e.preventDefault(); zone.classList.remove('dragover');
    if (e.dataTransfer.files.length) loadImage(e.dataTransfer.files[0]);
  });
  input.addEventListener('change', e => { if (e.target.files.length) loadImage(e.target.files[0]); });
}

export function loadImage(file) {
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      state.originalImage = img;
      $('previewBox').style.display = 'block';
      $('previewImg').src = e.target.result;
      $('btnConvert').disabled = false;
      // Convert immediately — uploading *is* the request to see the pattern,
      // and on phones the 生成 button sits far below the fold.
      state.dirtyEdits = false;
      convertImage();
      showToast('图案已生成，可继续调整参数');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// ============================================================
// Board Size
// ============================================================
const RESOLUTION_MAP = { low: 29, medium: 58, high: 87, ultra: 116, hd: 145, fhd: 174 };

export function setupBoardSize() {
  const sel = $('boardSize');
  sel.addEventListener('change', () => {
    const v = sel.value;
    $('customSizeRow').style.display = v === 'custom' ? 'flex' : 'none';
    scheduleConvert();
  });
  $('customW').addEventListener('change', () => { state.gridW = clamp(parseInt($('customW').value) || 58, 5, 400); scheduleConvert(); });
  $('customH').addEventListener('change', () => { state.gridH = clamp(parseInt($('customH').value) || 58, 5, 400); scheduleConvert(); });
}

// Calculate grid size that preserves image aspect ratio
function calcAutoSize(imgW, imgH, targetLong) {
  const ratio = imgW / imgH;
  let gw, gh;
  if (ratio >= 1) {
    // Landscape or square
    gw = targetLong;
    gh = Math.max(10, Math.round(targetLong / ratio));
  } else {
    // Portrait
    gh = targetLong;
    gw = Math.max(10, Math.round(targetLong * ratio));
  }
  return [gw, gh];
}

// ============================================================
// Convert Image → Bead Grid
// ============================================================
$('btnConvert').addEventListener('click', convertImage);

export function convertImage() {
  if (!state.originalImage) return;
  if (availableColorCount() === 0) {
    showToast('可用颜色为空：请检查色系筛选或我的色库');
    return;
  }

  const img = state.originalImage;
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  const mode = $('boardSize').value;

  // Resolution modes: calculate grid size from image aspect ratio
  if (mode === 'auto' || mode in RESOLUTION_MAP) {
    let target;
    if (mode === 'auto') {
      const longSide = Math.max(imgW, imgH);
      if (longSide <= 200) target = 29;
      else if (longSide <= 500) target = 58;
      else if (longSide <= 1000) target = 87;
      else target = 116;
    } else {
      target = RESOLUTION_MAP[mode];
    }
    const [gw, gh] = calcAutoSize(imgW, imgH, target);
    state.gridW = gw;
    state.gridH = gh;
  }

  const { gridW, gridH } = state;

  // Center-crop: compute source rect that matches grid aspect ratio
  const gridRatio = gridW / gridH;
  const imgRatio = imgW / imgH;
  let sx, sy, sw, sh;
  if (imgRatio > gridRatio) {
    // Image is wider — crop sides
    sh = imgH;
    sw = imgH * gridRatio;
    sx = (imgW - sw) / 2;
    sy = 0;
  } else {
    // Image is taller — crop top/bottom
    sw = imgW;
    sh = imgW / gridRatio;
    sx = 0;
    sy = (imgH - sh) / 2;
  }

  const adjustments = getImageAdjustments();
  const scaledSw = sw / adjustments.scale;
  const scaledSh = sh / adjustments.scale;
  const baseMinX = sx;
  const baseMinY = sy;
  const baseMaxX = sx + sw - scaledSw;
  const baseMaxY = sy + sh - scaledSh;
  sx = clamp(sx + (sw - scaledSw) / 2 + (adjustments.cropX / 100) * ((sw - scaledSw) / 2), baseMinX, baseMaxX);
  sy = clamp(sy + (sh - scaledSh) / 2 + (adjustments.cropY / 100) * ((sh - scaledSh) / 2), baseMinY, baseMaxY);
  sw = scaledSw;
  sh = scaledSh;

  // Create temp canvas to sample image (center-cropped, no stretch)
  const tmpCanvas = document.createElement('canvas');
  tmpCanvas.width = gridW;
  tmpCanvas.height = gridH;
  const tmpCtx = tmpCanvas.getContext('2d');
  tmpCtx.filter = `brightness(${adjustments.brightness}%) contrast(${adjustments.contrast}%) saturate(${adjustments.saturation}%)`;
  tmpCtx.drawImage(img, sx, sy, sw, sh, 0, 0, gridW, gridH);
  const imageData = tmpCtx.getImageData(0, 0, gridW, gridH);
  const data = imageData.data;

  // Optional: flood background away from the four corners
  if ($('removeBg').checked) removeBackground(data, gridW, gridH, parseInt($('bgTolerance').value, 10));

  // Build grid
  const grid = buildGrid(gridW, gridH, data);

  // Optional: outline around the shape (fills empty cells touching beads)
  const outlineMode = $('outlineMode').value;
  if (outlineMode !== 'none') applyOutline(grid, gridW, gridH, outlineMode);

  const dimsChanged = !state.grid || state.grid.length !== gridH || state.grid[0].length !== gridW;
  // Regeneration replaces every cell, so previous progress no longer maps to
  // what's on screen — always clear it, but tell the user when it wasn't empty.
  if (doneCells.size) {
    doneCells.clear();
    showToast('图案已重新生成，拼装进度已清空');
  }
  state.grid = grid;
  resetHistory(); // regeneration starts a fresh edit history
  saveHistory();
  $('emptyHint').style.display = 'none';
  $('zoomInfo').style.display = 'block';
  $('gridInfo').style.display = 'block';

  // Auto-fit zoom only when dimensions changed (live preview keeps the view)
  if (dimsChanged) {
    const areaRect = canvasArea.getBoundingClientRect();
    const margin = 80;
    state.zoom = Math.min((areaRect.width - margin) / gridW, (areaRect.height - margin) / gridH, 16);
    state.zoom = Math.max(state.zoom, 0.5);
    centerGrid();
  }
  render();
  updateLegend();
  state.dirtyEdits = false; // fresh generation is a clean starting point
  warnedDirty = false;
}

function buildGrid(gridW, gridH, data) {
  const strength = $('enableDither').checked ? parseInt($('ditherStrength').value, 10) / 100 : 0;
  const matcher = buildMatcher(gridW, gridH, data);
  let grid;
  if (strength > 0) {
    grid = ditherGrid(gridW, gridH, data, strength, matcher);
    grid = medianFilter(grid, gridW, gridH);
  } else {
    grid = [];
    for (let y = 0; y < gridH; y++) {
      const row = [];
      for (let x = 0; x < gridW; x++) {
        const i = (y * gridW + x) * 4;
        if (data[i+3] < 128) row.push(null);
        else row.push(matcher(data[i], data[i+1], data[i+2]));
      }
      grid.push(row);
    }
  }
  return grid;
}

// 颜色上限：先全色板匹配统计占比，保留最常用的 N 色，再限定重新匹配
function buildMatcher(gridW, gridH, data) {
  const maxColors = parseInt($('maxColors').value, 10);
  if (!maxColors) return findNearestColor;

  const freq = new Map();
  for (let i = 0; i < gridW * gridH * 4; i += 4) {
    if (data[i+3] < 128) continue;
    const bead = findNearestColor(data[i], data[i+1], data[i+2]);
    freq.set(bead.code, (freq.get(bead.code) || 0) + 1);
  }
  const keep = new Set([...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, maxColors).map(e => e[0]));
  const allowed = PALETTE_LAB.filter(c => keep.has(c.code));
  const cache = new Map();
  return (r, g, b) => {
    const key = (r << 16) | (g << 8) | b;
    let best = cache.get(key);
    if (best !== undefined) return best;
    const lab = rgbToOklab(r, g, b);
    let bestDist = Infinity;
    best = allowed[0];
    for (const c of allowed) {
      const dr = lab[0]-c.lab[0], dg = lab[1]-c.lab[1], db = lab[2]-c.lab[2];
      const d = dr*dr + dg*dg + db*db;
      if (d < bestDist) { bestDist = d; best = c; }
    }
    cache.set(key, best);
    return best;
  };
}

// 背景去除：从四角种子做容差泛洪，命中的像素置为透明
function removeBackground(data, w, h, tolerance) {
  const thr = tolerance * 4.42; // slider 5..100 → distance ~22..442 (max RGB distance)
  const thr2 = thr * thr;
  const visited = new Uint8Array(w * h);
  const queue = [];
  const seed = (x, y) => {
    const i = (y * w + x) * 4;
    if (data[i+3] < 128) return;
    queue.push([x, y, data[i], data[i+1], data[i+2]]);
  };
  seed(0, 0); seed(w-1, 0); seed(0, h-1); seed(w-1, h-1);
  while (queue.length) {
    const [x, y, sr, sg, sb] = queue.pop();
    if (x < 0 || x >= w || y < 0 || y >= h) continue;
    const p = y * w + x;
    if (visited[p]) continue;
    const i = p * 4;
    if (data[i+3] < 128) { visited[p] = 1; continue; }
    const dr = data[i]-sr, dg = data[i+1]-sg, db = data[i+2]-sb;
    if (dr*dr + dg*dg + db*db > thr2) continue;
    visited[p] = 1;
    data[i+3] = 0;
    queue.push([x-1, y, sr, sg, sb], [x+1, y, sr, sg, sb], [x, y-1, sr, sg, sb], [x, y+1, sr, sg, sb]);
  }
}

// 描边：空格子若与珠子相邻，填充描边色（外描边，不覆盖图案本体）
function applyOutline(grid, w, h, mode) {
  const target = mode === 'light' ? [255, 255, 255] : [20, 20, 20];
  const bead = findNearestColor(target[0], target[1], target[2]);
  if (!bead) return;
  // The palette may have no true black/white (color-family filter or 我的色库),
  // in which case matching silently falls back to something else — say so.
  const dist = Math.hypot(bead.rgb[0] - target[0], bead.rgb[1] - target[1], bead.rgb[2] - target[2]);
  if (dist > 90) showToast(`描边色不可用，已改用最接近的 ${bead.name}`);
  const edges = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y][x]) continue;
      const touches = (y > 0 && grid[y-1][x]) || (y < h-1 && grid[y+1][x]) ||
                      (x > 0 && grid[y][x-1]) || (x < w-1 && grid[y][x+1]);
      if (touches) edges.push([x, y]);
    }
  }
  for (const [x, y] of edges) grid[y][x] = bead;
}
