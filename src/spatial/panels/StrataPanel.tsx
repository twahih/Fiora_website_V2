/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Play } from 'lucide-react';
import { useState } from 'react';
import { BRAND_ASSETS, PRODUCTS, STRATA_CARD_DIVES } from '../config/content.ts';
import type { DestinationId } from '../config/destinations.ts';
import { DEPTH } from '../config/destinations.ts';
import { SPATIAL_COLORS } from '../config/theme.ts';
import { ProductTabsHeader } from './ProductTabsHeader.tsx';
import { StrataVisuals } from './StrataVisuals.tsx';

interface StrataPanelProps {
  depth: number;
  onSelectDepth: (depthIndex: number) => void;
  onNavigate: (id: DestinationId, depth?: number) => void;
  onOpenVideo?: (productId: 'strata' | 'iris') => void;
}

const DEPTH_TO_DIVE_KEY: Record<string, string> = {
  'core-model': 'strata-customers',
  'balance-sheet': 'strata-balance-sheet',
  liquidity: 'strata-liquidity',
  'risk-scenario-lab': 'strata-scenarios',
};

export function StrataPanel({
  depth,
  onSelectDepth,
  onNavigate,
  onOpenVideo,
}: StrataPanelProps) {
  const [perspective, setPerspective] = useState<'business' | 'technology'>('business');
  const product = PRODUCTS.find((p) => p.id === 'strata');
  const levels = DEPTH.strata;
  const activeLevel = levels[depth] ?? levels[0];

  if (!product) return null;

  const diveKey = DEPTH_TO_DIVE_KEY[activeLevel.id];
  const dive = diveKey ? STRATA_CARD_DIVES[diveKey] : null;

  return (
    <div className="space-y-5">
      <ProductTabsHeader
        productId="strata"
        eyebrow="FIORA Strata · Institutional Analytics"
        title={dive ? dive.whatYouSeeTitle : product.headline}
        accentHex={SPATIAL_COLORS.strata}
        depth={depth}
        videoSrc={product.videoSrc}
        posterSrc={product.posterSrc}
        onSelectDepth={onSelectDepth}
        onNavigate={onNavigate}
        onOpenVideo={onOpenVideo}
      />

      {!dive ? (
        <div className="space-y-5">
          <button
            type="button"
            onClick={() => onOpenVideo?.('strata')}
            className="group relative block w-full cursor-pointer overflow-hidden rounded-lg border border-white/15 bg-[#070D17] text-left focus-visible:outline-2 focus-visible:outline-[#EEF3F8]"
          >
            <img
              src={product.posterSrc}
              alt="FIORA Strata — Institutional Balance Sheet & Liquidity Simulation"
              referrerPolicy="no-referrer"
              className="aspect-[16/7] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
            <span className="inline-flex items-center gap-1.5 border-t border-white/10 bg-[#0A111E] px-3 py-1.5 font-mono text-[11px] text-[#E59A38]">
              <img
                src={BRAND_ASSETS.strataMark}
                alt=""
                referrerPolicy="no-referrer"
                className="h-3.5 w-3.5 object-contain"
              />
              <Play className="h-3 w-3" aria-hidden="true" />
              <span>Watch FIORA Strata walkthrough</span>
            </span>
          </button>

          <p className="text-sm leading-relaxed text-[#CBD8E8]">
            {product.summary}
          </p>

          <div className="flex items-center gap-2 border-y border-white/10 py-2.5">
            <span className="font-mono text-xs text-[#93A7C1]">Perspective:</span>
            {(['business', 'technology'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPerspective(mode)}
                className={`cursor-pointer rounded-md px-3 py-1 font-mono text-xs capitalize transition-colors ${
                  perspective === mode
                    ? 'bg-[#E59A38] font-semibold text-[#1A1004]'
                    : 'text-[#CBD8E8] hover:bg-white/5'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {perspective === 'business' ? (
            <div className="space-y-3 text-sm text-[#CBD8E8]">
              <p className="leading-relaxed">
                {product.businessPerspective.problemAddressed}
              </p>
              <ul className="space-y-1.5 border-t border-white/10 pt-3 text-xs text-[#93A7C1]">
                {product.businessPerspective.questionsAnswered.map((q) => (
                  <li key={q}>· {q}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="space-y-3 text-sm text-[#CBD8E8]">
              <p className="leading-relaxed">
                {product.technologyPerspective.processingSummary}
              </p>
              <ul className="space-y-1.5 border-t border-white/10 pt-3 text-xs text-[#93A7C1]">
                {product.technologyPerspective.modellingApproaches.map((m) => (
                  <li key={m}>· {m}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="font-mono text-xs text-[#E59A38]">
            {product.centralProposition}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#EEF3F8]">
              {dive.problemHeadline}
            </p>
            <p className="text-sm leading-relaxed text-[#CBD8E8]">
              {dive.howFioraSolves}
            </p>
            <p className="font-mono text-xs text-[#93A7C1]">
              {dive.techArchitectureNote}
            </p>
          </div>

          <StrataVisuals depthId={activeLevel.id} />
        </div>
      )}
    </div>
  );
}
