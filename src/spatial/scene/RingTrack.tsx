/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { DestinationId } from '../config/destinations.ts';
import { RING } from '../config/destinations.ts';
import { SPATIAL_COLORS } from '../config/theme.ts';
import {
  getDestinationAccentHex,
  getSlotAngle,
  getSlotPosition,
  RING_RADIUS,
} from './ringLayout.ts';
import { ConduitPulses } from './ConduitPulses.tsx';
import { WorldMonument } from './WorldLandmarks.tsx';

interface RingTrackProps {
  activeId: DestinationId;
  activeDepth: number;
  reducedMotion?: boolean;
  onSelectDestination: (id: DestinationId, depth?: number) => void;
}

const _tmpVec = new THREE.Vector3();

function createLabelTexture(label: string, accent: string, isActive: boolean): THREE.CanvasTexture {
  const width = 256;
  const height = 64;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = isActive ? 'rgba(10, 17, 30, 0.96)' : 'rgba(10, 17, 30, 0.85)';
    ctx.strokeStyle = isActive ? accent : 'rgba(238, 243, 248, 0.22)';
    ctx.lineWidth = isActive ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(12, 8, width - 24, height - 16, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isActive ? SPATIAL_COLORS.text : SPATIAL_COLORS.neutral;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase(), width / 2, height / 2 + 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function RingTrack({
  activeId,
  activeDepth,
  reducedMotion = false,
  onSelectDestination,
}: RingTrackProps) {
  const markers = useMemo(() => {
    return RING.filter((item) => item.id !== 'universe').map((item) => {
      const idx = RING.findIndex((r) => r.id === item.id);
      const pos = getSlotPosition(idx, _tmpVec).clone();
      return {
        ...item,
        slotIndex: idx,
        angle: getSlotAngle(idx),
        position: [pos.x, pos.y, pos.z] as [number, number, number],
        accent: getDestinationAccentHex(item.id),
      };
    });
  }, []);

  const labelTextures = useMemo(() => {
    const map = new Map<string, { idle: THREE.CanvasTexture; active: THREE.CanvasTexture }>();
    for (const item of RING) {
      if (item.id === 'universe') continue;
      const accent = getDestinationAccentHex(item.id);
      map.set(item.id, {
        idle: createLabelTexture(item.label, accent, false),
        active: createLabelTexture(item.label, accent, true),
      });
    }
    return map;
  }, []);

  const spokesGeometry = useMemo(() => {
    const outerSlots = RING.filter((r) => r.id !== 'universe');
    const positions = new Float32Array(outerSlots.length * 6);
    for (let i = 0; i < outerSlots.length; i += 1) {
      const slotIdx = RING.findIndex((r) => r.id === outerSlots[i].id);
      getSlotPosition(slotIdx, _tmpVec);
      const base = i * 6;
      positions[base] = _tmpVec.x * 0.24;
      positions[base + 1] = -0.25;
      positions[base + 2] = _tmpVec.z * 0.24;
      positions[base + 3] = _tmpVec.x;
      positions[base + 4] = -0.25;
      positions[base + 5] = _tmpVec.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      spokesGeometry.dispose();
      for (const pair of labelTextures.values()) {
        pair.idle.dispose();
        pair.active.dispose();
      }
      labelTextures.clear();
    };
  }, [spokesGeometry, labelTextures]);

  return (
    <group>
      {/* Primary orbital pathway ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.35, 0]} raycast={() => null}>
        <torusGeometry args={[RING_RADIUS, 0.045, 12, 160]} />
        <meshBasicMaterial
          color={SPATIAL_COLORS.neutral}
          transparent
          opacity={0.38}
        />
      </mesh>

      {/* Secondary elevated sky track */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 2.25, 0]} raycast={() => null}>
        <torusGeometry args={[RING_RADIUS * 1.12, 0.02, 8, 144]} />
        <meshBasicMaterial
          color={SPATIAL_COLORS.neutral}
          transparent
          opacity={0.14}
        />
      </mesh>

      {/* Architectural inner corridor ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.35, 0]} raycast={() => null}>
        <torusGeometry args={[RING_RADIUS * 0.56, 0.028, 8, 128]} />
        <meshBasicMaterial
          color={SPATIAL_COLORS.neutral}
          transparent
          opacity={0.22}
        />
      </mesh>

      {/* Radial bridges linking FIORA Core to all 7 world districts */}
      <lineSegments geometry={spokesGeometry} raycast={() => null}>
        <lineBasicMaterial
          color={SPATIAL_COLORS.neutral}
          transparent
          opacity={0.28}
        />
      </lineSegments>

      <ConduitPulses activeId={activeId} reducedMotion={reducedMotion} />

      {/* 7 interactive 3D world districts oriented radially */}
      {markers.map((marker) => {
        const isActive = marker.id === activeId;
        const texPair = labelTextures.get(marker.id);
        const labelMap = texPair ? (isActive ? texPair.active : texPair.idle) : undefined;

        return (
          <group
            key={marker.id}
            position={marker.position}
            rotation={[0, marker.angle, 0]}
          >
            <WorldMonument
              id={marker.id}
              accent={marker.accent}
              isActive={isActive}
              activeDepth={activeDepth}
              onSelect={onSelectDestination}
            />

            {labelMap && (
              <sprite
                position={[0, 2.35, 0]}
                scale={[2.65, 0.66, 1]}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectDestination(marker.id, 0);
                }}
                onPointerOver={() => {
                  document.body.style.cursor = 'pointer';
                }}
                onPointerOut={() => {
                  document.body.style.cursor = 'auto';
                }}
              >
                <spriteMaterial map={labelMap} transparent depthWrite={false} />
              </sprite>
            )}
          </group>
        );
      })}
    </group>
  );
}
