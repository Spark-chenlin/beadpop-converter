# -*- coding: utf-8 -*-
"""Generate js/palettes.js from community bead color data.

Sources:
- maxcleme/beadcolors (MIT): measured RGB values (MARD 291, Artkal S 199)
- Zippland/perler-beads (AGPL, data facts credited): 291-hex -> 5 CN brand code mapping
Usage: python tools/build_palettes.py   (writes js/palettes.js)
"""
import colorsys, json, urllib.request

RAW_MAPPING = "https://raw.githubusercontent.com/Zippland/perler-beads/master/src/app/colorSystemMapping.json"
RAW_ARTKAL_S = "https://raw.githubusercontent.com/maxcleme/beadcolors/master/gen/v2/artkal_s.csv"
RAW_MARD = "https://raw.githubusercontent.com/maxcleme/beadcolors/master/gen/v2/mard.csv"

def fetch(url):
    with urllib.request.urlopen(url) as r:
        return r.read().decode("utf-8")

def classify(hexstr):
    """Map a hex color to a Chinese family name for grouping/filtering."""
    r, g, b = (int(hexstr[i:i+2], 16) / 255 for i in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if l >= 0.92 and s <= 0.25: return "白黑"
    if l <= 0.09: return "白黑"
    if s <= 0.12: return "灰"
    # brown: dark warm hues
    if 10 <= deg < 55 and l < 0.42: return "棕"
    # skin: light desaturated warm
    if 15 <= deg < 45 and 0.55 <= l <= 0.88 and s <= 0.75: return "肤"
    if deg >= 345 or deg < 12:
        return "粉" if l >= 0.72 else "红"
    if deg < 42: return "橙"
    if deg < 68: return "黄"
    if deg < 170: return "绿"
    if deg < 255: return "蓝"
    if deg < 300: return "紫"
    return "粉"

mapping = json.loads(fetch(RAW_MAPPING))  # hex -> {MARD, COCO, 漫漫, 盼盼, 咪小窝}

# sanity check against MIT-licensed measured values
mard_csv_hex = set()
for line in fetch(RAW_MARD).strip().splitlines():
    p = line.split(",")
    mard_csv_hex.add("#%02X%02X%02X" % (int(p[2]), int(p[3]), int(p[4])))
overlap = sum(1 for hx in mapping if hx.upper() in mard_csv_hex)
print(f"mapping hexes matching beadcolors mard.csv: {overlap}/{len(mapping)}")

BRANDS = [("mard", "MARD"), ("coco", "COCO"), ("manman", "漫漫"), ("panpan", "盼盼"), ("mixiaowo", "咪小窝")]
palettes = {}
for bid, key in BRANDS:
    colors = []
    for hexstr, codes in mapping.items():
        code = codes.get(key)
        if not code: continue
        hx = hexstr.upper()
        colors.append({"code": code, "name": code, "hex": hx, "family": classify(hx)})
    # stable sort: family then code (natural-ish)
    colors.sort(key=lambda c: (c["family"], len(c["code"]), c["code"]))
    palettes[bid] = {"label": key, "colors": colors}

# Artkal S series (2.6mm) from beadcolors
artkal = []
for line in fetch(RAW_ARTKAL_S).strip().splitlines():
    p = line.split(",")
    code, name = p[0], p[1]
    hx = "#%02X%02X%02X" % (int(p[2]), int(p[3]), int(p[4]))
    artkal.append({"code": code, "name": name if name != code else code, "hex": hx, "family": classify(hx)})
artkal.sort(key=lambda c: (c["family"], len(c["code"]), c["code"]))
palettes["artkal_s"] = {"label": "Artkal S", "colors": artkal}

for bid, p in palettes.items():
    fams = {}
    for c in p["colors"]: fams[c["family"]] = fams.get(c["family"], 0) + 1
    print(bid, len(p["colors"]), "colors;", dict(sorted(fams.items())))

out = "// 由 tools/build_palettes.py 自动生成 — 请勿手改\n"
out += "// 色值来源: maxcleme/beadcolors (MIT); 跨品牌色号映射参考: Zippland/perler-beads (致谢)\n"
out += "export const PALETTES = " + json.dumps(palettes, ensure_ascii=False, separators=(",", ":")) + ";\n"
out += "export const DEFAULT_BRAND = 'mard';\n"
with open("js/palettes.js", "w", encoding="utf-8") as f:
    f.write(out)
print("js/palettes.js written")
