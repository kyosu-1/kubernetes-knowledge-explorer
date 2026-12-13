# Kubernetes Knowledge Explorer

Kubernetes の主要リソース・コンポーネント・設計パターンを **「つながり」** から理解するためのインタラクティブなナレッジグラフ＆公式ドキュメント対訳リーダーです。

- 公開サイト: https://kyosu-1.github.io/kubernetes-knowledge-explorer/

## 主な機能

- **インタラクティブ・ナレッジグラフ（52 ノード / 8 カテゴリ / 80+ 関係）**
  - Control Plane、Node & Runtime、Workloads、Networking、Storage & Config、Security & Access、Scheduling & Scaling、Extensibility & Ops を俯瞰
  - ノードクリックで接続されている関連リソースと関係ラベル（所有・制御・参照・拡張など）をハイライト
  - 全体 / カテゴリ別 / 関連仕様 / 一覧の4モード切替、パン・ズーム、インクリメンタル検索
- **実務向け詳細ガイド**
  - 日本語要点解説・実務でのつまずきポイント（Pitfalls）
  - Mermaid によるアーキテクチャ図・シーケンス図
  - コピー可能な最小 YAML マニフェスト例・よく使う `kubectl` コマンド集
- **公式ドキュメント日英対訳リーダー（CC BY 4.0）**
  - `kubernetes/website` の英語原文および公式日本語訳をノードごとの静的 JSON としてオンデマンド読み込み
  - 日英並置 / 日本語のみ / 英語のみ切替、目次ジャンプ、文書内検索、ブラウザ保存（`localStorage`）の段落メモ機能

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
