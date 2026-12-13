import type { K8sNode } from '../types';

export const ECOSYSTEM_NODES: K8sNode[] = [
  {
    id: 'helm',
    name: 'Helm',
    subtitle: 'ChartによるKubernetesパッケージ管理',
    category: 'ecosystem',
    apiGroup: 'CNCF Graduated',
    kindTag: 'Ecosystem Tool',
    summary: [
      '多数のマニフェストを「Chart」としてパッケージ化し、`values.yaml` のパラメータ差し替えで配布・アップグレードできる。',
      'Prometheus・cert-manager・Argo CD などサードパーティ基盤ツールの導入デファクトスタンダード。',
      'リリース履歴をクラスタ内 Secret として保存し、`helm rollback` でバージョン戻しができる。',
    ],
    explanation:
      'Go template を用いて複雑なマニフェスト群を1つの Chart にまとめ、OCI レジストリやリポジトリからバージョン固定で導入できます。外部ミドルウェアの導入は Helm、自社アプリの環境差分は Kustomize（または Helm + Kustomize / Argo CD）という使い分けが現場の王道です。',
    pitfalls: [
      '`helm upgrade` はデフォルトでは `crds/` ディレクトリ配下の既存 CRD を更新しない仕様のため、CRD 更新手順をリリースノートで確認する必要がある。',
    ],
    kubectl: [
      { cmd: 'helm upgrade --install my-app ./chart -f values-prod.yaml --atomic', desc: '失敗時自動ロールバック付きでインストール/更新' },
      { cmd: 'helm template my-app ./chart -f values-prod.yaml', desc: '展開後の純粋なYAMLをローカルで事前検証' },
    ],
    docs: {
      docSlug: '',
      enUrl: 'https://helm.sh/docs/',
      externalSource: 'Helm Official Documentation (CNCF)',
    },
    x: 1264,
    y: 904,
  },
  {
    id: 'kustomize',
    name: 'Kustomize',
    subtitle: 'テンプレートなしのパッチ型マニフェスト構成管理',
    category: 'ecosystem',
    apiGroup: 'kubectl Built-in',
    kindTag: 'Ecosystem Tool',
    summary: [
      'テンプレート構文を使わず、純粋な YAML の `base` に対して `overlays/dev`, `overlays/prod` でパッチを合成する。',
      '`kubectl apply -k` として標準 CLI に組み込まれており、追加バイナリなしで即利用できる。',
      '`configMapGenerator` / `secretGenerator` が内容ハッシュ付きリソース名を自動生成するため、設定変更時の Pod 再起動が自然に連動する。',
    ],
    explanation:
      'YAML に `{{ if ... }}` のようなテンプレートが乱立して可読性が落ちる問題を防ぐため、Kubernetes SIG CLI が標準採用したオーバーレイ方式の構成管理ツールです。素の YAML がそのまま有効なマニフェストとして読めるのが最大の利点です。',
    yaml: {
      title: 'overlays/prod/kustomization.yaml 例',
      code: `apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: prod
resources:
  - ../../base
replicas:
  - name: api-server
    count: 4
images:
  - name: ghcr.io/example/api
    newTag: v1.4.2`,
    },
    kubectl: [
      { cmd: 'kubectl kustomize overlays/prod', desc: '合成後の最終YAMLを標準出力へ展開' },
      { cmd: 'kubectl apply -k overlays/prod', desc: 'Kustomize オーバーレイを直接クラスタへ適用' },
    ],
    docs: {
      docSlug: 'tasks/manage-kubernetes-objects/kustomization',
      enUrl: 'https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/',
      jaUrl: 'https://kubernetes.io/ja/docs/tasks/manage-kubernetes-objects/kustomization/',
    },
    x: 1474,
    y: 904,
  },
  {
    id: 'argocd',
    name: 'Argo CD (GitOps)',
    subtitle: 'Gitを唯一の正とする宣言的Pull型デプロイ',
    category: 'ecosystem',
    apiGroup: 'argoproj.io/v1alpha1',
    kindTag: 'Ecosystem Operator',
    summary: [
      'Git リポジトリのマニフェスト（素のYAML / Kustomize / Helm）とクラスタ実状態の差分（Drift）を常時監視・自動同期する。',
      'CI から `kubectl apply` する Push 型と違い、クラスタ内部から Git を Pull するため本番クラスタ認証情報を CI に渡さずに済む。',
      'Application / ApplicationSet CRD で複数クラスタ・複数環境のデプロイを一覧可視化・ワンクリックロールバックできる。',
    ],
    explanation:
      'Kubernetes の宣言的アプローチをデプロイ運用全体へ拡張する「GitOps」の代表実装です（もう一方の定番は Flux）。誰かが手動で `kubectl edit` しても Drift として検知され、`selfHeal: true` なら Git の定義へ自動修復されます。',
    pitfalls: [
      'HPA で増減する `spec.replicas` は Git 側とズレ続けるため、`ignoreDifferences` 設定またはマニフェストから `replicas` を省略する設計が必須。',
    ],
    yaml: {
      title: 'Argo CD Application CR 例',
      code: `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: api-prod
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://github.com/org/k8s-manifests.git
    targetRevision: main
    path: apps/api/overlays/prod
  destination:
    server: https://kubernetes.default.svc
    namespace: prod
  syncPolicy:
    automated:
      prune: true
      selfHeal: true`,
    },
    diagram: {
      title: 'Argo CD による Pull 型 GitOps 同期ループ',
      mermaid: `flowchart LR
  DEV["開発者 / CI"] -->|"PR & Merge (イメージタグ更新)"| GIT[("Git Repository<br/>(Single Source of Truth)")]
  ARGO["Argo CD Controller<br/>(クラスタ内)"] -->|"定期Poll / Webhook"| GIT
  ARGO -->|"Desired vs Live 差分検知"| API["kube-apiserver"]
  API -->|"Sync / Self-Heal"| RES["Deployment / Service / Ingress"]`,
    },
    docs: {
      docSlug: '',
      enUrl: 'https://argo-cd.readthedocs.io/en/stable/',
      externalSource: 'Argo CD Official Documentation (CNCF)',
    },
    x: 1684,
    y: 904,
  },
  {
    id: 'metrics-server',
    name: 'Metrics Server',
    subtitle: 'HPAとkubectl topを支える軽量メトリクスAPI',
    category: 'ecosystem',
    apiGroup: 'metrics.k8s.io/v1beta1',
    kindTag: 'Core Add-on',
    summary: [
      '各 Node の kubelet（Summary API / cAdvisor）から CPU・メモリ使用量を定期収集し、`metrics.k8s.io` API として提供する。',
      'HorizontalPodAutoscaler（HPA）のリソース使用率計算や、`kubectl top nodes / pods` を動かすための必須アドオン。',
      '長期保存やグラフ化は行わない（オンメモリ直近値のみ）。履歴監視には Prometheus を併用する。',
    ],
    explanation:
      '軽量でクラスタ制御（オートスケール）に特化したメトリクスパイプラインです。kubeadm やローカル検証クラスタ（kind等）では初期状態で入っていないことが多く、HPA が `<unknown>` になる原因の定番でもあります。',
    kubectl: [
      { cmd: 'kubectl get apiservice v1beta1.metrics.k8s.io', desc: 'Metrics API の稼働状態を確認' },
      { cmd: 'kubectl top pods -A --sort-by=memory', desc: '全Namespaceのメモリ消費上位Podを確認' },
    ],
    docs: {
      docSlug: 'tasks/debug/debug-cluster/resource-metrics-pipeline',
      enUrl: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/',
      jaUrl: 'https://kubernetes.io/ja/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/',
    },
    x: 1264,
    y: 984,
  },
  {
    id: 'prometheus',
    name: 'Prometheus',
    subtitle: 'Kubernetes監視の標準Pull型時系列データベース',
    category: 'ecosystem',
    apiGroup: 'monitoring.coreos.com/v1',
    kindTag: 'Ecosystem / CNCF',
    summary: [
      'Service Discovery で Pod・Node・kube-state-metrics を自動発見し、`/metrics` エンドポイントを定期スクレイプする。',
      'kube-prometheus-stack（Prometheus Operator）を使うと、`ServiceMonitor` / `PodMonitor` / `PrometheusRule` CRD で監視対象とアラートを宣言管理できる。',
      'PromQL による強力な集計に加え、Prometheus Adapter 経由で HPA のカスタムメトリクス源にもなる。',
    ],
    explanation:
      'Kubernetes と最も深く統合されたメトリクス監視基盤です。Grafana でのダッシュボード可視化、Alertmanager での通知ルーティングと組んでクラスタ可観測性の標準スタックを形成します。',
    yaml: {
      title: 'ServiceMonitor CR 例（Prometheus Operator）',
      code: `apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: api-server-monitor
spec:
  selector:
    matchLabels:
      app: api-server
  endpoints:
    - port: metrics
      interval: 15s`,
    },
    docs: {
      docSlug: '',
      enUrl: 'https://prometheus.io/docs/introduction/overview/',
      externalSource: 'Prometheus Official Documentation (CNCF)',
    },
    x: 1474,
    y: 984,
  },
  {
    id: 'opentelemetry',
    name: 'OpenTelemetry',
    subtitle: 'Traces / Metrics / Logs のベンダー中立観測標準',
    category: 'ecosystem',
    apiGroup: 'opentelemetry.io/v1beta1',
    kindTag: 'Ecosystem / CNCF',
    summary: [
      '分散トレーシング・メトリクス・構造化ログの計装 SDK と OpenTelemetry Collector（OTLP）を標準化する CNCF プロジェクト。',
      'DaemonSet / Deployment の Collector を経由させることで、アプリ改修なしに送信先（Grafana Tempo / Datadog / Cloud Trace 等）を切り替えられる。',
      'OpenTelemetry Operator の Annotation を付けるだけで、Java / Python / Node.js 等への自動計装（Auto-Instrumentation）も可能。',
    ],
    explanation:
      'マイクロサービス環境では「どのサービス間通信が遅いのか」を特定する分散トレースが欠かせません。OpenTelemetry で統一計装し、`k8sattributes` プロセッサで Pod 名・Namespace・Deployment 名を自動付与する構成がモダンな可観測性の定番です。',
    docs: {
      docSlug: '',
      enUrl: 'https://opentelemetry.io/docs/platforms/kubernetes/',
      externalSource: 'OpenTelemetry Kubernetes Documentation (CNCF)',
    },
    x: 1684,
    y: 984,
  },
  {
    id: 'cert-manager',
    name: 'cert-manager',
    subtitle: 'TLS証明書の自動発行・自動更新Operator',
    category: 'ecosystem',
    apiGroup: 'cert-manager.io/v1',
    kindTag: 'Ecosystem Operator',
    summary: [
      'Let\'s Encrypt（ACME HTTP-01 / DNS-01）や Vault / 内部 CA から X.509 証明書を自動取得し、期限切れ前に自動更新する。',
      '発行した証明書と秘密鍵は標準の `kubernetes.io/tls` Secret として自動保存され、Ingress や Gateway API からそのまま参照できる。',
      '証明書期限切れによる本番 HTTPS 障害を構造的にゼロに近づける必須級コンポーネント。',
    ],
    explanation:
      '`ClusterIssuer`（発行元CA設定）と `Certificate`（欲しいドメインの証明書定義）を宣言しておくだけで、検証チャレンジから Secret 更新まで全自動で回ります。Ingress / Gateway の Annotation だけで暗黙的に Certificate を生成するショートカットも人気です。',
    yaml: {
      title: 'Certificate CR 例',
      code: `apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: api-tls-cert
spec:
  secretName: api-tls-secret
  issuerRef:
    name: letsencrypt-prod
    kind: ClusterIssuer
  dnsNames:
    - api.example.com`,
    },
    diagram: {
      title: 'cert-manager による TLS 証明書自動ライフサイクル',
      mermaid: `flowchart LR
  CERT["Certificate CR<br/>(api.example.com)"] --> CM["cert-manager Controller"]
  CM -->|"ACME / CA 要求"| CA["Let's Encrypt / Vault / Private CA"]
  CA -->|"署名済証明書発行"| CM
  CM -->|"保存・期限前自動更新"| SEC["TLS Secret (kubernetes.io/tls)"]
  GW["Gateway / Ingress"] -->|"TLS終端に参照"| SEC`,
    },
    docs: {
      docSlug: '',
      enUrl: 'https://cert-manager.io/docs/',
      externalSource: 'cert-manager Official Documentation (CNCF)',
    },
    x: 1264,
    y: 1064,
  },
  {
    id: 'external-secrets',
    name: 'External Secrets Operator',
    subtitle: '外部Secret ManagerからK8s Secretへ安全同期',
    category: 'ecosystem',
    apiGroup: 'external-secrets.io/v1beta1',
    kindTag: 'Ecosystem Operator',
    summary: [
      'AWS Secrets Manager、GCP Secret Manager、Azure Key Vault、HashiCorp Vault 等の外部金庫を「真実の源」とし、Kubernetes Secret へ自動同期する。',
      'Git リポジトリには機密値そのものではなく「どの外部キーを参照するか（ExternalSecret CR）」だけを書けるため GitOps と完璧に両立する。',
      'ServiceAccount（IRSA / Workload Identity）で認証し、ローテーションされた機密値も `refreshInterval` で自動追従する。',
    ],
    explanation:
      '素の Secret YAML を Git に置けないジレンマを最も綺麗に解決する定番 Operator です。既存の Pod 側は通常の Kubernetes Secret としてそのまま参照できるため、アプリ側の改修が一切要りません。',
    yaml: {
      title: 'ExternalSecret CR 例',
      code: `apiVersion: external-secrets.io/v1beta1
kind: ExternalSecret
metadata:
  name: db-credentials
spec:
  refreshInterval: 1h
  secretStoreRef:
    name: gcp-secret-store
    kind: ClusterSecretStore
  target:
    name: db-credentials
  data:
    - secretKey: DB_PASS
      remoteRef:
        key: prod-db-password`,
    },
    diagram: {
      title: 'External Secrets Operator の同期フロー',
      mermaid: `flowchart LR
  VAULT[("AWS / GCP Secret Manager / Vault")] <-->|"Workload Identity / IRSA 認証"| ESO["External Secrets Operator"]
  ES["ExternalSecret CR<br/>(Git管理OK・参照先のみ)"] -->|"Watch"| ESO
  ESO -->|"自動作成・定期ローテーション"| SEC["Kubernetes Secret"]
  POD["Pod"] -->|"環境変数 / tmpfsマウント"| SEC`,
    },
    docs: {
      docSlug: '',
      enUrl: 'https://external-secrets.io/latest/',
      externalSource: 'External Secrets Operator Official Documentation (CNCF)',
    },
    x: 1474,
    y: 1064,
  },
  {
    id: 'policy-engines',
    name: 'Kyverno / OPA Gatekeeper',
    subtitle: 'ポリシー検証・自動補完・リソース生成エンジン',
    category: 'ecosystem',
    apiGroup: 'Admission Webhook / Policy',
    kindTag: 'Ecosystem / CNCF',
    summary: [
      'Admission Webhook として動作し、イメージ署名検証（Cosign）・必須ラベル強制・デフォルト設定注入・Namespace作成時の自動リソース生成を行う。',
      'Kyverno は YAML ネイティブで学習コストが低く、Mutate（書き換え）や Generate（自動生成）までこなせる。',
      'OPA Gatekeeper は Rego 言語による高度なロジック記述とマルチプラットフォーム共通ポリシー資産に強みがある。',
    ],
    explanation:
      '単純な検証は組み込みの `ValidatingAdmissionPolicy (CEL)` へ移行しつつありますが、コンテナイメージ署名チェック・Mutation・バックグラウンド監査レポート・Namespace 作成時の NetworkPolicy 自動配布など高度な運用ガバナンスでは依然として Kyverno / Gatekeeper が主役です。',
    docs: {
      docSlug: '',
      enUrl: 'https://kyverno.io/docs/',
      externalSource: 'Kyverno & OPA Gatekeeper Official Docs (CNCF)',
    },
    x: 1684,
    y: 1064,
  },
  {
    id: 'cilium',
    name: 'Cilium (eBPF)',
    subtitle: 'eBPFによる高性能CNI・kube-proxy置換・可観測性',
    category: 'ecosystem',
    apiGroup: 'cilium.io/v2',
    kindTag: 'Ecosystem / CNCF',
    summary: [
      'Linux カーネルの eBPF を活用し、iptables を通さず超低遅延で Pod ネットワークと Service 負荷分散（kube-proxy置換）を実現する次世代 CNI。',
      '標準 NetworkPolicy に加え、FQDN ベースの Egress 制御や HTTP/gRPC パス単位の L7 ポリシー（CiliumNetworkPolicy）を適用できる。',
      '同梱の Hubble により、どの Pod がどの DNS/HTTP 通信を行い、どこでドロップされたかをリアルタイム可視化できる。',
    ],
    explanation:
      'GKE Dataplane V2 や大規模本番クラスタで急速に標準化している eBPF ネットワーキング基盤です。Gateway API 実装やノード間 WireGuard 透過暗号化、サイドカーレス Service Mesh まで単一基盤で統合できます。',
    docs: {
      docSlug: '',
      enUrl: 'https://docs.cilium.io/en/stable/',
      externalSource: 'Cilium Official Documentation (CNCF)',
    },
    x: 1264,
    y: 1144,
  },
  {
    id: 'service-mesh',
    name: 'Service Mesh (Istio / Envoy)',
    subtitle: 'アプリ無改修でmTLS・リトライ・L7制御を付加',
    category: 'ecosystem',
    apiGroup: 'networking.istio.io / Gateway API',
    kindTag: 'Ecosystem / CNCF',
    summary: [
      'Envoy プロキシ（サイドカーまたは Ambient モードのノードレベルプロキシ）を通信経路に挟み、サービス間通信を統一制御する。',
      'アプリコードを変更せずに Pod 間の自動 mTLS 暗号化・SPIFFE ID 認可・リトライ・タイムアウト・サーキットブレーカー・L7メトリクスを得られる。',
      'ルーティング設定は Gateway API への統一が進んでおり、特定メッシュ固有APIへのロックインが減っている。',
    ],
    explanation:
      'サービス数が増えて「全言語のアプリに mTLS・リトライ・分散トレースヘッダ伝播を個別実装するのは限界」という段階で威力を発揮します。運用複雑性も上がるため、まずは CNI（Cilium）や Gateway API で足りるかを見極めて導入するのが定石です。',
    docs: {
      docSlug: '',
      enUrl: 'https://istio.io/latest/docs/',
      externalSource: 'Istio & Envoy Official Documentation (CNCF)',
    },
    x: 1474,
    y: 1144,
  },
  {
    id: 'karpenter',
    name: 'Karpenter',
    subtitle: 'Pending Podに最適なVMを秒速で起動するNodeプロビジョナー',
    category: 'ecosystem',
    apiGroup: 'karpenter.sh/v1',
    kindTag: 'Ecosystem / CNCF',
    summary: [
      '従来の NodeGroup（Auto Scaling Group）単位ではなく、Pending Pod の Requests・アーキテクチャ・AZ制約を見て最適なインスタンス型を直接起動する。',
      'Spot インスタンス活用や、空きが増えたノードの自動集約（Consolidation）によりクラウド計算コストを大幅に削減できる。',
      '`NodePool` CRD でアーキテクチャ（amd64/arm64）・上限CPU・Taint・期限切れ（Drift/Expiration）を宣言的に管理する。',
    ],
    explanation:
      'Cluster Autoscaler では「事前に用途別の NodeGroup を大量に作っておく」必要がありましたが、Karpenter は Pod 要件から逆算してベストな VM を数十秒で立ち上げ、不要になれば安全に drain（PDB尊重）して縮小してくれます。',
    yaml: {
      title: 'Karpenter NodePool CR 例',
      code: `apiVersion: karpenter.sh/v1
kind: NodePool
metadata:
  name: general-purpose
spec:
  template:
    spec:
      requirements:
        - key: kubernetes.io/arch
          operator: In
          values: ["amd64", "arm64"]
        - key: karpenter.sh/capacity-type
          operator: In
          values: ["spot", "on-demand"]
  disruption:
    consolidationPolicy: WhenEmptyOrUnderutilized`,
    },
    docs: {
      docSlug: '',
      enUrl: 'https://karpenter.sh/docs/',
      externalSource: 'Karpenter Official Documentation (CNCF)',
    },
    x: 1684,
    y: 1144,
  },
];
