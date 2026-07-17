import { $, excludedFamilies } from './state.js';
import { ACTIVE_PALETTE, clearMatchCache } from './palette.js';
import { scheduleConvert } from './convert.js';

// ============================================================
// Color Filter
// Rebuilt on brand switch — chips derive from the active palette.
// ============================================================
export function renderColorFilter() {
  const families = [...new Set(ACTIVE_PALETTE.map(c => c.family))];
  const container = $('colorFilter');
  container.innerHTML = '';
  excludedFamilies.clear();
  families.forEach(f => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip active';
    chip.setAttribute('aria-pressed', 'true');
    chip.textContent = f;
    chip.addEventListener('click', () => {
      chip.classList.toggle('active');
      const active = chip.classList.contains('active');
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
      if (active) excludedFamilies.delete(f);
      else excludedFamilies.add(f);
      clearMatchCache(); // nearest-color memo depends on excluded families
      scheduleConvert();
    });
    container.appendChild(chip);
  });
}

// Sync chips + excludedFamilies from a saved list (used on project load)
export function setExcludedFamilies(families) {
  excludedFamilies.clear();
  const set = new Set(families);
  $('colorFilter').querySelectorAll('.chip').forEach(chip => {
    const excluded = set.has(chip.textContent);
    chip.classList.toggle('active', !excluded);
    chip.setAttribute('aria-pressed', excluded ? 'false' : 'true');
    if (excluded) excludedFamilies.add(chip.textContent);
  });
  clearMatchCache();
}

// ============================================================
// Info Tips (fixed positioning for overflow containers)
// ============================================================
export function setupInfoTips() {
  document.querySelectorAll('.info-tip').forEach(el => {
    el.addEventListener('mouseenter', () => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--tip-top', (rect.bottom + 6) + 'px');
      el.style.setProperty('--tip-left', rect.left + 'px');
    });
  });
}

// ============================================================
// Toast
// ============================================================
export function showToast(msg) {
  const toast = $('toast');
  toast.textContent = msg;
  toast.classList.add('visible');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('visible'), 2000);
}
