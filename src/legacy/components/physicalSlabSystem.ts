/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  ALL_PHYSICAL_SLAB_IDS,
  PHYSICAL_SLAB_SPECS,
  PhysicalSlabId,
  PhysicalSlabSpec,
  SlabPose,
} from '../data/physicalPages.ts';

export interface SlabScreenRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface SlabFrameProjection {
  id: PhysicalSlabId;
  /** Exact CSS3DRenderer-matched matrix3d transform string for the slab's front HTML surface */
  transform: string;
  /** 0..1 visibility factor */
  frontOpacity: number;
  visible: boolean;
  /** False when faded past depth threshold or angled away */
  pointerEnabled: boolean;
  facingDot: number;
  /** Exact effective scale multiplier: screenRenderedPx / domCssPx */
  effectiveScale: number;
  /** Projected 2D viewport AABB for overlap & world-label suppression checks */
  screenRect: SlabScreenRect | null;
  relativeYawDeg: number;
  relativePitchDeg: number;
  /** True when rendered as a non-focused ambient page on a neighbouring 3D node */
  isAmbient?: boolean;
}

export interface SlabCameraProjectionPayload {
  viewTransform: string;
  cameraTransform: string;
  slabs: Record<PhysicalSlabId, SlabFrameProjection>;
}

interface SlabRuntime {
  spec: PhysicalSlabSpec;
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  bodyMat: THREE.MeshPhysicalMaterial;
  frontPlateMat: THREE.MeshStandardMaterial;
  rimGrooveMat: THREE.LineBasicMaterial;
  pinMat: THREE.MeshStandardMaterial;
  backMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  stemLine: THREE.Mesh;
  stemPositions: Float32Array;
  stemMat: THREE.MeshBasicMaterial;
  socketMesh: THREE.Mesh;
  nodeCollarDot: THREE.Mesh;
  edgeAnchorDot: THREE.Mesh;
  frontAnchorObj: THREE.Object3D;
  curPos: THREE.Vector3;
  curQuat: THREE.Quaternion;
  restPos: THREE.Vector3;
  restQuat: THREE.Quaternion;
  hasRestPose: boolean;
  curScale: number;
  curOpacity: number;
  curEmphasis: number;
  initialized: boolean;
}

const MAX_READABLE_YAW_RAD = THREE.MathUtils.degToRad(12);
const MAX_READABLE_PITCH_RAD = THREE.MathUtils.degToRad(8);

// Reusable math helpers (zero per-frame allocations)
const _targetPos = new THREE.Vector3();
const _targetQuat = new THREE.Quaternion();
const _camFaceQuat = new THREE.Quaternion();
const _offsetQuat = new THREE.Quaternion();
const _lookMat = new THREE.Matrix4();
const _upVec = new THREE.Vector3(0, 1, 0);
const _targetEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _worldFrontPos = new THREE.Vector3();
const _worldFrontNormal = new THREE.Vector3();
const _toCam = new THREE.Vector3();
const _scaleMat = new THREE.Matrix4();
const _combinedMat = new THREE.Matrix4();
const _socketWorld = new THREE.Vector3();
const _anchorWorld = new THREE.Vector3();
const _midWorld = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);

const _clusterPivot = new THREE.Vector3();
const _camHorizDir = new THREE.Vector3();
const _clusterForward = new THREE.Vector3();
const _clusterRight = new THREE.Vector3();

const _cornerLocal = new THREE.Vector3();
const _cornerWorld = new THREE.Vector3();
const _edgeCand = new THREE.Vector3();
const _curvePt = new THREE.Vector3();
const _curveTan = new THREE.Vector3();
const _ribbonSide = new THREE.Vector3();
const _toCamPt = new THREE.Vector3();
const _edgeAnchorLocal = new THREE.Vector3();
const STEM_SEGS = 14;

function eps(v: number): number {
  return Math.abs(v) < 1e-10 ? 0 : v;
}

function getCameraCSSMatrix(matrix: THREE.Matrix4): string {
  const e = matrix.elements;
  return (
    `matrix3d(` +
    `${eps(e[0])},${eps(-e[1])},${eps(e[2])},${eps(e[3])},` +
    `${eps(e[4])},${eps(-e[5])},${eps(e[6])},${eps(e[7])},` +
    `${eps(e[8])},${eps(-e[9])},${eps(e[10])},${eps(e[11])},` +
    `${eps(e[12])},${eps(-e[13])},${eps(e[14])},${eps(e[15])})`
  );
}

