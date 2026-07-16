import { excludedFamilies } from './state.js';
import { PALETTES, DEFAULT_BRAND } from './palettes.js';

// ============================================================
// Color Conversion
// ============================================================
function srgbToLinear(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }

export function hexToRgb(hex) {
  hex = hex.replace('#','');
  return [parseInt(hex.substr(0,2),16), parseInt(hex.substr(2,2),16), parseInt(hex.substr(4,2),16)];
}

// ============================================================
// OKLab Color Space (Björn Ottosson)
// ============================================================
export function rgbToOklab(r, g, b) {
  // sRGB → linear
  const rl = srgbToLinear(r), gl = srgbToLinear(g), bl = srgbToLinear(b);
  // linear → LMS
  const l = 0.4122214708*rl + 0.5363325363*gl + 0.0514459929*bl;
  const m = 0.2119034982*rl + 0.6806995451*gl + 0.1073969566*bl;
  const s = 0.0883024619*rl + 0.2817188376*gl + 0.6299787005*bl;
  // LMS → okLMS (cube root)
  const l_ = Math.cbrt(l), m_ = Math.cbrt(m), s_ = Math.cbrt(s);
  // okLMS → OKLab
  return [
    0.2104542553*l_ + 0.7936177850*m_ - 0.0040720468*s_,
    1.9779984951*l_ - 2.4285922050*m_ + 0.4505937099*s_,
    0.0259040371*l_ + 0.7827717662*m_ - 0.8086757660*s_,
  ];
}

// ============================================================
// Active Brand Palette
// PALETTE_LAB / PALETTE_BY_CODE are live bindings — importers
// always see the currently selected brand after setBrand().
// ============================================================
export let currentBrand = DEFAULT_BRAND;
export let ACTIVE_PALETTE = [];
export let PALETTE_LAB = [];
export let PALETTE_BY_CODE = new Map();

// Memoized per RGB value; must be cleared whenever matching
// inputs change (brand switch, excludedFamilies toggle)
const matchCache = new Map();
export function clearMatchCache() { matchCache.clear(); }

// "我的色库": Set of owned codes for the current brand, or null = use all
export let ownedCodes = null;
function loadOwned(brandId) {
  try {
    const arr = JSON.parse(localStorage.getItem('beadpop.owned.' + brandId));
    ownedCodes = Array.isArray(arr) && arr.length ? new Set(arr) : null;
  } catch (e) { ownedCodes = null; }
}
export function setOwnedCodes(codes) {
  ownedCodes = codes && codes.length ? new Set(codes) : null;
  try {
    if (ownedCodes) localStorage.setItem('beadpop.owned.' + currentBrand, JSON.stringify([...ownedCodes]));
    else localStorage.removeItem('beadpop.owned.' + currentBrand);
  } catch (e) { /* private mode */ }
  clearMatchCache();
}
export function availableColorCount() {
  return PALETTE_LAB.reduce((n, c) =>
    n + (!excludedFamilies.has(c.family) && (!ownedCodes || ownedCodes.has(c.code)) ? 1 : 0), 0);
}

export function setBrand(brandId) {
  if (!PALETTES[brandId]) brandId = DEFAULT_BRAND;
  currentBrand = brandId;
  ACTIVE_PALETTE = PALETTES[brandId].colors;
  PALETTE_LAB = ACTIVE_PALETTE.map(c => {
    const [r,g,b] = hexToRgb(c.hex);
    return { ...c, lab: rgbToOklab(r,g,b), rgb: [r,g,b] };
  });
  PALETTE_BY_CODE = new Map(PALETTE_LAB.map(c => [c.code, c]));
  loadOwned(brandId);
  clearMatchCache();
  try { localStorage.setItem('beadpop.brand', brandId); } catch (e) { /* private mode */ }
}

// Initialize from persisted preference
let savedBrand = DEFAULT_BRAND;
try { savedBrand = localStorage.getItem('beadpop.brand') || DEFAULT_BRAND; } catch (e) { /* private mode */ }
setBrand(savedBrand);

// ============================================================
// Color Matching (OKLab — perceptually uniform, fast Euclidean)
// ============================================================
export function findNearestColor(r, g, b) {
  const key = (r << 16) | (g << 8) | b;
  const cached = matchCache.get(key);
  if (cached !== undefined) return cached;
  const lab = rgbToOklab(r, g, b);
  let best = null, bestDist = Infinity;
  for (const c of PALETTE_LAB) {
    if (excludedFamilies.has(c.family)) continue;
    if (ownedCodes && !ownedCodes.has(c.code)) continue;
    const dr = lab[0]-c.lab[0], dg = lab[1]-c.lab[1], db = lab[2]-c.lab[2];
    const d = dr*dr + dg*dg + db*db;
    if (d < bestDist) { bestDist = d; best = c; }
  }
  matchCache.set(key, best);
  return best;
}
