"use client";

import { AnnotationBox } from "@/lib/mission-types";
import { makeId, nowIso } from "@/lib/utils";

export function detectSalientRegions(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): AnnotationBox[] {
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;

  const cols = 8;
  const rows = 6;
  const cellW = Math.floor(width / cols);
  const cellH = Math.floor(height / rows);

  const cellScores: Array<{
    row: number;
    col: number;
    score: number;
  }> = [];

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      let score = 0;
      let samples = 0;

      for (let y = r * cellH + 1; y < (r + 1) * cellH - 1; y += 2) {
        for (let x = c * cellW + 1; x < (c + 1) * cellW - 1; x += 2) {
          const left = ((y * width + (x - 1)) * 4);
          const right = ((y * width + (x + 1)) * 4);
          const top = (((y - 1) * width + x) * 4);
          const bottom = (((y + 1) * width + x) * 4);

          const gx =
            (data[right] + data[right + 1] + data[right + 2]) -
            (data[left] + data[left + 1] + data[left + 2]);
          const gy =
            (data[bottom] + data[bottom + 1] + data[bottom + 2]) -
            (data[top] + data[top + 1] + data[top + 2]);

          score += Math.abs(gx) + Math.abs(gy);
          samples += 1;
        }
      }

      const normalized = samples > 0 ? score / samples : 0;
      cellScores.push({ row: r, col: c, score: normalized });
    }
  }

  const top = cellScores
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .filter((entry) => entry.score > 50);

  return top.map((entry, index) => {
    const x = (entry.col * cellW) / width;
    const y = (entry.row * cellH) / height;
    const w = cellW / width;
    const h = cellH / height;

    return {
      id: makeId("box"),
      label: `Focus ${index + 1}`,
      confidence: Math.min(0.98, 0.45 + entry.score / 800),
      bbox: [x, y, w, h],
      score: entry.score,
      ts: nowIso(),
    };
  });
}

export function drawAnnotations(
  overlay: CanvasRenderingContext2D,
  width: number,
  height: number,
  boxes: AnnotationBox[],
  labels?: string[],
) {
  overlay.clearRect(0, 0, width, height);
  overlay.lineWidth = 2;
  overlay.font = "14px sans-serif";

  boxes.forEach((box, idx) => {
    const [x, y, w, h] = box.bbox;
    const rx = x * width;
    const ry = y * height;
    const rw = w * width;
    const rh = h * height;

    const color = idx % 2 === 0 ? "#10b981" : "#3b82f6";
    overlay.strokeStyle = color;
    overlay.fillStyle = color;

    overlay.strokeRect(rx, ry, rw, rh);

    const label = labels?.[idx] ?? box.label;
    const text = `${label} (${box.confidence.toFixed(2)})`;
    const textWidth = overlay.measureText(text).width;

    overlay.fillRect(rx, Math.max(0, ry - 20), textWidth + 10, 18);
    overlay.fillStyle = "#ffffff";
    overlay.fillText(text, rx + 4, Math.max(12, ry - 7));
  });
}
