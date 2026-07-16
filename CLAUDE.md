# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

BeadPop (拼豆风格转换器) — a perler bead pattern converter. Converts uploaded images into 2.6mm mini-bead patterns using OKLab color matching. UI is entirely in Chinese. Being upgraded into a full "拼豆工作台" (see `task_plan.md` for the staged roadmap; `progress.md` for live status).

## Running

ES modules require an HTTP server (file:// will not work):

```
python -m http.server 8321
```

Then open http://localhost:8321. No build step, no dependencies.

## Branching / Deploy

Cloudflare Pages auto-deploys **production from `main` only**. Daily work happens on **`dev`** (pushes there create preview deployments, production untouched). Releasing = merge `dev` into `main` and push. Do not commit directly to `main`.

## Architecture

Static site, no framework, no bundler. `index.html` (markup) + `css/main.css` + ES modules under `js/`:

| Module | Contents |
|---|---|
| `js/main.js` | Entry point: `init()`, toolbar wiring, keyboard shortcuts, `window.__beadpop` debug hook |
| `js/state.js` | Shared mutable `state`, `excludedFamilies`, DOM refs (`$`, `canvas`, `ctx`, `canvasArea`), helpers. Imports nothing — base of the dependency graph |
| `js/palette.js` | Bead palette data, sRGB→OKLab conversion, `PALETTE_LAB`, `PALETTE_BY_CODE` map, memoized `findNearestColor()` (+ `clearMatchCache()`) |
| `js/engine.js` | `ditherGrid()` (Floyd-Steinberg), `medianFilter()` |
| `js/convert.js` | Upload, board-size/resolution logic, image adjustments, `convertImage()` pipeline |
| `js/render.js` | `render()`, `resizeCanvas()`, `centerGrid()` |
| `js/editor.js` | Canvas interaction (zoom/pan/touch), edit tools (pencil/eraser/fill/eyedropper/line/rect), color picker popup |
| `js/history.js` | Undo/redo — snapshots store color **codes**, restored via `PALETTE_BY_CODE` |
| `js/legend.js` | Color legend sidebar, material summary, `getColorCounts()` |
| `js/guide.js` | Step guide (by-row / by-color highlighting) |
| `js/export.js` | `exportPNG()`, `exportJSON()`/`importJSON()` (with structure validation) |
| `js/ui.js` | `showToast()`, color family filter chips, info tooltips |

Circular imports (editor↔legend, render↔guide) are intentional and safe: modules only contain function declarations at top level (plus a few event-listener registrations), so bindings resolve at call time.

### Conversion pipeline

`convertImage()`: center-crop → apply adjustments (crop offset/scale/brightness/contrast/saturation via canvas filter) → resize to grid → sample pixels → `findNearestColor()` per pixel (or `ditherGrid()` + `medianFilter()` when dithering enabled).

## Modifying the Bead Palette

Color data is the `ARTKAL_PALETTE` array in `js/palette.js`. Each entry: `{code, name, hex, family}`. Family filter chips are generated from the data at runtime.

⚠️ Known issue (task_plan.md 阶段1): current palette values are placeholder data, scheduled for replacement with real community-measured multi-brand palettes (MARD/COCO/漫漫/盼盼/咪小窝/Artkal S from maxcleme/beadcolors + Zippland/perler-beads mapping).

## Color Science

The OKLab conversion chain is: sRGB (0–255) → linear RGB → LMS (cube root) → OKLab. Color distance is Euclidean in OKLab space. This is critical for perceptually accurate bead matching — don't replace with naive RGB distance. `findNearestColor()` results are memoized; any change that affects matching (palette, excluded families) must call `clearMatchCache()`.

## Testing hook

`window.__beadpop = { state, convertImage, loadImage, render }` is exposed for browser-automation checks.
