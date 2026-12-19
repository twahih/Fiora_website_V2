/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type QualityTier = 'high' | 'balanced' | 'minimal';

export type ChaosDomain = 'strata' | 'iris';

export type ChaosGlyphKind =
  | 'formula'
  | 'matrix'
  | 'curve'
  | 'reticle'
  | 'flow'
  | 'heatmap';

export interface FragmentSpec {
  id: number;
  domain: ChaosDomain;
  glyphKind: ChaosGlyphKind;
  label: string;
  aspectRatio: number;
  sizeFactor: number;
  initialSpin: number;
  tierThreshold: QualityTier;
  chaosOffset: [number, number, number];
  orderRadius: number;
  orderAngle: number;
  orderY: number;
  phaseShift: number;
}

export interface ChaosPhaseState {
  cycleProgress: number; // 0..1 over 16s
  orderFactor: number; // 0 (chaos) .. 1 (ordered living system)
  stageLabel: 'fragmented' | 'converging' | 'ordered' | 'releasing';
  visibilityFloor: number;
}

export const CHAOS_CYCLE_SECONDS = 16;
export const MIN_HOME_SCREEN_HEIGHT_FRACTION = 0.068;

const STRATA_ARTIFACTS: Array<{ kind: ChaosGlyphKind; label: string; aspect: number }> = [
  { kind: 'formula', label: 'LCR = HQLA / ΣOut₃₀', aspect: 2.35 },
  { kind: 'curve', label: 'Δr +100 bps', aspect: 1.7 },
  { kind: 'matrix', label: '124.6%  −1.04σ', aspect: 1.55 },
  { kind: 'formula', label: 'Σ(Aᵢ − Lᵢ)·e⁻ʳᵗ', aspect: 2.2 },
  { kind: 'curve', label: 'CASH FLOW CORRIDOR', aspect: 1.95 },
  { kind: 'matrix', label: '0.84  3.12  −0.19', aspect: 1.5 },
  { kind: 'formula', label: 'σ² = ω + αε² + βσ²', aspect: 2.3 },
];

const IRIS_ARTIFACTS: Array<{ kind: ChaosGlyphKind; label: string; aspect: number }> = [
  { kind: 'reticle', label: '[PERSON · 0.94]', aspect: 1.35 },
  { kind: 'flow', label: 'v⃗ (x,y)  42/min', aspect: 1.8 },
  { kind: 'heatmap', label: 'DWELL 3.1m PEAK', aspect: 1.25 },
  { kind: 'reticle', label: 'RAW ✕ → VEC ✓', aspect: 1.65 },
  { kind: 'flow', label: 'ZONE A → DESK 4', aspect: 1.9 },
  { kind: 'heatmap', label: 'OCCUPANCY 74%', aspect: 1.3 },
  { kind: 'reticle', label: 'θ = 0.42 rad/s', aspect: 1.5 },
];

