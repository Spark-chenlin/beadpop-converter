# -*- coding: utf-8 -*-
"""Regenerate test-run.html: copy index.html + inject functional test script.
Usage:  python tools/build_test_page.py
Run:    chrome --headless=new --virtual-time-budget=15000 --dump-dom http://127.0.0.1:8321/test-run.html
Pass criteria: <title> becomes TESTS-PASS
"""
TEST_BLOCK = r"""<script type="module">
import { state, $, doneCells } from './js/state.js';
import { loadImage, convertImage } from './js/convert.js';
import { render } from './js/render.js';
import { setEditColor } from './js/editor.js';
import { saveHistory, undo, redo } from './js/history.js';
import { getColorCounts } from './js/legend.js';
import { enterStepMode, exitStepMode, getStepHighlightedCells } from './js/guide.js';
import { PALETTE_BY_CODE, currentBrand, setOwnedCodes } from './js/palette.js';
import { saveNow, tryRestore } from './js/autosave.js';
import { shoppingListCsv } from './js/export.js';
import { buildPrintView } from './js/print.js';
import { serializeProject, applyProject } from './js/project.js';
import { PALETTE_LAB } from './js/palette.js';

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
    const gr = g.createLinearGradient(0, 0, 40, 0);
    gr.addColorStop(0, '#ff0000'); gr.addColorStop(0.25, '#ffff00');
    gr.addColorStop(0.5, '#00cc66'); gr.addColorStop(0.75, '#3366ff'); gr.addColorStop(1, '#cc33cc');
    g.fillStyle = gr; g.fillRect(0, 26, 40, 4);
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

    convertImage();
    const fullColors = Object.keys(getColorCounts()).length;
    ok('gradient gives >8 colors', fullColors > 8);
    $('maxColors').value = '8';
    convertImage();
    ok('max colors limits to <=8', Object.keys(getColorCounts()).length <= 8);
    $('maxColors').value = '0';

    $('removeBg').checked = true;
    $('bgTolerance').value = '30';
    convertImage();
    const beadsAfterBg = Object.values(getColorCounts()).reduce((s, c) => s + c.count, 0);
    ok('bg removal drops beads', beadsAfterBg < state.gridW * state.gridH);

    $('outlineMode').value = 'dark';
    convertImage();
    const beadsWithOutline = Object.values(getColorCounts()).reduce((s, c) => s + c.count, 0);
    ok('outline adds beads', beadsWithOutline > beadsAfterBg);
    $('outlineMode').value = 'none';
    $('removeBg').checked = false;
    convertImage();

    saveNow();
    const savedCode = state.grid[2][2].code;
    state.grid = null;
    const restored = tryRestore();
    ok('autosave restores grid', restored && !!state.grid && state.grid[2][2].code === savedCode && state.gridW === 29);
    localStorage.removeItem('beadpop.autosave');

    enterStepMode('row');
    ok('row segments format', $('stepHighlightInfo').textContent.includes('×'));
    const row0Beads = state.grid[0].filter(Boolean).length;
    $('stepMarkDone').click();
    ok('mark current done', doneCells.size === row0Beads && state.stepIndex === 1);
    ok('done pct shown', $('stepDonePct').textContent.includes('已拼'));
    document.querySelector('#stepBar [data-mode="color"]').click();
    ok('color mode remaining label', $('stepLabel').textContent.includes('剩'));
    $('stepColorSort').value = 'light';
    $('stepColorSort').dispatchEvent(new Event('change'));
    ok('light sort works', $('stepLabel').textContent.length > 0);
    $('stepColorSort').value = 'count';
    saveNow();
    doneCells.clear();
    tryRestore();
    ok('done cells persisted', doneCells.size === row0Beads);
    localStorage.removeItem('beadpop.autosave');
    exitStepMode();
    doneCells.clear();

    $('boardSpec').value = '2.6-25';
    $('boardSpec').dispatchEvent(new Event('change'));
    ok('board 25x25 gives 2x1 boards', $('materialSummary').textContent.includes('2 块'));
    $('boardSpec').value = '5-29';
    $('boardSpec').dispatchEvent(new Event('change'));
    ok('5mm size calc 14.5cm', $('materialSummary').textContent.includes('14.5'));
    $('boardSpec').value = '2.6-50';
    $('boardSpec').dispatchEvent(new Event('change'));

    $('boardSize').value = 'custom';
    $('customW').value = '300'; $('customW').dispatchEvent(new Event('change'));
    $('customH').value = '300'; $('customH').dispatchEvent(new Event('change'));
    convertImage();
    ok('custom 300x300 converts', state.gridW === 300 && state.gridH === 300 && state.grid.length === 300);
    $('boardSize').value = 'auto';
    convertImage();

    const csv = shoppingListCsv();
    ok('shopping csv header+total', csv.includes('色号') && csv.includes('合计'));
    $('printMode').value = 'color'; $('printCell').value = '16'; $('printShowLabel').checked = true;
    const pages = buildPrintView();
    ok('print pages match DOM', pages === document.querySelectorAll('#printView .print-page').length && pages >= 2);
    ok('print cover present', !!document.querySelector('#printView .print-cover'));
    $('boardSpec').value = '2.6-25'; $('boardSpec').dispatchEvent(new Event('change'));
    ok('small board splits into 3 pages', buildPrintView() === 3);
    $('boardSpec').value = '2.6-50'; $('boardSpec').dispatchEvent(new Event('change'));
    $('printMode').value = 'symbol';
    buildPrintView();
    ok('symbol legend rows', document.querySelectorAll('#printView .print-legend .row').length > 0);
    $('printView').innerHTML = '';

    // ---- P1-1: hand edit not wiped by live preview ----
    convertImage();
    const oc = PALETTE_LAB.find(c => c.code !== state.grid[0][0].code);
    state.grid[0][0] = oc; state.dirtyEdits = true; const painted = oc.code;
    $('brightness').value = '115'; $('brightness').dispatchEvent(new Event('input'));
    await new Promise(r => setTimeout(r, 400));
    ok('P1-1 hand edit preserved after tweak', state.grid[0][0].code === painted);
    $('brightness').value = '100';
    convertImage();
    ok('P1-1 explicit regen clears dirty', state.dirtyEdits === false);

    // ---- P1-2: full settings round-trip ----
    $('beadShape').value = 'circle'; $('bgColor').value = '#000000'; $('maxColors').value = '16';
    $('showNumbers').checked = true; $('boardSpec').value = '2.6-25';
    const proj = serializeProject();
    $('beadShape').value = 'square'; $('bgColor').value = '#ffffff'; $('maxColors').value = '0';
    $('showNumbers').checked = false; $('boardSpec').value = '2.6-50';
    applyProject(proj);
    ok('P1-2 beadShape restored', $('beadShape').value === 'circle');
    ok('P1-2 bgColor restored', $('bgColor').value === '#000000');
    ok('P1-2 maxColors restored', $('maxColors').value === '16');
    ok('P1-2 showNumbers restored', $('showNumbers').checked === true);
    ok('P1-2 boardSpec restored', $('boardSpec').value === '2.6-25');

    // ---- P1-3: loading a project clears prior done (no cross-talk) ----
    doneCells.add(0); doneCells.add(1); doneCells.add(2);
    const other = serializeProject(); other.done = [];
    applyProject(other);
    ok('P1-3 prior done cleared on load', doneCells.size === 0);

    // ---- P1-4: manual save includes done progress ----
    doneCells.add(5);
    const withDone = serializeProject();
    ok('P1-4 serialize includes done', Array.isArray(withDone.done) && withDone.done.includes(5));
    doneCells.clear();
    $('beadShape').value = 'square'; $('maxColors').value = '0'; $('showNumbers').checked = false; $('boardSpec').value = '2.6-50';

    // ---- P2-6: legend click must not enter edit mode while stepping ----
    convertImage();
    if (state.editing) $('btnToggleEdit').click();
    enterStepMode('row');
    document.querySelector('.legend-item').click();
    ok('P2-6 legend click blocked in guide', state.editing === false && state.stepMode === 'row');
    exitStepMode();
    document.querySelector('.legend-item').click();
    ok('P2-6 legend click works outside guide', state.editing === true);
    $('btnToggleEdit').click();

    // ---- P2-7: regeneration clears stale progress ----
    doneCells.add(3); doneCells.add(4);
    convertImage();
    ok('P2-7 regen clears stale done', doneCells.size === 0);

    // ---- P2-5: labels render outside guide (no blank cells) ----
    doneCells.add(0); doneCells.add(1);
    $('showNumbers').checked = true;
    let renderErr = null;
    try { render(); } catch (e) { renderErr = e.message; }
    ok('P2-5 render with done+labels outside guide', renderErr === null);
    $('showNumbers').checked = false; doneCells.clear();

    // ---- Stage 6: touch editing / tap-to-done (synthetic TouchEvents) ----
    const cv = document.getElementById('mainCanvas');
    const cellPt = (gx, gy) => {
      const r = document.getElementById('canvasArea').getBoundingClientRect();
      return { x: r.left + state.panX + (gx + 0.5) * state.zoom,
               y: r.top + state.panY + (gy + 0.5) * state.zoom };
    };
    const mkTouch = (id, p) => new Touch({ identifier: id, target: cv, clientX: p.x, clientY: p.y });
    const fire = (type, list, changed) => cv.dispatchEvent(new TouchEvent(type, {
      touches: list, targetTouches: list, changedTouches: changed || list, bubbles: true, cancelable: true }));

    convertImage();
    if (state.stepMode) exitStepMode();
    if (!state.editing) $('btnToggleEdit').click();
    const brush = PALETTE_LAB.find(c => c.code !== state.grid[5][5].code);
    setEditColor(brush); state.editTool = 'pencil';
    const p1 = cellPt(5, 5);
    fire('touchstart', [mkTouch(1, p1)]);
    fire('touchend', [], [mkTouch(1, p1)]);
    ok('S6 touch draws a cell', state.grid[5][5].code === brush.code);

    // touch drag paints a stroke
    const beforeStroke = state.grid[7][5] && state.grid[7][5].code;
    fire('touchstart', [mkTouch(2, cellPt(5, 6))]);
    fire('touchmove', [mkTouch(2, cellPt(5, 7))]);
    fire('touchend', [], [mkTouch(2, cellPt(5, 7))]);
    ok('S6 touch drag paints', state.grid[6][5].code === brush.code && state.grid[7][5].code === brush.code && beforeStroke !== brush.code);

    $('btnToggleEdit').click();

    // tap toggles done in guide mode
    enterStepMode('row');
    doneCells.clear();
    const p3 = cellPt(3, 3);
    fire('touchstart', [mkTouch(3, p3)]);
    fire('touchend', [], [mkTouch(3, p3)]);
    ok('S6 tap marks done in guide', doneCells.has(3 * state.gridW + 3));
    fire('touchstart', [mkTouch(4, p3)]);
    fire('touchend', [], [mkTouch(4, p3)]);
    ok('S6 tap again clears done', !doneCells.has(3 * state.gridW + 3));

    // drag must NOT mark done (it pans instead)
    doneCells.clear();
    const pa = cellPt(6, 6), pb = { x: cellPt(6, 6).x + 60, y: cellPt(6, 6).y + 60 };
    fire('touchstart', [mkTouch(5, pa)]);
    fire('touchmove', [mkTouch(5, pb)]);
    fire('touchend', [], [mkTouch(5, pb)]);
    ok('S6 drag does not mark done', doneCells.size === 0);

    // two-finger pinch zooms
    const z0 = state.zoom;
    fire('touchstart', [mkTouch(6, { x: 300, y: 300 }), mkTouch(7, { x: 340, y: 300 })]);
    fire('touchmove', [mkTouch(6, { x: 260, y: 300 }), mkTouch(7, { x: 380, y: 300 })]);
    fire('touchend', [], [mkTouch(6, { x: 260, y: 300 }), mkTouch(7, { x: 380, y: 300 })]);
    ok('S6 pinch zooms', state.zoom > z0);
    exitStepMode(); doneCells.clear();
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
out = src.replace(marker, marker + chr(10) + TEST_BLOCK)
# strip the SW registration so a stale cache can never skew test results
import re as _re
out = _re.sub(r"<script>\s*// PWA:.*?</script>", "", out, flags=_re.S)
open('test-run.html', 'w', encoding='utf-8').write(out)
print('test-run.html regenerated')
