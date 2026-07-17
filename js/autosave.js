import { state, $, doneCells } from './state.js';
import { PALETTE_BY_CODE, currentBrand, setBrand } from './palette.js';
import { PALETTES } from './palettes.js';
import { getImageAdjustments } from './convert.js';
import { render, centerGrid } from './render.js';
import { updateLegend } from './legend.js';
import { saveHistory } from './history.js';
import { showToast } from './ui.js';

// ============================================================
// Autosave — persists the current pattern to localStorage so a
// refresh/crash never loses work. Triggered from saveHistory()
// (i.e. every committed edit / regeneration), debounced.
// ============================================================
const KEY = 'beadpop.autosave';
let timer = null;

export function scheduleAutosave() {
  clearTimeout(timer);
  timer = setTimeout(saveNow, 800);
}

export function saveNow() {
  if (!state.grid) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({
      version: 2,
      brand: currentBrand,
      gridW: state.gridW,
      gridH: state.gridH,
      adjustments: getImageAdjustments(),
      grid: state.grid.map(row => row.map(cell => cell ? cell.code : null)),
      done: [...doneCells],
      savedAt: Date.now(),
    }));
  } catch (e) { /* quota / private mode — silently skip */ }
}

export function tryRestore() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) { return false; }
  if (!data || data.version !== 2 || !PALETTES[data.brand]) return false;
  const w = data.gridW, h = data.gridH;
  if (!Number.isInteger(w) || !Number.isInteger(h) ||
      !Array.isArray(data.grid) || data.grid.length !== h ||
      data.grid.some(row => !Array.isArray(row) || row.length !== w)) return false;

  if (data.brand !== currentBrand) {
    setBrand(data.brand);
    document.dispatchEvent(new Event('beadpop:brand-changed'));
  }
  state.gridW = w;
  state.gridH = h;
  state.grid = data.grid.map(row => row.map(code => code ? PALETTE_BY_CODE.get(code) || null : null));
  doneCells.clear();
  if (Array.isArray(data.done)) {
    for (const idx of data.done) if (Number.isInteger(idx) && idx >= 0 && idx < w * h) doneCells.add(idx);
  }
  saveHistory();
  $('emptyHint').style.display = 'none';
  $('zoomInfo').style.display = 'block';
  $('gridInfo').style.display = 'block';
  const areaRect = $('canvasArea').getBoundingClientRect();
  state.zoom = Math.max(0.5, Math.min((areaRect.width - 80) / w, (areaRect.height - 80) / h, 16));
  centerGrid();
  render();
  updateLegend();
  showToast('已恢复上次的图案');
  return true;
}
