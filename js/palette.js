import { excludedFamilies } from './state.js';

// ============================================================
// Artkal S Series Color Palette (2.6mm mini beads)
// ============================================================
export const ARTKAL_PALETTE = [
  // 红色系
  { code: "S01", hex: "#FFFFFF", name: "白色", family: "白黑" },
  { code: "S02", hex: "#F5F5F5", name: "乳白", family: "白黑" },
  { code: "S03", hex: "#1A1A1A", name: "黑色", family: "白黑" },
  { code: "S04", hex: "#2D2D2D", name: "深灰", family: "灰" },
  { code: "S05", hex: "#6B6B6B", name: "中灰", family: "灰" },
  { code: "S06", hex: "#A0A0A0", name: "浅灰", family: "灰" },
  { code: "S07", hex: "#D0D0D0", name: "银灰", family: "灰" },
  { code: "S10", hex: "#E8192C", name: "大红", family: "红" },
  { code: "S11", hex: "#C62828", name: "深红", family: "红" },
  { code: "S12", hex: "#FF5252", name: "亮红", family: "红" },
  { code: "S13", hex: "#FF8A80", name: "浅红", family: "红" },
  { code: "S14", hex: "#D32F2F", name: "暗红", family: "红" },
  { code: "S15", hex: "#B71C1C", name: "酒红", family: "红" },
  { code: "S16", hex: "#FF1744", name: "艳红", family: "红" },
  { code: "S17", hex: "#E57373", name: "粉红", family: "红" },
  { code: "S18", hex: "#FF6F61", name: "珊瑚红", family: "红" },
  // 橙色系
  { code: "S20", hex: "#FF6D00", name: "橙色", family: "橙" },
  { code: "S21", hex: "#FF9100", name: "亮橙", family: "橙" },
  { code: "S22", hex: "#FFB74D", name: "浅橙", family: "橙" },
  { code: "S23", hex: "#E65100", name: "深橙", family: "橙" },
  { code: "S24", hex: "#FF8F00", name: "金橙", family: "橙" },
  { code: "S25", hex: "#FFAB40", name: "蜜橙", family: "橙" },
  { code: "S26", hex: "#BF360C", name: "棕橙", family: "橙" },
  // 黄色系
  { code: "S30", hex: "#FFD600", name: "黄色", family: "黄" },
  { code: "S31", hex: "#FFEB3B", name: "亮黄", family: "黄" },
  { code: "S32", hex: "#FFF176", name: "浅黄", family: "黄" },
  { code: "S33", hex: "#F9A825", name: "深黄", family: "黄" },
  { code: "S34", hex: "#FFC107", name: "金黄", family: "黄" },
  { code: "S35", hex: "#FFD54F", name: "奶黄", family: "黄" },
  { code: "S36", hex: "#F57F17", name: "暗黄", family: "黄" },
  { code: "S37", hex: "#FFF9C4", name: "柠檬黄", family: "黄" },
  // 绿色系
  { code: "S40", hex: "#4CAF50", name: "绿色", family: "绿" },
  { code: "S41", hex: "#2E7D32", name: "深绿", family: "绿" },
  { code: "S42", hex: "#81C784", name: "浅绿", family: "绿" },
  { code: "S43", hex: "#00C853", name: "亮绿", family: "绿" },
  { code: "S44", hex: "#1B5E20", name: "墨绿", family: "绿" },
  { code: "S45", hex: "#A5D6A7", name: "粉绿", family: "绿" },
  { code: "S46", hex: "#76FF03", name: "荧光绿", family: "绿" },
  { code: "S47", hex: "#00E676", name: "翠绿", family: "绿" },
  { code: "S48", hex: "#388E3C", name: "草绿", family: "绿" },
  { code: "S49", hex: "#66BB6A", name: "嫩绿", family: "绿" },
  { code: "S50", hex: "#004D40", name: "深青绿", family: "绿" },
  { code: "S51", hex: "#80CBC4", name: "薄荷绿", family: "绿" },
  { code: "S52", hex: "#009688", name: "青绿", family: "绿" },
  { code: "S53", hex: "#4DB6AC", name: "湖绿", family: "绿" },
  // 蓝色系
  { code: "S60", hex: "#2196F3", name: "蓝色", family: "蓝" },
  { code: "S61", hex: "#1565C0", name: "深蓝", family: "蓝" },
  { code: "S62", hex: "#64B5F6", name: "浅蓝", family: "蓝" },
  { code: "S63", hex: "#0D47A1", name: "藏蓝", family: "蓝" },
  { code: "S64", hex: "#42A5F5", name: "亮蓝", family: "蓝" },
  { code: "S65", hex: "#90CAF9", name: "天蓝", family: "蓝" },
  { code: "S66", hex: "#1976D2", name: "宝蓝", family: "蓝" },
  { code: "S67", hex: "#BBDEFB", name: "粉蓝", family: "蓝" },
  { code: "S68", hex: "#039BE5", name: "电光蓝", family: "蓝" },
  { code: "S69", hex: "#00ACC1", name: "青蓝", family: "蓝" },
  { code: "S70", hex: "#006064", name: "深青", family: "蓝" },
  { code: "S71", hex: "#4DD0E1", name: "浅青", family: "蓝" },
  { code: "S72", hex: "#00838F", name: "湖蓝", family: "蓝" },
  // 紫色系
  { code: "S80", hex: "#9C27B0", name: "紫色", family: "紫" },
  { code: "S81", hex: "#6A1B9A", name: "深紫", family: "紫" },
  { code: "S82", hex: "#CE93D8", name: "浅紫", family: "紫" },
  { code: "S83", hex: "#7B1FA2", name: "暗紫", family: "紫" },
  { code: "S84", hex: "#BA68C8", name: "淡紫", family: "紫" },
  { code: "S85", hex: "#4A148C", name: "酱紫", family: "紫" },
  { code: "S86", hex: "#E1BEE7", name: "粉紫", family: "紫" },
  { code: "S87", hex: "#7C4DFF", name: "亮紫", family: "紫" },
  { code: "S88", hex: "#651FFF", name: "艳紫", family: "紫" },
  { code: "S89", hex: "#311B92", name: "深蓝紫", family: "紫" },
  { code: "S90", hex: "#B388FF", name: "薰衣草", family: "紫" },
  // 粉色系
  { code: "S95", hex: "#E91E63", name: "粉色", family: "粉" },
  { code: "S96", hex: "#F48FB1", name: "浅粉", family: "粉" },
  { code: "S97", hex: "#C2185B", name: "深粉", family: "粉" },
  { code: "S98", hex: "#FF80AB", name: "亮粉", family: "粉" },
  { code: "S99", hex: "#FCE4EC", name: "淡粉", family: "粉" },
  { code: "S100", hex: "#AD1457", name: "玫红", family: "粉" },
  { code: "S101", hex: "#FF4081", name: "艳粉", family: "粉" },
  { code: "S102", hex: "#F8BBD0", name: "粉白", family: "粉" },
  // 棕色系
  { code: "S110", hex: "#795548", name: "棕色", family: "棕" },
  { code: "S111", hex: "#4E342E", name: "深棕", family: "棕" },
  { code: "S112", hex: "#A1887F", name: "浅棕", family: "棕" },
  { code: "S113", hex: "#3E2723", name: "咖啡", family: "棕" },
  { code: "S114", hex: "#8D6E63", name: "可可", family: "棕" },
  { code: "S115", hex: "#D7CCC8", name: "米棕", family: "棕" },
  { code: "S116", hex: "#6D4C41", name: "栗棕", family: "棕" },
  { code: "S117", hex: "#BCAAA4", name: "奶茶", family: "棕" },
  { code: "S118", hex: "#5D4037", name: "巧克力", family: "棕" },
  // 肤色系
  { code: "S120", hex: "#FFCC80", name: "肤色", family: "肤" },
  { code: "S121", hex: "#FFB74D", name: "浅肤", family: "肤" },
  { code: "S122", hex: "#FF9800", name: "深肤", family: "肤" },
  { code: "S123", hex: "#FFE0B2", name: "亮肤", family: "肤" },
  { code: "S124", hex: "#D4A574", name: "小麦色", family: "肤" },
  { code: "S125", hex: "#E8B88A", name: "蜜糖肤", family: "肤" },
  // 特殊色
  { code: "S130", hex: "#FFEB3B", name: "荧光黄", family: "荧光" },
  { code: "S131", hex: "#76FF03", name: "荧光绿", family: "荧光" },
  { code: "S132", hex: "#FF4081", name: "荧光粉", family: "荧光" },
  { code: "S133", hex: "#00E5FF", name: "荧光蓝", family: "荧光" },
  { code: "S134", hex: "#FF6D00", name: "荧光橙", family: "荧光" },
  // 金银
  { code: "S140", hex: "#CFD8DC", name: "银色", family: "金属" },
  { code: "S141", hex: "#FFD700", name: "金色", family: "金属" },
  { code: "S142", hex: "#F5F5F5", name: "珠光白", family: "金属" },
  { code: "S143", hex: "#E0E0E0", name: "珠光银", family: "金属" },
];