export function computeWorldSizeForScreenFraction(
  distanceToCamera: number,
  fovDeg = 44,
  screenHeightFraction = MIN_HOME_SCREEN_HEIGHT_FRACTION,
): number {
  const halfFovRad = ((fovDeg * 0.5) * Math.PI) / 180;
  const visibleHeight = 2 * Math.max(4, distanceToCamera) * Math.tan(halfFovRad);
  return visibleHeight * screenHeightFraction;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function evaluateChaosPhase(elapsedSec: number): ChaosPhaseState {
  const wrapped = ((elapsedSec % CHAOS_CYCLE_SECONDS) + CHAOS_CYCLE_SECONDS) % CHAOS_CYCLE_SECONDS;
  const u = wrapped / CHAOS_CYCLE_SECONDS;

  if (u < 0.25) {
    const gentleGather = smoothstep(0.0, 0.25, u) * 0.12;
    return {
      cycleProgress: u,
      orderFactor: gentleGather,
      stageLabel: 'fragmented',
      visibilityFloor: 0.5 + 0.18 * (u / 0.25),
    };
  }
  if (u < 0.55) {
    const conv = smoothstep(0.25, 0.55, u);
    return {
      cycleProgress: u,
      orderFactor: 0.12 + 0.88 * conv,
      stageLabel: 'converging',
      visibilityFloor: 0.68 + 0.27 * conv,
    };
  }
  if (u < 0.80) {
    return {
      cycleProgress: u,
      orderFactor: 1,
      stageLabel: 'ordered',
      visibilityFloor: 0.95,
    };
  }
  const rel = smoothstep(0.80, 1.0, u);
  return {
    cycleProgress: u,
    orderFactor: 1 - rel,
    stageLabel: 'releasing',
    visibilityFloor: 0.95 - 0.45 * rel,
  };
}

export function createFragmentSpecs(total = 24): FragmentSpec[] {
  const specs: FragmentSpec[] = [];
  for (let i = 0; i < total; i += 1) {
    const isStrata = i % 2 === 0;
    const idxInDomain = Math.floor(i / 2);
    const domain: ChaosDomain = isStrata ? 'strata' : 'iris';
    const bank = isStrata ? STRATA_ARTIFACTS : IRIS_ARTIFACTS;
    const chosen = bank[idxInDomain % bank.length];

    // Scattered chaotic cloud spanning wide 3D volume around both domains
    const sideSign = isStrata ? 1 : -1;
    const a1 = idxInDomain * 2.39996 + (isStrata ? 0.4 : 1.9);
    const radial = 4.2 + ((idxInDomain * 7) % 5) * 1.35;

    const chaosX = sideSign * (5.6 + Math.cos(a1) * radial * 0.85);
    const chaosY = Math.sin(a1 * 1.7) * 3.8 + (((i * 5) % 7) - 3) * 0.52;
    const chaosZ = Math.sin(a1 * 0.9) * 6.4 + 2.4;

    const ringBand = 3.9 + (idxInDomain % 3) * 1.15;
    const orderAngle = (i / total) * Math.PI * 2;
    const orderY = Math.sin(orderAngle * 2) * 0.95;

    const tierThreshold: QualityTier =
      i < 12 ? 'minimal' : i < 18 ? 'balanced' : 'high';

    specs.push({
      id: i,
      domain,
      glyphKind: chosen.kind,
      label: chosen.label,
      aspectRatio: chosen.aspect,
      sizeFactor: 0.86 + (i % 5) * 0.13,
      initialSpin: (((i * 37) % 100) / 100 - 0.5) * 1.1,
      tierThreshold,
      chaosOffset: [chaosX, chaosY, chaosZ],
      orderRadius: ringBand,
      orderAngle,
      orderY,
      phaseShift: i * 0.71,
    });
  }
  return specs;
}

export function isFragmentActiveForTier(
  threshold: QualityTier,
  activeTier: QualityTier,
): boolean {
  if (activeTier === 'high') return true;
  if (activeTier === 'balanced') return threshold !== 'high';
  return threshold === 'minimal';
}

export class AdaptiveQualityMonitor {
  private tier: QualityTier = 'high';
  private emaDelta = 1 / 60;
  private slowAccumSec = 0;
  private fastAccumSec = 0;

  public getTier(): QualityTier {
    return this.tier;
  }

  public sample(rawDeltaSec: number): QualityTier {
    const dt = Math.max(0.004, Math.min(0.12, rawDeltaSec));
    this.emaDelta = this.emaDelta * 0.9 + dt * 0.1;

    if (this.emaDelta > 0.042) {
      this.slowAccumSec += dt;
      this.fastAccumSec = 0;
      if (this.slowAccumSec > 1.5) {
        if (this.tier === 'high') this.tier = 'balanced';
        else if (this.tier === 'balanced') this.tier = 'minimal';
        this.slowAccumSec = 0;
      }
    } else if (this.emaDelta < 0.022) {
      this.fastAccumSec += dt;
      this.slowAccumSec = 0;
      if (this.fastAccumSec > 2.5) {
        if (this.tier === 'minimal') this.tier = 'balanced';
        else if (this.tier === 'balanced') this.tier = 'high';
        this.fastAccumSec = 0;
      }
    } else {
      this.slowAccumSec = Math.max(0, this.slowAccumSec - dt * 0.5);
      this.fastAccumSec = Math.max(0, this.fastAccumSec - dt * 0.5);
    }

    return this.tier;
  }
}
