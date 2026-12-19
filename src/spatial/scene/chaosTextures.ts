/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { SPATIAL_COLORS } from '../config/theme.ts';
import type { ChaosDomain, ChaosGlyphKind } from './chaosCycle.ts';

function drawFormulaGlyph(ctx: CanvasRenderingContext2D, w: number, h: number, label: string, accent: string) {
  const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.48);
  grad.addColorStop(0, 'rgba(229, 154, 56, 0.24)');
  grad.addColorStop(1, 'rgba(7, 13, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = SPATIAL_COLORS.text;
  ctx.font = 'italic 600 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w / 2, h / 2 - 4);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.16, h * 0.72);
  ctx.bezierCurveTo(w * 0.38, h * 0.62, w * 0.62, h * 0.82, w * 0.84, h * 0.72);
  ctx.stroke();
}

function drawCurveGlyph(ctx: CanvasRenderingContext2D, w: number, h: number, label: string, accent: string) {
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let x = 28; x <= w - 28; x += 14) {
    const t = (x - 28) / (w - 56);
    const y = h * 0.56 - Math.sin(t * Math.PI * 2.4) * 34 - t * 22;
    if (x === 28) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = SPATIAL_COLORS.text;
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, w / 2, h * 0.82);
}

function drawMatrixGlyph(ctx: CanvasRenderingContext2D, w: number, h: number, label: string, accent: string) {
  ctx.strokeStyle = 'rgba(229, 154, 56, 0.7)';
  ctx.lineWidth = 3;
  // Bracketed numerical matrix without heavy outer card box
  ctx.beginPath();
  ctx.moveTo(38, 28); ctx.lineTo(24, 28); ctx.lineTo(24, h - 28); ctx.lineTo(38, h - 28);
  ctx.moveTo(w - 38, 28); ctx.lineTo(w - 24, 28); ctx.lineTo(w - 24, h - 28); ctx.lineTo(w - 38, h - 28);
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, w / 2, h * 0.44);
  ctx.fillStyle = SPATIAL_COLORS.neutralLight;
  ctx.font = '400 18px "JetBrains Mono", monospace';
  ctx.fillText('0.91   Δ12.4   4.08', w / 2, h * 0.68);
}

function drawReticleGlyph(ctx: CanvasRenderingContext2D, w: number, h: number, label: string, accent: string) {
  const m = 24;
  const c = 28;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3.5;
  // Open camera detection corner brackets (not a solid box!)
  ctx.beginPath();
  ctx.moveTo(m, m + c); ctx.lineTo(m, m); ctx.lineTo(m + c, m);
  ctx.moveTo(w - m - c, m); ctx.lineTo(w - m, m); ctx.lineTo(w - m, m + c);
  ctx.moveTo(m, h - m - c); ctx.lineTo(m, h - m); ctx.lineTo(m + c, h - m);
  ctx.moveTo(w - m - c, h - m); ctx.lineTo(w - m, h - m); ctx.lineTo(w - m, h - m - c);
  ctx.stroke();

  // Smooth circular tracking target inside
  ctx.strokeStyle = 'rgba(238, 243, 248, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.44, 28, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = SPATIAL_COLORS.text;
  ctx.font = '600 19px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, w / 2, h * 0.8);
}

function drawFlowGlyph(ctx: CanvasRenderingContext2D, w: number, h: number, label: string, accent: string) {
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.8;
  for (let row = 0; row < 3; row += 1) {
    const y = 34 + row * 28;
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.quadraticCurveTo(w * 0.5, y - 14 + row * 8, w - 34, y - 6);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(w - 30, y - 6, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = SPATIAL_COLORS.text;
  ctx.font = '600 19px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, w / 2, h * 0.86);
}

function drawHeatmapGlyph(ctx: CanvasRenderingContext2D, w: number, h: number, label: string, accent: string) {
  const grad = ctx.createRadialGradient(w * 0.48, h * 0.46, 8, w * 0.48, h * 0.46, w * 0.34);
  grad.addColorStop(0, 'rgba(13, 211, 188, 0.72)');
  grad.addColorStop(0.5, 'rgba(13, 211, 188, 0.25)');
  grad.addColorStop(1, 'rgba(7, 13, 23, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(w * 0.48, h * 0.46, w * 0.36, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w * 0.48, h * 0.46, 36, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = SPATIAL_COLORS.text;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, w / 2, h * 0.85);
}

function drawArtifactTexture(
  domain: ChaosDomain,
  kind: ChaosGlyphKind,
  label: string,
): THREE.CanvasTexture {
  const w = 320;
  const h = 168;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    const accent = domain === 'strata' ? SPATIAL_COLORS.strata : SPATIAL_COLORS.iris;
    if (kind === 'formula') drawFormulaGlyph(ctx, w, h, label, accent);
    else if (kind === 'curve') drawCurveGlyph(ctx, w, h, label, accent);
    else if (kind === 'matrix') drawMatrixGlyph(ctx, w, h, label, accent);
    else if (kind === 'reticle') drawReticleGlyph(ctx, w, h, label, accent);
    else if (kind === 'flow') drawFlowGlyph(ctx, w, h, label, accent);
    else drawHeatmapGlyph(ctx, w, h, label, accent);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export interface ChaosTextureAtlas {
  getTexture: (domain: ChaosDomain, kind: ChaosGlyphKind, label: string) => THREE.CanvasTexture;
  dispose: () => void;
}

export function createChaosTextureAtlas(
  specs: Array<{ domain: ChaosDomain; glyphKind: ChaosGlyphKind; label: string }>,
): ChaosTextureAtlas {
  const cache = new Map<string, THREE.CanvasTexture>();

  for (const item of specs) {
    const key = `${item.domain}:${item.glyphKind}:${item.label}`;
    if (!cache.has(key)) {
      cache.set(key, drawArtifactTexture(item.domain, item.glyphKind, item.label));
    }
  }

  return {
    getTexture: (domain: ChaosDomain, kind: ChaosGlyphKind, label: string) => {
      const key = `${domain}:${kind}:${label}`;
      const existing = cache.get(key);
      if (existing) return existing;
      const created = drawArtifactTexture(domain, kind, label);
      cache.set(key, created);
      return created;
    },
    dispose: () => {
      for (const tex of cache.values()) tex.dispose();
      cache.clear();
    },
  };
}
