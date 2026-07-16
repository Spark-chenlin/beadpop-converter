import { $ } from './state.js';
import { ACTIVE_PALETTE, ownedCodes, setOwnedCodes } from './palette.js';
import { showToast } from './ui.js';
import { scheduleConvert } from './convert.js';

// ============================================================
// 我的色库 — pick the colors you actually own; matching then
// only uses those. Empty / full selection = use all colors.
// ============================================================
let sel = new Set();

export function setupMyPalette() {
  $('btnMyPalette').addEventListener('click', openModal);
  $('mpAll').addEventListener('click', () => { sel = new Set(ACTIVE_PALETTE.map(c => c.code)); paint(); });
  $('mpNone').addEventListener('click', () => { sel.clear(); paint(); });
  $('mpDone').addEventListener('click', done);
  $('myPaletteModal').addEventListener('click', e => { if (e.target === $('myPaletteModal')) done(); });
  updateMyPaletteButton();
}

function openModal() {
  sel = new Set(ownedCodes ? [...ownedCodes] : ACTIVE_PALETTE.map(c => c.code));
  const grid = $('mpGrid');
  grid.innerHTML = ACTIVE_PALETTE.map(c =>
    `<div class="mp-swatch" data-code="${c.code}" title="${c.code}" style="background:${c.hex}"></div>`
  ).join('');
  grid.querySelectorAll('.mp-swatch').forEach(sw => {
    sw.addEventListener('click', () => {
      const code = sw.dataset.code;
      if (sel.has(code)) sel.delete(code); else sel.add(code);
      sw.classList.toggle('on', sel.has(code));
      updateCount();
    });
  });
  paint();
  $('myPaletteModal').classList.add('visible');
}

function paint() {
  $('mpGrid').querySelectorAll('.mp-swatch').forEach(sw =>
    sw.classList.toggle('on', sel.has(sw.dataset.code)));
  updateCount();
}

function updateCount() {
  $('mpCount').textContent = `${sel.size} / ${ACTIVE_PALETTE.length}`;
}

function done() {
  const useAll = sel.size === 0 || sel.size === ACTIVE_PALETTE.length;
  setOwnedCodes(useAll ? null : [...sel]);
  $('myPaletteModal').classList.remove('visible');
  updateMyPaletteButton();
  scheduleConvert();
  showToast(useAll ? '我的色库：使用全部颜色' : `我的色库已保存（${sel.size} 色），重新生成图案生效`);
}

export function updateMyPaletteButton() {
  $('btnMyPalette').textContent = ownedCodes ? `我的色库（${ownedCodes.size} 色）` : '我的色库（全部）';
}
