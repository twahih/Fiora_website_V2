/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ANALYTICAL_DIMENSIONS,
  INSIGHT_ARTICLES,
  IRIS_CARD_DIVES,
  PRODUCTS,
  STRATA_CARD_DIVES,
} from '../config/content.ts';
import type { DestinationId } from '../config/destinations.ts';
import { DEPTH, RING } from '../config/destinations.ts';

export interface SearchCatalogItem {
  key: string;
  id: DestinationId;
  depth: number;
  route: string;
  section: string;
  title: string;
  summary: string;
  keywords: string;
}

export function buildSearchCatalog(): SearchCatalogItem[] {
  const items: SearchCatalogItem[] = [];

  for (const ringItem of RING) {
    const levels = DEPTH[ringItem.id] ?? [];
    for (const lvl of levels) {
      items.push({
        key: `${ringItem.id}:${lvl.depthIndex}`,
        id: ringItem.id,
        depth: lvl.depthIndex,
        route: lvl.route,
        section: ringItem.label,
        title: lvl.label,
        summary: `Open ${ringItem.label} (${lvl.route})`,
        keywords: `${ringItem.id} ${ringItem.label} ${lvl.id} ${lvl.label}`,
      });
    }
  }

  for (const product of PRODUCTS) {
    const destId = product.id as DestinationId;
    items.push({
      key: `product:${product.id}`,
      id: destId,
      depth: 0,
      route: `#/${product.id}`,
      section: product.fullName,
      title: product.headline,
      summary: product.centralProposition,
      keywords: `${product.domain} ${product.summary} ${product.audiences.join(' ')}`,
    });
  }

  for (const [idx, dim] of ANALYTICAL_DIMENSIONS.entries()) {
    items.push({
      key: `dim:${dim.id}`,
      id: 'approach',
      depth: idx + 1,
      route: `#/approach/${dim.id}`,
      section: 'Approach',
      title: `${dim.index} ${dim.title}`,
      summary: dim.summary,
      keywords: `${dim.strataNote} ${dim.irisNote}`,
    });
  }

  for (const [idx, article] of INSIGHT_ARTICLES.entries()) {
    items.push({
      key: `insight:${article.id}`,
      id: 'insights',
      depth: idx + 1,
      route: `#/insights/${article.id}`,
      section: `Insight · ${article.category}`,
      title: article.title,
      summary: article.summary,
      keywords: article.keyTakeaways.join(' '),
    });
  }

  const strataDiveEntries = Object.values(STRATA_CARD_DIVES);
  strataDiveEntries.forEach((d, idx) => {
    items.push({
      key: `strata-dive:${d.pillarId}`,
      id: 'strata',
      depth: idx + 1,
      route: DEPTH.strata[idx + 1]?.route ?? '#/strata',
      section: 'FIORA Strata',
      title: d.whatYouSeeTitle,
      summary: d.howFioraSolves,
      keywords: `${d.problemHeadline} ${d.techArchitectureNote}`,
    });
  });

  const irisDiveEntries = Object.values(IRIS_CARD_DIVES);
  irisDiveEntries.forEach((d, idx) => {
    items.push({
      key: `iris-dive:${d.pillarId}`,
      id: 'iris',
      depth: idx + 1,
      route: DEPTH.iris[idx + 1]?.route ?? '#/iris',
      section: 'FIORA Iris',
      title: d.whatYouSeeTitle,
      summary: d.howFioraSolves,
      keywords: `${d.problemHeadline} ${d.techArchitectureNote} zero footage no video stored`,
    });
  });

  return items;
}

const CATALOG = buildSearchCatalog();

export function searchSpatialCatalog(rawQuery: string, limit = 10): SearchCatalogItem[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return CATALOG.slice(0, 7);
  }

  const terms = q.split(/\s+/).filter(Boolean);
  const scored: Array<{ item: SearchCatalogItem; score: number }> = [];
  const seenKeys = new Set<string>();

  for (const item of CATALOG) {
    const dedup = `${item.id}:${item.depth}`;
    const haystack = `${item.title} ${item.section} ${item.summary} ${item.keywords}`.toLowerCase();
    const matchesAll = terms.every((term) => haystack.includes(term));
    if (!matchesAll) continue;

    let score = 0;
    if (item.title.toLowerCase().includes(q)) score += 10;
    if (item.section.toLowerCase().includes(q)) score += 5;
    if (item.summary.toLowerCase().includes(q)) score += 3;
    if (!seenKeys.has(dedup)) {
      seenKeys.add(dedup);
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.item);
}
