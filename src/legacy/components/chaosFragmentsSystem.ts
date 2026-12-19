/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { REGION_META } from '../data/spatialGraph.ts';

interface ArtifactParticle {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  hubCenter: THREE.Vector3;
  baseAngle: number;
  baseElev: number;
  baseRadius: number;
  orbitSpeed: number;
  phase: number;
  baseScaleX: number;
  baseScaleY: number;
}

interface StreamPacket {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  from: THREE.Vector3;
  to: THREE.Vector3;
  control: THREE.Vector3;
  delay: number;
  baseScale: number;
}

interface BurstPoint {
  dir: THREE.Vector3;
  targetRadius: number;
  phase: number;
}

type StrataArtifactDef = {
  kind: 'file' | 'db' | 'json' | 'parquet' | 'chart' | 'tag';
  label: string;
};

type IrisFrameDef = {
  kind: 'viewfinder' | 'bbox' | 'strip' | 'heatmap' | 'zone' | 'traj';
  label: string;
};

const STRATA_ARTIFACTS: StrataArtifactDef[] = [
  { kind: 'file', label: '.csv' },
  { kind: 'json', label: 'JSON' },
  { kind: 'parquet', label: '.parquet' },
  { kind: 'db', label: 'SQL' },
  { kind: 'file', label: '.xlsx' },
  { kind: 'tag', label: 'XML' },
  { kind: 'db', label: 'DB' },
  { kind: 'parquet', label: 'ARROW' },
  { kind: 'json', label: 'API' },
  { kind: 'chart', label: 'KPI' },
  { kind: 'file', label: '.tsv' },
  { kind: 'db', label: 'OLAP' },
  { kind: 'tag', label: 'YAML' },
  { kind: 'chart', label: 'BAL' },
  { kind: 'file', label: '.pdf' },
  { kind: 'parquet', label: 'AVRO' },
  { kind: 'db', label: 'ETL' },
  { kind: 'json', label: 'LOG' },
  { kind: 'chart', label: 'RISK' },
  { kind: 'file', label: '.sql' },
  { kind: 'tag', label: 'REST' },
  { kind: 'chart', label: 'LCR' },
];

const IRIS_FRAMES: IrisFrameDef[] = [
  { kind: 'viewfinder', label: 'CAM 01' },
  { kind: 'bbox', label: 'OBJ' },
  { kind: 'strip', label: 'RTSP' },
  { kind: 'heatmap', label: 'HEAT' },
  { kind: 'zone', label: 'ZONE A' },
  { kind: 'traj', label: 'FLOW' },
  { kind: 'bbox', label: 'WAIT' },
  { kind: 'viewfinder', label: '30 FPS' },
  { kind: 'strip', label: 'F01' },
  { kind: 'heatmap', label: 'DWELL' },
  { kind: 'zone', label: 'LINE' },
  { kind: 'traj', label: 'PATH' },
  { kind: 'viewfinder', label: 'CAM 04' },
  { kind: 'bbox', label: 'COUNT' },
  { kind: 'strip', label: 'F08' },
  { kind: 'heatmap', label: 'PEAK' },
  { kind: 'zone', label: 'ENTRY' },
  { kind: 'traj', label: 'QUEUE' },
  { kind: 'viewfinder', label: 'NVR' },
  { kind: 'bbox', label: 'ALERT' },
  { kind: 'strip', label: 'F12' },
  { kind: 'zone', label: 'FLOOR' },
];

const _tmpV = new THREE.Vector3();
const _tmpP = new THREE.Vector3();

function createGlowDotTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0.5, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.16)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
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

