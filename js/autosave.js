import { state } from './state.js';
import { serializeProject, applyProject } from './project.js';
import { showToast } from './ui.js';

// ============================================================
// Autosave — persists the current project to localStorage so a
// refresh/crash never loses work. Triggered from saveHistory()
// (i.e. every committed edit / regeneration), debounced.
// Serialization is shared with manual save via project.js, so the
// two can't drift (display settings + progress are always included).
// ============================================================
const KEY = 'beadpop.autosave';
let timer = null;

export function scheduleAutosave() {
  clearTimeout(timer);
  timer = setTimeout(saveNow, 800);
}

export function saveNow() {
  if (!state.grid) return;
  const data = serializeProject();
  if (!data) return;
  data.savedAt = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) { /* quota / private mode — silently skip */ }
}

export function tryRestore() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) { return false; }
  if (!applyProject(data)) return false;
  showToast('已恢复上次的图案');
  return true;
}
