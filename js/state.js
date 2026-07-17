// ============================================================
// App State
// ============================================================
export const state = {
  gridW: 58, gridH: 58,
  grid: null,        // 2D array of { code, hex, name, family } or null (empty)
  originalImage: null,
  zoom: 1, panX: 0, panY: 0,
  isDragging: false, dragStartX: 0, dragStartY: 0,
  editing: false, editingCell: null,
  editTool: 'pencil', selectedColor: null,
  isPainting: false, lastPaintCell: null, shapeStart: null,
  stepMode: null, stepIndex: 0, stepColorOrder: [],
  history: [], historyIndex: -1,
  dirtyEdits: false, // true once the user hand-edits; blocks live-preview from silently overwriting
};

export const excludedFamilies = new Set();

// ============================================================
// DOM References
// ============================================================
export const $ = id => document.getElementById(id);
export const canvas = $('mainCanvas');
export const ctx = canvas.getContext('2d');
export const canvasArea = $('canvasArea');

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function isTypingTarget(target) {
  return target && (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  );
}

// 珠径与底板规格（决定成品尺寸/底板数量计算）
export function getBoardSpec() {
  const [bead, board] = $('boardSpec').value.split('-');
  return { beadMm: parseFloat(bead), boardN: parseInt(board, 10) };
}

// 拼装进度：已完成格子集合（索引 = y * gridW + x），随自动保存持久化
export const doneCells = new Set();
