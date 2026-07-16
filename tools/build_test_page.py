# -*- coding: utf-8 -*-
"""Regenerate test-run.html: copy index.html + inject functional test script.
Usage:  python tools/build_test_page.py
Run:    chrome --headless=new --virtual-time-budget=15000 --dump-dom http://127.0.0.1:8321/test-run.html
Pass criteria: <title> becomes TESTS-PASS
"""
TEST_BLOCK = r"""<script type="module">
import { state, $ } from './js/state.js';
import { loadImage, convertImage } from './js/convert.js';
import { saveHistory, undo, redo } from './js/history.js';
import { getColorCounts } from './js/legend.js';
import { enterStepMode, exitStepMode, getStepHighlightedCells } from './js/guide.js';
import { PALETTE_BY_CODE, currentBrand, setOwnedCodes } from './js/palette.js';

const results = [];
const ok = (name, cond) => results.push((cond ? 'PASS' : 'FAIL') + ' ' + name);

function makeTestFile() {
  return new Promise(res => {
    const c = document.createElement('canvas');
    c.width = 40; c.height = 30;
    const g = c.getContext('2d');
    g.fillStyle = '#e8192c'; g.fillRect(0, 0, 20, 15);
    g.fillStyle = '#2196f3'; g.fillRect(20, 0, 20, 15);
    g.fillStyle = '#4caf50'; g.fillRect(0, 15, 20, 15);
    g.fillStyle = '#ffffff'; g.fillRect(20, 15, 20, 15);
    c.toBlob(b => res(new File([b], 'test.png', { type: 'image/png' })));
  });
}
function waitFor(fn, timeout = 8000) {
  return new Promise((res, rej) => {
    const t0 = Date.now();
    const timer = setInterval(() => {
      if (fn()) { clearInterval(timer); res(); }
      else if (Date.now() - t0 > timeout) { clearInterval(timer); rej(new Error('timeout')); }
    }, 50);
  });
}

(async () => {
  try {
    loadImage(await makeTestFile());
    await waitFor(() => state.originalImage);
    ok('image loaded', !!state.originalImage);

    convertImage();
    ok('grid created', !!state.grid);
    ok('grid size 29x22', state.gridW === 29 && state.gridH === 22);
    const counts = getColorCounts();
    const codes = Object.keys(counts);
    ok('>=3 distinct colors', codes.length >= 3);
    const total = Object.values(counts).reduce((s, c) => s + c.count, 0);
    ok('bead count = grid area', total === state.gridW * state.gridH);
    ok('legend rendered', document.querySelectorAll('.legend-item').length === codes.length);
    ok('legend count text', $('legendCount').textContent.includes('色'));

    const before = state.grid[0][0].code;
    state.grid[0][0] = null; saveHistory();
    ok('cell erased', state.grid[0][0] === null);
    undo();
    ok('undo restores cell', !!state.grid[0][0] && state.grid[0][0].code === before);
    redo();
    ok('redo re-erases', state.grid[0][0] === null);
    undo();

    enterStepMode('row');
    ok('step row highlight = gridW', getStepHighlightedCells().size === state.gridW);
    exitStepMode();

    $('enableDither').checked = true;
    convertImage();
    ok('dither convert ok', !!state.grid && state.grid.length === state.gridH);
    $('enableDither').checked = false;

    ok('default brand is mard', currentBrand === 'mard');
    ok('mard code format', /^[A-Z]\d+$/.test(state.grid[2][2].code));
    $('brandSelect').value = 'mixiaowo';
    $('brandSelect').dispatchEvent(new Event('change'));
    convertImage();
    ok('brand switch convert ok', !!state.grid && PALETTE_BY_CODE.has(state.grid[2][2].code));
    ok('mixiaowo codes numeric', /^\d+$/.test(state.grid[2][2].code));

    const keep = [state.grid[2][2].code, state.grid[2][20].code];
    setOwnedCodes(keep);
    convertImage();
    const usedCodes = Object.keys(getColorCounts());
    ok('owned filter restricts colors', usedCodes.length <= 2 && usedCodes.every(c => keep.includes(c)));
    setOwnedCodes(null);
    setOwnedCodes(['1']);
    document.querySelectorAll('.color-filter .chip').forEach(ch => { if (ch.classList.contains('active')) ch.click(); });
    const gridBefore = state.grid;
    convertImage();
    ok('empty available colors guarded', state.grid === gridBefore);
    document.querySelectorAll('.color-filter .chip').forEach(ch => { if (!ch.classList.contains('active')) ch.click(); });
    setOwnedCodes(null);
  } catch (err) {
    results.push('FAIL exception: ' + err.message + ' ' + (err.stack || ''));
  }
  const pre = document.createElement('pre');
  pre.id = 'testResults';
  pre.textContent = results.join(' | ');
  document.body.appendChild(pre);
  document.title = results.every(r => r.startsWith('PASS')) ? 'TESTS-PASS' : 'TESTS-FAIL';
})();
</script>"""

src = open('index.html', encoding='utf-8').read()
marker = '<script type="module" src="js/main.js"></script>'
assert marker in src
open('test-run.html', 'w', encoding='utf-8').write(src.replace(marker, marker + chr(10) + TEST_BLOCK))
print('test-run.html regenerated')
