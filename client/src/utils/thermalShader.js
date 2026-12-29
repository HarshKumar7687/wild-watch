/**
 * Browser-side thermal shader pipeline (Ironbow, White-Hot, Black-Hot) with
 * reusable ImageData buffers, LUT color mapping, frame-difference motion
 * detection, warm-body tracking reticles, trail history, and °C scale bar.
 */

function buildGradientLut(stops) {
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i += 1) {
    const t = i / 255;
    let s0 = stops[0];
    let s1 = stops[stops.length - 1];
    for (let j = 0; j < stops.length - 1; j += 1) {
      if (t >= stops[j].pos && t <= stops[j + 1].pos) {
        s0 = stops[j];
        s1 = stops[j + 1];
        break;
      }
    }
    const span = s1.pos - s0.pos || 1;
    const localT = (t - s0.pos) / span;
    const idx = i * 3;
    lut[idx] = Math.round(s0.r + (s1.r - s0.r) * localT);
    lut[idx + 1] = Math.round(s0.g + (s1.g - s0.g) * localT);
    lut[idx + 2] = Math.round(s0.b + (s1.b - s0.b) * localT);
  }
  return lut;
}

export const THERMAL_LUTS = {
  ironbow: buildGradientLut([
    { pos: 0.0, r: 9, g: 2, b: 28 },
    { pos: 0.16, r: 27, g: 0, b: 71 },
    { pos: 0.34, r: 94, g: 14, b: 108 },
    { pos: 0.52, r: 166, g: 28, b: 92 },
    { pos: 0.70, r: 235, g: 92, b: 32 },
    { pos: 0.84, r: 249, g: 145, b: 22 },
    { pos: 0.94, r: 254, g: 218, b: 90 },
    { pos: 1.0, r: 255, g: 247, b: 196 },
  ]),
  whitehot: buildGradientLut([
    { pos: 0.0, r: 6, g: 9, b: 13 },
    { pos: 0.35, r: 58, g: 64, b: 72 },
    { pos: 0.7, r: 175, g: 182, b: 190 },
    { pos: 1.0, r: 250, g: 252, b: 255 },
  ]),
  blackhot: buildGradientLut([
    { pos: 0.0, r: 241, g: 245, b: 249 },
    { pos: 0.4, r: 155, g: 162, b: 170 },
    { pos: 0.75, r: 44, g: 50, b: 56 },
    { pos: 1.0, r: 6, g: 8, b: 12 },
  ]),
};

export const THERMAL_PALETTES = [
  { id: 'ironbow', label: 'Ironbow' },
  { id: 'whitehot', label: 'White-Hot' },
  { id: 'blackhot', label: 'Black-Hot' },
];

