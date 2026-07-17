import { state, $, excludedFamilies, doneCells } from './state.js';
import { PALETTES } from './palettes.js';
import { currentBrand, setBrand, setOwnedCodes, ownedCodes, clearMatchCache, PALETTE_BY_CODE } from './palette.js';
import { setExcludedFamilies } from './ui.js';
import { updateMyPaletteButton } from './mypalette.js';
import { render, centerGrid } from './render.js';
import { updateLegend } from './legend.js';
import { resetHistory, saveHistory } from './history.js';

// ============================================================
// Project serialization — single source of truth for what gets
// persisted. Used by BOTH autosave and manual save/load so the
// two can never drift apart (they used to, losing done-progress
// and display settings on manual save / cross-project contamination).
// ============================================================

export function serializeProject() {
  if (!state.grid) return null;
  return {
    version: 3,
    brand: currentBrand,
    owned: ownedCodes ? [...ownedCodes] : null,
    gridW: state.gridW,
    gridH: state.gridH,
    grid: state.grid.map(row => row.map(cell => cell ? cell.code : null)),
    done: [...doneCells],
    excluded: [...excludedFamilies],
    adjustments: {
      cropX: parseInt($('cropX').value, 10) || 0,
      cropY: parseInt($('cropY').value, 10) || 0,
      scale: (parseInt($('imageScale').value, 10) || 100) / 100,
      brightness: parseInt($('brightness').value, 10) || 100,
      contrast: parseInt($('contrast').value, 10) || 100,
      saturation: parseInt($('saturation').value, 10) || 100,
    },
    gen: {
      boardSize: $('boardSize').value,
      customW: $('customW').value,
      customH: $('customH').value,
      maxColors: $('maxColors').value,
      removeBg: $('removeBg').checked,
      bgTolerance: $('bgTolerance').value,
      outlineMode: $('outlineMode').value,
      enableDither: $('enableDither').checked,
      ditherStrength: $('ditherStrength').value,
    },
    display: {
      beadShape: $('beadShape').value,
      bgColor: $('bgColor').value,
      showNumbers: $('showNumbers').checked,
      boardSpec: $('boardSpec').value,
      showBoardLines: $('showBoardLines').checked,
    },
  };
}

// Validate a parsed project object (v2 or v3). Returns true if usable.
export function isValidProject(data) {
  if (!data || (data.version !== 2 && data.version !== 3)) return false;
  if (!PALETTES[data.brand]) return false;
  const w = data.gridW, h = data.gridH;
  if (!Number.isInteger(w) || w < 1 || w > 512) return false;
  if (!Number.isInteger(h) || h < 1 || h > 512) return false;
  if (!Array.isArray(data.grid) || data.grid.length !== h) return false;
  if (data.grid.some(row => !Array.isArray(row) || row.length !== w)) return false;
  return true;
}

function setVal(id, v) { const el = $(id); if (el && v != null) el.value = v; }
function setChk(id, v) { const el = $(id); if (el && v != null) el.checked = !!v; }
function setPct(id, v) { const el = $(id); if (el && v != null) { el.value = v; const o = $(`${id}Value`); if (o) o.textContent = `${v}%`; } }

// Apply a validated project: restores grid, progress, AND every
// generation/display control so the UI matches the picture. Also
// re-fits the view. Callers add their own toast.
export function applyProject(data) {
  if (!isValidProject(data)) return false;
  const w = data.gridW, h = data.gridH;

  const brandChanged = data.brand !== currentBrand;
  setBrand(data.brand);
  if (brandChanged) document.dispatchEvent(new Event('beadpop:brand-changed'));
  if ('owned' in data) setOwnedCodes(data.owned);

  state.gridW = w;
  state.gridH = h;
  // PALETTE_BY_CODE is a live binding updated by setBrand() above
  state.grid = data.grid.map(row => row.map(code => code ? PALETTE_BY_CODE.get(code) || null : null));

  doneCells.clear();
  if (Array.isArray(data.done)) {
    for (const idx of data.done) if (Number.isInteger(idx) && idx >= 0 && idx < w * h) doneCells.add(idx);
  }

  // Adjustments
  const a = data.adjustments;
  if (a) {
    setVal('cropX', a.cropX); if ($('cropXValue')) $('cropXValue').textContent = a.cropX ?? 0;
    setVal('cropY', a.cropY); if ($('cropYValue')) $('cropYValue').textContent = a.cropY ?? 0;
    const scalePct = Math.round((a.scale || 1) * 100);
    setPct('imageScale', scalePct);
    setPct('brightness', a.brightness);
    setPct('contrast', a.contrast);
    setPct('saturation', a.saturation);
  }

  // Generation controls
  const g = data.gen;
  if (g) {
    setVal('boardSize', g.boardSize);
    setVal('customW', g.customW);
    setVal('customH', g.customH);
    if ($('customSizeRow')) $('customSizeRow').style.display = g.boardSize === 'custom' ? 'flex' : 'none';
    setVal('maxColors', g.maxColors);
    setChk('removeBg', g.removeBg);
    if ($('bgToleranceRow')) $('bgToleranceRow').style.display = g.removeBg ? 'grid' : 'none';
    setVal('bgTolerance', g.bgTolerance); if ($('bgToleranceValue') && g.bgTolerance != null) $('bgToleranceValue').textContent = g.bgTolerance;
    setVal('outlineMode', g.outlineMode);
    setChk('enableDither', g.enableDither);
    if ($('ditherStrengthRow')) $('ditherStrengthRow').style.display = g.enableDither ? 'grid' : 'none';
    setVal('ditherStrength', g.ditherStrength); if ($('ditherStrengthValue') && g.ditherStrength != null) $('ditherStrengthValue').textContent = `${g.ditherStrength}%`;
  }

  // Display controls
  const d = data.display;
  if (d) {
    setVal('beadShape', d.beadShape);
    setVal('bgColor', d.bgColor);
    setChk('showNumbers', d.showNumbers);
    setVal('boardSpec', d.boardSpec);
    setChk('showBoardLines', d.showBoardLines);
  }

  setExcludedFamilies(data.excluded || []);
  clearMatchCache();

  state.dirtyEdits = false;
  resetHistory();
  saveHistory();

  $('emptyHint').style.display = 'none';
  $('zoomInfo').style.display = 'block';
  $('gridInfo').style.display = 'block';

  const areaRect = $('canvasArea').getBoundingClientRect();
  state.zoom = Math.max(0.5, Math.min((areaRect.width - 80) / w, (areaRect.height - 80) / h, 16));
  centerGrid();
  render();
  updateLegend();
  updateMyPaletteButton();
  return true;
}
