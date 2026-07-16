import { state, $ } from './state.js';
import { PALETTE_BY_CODE } from './palette.js';
import { render } from './render.js';
import { updateLegend } from './legend.js';
import { scheduleAutosave } from './autosave.js';

// ============================================================
// History (Undo/Redo)
// Snapshots store color codes (strings), not object copies —
// restored via PALETTE_BY_CODE to keep memory footprint small.
// ============================================================
export function saveHistory() {
  if (!state.grid) return;
  const snapshot = state.grid.map(row => row.map(cell => cell ? cell.code : null));
  state.history = state.history.slice(0, state.historyIndex + 1);
  state.history.push(snapshot);
  if (state.history.length > 50) state.history.shift();
  state.historyIndex = state.history.length - 1;
  updateHistoryButtons();
  scheduleAutosave();
}

function restoreSnapshot(snapshot) {
  state.grid = snapshot.map(row => row.map(code => code ? PALETTE_BY_CODE.get(code) || null : null));
  render();
  updateLegend();
  updateHistoryButtons();
}

export function undo() {
  if (state.historyIndex <= 0) return;
  state.historyIndex--;
  restoreSnapshot(state.history[state.historyIndex]);
}

export function redo() {
  if (state.historyIndex >= state.history.length - 1) return;
  state.historyIndex++;
  restoreSnapshot(state.history[state.historyIndex]);
}

// Clears the stack (e.g. after brand switch — old snapshots hold foreign codes)
export function resetHistory() {
  state.history = [];
  state.historyIndex = -1;
  updateHistoryButtons();
}

function updateHistoryButtons() {
  $('btnUndo').disabled = state.historyIndex <= 0;
  $('btnRedo').disabled = state.historyIndex >= state.history.length - 1;
}
