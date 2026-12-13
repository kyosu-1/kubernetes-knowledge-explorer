import { CATEGORIES, CATEGORY_MAP } from './categories';
import { CORE_NODES } from './nodes-core';
import { INFRA_NODES } from './nodes-infra';
import { ECOSYSTEM_NODES } from './nodes-ecosystem';
import { EDGES } from './edges';
import { COMPARISONS, GUIDED_FLOWS, TROUBLESHOOT_CASES } from './guides';
import { DEEP_INSIGHTS, DESIGN_PRINCIPLES, FAILURE_SCENARIOS } from './principles';
import type { K8sNode } from '../types';

export const NODES: K8sNode[] = [...CORE_NODES, ...INFRA_NODES, ...ECOSYSTEM_NODES];
export const CORE_NODE_COUNT = CORE_NODES.length + INFRA_NODES.length;
export const ECOSYSTEM_NODE_COUNT = ECOSYSTEM_NODES.length;

export const NODE_MAP: Record<string, K8sNode> = Object.fromEntries(
  NODES.map((n) => [n.id, n])
);

export {
  CATEGORIES,
  CATEGORY_MAP,
  EDGES,
  GUIDED_FLOWS,
  TROUBLESHOOT_CASES,
  COMPARISONS,
  DESIGN_PRINCIPLES,
  FAILURE_SCENARIOS,
  DEEP_INSIGHTS,
};
