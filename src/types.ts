export type CategoryId =
  | 'control-plane'
  | 'node-runtime'
  | 'workloads'
  | 'networking'
  | 'storage-config'
  | 'security'
  | 'scheduling'
  | 'extensibility'
  | 'ecosystem';

export type EdgeKind = 'foundation' | 'related';

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  jaName: string;
  color: string;
  tint: string;
  description: string;
  box: { x: number; y: number; w: number; h: number };
}

export interface KubectlExample {
  cmd: string;
  desc: string;
}

export interface ComparisonTable {
  id: string;
  title: string;
  nodeIds: string[];
  headers: string[];
  rows: string[][];
}

export interface FlowStep {
  nodeId: string;
  title: string;
  note: string;
}

export interface GuidedFlow {
  id: string;
  title: string;
  subtitle: string;
  steps: FlowStep[];
}

export interface TroubleshootCase {
  id: string;
  symptom: string;
  summary: string;
  nodeIds: string[];
  checklist: string[];
  commands: KubectlExample[];
}

export interface K8sNode {
  id: string;
  name: string;
  subtitle: string;
  category: CategoryId;
  apiGroup: string;
  kindTag: string;
  summary: string[];
  explanation: string;
  pitfalls?: string[];
  yaml?: {
    title: string;
    code: string;
  };
  kubectl?: KubectlExample[];
  diagram?: {
    title: string;
    mermaid: string;
  };
  docs: {
    /** Path under kubernetes/website content/en/docs/ without extension */
    docSlug: string;
    enUrl: string;
    jaUrl?: string;
    externalSource?: string;
  };
  x: number;
  y: number;
}

export interface K8sEdge {
  from: string;
  to: string;
  kind: EdgeKind;
  label: string;
}

export interface BilingualBlock {
  id: string;
  type: 'heading' | 'paragraph' | 'code' | 'list';
  level?: number;
  en: string;
  ja?: string;
}

export interface BundledDocData {
  id: string;
  titleEn: string;
  titleJa?: string;
  enUrl: string;
  jaUrl?: string;
  sourceRepo: string;
  sourceCommit?: string;
  enPath?: string;
  jaPath?: string;
  hasEn: boolean;
  hasJa: boolean;
  license: string;
  attribution: string;
  notes: string;
  fetchedAt: string;
  blocks: BilingualBlock[];
}

export interface CoverageEntry {
  id: string;
  name: string;
  category: CategoryId;
  hasEn: boolean;
  hasJa: boolean;
  blockCount: number;
  enUrl: string;
  jaUrl?: string;
  notes: string;
}

export interface CoverageSummary {
  generatedAt: string;
  sourceCommit?: string;
  totalNodes: number;
  enCount: number;
  jaCount: number;
  entries: CoverageEntry[];
}
