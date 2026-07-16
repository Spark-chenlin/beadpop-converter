import { state, $, isTypingTarget } from './state.js';
import { PALETTE_BY_CODE } from './palette.js';
import { render } from './render.js';
import { showToast } from './ui.js';

// ============================================================
// Step Guide
// ============================================================
export function setupStepGuide() {
  // Toggle step mode
  document.addEventListener('keydown', e => {
    if (e.key === 'g' && !e.ctrlKey && !state.editing && !isTypingTarget(e.target)) {
      if (state.stepMode) exitStepMode();
      else enterStepMode('row');
    }
  });

  // Mode buttons
  $('stepBar').querySelectorAll('[data-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!state.grid) return;
      if (!$('stepBar').classList.contains('visible')) enterStepMode(btn.dataset.mode);
      state.stepMode = btn.dataset.mode;
      state.stepIndex = 0;
      $('stepBar').querySelectorAll('[data-mode]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      render();
      updateStepInfo();
    });
  });

  $('stepPrev').addEventListener('click', () => {
    if (state.stepIndex > 0) { state.stepIndex--; render(); updateStepInfo(); }
  });
  $('stepNext').addEventListener('click', () => {
    const max = getMaxStep();
    if (state.stepIndex < max) { state.stepIndex++; render(); updateStepInfo(); }
  });
  $('stepExit').addEventListener('click', exitStepMode);
}

export function enterStepMode(mode) {
  if (!state.grid) return;
  state.stepMode = mode || 'row';
  state.stepIndex = 0;
  $('stepBar').classList.add('visible');
  $('btnStepGuide').classList.add('active');
  $('stepBar').querySelectorAll('[data-mode]').forEach(b => {
    b.classList.toggle('active', b.dataset.mode === state.stepMode);
  });
  render();
  updateStepInfo();
  showToast('引导模式已开启 (按 G 切换)');
}

export function exitStepMode() {
  state.stepMode = null;
  $('stepBar').classList.remove('visible');
  $('btnStepGuide').classList.remove('active');
  render();
}

function getMaxStep() {
  if (state.stepMode === 'row') return state.gridH - 1;
  // Color mode
  const colors = getUsedColorCodes();
  return colors.length - 1;
}

function getUsedColorCodes() {
  const codes = new Set();
  for (const row of state.grid) for (const bead of row) if (bead) codes.add(bead.code);
  return [...codes];
}

export function getStepHighlightedCells() {
  const cells = new Set();
  if (state.stepMode === 'row') {
    if (state.stepIndex >= 0 && state.stepIndex < state.gridH)
      for (let x = 0; x < state.gridW; x++) cells.add(`${x},${state.stepIndex}`);
  } else if (state.stepMode === 'color') {
    const codes = getUsedColorCodes();
    if (state.stepIndex >= 0 && state.stepIndex < codes.length) {
      const targetCode = codes[state.stepIndex];
      for (let y = 0; y < state.gridH; y++)
        for (let x = 0; x < state.gridW; x++)
          if (state.grid[y][x] && state.grid[y][x].code === targetCode)
            cells.add(`${x},${y}`);
    }
  }
  return cells;
}

function updateStepInfo() {
  if (state.stepMode === 'row') {
    const y = state.stepIndex;
    $('stepLabel').textContent = `第 ${y + 1} / ${state.gridH} 行`;
    $('stepFill').style.width = `${((y + 1) / state.gridH) * 100}%`;

    // Count colors in this row
    const counts = {};
    for (let x = 0; x < state.gridW; x++) {
      const bead = state.grid[y][x];
      if (bead) counts[bead.name] = (counts[bead.name] || 0) + 1;
    }
    const info = Object.entries(counts).map(([n,c]) => `${n}×${c}`).join(' ');
    $('stepHighlightInfo').textContent = info || '(空行)';
  } else {
    const codes = getUsedColorCodes();
    const code = codes[state.stepIndex];
    const bead = PALETTE_BY_CODE.get(code);
    let count = 0;
    for (const row of state.grid) for (const b of row) if (b && b.code === code) count++;
    $('stepLabel').textContent = `${bead.name} (${code}) — ${count}颗`;
    $('stepFill').style.width = `${((state.stepIndex + 1) / codes.length) * 100}%`;
    $('stepHighlightInfo').textContent = `颜色 ${state.stepIndex + 1} / ${codes.length}`;
  }
}
