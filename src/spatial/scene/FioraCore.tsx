/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { SPATIAL_COLORS } from '../config/theme.ts';

interface FioraCoreProps {
  reducedMotion: boolean;
  isActive: boolean;
  onSelect: () => void;
}

function setPointer(on: boolean): void {
  if (typeof document !== 'undefined') document.body.style.cursor = on ? 'pointer' : 'auto';
}

export function FioraCore({ reducedMotion, isActive, onSelect }: FioraCoreProps) {
  const groupRef = useRef<THREE.Group>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const crownRingRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);

  const haloTexture = useMemo(() => {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const half = size / 2;
      const grad = ctx.createRadialGradient(half, half, 6, half, half, half);
      grad.addColorStop(0, 'rgba(238, 243, 248, 0.78)');
      grad.addColorStop(0.28, 'rgba(13, 211, 188, 0.3)');
      grad.addColorStop(0.62, 'rgba(229, 154, 56, 0.09)');
      grad.addColorStop(1, 'rgba(7, 13, 23, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);

  const labelTexture = useMemo(() => {
    const w = 256;
    const h = 64;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = isActive ? 'rgba(10, 17, 30, 0.96)' : 'rgba(10, 17, 30, 0.85)';
      ctx.strokeStyle = isActive ? SPATIAL_COLORS.iris : 'rgba(238, 243, 248, 0.25)';
      ctx.lineWidth = isActive ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(24, 8, w - 48, h - 16, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isActive ? SPATIAL_COLORS.text : SPATIAL_COLORS.neutralLight;
      ctx.font = '600 22px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FIORA CORE', w / 2, h / 2 + 1);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, [isActive]);

  useEffect(() => {
    return () => {
      haloTexture.dispose();
      labelTexture.dispose();
    };
  }, [haloTexture, labelTexture]);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    const breath = (isActive ? 1.08 : 1.0) + Math.sin(t * 1.15) * 0.05;

    if (haloRef.current) haloRef.current.scale.setScalar(breath);
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z += delta * 0.22;
      innerRingRef.current.rotation.x = Math.sin(t * 0.35) * 0.18 + Math.PI / 3;
    }
    if (outerRingRef.current) outerRingRef.current.rotation.y -= delta * 0.14;
    if (crownRingRef.current) {
      crownRingRef.current.rotation.x += delta * 0.16;
      crownRingRef.current.rotation.y += delta * 0.18;
    }
  });

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onSelect();
  };

  return (
    <group ref={groupRef} position={[0, 0.25, 0]}>
      {/* Clickable central radiant FIORA star pearl */}
      <mesh
        onClick={handleClick}
        onPointerOver={() => setPointer(true)}
        onPointerOut={() => setPointer(false)}
      >
        <sphereGeometry args={[isActive ? 1.2 : 1.1, 48, 48]} />
        <meshPhysicalMaterial
          color={SPATIAL_COLORS.text}
          emissive={SPATIAL_COLORS.neutralLight}
          emissiveIntensity={isActive ? 0.95 : 0.72}
          roughness={0.12}
          clearcoat={1}
        />
      </mesh>

      {/* Glassy atmosphere shell (also clickable for easy selection) */}
      <mesh
        onClick={handleClick}
        onPointerOver={() => setPointer(true)}
        onPointerOut={() => setPointer(false)}
      >
        <sphereGeometry args={[1.68, 48, 48]} />
        <meshPhysicalMaterial
          color={SPATIAL_COLORS.iris}
          transparent
          opacity={isActive ? 0.22 : 0.15}
          roughness={0.08}
          clearcoat={1}
          depthWrite={false}
        />
      </mesh>

      <sprite
        position={[0, 2.55, 0]}
        scale={[2.65, 0.66, 1]}
        onClick={handleClick}
        onPointerOver={() => setPointer(true)}
        onPointerOut={() => setPointer(false)}
      >
        <spriteMaterial map={labelTexture} transparent depthWrite={false} />
      </sprite>

      <mesh ref={crownRingRef} rotation={[0.45, 0.3, 0]} raycast={() => null}>
        <torusGeometry args={[2.1, 0.036, 24, 96]} />
        <meshBasicMaterial color={SPATIAL_COLORS.iris} transparent opacity={isActive ? 0.65 : 0.44} />
      </mesh>

      <mesh ref={innerRingRef} rotation={[Math.PI / 3, 0.2, 0]} raycast={() => null}>
        <torusGeometry args={[2.65, 0.032, 24, 96]} />
        <meshBasicMaterial color={SPATIAL_COLORS.neutralLight} transparent opacity={isActive ? 0.6 : 0.45} />
      </mesh>

      <mesh ref={outerRingRef} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[3.55, 0.03, 24, 96]} />
        <meshBasicMaterial color={SPATIAL_COLORS.strata} transparent opacity={isActive ? 0.46 : 0.32} />
      </mesh>

      <mesh
        ref={haloRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.4, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[13.5, 13.5]} />
        <meshBasicMaterial
          map={haloTexture}
          transparent
          opacity={isActive ? 0.92 : 0.78}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <pointLight
        color={SPATIAL_COLORS.neutralLight}
        intensity={isActive ? 28 : 22}
        distance={44}
        decay={1.45}
      />
    </group>
  );
}
