import { state, $, canvas, ctx, canvasArea, getBoardSpec, doneCells } from './state.js';
import { hexToRgb } from './palette.js';
import { getStepHighlightedCells } from './guide.js';

// ============================================================
// Canvas Resize
// ============================================================
export function resizeCanvas() {
  const rect = canvasArea.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;
  render();
}

export function centerGrid() {
  const areaRect = canvasArea.getBoundingClientRect();
  const gridPxW = state.gridW * state.zoom;
  const gridPxH = state.gridH * state.zoom;
  state.panX = (areaRect.width - gridPxW) / 2;
  state.panY = (areaRect.height - gridPxH) / 2;
}

// ============================================================
// Render
// ============================================================
export function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!state.grid) return;

  const { grid, gridW, gridH, zoom, panX, panY } = state;
  const bgColor = $('bgColor').value;
  const shape = $('beadShape').value;
  const showNumbers = $('showNumbers').checked;

  // Draw background for grid area
  ctx.save();
  ctx.translate(panX, panY);
  ctx.scale(zoom, zoom);

  if (bgColor !== 'transparent') {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, gridW, gridH);
  }

  // Draw beads
  const stepHighlight = state.stepMode !== null ? getStepHighlightedCells() : null;

  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const bead = grid[y][x];
      if (!bead) continue;

      const isHighlighted = !stepHighlight || stepHighlight.has(`${x},${y}`);
      const alpha = stepHighlight && !isHighlighted ? 0.15 : 1;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = bead.hex;

      const cx = x + 0.5, cy = y + 0.5;
      const r = 0.42;

      if (shape === 'circle') {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        // Subtle 3D effect
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.beginPath();
        ctx.arc(cx - r*0.25, cy - r*0.25, r*0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (shape === 'square') {
        ctx.fillRect(x + 0.05, y + 0.05, 0.9, 0.9);
      } else {
        roundRect(ctx, x + 0.05, y + 0.05, 0.9, 0.9, 0.12);
        ctx.fill();
      }

      ctx.globalAlpha = 1;

      // 已完成的格子：仅引导模式显示。深色蒙版 + 亮绿对勾，
      // 无论珠子颜色、是否为当前高亮步骤都清晰可辨（画在 alpha=1 下，
      // 不被步骤淡化削弱——这是与"未到达步骤"区分的关键）
      if (stepHighlight && doneCells.has(y * gridW + x)) {
        ctx.fillStyle = 'rgba(18,16,12,.66)';
        ctx.fillRect(x + 0.04, y + 0.04, 0.92, 0.92);
        if (zoom >= 3) {
          ctx.strokeStyle = 'rgba(120,240,160,.95)';
          ctx.lineWidth = 0.13;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(x + 0.28, y + 0.53);
          ctx.lineTo(x + 0.43, y + 0.68);
          ctx.lineTo(x + 0.72, y + 0.33);
          ctx.stroke();
        }
      }
    }
  }

  // Draw labels
  if (showNumbers) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = Math.min(0.35, 0.35);
    ctx.font = `bold ${fontSize}px sans-serif`;

    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const bead = grid[y][x];
        if (!bead) continue;
        const isHighlighted = !stepHighlight || stepHighlight.has(`${x},${y}`);
        if (stepHighlight && !isHighlighted) continue;
        // Skip labels only where the done overlay actually covers them
        // (overlay is guide-mode only — otherwise cells would look blank)
        if (stepHighlight && doneCells.has(y * gridW + x)) continue;

        const cx = x + 0.5, cy = y + 0.5;
        // Contrast text color
        const [r,g,b] = hexToRgb(bead.hex);
        const lum = 0.299*r + 0.587*g + 0.114*b;
        ctx.fillStyle = lum > 128 ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.8)';
        ctx.fillText(bead.code, cx, cy);
      }
    }
  }

  // Draw row/column numbers
  if (zoom >= 6) {
    ctx.fillStyle = 'rgba(31,29,26,0.55)';
    ctx.font = `bold ${Math.min(0.4, 8/zoom)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let y = 0; y < gridH; y++) {
      ctx.fillText(y + 1, -0.5, y + 0.5);
    }
    ctx.textAlign = 'center';
    for (let x = 0; x < gridW; x++) {
      ctx.fillText(x + 1, x + 0.5, -0.5);
    }
  }

  // Board boundary lines (only when the pattern spans multiple boards)
  if ($('showBoardLines').checked) {
    const { boardN } = getBoardSpec();
    if (gridW > boardN || gridH > boardN) {
      ctx.strokeStyle = 'rgba(31,29,26,.6)';
      ctx.lineWidth = Math.max(0.06, 2.5 / zoom);
      ctx.beginPath();
      for (let x = boardN; x < gridW; x += boardN) { ctx.moveTo(x, 0); ctx.lineTo(x, gridH); }
      for (let y = boardN; y < gridH; y += boardN) { ctx.moveTo(0, y); ctx.lineTo(gridW, y); }
      ctx.stroke();
    }
  }

  ctx.restore();

  // Update info
  $('zoomInfo').textContent = `${Math.round(zoom * 100)}%`;
  $('gridInfo').textContent = `${gridW} × ${gridH} = ${gridW * gridH} 颗`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
