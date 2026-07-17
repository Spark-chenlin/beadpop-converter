import { state, $, getBoardSpec } from './state.js';
import { getColorCounts } from './legend.js';
import { PALETTES } from './palettes.js';
import { currentBrand, hexToRgb } from './palette.js';
import { showToast } from './ui.js';

// ============================================================
// 打印图纸 — 分板分页，纯前端。用户在打印对话框选「另存为 PDF」即得电子图纸。
// 每块底板一页，坐标每格标行列号，每 10 格加粗线，支持彩色 / 黑白符号两种模式。
// ============================================================

// 高辨识度符号集；颜色数超出时回退用色号文本
const SYMBOLS = ['●','○','■','□','▲','△','▼','▽','◆','◇','★','☆','✚','✕','♠','♥',
                 '♦','♣','⬤','◐','◑','◒','◓','⊕','⊗','⊙','＋','Ｘ','▣','▤'];

function assignSymbols(sorted) {
  const m = new Map();
  sorted.forEach((c, i) => m.set(c.code, i < SYMBOLS.length ? SYMBOLS[i] : c.code));
  return m;
}

function renderThumb() {
  const { grid, gridW, gridH } = state;
  const cell = Math.max(2, Math.min(6, Math.floor(480 / Math.max(gridW, gridH))));
  const cv = document.createElement('canvas');
  cv.width = gridW * cell; cv.height = gridH * cell;
  cv.className = 'print-thumb';
  const c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  for (let y = 0; y < gridH; y++) for (let x = 0; x < gridW; x++) {
    const b = grid[y][x]; if (!b) continue;
    c.fillStyle = b.hex; c.fillRect(x * cell, y * cell, cell, cell);
  }
  return cv;
}

function renderBoard(x0, y0, x1, y1, cell, mode, showLabel, symMap) {
  const cols = x1 - x0, rows = y1 - y0, m = 22;
  const cv = document.createElement('canvas');
  cv.width = cols * cell + m; cv.height = rows * cell + m;
  const c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  const ox = m, oy = m;
  c.textAlign = 'center'; c.textBaseline = 'middle';

  // 格子填充 + 符号/色号
  for (let gy = y0; gy < y1; gy++) for (let gx = x0; gx < x1; gx++) {
    const b = state.grid[gy][gx];
    if (!b) continue;
    const px = ox + (gx - x0) * cell, py = oy + (gy - y0) * cell;
    if (mode === 'color') { c.fillStyle = b.hex; c.fillRect(px, py, cell, cell); }
    if (showLabel) {
      const label = mode === 'symbol' ? symMap.get(b.code) : b.code;
      let ink = '#000';
      if (mode === 'color') {
        const [r, g, bl] = hexToRgb(b.hex);
        ink = (0.299 * r + 0.587 * g + 0.114 * bl) > 140 ? '#000' : '#fff';
      }
      c.fillStyle = ink;
      c.font = `${Math.floor(cell * (mode === 'symbol' ? 0.6 : 0.42))}px sans-serif`;
      c.fillText(label, px + cell / 2, py + cell / 2 + 1);
    }
  }

  // 网格线：每 10 格（全局坐标）加粗，便于定位
  for (let gx = x0; gx <= x1; gx++) {
    const px = ox + (gx - x0) * cell;
    c.strokeStyle = gx % 10 === 0 ? '#000' : '#c4c4c4';
    c.lineWidth = gx % 10 === 0 ? 1.4 : 0.5;
    c.beginPath(); c.moveTo(px, oy); c.lineTo(px, oy + rows * cell); c.stroke();
  }
  for (let gy = y0; gy <= y1; gy++) {
    const py = oy + (gy - y0) * cell;
    c.strokeStyle = gy % 10 === 0 ? '#000' : '#c4c4c4';
    c.lineWidth = gy % 10 === 0 ? 1.4 : 0.5;
    c.beginPath(); c.moveTo(ox, py); c.lineTo(ox + cols * cell, py); c.stroke();
  }

  // 坐标（全局行列号）
  c.fillStyle = '#000';
  c.font = `${Math.min(11, Math.floor(cell * 0.5))}px sans-serif`;
  for (let gx = x0; gx < x1; gx++) c.fillText(gx + 1, ox + (gx - x0) * cell + cell / 2, oy / 2);
  for (let gy = y0; gy < y1; gy++) c.fillText(gy + 1, ox / 2, oy + (gy - y0) * cell + cell / 2);

  return cv;
}

// 构建打印视图 DOM，返回页数（封面 + 各板）
export function buildPrintView() {
  if (!state.grid) return 0;
  const { gridW, gridH } = state;
  const { beadMm, boardN } = getBoardSpec();
  const mode = $('printMode').value;
  const cell = parseInt($('printCell').value, 10);
  const showLabel = $('printShowLabel').checked;
  const brand = PALETTES[currentBrand].label;
  const counts = getColorCounts();
  const sorted = Object.values(counts).sort((a, b) => b.count - a.count);
  const total = sorted.reduce((s, c) => s + c.count, 0);
  const symMap = assignSymbols(sorted);
  const bx = Math.ceil(gridW / boardN), by = Math.ceil(gridH / boardN);

  const view = $('printView');
  view.innerHTML = '';

  // 封面页：缩略图 + 材料 + 图例
  const cover = document.createElement('div');
  cover.className = 'print-page print-cover';
  const h1 = document.createElement('h1');
  h1.textContent = `拼豆图纸 · ${brand}`;
  cover.appendChild(h1);
  cover.appendChild(renderThumb());
  const meta = document.createElement('div');
  meta.className = 'print-meta';
  meta.innerHTML = `成品 ${(gridW * beadMm / 10).toFixed(1)} × ${(gridH * beadMm / 10).toFixed(1)} cm　|　${gridW}×${gridH} 格　|　底板 ${bx}×${by}=${bx * by} 块（${beadMm}mm/${boardN}孔）<br>珠子 ${total} 颗　|　颜色 ${sorted.length} 色　|　模式 ${mode === 'symbol' ? '黑白符号' : '彩色'}`;
  cover.appendChild(meta);
  const legend = document.createElement('div');
  legend.className = 'print-legend';
  legend.innerHTML = sorted.map(c => {
    const sw = mode === 'symbol'
      ? `<span class="sw">${symMap.get(c.code)}</span>`
      : `<span class="sw" style="background:${c.hex}"></span>`;
    return `<div class="row">${sw}<span>${c.code} ${c.name} ×${c.count}</span></div>`;
  }).join('');
  cover.appendChild(legend);
  view.appendChild(cover);

  // 各底板一页
  for (let br = 0; br < by; br++) for (let bc = 0; bc < bx; bc++) {
    const x0 = bc * boardN, y0 = br * boardN;
    const x1 = Math.min((bc + 1) * boardN, gridW), y1 = Math.min((br + 1) * boardN, gridH);
    const page = document.createElement('div');
    page.className = 'print-page';
    const h2 = document.createElement('h2');
    h2.textContent = `底板 第${br + 1}排 第${bc + 1}列　行 ${y0 + 1}–${y1}　列 ${x0 + 1}–${x1}`;
    page.appendChild(h2);
    page.appendChild(renderBoard(x0, y0, x1, y1, cell, mode, showLabel, symMap));
    view.appendChild(page);
  }

  return bx * by + 1;
}

export function printPattern() {
  if (!state.grid) return showToast('请先生成图案');
  const pages = buildPrintView();
  if (pages > 0) {
    showToast(`图纸已生成（${pages} 页），准备打印`);
    setTimeout(() => window.print(), 150);
  }
}