export function createThermalProcessor(width, height) {
  const scratchCanvas = document.createElement('canvas');
  scratchCanvas.width = width;
  scratchCanvas.height = height;
  const scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });

  const outImageData = scratchCtx.createImageData(width, height);
  const prevGray = new Uint8Array(width * height);
  const curGray = new Uint8Array(width * height);
  let hasPrev = false;

  const trailDots = [];
  let smoothedBoxes = [];

  return {
    width,
    height,
    scratchCanvas,
    scratchCtx,
    outImageData,
    prevGray,
    curGray,
    trailDots,
    smoothedBoxes,
    reset() {
      hasPrev = false;
      trailDots.length = 0;
      smoothedBoxes = [];
    },
    render({
      source,
      outputCtx,
      palette = 'ironbow',
      showMotion = true,
      isLocalVideo = false,
      heatEntities = [],
      timestamp = 0,
      compactScaleBar = false,
    }) {
      const w = width;
      const h = height;
      const lut = THERMAL_LUTS[palette] || THERMAL_LUTS.ironbow;

      // Draw source frame (heatCanvas for procedural, video element for local_video)
      scratchCtx.drawImage(source, 0, 0, w, h);
      const srcData = scratchCtx.getImageData(0, 0, w, h).data;
      const dst = outImageData.data;

      // Grid-based motion + heat clustering (16x16 blocks)
      const cellSize = 16;
      const cols = Math.ceil(w / cellSize);
      const rows = Math.ceil(h / cellSize);
      const cellScore = new Float32Array(cols * rows);
      const cellMotion = new Uint8Array(cols * rows);

      const frameSeed = Math.floor(timestamp * 0.04);

      for (let y = 0; y < h; y += 1) {
        const rowOffset = y * w;
        const cellY = (y / cellSize) | 0;
        for (let x = 0; x < w; x += 1) {
          const p = rowOffset + x;
          const idx = p * 4;

          let heat;
          if (isLocalVideo) {
            const lum = srcData[idx] * 0.299 + srcData[idx + 1] * 0.587 + srcData[idx + 2] * 0.114;
            // Mild S-curve contrast boost so wildlife silhouettes separate cleanly
            const norm = Math.max(0, Math.min(1, (lum - 24) / 210));
            heat = Math.min(255, Math.max(0, Math.round(Math.pow(norm, 0.92) * 255)));
          } else {
            // Calibrated heat map is monochrome grayscale in red channel
            heat = srcData[idx];
          }

          // Subtle authentic IR sensor micro-grain
          const grain = (((p * 17 + frameSeed * 31) & 15) - 7) * 0.35;
          const v = Math.max(0, Math.min(255, Math.round(heat + grain)));

          curGray[p] = v;

          if (showMotion && hasPrev && (x & 3) === 0 && (y & 3) === 0 && v >= 135) {
            const diff = Math.abs(v - prevGray[p]);
            const cIdx = cellY * cols + ((x / cellSize) | 0);
            if (v > cellScore[cIdx]) cellScore[cIdx] = v;
            if (diff > 6) {
              cellMotion[cIdx] = 1;
            }
          }

          const lutIdx = v * 3;
          dst[idx] = lut[lutIdx];
          dst[idx + 1] = lut[lutIdx + 1];
          dst[idx + 2] = lut[lutIdx + 2];
          dst[idx + 3] = 255;
        }
      }

      prevGray.set(curGray);
      hasPrev = true;

      outputCtx.putImageData(outImageData, 0, 0);

      // Motion & heat-signature highlight overlay
      if (showMotion) {
        const activeBoxes = [];

        if (!isLocalVideo && heatEntities.length > 0) {
          // Use true simulated entity positions for ultra-crisp tracking boxes + temp readout
          for (let i = 0; i < heatEntities.length; i += 1) {
            const ent = heatEntities[i];
            if (ent.x < -12 || ent.x > w + 12 || ent.y < -12 || ent.y > h + 12) continue;
            const pad = Math.max(12, ent.radius * 1.45);
            activeBoxes.push({
              id: i,
              x: ent.x - pad,
              y: ent.y - pad * 0.85,
              w: pad * 2,
              h: pad * 1.7,
              cx: ent.x,
              cy: ent.y,
              tempC: (34.2 + ent.heat * 5.2 + (ent.anomalous ? 1.1 : 0)).toFixed(1),
              anomalous: Boolean(ent.anomalous),
            });

            if ((Math.floor(timestamp / 220) + i) % 3 === 0) {
              trailDots.push({ x: ent.x, y: ent.y, life: 1.0, anomalous: Boolean(ent.anomalous) });
            }
          }
        } else {
          // Pixel-based cell clustering for local video files
          const visited = new Uint8Array(cols * rows);
          for (let r = 0; r < rows; r += 1) {
            for (let c = 0; c < cols; c += 1) {
              const start = r * cols + c;
              if (visited[start] || (!cellMotion[start] && cellScore[start] < 190)) continue;
              const queue = [start];
              visited[start] = 1;
              let minC = c;
              let maxC = c;
              let minR = r;
              let maxR = r;
              let peakHeat = cellScore[start];
              let count = 0;

              while (queue.length > 0) {
                const cur = queue.pop();
                const cr = (cur / cols) | 0;
                const cc = cur % cols;
                count += 1;
                if (cc < minC) minC = cc;
                if (cc > maxC) maxC = cc;
                if (cr < minR) minR = cr;
                if (cr > maxR) maxR = cr;
                if (cellScore[cur] > peakHeat) peakHeat = cellScore[cur];

                for (let dr = -1; dr <= 1; dr += 1) {
                  for (let dc = -1; dc <= 1; dc += 1) {
                    const nr = cr + dr;
                    const nc = cc + dc;
                    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
                    const nIdx = nr * cols + nc;
                    if (!visited[nIdx] && (cellMotion[nIdx] || cellScore[nIdx] >= 185)) {
                      visited[nIdx] = 1;
                      queue.push(nIdx);
                    }
                  }
                }
              }

              if (count >= 1 && count <= 85) {
                const bx = minC * cellSize;
                const by = minR * cellSize;
                const bw = (maxC - minC + 1) * cellSize;
                const bh = (maxR - minR + 1) * cellSize;
                activeBoxes.push({
                  x: bx,
                  y: by,
                  w: bw,
                  h: bh,
                  cx: bx + bw / 2,
                  cy: by + bh / 2,
                  tempC: (28 + (peakHeat / 255) * 11.4).toFixed(1),
                  anomalous: false,
                });
                trailDots.push({ x: bx + bw / 2, y: by + bh / 2, life: 0.9, anomalous: false });
              }
            }
          }
        }

        // Decay & draw trail dots
        for (let i = trailDots.length - 1; i >= 0; i -= 1) {
          trailDots[i].life -= 0.018;
          if (trailDots[i].life <= 0) {
            trailDots.splice(i, 1);
          }
        }
        if (trailDots.length > 90) {
          trailDots.splice(0, trailDots.length - 90);
        }

        outputCtx.save();
        for (const dot of trailDots) {
          outputCtx.beginPath();
          outputCtx.arc(dot.x, dot.y, 1.9, 0, Math.PI * 2);
          outputCtx.fillStyle = dot.anomalous
            ? `rgba(239, 68, 68, ${dot.life * 0.72})`
            : palette === 'blackhot'
              ? `rgba(249, 115, 22, ${dot.life * 0.65})`
              : `rgba(255, 247, 176, ${dot.life * 0.52})`;
          outputCtx.fill();
        }

        // Draw tracking corner brackets + temperature label
        for (const box of activeBoxes.slice(0, 12)) {
          const stroke = box.anomalous
            ? 'rgba(239, 68, 68, 0.95)'
            : palette === 'blackhot'
              ? 'rgba(245, 158, 11, 0.9)'
              : 'rgba(255, 247, 176, 0.85)';

          const br = Math.min(7, box.w * 0.28, box.h * 0.28);
          outputCtx.strokeStyle = stroke;
          outputCtx.lineWidth = box.anomalous ? 1.8 : 1.2;

          outputCtx.beginPath();
          // Top-left
          outputCtx.moveTo(box.x, box.y + br);
          outputCtx.lineTo(box.x, box.y);
          outputCtx.lineTo(box.x + br, box.y);
          // Top-right
          outputCtx.moveTo(box.x + box.w - br, box.y);
          outputCtx.lineTo(box.x + box.w, box.y);
          outputCtx.lineTo(box.x + box.w, box.y + br);
          // Bottom-right
          outputCtx.moveTo(box.x + box.w, box.y + box.h - br);
          outputCtx.lineTo(box.x + box.w, box.y + box.h);
          outputCtx.lineTo(box.x + box.w - br, box.y + box.h);
          // Bottom-left
          outputCtx.moveTo(box.x + br, box.y + box.h);
          outputCtx.lineTo(box.x, box.y + box.h);
          outputCtx.lineTo(box.x, box.y + box.h - br);
          outputCtx.stroke();

          // Tiny centroid crosshair
          outputCtx.strokeStyle = box.anomalous ? 'rgba(239, 68, 68, 0.65)' : 'rgba(255, 255, 255, 0.45)';
          outputCtx.lineWidth = 0.8;
          outputCtx.beginPath();
          outputCtx.moveTo(box.cx - 3.5, box.cy);
          outputCtx.lineTo(box.cx + 3.5, box.cy);
          outputCtx.moveTo(box.cx, box.cy - 3.5);
          outputCtx.lineTo(box.cx, box.cy + 3.5);
          outputCtx.stroke();

          // Temperature tag
          const label = box.anomalous ? `${box.tempC}°C !` : `${box.tempC}°C`;
          outputCtx.font = '600 9px "JetBrains Mono", monospace';
          const tw = outputCtx.measureText(label).width;
          const lx = Math.max(4, Math.min(w - tw - 8, box.x));
          const ly = box.y > 14 ? box.y - 3 : Math.min(h - 6, box.y + box.h + 10);

          outputCtx.fillStyle = box.anomalous ? 'rgba(127, 29, 29, 0.85)' : 'rgba(11, 16, 14, 0.72)';
          outputCtx.fillRect(lx - 2, ly - 8.5, tw + 4, 10.5);
          outputCtx.fillStyle = box.anomalous ? '#FCA5A5' : '#FFF7B0';
          outputCtx.fillText(label, lx, ly);
        }
        outputCtx.restore();
      }

      // Draw crisp thermal scale bar (18°C - 40°C) in right corner
      drawThermalScaleBar(outputCtx, w, h, lut, compactScaleBar);
    },
  };
}

