import { state, $, canvasArea, clamp } from './state.js';
import { findNearestColor, availableColorCount } from './palette.js';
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
    input.addEventListener('input', updateOutput);
    input.addEventListener('change', () => {
      if (state.originalImage) showToast('点击「生成拼豆图案」应用图片调整');
    });
    updateOutput();
  });

  $('btnResetAdjustments').addEventListener('click', () => {
    ids.forEach(id => {
      $(id).value = ADJUSTMENT_DEFAULTS[id];
      $(`${id}Value`).textContent = id === 'cropX' || id === 'cropY' ? ADJUSTMENT_DEFAULTS[id] : `${ADJUSTMENT_DEFAULTS[id]}%`;
    });
    if (state.originalImage) showToast('图片调整已重置，重新生成后生效');
  });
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
      showToast('图片已加载');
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
  });
  $('customW').addEventListener('change', () => { state.gridW = parseInt($('customW').value) || 58; });
  $('customH').addEventListener('change', () => { state.gridH = parseInt($('customH').value) || 58; });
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

  // Build grid
  let grid;
  if ($('enableDither').checked) {
    grid = ditherGrid(gridW, gridH, data);
    grid = medianFilter(grid, gridW, gridH);
  } else {
    grid = [];
    for (let y = 0; y < gridH; y++) {
      const row = [];
      for (let x = 0; x < gridW; x++) {
        const i = (y * gridW + x) * 4;
        const r = data[i], g = data[i+1], b = data[i+2], a = data[i+3];
        if (a < 128) row.push(null);
        else row.push(findNearestColor(r, g, b));
      }
      grid.push(row);
    }
  }

  state.grid = grid;
  saveHistory();
  $('emptyHint').style.display = 'none';
  $('zoomInfo').style.display = 'block';
  $('gridInfo').style.display = 'block';

  // Auto-fit zoom
  const areaRect = canvasArea.getBoundingClientRect();
  const margin = 80;
  state.zoom = Math.min((areaRect.width - margin) / gridW, (areaRect.height - margin) / gridH, 16);
  state.zoom = Math.max(state.zoom, 0.5);
  centerGrid();
  render();
  updateLegend();
  showToast(`已生成 ${gridW}×${gridH} 拼豆图案`);
}
