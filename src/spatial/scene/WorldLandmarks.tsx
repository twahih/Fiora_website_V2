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
    grad.addColorStop(0, `rgba(${rgb}, 0.55)`);
    grad.addColorStop(0.45, `rgba(${rgb}, 0.18)`);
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
      groupRef.current.rotation.y += dt * (isActive ? 0.34 : 0.15);
      groupRef.current.position.y = 0.65 + Math.sin(t * 1.1 + id.length) * 0.1;
    }
    if (pulseRef.current && id === 'contact') pulseRef.current.scale.setScalar(1 + Math.sin(t * 2.1) * 0.08);
  });

  const enterZero = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onSelect(id, 0);
  };

  return (
    <group>
      {/* Soft luminous celestial base aura + orbital ripple (zero boxy pedestals) */}
      <mesh position={[0, -0.45, 0]} rotation={[-Math.PI / 2, 0, 0]} onClick={enterZero}>
        <planeGeometry args={[4.4, 4.4]} />
        <meshBasicMaterial
          map={auraTexture}
          transparent
          opacity={isActive ? 0.9 : 0.48}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <mesh position={[0, -0.38, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.55, 0.022, 16, 64]} />
        <meshBasicMaterial
          color={isActive ? accent : SPATIAL_COLORS.neutral}
          transparent
          opacity={isActive ? 0.62 : 0.22}
        />
      </mesh>

      <group
        ref={groupRef}
        position={[0, 0.65, 0]}
        onClick={enterZero}
        onPointerOver={() => setPointer(true)}
        onPointerOut={() => setPointer(false)}
      >
        <mesh>
          <sphereGeometry args={[1.25, 16, 16]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        {id === 'strata' && (
          <group>
            <mesh>
              <sphereGeometry args={[0.42, 32, 32]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.text} emissive={SPATIAL_COLORS.strata} emissiveIntensity={isActive ? 0.85 : 0.4} roughness={0.18} clearcoat={0.7} />
            </mesh>
            {[0, 1, 2].map((tier) => (
              <mesh key={tier} position={[0, (tier - 1) * 0.34, 0]} rotation={[Math.PI / 2 - 0.18, 0, 0]}>
                <torusGeometry args={[1.15 - tier * 0.2, 0.065, 24, 64]} />
                <meshPhysicalMaterial color={SPATIAL_COLORS.strata} emissive={SPATIAL_COLORS.strata} emissiveIntensity={isActive ? 0.55 + tier * 0.1 : 0.22} roughness={0.2} transparent opacity={0.86} />
              </mesh>
            ))}
          </group>
        )}

        {id === 'iris' && (
          <group>
            <mesh>
              <sphereGeometry args={[0.38, 32, 32]} />
              <meshPhysicalMaterial color="#051318" emissive={SPATIAL_COLORS.iris} emissiveIntensity={isActive ? 0.55 : 0.25} roughness={0.08} clearcoat={1} />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.62, 32, 32]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.iris} transparent opacity={0.24} roughness={0.1} depthWrite={false} />
            </mesh>
            <mesh rotation={[0.18, 0, 0]}>
              <torusGeometry args={[0.92, 0.075, 24, 64]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.iris} emissive={SPATIAL_COLORS.iris} emissiveIntensity={isActive ? 0.85 : 0.38} roughness={0.15} />
            </mesh>
            <mesh rotation={[-0.32, Math.PI / 3, 0]}>
              <torusGeometry args={[1.22, 0.032, 20, 64]} />
              <meshBasicMaterial color={SPATIAL_COLORS.text} transparent opacity={isActive ? 0.72 : 0.32} />
            </mesh>
          </group>
        )}

        {id === 'approach' && (
          <group position={[0, -0.35, 0]}>
            {[0, 1, 2, 3, 4].map((step) => {
              const a = step * 0.85;
              const r = 0.72 - step * 0.08;
              return (
                <mesh key={step} position={[Math.cos(a) * r, step * 0.28, Math.sin(a) * r]}>
                  <sphereGeometry args={[0.17 + step * 0.022, 24, 24]} />
                  <meshPhysicalMaterial color={SPATIAL_COLORS.text} emissive={SPATIAL_COLORS.neutralLight} emissiveIntensity={isActive ? 0.5 + step * 0.1 : 0.22} roughness={0.15} clearcoat={0.8} />
                </mesh>
              );
            })}
          </group>
        )}

        {id === 'insights' && (
          <group>
            <mesh>
              <sphereGeometry args={[0.3, 28, 28]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.text} emissive={SPATIAL_COLORS.neutralLight} emissiveIntensity={0.65} roughness={0.15} />
            </mesh>
            {[0, 1, 2].map((idx) => {
              const a = (idx / 3) * Math.PI * 2;
              return (
                <mesh key={idx} position={[Math.cos(a) * 0.78, Math.sin(a) * 0.2, Math.sin(a) * 0.78]}>
                  <sphereGeometry args={[0.21, 24, 24]} />
                  <meshPhysicalMaterial color="#D8E5F5" emissive={SPATIAL_COLORS.neutralLight} emissiveIntensity={isActive ? 0.55 : 0.22} roughness={0.12} clearcoat={0.9} />
                </mesh>
              );
            })}
          </group>
        )}

        {id === 'about' && (
          <group>
            <mesh>
              <sphereGeometry args={[0.34, 28, 28]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.text} emissive={SPATIAL_COLORS.iris} emissiveIntensity={isActive ? 0.7 : 0.3} roughness={0.14} />
            </mesh>
            {[0, 1, 2, 3].map((q) => {
              const a = (q / 4) * Math.PI * 2;
              return (
                <mesh key={q} position={[Math.cos(a) * 0.75, (q % 2 === 0 ? 1 : -1) * 0.22, Math.sin(a) * 0.75]}>
                  <sphereGeometry args={[0.2, 24, 24]} />
                  <meshPhysicalMaterial color={q === 0 ? SPATIAL_COLORS.strata : SPATIAL_COLORS.neutralLight} emissive={q === 1 ? SPATIAL_COLORS.iris : SPATIAL_COLORS.neutral} emissiveIntensity={isActive ? 0.55 : 0.24} roughness={0.18} />
                </mesh>
              );
            })}
          </group>
        )}

        {id === 'contact' && (
          <group ref={pulseRef}>
            <mesh>
              <sphereGeometry args={[0.36, 28, 28]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.text} emissive={SPATIAL_COLORS.iris} emissiveIntensity={isActive ? 0.85 : 0.4} roughness={0.12} />
            </mesh>
            {[0.68, 1.0, 1.32].map((rad, idx) => (
              <mesh key={rad} rotation={[Math.PI / 2, 0, 0]} position={[0, idx * 0.12, 0]}>
                <torusGeometry args={[rad, 0.028, 16, 56]} />
                <meshBasicMaterial color={SPATIAL_COLORS.iris} transparent opacity={(isActive ? 0.75 : 0.38) - idx * 0.15} />
              </mesh>
            ))}
          </group>
        )}

        {id === 'universe' && (
          <group>
            <mesh>
              <sphereGeometry args={[0.48, 32, 32]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.text} emissive={SPATIAL_COLORS.neutralLight} emissiveIntensity={isActive ? 0.8 : 0.4} roughness={0.12} clearcoat={0.9} />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.78, 32, 32]} />
              <meshPhysicalMaterial color={SPATIAL_COLORS.neutralLight} transparent opacity={0.22} roughness={0.08} depthWrite={false} />
            </mesh>
            <mesh rotation={[Math.PI / 2.4, 0.25, 0]}>
              <torusGeometry args={[1.08, 0.028, 20, 64]} />
              <meshBasicMaterial color={SPATIAL_COLORS.iris} transparent opacity={0.62} />
            </mesh>
          </group>
        )}
      </group>

      {/* Smooth glowing depth pearls leading into each district */}
      {levels.length > 1 && (
        <group position={[0, -0.08, 0]}>
          {levels.slice(1).map((lvl) => {
            const selected = isActive && lvl.depthIndex === activeDepth;
            return (
              <mesh
                key={lvl.id}
                position={[0, 0.1, -lvl.depthIndex * 0.92]}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(id, lvl.depthIndex);
                }}
                onPointerOver={() => setPointer(true)}
                onPointerOut={() => setPointer(false)}
              >
                <sphereGeometry args={[selected ? 0.19 : 0.12, 20, 20]} />
                <meshPhysicalMaterial color={selected ? SPATIAL_COLORS.text : accent} emissive={accent} emissiveIntensity={selected ? 1.1 : 0.45} roughness={0.15} />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
}