function createStrataDataTexture(
  def: StrataArtifactDef,
  maxAnisotropy: number
): { tex: THREE.CanvasTexture; aspect: number } {
  const w = 176;
  const h = 112;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const amber = '#F2BE6F';
  const amberSoft = 'rgba(229, 154, 56, 0.16)';

  // Subtle rounded glass token behind each crisp data icon
  drawRoundedRect(ctx, 10, 10, w - 20, h - 20, 14);
  ctx.fillStyle = 'rgba(18, 16, 12, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 190, 111, 0.65)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.save();
  ctx.strokeStyle = amber;
  ctx.fillStyle = amber;
  ctx.lineWidth = 2.2;

  if (def.kind === 'file') {
    // Document with folded corner & spreadsheet rows
    ctx.beginPath();
    ctx.moveTo(26, 26);
    ctx.lineTo(54, 26);
    ctx.lineTo(66, 38);
    ctx.lineTo(66, 84);
    ctx.lineTo(26, 84);
    ctx.closePath();
    ctx.fillStyle = amberSoft;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(54, 26);
    ctx.lineTo(54, 38);
    ctx.lineTo(66, 38);
    ctx.stroke();
    [48, 60, 72].forEach((ry) => {
      ctx.beginPath();
      ctx.moveTo(34, ry);
      ctx.lineTo(58, ry);
      ctx.stroke();
    });
  } else if (def.kind === 'db') {
    // 3-tier database cylinder
    for (let i = 0; i < 3; i++) {
      const cy = 36 + i * 20;
      ctx.beginPath();
      ctx.ellipse(46, cy, 20, 7, 0, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? 'rgba(242,190,111,0.34)' : amberSoft;
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(26, 36);
    ctx.lineTo(26, 76);
    ctx.moveTo(66, 36);
    ctx.lineTo(66, 76);
    ctx.stroke();
  } else if (def.kind === 'parquet') {
    // Columnar parquet bars
    for (let c = 0; c < 4; c++) {
      const bx = 24 + c * 11.5;
      ctx.fillStyle = c % 2 === 0 ? 'rgba(242,190,111,0.72)' : 'rgba(242,190,111,0.32)';
      ctx.fillRect(bx, 28, 8, 54);
      ctx.strokeRect(bx, 28, 8, 54);
    }
  } else if (def.kind === 'json') {
    // Crisp curly braces { }
    ctx.font = '700 48px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = amber;
    ctx.fillText('{ }', 46, 56);
  } else if (def.kind === 'tag') {
    // < / > angle tag
    ctx.font = '700 38px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = amber;
    ctx.fillText('</>', 46, 56);
  } else {
    // Mini bar chart
    [22, 42, 30, 50].forEach((bh, i) => {
      ctx.fillStyle = i === 3 ? amber : 'rgba(242,190,111,0.55)';
      ctx.fillRect(24 + i * 11, 80 - bh, 8, bh);
    });
  }
  ctx.restore();

  // Crisp format label
  ctx.font = '700 22px "JetBrains Mono", "Plus Jakarta Sans", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FDF4E3';
  ctx.fillText(def.label, 76, 57);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return { tex, aspect: w / h };
}

function createIrisFrameTexture(
  def: IrisFrameDef,
  maxAnisotropy: number
): { tex: THREE.CanvasTexture; aspect: number } {
  const w = 164;
  const h = 112;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const teal = '#5CEEE0';
  const amber = '#F2BE6F';

  // Frame backdrop (distinct visual video/spatial frame silhouette!)
  drawRoundedRect(ctx, 8, 8, w - 16, h - 16, 10);
  ctx.fillStyle = 'rgba(7, 22, 28, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(92, 238, 224, 0.55)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Crisp viewfinder corner brackets
  ctx.strokeStyle = teal;
  ctx.lineWidth = 3;
  const b = 12;
  const l = 16, r = w - 16, t = 16, bt = h - 16;
  ctx.beginPath();
  ctx.moveTo(l, t + b); ctx.lineTo(l, t); ctx.lineTo(l + b, t);
  ctx.moveTo(r - b, t); ctx.lineTo(r, t); ctx.lineTo(r, t + b);
  ctx.moveTo(l, bt - b); ctx.lineTo(l, bt); ctx.lineTo(l + b, bt);
  ctx.moveTo(r - b, bt); ctx.lineTo(r, bt); ctx.lineTo(r, bt - b);
  ctx.stroke();

  if (def.kind === 'viewfinder') {
    // Camera reticle + recording indicator
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 - 4, 18, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(92,238,224,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w / 2 - 26, h / 2 - 4); ctx.lineTo(w / 2 + 26, h / 2 - 4);
    ctx.moveTo(w / 2, h / 2 - 30); ctx.lineTo(w / 2, h / 2 + 22);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r - 12, t + 10, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#F07178';
    ctx.fill();
  } else if (def.kind === 'bbox') {
    // Object detection bounding boxes
    ctx.strokeStyle = teal;
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 26, 38, 46);
    ctx.strokeStyle = amber;
    ctx.strokeRect(86, 34, 42, 36);
    ctx.fillStyle = 'rgba(92,238,224,0.22)';
    ctx.fillRect(32, 26, 38, 46);
  } else if (def.kind === 'strip') {
    // Multi-frame filmstrip / frame sequence
    for (let i = 0; i < 3; i++) {
      const fx = 24 + i * 40;
      ctx.fillStyle = i === 1 ? 'rgba(92,238,224,0.34)' : 'rgba(92,238,224,0.14)';
      ctx.fillRect(fx, 30, 32, 38);
      ctx.strokeStyle = teal;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(fx, 30, 32, 38);
    }
  } else if (def.kind === 'heatmap') {
    // Mini occupancy thermal grid
    const levels = [0.2, 0.5, 0.9, 0.35, 0.85, 0.45, 0.15, 0.65, 0.75, 0.3];
    for (let i = 0; i < 10; i++) {
      const gx = 28 + (i % 5) * 22;
      const gy = 28 + Math.floor(i / 5) * 22;
      const lv = levels[i];
      ctx.fillStyle = lv > 0.7 ? `rgba(242,190,111,${0.35 + lv * 0.55})` : `rgba(92,238,224,${0.2 + lv * 0.6})`;
      ctx.fillRect(gx, gy, 18, 18);
    }
  } else if (def.kind === 'zone') {
    // Spatial floorplan polygon & crossing line
    ctx.beginPath();
    ctx.moveTo(28, 66); ctx.lineTo(54, 28); ctx.lineTo(132, 32); ctx.lineTo(118, 70);
    ctx.closePath();
    ctx.fillStyle = 'rgba(92,238,224,0.16)';
    ctx.fill();
    ctx.strokeStyle = teal;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(82, 24); ctx.lineTo(82, 74);
    ctx.strokeStyle = amber;
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // Trajectory curve inside frame
    ctx.beginPath();
    ctx.moveTo(26, 68);
    ctx.bezierCurveTo(58, 22, 102, 76, 134, 30);
    ctx.strokeStyle = teal;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    [
      [26, 68],
      [80, 48],
      [134, 30],
    ].forEach(([cx, cy], idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, idx === 2 ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = idx === 2 ? amber : '#FFFFFF';
      ctx.fill();
    });
  }

  // Tiny frame code footer inside frame
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#E6FBF8';
  ctx.fillText(def.label, 22, h - 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return { tex, aspect: w / h };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * 3-Act Local-to-Center Knowledge Choreography:
 *  Act 1 (order 0.00 -> 0.50): Dense data artifacts (.csv, JSON, .parquet, SQL, etc.) swirl around Strata,
 *                              and camera/detection/zone frames swirl around Iris — both spiral inward.
 *  Act 2 (order 0.34 -> 0.72): Clean unified signal streams launch along single arcs to the center FIORA orb.
 *  Act 3 (order 0.58 -> 1.00): Center emits a calm, highly ordered knowledge structure (Fibonacci sphere +
 *                              aligned orthogonal order rings + expanding harmonic pulses).
 */
export class ChaosFragmentsSystem {
  public readonly mesh = new THREE.Group();
  private readonly disposables: { dispose: () => void }[] = [];

  private readonly artifacts: ArtifactParticle[] = [];
  private readonly streams: StreamPacket[] = [];
  private readonly burstPoints: BurstPoint[] = [];
  private readonly burstPosAttr: THREE.BufferAttribute;
  private readonly burstMat: THREE.PointsMaterial;
  private readonly orderRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseScale: number }[] = [];
  private readonly orderRingGroup = new THREE.Group();
  private readonly shockRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phaseOffset: number }[] = [];
  private readonly coreGlowMat: THREE.MeshBasicMaterial;
  private readonly coreGlowMesh: THREE.Mesh;

  constructor(_count: number, maxAnisotropy: number, initialOrder: number) {
    this.mesh.name = 'fiora-local-knowledge-choreography';

    const origin = new THREE.Vector3(...REGION_META.origin.center);
    const strataCenter = new THREE.Vector3(...REGION_META.strata.center);
    const irisCenter = new THREE.Vector3(...REGION_META.iris.center);

    // -----------------------------------------------------------------------
    // ACT 1A: Rich data chaos around Strata (.csv, JSON, .parquet, DBs, etc.)
    // -----------------------------------------------------------------------
    STRATA_ARTIFACTS.forEach((def, idx) => {
      const { tex, aspect } = createStrataDataTexture(def, maxAnisotropy);
      this.disposables.push(tex);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      this.disposables.push(mat);

      const sprite = new THREE.Sprite(mat);
      const s1 = Math.sin((idx + 1) * 19.31) * 43758.5453;
      const s2 = Math.sin((idx + 1) * 47.17) * 24634.6345;
      const r1 = s1 - Math.floor(s1);
      const r2 = s2 - Math.floor(s2);

      const baseScaleY = 2.4 + (idx % 3) * 0.35;
      const baseScaleX = baseScaleY * aspect;
      sprite.scale.set(baseScaleX, baseScaleY, 1);

      this.artifacts.push({
        sprite,
        mat,
        hubCenter: strataCenter,
        baseAngle: (idx / STRATA_ARTIFACTS.length) * Math.PI * 2 + r1 * 0.8,
        baseElev: (r2 - 0.5) * 16.5,
        baseRadius: 6.2 + (idx % 4) * 3.4 + r1 * 2.2,
        orbitSpeed: (idx % 2 === 0 ? 1 : -1) * (0.24 + r1 * 0.22),
        phase: r1 * Math.PI * 2,
        baseScaleX,
        baseScaleY,
      });
      this.mesh.add(sprite);
    });

    // -----------------------------------------------------------------------
    // ACT 1B: Rich visual frame chaos around Iris (reticles, boxes, strips, zones)
    // -----------------------------------------------------------------------
    IRIS_FRAMES.forEach((def, idx) => {
      const { tex, aspect } = createIrisFrameTexture(def, maxAnisotropy);
      this.disposables.push(tex);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      this.disposables.push(mat);

      const sprite = new THREE.Sprite(mat);
      const s1 = Math.sin((idx + 31) * 23.71) * 43758.5453;
      const s2 = Math.sin((idx + 31) * 61.13) * 19283.1415;
      const r1 = s1 - Math.floor(s1);
      const r2 = s2 - Math.floor(s2);

      const baseScaleY = 2.55 + (idx % 3) * 0.35;
      const baseScaleX = baseScaleY * aspect;
      sprite.scale.set(baseScaleX, baseScaleY, 1);

      this.artifacts.push({
        sprite,
        mat,
        hubCenter: irisCenter,
        baseAngle: (idx / IRIS_FRAMES.length) * Math.PI * 2 + r1 * 0.8,
        baseElev: (r2 - 0.5) * 16.5,
        baseRadius: 6.2 + (idx % 4) * 3.4 + r1 * 2.2,
        orbitSpeed: (idx % 2 === 0 ? -1 : 1) * (0.24 + r1 * 0.22),
        phase: r2 * Math.PI * 2,
        baseScaleX,
        baseScaleY,
      });
      this.mesh.add(sprite);
    });

    // -----------------------------------------------------------------------
    // ACT 2: Unified glowing signal streams (Strata -> FIORA, Iris -> FIORA)
    // -----------------------------------------------------------------------
    const packetGeo = new THREE.SphereGeometry(0.72, 12, 12);
    this.disposables.push(packetGeo);

    const buildStream = (from: THREE.Vector3, colorHex: number, arcLiftY: number, arcLiftZ: number) => {
      const ctrl = new THREE.Vector3(
        (from.x + origin.x) * 0.5,
        arcLiftY,
        arcLiftZ
      );
      for (let i = 0; i < 5; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: i === 0 ? 0xffffff : colorHex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
        this.disposables.push(mat);
        const mesh = new THREE.Mesh(packetGeo, mat);
        this.mesh.add(mesh);
        this.streams.push({
          mesh,
          mat,
          from,
          to: origin,
          control: ctrl,
          delay: i * 0.048,
          baseScale: 1.05 - i * 0.16,
        });
      }
    };

    buildStream(strataCenter, 0xe59a38, 10.0, 4.2);
    buildStream(irisCenter, 0x0dd3bc, 10.0, 4.2);

    // -----------------------------------------------------------------------
    // ACT 3: Organized Knowledge Structure around Center FIORA orb
    // -----------------------------------------------------------------------
    const burstCount = 144;
    const burstPos = new Float32Array(burstCount * 3);
    const burstCol = new Float32Array(burstCount * 3);
    const cTmp = new THREE.Color();
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < burstCount; i++) {
      const y = 1 - (i / (burstCount - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      const dir = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r).normalize();
      const shellTier = i % 3;
      const targetRadius = shellTier === 0 ? 6.4 : shellTier === 1 ? 9.6 : 12.8;

      this.burstPoints.push({
        dir,
        targetRadius,
        phase: (i / burstCount) * Math.PI * 2,
      });

      const hex =
        shellTier === 0
          ? '#EEF3F8'
          : i % 2 === 0
          ? '#E59A38'
          : '#0DD3BC';
      cTmp.set(hex);
      burstCol[i * 3] = cTmp.r;
      burstCol[i * 3 + 1] = cTmp.g;
      burstCol[i * 3 + 2] = cTmp.b;
    }

    const dotTex = createGlowDotTexture();
    this.disposables.push(dotTex);

    const burstGeo = new THREE.BufferGeometry();
    this.burstPosAttr = new THREE.BufferAttribute(burstPos, 3);
    burstGeo.setAttribute('position', this.burstPosAttr);
    burstGeo.setAttribute('color', new THREE.BufferAttribute(burstCol, 3));
    this.disposables.push(burstGeo);

    this.burstMat = new THREE.PointsMaterial({
      size: 1.4,
      map: dotTex,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.disposables.push(this.burstMat);

    const burstPts = new THREE.Points(burstGeo, this.burstMat);
    burstPts.frustumCulled = false;
    this.mesh.add(burstPts);

    // Crisp ordered orthogonal orbital lattice rings around FIORA
    const latticeGeo = new THREE.TorusGeometry(1, 0.012, 10, 96);
    this.disposables.push(latticeGeo);
    const latticeSpecs = [
      { rx: 0, ry: 0, color: 0xeef3f8, r: 6.4 },
      { rx: Math.PI / 2, ry: 0, color: 0x0dd3bc, r: 9.6 },
      { rx: 0, ry: Math.PI / 2, color: 0xe59a38, r: 9.6 },
      { rx: Math.PI / 3, ry: Math.PI / 4, color: 0x7cc7e8, r: 12.8 },
    ];
    latticeSpecs.forEach((ls) => {
      const mat = new THREE.MeshBasicMaterial({
        color: ls.color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.disposables.push(mat);
      const ring = new THREE.Mesh(latticeGeo, mat);
      ring.rotation.set(ls.rx, ls.ry, 0);
      this.orderRingGroup.add(ring);
      this.orderRings.push({ mesh: ring, mat, baseScale: ls.r });
    });
    this.mesh.add(this.orderRingGroup);

    // Expanding harmonic shockwave rings
    const shockGeo = new THREE.RingGeometry(0.92, 1.0, 72);
    this.disposables.push(shockGeo);
    const ringSpecs = [
      { rx: 0, ry: 0, color: 0xeef3f8, phaseOffset: 0.0 },
      { rx: Math.PI / 2, ry: 0, color: 0x0dd3bc, phaseOffset: 0.14 },
      { rx: Math.PI / 4, ry: Math.PI / 4, color: 0xe59a38, phaseOffset: 0.28 },
    ];
    ringSpecs.forEach((rs) => {
      const mat = new THREE.MeshBasicMaterial({
        color: rs.color,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(shockGeo, mat);
      mesh.rotation.set(rs.rx, rs.ry, 0);
      this.mesh.add(mesh);
      this.shockRings.push({ mesh, mat, phaseOffset: rs.phaseOffset });
    });

    // Soft core impact flare at FIORA center
    const glowGeo = new THREE.SphereGeometry(3.4, 20, 20);
    this.disposables.push(glowGeo);
    this.coreGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf4f9ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.disposables.push(this.coreGlowMat);
    this.coreGlowMesh = new THREE.Mesh(glowGeo, this.coreGlowMat);
    this.mesh.add(this.coreGlowMesh);

    this.update(initialOrder, 0, 'origin', false, false);
  }

  public update(
    orderFactor: number,
    elapsed: number,
    _activeRegion: string,
    inActivePhysical: boolean,
    reducedMotion: boolean
  ) {
    const dimFactor = inActivePhysical ? 0.34 : 1.0;

    // Act 1: Chaotic data artifacts (Strata) & visual frames (Iris) spiral inward
    const convergeT = reducedMotion ? 0.28 : smoothstep(0.06, 0.50, orderFactor);
    const artifactFade = (1 - smoothstep(0.40, 0.56, orderFactor)) * dimFactor;
    const swirlBoost = convergeT * 2.4;

    for (let i = 0; i < this.artifacts.length; i++) {
      const ap = this.artifacts[i];
      const ang = ap.baseAngle + (reducedMotion ? 0 : elapsed * ap.orbitSpeed) + swirlBoost;
      const rad = THREE.MathUtils.lerp(ap.baseRadius, 0.35, convergeT);
      const elev =
        THREE.MathUtils.lerp(ap.baseElev, 0, convergeT) +
        (reducedMotion ? 0 : Math.sin(elapsed * 0.72 + ap.phase) * 1.15 * (1 - convergeT));

      ap.sprite.position.set(
        ap.hubCenter.x + Math.cos(ang) * rad,
        ap.hubCenter.y + elev,
        ap.hubCenter.z + Math.sin(ang) * rad * 0.78
      );
      const scaleMul = THREE.MathUtils.lerp(1.0, 0.22, convergeT);
      ap.sprite.scale.set(ap.baseScaleX * scaleMul, ap.baseScaleY * scaleMul, 1);
      ap.mat.opacity = Math.max(0, artifactFade * (0.78 + Math.sin(elapsed * 1.5 + ap.phase) * 0.14));
      ap.sprite.visible = ap.mat.opacity > 0.02;
    }

    // Act 2: Clean unified signal streams fly from Strata & Iris into center FIORA orb
    for (let i = 0; i < this.streams.length; i++) {
      const sp = this.streams[i];
      const rawT = reducedMotion
        ? 0.52 - sp.delay
        : (orderFactor - (0.34 + sp.delay)) / 0.32;
      if (rawT <= 0 || rawT >= 1) {
        sp.mesh.visible = false;
        sp.mat.opacity = 0;
        continue;
      }
      const t = rawT * rawT * (3 - 2 * rawT);
      const inv = 1 - t;
      _tmpP.set(
        inv * inv * sp.from.x + 2 * inv * t * sp.control.x + t * t * sp.to.x,
        inv * inv * sp.from.y + 2 * inv * t * sp.control.y + t * t * sp.to.y,
        inv * inv * sp.from.z + 2 * inv * t * sp.control.z + t * t * sp.to.z
      );
      sp.mesh.position.copy(_tmpP);
      const edgeFade = Math.sin(rawT * Math.PI);
      sp.mesh.scale.setScalar(sp.baseScale * (0.65 + edgeFade * 0.65));
      sp.mat.opacity = edgeFade * 0.96 * dimFactor;
      sp.mesh.visible = sp.mat.opacity > 0.02;
    }

    // Act 3: Ordered knowledge structure blooms smoothly around the center FIORA orb
    const burstIn = reducedMotion ? 0.85 : smoothstep(0.60, 0.95, orderFactor);
    const burstOut = reducedMotion ? 1.0 : 1 - smoothstep(0.95, 1.0, orderFactor) * 0.18;
    const burstEase = 1 - Math.pow(1 - burstIn, 3);
    const burstAlpha = smoothstep(0.56, 0.72, orderFactor) * burstOut * dimFactor;
    const rotY = reducedMotion ? 0 : elapsed * 0.24;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);

    const arr = this.burstPosAttr.array as Float32Array;
    for (let i = 0; i < this.burstPoints.length; i++) {
      const bp = this.burstPoints[i];
      const rad = 0.8 + bp.targetRadius * burstEase;
      _tmpV.copy(bp.dir).multiplyScalar(rad);
      const rx = _tmpV.x * cosR - _tmpV.z * sinR;
      const rz = _tmpV.x * sinR + _tmpV.z * cosR;
      arr[i * 3] = rx;
      arr[i * 3 + 1] = _tmpV.y;
      arr[i * 3 + 2] = rz;
    }
    this.burstPosAttr.needsUpdate = true;
    this.burstMat.opacity = burstAlpha * 0.92;
    this.burstMat.size = 1.15 + burstEase * 0.45;

    // Ordered geometric lattice rings locking smoothly into place
    if (!reducedMotion) {
      this.orderRingGroup.rotation.y = elapsed * 0.18;
    }
    this.orderRings.forEach((lr) => {
      const s = Math.max(0.1, lr.baseScale * burstEase);
      lr.mesh.scale.setScalar(s);
      lr.mat.opacity = burstAlpha * 0.34;
      lr.mesh.visible = lr.mat.opacity > 0.015;
    });

    // Harmonic expanding shockwave rings from center FIORA node
    this.shockRings.forEach((sr) => {
      const localT = reducedMotion
        ? 0.45
        : (orderFactor - (0.58 + sr.phaseOffset * 0.45)) / 0.38;
      if (localT <= 0 || localT >= 1) {
        sr.mesh.visible = false;
        sr.mat.opacity = 0;
        return;
      }
      const easeR = 1 - Math.pow(1 - localT, 3);
      const s = 1.5 + easeR * 17.5;
      sr.mesh.scale.set(s, s, 1);
      sr.mat.opacity = (1 - localT) * 0.42 * dimFactor;
      sr.mesh.visible = sr.mat.opacity > 0.015;
    });

    // Brief luminous core bloom right on impact at the center node
    const impact = reducedMotion ? 0.18 : Math.max(0, 1 - Math.abs(orderFactor - 0.66) / 0.15);
    this.coreGlowMesh.scale.setScalar(0.85 + impact * 2.0);
    this.coreGlowMat.opacity = impact * 0.38 * dimFactor;
    this.coreGlowMesh.visible = this.coreGlowMat.opacity > 0.015;
  }

  public dispose() {
    this.disposables.forEach((d) => d.dispose());
  }
}
