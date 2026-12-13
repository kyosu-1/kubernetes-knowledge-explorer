import type { K8sNode } from '../types';

export const CORE_NODES: K8sNode[] = [
  // ===================== Control Plane (6) =====================
  {
    id: 'cluster-architecture',
    name: 'Cluster Architecture',
    subtitle: 'Control PlaneとNodeの全体構成',
    category: 'control-plane',
    apiGroup: 'Architecture',
    kindTag: 'Concept',
    summary: [
      'Kubernetesクラスタは判断を担う Control Plane と、コンテナを実行する Worker Node 群で構成される。',
      'すべての状態変更は kube-apiserver を経由して etcd に保存され、各コンポーネントが Watch で非同期に収束させる。',
      'コンポーネント同士が直接命令を送り合うのではなく「宣言的な望ましい状態（Spec）」を共有するのが特徴。',
    ],
    explanation:
      'Kubernetes の設計思想の核は「宣言的API + 調整ループ（Reconciliation Loop）」です。ユーザーやコントローラが kube-apiserver に「あるべき状態（Desired State）」を書き込むと、Scheduler・Controller Manager・kubelet がそれぞれ API を監視（Watch）して現在の状態（Actual State）を近づけます。この疎結合な構造により、一部コンポーネントが一時停止しても状態の一貫性と自己修復性が保たれます。',
    pitfalls: [
      'コンポーネント同士が直接RPC通信すると誤解しやすいが、原則すべて kube-apiserver をハブとしてやり取りする。',
      'Control Plane の可用性を確保するため、本番環境では etcd と apiserver を奇数台（3台以上）で冗長化するのが定石。',
    ],
    kubectl: [
      { cmd: 'kubectl cluster-info', desc: 'Control Plane エンドポイントの確認' },
      { cmd: 'kubectl get nodes -o wide', desc: '全ノードの状態・IP・ランタイム確認' },
      { cmd: 'kubectl get pods -n kube-system', desc: 'Control Plane / システムPod一覧' },
    ],
    diagram: {
      title: 'Kubernetes クラスタ全体アーキテクチャ',
      mermaid: `flowchart LR
  User["kubectl / CI"] --> API["kube-apiserver"]
  subgraph CP["Control Plane"]
    API <--> ETCD[("etcd")]
    SCHED["kube-scheduler"] <--> API
    CM["controller-manager"] <--> API
    CCM["cloud-controller-manager"] <--> API
  end
  subgraph NODE["Worker Node"]
    KUBELET["kubelet"] <--> API
    KPROXY["kube-proxy"] <--> API
    KUBELET --> CRI["Container Runtime (CRI)"]
    CRI --> POD["Pod / Containers"]
  end`,
    },
    docs: {
      docSlug: 'concepts/architecture',
      enUrl: 'https://kubernetes.io/docs/concepts/architecture/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/architecture/',
    },
    x: 68,
    y: 92,
  },
  {
    id: 'apiserver',
    name: 'kube-apiserver',
    subtitle: 'クラスタ唯一のAPIゲートウェイ',
    category: 'control-plane',
    apiGroup: 'Control Plane',
    kindTag: 'Component',
    summary: [
      'Kubernetes API を公開するフロントエンドであり、クラスタ内のすべての読み書きの唯一の窓口。',
      '認証（AuthN）→ 認可（RBAC等）→ Admission Control（検証・書き換え）→ etcd 永続化を順に実行する。',
      'ステートレスなため水平スケールが可能で、Watch（List-Watch）ストリームを全コントローラへ配信する。',
    ],
    explanation:
      'kube-apiserver はクラスタの心臓部です。etcd に直接アクセスするのは原則 kube-apiserver だけなので、データのスキーマ検証・バージョン変換・同時実行制御（optimistic concurrency: resourceVersion）・監査ログ（Audit Log）を一元化できます。kubectl だけでなく、scheduler や kubelet もすべて kube-apiserver の REST API クライアントとして動作します。',
    pitfalls: [
      'List 呼び出しを頻繁に行うコントローラや監視ツールは apiserver のメモリ負荷・etcd 負荷を急増させやすい（Watch / Informer を使う）。',
      'Admission Webhook がタイムアウトすると、Pod作成や更新全体がブロックされる場合があるため failurePolicy の設計が重要。',
    ],
    kubectl: [
      { cmd: 'kubectl get --raw /readyz?verbose', desc: 'apiserver のヘルスチェック詳細' },
      { cmd: 'kubectl api-resources', desc: '登録されているAPIリソース一覧を表示' },
      { cmd: 'kubectl api-versions', desc: '利用可能な API Group / Version 一覧' },
    ],
    diagram: {
      title: 'kube-apiserver リクエスト処理パイプライン',
      mermaid: `sequenceDiagram
  participant C as Client (kubectl)
  participant API as kube-apiserver
  participant AUTH as AuthN / RBAC
  participant ADM as Mutating & Validating Admission
  participant ETCD as etcd
  C->>API: POST /apis/apps/v1/.../deployments
  API->>AUTH: 認証・RBAC認可チェック
  AUTH-->>API: Allow
  API->>ADM: デフォルト値注入 & スキーマ/ポリシー検証
  ADM-->>API: Valid
  API->>ETCD: オブジェクト永続化 (resourceVersion更新)
  ETCD-->>API: OK
  API-->>C: 201 Created`,
    },
    docs: {
      docSlug: 'concepts/overview/components',
      enUrl: 'https://kubernetes.io/docs/concepts/overview/components/#kube-apiserver',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/overview/components/#kube-apiserver',
    },
    x: 280,
    y: 92,
  },
  {
    id: 'etcd',
    name: 'etcd',
    subtitle: 'クラスタ状態を保存する分散KVストア',
    category: 'control-plane',
    apiGroup: 'Control Plane',
    kindTag: 'Component',
    summary: [
      'Raft 合意アルゴリズムに基づく強一貫性・高可用性の分散 Key-Value ストア。',
      'Pod・Deployment・Secret・ConfigMap などクラスタの全メタデータと Spec/Status を永続化する。',
      'MVCC（多版同時実行制御）により revision ごとの履歴を保持し、kube-apiserver の Watch 機構を支える。',
    ],
    explanation:
      'etcd は Kubernetes の唯一の「真実の源（Single Source of Truth）」です。すべてのオブジェクトは `/registry/...` 配下のキーに保存されます。Raft プロトコルで過半数（Quorum）の合意が必要なため、クラスタ構成は 1・3・5 台の奇数構成が基本です。ディスク I/O レイテンシ（fsync）に非常に敏感なため、SSD/NVMe の専用ボリュームが推奨されます。',
    pitfalls: [
      '偶数台（例: 4台）にしても耐障害台数は3台と同じ（1台故障まで）であり、書き込み合意のオーバーヘッドだけ増える。',
      'Secret はデフォルトでは etcd 内に Base64 で保存されるため、本番では EncryptionConfiguration による保存時暗号化を有効化する。',
    ],
    kubectl: [
      { cmd: 'kubectl get pods -n kube-system -l component=etcd', desc: 'etcd Pod の確認（kubeadm環境）' },
      { cmd: 'etcdctl endpoint status --write-out=table', desc: 'etcd メンバの状態・Leader・DBサイズ確認' },
    ],
    docs: {
      docSlug: 'tasks/administer-cluster/configure-upgrade-etcd',
      enUrl: 'https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/',
      jaUrl: 'https://kubernetes.io/ja/docs/tasks/administer-cluster/configure-upgrade-etcd/',
    },
    x: 68,
    y: 182,
  },
  {
    id: 'scheduler',
    name: 'kube-scheduler',
    subtitle: '未配置Podの最適なNodeを決定',
    category: 'control-plane',
    apiGroup: 'Control Plane',
    kindTag: 'Component',
    summary: [
      'nodeName が未設定（Pending）の Pod を監視し、配置先の最適な Worker Node を決定してバインドする。',
      'Filtering（条件を満たすノード絞り込み）と Scoring（最適度スコアリング）の2段階で選定する。',
      'Resource Requests、Taints/Tolerations、Node/Pod Affinity、TopologySpreadConstraints などを総合評価する。',
    ],
    explanation:
      'kube-scheduler は Pod を実際に起動するわけではなく、「この Pod は Node-A に置くべき」という決定（Binding）を kube-apiserver に書き戻す役割に専念します。実際のコンテナ起動は、その Node 上の kubelet がバインドを検知して行います。スケジューリングフレームワークはプラグイン構造になっており、カスタムスケジューラも構築できます。',
    pitfalls: [
      'リソース不足や Taint 不一致で配置先が見つからないと Pod はずっと Pending のままになる（`kubectl describe pod` の Events で理由を確認）。',
      'Scheduling の判断材料は Limits ではなく Requests。Requests が未設定だと過密配置（OOM / CPU スロットリング）を招く。',
    ],
    kubectl: [
      { cmd: 'kubectl get events --field-selector reason=FailedScheduling', desc: 'スケジュール失敗イベントを一覧確認' },
      { cmd: 'kubectl describe pod <pod-name>', desc: 'Pending 理由や配置ノードの詳細確認' },
    ],
    diagram: {
      title: 'kube-scheduler の2段階配置フロー',
      mermaid: `flowchart LR
  P["Unscheduled Pod (Pending)"] --> F["1. Filtering (Predicate)<br/>Requests / Taint / NodeSelector / Affinity"]
  F -->|"候補なし"| U["Pending継続 (FailedScheduling)"]
  F -->|"候補Node群"| S["2. Scoring (Priority)<br/>リソース均衡 / TopologySpread / Affinity重み"]
  S --> B["3. Binding<br/>Pod.spec.nodeName を apiserver へ記録"]
  B --> K["対象Nodeの kubelet が起動開始"]`,
    },
    docs: {
      docSlug: 'concepts/scheduling-eviction/kube-scheduler',
      enUrl: 'https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/scheduling-eviction/kube-scheduler/',
    },
    x: 280,
    y: 182,
  },
  {
    id: 'controller-manager',
    name: 'kube-controller-manager',
    subtitle: '標準コントローラ群の実行プロセス',
    category: 'control-plane',
    apiGroup: 'Control Plane',
    kindTag: 'Component',
    summary: [
      'Deployment / ReplicaSet / Job / Node / ServiceAccount / EndpointSlice など多数の標準コントローラを単一バイナリで実行する。',
      '各コントローラは「Spec（望ましい状態）」と「Status（現在状態）」の差分を検知し、自律的に収束させ続ける。',
      'Leader Election により高可用性構成では1台がアクティブとなり、障害時に自動フェイルオーバーする。',
    ],
    explanation:
      'Kubernetes の「自己修復」を実現しているのが Controller Manager に内蔵されたコントローラ群です。たとえば Node Controller は kubelet からのハートビート途絶を検知してノードを NotReady にし、ReplicaSet Controller は不足した Pod を再作成します。すべて同じ「Observe → Diff → Act」の制御ループパターンで設計されています。',
    pitfalls: [
      'コントローラはレベルトリガ（状態ベース）で動くため、瞬間的なイベント取りこぼしがあっても次回の再同期で自己修復される。',
    ],
    kubectl: [
      { cmd: 'kubectl get leases -n kube-system', desc: 'Control Plane の Leader Election Lease 確認' },
    ],
    docs: {
      docSlug: 'concepts/architecture/controller',
      enUrl: 'https://kubernetes.io/docs/concepts/architecture/controller/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/architecture/controller/',
    },
    x: 68,
    y: 272,
  },
  {
    id: 'cloud-controller-manager',
    name: 'cloud-controller-manager',
    subtitle: 'クラウドプロバイダ連携の分離層',
    category: 'control-plane',
    apiGroup: 'Control Plane',
    kindTag: 'Component',
    summary: [
      'AWS / GCP / Azure などクラウド固有の API 連携ロジックを Kubernetes コアから分離するコンポーネント。',
      'Node Controller（インスタンス削除検知・ゾーンラベル付与）、Route Controller、Service Controller（LoadBalancer作成）を担う。',
      'オンプレミスやローカル検証（kind / minikube）環境では通常省略される。',
    ],
    explanation:
      '初期の Kubernetes はクラウド依存コードが controller-manager に同梱されていましたが、リリースサイクルを分離するために cloud-controller-manager として外出しされました。Service の type: LoadBalancer を作成した際に実際のクラウドロードバランサ（ALB/NLB/CLB等）をプロビジョニングするのが代表的な仕事です。',
    docs: {
      docSlug: 'concepts/architecture/cloud-controller',
      enUrl: 'https://kubernetes.io/docs/concepts/architecture/cloud-controller/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/architecture/cloud-controller/',
    },
    x: 280,
    y: 272,
  },

  // ===================== Node & Runtime (5) =====================
  {
    id: 'node',
    name: 'Node',
    subtitle: 'Podを実行するワーカーマシン',
    category: 'node-runtime',
    apiGroup: 'v1',
    kindTag: 'API Object',
    summary: [
      'コンテナ（Pod）を実際に稼働させる物理マシンまたは仮想マシンを表すクラスタスコープのAPIオブジェクト。',
      'kubelet・kube-proxy・Container Runtime（containerd等）が常駐する。',
      'Capacity / Allocatable リソース、Conditions（Ready, MemoryPressure 等）、Labels、Taints を保持する。',
    ],
    explanation:
      'Node は Kubernetes における計算資源の単位です。Node 上の物理メモリや CPU すべてが Pod に使えるわけではなく、OS や kubelet 用の予約分を差し引いた `Allocatable` がスケジューリング可能な容量になります。ノードメンテナンス時は `kubectl cordon`（新規配置停止）と `kubectl drain`（既存Pod退避）を組み合わせて安全に停止します。',
    pitfalls: [
      'Node オブジェクトを削除しても実クラウドVM自体は消えない（AutoScaler や Cluster API などの外部機構が管理）。',
    ],
    kubectl: [
      { cmd: 'kubectl describe node <node-name>', desc: 'Allocatable / 稼働Pod / Conditions / Taints の確認' },
      { cmd: 'kubectl top nodes', desc: 'ノードごとのCPU・メモリ実使用率（要Metrics Server）' },
      { cmd: 'kubectl drain <node-name> --ignore-daemonsets --delete-emptydir-data', desc: 'メンテナンス前の安全なPod退避' },
    ],
    docs: {
      docSlug: 'concepts/architecture/nodes',
      enUrl: 'https://kubernetes.io/docs/concepts/architecture/nodes/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/architecture/nodes/',
    },
    x: 68,
    y: 480,
  },
  {
    id: 'kubelet',
    name: 'kubelet',
    subtitle: '各NodeのPodライフサイクルエージェント',
    category: 'node-runtime',
    apiGroup: 'Node Component',
    kindTag: 'Component',
    summary: [
      'すべての Worker Node 上で稼働するエージェント。自ノードに割り当てられた PodSpec を監視しコンテナ状態を維持する。',
      'CRI（Container Runtime Interface）経由でコンテナを起動・停止し、CNI / CSI プラグインと連携してネットワークとボリュームを接続する。',
      'Liveness / Readiness / Startup Probe の定期実行や、ノード自身のヘルス報告も担当する。',
    ],
    explanation:
      'kubelet は Control Plane からの指示（自ノードにバインドされた PodSpec）を現場で実行する責任者です。apiserver だけでなく、ローカルディレクトリ上の Static Pod マニフェスト（kubeadm では apiserver や etcd 自身の起動に利用）も管理できます。コンテナがクラッシュした場合は `restartPolicy` に従い指数バックオフ（CrashLoopBackOff）で再起動します。',
    kubectl: [
      { cmd: 'kubectl get --raw /api/v1/nodes/<node>/proxy/stats/summary', desc: 'kubelet が収集するノード・Pod統計の取得' },
    ],
    diagram: {
      title: 'Pod 起動シーケンス（kubectl apply から Running まで）',
      mermaid: `sequenceDiagram
  participant U as kubectl
  participant API as kube-apiserver
  participant S as kube-scheduler
  participant K as kubelet
  participant CRI as containerd (CRI)
  U->>API: Pod 作成
  API-->>S: Watch通知 (nodeName未設定)
  S->>API: Pod を Node-1 へ Bind
  API-->>K: Watch通知 (自Node宛Pod)
  K->>CRI: Sandbox作成 & CNIでIP割当
  K->>CRI: イメージPull & コンテナ起動
  K->>API: Pod Status = Running を報告`,
    },
    docs: {
      docSlug: 'reference/command-line-tools-reference/kubelet',
      enUrl: 'https://kubernetes.io/docs/reference/command-line-tools-reference/kubelet/',
      jaUrl: 'https://kubernetes.io/ja/docs/reference/command-line-tools-reference/kubelet/',
    },
    x: 280,
    y: 480,
  },
  {
    id: 'kube-proxy',
    name: 'kube-proxy',
    subtitle: 'Serviceの仮想IPを各Nodeで転送実装',
    category: 'node-runtime',
    apiGroup: 'Node Component',
    kindTag: 'Component',
    summary: [
      '各 Node で動作し、Service（ClusterIP / NodePort）宛の通信を背後の Pod IP へ転送・負荷分散するネットワークプロキシ。',
      'iptables / IPVS / nftables のルールを EndpointSlice の変化に応じて自動更新する。',
      'Cilium のような eBPF ベース CNI を使う環境では kube-proxy 自体を置き換える（kube-proxy-less）構成も一般的。',
    ],
    explanation:
      'Kubernetes の Service（ClusterIP）は実在するネットワークインターフェースではなく仮想IPです。kube-proxy が apiserver から Service と EndpointSlice を監視し、カーネルのパケット変換ルール（DNAT）を各ノードに書き込むことで「仮想IPに送ると健全なPodのどれかに届く」仕組みを成立させています。',
    pitfalls: [
      'Service数・Pod数が数千規模になると iptables モードは線形探索による遅延が増えるため、IPVS / nftables / eBPF（Cilium）への移行が検討される。',
    ],
    docs: {
      docSlug: 'reference/command-line-tools-reference/kube-proxy',
      enUrl: 'https://kubernetes.io/docs/reference/command-line-tools-reference/kube-proxy/',
      jaUrl: 'https://kubernetes.io/ja/docs/reference/command-line-tools-reference/kube-proxy/',
    },
    x: 68,
    y: 566,
  },
  {
    id: 'cri',
    name: 'Container Runtime (CRI)',
    subtitle: 'kubeletとランタイムを繋ぐ標準API',
    category: 'node-runtime',
    apiGroup: 'Interface (gRPC)',
    kindTag: 'Interface',
    summary: [
      'kubelet が特定のコンテナ実装に依存せずコンテナやイメージを操作するための gRPC インターフェース仕様。',
      '代表的な実装は containerd と CRI-O（Docker Engine 直結の dockershim は v1.24 で廃止）。',
      'RuntimeService（PodSandbox・コンテナ操作）と ImageService（イメージ取得・削除）の2つを定義する。',
    ],
    explanation:
      'CRI のおかげで Kubernetes は containerd、CRI-O、さらには VM 隔離を行う Kata Containers や gVisor（RuntimeClass 経由）を透過的に扱えます。なお、Docker でビルドした OCI 準拠イメージは containerd でもそのまま動作します。',
    kubectl: [
      { cmd: 'kubectl get runtimeclasses', desc: 'クラスタに登録された RuntimeClass 一覧' },
    ],
    docs: {
      docSlug: 'setup/production-environment/container-runtimes',
      enUrl: 'https://kubernetes.io/docs/setup/production-environment/container-runtimes/',
      jaUrl: 'https://kubernetes.io/ja/docs/setup/production-environment/container-runtimes/',
    },
    x: 280,
    y: 566,
  },
  {
    id: 'cgroups-namespaces',
    name: 'cgroups & Namespaces',
    subtitle: 'コンテナ隔離とリソース制限のLinux基盤',
    category: 'node-runtime',
    apiGroup: 'Linux Kernel',
    kindTag: 'Foundation',
    summary: [
      'Namespaces（PID, NET, MNT, IPC, UTS, USER）がコンテナ間の「見える世界（隔離）」を作る。',
      'cgroups（主に cgroup v2）が CPU・メモリ・PID 数の上限や優先度（Requests/Limits）をカーネルレベルで強制する。',
      'Pod 内の複数コンテナは Network / IPC Namespace を共有し、localhost 通信できる。',
    ],
    explanation:
      'Kubernetes のコンテナは仮想マシンではなく、Linux カーネルの隔離機能で包まれた通常プロセスです。Pod という抽象化は「同一の Network Namespace（同じIP）と Volume を共有しつつ、ファイルシステム（MNT）やプロセス空間（PID）を分離したコンテナ群」として実装されています。メモリ上限超過時の OOMKilled も cgroup が引き金です。',
    docs: {
      docSlug: 'concepts/architecture/cgroups',
      enUrl: 'https://kubernetes.io/docs/concepts/architecture/cgroups/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/architecture/cgroups/',
    },
    x: 68,
    y: 652,
  },

  // ===================== Workloads (8) =====================
  {
    id: 'pod',
    name: 'Pod',
    subtitle: 'Kubernetes最小のデプロイ・実行単位',
    category: 'workloads',
    apiGroup: 'v1',
    kindTag: 'API Object',
    summary: [
      '1つ以上の密結合なコンテナをまとめた最小のスケジューリング単位。Podごとに一意なIPアドレスが割り当てられる。',
      '同一Pod内のコンテナは Network（localhost）と Volume を共有できる（サイドカーパターン）。',
      'Pod は「使い捨て（Ephemeral）」前提であり、通常は直接作らず Deployment などの上位コントローラ経由で管理する。',
    ],
    explanation:
      'Kubernetes がコンテナ単体ではなく Pod を最小単位としているのは、メインアプリとログ収集・プロキシ（Envoy等）のような補助コンテナを同じネットワーク・ストレージ空間で協調動作させるためです。Pod が障害やノード停止で消えても自己復活しないため、実運用では Deployment・StatefulSet・Job などに所有させます。',
    pitfalls: [
      '裸の Pod を直接作成すると、ノード障害時に別ノードへ自動再作成されない。',
      '1つのPodに無関係な複数アプリを詰め込むのはアンチパターン（個別スケールできなくなる）。',
    ],
    yaml: {
      title: '最小 Pod マニフェスト',
      code: `apiVersion: v1
kind: Pod
metadata:
  name: web-sample
  labels:
    app: web
spec:
  containers:
    - name: nginx
      image: nginx:1.27-alpine
      ports:
        - containerPort: 80
      resources:
        requests:
          cpu: 100m
          memory: 128Mi
        limits:
          memory: 256Mi`,
    },
    kubectl: [
      { cmd: 'kubectl get pods -o wide', desc: 'PodのIP・配置Node・状態を確認' },
      { cmd: 'kubectl logs <pod> -c <container> -f', desc: 'コンテナの標準出力ログを追跡' },
      { cmd: 'kubectl exec -it <pod> -- sh', desc: '稼働中コンテナ内でシェルを実行' },
    ],
    docs: {
      docSlug: 'concepts/workloads/pods',
      enUrl: 'https://kubernetes.io/docs/concepts/workloads/pods/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/workloads/pods/',
    },
    x: 564,
    y: 92,
  },
  {
    id: 'container-lifecycle',
    name: 'Pod Lifecycle & Probes',
    subtitle: '起動・ヘルスチェック・安全終了の流れ',
    category: 'workloads',
    apiGroup: 'v1 (PodSpec)',
    kindTag: 'Concept',
    summary: [
      'Pod は Pending → Running → Succeeded / Failed のフェーズを辿り、Init Container・Sidecar Container・通常コンテナの順で起動する。',
      'Readiness（トラフィック受付可否）、Liveness（再起動要否）、Startup（起動完了待ち）の3種の Probe で健全性を監視する。',
      '終了時は preStop フック → SIGTERM → terminationGracePeriodSeconds 経過後に SIGKILL で停止する。',
    ],
    explanation:
      '無停止デプロイ（Zero-downtime deployment）を実現する鍵が Pod Lifecycle と Probe です。Readiness Probe が失敗すると Service の EndpointSlice から即座に除外され新規通信が止まります。一方、Liveness Probe が失敗するとコンテナが再起動されます。終了処理では、Endpoint 削除が各ノードへ伝播するまでの僅かなラグを吸収するため preStop に数秒の sleep を入れる実務テクもよく使われます。',
    pitfalls: [
      'Liveness Probe に外部DB接続チェックを入れると、DB一時障害で全Podが一斉再起動するカスケード障害が起きる（外部依存は Readiness に留めるか慎重に設計）。',
    ],
    yaml: {
      title: '3種の Probe 設定例',
      code: `startupProbe:
  httpGet:
    path: /healthz
    port: 8080
  failureThreshold: 30
  periodSeconds: 2
readinessProbe:
  httpGet:
    path: /readyz
    port: 8080
  periodSeconds: 5
livenessProbe:
  httpGet:
    path: /healthz
    port: 8080
  periodSeconds: 10`,
    },
    diagram: {
      title: 'Pod の起動・ヘルスチェック・安全終了ライフサイクル',
      mermaid: `flowchart LR
  INIT["Init Containers<br/>(順次完了)"] --> SIDE["Native Sidecar<br/>(Startup通過)"]
  SIDE --> MAIN["App Container 起動"]
  MAIN --> SP["Startup Probe"]
  SP -->|"成功"| RP["Readiness / Liveness Probe"]
  RP -->|"Ready"| EPS["EndpointSlice 登録"]
  EPS -->|"終了要求"| TERM["Endpoint除外 + preStop → SIGTERM"]
  TERM -->|"GracePeriod超過"| KILL["SIGKILL"]`,
    },
    docs: {
      docSlug: 'concepts/workloads/pods/pod-lifecycle',
      enUrl: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/workloads/pods/pod-lifecycle/',
    },
    x: 774,
    y: 92,
  },
  {
    id: 'replicaset',
    name: 'ReplicaSet',
    subtitle: '指定数のPodレプリカを常時維持',
    category: 'workloads',
    apiGroup: 'apps/v1',
    kindTag: 'API Object',
    summary: [
      'selector に一致する Pod が常に指定数（replicas）稼働している状態を維持するコントローラ。',
      'Pod が異常終了したりノードごと落ちたりすると、不足分を即座に新規作成する。',
      '通常は直接編集せず、上位の Deployment が世代管理（ロールアウト／ロールバック）のために自動生成する。',
    ],
    explanation:
      'ReplicaSet は「指定した Pod テンプレートを N 個保つ」という単機能に徹しています。Deployment を更新すると、Deployment は新しいテンプレート用の ReplicaSet を新しく作り、新 ReplicaSet を徐々にスケールアップ・旧 ReplicaSet をスケールダウンすることでローリングアップデートを実現します。',
    kubectl: [
      { cmd: 'kubectl get rs', desc: 'Deployment配下の世代別ReplicaSetを確認' },
    ],
    docs: {
      docSlug: 'concepts/workloads/controllers/replicaset',
      enUrl: 'https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/workloads/controllers/replicaset/',
    },
    x: 984,
    y: 92,
  },
  {
    id: 'deployment',
    name: 'Deployment',
    subtitle: 'ステートレスアプリの標準デプロイ管理',
    category: 'workloads',
    apiGroup: 'apps/v1',
    kindTag: 'API Object',
    summary: [
      'ステートレスな Web API やフロントエンドを実行する最も標準的なワークロードAPI。',
      '配下の ReplicaSet を制御し、RollingUpdate（無停止更新）や即時 Rollback、リビジョン履歴管理を行う。',
      'maxUnavailable / maxSurge で更新中の同時停止数・追加起動数を細かく制御できる。',
    ],
    explanation:
      'Deployment は Pod を直接管理するのではなく、ReplicaSet を所有・操作する2段構えの構造です。イメージタグや環境変数を変更して apply すると新リビジョンの ReplicaSet が作られ、Readiness Probe が通った新 Pod と入れ替えながら安全に切り替えられます。問題があれば `kubectl rollout undo` で1コマンドで旧 ReplicaSet に戻せます。',
    pitfalls: [
      'spec.selector は作成後に変更不可（Immutable）。変更が必要な場合は再作成が必要。',
      'イメージタグに `:latest` を使うと、Deployment spec の文字列が変わらないためロールアウトが走らない。不変タグやダイジェストを使う。',
    ],
    yaml: {
      title: '標準 Deployment マニフェスト',
      code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-server
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxUnavailable: 0
      maxSurge: 1
  selector:
    matchLabels:
      app: api-server
  template:
    metadata:
      labels:
        app: api-server
    spec:
      containers:
        - name: app
          image: ghcr.io/example/api:v1.2.0
          ports:
            - containerPort: 8080`,
    },
    kubectl: [
      { cmd: 'kubectl rollout status deployment/api-server', desc: 'ローリング更新の進捗を待機・確認' },
      { cmd: 'kubectl rollout history deployment/api-server', desc: 'デプロイ履歴（リビジョン）を表示' },
      { cmd: 'kubectl rollout undo deployment/api-server', desc: '直前の正常リビジョンへロールバック' },
    ],
    diagram: {
      title: 'Deployment → ReplicaSet → Pod の所有階層とローリング更新',
      mermaid: `flowchart TD
  D["Deployment (api-server)"] -->|"所有 (現行 v2)"| RS2["ReplicaSet v2 (replicas: 2)"]
  D -.->|"所有 (旧世代 v1 縮小中)"| RS1["ReplicaSet v1 (replicas: 1)"]
  RS2 --> P1["Pod v2-a"]
  RS2 --> P2["Pod v2-b"]
  RS1 --> P3["Pod v1-a"]`,
    },
    docs: {
      docSlug: 'concepts/workloads/controllers/deployment',
      enUrl: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/workloads/controllers/deployment/',
    },
    x: 564,
    y: 174,
  },
  {
    id: 'statefulset',
    name: 'StatefulSet',
    subtitle: '順序・固定ID・専用ストレージを持つPod管理',
    category: 'workloads',
    apiGroup: 'apps/v1',
    kindTag: 'API Object',
    summary: [
      'DB・分散キュー・キャッシュクラスタなど、個々のPodに固有の識別子と永続データが必要なワークロード向けAPI。',
      'Pod名が `db-0`, `db-1`, `db-2` のように連番で固定され、起動・終了・更新を順序付き（OrderedReady）で行える。',
      'Headless Service と組み合わせて固定DNS名を提供し、volumeClaimTemplates でPodごとに専用PVCを自動作成する。',
    ],
    explanation:
      'Deployment では全Podが交換可能なクローンですが、PostgreSQL のプライマリ/レプリカや Kafka ブローカーでは「各ノードの固有ホスト名」と「再起動しても同じディスクに再接続すること」が必須です。StatefulSet は Pod が再作成されても同じ連番名と同じ PVC を維持し続けます。',
    pitfalls: [
      'StatefulSet をスケールダウン・削除しても、データ保護のため紐づく PVC はデフォルトで自動削除されない（意図せずディスク課金が残りやすい）。',
    ],
    yaml: {
      title: 'StatefulSet（volumeClaimTemplates付き）',
      code: `apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: db
spec:
  serviceName: db-headless
  replicas: 3
  selector:
    matchLabels:
      app: db
  template:
    metadata:
      labels:
        app: db
    spec:
      containers:
        - name: postgres
          image: postgres:17
          volumeMounts:
            - name: data
              mountPath: /var/lib/postgresql/data
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes: ["ReadWriteOnce"]
        resources:
          requests:
            storage: 20Gi`,
    },
    kubectl: [
      { cmd: 'kubectl get sts,pvc', desc: 'StatefulSetと連番PVCの紐づきを確認' },
    ],
    diagram: {
      title: 'StatefulSet の固定ID・Headless DNS・専用PVC構成',
      mermaid: `flowchart TD
  HL["Headless Service (db-headless)"] --> P0["db-0<br/>db-0.db-headless.default.svc"]
  HL --> P1["db-1<br/>db-1.db-headless.default.svc"]
  P0 --> PVC0[("PVC: data-db-0")]
  P1 --> PVC1[("PVC: data-db-1")]`,
    },
    docs: {
      docSlug: 'concepts/workloads/controllers/statefulset',
      enUrl: 'https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/workloads/controllers/statefulset/',
    },
    x: 774,
    y: 174,
  },
  {
    id: 'daemonset',
    name: 'DaemonSet',
    subtitle: '全Node（または対象Node群）に1つずつ配置',
    category: 'workloads',
    apiGroup: 'apps/v1',
    kindTag: 'API Object',
    summary: [
      'クラスタ内のすべての（または指定ラベルを満たす）Nodeに必ず1つずつ Pod を常駐させるワークロード。',
      '新しい Node がクラスタに追加されると自動で Pod が配置され、Node 削除時に一緒に片付けられる。',
      'ログ収集（Fluent Bit）、メトリクス収集（Node Exporter）、CNIエージェント、kube-proxy などの基盤系に多用される。',
    ],
    explanation:
      'ノード単位で常駐させたいインフラ系エージェントを管理する仕組みです。`nodeSelector` や `affinity` を指定すれば「GPUノードだけ」「ストレージノードだけ」といった部分集合への1対1配置も可能です。',
    yaml: {
      title: 'DaemonSet 最小例（ログ収集エージェント）',
      code: `apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: log-collector
spec:
  selector:
    matchLabels:
      app: log-collector
  template:
    metadata:
      labels:
        app: log-collector
    spec:
      containers:
        - name: fluent-bit
          image: fluent/fluent-bit:3.1`,
    },
    kubectl: [
      { cmd: 'kubectl get ds -A', desc: '全NamespaceのDaemonSet配置数を確認' },
    ],
    docs: {
      docSlug: 'concepts/workloads/controllers/daemonset',
      enUrl: 'https://kubernetes.io/docs/concepts/workloads/controllers/daemonset/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/workloads/controllers/daemonset/',
    },
    x: 984,
    y: 174,
  },
  {
    id: 'job',
    name: 'Job',
    subtitle: '正常終了まで実行を保証するバッチ処理',
    category: 'workloads',
    apiGroup: 'batch/v1',
    kindTag: 'API Object',
    summary: [
      'DBマイグレーションやデータ集計など「終わるまで実行する（Run-to-completion）」タスク用のワークロード。',
      'Podが失敗した場合は `backoffLimit` まで自動リトライし、指定回数（completions）の正常終了を保証する。',
      '`parallelism` で並列実行数を、`ttlSecondsAfterFinished` で終了後の自動削除時間を制御できる。',
    ],
    explanation:
      'Deployment はコンテナが終了コード 0 で終わっても「異常停止」とみなして再起動し続けます。一方 Job は `restartPolicy: Never` または `OnFailure` を必須とし、終了コード 0 で完了したら停止状態を維持します。',
    yaml: {
      title: 'Job マニフェスト例（DBマイグレーション）',
      code: `apiVersion: batch/v1
kind: Job
metadata:
  name: db-migrate
spec:
  backoffLimit: 3
  ttlSecondsAfterFinished: 3600
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: ghcr.io/example/api:v1.2.0
          command: ["./migrate", "up"]`,
    },
    kubectl: [
      { cmd: 'kubectl get jobs', desc: 'Jobの完了数・経過時間を確認' },
      { cmd: 'kubectl logs job/db-migrate', desc: 'Job配下Podの実行ログを表示' },
    ],
    docs: {
      docSlug: 'concepts/workloads/controllers/job',
      enUrl: 'https://kubernetes.io/docs/concepts/workloads/controllers/job/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/workloads/controllers/job/',
    },
    x: 564,
    y: 256,
  },
  {
    id: 'cronjob',
    name: 'CronJob',
    subtitle: 'Cron式でJobを定期実行',
    category: 'workloads',
    apiGroup: 'batch/v1',
    kindTag: 'API Object',
    summary: [
      'Unix の crontab と同じスケジュール書式で、定期的に Job オブジェクトを生成・実行する上位API。',
      '`concurrencyPolicy`（Allow / Forbid / Replace）により、前回実行が終わっていないときの重複挙動を制御できる。',
      '`timeZone` フィールドで `Asia/Tokyo` のようにタイムゾーンを明示指定できる。',
    ],
    explanation:
      'CronJob は直接 Pod を作るのではなく、スケジュール時刻ごとに Job を生成します。生成された Job や Pod の履歴は `successfulJobsHistoryLimit` / `failedJobsHistoryLimit` の件数だけ保持されます。障害や再スケジュール時に多重起動しても安全なよう、処理自体はべき等（Idempotent）に設計するのが鉄則です。',
    yaml: {
      title: 'CronJob マニフェスト例',
      code: `apiVersion: batch/v1
kind: CronJob
metadata:
  name: nightly-report
spec:
  schedule: "0 3 * * *"
  timeZone: "Asia/Tokyo"
  concurrencyPolicy: Forbid
  jobTemplate:
    spec:
      template:
        spec:
          restartPolicy: OnFailure
          containers:
            - name: report
              image: ghcr.io/example/report:v1`,
    },
    kubectl: [
      { cmd: 'kubectl create job --from=cronjob/nightly-report manual-run', desc: 'CronJobから手動で即時Job実行' },
    ],
    docs: {
      docSlug: 'concepts/workloads/controllers/cron-jobs',
      enUrl: 'https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/workloads/controllers/cron-jobs/',
    },
    x: 774,
    y: 256,
  },
  {
    id: 'init-sidecar',
    name: 'Init & Sidecar Containers',
    subtitle: '起動前処理とネイティブSidecar管理',
    category: 'workloads',
    apiGroup: 'v1 (PodSpec)',
    kindTag: 'Concept',
    summary: [
      'Init Containers はメインコンテナ起動前に順番に1つずつ実行され、すべて正常終了して初めてアプリが起動する。',
      'Kubernetes 1.29+ で標準化された Native Sidecar は `initContainers` に `restartPolicy: Always` を指定して定義する。',
      'Native Sidecar はアプリより先に起動し、終了時はアプリ終了後に自動停止するため、Job 内のプロキシ残存問題を根本解決した。',
    ],
    explanation:
      '従来はメインコンテナと同じ `containers` 配列にログ転送や Envoy プロキシを並べていたため、「起動順序が保証されない」「Job が終わってもサイドカーが終了せず Pod が Completed にならない」という悩みがありました。Native Sidecar により起動順・終了順が Pod ライフサイクルにネイティブ統合されました。',
    yaml: {
      title: 'Native Sidecar (restartPolicy: Always) 設定例',
      code: `spec:
  initContainers:
    - name: log-sidecar
      image: fluent/fluent-bit:3.1
      restartPolicy: Always
      startupProbe:
        httpGet:
          path: /api/v1/health
          port: 2020
  containers:
    - name: app
      image: ghcr.io/example/api:v1.2.0`,
    },
    docs: {
      docSlug: 'concepts/workloads/pods/sidecar-containers',
      enUrl: 'https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/workloads/pods/sidecar-containers/',
    },
    x: 984,
    y: 256,
  },
  {
    id: 'ephemeral-containers',
    name: 'Ephemeral Containers',
    subtitle: '稼働中Podへ一時注入するデバッグコンテナ',
    category: 'workloads',
    apiGroup: 'v1 (Pod subresource)',
    kindTag: 'Mechanism',
    summary: [
      'シェルや curl が入っていない distroless / scratch コンテナを調査するため、稼働中の Pod へ一時コンテナを動的に追加できる。',
      '`kubectl debug` コマンドから利用し、対象コンテナのプロセス空間（`--target`）やネットワーク空間を共有して診断できる。',
      '本番イメージを肥大化・脆弱化させずに障害調査力を維持できるセキュリティベストプラクティス。',
    ],
    explanation:
      '通常 Pod の `containers` は起動後に追加・削除できませんが、`ephemeralcontainers` サブリソース経由なら一時診断用コンテナ（例: `nicolaka/netshoot` や `busybox`）を後から差し込めます。対象Podを再起動せずにパケットキャプチャやプロセス調査を行えるのが強力な点です。',
    kubectl: [
      { cmd: 'kubectl debug -it <pod> --image=busybox:1.36 --target=<container>', desc: '対象コンテナのPID空間を共有してデバッグ接続' },
      { cmd: 'kubectl debug node/<node-name> -it --image=ubuntu', desc: 'ノードのホストFSにアクセスするデバッグPod起動' },
    ],
    docs: {
      docSlug: 'concepts/workloads/pods/ephemeral-containers',
      enUrl: 'https://kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/workloads/pods/ephemeral-containers/',
    },
    x: 564,
    y: 338,
  },

  // ===================== Scheduling & Scaling (6) =====================
  {
    id: 'labels-selectors',
    name: 'Labels & Selectors',
    subtitle: 'Kubernetes全体の疎結合な紐づけ基盤',
    category: 'scheduling',
    apiGroup: 'v1 (ObjectMeta)',
    kindTag: 'Concept',
    summary: [
      'あらゆるオブジェクトに付与できる Key-Value タグ（Labels）と、条件一致で対象を抽出する仕組み（Selectors）。',
      'Service → Pod、Deployment → Pod、NetworkPolicy → Pod など、Kubernetes のほとんどのリレーションはラベル選択で結ばれる。',
      'Annotations は機械・ツール向けの非検索メタデータ（設定や説明）として使い分ける。',
    ],
    explanation:
      'Kubernetes が固定のIPやホスト名に依存せず動的に構成を組めるのは、Labels & Selectors による疎結合なグルーピングのおかげです。推奨ラベル（`app.kubernetes.io/name`, `app.kubernetes.io/component` 等）を統一しておくと、運用ツールや監視ダッシュボードでの集計が一気に楽になります。',
    kubectl: [
      { cmd: 'kubectl get pods -l app=api-server,env=prod --show-labels', desc: 'ラベル条件でPodを絞り込み表示' },
    ],
    docs: {
      docSlug: 'concepts/overview/working-with-objects/labels',
      enUrl: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/overview/working-with-objects/labels/',
    },
    x: 1264,
    y: 92,
  },
  {
    id: 'resources',
    name: 'Requests & Limits',
    subtitle: 'CPU/メモリ予約量・上限とQoSクラス',
    category: 'scheduling',
    apiGroup: 'v1 (Container)',
    kindTag: 'Concept',
    summary: [
      'Requests は「最低限保証してほしい量（スケジューラの判断基準）」、Limits は「超えてはいけない上限（cgroup強制）」。',
      'CPU上限を超えるとスロットリング（速度低下）、Memory上限を超えると OOMKilled（即強制終了）になる。',
      '設定の組み合わせで Pod の QoS クラス（Guaranteed / Burstable / BestEffort）が決まり、ノード逼迫時の強制退去（Eviction）優先度に影響する。',
    ],
    explanation:
      '安定運用で最重要な設定のひとつです。Requests == Limits（CPUとメモリ両方）の Pod は `Guaranteed` となり最後にしか退去されません。メモリは圧縮できないリソースのため Limits を超えると即 OOMKill されますが、CPU Limits は過剰に厳しくするとレイテンシ悪化（CFSスロットリング）の原因になるため、本番設計では慎重にチューニングします。',
    pitfalls: [
      'Requests を設定しないとスケジューラが「消費量ゼロ」とみなして1ノードに過密配置し、連鎖 OOM を引き起こす。',
    ],
    yaml: {
      title: 'Guaranteed QoS のリソース設定例',
      code: `resources:
  requests:
    cpu: "500m"
    memory: "512Mi"
  limits:
    cpu: "500m"
    memory: "512Mi"`,
    },
    kubectl: [
      { cmd: 'kubectl top pods --containers', desc: 'コンテナ別の実CPU・メモリ使用量を確認' },
    ],
    docs: {
      docSlug: 'concepts/configuration/manage-resources-containers',
      enUrl: 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/configuration/manage-resources-containers/',
    },
    x: 1474,
    y: 92,
  },
  {
    id: 'taints-tolerations',
    name: 'Taints & Tolerations',
    subtitle: '特定NodeへのPod配置を拒否・許容',
    category: 'scheduling',
    apiGroup: 'v1 (Node/PodSpec)',
    kindTag: 'Concept',
    summary: [
      'Node 側に「汚れ（Taint）」を付け、対応する「許容（Toleration）」を持たない Pod の配置を弾く仕組み。',
      '効果は NoSchedule（新規配置不可）、PreferNoSchedule（極力避ける）、NoExecute（既存Podも退去）の3種類。',
      'GPU専用ノード・Control Planeノード・障害ノードからの自動退去（node.kubernetes.io/unreachable）に活用される。',
    ],
    explanation:
      'Affinity が「Pod を特定ノードへ引き寄せる」のに対し、Taints & Tolerations は「Node が不要な Pod を寄せ付けない」ための仕組みです。GPUノードを ML ワークロード専用にしたい場合は、GPUノードに Taint を付け、ML Pod 側に Toleration と nodeSelector/Affinity の両方を設定します（Toleration だけでは別ノードに配置される可能性があるため）。',
    yaml: {
      title: 'GPUノード用 Toleration 例',
      code: `tolerations:
  - key: "nvidia.com/gpu"
    operator: "Exists"
    effect: "NoSchedule"`,
    },
    kubectl: [
      { cmd: 'kubectl taint nodes gpu-node-1 nvidia.com/gpu=true:NoSchedule', desc: 'ノードに Taint を付与' },
    ],
    docs: {
      docSlug: 'concepts/scheduling-eviction/taint-and-toleration',
      enUrl: 'https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/scheduling-eviction/taint-and-toleration/',
    },
    x: 1264,
    y: 182,
  },
  {
    id: 'affinity',
    name: 'Affinity & TopologySpread',
    subtitle: 'Node/Pod間の引力・斥力とAZ分散配置',
    category: 'scheduling',
    apiGroup: 'v1 (PodSpec)',
    kindTag: 'Concept',
    summary: [
      'Node Affinity はノードラベル条件で配置先を選び、Pod Affinity / Anti-Affinity は他Podとの同居・分離を制御する。',
      '必須条件（requiredDuringScheduling...）と優先条件（preferredDuringScheduling...）を使い分けられる。',
      'TopologySpreadConstraints を使うと、複数 AZ や複数ノードへ Pod を均等に分散配置でき可用性が高まる。',
    ],
    explanation:
      '単一AZ障害でもサービスを止めないために、本番の Deployment では `topologySpreadConstraints`（`topologyKey: topology.kubernetes.io/zone`）や `podAntiAffinity` を設定するのが標準プラクティスです。',
    yaml: {
      title: 'AZ均等分散（TopologySpreadConstraints）例',
      code: `topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: topology.kubernetes.io/zone
    whenUnsatisfiable: DoNotSchedule
    labelSelector:
      matchLabels:
        app: api-server`,
    },
    docs: {
      docSlug: 'concepts/scheduling-eviction/assign-pod-node',
      enUrl: 'https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/scheduling-eviction/assign-pod-node/',
    },
    x: 1474,
    y: 182,
  },
  {
    id: 'hpa',
    name: 'HorizontalPodAutoscaler',
    subtitle: 'メトリクスに応じたPod数の自動増減',
    category: 'scheduling',
    apiGroup: 'autoscaling/v2',
    kindTag: 'API Object',
    summary: [
      'CPU使用率・メモリ使用量・カスタム/外部メトリクスに基づき、Deployment や StatefulSet の replicas を自動調整する。',
      'CPU/メモリ比率計算には対象コンテナの `resources.requests` とクラスタ内の Metrics Server が必須。',
      '`behavior` フィールドでスケールダウン時の急激な増減（フラッピング）を抑える安定化ウィンドウを設定できる。',
    ],
    explanation:
      'HPA コントローラは既定で 15 秒ごとにメトリクスを取得し、`目標レプリカ数 = ceil(現在レプリカ数 × 現在値 / 目標値)` でスケール量を算出します。HTTP リクエスト数やキュー長でスケールしたい場合は Custom Metrics API や KEDA と組み合わせます。',
    pitfalls: [
      'HPA を使う Deployment のマニフェストに `spec.replicas` を固定記載したまま Argo CD 等で同期すると、HPA が増やした台数を元に戻してしまう。',
    ],
    yaml: {
      title: 'HPA (autoscaling/v2) マニフェスト例',
      code: `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api-server-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: api-server
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70`,
    },
    kubectl: [
      { cmd: 'kubectl get hpa -w', desc: 'HPAの現在メトリクスとレプリカ推移をリアルタイム監視' },
    ],
    diagram: {
      title: 'HPA オートスケール制御ループ',
      mermaid: `flowchart LR
  MS["Metrics Server / Custom Metrics"] -->|"15秒ごとに取得"| HPA["HPA Controller"]
  HPA -->|"desiredReplicas算出"| DEP["Deployment / StatefulSet (scaleサブリソース)"]
  DEP -->|"Pod増減"| PODS["Pod 群"]
  PODS -.->|"使用率計測 (kubelet)"| MS`,
    },
    docs: {
      docSlug: 'concepts/workloads/autoscaling/horizontal-pod-autoscale',
      enUrl: 'https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/',
    },
    x: 1264,
    y: 272,
  },
  {
    id: 'pdb',
    name: 'PodDisruptionBudget',
    subtitle: 'メンテナンス時の同時停止Pod数を制限',
    category: 'scheduling',
    apiGroup: 'policy/v1',
    kindTag: 'API Object',
    summary: [
      'ノードアップグレード（drain）や Cluster Autoscaler 縮小などの「計画的な停止（Voluntary Disruption）」からアプリ可用性を守る。',
      '`minAvailable`（最低稼働数）または `maxUnavailable`（最大同時停止数）で保護ラインを定義する。',
      'ハードウェア障害や OOM など「非計画的な停止」は防げない点に注意。',
    ],
    explanation:
      'PDB がないと、クラスタのノード入れ替え時に Deployment の全 Pod が同時に退去してサービス断が起きることがあります。PDB を設定しておくと、Eviction API が「これ以上止めると minAvailable を割る」と判断した際に退去を待機させ、代替 Pod が Ready になってから次を退去します。',
    pitfalls: [
      'replicas: 1 のワークロードに `minAvailable: 1` や `maxUnavailable: 0` を設定すると、ノード drain が永遠にブロックされる。',
    ],
    yaml: {
      title: 'PDB マニフェスト例',
      code: `apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: api-server-pdb
spec:
  minAvailable: 2
  selector:
    matchLabels:
      app: api-server`,
    },
    kubectl: [
      { cmd: 'kubectl get pdb', desc: 'ALLOWED DISRUPTIONS（現在退去可能数）を確認' },
    ],
    docs: {
      docSlug: 'concepts/workloads/pods/disruptions',
      enUrl: 'https://kubernetes.io/docs/concepts/workloads/pods/disruptions/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/workloads/pods/disruptions/',
    },
    x: 1474,
    y: 272,
  },
  {
    id: 'resource-quota',
    name: 'ResourceQuota & LimitRange',
    subtitle: 'Namespace単位の総量上限とデフォルト枠注入',
    category: 'scheduling',
    apiGroup: 'v1',
    kindTag: 'API Object',
    summary: [
      'ResourceQuota は Namespace 全体で消費できる CPU・メモリ総量や Pod / PVC / LoadBalancer の上限数を強制する。',
      'LimitRange はコンテナ単体の最小・最大サイズや、未指定時のデフォルト Requests / Limits を Admission 時に自動補完する。',
      'マルチテナントクラスタで1つのチームがクラスタ資源を食い尽くす（Noisy Neighbor）のを防ぐ基本ガバナンス。',
    ],
    explanation:
      'ResourceQuota を設定した Namespace では、Requests/Limits が未設定の Pod は作成拒否されます。そのため実務では必ず LimitRange とセットで導入し、開発者が書き忘れても安全なデフォルト値が自動注入されるように設計します。',
    yaml: {
      title: 'ResourceQuota マニフェスト例',
      code: `apiVersion: v1
kind: ResourceQuota
metadata:
  name: team-a-quota
  namespace: team-a
spec:
  hard:
    requests.cpu: "8"
    requests.memory: 16Gi
    limits.cpu: "16"
    limits.memory: 32Gi
    pods: "40"`,
    },
    kubectl: [
      { cmd: 'kubectl describe resourcequota -n <ns>', desc: 'Namespace の Quota 使用量と上限を確認' },
    ],
    docs: {
      docSlug: 'concepts/policy/resource-quotas',
      enUrl: 'https://kubernetes.io/docs/concepts/policy/resource-quotas/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/policy/resource-quotas/',
    },
    x: 1684,
    y: 92,
  },
  {
    id: 'priority-preemption',
    name: 'PriorityClass & Preemption',
    subtitle: '重要Podの優先配置と低優先Podの追い出し',
    category: 'scheduling',
    apiGroup: 'scheduling.k8s.io/v1',
    kindTag: 'API Object',
    summary: [
      'Pod に優先度（数値が大きいほど高優先）を与え、キュー待ち時のスケジューリング順と逼迫時の追い出し順を決める。',
      '空きノードがない場合、kube-scheduler は高優先 Pod のために低優先 Pod を退去（Preemption）させて枠を空けられる。',
      'CoreDNS や CNI 等の基盤 Pod は `system-cluster-critical` / `system-node-critical` で最優先保護されている。',
    ],
    explanation:
      '本番トラフィックを捌く API と、多少遅れてもよいバッチ処理を同居させるクラスタで威力を発揮します。バッチ側を低優先・`preemptionPolicy: Never` にしておけば、スパイク時にバッチが本番 API を追い出す事故を防げます。',
    yaml: {
      title: 'PriorityClass 定義例',
      code: `apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: high-priority-api
value: 100000
globalDefault: false
description: "本番ユーザー向けAPIの優先配置用"`,
    },
    docs: {
      docSlug: 'concepts/scheduling-eviction/pod-priority-preemption',
      enUrl: 'https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/scheduling-eviction/pod-priority-preemption/',
    },
    x: 1684,
    y: 182,
  },
  {
    id: 'vpa-cluster-autoscaler',
    name: 'VPA & Cluster Autoscaler',
    subtitle: 'Podの縦スケールとWorker Node自動増減',
    category: 'scheduling',
    apiGroup: 'Autoscaling',
    kindTag: 'Ecosystem / API',
    summary: [
      'VPA（VerticalPodAutoscaler）は実使用量に基づきコンテナの CPU / Memory Requests・Limits を自動適正化する（縦スケール）。',
      'Cluster Autoscaler や Karpenter は、リソース不足で Pending になった Pod を検知してクラウド上の Worker Node を自動追加する。',
      '実務の王道は「HPA（Pod横スケール）＋ Cluster Autoscaler / Karpenter（Node自動増減）」の2層連携。',
    ],
    explanation:
      'HPA が Pod を増やしても Node の空き容量が尽きれば Pending になります。その Pending をトリガに Node を増やすのが Cluster Autoscaler / Karpenter です。また VPA は `UpdateMode: "Off"`（レコメンドのみ）で動かして適切な Requests を見積もる用途でも非常によく使われます。',
    docs: {
      docSlug: 'concepts/workloads/autoscaling/vertical-pod-autoscale',
      enUrl: 'https://kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/',
    },
    x: 1684,
    y: 272,
  },
];
