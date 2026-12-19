/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { DestinationId } from '../config/destinations.ts';
import { SPATIAL_COLORS } from '../config/theme.ts';
import {
  AdaptiveQualityMonitor,
  computeWorldSizeForScreenFraction,
  createFragmentSpecs,
  evaluateChaosPhase,
  isFragmentActiveForTier,
  MIN_HOME_SCREEN_HEIGHT_FRACTION,
  type QualityTier,
} from './chaosCycle.ts';
import { createChaosTextureAtlas } from './chaosTextures.ts';

interface ChaosOrderFieldProps {
  activeId: DestinationId;
  reducedMotion: boolean;
  onTelemetry?: (info: { tier: QualityTier; stage: string; order: number }) => void;
}

const _chaosPos = new THREE.Vector3();
const _orderPos = new THREE.Vector3();
const _finalPos = new THREE.Vector3();

const FRAGMENT_COUNT = 24;

export function ChaosOrderField({
  activeId,
  reducedMotion,
  onTelemetry,
}: ChaosOrderFieldProps) {
  const { camera } = useThree();
  const specs = useMemo(() => createFragmentSpecs(FRAGMENT_COUNT), []);
  const atlas = useMemo(() => createChaosTextureAtlas(specs), [specs]);

  const spriteRefs = useRef<Array<THREE.Sprite | null>>([]);
  const materialRefs = useRef<Array<THREE.SpriteMaterial | null>>([]);
  const qualityMonitorRef = useRef(new AdaptiveQualityMonitor());
  const telemetryTickRef = useRef(0);

  const latticeGeometry = useMemo(() => {
    const positions = new Float32Array(FRAGMENT_COUNT * 2 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  const latticeMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: SPATIAL_COLORS.neutralLight,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      atlas.dispose();
      latticeGeometry.dispose();
      latticeMaterial.dispose();
    };
  }, [atlas, latticeGeometry, latticeMaterial]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const elapsed = reducedMotion ? 9.5 : state.clock.elapsedTime;
    const tier = reducedMotion
      ? 'minimal'
      : qualityMonitorRef.current.sample(delta);
    const phase = evaluateChaosPhase(elapsed);

    const destinationFactor = activeId === 'universe' ? 1.0 : 0.78;
    const lineAttr = latticeGeometry.getAttribute('position') as THREE.BufferAttribute;
    const lineArray = lineAttr.array as Float32Array;
    const chaosWeight = 1 - phase.orderFactor;

    for (let i = 0; i < specs.length; i += 1) {
      const spec = specs[i];
      const sprite = spriteRefs.current[i];
      const mat = materialRefs.current[i];
      if (!sprite || !mat) continue;

      const visible = isFragmentActiveForTier(spec.tierThreshold, tier);
      sprite.visible = visible;
      if (!visible) continue;

      // Wide swirling 3D chaos turbulence before converging smoothly along harmonic spiral
      const dAngle = elapsed * (0.48 + (i % 4) * 0.14) + spec.phaseShift;
      _chaosPos.set(
        spec.chaosOffset[0] + Math.sin(dAngle) * 1.9,
        spec.chaosOffset[1] + Math.cos(dAngle * 0.85) * 1.35,
        spec.chaosOffset[2] + Math.sin(dAngle * 0.7) * 1.85,
      );

      const orbitAngle = spec.orderAngle + elapsed * 0.18;
      _orderPos.set(
        Math.cos(orbitAngle) * spec.orderRadius,
        spec.orderY + Math.sin(elapsed * 0.7 + spec.phaseShift) * 0.24,
        Math.sin(orbitAngle) * spec.orderRadius,
      );

      _finalPos.lerpVectors(_chaosPos, _orderPos, phase.orderFactor);
      // Add subtle swirl arc midpoint during convergence so motion curves cleanly
      const arcLift = Math.sin(phase.orderFactor * Math.PI) * 1.45;
      _finalPos.y += (i % 2 === 0 ? 1 : -1) * arcLift * 0.45;
      sprite.position.copy(_finalPos);

      const dist = Math.max(8, camera.position.distanceTo(_finalPos));
      const worldH =
        computeWorldSizeForScreenFraction(
          dist,
          44,
          MIN_HOME_SCREEN_HEIGHT_FRACTION,
        ) * spec.sizeFactor;
      sprite.scale.set(worldH * spec.aspectRatio, worldH, 1);

      // Chaotic tumbling rotation that settles gracefully into upright alignment upon order
      mat.rotation =
        (spec.initialSpin + Math.sin(elapsed * 1.1 + spec.phaseShift) * 0.35) *
        chaosWeight;
      mat.opacity = Math.min(0.95, phase.visibilityFloor * destinationFactor);

      const base = i * 6;
      lineArray[base] = _finalPos.x;
      lineArray[base + 1] = _finalPos.y;
      lineArray[base + 2] = _finalPos.z;
      lineArray[base + 3] = _finalPos.x * 0.2;
      lineArray[base + 4] = _finalPos.y * 0.2;
      lineArray[base + 5] = _finalPos.z * 0.2;
    }

    lineAttr.needsUpdate = true;
    latticeMaterial.opacity =
      (0.06 + 0.34 * phase.orderFactor) * destinationFactor;

    if (onTelemetry) {
      telemetryTickRef.current += delta;
      if (telemetryTickRef.current >= 0.25) {
        telemetryTickRef.current = 0;
        onTelemetry({
          tier,
          stage: phase.stageLabel,
          order: Math.round(phase.orderFactor * 100),
        });
      }
    }
  });

  return (
    <group>
      <lineSegments geometry={latticeGeometry} material={latticeMaterial} frustumCulled={false} />

      {specs.map((spec, idx) => (
        <sprite
          key={spec.id}
          ref={(el) => {
            spriteRefs.current[idx] = el;
          }}
        >
          <spriteMaterial
            ref={(el) => {
              materialRefs.current[idx] = el;
            }}
            map={atlas.getTexture(spec.domain, spec.glyphKind, spec.label)}
            transparent
            opacity={0.78}
            depthWrite={false}
          />
        </sprite>
      ))}
    </group>
  );
}
