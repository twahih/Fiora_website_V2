/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import {
  CAMERA_BASE_HEIGHT,
  CAMERA_BASE_RADIUS,
  getCameraPoseForState,
  getSlotAngle,
  getTransitionDurationMs,
  shortestAngleDelta,
} from './ringLayout.ts';
import { clampZoom, type WorldOrbitRef } from './worldOrbit.ts';

interface CameraRigProps {
  slotIndex: number;
  depth: number;
  slotDistance: number;
  reducedMotion: boolean;
  orbitRef: MutableRefObject<WorldOrbitRef>;
}

const _upVec = new THREE.Vector3(0, 1, 0);
const _dynamicUp = new THREE.Vector3(0, 1, 0);
const _camPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _lookMat = new THREE.Matrix4();
const _targetQuat = new THREE.Quaternion();

function wrapSignedPi(angle: number): number {
  let a = (angle + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function CameraRig({
  slotIndex,
  depth,
  slotDistance,
  reducedMotion,
  orbitRef,
}: CameraRigProps) {
  const { camera, pointer, size } = useThree();

  const currentAngleRef = useRef<number>(getSlotAngle(slotIndex));
  const currentDepthRef = useRef<number>(depth);
  const smoothedOrbitRef = useRef({ yaw: 0, pitch: 0, zoom: 0 });

  const animRef = useRef({
    active: false,
    elapsed: 0,
    durationSec: 0.75,
    fromAngle: getSlotAngle(slotIndex),
    toAngle: getSlotAngle(slotIndex),
    fromDepth: depth,
    toDepth: depth,
  });

  const parallaxRef = useRef({ x: 0, y: 0 });
  const initializedRef = useRef(false);

  // Frame FIORA World in the open left/center canvas alongside the slim right info card
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (typeof cam.setViewOffset === 'function' && size.width >= 768) {
      const shiftX = Math.round(size.width * 0.13);
      cam.setViewOffset(size.width, size.height, shiftX, 0, size.width, size.height);
      cam.updateProjectionMatrix();
    } else if (typeof cam.clearViewOffset === 'function') {
      cam.clearViewOffset();
      cam.updateProjectionMatrix();
    }
    return () => {
      if (typeof cam.clearViewOffset === 'function') {
        cam.clearViewOffset();
        cam.updateProjectionMatrix();
      }
    };
  }, [camera, size.width, size.height]);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    const angle = getSlotAngle(slotIndex);
    currentAngleRef.current = angle;
    currentDepthRef.current = depth;
    getCameraPoseForState(angle, depth, _camPos, _lookAt);
    camera.position.copy(_camPos);
    _lookMat.lookAt(_camPos, _lookAt, _upVec);
    camera.quaternion.setFromRotationMatrix(_lookMat);
  }, [camera, slotIndex, depth]);

  useEffect(() => {
    const targetAngle = getSlotAngle(slotIndex);
    const deltaAngle = shortestAngleDelta(currentAngleRef.current, targetAngle);
    const nextAngle = currentAngleRef.current + deltaAngle;
    const durationMs = getTransitionDurationMs(slotDistance, reducedMotion);

    orbitRef.current.yawOffset = 0;
    orbitRef.current.pitchOffset = 0;
    orbitRef.current.yawVelocity = 0;
    orbitRef.current.pitchVelocity = 0;
    orbitRef.current.zoomOffset = 0;
    orbitRef.current.userAdjusted = false;
    smoothedOrbitRef.current.yaw = wrapSignedPi(smoothedOrbitRef.current.yaw);
    smoothedOrbitRef.current.pitch = wrapSignedPi(smoothedOrbitRef.current.pitch);

    if (durationMs <= 0) {
      currentAngleRef.current = targetAngle;
      currentDepthRef.current = depth;
      smoothedOrbitRef.current = { yaw: 0, pitch: 0, zoom: 0 };
      animRef.current.active = false;
      getCameraPoseForState(targetAngle, depth, _camPos, _lookAt);
      camera.position.copy(_camPos);
      _lookMat.lookAt(_camPos, _lookAt, _upVec);
      camera.quaternion.setFromRotationMatrix(_lookMat);
      return;
    }

    animRef.current = {
      active: true,
      elapsed: 0,
      durationSec: durationMs / 1000,
      fromAngle: currentAngleRef.current,
      toAngle: nextAngle,
      fromDepth: currentDepthRef.current,
      toDepth: depth,
    };
  }, [camera, slotIndex, depth, slotDistance, reducedMotion, orbitRef]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const anim = animRef.current;
    const orbit = orbitRef.current;

    if (anim.active) {
      anim.elapsed += delta;
      const progress = Math.min(1, anim.elapsed / Math.max(0.001, anim.durationSec));
      const eased = easeInOutCubic(progress);

      currentAngleRef.current = THREE.MathUtils.lerp(anim.fromAngle, anim.toAngle, eased);
      currentDepthRef.current = THREE.MathUtils.lerp(anim.fromDepth, anim.toDepth, eased);

      if (progress >= 1) {
        anim.active = false;
        currentAngleRef.current = getSlotAngle(slotIndex);
        currentDepthRef.current = depth;
      }
    }

    if (!orbit.dragging && orbit.userAdjusted) {
      orbit.yawOffset += orbit.yawVelocity * delta;
      orbit.pitchOffset += orbit.pitchVelocity * delta;
      orbit.yawVelocity *= Math.exp(-5.5 * delta);
      orbit.pitchVelocity *= Math.exp(-5.5 * delta);
    }

    // Damp spherical orbit coordinates directly so 360° vertical rotation arcs smoothly along the sphere
    const smooth = smoothedOrbitRef.current;
    const dampFactor = orbit.dragging ? 26 : 12;
    smooth.yaw = THREE.MathUtils.damp(smooth.yaw, orbit.yawOffset, dampFactor, delta);
    smooth.pitch = THREE.MathUtils.damp(smooth.pitch, orbit.pitchOffset, dampFactor, delta);
    smooth.zoom = THREE.MathUtils.damp(smooth.zoom, clampZoom(orbit.zoomOffset), 12, delta);

    const effectiveAngle = currentAngleRef.current + smooth.yaw;
    getCameraPoseForState(effectiveAngle, currentDepthRef.current, _camPos, _lookAt);

    const baseDist = Math.max(6.5, CAMERA_BASE_RADIUS - currentDepthRef.current * 1.85);
    const targetDist = Math.max(4.5, baseDist + smooth.zoom);
    const baseElev = Math.atan2(
      CAMERA_BASE_HEIGHT - currentDepthRef.current * 0.56,
      baseDist,
    );
    const pitch = baseElev + smooth.pitch;
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const cosA = Math.cos(effectiveAngle);
    const sinA = Math.sin(effectiveAngle);

    _camPos.set(
      _lookAt.x + sinA * cosP * targetDist,
      _lookAt.y + sinP * targetDist,
      _lookAt.z + cosA * cosP * targetDist,
    );

    _dynamicUp.set(-sinP * sinA, cosP, -sinP * cosA).normalize();

    if (!reducedMotion && !orbit.dragging && !orbit.userAdjusted) {
      const targetPx = THREE.MathUtils.clamp(pointer.x, -1, 1) * 0.36;
      const targetPy = THREE.MathUtils.clamp(pointer.y, -1, 1) * 0.2;
      parallaxRef.current.x = THREE.MathUtils.damp(parallaxRef.current.x, targetPx, 4.5, delta);
      parallaxRef.current.y = THREE.MathUtils.damp(parallaxRef.current.y, targetPy, 4.5, delta);

      _camPos.x += cosA * parallaxRef.current.x;
      _camPos.z -= sinA * parallaxRef.current.x;
      _camPos.addScaledVector(_dynamicUp, parallaxRef.current.y);
    }

    camera.position.copy(_camPos);
    _lookMat.lookAt(camera.position, _lookAt, _dynamicUp);
    _targetQuat.setFromRotationMatrix(_lookMat);
    camera.quaternion.copy(_targetQuat);
  });

  return null;
}
