/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { DestinationId } from '../config/destinations.ts';
import { RING } from '../config/destinations.ts';
import { SPATIAL_COLORS, SPATIAL_TIMINGS } from '../config/theme.ts';

export const RING_RADIUS = 13.5;
export const CAMERA_BASE_RADIUS = 22.8;
export const CAMERA_BASE_HEIGHT = 4.4;

const TWO_PI = Math.PI * 2;
const SLOT_STEP_ANGLE = TWO_PI / RING.length;

/**
 * Angle around Y for each slot (0..6):
 * Slot 0 (Universe) sits at theta = 0 (+Z, directly facing initial camera).
 * Slot 1 (Iris) sits at -2pi/7 (-X, screen LEFT of Universe).
 * Slot 6 (Strata) sits at +2pi/7 (+X, screen RIGHT of Universe).
 */
export function getSlotAngle(slotIndex: number): number {
  const wrapped = ((slotIndex % RING.length) + RING.length) % RING.length;
  return -wrapped * SLOT_STEP_ANGLE;
}

export function shortestAngleDelta(fromAngle: number, toAngle: number): number {
  let delta = (toAngle - fromAngle) % TWO_PI;
  if (delta > Math.PI) delta -= TWO_PI;
  if (delta < -Math.PI) delta += TWO_PI;
  return delta;
}

export function getSlotPosition(slotIndex: number, out: THREE.Vector3): THREE.Vector3 {
  const angle = getSlotAngle(slotIndex);
  out.set(Math.sin(angle) * RING_RADIUS, 0, Math.cos(angle) * RING_RADIUS);
  return out;
}

export function getCameraPoseForState(
  orbitAngle: number,
  depth: number,
  outPos: THREE.Vector3,
  outLookAt: THREE.Vector3,
): void {
  const depthClamp = Math.max(0, Math.min(5, depth));
  const camRadius = CAMERA_BASE_RADIUS - depthClamp * 1.85;
  const camHeight = CAMERA_BASE_HEIGHT - depthClamp * 0.56;

  outPos.set(
    Math.sin(orbitAngle) * camRadius,
    camHeight,
    Math.cos(orbitAngle) * camRadius,
  );

  // Advance focal target smoothly into the active monument and toward FIORA Core
  const lookBias = 0.24 + depthClamp * 0.09;
  outLookAt.set(
    Math.sin(orbitAngle) * (RING_RADIUS * lookBias),
    0.45 - depthClamp * 0.28,
    Math.cos(orbitAngle) * (RING_RADIUS * lookBias),
  );
}

export function getTransitionDurationMs(slotDistance: number, reducedMotion: boolean): number {
  if (reducedMotion) return 0;
  return slotDistance > 2 ? SPATIAL_TIMINGS.glideMs : SPATIAL_TIMINGS.snapMs;
}

export function getDestinationAccentHex(id: DestinationId): string {
  const item = RING.find((r) => r.id === id);
  if (!item) return SPATIAL_COLORS.neutral;
  if (item.tone === 'strata') return SPATIAL_COLORS.strata;
  if (item.tone === 'iris') return SPATIAL_COLORS.iris;
  return SPATIAL_COLORS.neutralLight;
}
