import { state, $, isTypingTarget } from './state.js';
import { setupUpload, setupBoardSize, setupImageAdjustments, convertImage, loadImage, scheduleConvert } from './convert.js';
import { renderColorFilter, setupInfoTips, showToast } from './ui.js';
import { PALETTES } from './palettes.js';
import { setBrand, currentBrand } from './palette.js';
import { resetHistory } from './history.js';
import { setupMyPalette, updateMyPaletteButton } from './mypalette.js';
import { setupCanvasInteraction, setupEditToolbar, toggleEditMode, updateEditToolbar, hideColorPicker } from './editor.js';
import { setupStepGuide, enterStepMode, exitStepMode } from './guide.js';
import { setupLegendSearch, updateLegend } from './legend.js';
import { undo, redo } from './history.js';
import { exportPNG, exportJSON, importJSON, exportShoppingList } from './export.js';
import { printPattern } from './print.js';
import { render, resizeCanvas } from './render.js';
import { tryRestore } from './autosave.js';

// ============================================================
// Toolbar
// ============================================================
function setupToolbar() {
  $('btnUndo').addEventListener('click', undo);
  $('btnRedo').addEventListener('click', redo);
  $('btnStepGuide').addEventListener('click', () => {
    if (state.stepMode) exitStepMode();
    else enterStepMode('row');
  });
  $('btnToggleEdit').addEventListener('click', toggleEditMode);
  $('btnExportPNG').addEventListener('click', () => {
    if (!state.grid) return showToast('请先生成图案');
    $('exportModal').classList.add('visible');
  });
  $('exportCancel').addEventListener('click', () => $('exportModal').classList.remove('visible'));
  $('exportConfirm').addEventListener('click', () => {
    $('exportModal').classList.remove('visible');
    exportPNG();
  });
  $('btnExportJSON').addEventListener('click', exportJSON);
  $('btnImportJSON').addEventListener('click', () => $('jsonInput').click());
  $('jsonInput').addEventListener('change', importJSON);
  $('btnShoppingList').addEventListener('click', exportShoppingList);
  $('btnPrint').addEventListener('click', () => {
    if (!state.grid) return showToast('请先生成图案');
    $('printModal').classList.add('visible');
  });
  $('printCancel').addEventListener('click', () => $('printModal').classList.remove('visible'));
  $('printConfirm').addEventListener('click', () => {
    $('printModal').classList.remove('visible');
    printPattern();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if (isTypingTarget(e.target)) return;
    if (e.ctrlKey && e.key === 'z') { e.preventDefault(); undo(); }
    if (e.ctrlKey && e.key === 'y') { e.preventDefault(); redo(); }
    if (e.key === 'e') toggleEditMode();
    if (e.key === 'Escape') { hideColorPicker(); if (state.stepMode) exitStepMode(); }
    // Edit tool shortcuts (only when editing)
    if (state.editing && !e.ctrlKey) {
      if (e.key === 'b') { state.editTool = 'pencil'; updateEditToolbar(); }
      if (e.key === 'x') { state.editTool = 'eraser'; updateEditToolbar(); }
      if (e.key === 'g') { state.editTool = 'fill'; updateEditToolbar(); }
      if (e.key === 'i') { state.editTool = 'eyedropper'; updateEditToolbar(); }
      if (e.key === 'l') { state.editTool = 'line'; updateEditToolbar(); }
      if (e.key === 'r') { state.editTool = 'rect'; updateEditToolbar(); }
    }
  });
}

// ============================================================
// Brand Selector
// ============================================================
function setupBrandSelect() {
  const sel = $('brandSelect');
  sel.innerHTML = Object.entries(PALETTES)
    .map(([id, p]) => `<option value="${id}">${p.label}（${p.colors.length}色）</option>`)
    .join('');
  sel.value = currentBrand;
  sel.addEventListener('change', () => applyBrand(sel.value, true));
  // importJSON may switch brand — keep the select and chips in sync
  document.addEventListener('beadpop:brand-changed', () => {
    sel.value = currentBrand;
    renderColorFilter();
    resetHistory();
    updateMyPaletteButton();
  });
}

function applyBrand(brandId, userInitiated) {
  setBrand(brandId);
  renderColorFilter();
  resetHistory();
  updateMyPaletteButton();
  if (userInitiated && state.grid) {
    showToast(`已切换到 ${PALETTES[brandId].label}，正在重新生成`);
    scheduleConvert();
  }
}

// ============================================================
// Initialize
// ============================================================
function init() {
  setupUpload();
  setupBoardSize();
  setupImageAdjustments();
  setupBrandSelect();
  setupMyPalette();
  renderColorFilter();
  setupCanvasInteraction();
  setupToolbar();
  setupEditToolbar();
  setupStepGuide();
  setupLegendSearch();
  setupInfoTips();
  $('showNumbers').addEventListener('change', () => render());
  $('beadShape').addEventListener('change', () => render());
  $('bgColor').addEventListener('change', () => render());
  $('showBoardLines').addEventListener('change', () => render());
  $('boardSpec').addEventListener('change', () => {
    if (state.grid) { updateLegend(); render(); }
  });
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  tryRestore();
}

init();

// Debug/testing hook (used by automated checks; harmless in production)
window.__beadpop = { state, convertImage, loadImage, render };
