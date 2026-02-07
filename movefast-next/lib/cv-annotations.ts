"use client";

import { AnnotationBox } from "@/lib/mission-types";
import { makeId, nowIso } from "@/lib/utils";

type CandidateRegion = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  pixels: number;
  edgeSum: number;
  avgR: number;
  avgG: number;
  avgB: number;
};

function classifyRegion(region: CandidateRegion, width: number, height: number) {
  const boxW = region.maxX - region.minX + 1;
  const boxH = region.maxY - region.minY + 1;
  const aspect = boxW / Math.max(1, boxH);
  const areaRatio = (boxW * boxH) / (width * height);
  const yellowish = region.avgR > 145 && region.avgG > 130 && region.avgB < 120;

  if (yellowish) return "warning_sign";
  if (aspect > 1.8) return "nameplate_label";
  if (aspect < 0.6) return "vertical_handle";
  if (areaRatio > 0.18) return "equipment_body";
  if (region.edgeSum / Math.max(1, region.pixels) > 120) return "control_cluster";
  return "inspection_target";
}

function confidenceFromRegion(region: CandidateRegion, width: number, height: number) {
  const boxW = region.maxX - region.minX + 1;
  const boxH = region.maxY - region.minY + 1;
  const areaRatio = (boxW * boxH) / (width * height);
  const density = region.edgeSum / Math.max(1, region.pixels);
  const raw = 0.4 + areaRatio * 1.1 + density / 300;
  return Math.max(0.5, Math.min(0.98, raw));
}

export function detectSalientRegions(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): AnnotationBox[] {
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  const pixelCount = width * height;

  const gray = new Uint8Array(pixelCount);
  for (let i = 0; i < pixelCount; i += 1) {
    const p = i * 4;
    gray[i] = ((data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8) & 0xff;
  }

  const edge = new Uint16Array(pixelCount);
  let edgeSum = 0;
  let edgeSqSum = 0;

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const gx = gray[i + 1] - gray[i - 1];
      const gy = gray[i + width] - gray[i - width];
      const mag = Math.abs(gx) + Math.abs(gy);
      edge[i] = mag;
      edgeSum += mag;
      edgeSqSum += mag * mag;
    }
  }

  const mean = edgeSum / Math.max(1, pixelCount);
  const variance = edgeSqSum / Math.max(1, pixelCount) - mean * mean;
  const std = Math.sqrt(Math.max(0, variance));
  const threshold = Math.max(28, mean + std * 0.6);

  const mask = new Uint8Array(pixelCount);
  for (let i = 0; i < pixelCount; i += 1) {
    mask[i] = edge[i] > threshold ? 1 : 0;
  }

  const visited = new Uint8Array(pixelCount);
  const candidates: CandidateRegion[] = [];
  const stack = new Int32Array(pixelCount);

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const start = y * width + x;
      if (!mask[start] || visited[start]) continue;

      let top = 0;
      stack[top] = start;
      visited[start] = 1;
      top += 1;

      let minX = x;
      let minY = y;
      let maxX = x;
      let maxY = y;
      let pixels = 0;
      let regionEdge = 0;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;

      while (top > 0) {
        top -= 1;
        const idx = stack[top];
        const cx = idx % width;
        const cy = (idx - cx) / width;

        pixels += 1;
        regionEdge += edge[idx];
        const p = idx * 4;
        sumR += data[p];
        sumG += data[p + 1];
        sumB += data[p + 2];

        if (cx < minX) minX = cx;
        if (cy < minY) minY = cy;
        if (cx > maxX) maxX = cx;
        if (cy > maxY) maxY = cy;

        const neighbors = [idx - 1, idx + 1, idx - width, idx + width];
        for (const n of neighbors) {
          if (visited[n] || !mask[n]) continue;
          visited[n] = 1;
          stack[top] = n;
          top += 1;
        }
      }

      if (pixels < 220) continue;
      const boxW = maxX - minX + 1;
      const boxH = maxY - minY + 1;
      if (boxW < 20 || boxH < 20) continue;
      const areaRatio = (boxW * boxH) / (width * height);
      if (areaRatio < 0.01 || areaRatio > 0.65) continue;

      candidates.push({
        minX,
        minY,
        maxX,
        maxY,
        pixels,
        edgeSum: regionEdge,
        avgR: sumR / pixels,
        avgG: sumG / pixels,
        avgB: sumB / pixels,
      });
    }
  }

  const selected = candidates
    .sort((a, b) => b.edgeSum / b.pixels - a.edgeSum / a.pixels)
    .slice(0, 4);

  return selected.map((region, index) => {
    const x = region.minX / width;
    const y = region.minY / height;
    const w = (region.maxX - region.minX + 1) / width;
    const h = (region.maxY - region.minY + 1) / height;
    const label = classifyRegion(region, width, height);
    const confidence = confidenceFromRegion(region, width, height);

    return {
      id: makeId("box"),
      label: `${label}_${index + 1}`,
      confidence,
      bbox: [x, y, w, h],
      score: region.edgeSum / Math.max(1, region.pixels),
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
  overlay.lineWidth = 3.5;
  overlay.font = "700 13px sans-serif";

  boxes.forEach((box, idx) => {
    const [x, y, w, h] = box.bbox;
    const rx = x * width;
    const ry = y * height;
    const rw = w * width;
    const rh = h * height;

    const color = idx % 2 === 0 ? "#06b6d4" : "#f97316";
    overlay.strokeStyle = color;
    overlay.fillStyle = `${color}20`;

    overlay.fillRect(rx, ry, rw, rh);
    overlay.strokeRect(rx, ry, rw, rh);
    overlay.fillStyle = color;
    const corner = 10;
    overlay.fillRect(rx - 1, ry - 1, corner, 3);
    overlay.fillRect(rx - 1, ry - 1, 3, corner);
    overlay.fillRect(rx + rw - corner + 1, ry - 1, corner, 3);
    overlay.fillRect(rx + rw - 2, ry - 1, 3, corner);
    overlay.fillRect(rx - 1, ry + rh - 2, corner, 3);
    overlay.fillRect(rx - 1, ry + rh - corner + 1, 3, corner);
    overlay.fillRect(rx + rw - corner + 1, ry + rh - 2, corner, 3);
    overlay.fillRect(rx + rw - 2, ry + rh - corner + 1, 3, corner);

    const label = labels?.[idx] ?? box.label;
    const text = `${label} (${box.confidence.toFixed(2)})`;
    const textWidth = overlay.measureText(text).width;

    overlay.fillStyle = "rgba(2, 6, 23, 0.85)";
    overlay.fillRect(rx, Math.max(0, ry - 24), textWidth + 12, 20);
    overlay.fillStyle = "#ffffff";
    overlay.fillText(text, rx + 6, Math.max(13, ry - 10));
  });
}