function getObjectCSSMatrix(matrix: THREE.Matrix4): string {
  const e = matrix.elements;
  return (
    `translate(-50%,-50%) matrix3d(` +
    `${eps(e[0])},${eps(e[1])},${eps(e[2])},${eps(e[3])},` +
    `${eps(-e[4])},${eps(-e[5])},${eps(-e[6])},${eps(-e[7])},` +
    `${eps(e[8])},${eps(e[9])},${eps(e[10])},${eps(e[11])},` +
    `${eps(e[12])},${eps(e[13])},${eps(e[14])},${eps(e[15])})`
  );
}

function createEtchedBackTexture(
  spec: PhysicalSlabSpec,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cw = spec.isSecondary ? 384 : 512;
  const ch = Math.max(192, Math.round((spec.pxHeight / spec.pxWidth) * cw));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#08101C';
  ctx.fillRect(0, 0, cw, ch);

  ctx.strokeStyle = 'rgba(238, 243, 248, 0.025)';
  ctx.lineWidth = 1;
  for (let x = 0; x < cw; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ch);
    ctx.stroke();
  }

  const pad = 26;
  ctx.strokeStyle = spec.accentHex + '40';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad, pad, cw - pad * 2, ch - pad * 2);

  const brk = 20;
  ctx.strokeStyle = spec.accentHex + 'AA';
  ctx.lineWidth = 2;
  const corners = [
    [pad, pad, 1, 1],
    [cw - pad, pad, -1, 1],
    [pad, ch - pad, 1, -1],
    [cw - pad, ch - pad, -1, -1],
  ];
  corners.forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * brk);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * brk, cy);
    ctx.stroke();
  });

  ctx.strokeStyle = 'rgba(147, 167, 193, 0.11)';
  ctx.lineWidth = 1;
  const cx = cw / 2;
  const cy = ch / 2;
  ctx.beginPath();
  ctx.moveTo(pad + 28, cy);
  ctx.lineTo(cw - pad - 28, cy);
  ctx.moveTo(cx, pad + 28);
  ctx.lineTo(cx, ch - pad - 28);
  ctx.stroke();

  const rad = Math.min(cw, ch) * 0.18;
  ctx.strokeStyle = spec.accentHex + '55';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, rad * 0.45, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(238, 243, 248, 0.52)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(spec.title, cx, cy + rad + 26);

  ctx.fillStyle = spec.accentHex + '99';
  ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(spec.backEyebrow, cx, cy + rad + 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(3, 6, 12, 0.62)');
  grad.addColorStop(0.55, 'rgba(3, 6, 12, 0.22)');
  grad.addColorStop(1, 'rgba(3, 6, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PhysicalSlabSystem {
  public readonly root = new THREE.Group();
  private readonly stemGroup = new THREE.Group();
  private readonly slabs = new Map<PhysicalSlabId, SlabRuntime>();
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly shadowTex: THREE.CanvasTexture;

  constructor(maxAnisotropy: number) {
    this.root.name = 'physical-spatial-slabs';
    this.stemGroup.name = 'physical-slab-stems';
    this.shadowTex = createSoftShadowTexture();
    this.disposables.push(this.shadowTex);

    const pinGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12);
    pinGeo.rotateX(Math.PI / 2);
    this.disposables.push(pinGeo);

    const socketGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.12, 16);
    this.disposables.push(socketGeo);

    const dotGeo = new THREE.SphereGeometry(0.28, 12, 12);
    this.disposables.push(dotGeo);

    for (const id of ALL_PHYSICAL_SLAB_IDS) {
      const spec = PHYSICAL_SLAB_SPECS[id];
      const wWorld = spec.pxWidth * spec.worldPerPx;
      const hWorld = spec.pxHeight * spec.worldPerPx;
      const t = spec.thickness;
      const accentColor = new THREE.Color(spec.accentHex);

      const group = new THREE.Group();
      group.name = `slab-${id}`;

      const bodyGeo = new RoundedBoxGeometry(
        wWorld,
        hWorld,
        t,
        3,
        Math.min(spec.cornerRadius, t * 0.42)
      );
      this.disposables.push(bodyGeo);
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: 0x22334a,
        metalness: 0.78,
        roughness: 0.3,
        clearcoat: 0.25,
        clearcoatRoughness: 0.35,
        emissive: accentColor,
        emissiveIntensity: spec.isSecondary ? 0.04 : 0.06,
        transparent: true,
        opacity: 0,
      });
      this.disposables.push(bodyMat);
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      group.add(bodyMesh);

      const facePad = Math.max(0.08, spec.cornerRadius * 0.45);
      const frontGeo = new THREE.PlaneGeometry(wWorld - facePad, hWorld - facePad);
      this.disposables.push(frontGeo);
      const frontPlateMat = new THREE.MeshStandardMaterial({
        color: 0x0c1626,
        roughness: 0.78,
        metalness: 0.08,
        transparent: true,
        opacity: 0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      this.disposables.push(frontPlateMat);
      const frontPlate = new THREE.Mesh(frontGeo, frontPlateMat);
      frontPlate.position.z = t / 2 + 0.008;
      group.add(frontPlate);

      const grooveSrcGeo = new THREE.PlaneGeometry(wWorld - facePad * 0.55, hWorld - facePad * 0.55);
      const grooveGeo = new THREE.EdgesGeometry(grooveSrcGeo);
      grooveSrcGeo.dispose();
      this.disposables.push(grooveGeo);
      const rimGrooveMat = new THREE.LineBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.disposables.push(rimGrooveMat);
      const rimGroove = new THREE.LineSegments(grooveGeo, rimGrooveMat);
      rimGroove.position.z = t / 2 + 0.014;
      group.add(rimGroove);

      const pinMat = new THREE.MeshStandardMaterial({
        color: accentColor,
        metalness: 0.9,
        roughness: 0.22,
        transparent: true,
        opacity: 0,
      });
      this.disposables.push(pinMat);
      const px = wWorld / 2 - facePad * 0.72;
      const py = hWorld / 2 - facePad * 0.72;
      [
        [-px, py],
        [px, py],
        [-px, -py],
        [px, -py],
      ].forEach(([x, y]) => {
        const pin = new THREE.Mesh(pinGeo, pinMat);
        pin.position.set(x, y, t / 2 + 0.004);
        pin.scale.setScalar(spec.isSecondary ? 0.65 : 0.9);
        group.add(pin);
      });

      const backTex = createEtchedBackTexture(spec, maxAnisotropy);
      this.disposables.push(backTex);
      const backGeo = new THREE.PlaneGeometry(wWorld - facePad * 0.6, hWorld - facePad * 0.6);
      this.disposables.push(backGeo);
      const backMat = new THREE.MeshStandardMaterial({
        map: backTex,
        roughness: 0.8,
        metalness: 0.14,
        transparent: true,
        opacity: 0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      this.disposables.push(backMat);
      const backPlate = new THREE.Mesh(backGeo, backMat);
      backPlate.rotation.y = Math.PI;
      backPlate.position.z = -(t / 2 + 0.008);
      group.add(backPlate);

      const shadowGeo = new THREE.PlaneGeometry(wWorld * 1.12, wWorld * 0.34);
      shadowGeo.rotateX(-Math.PI / 2);
      this.disposables.push(shadowGeo);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.disposables.push(shadowMat);
      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.position.set(0, -hWorld / 2 - 0.85, -0.3);
      group.add(shadowMesh);

      const socketMat = new THREE.MeshStandardMaterial({
        color: accentColor,
        metalness: 0.85,
        roughness: 0.28,
        transparent: true,
        opacity: 0,
      });
      this.disposables.push(socketMat);
      const socketMesh = new THREE.Mesh(socketGeo, socketMat);
      socketMesh.position.set(0, -hWorld / 2 - 0.03, -t * 0.15);
      socketMesh.scale.setScalar(spec.isSecondary ? 0.72 : 1.0);
      group.add(socketMesh);

      const frontAnchorObj = new THREE.Object3D();
      frontAnchorObj.position.set(0, 0, t / 2 + 0.018);
      group.add(frontAnchorObj);

      const stemPositions = new Float32Array((STEM_SEGS + 1) * 2 * 3);
      const stemIndices: number[] = [];
      for (let i = 0; i < STEM_SEGS; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        stemIndices.push(a, b, c, b, d, c);
      }
      const stemGeo = new THREE.BufferGeometry();
      stemGeo.setAttribute('position', new THREE.BufferAttribute(stemPositions, 3));
      stemGeo.setIndex(stemIndices);
      this.disposables.push(stemGeo);
      const stemMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.disposables.push(stemMat);
      const stemLine = new THREE.Mesh(stemGeo, stemMat);
      stemLine.frustumCulled = false;
      this.stemGroup.add(stemLine);

      const nodeCollarDot = new THREE.Mesh(
        dotGeo,
        new THREE.MeshBasicMaterial({
          color: accentColor,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      this.disposables.push(nodeCollarDot.material as THREE.Material);
      this.stemGroup.add(nodeCollarDot);

      const edgeAnchorDot = new THREE.Mesh(
        dotGeo,
        new THREE.MeshBasicMaterial({
          color: accentColor,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      edgeAnchorDot.scale.setScalar(0.75);
      this.disposables.push(edgeAnchorDot.material as THREE.Material);
      this.stemGroup.add(edgeAnchorDot);

      group.visible = false;
      this.root.add(group);

      this.slabs.set(id, {
        spec,
        group,
        bodyMesh,
        bodyMat,
        frontPlateMat,
        rimGrooveMat,
        pinMat,
        backMat,
        shadowMat,
        stemLine,
        stemPositions,
        stemMat,
        socketMesh,
        nodeCollarDot,
        edgeAnchorDot,
        frontAnchorObj,
        curPos: new THREE.Vector3(0, -20, 0),
        curQuat: new THREE.Quaternion(),
        restPos: new THREE.Vector3(0, -20, 0),
        restQuat: new THREE.Quaternion(),
        hasRestPose: false,
        curScale: 0.1,
        curOpacity: 0,
        curEmphasis: 0,
        initialized: false,
      });
    }

    this.root.add(this.stemGroup);
  }

  public update(
    poses: Record<PhysicalSlabId, SlabPose>,
    getNodeWorldPos: (nodeId: string) => [number, number, number] | undefined,
    camera: THREE.PerspectiveCamera,
    viewportW: number,
    viewportH: number,
    dt: number,
    elapsed: number,
    prefersReducedMotion: boolean,
    focusedSlabId: PhysicalSlabId | null = null,
    fadeMultiplier = 1
  ): SlabCameraProjectionPayload {
    const halfW = viewportW / 2;
    const halfH = viewportH / 2;
    const fovPx = camera.projectionMatrix.elements[5] * halfH;

    let viewTransform = '';
    if (camera.view && camera.view.enabled) {
      viewTransform =
        `translate(${-camera.view.offsetX * (viewportW / camera.view.width)}px, ` +
        `${-camera.view.offsetY * (viewportH / camera.view.height)}px) ` +
        `scale(${camera.view.fullWidth / camera.view.width}, ${camera.view.fullHeight / camera.view.height})`;
    }

    const scaleByViewOffset =
      camera.view && camera.view.enabled ? camera.view.height / camera.view.fullHeight : 1;
    const cameraTransform =
      `perspective(${fovPx.toFixed(2)}px) ` +
      `scale(${scaleByViewOffset}) ` +
      `translateZ(${fovPx.toFixed(2)}px) ` +
      `${getCameraCSSMatrix(camera.matrixWorldInverse)} ` +
      `translate(${halfW.toFixed(1)}px, ${halfH.toFixed(1)}px)`;

    const outSlabs = {} as Record<PhysicalSlabId, SlabFrameProjection>;

    for (const id of ALL_PHYSICAL_SLAB_IDS) {
      const rt = this.slabs.get(id)!;
      const pose = poses[id];
      const spec = rt.spec;

      const isAmbient = Boolean(pose.isAmbientPreview);
      const isHomeFolio = id === 'home-folio';
      const isWorldLocked = Boolean(pose.worldLockRotation && rt.hasRestPose);
      const prom = THREE.MathUtils.clamp(pose.ambientProminence ?? 0.5, 0, 1);

      // Compute primary slab scale so primary + support cards stay evenly spaced with zero overlap at every zoom/corner angle
      const modeKey = id.split('-')[0];
      const primarySpec =
        PHYSICAL_SLAB_SPECS[`${modeKey}-primary` as PhysicalSlabId] || spec;

      // 1. Pole-safe placement anchored strictly to each hub's OWN node orb
      if (isHomeFolio) {
        if (isWorldLocked) {
          _targetPos.copy(rt.restPos);
        } else {
          _clusterPivot.set(
            pose.clusterCenter ? pose.clusterCenter[0] : pose.position[0],
            pose.clusterCenter ? pose.clusterCenter[1] : pose.position[1],
            pose.clusterCenter ? pose.clusterCenter[2] : pose.position[2]
          );
          const hx = camera.position.x - _clusterPivot.x;
          const hz = camera.position.z - _clusterPivot.z;
          const hLen = Math.hypot(hx, hz);
          const fwdX = hLen > 1e-3 ? hx / hLen : 0;
          const fwdZ = hLen > 1e-3 ? hz / hLen : 1;
          const yOff = pose.localOffset ? pose.localOffset[1] : -14.2;
          const zOff = pose.localOffset ? pose.localOffset[2] : 14.0;
          _targetPos.set(
            _clusterPivot.x + fwdX * zOff,
            _clusterPivot.y + yOff,
            _clusterPivot.z + fwdZ * zOff
          );
        }
      } else if (isWorldLocked) {
        _targetPos.copy(rt.restPos);
      } else if (pose.clusterCenter && pose.localOffset) {
        _clusterPivot.set(
          pose.clusterCenter[0],
          pose.clusterCenter[1],
          pose.clusterCenter[2]
        );
        _clusterForward.subVectors(camera.position, _clusterPivot);
        if (_clusterForward.lengthSq() < 1e-6) _clusterForward.set(0, 0, 1);
        else _clusterForward.normalize();

        _clusterRight.crossVectors(camera.up, _clusterForward);
        if (_clusterRight.lengthSq() < 1e-6) _clusterRight.set(1, 0, 0);
        else _clusterRight.normalize();

        _midWorld.crossVectors(_clusterForward, _clusterRight).normalize(); // true local camera-up vector

        let ox = pose.localOffset[0];
        let oy = pose.localOffset[1];
        let oz = pose.localOffset[2];
        let spacingScale = 1.0;

        if (isAmbient) {
          // Natural physical spacing (no giant inflated offsets!) — stays crisp & collision-free at every distance
          spacingScale = THREE.MathUtils.lerp(0.92, 1.0, prom);

          // Gentle outward clearance keeps side clusters anchored to their own orb (never drifting over FIORA center)
          const outwardBlend = 1 - prom * prom;
          if (modeKey === 'iris') {
            ox += 4.2 * outwardBlend;
          } else if (modeKey === 'strata') {
            ox -= 4.2 * outwardBlend;
          } else if (modeKey === 'about') {
            ox -= 3.2 * outwardBlend;
          } else if (modeKey === 'contact') {
            ox += 3.2 * outwardBlend;
          } else if (modeKey === 'approach') {
            oy -= 2.8 * outwardBlend;
          } else if (modeKey === 'insights') {
            oy += 2.2 * outwardBlend;
          }
        }

        _targetPos
          .copy(_clusterPivot)
          .addScaledVector(_clusterRight, ox * spacingScale)
          .addScaledVector(_midWorld, oy * spacingScale)
          .addScaledVector(_clusterForward, oz * (isAmbient ? 0.65 : 1.0));
      } else {
        _targetPos.set(pose.position[0], pose.position[1], pose.position[2]);
      }

      // Extremely restrained breathing amplitude (respects reduced motion)
      if (!prefersReducedMotion && pose.visible && !isWorldLocked) {
        const floatAmp = spec.isSecondary ? 0.04 : 0.06;
        const floatSpeed = spec.isSecondary ? 0.65 : 0.48;
        const phase = isHomeFolio ? 0 : id.length * 0.7;
        if (isHomeFolio) {
          _targetPos.y += Math.sin(elapsed * floatSpeed + phase) * floatAmp;
        } else {
          _targetPos.addScaledVector(camera.up, Math.sin(elapsed * floatSpeed + phase) * floatAmp);
        }
      }

      // 2. Orientation & Scale:
      //    - Home stays strictly vertical (zero pitch/roll over 12 & 6 o'clock!) and readable at landing.
      //    - Incoming ambient pages tilt dynamically based on screen corner and converge smoothly toward focus size & 0° face-on.
      //    - Outgoing fading pages hold their world rest pose so orbiting reveals their 3D beveled edge & backplate.
      let goalYaw = 0;
      let goalPitch = 0;
      let goalScale = pose.scale;

      if (isHomeFolio) {
        if (isWorldLocked) {
          _targetQuat.copy(rt.restQuat);
          goalScale = rt.curScale;
        } else {
          const hx = camera.position.x - _targetPos.x;
          const hz = camera.position.z - _targetPos.z;
          const yaw = Math.hypot(hx, hz) > 1e-3 ? Math.atan2(hx, hz) : 0;
          _targetEuler.set(0, yaw, 0, 'YXZ');
          _targetQuat.setFromEuler(_targetEuler);

          if (!pose.visible) {
            goalScale = 0.1;
          } else if (isAmbient) {
            // Natural 3D perspective when rotating back toward FIORA from afar (bigger as you get closer!)
            goalScale = THREE.MathUtils.lerp(0.95, 1.35, prom);
          } else {
            const camDistEst = Math.max(1, _targetPos.distanceTo(camera.position));
            const maxWidthEff = (viewportW * 0.44) / spec.pxWidth;
            const targetEff = viewportW < 960 ? 0.72 : 0.82;
            const desiredEff = Math.min(targetEff, maxWidthEff);
            goalScale = THREE.MathUtils.clamp(
              (desiredEff * camDistEst) / Math.max(0.001, spec.worldPerPx * fovPx),
              0.85,
              2.55
            );
          }

          if (pose.visible && !isAmbient) {
            rt.restPos.copy(_targetPos);
            rt.restQuat.copy(_targetQuat);
            rt.hasRestPose = true;
          }
        }
      } else if (isWorldLocked) {
        _targetQuat.copy(rt.restQuat);
        goalScale = rt.curScale;
      } else {
        _lookMat.lookAt(camera.position, _targetPos, camera.up);
        _camFaceQuat.setFromRotationMatrix(_lookMat);

        if (isAmbient) {
          const ndcX = pose.ambientNdcX ?? 0;
          const ndcY = pose.ambientNdcY ?? 0;
          const tiltFade = 1 - prom * 0.85;
          goalYaw = THREE.MathUtils.clamp(-ndcX * 0.38, -0.38, 0.38) * tiltFade;
          goalPitch = THREE.MathUtils.clamp(ndcY * 0.26, -0.26, 0.26) * tiltFade;

          // True natural 3D perspective: small when far in outer corners, smoothly growing bigger as you approach!
          goalScale = THREE.MathUtils.lerp(
            spec.tier === 1 ? 0.92 : 0.84,
            spec.tier === 1 ? 1.12 : 1.0,
            prom
          );
        } else {
          const isFocused = focusedSlabId === id || (spec.tier === 1 && focusedSlabId === null);
          goalYaw = isFocused
            ? 0
            : THREE.MathUtils.clamp(pose.relativeYaw, -MAX_READABLE_YAW_RAD, MAX_READABLE_YAW_RAD);
          goalPitch = isFocused
            ? 0
            : THREE.MathUtils.clamp(pose.relativePitch, -MAX_READABLE_PITCH_RAD, MAX_READABLE_PITCH_RAD);
          goalScale = !pose.visible ? 0.1 : isFocused ? 1.0 : pose.scale;
        }

        _targetEuler.set(goalPitch, goalYaw, 0, 'YXZ');
        _offsetQuat.setFromEuler(_targetEuler);
        _targetQuat.copy(_camFaceQuat).multiply(_offsetQuat);

        // Save rest orientation & position while actively focused (not orbiting away, not ambient preview)
        if (pose.visible && !isAmbient) {
          rt.restPos.copy(_targetPos);
          rt.restQuat.copy(_targetQuat);
          rt.hasRestPose = true;
        }
      }

      const targetOpacity = pose.visible ? (isAmbient ? pose.ambientOpacity ?? 0.88 : 1) : 0;

      if (!rt.initialized) {
        rt.curPos.copy(_targetPos);
        rt.curQuat.copy(_targetQuat);
        rt.curScale = goalScale;
        rt.curOpacity = targetOpacity;
        rt.curEmphasis = pose.emphasis;
        rt.initialized = true;
      } else {
        const kFocus = prefersReducedMotion ? 1 : 1 - Math.exp(-9.0 * dt);
        const kFast = prefersReducedMotion ? 1 : 1 - Math.exp(-10.5 * dt);
        rt.curPos.lerp(_targetPos, kFocus);
        rt.curQuat.slerp(_targetQuat, kFocus);
        rt.curScale = THREE.MathUtils.lerp(rt.curScale, goalScale, kFocus);
        rt.curOpacity = THREE.MathUtils.lerp(rt.curOpacity, targetOpacity, kFast);
        rt.curEmphasis = THREE.MathUtils.lerp(rt.curEmphasis, pose.emphasis, kFast);
      }

      const activeVis = rt.curOpacity > 0.025;
      rt.group.visible = activeVis;
      rt.stemLine.visible = activeVis;
      rt.nodeCollarDot.visible = activeVis;
      rt.edgeAnchorDot.visible = activeVis;

      if (!activeVis) {
        outSlabs[id] = {
          id,
          transform: '',
          frontOpacity: 0,
          visible: false,
          pointerEnabled: false,
          facingDot: -1,
          effectiveScale: 0,
          screenRect: null,
          relativeYawDeg: 0,
          relativePitchDeg: 0,
        };
        continue;
      }

      rt.group.position.copy(rt.curPos);
      rt.group.quaternion.copy(rt.curQuat);
      rt.group.scale.setScalar(rt.curScale);
      rt.group.updateMatrixWorld(true);

      // Distance check & Far-Panel Fade (ambient neighbour node pages bypass farThreshold so they stay crisp & clickable)
      rt.frontAnchorObj.getWorldPosition(_worldFrontPos);
      const camDist = Math.max(1, _worldFrontPos.distanceTo(camera.position));
      const farThreshold = spec.restDist * 1.45;
      const isTooFar = !isAmbient && !isWorldLocked && !isHomeFolio && camDist > farThreshold;
      const farAlpha = isTooFar
        ? Math.max(0.4, 1 - (camDist - farThreshold) / (spec.restDist * 0.35))
        : 1.0;

      // Preserve crisp 3D beveled chassis, rim groove, etched backplate & node beam while orbiting away!
      const isFadingCurrent = !isAmbient && isWorldLocked;
      const emp = THREE.MathUtils.clamp(rt.curEmphasis, 0.3, 1.0);
      const chassisFade = isFadingCurrent
        ? Math.max(0.68, THREE.MathUtils.clamp(fadeMultiplier, 0.68, 1))
        : 1.0;
      const o = rt.curOpacity * farAlpha * chassisFade;
      const bodyAlpha = spec.tier === 2 && emp < 0.5 ? o * 0.48 : o;

      rt.bodyMat.opacity = bodyAlpha;
      rt.frontPlateMat.opacity = bodyAlpha;
      rt.backMat.opacity = bodyAlpha;
      rt.rimGrooveMat.opacity =
        o *
        (spec.tier === 2
          ? 0.34 + 0.56 * emp
          : 0.58 + 0.32 * emp);
      rt.pinMat.opacity = bodyAlpha * 0.82;
      rt.shadowMat.opacity = o * (spec.tier === 2 ? 0.14 : 0.28 * emp);
      (rt.socketMesh.material as THREE.MeshStandardMaterial).opacity = bodyAlpha * 0.88;
      const beamOpacity = Math.max(
        o * (spec.tier === 2 ? 0.52 + 0.36 * emp : 0.78),
        isFadingCurrent ? 0.48 * chassisFade : isAmbient ? 0.64 : 0
      );
      rt.stemMat.opacity = beamOpacity;
      (rt.nodeCollarDot.material as THREE.MeshBasicMaterial).opacity = Math.min(1, beamOpacity * 1.15);
      (rt.edgeAnchorDot.material as THREE.MeshBasicMaterial).opacity = Math.min(1, beamOpacity * 1.1);

      // Luminous camera-facing 3D ribbon beam from closest frame edge -> target 3D node orb
      const anchorTuple = getNodeWorldPos(pose.anchorNodeId);
      if (anchorTuple) {
        _anchorWorld.set(anchorTuple[0], anchorTuple[1], anchorTuple[2]);

        const halfWLocal = (spec.pxWidth * spec.worldPerPx) / 2;
        const halfHLocal = (spec.pxHeight * spec.worldPerPx) / 2;
        const edgeCandidates: [number, number][] = [
          [0, -halfHLocal],
          [0, halfHLocal],
          [-halfWLocal, 0],
          [halfWLocal, 0],
        ];
        let bestDistSq = Infinity;
        for (let eIdx = 0; eIdx < 4; eIdx++) {
          _edgeAnchorLocal.set(edgeCandidates[eIdx][0], edgeCandidates[eIdx][1], -spec.thickness * 0.1);
          _edgeCand.copy(_edgeAnchorLocal).applyMatrix4(rt.group.matrixWorld);
          const dSq = _edgeCand.distanceToSquared(_anchorWorld);
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            _socketWorld.copy(_edgeCand);
          }
        }

        // Gentle sweeping arch perpendicular to chord
        _midWorld.addVectors(_socketWorld, _anchorWorld).multiplyScalar(0.5);
        const span = _socketWorld.distanceTo(_anchorWorld);
        const archLift = Math.min(3.4, span * 0.14);
        _midWorld.y += spec.tier === 2 && _socketWorld.y >= _anchorWorld.y ? archLift * 0.6 : -archLift * 0.6;

        const halfBeamWidth = Math.max(
          0.08,
          Math.min(0.28, (spec.tier === 2 ? 0.10 : 0.14) * Math.max(0.8, rt.curScale * 0.85))
        );

        for (let i = 0; i <= STEM_SEGS; i++) {
          const t = i / STEM_SEGS;
          const inv = 1 - t;
          // Quadratic Bezier point
          _curvePt.set(
            inv * inv * _socketWorld.x + 2 * inv * t * _midWorld.x + t * t * _anchorWorld.x,
            inv * inv * _socketWorld.y + 2 * inv * t * _midWorld.y + t * t * _anchorWorld.y,
            inv * inv * _socketWorld.z + 2 * inv * t * _midWorld.z + t * t * _anchorWorld.z
          );
          // Quadratic Bezier tangent
          _curveTan.set(
            2 * inv * (_midWorld.x - _socketWorld.x) + 2 * t * (_anchorWorld.x - _midWorld.x),
            2 * inv * (_midWorld.y - _socketWorld.y) + 2 * t * (_anchorWorld.y - _midWorld.y),
            2 * inv * (_midWorld.z - _socketWorld.z) + 2 * t * (_anchorWorld.z - _midWorld.z)
          );
          if (_curveTan.lengthSq() < 1e-6) _curveTan.set(0, 1, 0);
          else _curveTan.normalize();

          _toCamPt.subVectors(camera.position, _curvePt);
          if (_toCamPt.lengthSq() < 1e-6) _toCamPt.set(0, 0, 1);
          else _toCamPt.normalize();

          _ribbonSide.crossVectors(_curveTan, _toCamPt);
          if (_ribbonSide.lengthSq() < 1e-6) _ribbonSide.set(1, 0, 0);
          else _ribbonSide.normalize();

          // Slight taper: thicker near endpoints/orb, sleek through middle
          const wAtT = halfBeamWidth * (0.72 + 0.45 * Math.pow(Math.abs(t - 0.5) * 2, 1.6));
          const vIdx = i * 6;
          rt.stemPositions[vIdx] = _curvePt.x - _ribbonSide.x * wAtT;
          rt.stemPositions[vIdx + 1] = _curvePt.y - _ribbonSide.y * wAtT;
          rt.stemPositions[vIdx + 2] = _curvePt.z - _ribbonSide.z * wAtT;
          rt.stemPositions[vIdx + 3] = _curvePt.x + _ribbonSide.x * wAtT;
          rt.stemPositions[vIdx + 4] = _curvePt.y + _ribbonSide.y * wAtT;
          rt.stemPositions[vIdx + 5] = _curvePt.z + _ribbonSide.z * wAtT;
        }
        (rt.stemLine.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        rt.nodeCollarDot.position.copy(_anchorWorld);
        rt.edgeAnchorDot.position.copy(_socketWorld);
      } else {
        rt.stemLine.visible = false;
        rt.nodeCollarDot.visible = false;
        rt.edgeAnchorDot.visible = false;
      }

      // Compute exact CSS3D matrix3d + projected 2D screenRect + effectiveScale
      _worldFrontNormal.copy(_zAxis).applyQuaternion(rt.curQuat).normalize();
      _toCam.subVectors(camera.position, _worldFrontPos).normalize();
      const facingDot = _worldFrontNormal.dot(_toCam);

      // HTML front face stays readable across wide angles and fades smoothly before edge-on / when turning away
      const angleFade =
        facingDot <= 0.18 ? 0 : facingDot >= 0.44 ? 1 : (facingDot - 0.18) / 0.26;
      const htmlFade = isFadingCurrent ? THREE.MathUtils.clamp(fadeMultiplier, 0, 1) : 1.0;

      const selectionDim = focusedSlabId === id ? 1.0 : emp;
      const frontOpacity = o * angleFade * selectionDim * htmlFade;
      // Keep the physical 3D slab chassis, edge & glowing beam visible even after the front HTML fades away!
      rt.group.visible = o > 0.025;
      rt.stemLine.visible = Boolean(anchorTuple) && o > 0.025;
      rt.nodeCollarDot.visible = Boolean(anchorTuple) && o > 0.025;
      rt.edgeAnchorDot.visible = Boolean(anchorTuple) && o > 0.025;

      const s = spec.worldPerPx;
      _scaleMat.makeScale(s, s, s);
      _combinedMat.multiplyMatrices(rt.frontAnchorObj.matrixWorld, _scaleMat);
      const transform = getObjectCSSMatrix(_combinedMat);

      const effectiveScale = (s * rt.curScale * fovPx) / camDist;

      // Project the 4 corners of the slab front face for screen AABB overlap & label collision detection
      const hwWorld = (spec.pxWidth * s) / 2;
      const hhWorld = (spec.pxHeight * s) / 2;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let inFront = false;
      const corners: [number, number][] = [
        [-hwWorld, hhWorld],
        [hwWorld, hhWorld],
        [hwWorld, -hhWorld],
        [-hwWorld, -hhWorld],
      ];
      for (let c = 0; c < 4; c++) {
        _cornerLocal.set(corners[c][0], corners[c][1], spec.thickness / 2 + 0.02);
        _cornerWorld.copy(_cornerLocal).applyMatrix4(rt.group.matrixWorld).project(camera);
        if (_cornerWorld.z < 1) inFront = true;
        const sx = (_cornerWorld.x * 0.5 + 0.5) * viewportW;
        const sy = (-_cornerWorld.y * 0.5 + 0.5) * viewportH;
        if (sx < minX) minX = sx;
        if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy;
        if (sy > maxY) maxY = sy;
      }

      outSlabs[id] = {
        id,
        transform,
        frontOpacity,
        visible: frontOpacity > 0.02,
        pointerEnabled: frontOpacity > (isAmbient ? 0.16 : 0.25) && !isTooFar,
        facingDot,
        effectiveScale,
        screenRect: inFront && frontOpacity > 0.15 ? { minX, minY, maxX, maxY } : null,
        relativeYawDeg: THREE.MathUtils.radToDeg(goalYaw),
        relativePitchDeg: THREE.MathUtils.radToDeg(goalPitch),
        isAmbient,
      };
    }

    return {
      viewTransform,
      cameraTransform,
      slabs: outSlabs,
    };
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.slabs.clear();
  }
}
