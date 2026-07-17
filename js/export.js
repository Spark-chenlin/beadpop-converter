import { state, $, getBoardSpec } from './state.js';
import { PALETTE_BY_CODE, currentBrand, setBrand } from './palette.js';
import { PALETTES } from './palettes.js';
import { getColorCounts, updateLegend } from './legend.js';
import { saveHistory } from './history.js';
import { render, centerGrid } from './render.js';
import { getImageAdjustments } from './convert.js';
import { showToast } from './ui.js';

// ============================================================
// Export
// ============================================================
export function exportPNG() {
  if (!state.grid) return;

  const { grid, gridW, gridH } = state;
  const shape = $('exportShape').value === 'auto' ? $('beadShape').value : $('exportShape').value;
  const showCode = $('exportShowCode').checked;
  const cellSize = parseInt($('exportCellSize').value);
  const bgMode = $('exportBg').value;
  const counts = getColorCounts();
  const sorted = Object.values(counts).sort((a, b) => b.count - a.count);
  const pad = 40;
  const legendW = 300;
  const legendHeaderH = 104;
  const legendRowH = 18;
  const w = gridW * cellSize + pad * 2 + legendW;
  const h = Math.max(gridH * cellSize + pad * 2, legendHeaderH + sorted.length * legendRowH + pad * 2, 600);

  const expCanvas = document.createElement('canvas');
  expCanvas.width = w;
  expCanvas.height = h;
  const ectx = expCanvas.getContext('2d');

  // Background
  if (bgMode === 'transparent') {
    // leave transparent
  } else if (bgMode === 'white') {
    ectx.fillStyle = '#ffffff';
    ectx.fillRect(0, 0, w, h);
  } else {
    ectx.fillStyle = '#1a1a2e';
    ectx.fillRect(0, 0, w, h);
  }

  // Grid background
  if (bgMode === 'transparent') {
    ectx.fillStyle = 'rgba(42,42,42,0.8)';
  } else if (bgMode === 'white') {
    ectx.fillStyle = '#e8e8e8';
  } else {
    ectx.fillStyle = '#2a2a2a';
  }
  const ox = pad, oy = pad;
  ectx.fillRect(ox, oy, gridW * cellSize, gridH * cellSize);

  // Draw beads
  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const bead = grid[y][x];
      if (!bead) continue;
      const cx = ox + x * cellSize + cellSize / 2;
      const cy = oy + y * cellSize + cellSize / 2;
      const r = cellSize * 0.42;

      ectx.fillStyle = bead.hex;

      if (shape === 'circle') {
        ectx.beginPath();
        ectx.arc(cx, cy, r, 0, Math.PI * 2);
        ectx.fill();
        // 3D highlight
        ectx.fillStyle = 'rgba(255,255,255,0.15)';
        ectx.beginPath();
        ectx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.5, 0, Math.PI * 2);
        ectx.fill();
      } else if (shape === 'square') {
        const px = ox + x * cellSize + cellSize * 0.05;
        const py = oy + y * cellSize + cellSize * 0.05;
        ectx.fillRect(px, py, cellSize * 0.9, cellSize * 0.9);
      } else {
        // rounded
        const px = ox + x * cellSize + cellSize * 0.05;
        const py = oy + y * cellSize + cellSize * 0.05;
        const sz = cellSize * 0.9;
        const rad = cellSize * 0.12;
        ectx.beginPath();
        ectx.moveTo(px + rad, py);
        ectx.lineTo(px + sz - rad, py);
        ectx.quadraticCurveTo(px + sz, py, px + sz, py + rad);
        ectx.lineTo(px + sz, py + sz - rad);
        ectx.quadraticCurveTo(px + sz, py + sz, px + sz - rad, py + sz);
        ectx.lineTo(px + rad, py + sz);
        ectx.quadraticCurveTo(px, py + sz, px, py + sz - rad);
        ectx.lineTo(px, py + rad);
        ectx.quadraticCurveTo(px, py, px + rad, py);
        ectx.closePath();
        ectx.fill();
      }

      // Code label
      if (showCode) {
        ectx.fillStyle = shape === 'circle' ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.5)';
        ectx.font = `bold ${cellSize * 0.3}px sans-serif`;
        ectx.textAlign = 'center';
        ectx.textBaseline = 'middle';
        ectx.fillText(bead.code, cx, cy);
      }
    }
  }

  // Row/column numbers
  ectx.fillStyle = bgMode === 'white' ? '#999' : 'rgba(255,255,255,0.4)';
  ectx.font = `bold ${cellSize * 0.35}px sans-serif`;
  ectx.textAlign = 'center';
  ectx.textBaseline = 'middle';
  for (let y = 0; y < gridH; y++) ectx.fillText(y + 1, ox - 15, oy + y * cellSize + cellSize / 2);
  for (let x = 0; x < gridW; x++) ectx.fillText(x + 1, ox + x * cellSize + cellSize / 2, oy - 15);

  // Legend
  const lx = ox + gridW * cellSize + 30;
  let ly = oy;
  ectx.fillStyle = bgMode === 'white' ? '#333' : '#eee';
  ectx.font = 'bold 14px sans-serif';
  ectx.textAlign = 'left';
  ectx.textBaseline = 'top';
  ectx.fillText('颜色图例', lx, ly);
  ly += 24;

  const totalBeads = sorted.reduce((sum, c) => sum + c.count, 0);
  const { beadMm, boardN } = getBoardSpec();
  const widthCm = ((gridW * beadMm) / 10).toFixed(1);
  const heightCm = ((gridH * beadMm) / 10).toFixed(1);
  const boardsX = Math.ceil(gridW / boardN);
  const boardsY = Math.ceil(gridH / boardN);
  ectx.fillStyle = bgMode === 'white' ? '#555' : '#ccc';
  ectx.font = '12px sans-serif';
  ectx.fillText(`尺寸 ${widthCm} × ${heightCm} cm`, lx, ly); ly += 18;
  ectx.fillText(`底板 ${boardsX} × ${boardsY} = ${boardsX * boardsY} 块`, lx, ly); ly += 18;
  ectx.fillText(`总数 ${totalBeads} 颗 / ${sorted.length} 色`, lx, ly); ly += 24;

  for (const c of sorted) {
    ectx.fillStyle = c.hex;
    ectx.beginPath();
    ectx.arc(lx + 8, ly + 8, 6, 0, Math.PI * 2);
    ectx.fill();
    ectx.fillStyle = bgMode === 'white' ? '#333' : '#ccc';
    ectx.font = '12px sans-serif';
    ectx.fillText(`${c.code} ${c.name} ×${c.count}`, lx + 20, ly + 2);
    ly += 18;
  }

  // Download
  const link = document.createElement('a');
  link.download = `拼豆图案_${gridW}x${gridH}.png`;
  link.href = expCanvas.toDataURL('image/png');
  link.click();
  showToast('PNG 已导出');
}

