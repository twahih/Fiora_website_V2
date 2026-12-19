/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ArrowRight, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BRAND_ASSETS } from '../config/content.ts';
import type { DestinationId } from '../config/destinations.ts';
import { SPATIAL_COLORS } from '../config/theme.ts';
import { searchSpatialCatalog } from './searchIndex.ts';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (id: DestinationId, depth: number) => void;
}

export function SearchModal({ isOpen, onClose, onSelect }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchSpatialCatalog(query, 8), [query]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setSelectedIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (results.length > 0 ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) =>
          results.length > 0 ? (i - 1 + results.length) % results.length : 0,
        );
      } else if (e.key === 'Enter' && results[selectedIndex]) {
        e.preventDefault();
        const picked = results[selectedIndex];
        onSelect(picked.id, picked.depth);
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, results, selectedIndex, onClose, onSelect]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search FIORA destinations and insights"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-24"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: SPATIAL_COLORS.panelSurface,
          borderColor: SPATIAL_COLORS.panelBorder,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <img
            src={BRAND_ASSETS.ringMark}
            alt=""
            referrerPolicy="no-referrer"
            className="h-4 w-4 shrink-0 object-contain"
          />
          <Search className="h-4 w-4 shrink-0 text-[#93A7C1]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Strata, Iris, Liquidity, Zones, Essays..."
            className="w-full bg-transparent text-sm text-[#EEF3F8] placeholder:text-[#93A7C1]/60 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="cursor-pointer rounded p-1 text-[#93A7C1] hover:text-[#EEF3F8]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="max-h-80 divide-y divide-white/10 overflow-y-auto">
          {results.length === 0 ? (
            <li className="px-4 py-8 text-center font-mono text-xs text-[#93A7C1]">
              No matching pages for &ldquo;{query}&rdquo;. Try &ldquo;strata&rdquo;,
              &ldquo;iris&rdquo;, &ldquo;liquidity&rdquo;, or &ldquo;observe&rdquo;.
            </li>
          ) : (
            results.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(item.id, item.depth);
                      onClose();
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3 text-left transition-colors ${
                      active ? 'bg-white/10' : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] tracking-[0.14em] text-[#93A7C1] uppercase">
                        {item.section} · {item.route}
                      </p>
                      <p className="mt-0.5 truncate font-display text-sm font-semibold text-[#EEF3F8]">
                        {item.title}
                      </p>
                      <p className="truncate text-xs text-[#CBD8E8]">{item.summary}</p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#93A7C1]" aria-hidden="true" />
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
