import type { CategoryMeta } from '../types';

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'control-plane',
    name: 'Control Plane',
    jaName: 'コントロールプレーン',
    color: '#254a8a',
    tint: '#e7eef9',
    description: 'クラスタの状態管理・API受付・スケジューリング・調整ループを担う中枢コンポーネント群',
    box: { x: 40, y: 40, w: 460, h: 320 },
  },
  {
    id: 'workloads',
    name: 'Workloads',
    jaName: 'ワークロード',
    color: '#2d6a4f',
    tint: '#e4f2eb',
    description: 'Podの実行単位と、レプリカ維持・ローリング更新・ステートフル実行・バッチ・Sidecar/Debug',
    box: { x: 540, y: 40, w: 660, h: 380 },
  },
  {
    id: 'scheduling',
    name: 'Scheduling & Scaling',
    jaName: '配置・スケーリング',
    color: '#9c4a1a',
    tint: '#faece3',
    description: 'ラベル選択、ノード配置制約、Quota・優先度、水平/垂直・ノード自動スケーリングと可用性保護',
    box: { x: 1240, y: 40, w: 660, h: 380 },
  },
  {
    id: 'node-runtime',
    name: 'Node & Runtime',
    jaName: 'ノード・ランタイム',
    color: '#4c4f69',
    tint: '#ececf2',
    description: 'コンテナを実際に動かすワーカーノードとエージェント・ランタイム・Linux基盤',
    box: { x: 40, y: 430, w: 460, h: 310 },
  },
  {
    id: 'networking',
    name: 'Networking',
    jaName: 'ネットワーキング',
    color: '#1b6b7a',
    tint: '#e2f2f5',
    description: 'Pod間通信・Serviceディスカバリ・L7ルーティング（Ingress / Gateway API）・名前解決・通信制御',
    box: { x: 540, y: 450, w: 660, h: 300 },
  },
  {
    id: 'storage-config',
    name: 'Storage & Config',
    jaName: 'ストレージ・設定',
    color: '#7c5815',
    tint: '#f7f0df',
    description: '永続ボリュームの抽象化（PV/PVC/CSI/Snapshot）と、設定値・機密情報のコンテナ注入',
    box: { x: 1240, y: 450, w: 460, h: 376 },
  },
  {
    id: 'security',
    name: 'Security & Access',
    jaName: 'セキュリティ・認可',
    color: '#8c2f39',
    tint: '#f8e6e8',
    description: '名前空間分離、認証・RBAC認可、Admission/CELポリシー、Podセキュリティ、監査ログとPKI',
    box: { x: 40, y: 780, w: 660, h: 310 },
  },
  {
    id: 'extensibility',
    name: 'Extensibility & Ops',
    jaName: '拡張・運用パターン',
    color: '#5c3c8a',
    tint: '#efe9f8',
    description: 'CRDとOperatorによるAPI拡張、所有者参照のGC、宣言的運用ワークフロー',
    box: { x: 740, y: 780, w: 460, h: 310 },
  },
  {
    id: 'ecosystem',
    name: 'CNCF Ecosystem',
    jaName: 'エコシステム・周辺デファクト',
    color: '#0f766e',
    tint: '#e2f5f2',
    description: 'GitOps・パッケージ管理・可観測性・証明書/Secret連携・eBPF CNI・ノードオートスケール等の定番拡張群',
    box: { x: 1240, y: 856, w: 660, h: 390 },
  },
];

export const CATEGORY_MAP = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
) as Record<CategoryMeta['id'], CategoryMeta>;
