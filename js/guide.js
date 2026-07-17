import { state, $, isTypingTarget, doneCells } from './state.js';
import { PALETTE_BY_CODE } from './palette.js';
import { render } from './render.js';
import { showToast } from './ui.js';
import { scheduleAutosave } from './autosave.js';

// ============================================================
// Step Guide — 拼装执行伴侣
// 按行 / 按颜色高亮 + 格子级完成标记 + 进度统计 + 防熄屏
// ============================================================
let wakeLock = null;

async function requestWakeLock() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch (e) { /* unsupported */ }
}
function releaseWakeLock() {
  try { wakeLock?.release(); } catch (e) { /* noop */ }
  wakeLock = null;
}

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
      $('stepColorSort').style.display = state.stepMode === 'color' ? 'block' : 'none';
      render();
      updateStepInfo();
    });
  });

  $('stepColorSort').addEventListener('change', () => {
    state.stepIndex = 0;
    render();
    updateStepInfo();
  });

  $('stepMarkDone').addEventListener('click', markCurrentDone);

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
  $('stepColorSort').style.display = state.stepMode === 'color' ? 'block' : 'none';
  requestWakeLock();
  render();
  updateStepInfo();
  showToast('引导模式：点击格子可打勾，拼完一行点「标记当前完成」');
}

export function exitStepMode() {
  state.stepMode = null;
  $('stepBar').classList.remove('visible');
  $('btnStepGuide').classList.remove('active');
  releaseWakeLock();
  render();
}

function getMaxStep() {
  if (state.stepMode === 'row') return state.gridH - 1;
  return getColorOrder().length - 1;
}

// 颜色模式的顺序：数量降序 或 明度（OKLab L）从深到浅
function getColorOrder() {
  const counts = new Map();
  for (const row of state.grid) for (const bead of row) {
    if (bead) counts.set(bead.code, (counts.get(bead.code) || 0) + 1);
  }
  const codes = [...counts.keys()];
  if ($('stepColorSort').value === 'light') {
    codes.sort((a, b) => (PALETTE_BY_CODE.get(a)?.lab[0] ?? 1) - (PALETTE_BY_CODE.get(b)?.lab[0] ?? 1));
  } else {
    codes.sort((a, b) => counts.get(b) - counts.get(a));
  }
  return codes;
}

export function getStepHighlightedCells() {
  const cells = new Set();
  if (state.stepMode === 'row') {
    if (state.stepIndex >= 0 && state.stepIndex < state.gridH)
      for (let x = 0; x < state.gridW; x++) cells.add(`${x},${state.stepIndex}`);
  } else if (state.stepMode === 'color') {
    const codes = getColorOrder();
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

// 点击格子打勾/取消（编辑器 mouseup 里调用）
export function toggleCellDone(gx, gy) {
  if (!state.grid || !state.grid[gy] || !state.grid[gy][gx]) return;
  const idx = gy * state.gridW + gx;
  if (doneCells.has(idx)) doneCells.delete(idx);
  else doneCells.add(idx);
  render();
  updateStepInfo();
  scheduleAutosave();
}

// 一键标记当前高亮（行/颜色）全部完成并前进一步
function markCurrentDone() {
  if (!state.stepMode || !state.grid) return;
  const label = state.stepMode === 'row' ? `第 ${state.stepIndex + 1} 行` : '当前颜色';
  let n = 0;
  for (const key of getStepHighlightedCells()) {
    const [x, y] = key.split(',').map(Number);
    if (state.grid[y][x] && !doneCells.has(y * state.gridW + x)) {
      doneCells.add(y * state.gridW + x);
      n++;
    }
  }
  if (state.stepIndex < getMaxStep()) state.stepIndex++;
  render();
  updateStepInfo();
  scheduleAutosave();
  showToast(n > 0 ? `已完成${label}（${n} 颗）` : `${label}已全部完成`);
}

// 行内连续段：如 "5×3  44×2  5×1"，按拼摆顺序列出
function rowSegments(y) {
  const segs = [];
  let cur = null, n = 0;
  const flush = () => { if (cur !== null && n > 0) segs.push(`${cur}×${n}`); };
  for (let x = 0; x < state.gridW; x++) {
    const bead = state.grid[y][x];
    const code = bead ? bead.code : null;
    if (code === null) { flush(); cur = null; n = 0; continue; }
    if (code === cur) n++;
    else { flush(); cur = code; n = 1; }
  }
  flush();
  return segs;
}

function updateDonePct() {
  let total = 0;
  for (const row of state.grid) for (const bead of row) if (bead) total++;
  let done = 0;
  for (const idx of doneCells) {
    const y = Math.floor(idx / state.gridW), x = idx % state.gridW;
    if (state.grid[y] && state.grid[y][x]) done++;
  }
  $('stepDonePct').textContent = total ? `已拼 ${done}/${total}（${Math.round(done / total * 100)}%）` : '';
}

export function updateStepInfo() {
  if (!state.stepMode || !state.grid) return;
  if (state.stepMode === 'row') {
    const y = state.stepIndex;
    $('stepLabel').textContent = `第 ${y + 1} / ${state.gridH} 行`;
    $('stepFill').style.width = `${((y + 1) / state.gridH) * 100}%`;
    const segs = rowSegments(y);
    const shown = segs.length > 24 ? segs.slice(0, 24).concat('…') : segs;
    $('stepHighlightInfo').textContent = shown.join('　') || '(空行)';
  } else {
    const codes = getColorOrder();
    const code = codes[state.stepIndex];
    const bead = PALETTE_BY_CODE.get(code);
    if (!bead) return;
    let count = 0, done = 0;
    for (let y = 0; y < state.gridH; y++)
      for (let x = 0; x < state.gridW; x++)
        if (state.grid[y][x] && state.grid[y][x].code === code) {
          count++;
          if (doneCells.has(y * state.gridW + x)) done++;
        }
    $('stepLabel').textContent = `${bead.name}（${code}）剩 ${count - done} / ${count} 颗`;
    $('stepFill').style.width = `${((state.stepIndex + 1) / codes.length) * 100}%`;
    $('stepHighlightInfo').textContent = `颜色 ${state.stepIndex + 1} / ${codes.length}`;
  }
  updateDonePct();
}
