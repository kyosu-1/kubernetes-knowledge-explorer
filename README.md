# Kubernetes Knowledge Explorer

Kubernetes の主要リソース・コンポーネント・設計パターンを **「つながり」** から理解するためのインタラクティブなナレッジグラフ＆公式ドキュメント対訳リーダーです。

- 公開サイト: https://kyosu-1.github.io/kubernetes-knowledge-explorer/

## 主な機能

- **インタラクティブ・ナレッジグラフ（72 ノード / 9 カテゴリ / 130 関係）**
  - コア 60 ノード（Control Plane、Node & Runtime、Workloads、Networking、Storage & Config、Security & Access、Scheduling & Scaling、Extensibility & Ops）に加え、**CNCF エコシステム層 12 ノード（Helm / Kustomize / Argo CD / Metrics Server / Prometheus / OpenTelemetry / cert-manager / External Secrets / Kyverno・OPA / Cilium / Istio・Envoy / Karpenter）を ON/OFF トグルで重ねて表示**可能
  - ノードクリックで接続されている関連リソースと関係ラベル（所有・制御・参照・拡張など）をハイライト
  - 全体 / カテゴリ別 / 関連仕様 / 一覧の4モード切替、パン・ズーム、インクリメンタル検索（`/`）、学習済みチェック（`localStorage` 保存）
- **シナリオ・経路ツアー（7 ツアー）＆ トラブル逆引き（6 症状）**
  - `kubectl apply` から Pod 起動、外部リクエスト到達、PVC 動的プロビジョニング、無停止デプロイ、多層防御セキュリティ、GitOps・Secret同期・TLS自動化、HPA×Karpenter 2層オートスケールの7大経路をグラフ上でステップ解説
  - `Pending` / `CrashLoopBackOff・OOMKilled` / `Service疎通不可` / `Ingress 5xx` / `Terminating固着` / `403・Admission拒否` から確認ノードと切り分けコマンドを逆引き
- **実務向け詳細ガイド**
  - 日本語要点解説・実務でのつまずきポイント（Pitfalls）・迷いやすい比較表（8種類：Deployment vs StatefulSet vs DaemonSet、Gateway API vs Ingress、Helm vs Kustomize vs Argo CD、CEL vs Kyverno vs OPA 等）
  - Mermaid によるアーキテクチャ図・シーケンス図（19図解）
  - コピー可能な最小 YAML マニフェスト例・よく使う `kubectl` / CLI コマンド集
- **公式ドキュメント日英対訳リーダー（CC BY 4.0）**
  - `kubernetes/website` の英語原文（62件）および公式日本語訳（58件）をノードごとの静的 JSON としてオンデマンド読み込み（外部 CNCF エコシステム10項目は公式リンク＋独自ガイドを提供）
  - Markdown インライン整形、日英並置 / 日本語のみ / 英語のみ切替、目次ジャンプ、文書内検索、ブラウザ保存（`localStorage`）の段落メモ機能

## 開発・ビルド

```bash
pnpm install
pnpm dev
```

公式ドキュメント対訳データを最新の `kubernetes/website` から再取得する場合：

```bash
pnpm fetch-docs
```

本番ビルド：

```bash
pnpm build
```

## ライセンス・出典

- 本アプリのソースコード・独自解説・グラフ定義は MIT License です。
- `public/docs/` に収録されている公式ドキュメントテキストは [kubernetes/website](https://github.com/kubernetes/website)（[Kubernetes Documentation](https://kubernetes.io/docs/), Copyright © The Kubernetes Authors）に由来し、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ライセンスの下で利用しています（表示用に Hugo ショートコードの簡略化・セクション単位アラインメントを実施しています）。
- UI/学習体験の設計は [Identity Knowledge Explorer](https://hyudai28.github.io/identity-knowledge-explorer/) に着想を得ています。