// ============================================================
// Color Conversion
// ============================================================
function srgbToLinear(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function linearToSrgb(c) { c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1/2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, c)) * 255); }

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

// Pre-compute OKLab values for all palette colors
export const PALETTE_LAB = ARTKAL_PALETTE.map(c => {
  const [r,g,b] = hexToRgb(c.hex);
  return { ...c, lab: rgbToOklab(r,g,b), rgb: [r,g,b] };
});

// Fast code → color lookup
export const PALETTE_BY_CODE = new Map(PALETTE_LAB.map(c => [c.code, c]));

// ============================================================
// Color Matching (OKLab — perceptually uniform, fast Euclidean)
// ============================================================
// Memoized per RGB value; must be cleared when excludedFamilies changes
const matchCache = new Map();
export function clearMatchCache() { matchCache.clear(); }

export function findNearestColor(r, g, b) {
  const key = (r << 16) | (g << 8) | b;
  const cached = matchCache.get(key);
  if (cached !== undefined) return cached;
  const lab = rgbToOklab(r, g, b);
  let best = null, bestDist = Infinity;
  for (const c of PALETTE_LAB) {
    if (excludedFamilies.has(c.family)) continue;
    const dr = lab[0]-c.lab[0], dg = lab[1]-c.lab[1], db = lab[2]-c.lab[2];
    const d = dr*dr + dg*dg + db*db;
    if (d < bestDist) { bestDist = d; best = c; }
  }
  matchCache.set(key, best);
  return best;
}
