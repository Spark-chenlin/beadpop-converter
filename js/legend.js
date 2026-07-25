import { state, $, getBoardSpec } from './state.js';
import { PALETTE_BY_CODE } from './palette.js';
import { toggleEditMode, setEditColor, updateEditToolbar } from './editor.js';
import { showToast } from './ui.js';

// ============================================================
// Legend
// ============================================================
export function updateLegend() {
  if (!state.grid) return;

  const counts = getColorCounts();
  const families = {};
  for (const c of Object.values(counts)) {
    if (!families[c.family]) families[c.family] = [];
    families[c.family].push(c);
  }

  updateMaterialSummary(counts);

  // Sort families
  const familyOrder = ['红','橙','黄','绿','蓝','紫','粉','棕','肤','灰','白黑','荧光','金属'];
  const sortedFamilies = Object.keys(families).sort((a,b) => familyOrder.indexOf(a) - familyOrder.indexOf(b));

  const list = $('legendList');
  const searchTerm = $('legendSearch').value.toLowerCase();
  let html = '';
  let totalColors = 0, totalBeads = 0;

  for (const fam of sortedFamilies) {
    const items = families[fam].filter(c =>
      !searchTerm || c.name.includes(searchTerm) || c.code.toLowerCase().includes(searchTerm)
    ).sort((a,b) => b.count - a.count);

    if (!items.length) continue;

    html += `<div class="legend-family"><div class="legend-family-name">${fam}</div>`;
    for (const c of items) {
      totalColors++;
      totalBeads += c.count;
      html += `<div class="legend-item" data-code="${c.code}">
        <div class="legend-swatch" style="background:${c.hex}"></div>
        <div class="legend-item-info">
          <div class="legend-item-name">${c.name}</div>
          ${c.name !== c.code ? `<div class="legend-item-code">${c.code}</div>` : ''}
        </div>
        <div class="legend-item-count">${c.count}</div>
      </div>`;
    }
    html += '</div>';
  }

  if (!html) html = '<div style="text-align:center;padding:40px 16px;color:var(--text3);font-size:13px">无匹配颜色</div>';

  list.innerHTML = html;
  $('legendCount').textContent = `${totalColors}色 / ${totalBeads}颗`;

  // Click legend item to select for editing
  list.querySelectorAll('.legend-item').forEach(item => {
    item.addEventListener('click', () => {
      const code = item.dataset.code;
      const color = PALETTE_BY_CODE.get(code);
      // Guide and edit modes are mutually exclusive — entering edit while
      // stepping left both active with conflicting highlight/brush semantics
      if (state.stepMode) {
        showToast('引导模式中：退出引导后可编辑');
        return;
      }
      if (!state.editing) toggleEditMode();
      state.editTool = 'pencil';
      setEditColor(color);
      updateEditToolbar();
      list.querySelectorAll('.legend-item').forEach(i => i.classList.remove('selected'));
      item.classList.add('selected');
      showToast(`已选择 ${color.name}，画笔模式`);
    });
  });
}

export function getColorCounts() {
  const counts = {};
  if (!state.grid) return counts;
  for (const row of state.grid) {
    for (const bead of row) {
      if (!bead) continue;
      if (!counts[bead.code]) counts[bead.code] = { ...bead, count: 0 };
      counts[bead.code].count++;
    }
  }
  return counts;
}

function updateMaterialSummary(counts) {
  const totalBeads = Object.values(counts).reduce((sum, c) => sum + c.count, 0);
  const totalColors = Object.keys(counts).length;
  const { beadMm, boardN } = getBoardSpec();
  const widthCm = ((state.gridW * beadMm) / 10).toFixed(1);
  const heightCm = ((state.gridH * beadMm) / 10).toFixed(1);
  const boardsX = Math.ceil(state.gridW / boardN);
  const boardsY = Math.ceil(state.gridH / boardN);
  const boards = boardsX * boardsY;
  $('materialSummary').innerHTML = `
    <div class="material-card">
      <div class="material-label">成品尺寸</div>
      <div class="material-value">${widthCm} × ${heightCm} cm</div>
    </div>
    <div class="material-card">
      <div class="material-label">底板数量</div>
      <div class="material-value">${boardsX} × ${boardsY} = ${boards} 块</div>
    </div>
    <div class="material-card">
      <div class="material-label">珠子总数</div>
      <div class="material-value">${totalBeads} 颗</div>
    </div>
    <div class="material-card">
      <div class="material-label">颜色数量</div>
      <div class="material-value">${totalColors} 色</div>
    </div>`;
}

export function setupLegendSearch() {
  $('legendSearch').addEventListener('input', updateLegend);
}
