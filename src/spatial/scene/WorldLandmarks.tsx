/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { DestinationId } from '../config/destinations.ts';
import { DEPTH } from '../config/destinations.ts';
import { SPATIAL_COLORS } from '../config/theme.ts';

interface DistrictMonumentProps {
  id: DestinationId;
  accent: string;
  isActive: boolean;
  activeDepth: number;
  onSelect: (id: DestinationId, depth: number) => void;
}

function setPointer(on: boolean): void {
  if (typeof document !== 'undefined') document.body.style.cursor = on ? 'pointer' : 'auto';
}

function makeGlowTexture(hex: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const half = size / 2;
    const c = new THREE.Color(hex);
    const rgb = `${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}`;
    const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
    grad.addColorStop(0, `rgba(${rgb}, 0.58)`);
    grad.addColorStop(0.45, `rgba(${rgb}, 0.2)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function WorldMonument({ id, accent, isActive, activeDepth, onSelect }: DistrictMonumentProps) {
  const groupRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Group>(null);
  const levels = DEPTH[id] ?? [];
  const auraTexture = useMemo(() => makeGlowTexture(accent), [accent]);

  useEffect(() => () => auraTexture.dispose(), [auraTexture]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.rotation.y += dt * (isActive ? 0.32 : 0.14);
      groupRef.current.position.y = 0.65 + Math.sin(t * 1.1 + id.length) * 0.08;
    }
    if (pulseRef.current && id === 'contact') pulseRef.current.scale.setScalar(1 + Math.sin(t * 2.1) * 0.08);
  });

  const enterZero = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onSelect(id, 0);
  };

  return (
    <group>
      <mesh position={[0, -0.45, 0]} rotation={[-Math.PI / 2, 0, 0]} onClick={enterZero} raycast={() => null}>
        <planeGeometry args={[4.6, 4.6]} />
        <meshBasicMaterial map={auraTexture} transparent opacity={isActive ? 0.92 : 0.5} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>

      <mesh position={[0, -0.38, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[1.6, 0.024, 16, 64]} />
        <meshBasicMaterial color={isActive ? accent : SPATIAL_COLORS.neutral} transparent opacity={isActive ? 0.68 : 0.24} />
      </mesh>

      <group ref={groupRef} position={[0, 0.65, 0]} onClick={enterZero} onPointerOver={() => setPointer(true)} onPointerOut={() => setPointer(false)}>
        <mesh raycast={() => null}>
          <sphereGeometry args={[1.35, 16, 16]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {id === 'strata' && (
          <group>
            {/* Giant Strata Data Monolith & Layered Matrix Plates */}
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.75, 1.25, 0.75]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.strataInk} emissive={SPATIAL_COLORS.strata} emissiveIntensity={isActive ? 0.55 : 0.25} roughness={0.15} clearcoat={0.9} />
            </mesh>
            {[0, 1, 2, 3].map((tier) => (
              <mesh key={tier} position={[0, (tier - 1.5) * 0.38, 0]} rotation={[0, tier * 0.78, 0]}>
                <boxGeometry args={[1.35 - tier * 0.15, 0.08, 1.35 - tier * 0.15]} />
                <meshPhysicalMaterial color={SPATIAL_COLORS.strata} emissive={SPATIAL_COLORS.strata} emissiveIntensity={isActive ? 0.8 + tier * 0.1 : 0.35} roughness={0.2} transparent opacity={0.9} />
              </mesh>
            ))}
          </group>
        )}

        {id === 'iris' && (
          <group>
            {/* Giant Iris Optical Aperture Beacon & Reticle Ring Structure */}
            <mesh>
              <sphereGeometry args={[0.55, 32, 32]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.irisInk} emissive={SPATIAL_COLORS.iris} emissiveIntensity={isActive ? 0.85 : 0.4} roughness={0.08} clearcoat={1} />
            </mesh>
            {[0, 1, 2].map((ring) => (
              <mesh key={ring} rotation={[Math.PI / 2 + (ring - 1) * 0.4, ring * 0.6, 0]}>
                <torusGeometry args={[0.9 + ring * 0.32, 0.045, 20, 64]} />
                <meshPhysicalMaterial color={ring === 0 ? SPATIAL_COLORS.iris : SPATIAL_COLORS.text} emissive={SPATIAL_COLORS.iris} emissiveIntensity={isActive ? 0.9 : 0.45} roughness={0.12} transparent opacity={0.88} />
              </mesh>
            ))}
          </group>
        )}

        {id === 'approach' && (
          <group position={[0, -0.25, 0]}>
            {[0, 1, 2, 3, 4].map((step) => {
              const a = step * 0.85;
              const r = 0.68 - step * 0.06;
              return (
                <mesh key={step} position={[Math.cos(a) * r, step * 0.24, Math.sin(a) * r]}>
                  <dodecahedronGeometry args={[0.18 + step * 0.02, 0]} />
                  <meshPhysicalMaterial color={SPATIAL_COLORS.text} emissive={SPATIAL_COLORS.neutralLight} emissiveIntensity={isActive ? 0.6 + step * 0.1 : 0.25} roughness={0.2} />
                </mesh>
              );
            })}
          </group>
        )}

        {id === 'insights' && (
          <group>
            <mesh>
              <octahedronGeometry args={[0.42, 0]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.text} emissive={SPATIAL_COLORS.neutralLight} emissiveIntensity={0.7} roughness={0.15} />
            </mesh>
            {[0, 1, 2].map((idx) => {
              const a = (idx / 3) * Math.PI * 2;
              return (
                <mesh key={idx} position={[Math.cos(a) * 0.82, Math.sin(a) * 0.25, Math.sin(a) * 0.82]}>
                  <sphereGeometry args={[0.22, 20, 20]} />
                  <meshPhysicalMaterial color="#D8E5F5" emissive={SPATIAL_COLORS.neutralLight} emissiveIntensity={isActive ? 0.6 : 0.25} roughness={0.12} />
                </mesh>
              );
            })}
          </group>
        )}

        {id === 'about' && (
          <group>
            <mesh>
              <icosahedronGeometry args={[0.44, 0]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.text} emissive={SPATIAL_COLORS.iris} emissiveIntensity={isActive ? 0.75 : 0.35} roughness={0.15} />
            </mesh>
            {[0, 1, 2, 3].map((q) => {
              const a = (q / 4) * Math.PI * 2;
              return (
                <mesh key={q} position={[Math.cos(a) * 0.78, (q % 2 === 0 ? 1 : -1) * 0.24, Math.sin(a) * 0.78]}>
                  <sphereGeometry args={[0.2, 20, 20]} />
                  <meshPhysicalMaterial color={q === 0 ? SPATIAL_COLORS.strata : SPATIAL_COLORS.neutralLight} emissive={q === 1 ? SPATIAL_COLORS.iris : SPATIAL_COLORS.neutral} emissiveIntensity={isActive ? 0.6 : 0.25} roughness={0.18} />
                </mesh>
              );
            })}
          </group>
        )}

        {id === 'contact' && (
          <group ref={pulseRef}>
            <mesh>
              <sphereGeometry args={[0.4, 28, 28]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.text} emissive={SPATIAL_COLORS.iris} emissiveIntensity={isActive ? 0.9 : 0.45} roughness={0.12} />
            </mesh>
            {[0.72, 1.08, 1.44].map((rad, idx) => (
              <mesh key={rad} rotation={[Math.PI / 2, 0, 0]} position={[0, idx * 0.14, 0]} raycast={() => null}>
                <torusGeometry args={[rad, 0.03, 16, 56]} />
                <meshBasicMaterial color={SPATIAL_COLORS.iris} transparent opacity={(isActive ? 0.8 : 0.4) - idx * 0.15} />
              </mesh>
            ))}
          </group>
        )}

        {id === 'universe' && (
          <group>
            <mesh>
              <sphereGeometry args={[0.5, 32, 32]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.text} emissive={SPATIAL_COLORS.neutralLight} emissiveIntensity={isActive ? 0.85 : 0.42} roughness={0.12} clearcoat={0.9} />
            </mesh>
            <mesh raycast={() => null}>
              <sphereGeometry args={[0.82, 32, 32]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.neutralLight} transparent opacity={0.24} roughness={0.08} depthWrite={false} />
            </mesh>
          </group>
        )}
      </group>

      {levels.length > 1 && (
        <group position={[0, -0.08, 0]}>
          {levels.slice(1).map((lvl) => {
            const selected = isActive && lvl.depthIndex === activeDepth;
            return (
              <mesh
                key={lvl.id}
                position={[0, 0.1, -lvl.depthIndex * 0.95]}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(id, lvl.depthIndex);
                }}
                onPointerOver={() => setPointer(true)}
                onPointerOut={() => setPointer(false)}
              >
                <sphereGeometry args={[selected ? 0.2 : 0.13, 20, 20]} />
                <meshPhysicalMaterial color={selected ? SPATIAL_COLORS.text : accent} emissive={accent} emissiveIntensity={selected ? 1.15 : 0.5} roughness={0.15} />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
}
