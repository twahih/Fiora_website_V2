/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { DestinationId } from '../config/destinations.ts';
import { SPATIAL_COLORS, SPATIAL_TIMINGS } from '../config/theme.ts';
import { getDestinationAccentHex } from '../scene/ringLayout.ts';
import type { NavigationState } from '../state/navController.ts';

interface PanelStageProps {
  navState: NavigationState;
  renderContent: (id: DestinationId, depth: number) => ReactNode;
}

export function PanelStage({ navState, renderContent }: PanelStageProps) {
  const [displayed, setDisplayed] = useState<{ id: DestinationId; depth: number }>({
    id: navState.id,
    depth: navState.depth,
  });
  const [phase, setPhase] = useState<'visible' | 'fading-out'>('visible');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (displayed.id === navState.id && displayed.depth === navState.depth) {
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (reducedMotion) {
      setDisplayed({ id: navState.id, depth: navState.depth });
      setPhase('visible');
      return;
    }

    setPhase('fading-out');
    timerRef.current = window.setTimeout(() => {
      setDisplayed({ id: navState.id, depth: navState.depth });
      setPhase('visible');
      timerRef.current = null;
    }, SPATIAL_TIMINGS.crossfadeOutMs);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [navState.id, navState.depth, displayed.id, displayed.depth]);

  const isVisible = phase === 'visible';
  const accentHex = getDestinationAccentHex(displayed.id);

  return (
    <main
      id="main-content"
      className="pointer-events-none fixed inset-0 z-20 flex items-center justify-end pr-2.5 pl-2.5 pt-16 pb-16 sm:pr-4 md:pr-5"
    >
      <article
        data-spatial-panel="true"
        data-spatial-scroll="true"
        aria-live="polite"
        className="pointer-events-auto ml-auto max-h-[calc(100vh-8.5rem)] w-full max-w-[330px] overflow-y-auto rounded-xl border p-4 shadow-2xl sm:max-w-[350px] md:p-5 lg:max-w-[374px]"
        style={{
          backgroundColor: SPATIAL_COLORS.panelSurface,
          borderColor: SPATIAL_COLORS.panelBorder,
          boxShadow: `inset 0 2px 0 ${accentHex}, 0 24px 60px rgba(3, 8, 16, 0.72), 0 0 28px ${accentHex}14`,
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translateY(0px)' : 'translateY(6px)',
          transition: isVisible
            ? `opacity ${SPATIAL_TIMINGS.crossfadeInMs}ms ease-out, transform ${SPATIAL_TIMINGS.crossfadeInMs}ms ease-out`
            : `opacity ${SPATIAL_TIMINGS.crossfadeOutMs}ms ease-in, transform ${SPATIAL_TIMINGS.crossfadeOutMs}ms ease-in`,
        }}
      >
        {renderContent(displayed.id, displayed.depth)}
      </article>
    </main>
  );
}