function drawThermalScaleBar(ctx, w, h, lut, compact) {
  const barW = compact ? 6 : 8;
  const barH = compact ? 74 : 96;
  const x = w - barW - 12;
  const y = Math.round((h - barH) / 2);

  ctx.save();
  ctx.fillStyle = 'rgba(11, 16, 14, 0.62)';
  ctx.fillRect(x - 28, y - 14, barW + 34, barH + 28);
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 0.75;
  ctx.strokeRect(x - 28, y - 14, barW + 34, barH + 28);

  const grad = ctx.createLinearGradient(0, y + barH, 0, y);
  for (let s = 0; s <= 10; s += 1) {
    const pos = s / 10;
    const idx = Math.round(pos * 255) * 3;
    grad.addColorStop(pos, `rgb(${lut[idx]}, ${lut[idx + 1]}, ${lut[idx + 2]})`);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, barW, barH);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.strokeRect(x, y, barW, barH);

  ctx.font = '600 8.5px "JetBrains Mono", monospace';
  ctx.fillStyle = '#EEF2EF';
  ctx.textAlign = 'right';
  ctx.fillText('40°C', x - 4, y + 6);
  ctx.fillText('29°C', x - 4, y + barH / 2 + 3);
  ctx.fillText('18°C', x - 4, y + barH);
  ctx.restore();
}
