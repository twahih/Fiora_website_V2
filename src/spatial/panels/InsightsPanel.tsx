/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { INSIGHT_ARTICLES } from '../config/content.ts';
import type { DestinationId } from '../config/destinations.ts';
import { SPATIAL_COLORS } from '../config/theme.ts';

interface InsightsPanelProps {
  depth: number;
  onSelectDepth: (depthIndex: number) => void;
  onNavigate: (id: DestinationId, depth?: number) => void;
}

export function InsightsPanel({
  depth,
  onSelectDepth,
  onNavigate,
}: InsightsPanelProps) {
  const article = depth > 0 ? INSIGHT_ARTICLES[depth - 1] ?? null : null;

  if (!article) {
    return (
      <div className="space-y-5">
        <header className="space-y-2">
          <p className="font-mono text-xs tracking-[0.16em] text-[#93A7C1] uppercase">
            Insights · Working Notes
          </p>
          <h1 className="font-display text-2xl font-semibold text-[#EEF3F8]">
            Essays on systems, institutions, and spaces.
          </h1>
          <p className="text-sm text-[#93A7C1]">
            Why reports describe what already settled, and how connected models close the loop.
          </p>
        </header>

        <div className="divide-y divide-white/10 border-t border-white/10">
          {INSIGHT_ARTICLES.map((item, idx) => (
            <div key={item.id} className="py-4 first:pt-4 last:pb-0">
              <div className="flex items-center gap-2 font-mono text-[11px] text-[#93A7C1]">
                <span>{item.category}</span>
                <span aria-hidden="true">·</span>
                <span>{item.readTime}</span>
              </div>
              <h2 className="mt-1 font-display text-base font-semibold text-[#EEF3F8]">
                {item.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#CBD8E8]">
                {item.summary}
              </p>
              <button
                type="button"
                onClick={() => onSelectDepth(idx + 1)}
                className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs text-[#EEF3F8] hover:opacity-80"
              >
                <span>Read essay</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const productColor =
    article.relatedProduct === 'strata'
      ? SPATIAL_COLORS.strata
      : article.relatedProduct === 'iris'
        ? SPATIAL_COLORS.iris
        : SPATIAL_COLORS.neutralLight;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <button
          type="button"
          onClick={() => onSelectDepth(0)}
          className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs text-[#93A7C1] hover:text-[#EEF3F8]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>All Insights</span>
        </button>

        <div className="flex items-center gap-2 font-mono text-xs" style={{ color: productColor }}>
          <span>{article.category}</span>
          <span aria-hidden="true">·</span>
          <span>{article.readTime}</span>
        </div>

        <h1 className="font-display text-2xl font-semibold text-[#EEF3F8]">
          {article.title}
        </h1>
        <p className="text-sm leading-relaxed text-[#CBD8E8]">{article.summary}</p>
      </header>

      <div className="space-y-4 border-t border-white/10 pt-4">
        {article.sections.map((sec) => (
          <section key={sec.heading} className="space-y-1">
            <h2 className="font-display text-sm font-semibold text-[#EEF3F8]">
              {sec.heading}
            </h2>
            <p className="text-xs leading-relaxed text-[#CBD8E8]">{sec.body}</p>
          </section>
        ))}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <button
          type="button"
          onClick={() =>
            onNavigate(
              article.relatedProduct === 'strata'
                ? 'strata'
                : article.relatedProduct === 'iris'
                  ? 'iris'
                  : 'approach',
              0,
            )
          }
          className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs text-[#EEF3F8] hover:opacity-80"
          style={{ color: productColor }}
        >
          <span>
            Explore{' '}
            {article.relatedProduct === 'strata'
              ? 'FIORA Strata'
              : article.relatedProduct === 'iris'
                ? 'FIORA Iris'
                : 'Five Dimensions'}
          </span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('contact', 0)}
          className="cursor-pointer rounded-md border border-white/15 px-3 py-1.5 text-xs font-medium text-[#EEF3F8] hover:border-white/35"
        >
          Talk to FIORA
        </button>
      </footer>
    </div>
  );
}
