# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

BeadPop (拼豆风格转换器) — a single-file perler bead pattern converter. Converts uploaded images into Artkal S Series (2.6mm mini beads) patterns using OKLab color matching. UI is entirely in Chinese.

## Running

Open `index.html` directly in a browser. No build step, no dependencies, no server required.

## Architecture

Everything lives in one file: `index.html` (~2000 lines).

- **CSS (lines ~9–830):** Y2K/pop-art aesthetic, three-column layout (controls | canvas | color legend), step guide bar at bottom, CSS animations.
- **HTML (lines ~830–835):** Upload zone, board size selector, color family filter chips, canvas workspace, searchable color legend sidebar, step-by-step guide.
- **JavaScript (lines ~836–2016):** All application logic in a single script block.

### Key JS Components

- **Artkal S Series Palette** — ~110 colors organized by family (white/black, gray, red, orange, yellow, green, blue, purple, pink, brown, skin, fluorescent, metallic). Stored as a flat array of `{code, name, hex, family}` objects.
- **OKLab color matching** — `findNearestColor()` uses Euclidean distance in OKLab perceptual color space (sRGB → linear → LMS → OKLab transforms). Supports excluding color families.
- **Image conversion pipeline** — `convertImage()`: center-crop → resize to grid → sample pixels → optional Floyd-Steinberg dithering (`ditherGrid()`) → median filter post-processing (`medianFilter()`).
- **Canvas rendering** — `render()` draws the interactive bead grid with zoom (mouse wheel), pan (drag), bead editing (click), and color picker popup.
- **Step guide** — Two modes: "by row" (highlights one row) and "by color" (highlights all beads of one color).
- **Undo/redo** — History stack via `saveHistory()`.
- **Export** — PNG (`exportPNG()`), JSON save/load (`exportJSON()`/`importJSON()`).

### Key Functions

| Function | Purpose |
|---|---|
| `init()` | Sets up all event listeners |
| `convertImage()` | Main image-to-bead conversion pipeline |
| `ditherGrid()` | Floyd-Steinberg dithering |
| `medianFilter()` | Post-processing to clean isolated beads |
| `findNearestColor()` | OKLab-based nearest color match |
| `render()` | Canvas drawing |
| `exportPNG()` | Render grid + legend to PNG download |
| `exportJSON()` / `importJSON()` | Save/load project state |

## Modifying the Bead Palette

Color data is in the `PALETTE` array (~line 850). Each entry: `{code, name, hex, family}`. Adding/removing colors requires updating both the array and the corresponding CSS filter chips in the HTML.

## Color Science

The OKLab conversion chain is: sRGB (0–255) → linear RGB → LMS (cube root) → OKLab. Color distance is Euclidean in OKLab space. This is critical for perceptually accurate bead matching — don't replace with naive RGB distance.