export function exportJSON() {
  if (!state.grid) return showToast('请先生成图案');
  const data = {
    version: 2,
    brand: currentBrand,
    gridW: state.gridW,
    gridH: state.gridH,
    adjustments: getImageAdjustments(),
    grid: state.grid.map(row => row.map(cell => cell ? cell.code : null)),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.download = `拼豆项目_${state.gridW}x${state.gridH}.json`;
  link.href = URL.createObjectURL(blob);
  link.click();
  showToast('项目已保存');
}

export function importJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result);
      // Validate structure before touching state
      const w = data.gridW, h = data.gridH;
      if (data.version === 1) {
        showToast('旧版本项目文件已不兼容，请重新生成图案');
        return;
      }
      if (data.version !== 2 || !PALETTES[data.brand] ||
          !Number.isInteger(w) || w < 1 || w > 512 ||
          !Number.isInteger(h) || h < 1 || h > 512 ||
          !Array.isArray(data.grid) || data.grid.length !== h ||
          data.grid.some(row => !Array.isArray(row) || row.length !== w)) {
        throw new Error('invalid project file');
      }
      if (data.brand !== currentBrand) {
        setBrand(data.brand);
        // main.js listener syncs the brand select, filter chips and history
        document.dispatchEvent(new Event('beadpop:brand-changed'));
      }
      state.gridW = w;
      state.gridH = h;
      state.grid = data.grid.map(row => row.map(code => code ? PALETTE_BY_CODE.get(code) || null : null));
      if (data.adjustments) {
        const mapping = {
          cropX: data.adjustments.cropX,
          cropY: data.adjustments.cropY,
          imageScale: Math.round((data.adjustments.scale || 1) * 100),
          brightness: data.adjustments.brightness,
          contrast: data.adjustments.contrast,
          saturation: data.adjustments.saturation,
        };
        Object.entries(mapping).forEach(([id, value]) => {
          if ($(id) && Number.isFinite(value)) {
            $(id).value = value;
            $(`${id}Value`).textContent = id === 'cropX' || id === 'cropY' ? value : `${value}%`;
          }
        });
      }
      saveHistory();
      $('emptyHint').style.display = 'none';
      $('zoomInfo').style.display = 'block';
      $('gridInfo').style.display = 'block';
      centerGrid();
      render();
      updateLegend();
      showToast('项目已加载');
    } catch (err) {
      showToast('加载失败：文件格式错误');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

// ============================================================
// 购物清单 — 导出 CSV（Excel 友好，含 BOM 防中文乱码）
// ============================================================
export function shoppingListCsv() {
  if (!state.grid) return '';
  const { gridW, gridH } = state;
  const { beadMm, boardN } = getBoardSpec();
  const brand = PALETTES[currentBrand].label;
  const counts = getColorCounts();
  const sorted = Object.values(counts).sort((a, b) => b.count - a.count);
  const total = sorted.reduce((s, c) => s + c.count, 0);
  const widthCm = (gridW * beadMm / 10).toFixed(1);
  const heightCm = (gridH * beadMm / 10).toFixed(1);
  const boards = `${Math.ceil(gridW / boardN)}×${Math.ceil(gridH / boardN)}`;

  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [];
  lines.push([`拼豆购物清单 (${brand})`].map(q).join(','));
  lines.push([`成品尺寸`, `${widthCm}×${heightCm} cm`].map(q).join(','));
  lines.push([`底板`, `${boards} (${beadMm}mm/${boardN}孔)`].map(q).join(','));
  lines.push([`合计`, `${total} 颗 / ${sorted.length} 色`].map(q).join(','));
  lines.push('');
  lines.push(['色号', '名称', '数量', '建议备料(+10%)'].map(q).join(','));
  for (const c of sorted) lines.push([c.code, c.name, c.count, Math.ceil(c.count * 1.1)].map(q).join(','));
  return '﻿' + lines.join('\r\n');
}

export function exportShoppingList() {
  if (!state.grid) return showToast('请先生成图案');
  const { gridW, gridH } = state;
  const brand = PALETTES[currentBrand].label;
  const blob = new Blob([shoppingListCsv()], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.download = `拼豆购物清单_${brand}_${gridW}x${gridH}.csv`;
  link.href = URL.createObjectURL(blob);
  link.click();
  URL.revokeObjectURL(link.href);
  showToast('购物清单已导出');
}
