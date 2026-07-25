import { state, $, canvas, ctx, canvasArea, excludedFamilies } from './state.js';
import { PALETTE_LAB, PALETTE_BY_CODE } from './palette.js';
import { render, centerGrid } from './render.js';
import { updateLegend } from './legend.js';
import { toggleCellDone } from './guide.js';
import { saveHistory } from './history.js';
import { showToast } from './ui.js';

// ============================================================
// Canvas Interaction (Zoom, Pan, Click)
// ============================================================
export function setupCanvasInteraction() {
  // Wheel zoom
  canvasArea.addEventListener('wheel', e => {
    if (!state.grid) return;
    e.preventDefault();
    const rect = canvasArea.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const oldZoom = state.zoom;
    const factor = e.deltaY < 0 ? 1.15 : 1/1.15;
    state.zoom = Math.max(0.3, Math.min(40, state.zoom * factor));

    // Zoom towards mouse
    state.panX = mx - (mx - state.panX) * (state.zoom / oldZoom);
    state.panY = my - (my - state.panY) * (state.zoom / oldZoom);

    render();
  }, { passive: false });

  // Pan + Edit interaction
  let panStartX, panStartY, panStartPanX, panStartPanY;
  let previewPixels = null; // for line/rect preview

  function getGridPos(e) {
    const rect = canvasArea.getBoundingClientRect();
    const mx = e.clientX - rect.left - state.panX;
    const my = e.clientY - rect.top - state.panY;
    return { gx: Math.floor(mx / state.zoom), gy: Math.floor(my / state.zoom) };
  }

  // ── Shared edit gestures — driven by both mouse and touch ──
  const inGrid = (gx, gy) => gx >= 0 && gx < state.gridW && gy >= 0 && gy < state.gridH;

  function editStart(gx, gy) {
    if (!inGrid(gx, gy)) return;
    if (state.editTool === 'fill') {
      floodFill(gx, gy, state.selectedColor);
      saveHistory();
    } else if (state.editTool === 'eyedropper') {
      const cell = state.grid[gy][gx];
      if (cell) {
        setEditColor(cell);
        state.editTool = 'pencil';
        updateEditToolbar();
        showToast(`已拾取 ${cell.name}`);
      }
    } else if (state.editTool === 'line' || state.editTool === 'rect') {
      state.shapeStart = { x: gx, y: gy };
      previewPixels = [[gx, gy]];
    } else {
      state.isPainting = true;
      state.lastPaintCell = `${gx},${gy}`;
      paintCell(gx, gy);
    }
  }

  function editMove(gx, gy) {
    if (!inGrid(gx, gy)) return;
    if (state.isPainting) {
      const key = `${gx},${gy}`;
      if (key !== state.lastPaintCell) {
        state.lastPaintCell = key;
        paintCell(gx, gy);
      }
    } else if (state.shapeStart) {
      if (state.editTool === 'line') {
        previewPixels = getLinePixels(state.shapeStart.x, state.shapeStart.y, gx, gy);
      } else if (state.editTool === 'rect') {
        previewPixels = getRectPixels(state.shapeStart.x, state.shapeStart.y, gx, gy);
      }
      render();
      drawPreviewOverlay();
    }
  }

  function drawPreviewOverlay() {
    if (!previewPixels) return;
    ctx.save();
    ctx.translate(state.panX, state.panY);
    ctx.scale(state.zoom, state.zoom);
    ctx.globalAlpha = 0.5;
    for (const [px, py] of previewPixels) {
      if (inGrid(px, py)) {
        ctx.fillStyle = state.editTool === 'eraser' ? '#ff0000' : (state.selectedColor ? state.selectedColor.hex : '#ccc');
        ctx.fillRect(px + 0.05, py + 0.05, 0.9, 0.9);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function editEnd() {
    if (state.isPainting) {
      state.isPainting = false;
      state.lastPaintCell = null;
      saveHistory();
      updateLegend(); // legend refreshes once per stroke, not per cell
    }
    if (state.shapeStart && previewPixels) {
      const color = state.editTool === 'eraser' ? null : state.selectedColor;
      for (const [px, py] of previewPixels) {
        if (inGrid(px, py)) state.grid[py][px] = color ? { ...color } : null;
      }
      state.shapeStart = null;
      previewPixels = null;
      state.dirtyEdits = true;
      saveHistory();
      render();
      updateLegend();
    }
  }

  // Cancels any in-flight edit/pan (used when a second finger lands)
  function cancelGesture() {
    state.isPainting = false;
    state.lastPaintCell = null;
    state.shapeStart = null;
    previewPixels = null;
    state.isDragging = false;
    canvasArea.classList.remove('panning');
  }

  canvas.addEventListener('mousedown', e => {
    if (!state.grid) return;

    // Middle button: always pan
    if (e.button === 1) {
      e.preventDefault();
      state.isDragging = true;
      panStartX = e.clientX; panStartY = e.clientY;
      panStartPanX = state.panX; panStartPanY = state.panY;
      canvasArea.classList.add('panning');
      return;
    }

    // Right-click: toggle edit mode (handled by contextmenu)
    if (e.button !== 0) return;

    if (!state.editing) {
      // Pan mode
      state.isDragging = true;
      panStartX = e.clientX; panStartY = e.clientY;
      panStartPanX = state.panX; panStartPanY = state.panY;
      canvasArea.classList.add('panning');
      return;
    }

    // Edit mode
    const { gx, gy } = getGridPos(e);
    editStart(gx, gy);
  });

  window.addEventListener('mousemove', e => {
    if (state.isDragging) {
      state.panX = panStartPanX + (e.clientX - panStartX);
      state.panY = panStartPanY + (e.clientY - panStartY);
      render();
      return;
    }

    if (!state.editing || !state.grid) return;
    const { gx, gy } = getGridPos(e);
    editMove(gx, gy);
  });

  window.addEventListener('mouseup', e => {
    if (state.isDragging) {
      state.isDragging = false;
      canvasArea.classList.remove('panning');
      // 引导模式：原地点击（非拖动）= 给格子打勾
      const moved = Math.hypot(e.clientX - panStartX, e.clientY - panStartY);
      if (state.stepMode && !state.editing && state.grid && moved < 5) {
        const { gx, gy } = getGridPos(e);
        if (gx >= 0 && gx < state.gridW && gy >= 0 && gy < state.gridH) toggleCellDone(gx, gy);
      }
    }

    editEnd();
  });

  // Double click to reset view
  canvas.addEventListener('dblclick', e => {
    if (!state.grid) return;
    centerGrid();
    render();
  });

  // Toggle edit mode with right-click or key
  canvas.addEventListener('contextmenu', e => {
    e.preventDefault();
    toggleEditMode();
  });

  // ── Touch support ──
  // One finger: pan, or draw when in edit mode. Two fingers: always
  // pinch-zoom/pan (cancels any edit the first finger started).
  // Tap without movement toggles a cell done while in guide mode.
  let lastPinchDist = 0;
  let lastPinchMid = null;
  let touchMoved = false;
  canvas.addEventListener('touchstart', e => {
    if (!state.grid) return;
    e.preventDefault();
    if (e.touches.length === 1) {
      const t = e.touches[0];
      panStartX = t.clientX; panStartY = t.clientY;
      panStartPanX = state.panX; panStartPanY = state.panY;
      touchMoved = false;
      if (state.editing) {
        const { gx, gy } = getGridPos(t);
        editStart(gx, gy);
      }
    }
    if (e.touches.length === 2) {
      cancelGesture();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      lastPinchDist = Math.sqrt(dx*dx + dy*dy);
      const rect = canvasArea.getBoundingClientRect();
      lastPinchMid = {
        x: (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left,
        y: (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top,
      };
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    if (e.touches.length === 1) {
      const t = e.touches[0];
      if (Math.hypot(t.clientX - panStartX, t.clientY - panStartY) > 8) touchMoved = true;
      if (state.editing) {
        const { gx, gy } = getGridPos(t);
        editMove(gx, gy);
      } else {
        state.panX = panStartPanX + (t.clientX - panStartX);
        state.panY = panStartPanY + (t.clientY - panStartY);
        render();
      }
    }
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.sqrt(dx*dx + dy*dy);
      const rect = canvasArea.getBoundingClientRect();
      const mid = {
        x: (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left,
        y: (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top,
      };
      // Two-finger pan follows the midpoint
      if (lastPinchMid) {
        state.panX += mid.x - lastPinchMid.x;
        state.panY += mid.y - lastPinchMid.y;
      }
      // Zoom anchored at the pinch midpoint
      const oldZoom = state.zoom;
      state.zoom = Math.max(0.3, Math.min(40, state.zoom * (dist / lastPinchDist)));
      state.panX = mid.x - (mid.x - state.panX) * (state.zoom / oldZoom);
      state.panY = mid.y - (mid.y - state.panY) * (state.zoom / oldZoom);
      lastPinchDist = dist;
      lastPinchMid = mid;
      render();
    }
  }, { passive: false });
  function endTouch(e) {
    if (e.touches.length < 2) lastPinchMid = null;
    if (e.touches.length === 0) {
      editEnd();
      // Guide mode: a tap (no drag) toggles that cell's done state
      const t = e.changedTouches[0];
      if (t && state.stepMode && !state.editing && state.grid && !touchMoved) {
        const { gx, gy } = getGridPos(t);
        if (inGrid(gx, gy)) toggleCellDone(gx, gy);
      }
      touchMoved = false;
    } else if (e.touches.length === 1) {
      // Re-anchor single-finger pan after lifting one finger of a pinch
      panStartX = e.touches[0].clientX; panStartY = e.touches[0].clientY;
      panStartPanX = state.panX; panStartPanY = state.panY;
      touchMoved = true; // don't treat the remainder of a pinch as a tap
    }
  }
  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);
}

export function toggleEditMode() {
  state.editing = !state.editing;
  canvasArea.classList.toggle('editing', state.editing);
  $('btnToggleEdit').classList.toggle('active', state.editing);
  $('editToolbar').classList.toggle('visible', state.editing);
  if (state.editing) {
    state.editTool = 'pencil';
    updateEditToolbar();
    showToast('编辑模式：画笔绘制，右键退出');
  } else {
    hideColorPicker();
    state.isPainting = false;
    state.shapeStart = null;
    showToast('已退出编辑模式');
  }
}

// ============================================================
// Color Picker
// ============================================================

export function hideColorPicker() {
  $('colorPicker').classList.remove('visible');
  state.editingCell = null;
}

// Close picker on outside click
document.addEventListener('click', e => {
  if (!$('colorPicker').contains(e.target) && !e.target.closest('.canvas-area canvas')) {
    hideColorPicker();
  }
});

// ============================================================
// Edit Toolbar
// ============================================================
export function setupEditToolbar() {
  $('editToolbar').querySelectorAll('.etool[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.editTool = btn.dataset.tool;
      updateEditToolbar();
    });
  });
  updateEditColorDisplay();
}

export function updateEditToolbar() {
  $('editToolbar').querySelectorAll('.etool[data-tool]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tool === state.editTool);
  });
}

function updateEditColorDisplay() {
  const disp = $('editColorDisplay');
  disp.style.background = state.selectedColor ? state.selectedColor.hex : '#ccc';
}

export function setEditColor(color) {
  state.selectedColor = color;
  updateEditColorDisplay();
}

// ============================================================
// Drawing Tools
// ============================================================
function paintCell(gx, gy) {
  if (gx < 0 || gx >= state.gridW || gy < 0 || gy >= state.gridH) return;
  if (state.editTool === 'eraser') {
    state.grid[gy][gx] = null;
  } else if (state.selectedColor) {
    state.grid[gy][gx] = state.selectedColor;
  }
  state.dirtyEdits = true;
  render(); // legend updates on stroke end (mouseup), not per cell
}

function floodFill(gx, gy, newColor) {
  if (gx < 0 || gx >= state.gridW || gy < 0 || gy >= state.gridH) return;
  const target = state.grid[gy][gx];
  const targetCode = target ? target.code : null;
  const newCode = newColor ? newColor.code : null;
  if (targetCode === newCode) return;

  const stack = [[gx, gy]];
  const visited = new Set();
  while (stack.length) {
    const [x, y] = stack.pop();
    const key = `${x},${y}`;
    if (visited.has(key)) continue;
    if (x < 0 || x >= state.gridW || y < 0 || y >= state.gridH) continue;
    const cell = state.grid[y][x];
    const cellCode = cell ? cell.code : null;
    if (cellCode !== targetCode) continue;
    visited.add(key);
    state.grid[y][x] = newColor ? { ...newColor } : null;
    stack.push([x-1,y],[x+1,y],[x,y-1],[x,y+1]);
  }
  state.dirtyEdits = true;
  render();
  updateLegend();
}

function getLinePixels(x0, y0, x1, y1) {
  const pixels = [];
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let cx = x0, cy = y0;
  while (true) {
    pixels.push([cx, cy]);
    if (cx === x1 && cy === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; cx += sx; }
    if (e2 < dx) { err += dx; cy += sy; }
  }
  return pixels;
}

function getRectPixels(x0, y0, x1, y1) {
  const pixels = [];
  const minX = Math.min(x0, x1), maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1), maxY = Math.max(y0, y1);
  for (let x = minX; x <= maxX; x++) { pixels.push([x, minY]); pixels.push([x, maxY]); }
  for (let y = minY + 1; y < maxY; y++) { pixels.push([minX, y]); pixels.push([maxX, y]); }
  return pixels;
}
