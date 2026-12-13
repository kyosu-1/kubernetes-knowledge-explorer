export interface DesignPrinciple {
  id: string;
  number: string;
  title: string;
  question: string;
  tagline: string;
  body: string[];
  misconception: {
    myth: string;
    reality: string;
  }[];
  diagram?: {
    title: string;
    mermaid: string;
  };
  relatedNodeIds: string[];
}

export interface FailureScenario {
  id: string;
  title: string;
  trigger: string;
  stillWorks: string[];
  stopsWorking: string[];
  timeline: string[];
  essence: string;
  relatedNodeIds: string[];
}

export interface DeepInsight {
  whyItExists: string;
  underTheHood: string;
  mentalModel: string;
}

export const DESIGN_PRINCIPLES: DesignPrinciple[] = [
  {
    id: 'reconciliation-loop',
    number: '01',
    title: '宣言的 API と Level-Triggered 制御ループ',
    question: 'なぜ「Pod を 1 個増やせ」ではなく「replicas: 3」と書くのか？',
    tagline: 'サーモスタットと同じ「状態ベース収束」が、分散システムの壊れやすさを吸収する',
    body: [
      '命令型（Imperative）な自動化スクリプトは「今 2 台だから +1 台作成する」と手順を指示します。しかしネットワーク瞬断やリトライが起きると「2回実行されて 4 台になる」「途中で落ちて中途半端な状態が残る」といった不整合が必ず発生します。',
      'Kubernetes はすべてのコントローラを「Level-Triggered（現在の状態と望ましい状態の差分だけを見て行動する）」として設計しています。部屋のエアコンのサーモスタットが「温度を1度下げろ」ではなく「常に24℃に保つ」と動くのと同じです。',
      '各オブジェクトは人間・上位コントローラが書く `spec`（あるべき姿）と、現場コンポーネントが観測して書き戻す `status`（今の姿）を厳密に分離しています。コントローラは無限ループで `Observe（観測）→ Diff（差分計算）→ Act（収束操作）` を回し続けるため、途中の通知を1回取りこぼしても、プロセスがクラッシュして再起動しても、必ず最終状態へ自己修復されます。',
    ],
    misconception: [
      {
        myth: 'kubectl apply はクラスタに「コンテナを起動せよ」という命令を実行するコマンドだ',
        reality: 'apply が行うのは etcd に「望ましい状態（Spec）」を書き込むだけ。実際の起動は別々のコントローラ群が非同期に差分を埋めた結果として起きる。',
      },
      {
        myth: 'コントローラはイベント（作成通知）を1回逃すと同期が壊れる',
        reality: 'イベントは「そろそろ確認しよう」というきっかけ（最適化）に過ぎず、判断自体は常に最新の状態（Level）を見て行うため、定期リシンクで必ず自己回復する。',
      },
    ],
    diagram: {
      title: 'Edge-Triggered（イベント依存）vs Level-Triggered（状態収束）',
      mermaid: `flowchart LR
  SPEC["Desired State (Spec)<br/>replicas: 3"] --> DIFF{"差分比較<br/>Actual vs Desired"}
  ACTUAL["Actual State (Status)<br/>稼働中 Pod: 2"] --> DIFF
  DIFF -->|"不足あり (+1)"| ACT["Act: Pod を 1 つ作成"]
  ACT -->|"状態変化"| ACTUAL
  DIFF -->|"一致"| IDLE["何もしない (収束完了)"]`,
    },
    relatedNodeIds: ['controller-manager', 'deployment', 'replicaset', 'operator', 'kubectl'],
  },
  {
    id: 'watch-optimistic-lock',
    number: '02',
    title: 'List-Watch・Informer・楽観ロック（resourceVersion）',
    question: '分散ロックなしで数十のコントローラが同時に同じクラスタを触っても壊れない理由は？',
    tagline: 'etcd の MVCC revision が、高スケーラブルな通知と CAS 更新を同時に成立させている',
    body: [
      'Kubernetes では kube-scheduler、controller-manager、kubelet、さらに各種 Operator が同時に kube-apiserver を読み書きします。もし分散ロック（悲観ロック）を使えば、1つのコンポーネントの遅延やハングでクラスタ全体が停止してしまいます。',
      '代わりに Kubernetes は全オブジェクトに単調増加する `metadata.resourceVersion`（実体は etcd の MVCC Revision 番号）を持たせ、楽観的同時実行制御（CAS: Compare-And-Swap）を行います。更新時に「自分が読んだ時の `resourceVersion` と変わっていれば `409 Conflict` で拒否」し、コントローラは最新を読み直して再計算します。',
      'また、各コントローラが毎秒全 Pod をポーリング（List）すると apiserver と etcd が即パンクします。そのため起動時に1回だけ `List` して `resourceVersion` を取得し、以降は「そのバージョン以降の差分ストリーム」を `Watch`（HTTP/2 長寿命コネクション）で受け取ってローカルのメモリキャッシュ（SharedInformer）を最新化し続ける構造になっています。',
    ],
    misconception: [
      {
        myth: 'コントローラは Reconcile のたびに kube-apiserver へ GET リクエストを投げている',
        reality: '通常の読み取りはローカルの Informer キャッシュからメモリ参照で即答し、書き込み時だけ apiserver へ送る。これで数千ノード規模でも耐えられる。',
      },
      {
        myth: '409 Conflict エラーは致命的なバグである',
        reality: '楽観ロックが正常に衝突を防いだ証拠。コントローラは WorkQueue へ戻して最新状態でリトライするのが正常動作。',
      },
    ],
    diagram: {
      title: 'etcd MVCC → apiserver Watch → Informer キャッシュ＆CAS更新',
      mermaid: `sequenceDiagram
  participant ETCD as etcd (MVCC rev=100)
  participant API as kube-apiserver
  participant INF as Controller (SharedInformer)
  INF->>API: 1. LIST pods (初回全量取得)
  API->>ETCD: Range Read
  ETCD-->>API: Pods + rev=100
  API-->>INF: ローカルキャッシュ構築 (rv=100)
  INF->>API: 2. WATCH pods?resourceVersion=100
  Note over ETCD,API: 他コンポーネントが更新 (rev=101)
  ETCD-->>API: Diff Event (rev=101)
  API-->>INF: Watch Push → キャッシュ更新
  INF->>API: 3. UPDATE (rv=101 で楽観ロック更新)
  API-->>INF: 200 OK (他と競合したら 409 Conflict → 再試行)`,
    },
    relatedNodeIds: ['apiserver', 'etcd', 'controller-manager', 'scheduler', 'kubelet'],
  },
  {
    id: 'linux-primitives',
    number: '03',
    title: '「コンテナは実在しない」— Linux カーネルへの還元',
    question: 'Pod・リソース上限・localhost 共有の裏側で OS は何をしているのか？',
    tagline: '抽象化の皮を剥ぐと、すべては Linux のプロセス・Namespaces・cgroups に行き着く',
    body: [
      '「コンテナ」という独立した仮想マシンが OS の中に存在するわけではありません。実体は「Linux カーネルの隔離機能（Namespaces）で視界を制限し、資源制御機能（cgroups）で CPU/メモリ枠をはめた、ただの通常プロセス」です。',
      'では「Pod」とは OS レベルで何でしょうか？kubelet（CRI）が Pod を作るとき、最初に何もしない軽量な **`pause`（Infra）コンテナ** を1つ起動し、専用の **Network Namespace（IP・NIC・ポート空間）** と IPC Namespace を確保します。その後でアプリコンテナやサイドカーを起動するとき、同じ `pause` コンテナの Network Namespace に合流させます。',
      'これが「同一 Pod 内の別コンテナ同士が `localhost` で通信でき、同じ IP を共有しつつ、ファイルシステム（Mount NS）やプロセス一覧（PID NS）は分離されている」理由そのものです。メモリ上限超過で起きる `OOMKilled (Exit 137)` も、Kubernetes が独自に殺しているのではなく Linux カーネルの OOM Killer が cgroup の上限超過を検知して `SIGKILL` を送った結果です。',
    ],
    misconception: [
      {
        myth: 'コンテナは軽量な仮想マシン（独自カーネル付き）である',
        reality: '同一ノード上の全 Pod はホストの 1 つの Linux カーネルを共有する通常プロセス群（VM隔離が必要な場合のみ Kata Containers 等を RuntimeClass で使う）。',
      },
      {
        myth: 'Pod の IP アドレスはメインアプリコンテナが持っている',
        reality: 'pause コンテナが保持する Network Namespace に付いている。だからメインコンテナがクラッシュして再起動しても Pod の IP は変わらない。',
      },
    ],
    diagram: {
      title: 'Pod の正体：pause コンテナと Linux Namespaces / cgroups の共有構造',
      mermaid: `flowchart TD
  subgraph POD["Pod (1つの Network / IPC Namespace を共有)"]
    PAUSE["pause コンテナ<br/>IP: 10.244.1.12 / lo / eth0 を保持"]
    subgraph C1["App Container (独自 MNT / PID NS)"]
      P1["Process: api-server (:8080)<br/>cgroup: mem<=512Mi, cpu<=500m"]
    end
    subgraph C2["Sidecar Container (独自 MNT / PID NS)"]
      P2["Process: envoy (:15001)<br/>localhost:8080 へ直接通信可能"]
    end
    PAUSE --- C1
    PAUSE --- C2
  end
  KERNEL["Host Linux Kernel (Namespaces / cgroups v2 / OverlayFS / Netfilter・eBPF)"]
  POD --> KERNEL`,
    },
    relatedNodeIds: ['cgroups-namespaces', 'cri', 'pod', 'resources', 'security-context', 'ephemeral-containers'],
  },
  {
    id: 'async-race-conditions',
    number: '04',
    title: '非同期・結果整合性が生む「レース条件」の本質',
    question: 'なぜ無停止デプロイで preStop に sleep を入れると 502 エラーが消えるのか？',
    tagline: '「Pod 終了」と「ルート削除」は直列ではなく並列に走る — 分散システム最大の落とし穴',
    body: [
      'ローリングアップデートで旧 Pod を削除するとき、多くの人は「① まず Service から旧 Pod を外す → ② 新規通信がゼロになったら SIGTERM を送る」と直列に動くと想像します。しかし実際は違います。',
      'apiserver が Pod に `deletionTimestamp` を記録した瞬間、**2つの処理が完全に並列（非同期）にスタート**します。',
      '【経路A】対象ノードの `kubelet` が削除を検知し、即座にコンテナへ `SIGTERM` を送って終了処理を開始します。\n【経路B】`EndpointSlice` コントローラが Pod をリストから除外し、さらに全ノードの `kube-proxy` や外部の Ingress/Gateway Controller がそれを Watch して転送ルール（iptables/eBPF/Envoy）から消します。',
      'ここで経路A（ミリ秒）が経路B（数百ミリ秒〜数秒）より先に完了すると、まだ転送ルールが残っている他ノードや LB から終了済み Pod へリクエストが飛んで **502 Bad Gateway / Connection Reset** が発生します。`preStop` フックで数秒（例: 5〜10秒）待機してから `SIGTERM` を受け取るようにすると、経路Bの伝播完了を待ってから安全にプロセスを閉じられるのです。',
    ],
    misconception: [
      {
        myth: 'Kubernetes が自動で「通信が完全に来なくなってから」SIGTERM を送ってくれる',
        reality: 'EndpointSlice からの除外と kubelet の SIGTERM 送信は非同期並列。高トラフィック本番では preStop + Graceful Shutdown が必須。',
      },
      {
        myth: 'Service の削除や更新はクラスタ全ノードに一瞬（ゼロ遅延）で反映される',
        reality: 'Watch 経由の「結果整合性（Eventual Consistency）」で各ノードへ伝播するため、常にわずかなラグがある前提で設計する。',
      },
    ],
    diagram: {
      title: 'Pod 削除時の非同期レース条件（なぜ preStop 待機が効くのか）',
      mermaid: `sequenceDiagram
  participant API as kube-apiserver
  participant K as kubelet (Pod終了経路)
  participant EPS as EndpointSlice / kube-proxy / LB
  API->>K: deletionTimestamp 設定を通知 (並列開始!)
  API->>EPS: deletionTimestamp 設定を通知 (並列開始!)
  Note over K: preStop: sleep 5 (ここで数秒待つ!)
  EPS->>EPS: EndpointSlice から除外 → 全Node/LBの転送ルール更新完了
  Note over K: 待機後に SIGTERM 送信 → 処理中リクエスト完遂 → Exit 0`,
    },
    relatedNodeIds: ['container-lifecycle', 'endpointslice', 'kube-proxy', 'deployment', 'pdb'],
  },
  {
    id: 'control-vs-data-plane',
    number: '05',
    title: 'Control Plane と Data Plane の分離 ＆ Raft Quorum',
    question: 'kube-apiserver が落ちたら本番サービスは即停止するのか？なぜ etcd は奇数台なのか？',
    tagline: '「判断（変更）」と「実行（通信）」を分離することで、Control Plane 障害でも既存トラフィックは生き残る',
    body: [
      'Kubernetes アーキテクチャで最も心強い設計の一つが、**Control Plane（クラスタの変更・判断）と Data Plane（既存 Pod の実行・通信）の分離**です。',
      '仮に kube-apiserver や etcd が一時的に全停止しても、各 Worker Node で既に動いているコンテナプロセス（CRI）、ノード上に書き込まれたネットワーク転送ルール（kube-proxy / Cilium）、CoreDNS、Ingress/Envoy は**そのまま動き続け、既存ユーザーへのレスポンスは途切れません**。止まるのは「新規デプロイ・オートスケール・障害Podの再作成・設定変更」などの状態変更系だけです。',
      '一方、状態保存を担う etcd は分散合意アルゴリズム **Raft** を使い、過半数（Quorum = `⌊N/2⌋ + 1`）の合意が取れたときだけ書き込みを許可して Split Brain（脳分裂によるデータ破壊）を防ぎます。3台なら2台（1台故障OK）、4台でも過半数は3台（同じく1台故障までしか耐えられない！）のため、偶数台にするメリットはなく **3台または5台の奇数構成** が鉄則になります。',
    ],
    misconception: [
      {
        myth: 'kube-apiserver が落ちると、すべてのリクエストが止まってサービス全断になる',
        reality: 'Data Plane（Pod / kube-proxy / CNI / Ingress）は apiserver なしで動き続ける。ただし新規スケーリングや自己修復は止まるため早期復旧は必要。',
      },
      {
        myth: 'etcd を 3台から 4台に増やすと耐障害性が上がる',
        reality: '3台のQuorumは2（1台障害OK）、4台のQuorumは3（同じく1台障害OK）。むしろ4台は1台増えた分だけ故障確率と合意遅延が増えて損になる。',
      },
    ],
    diagram: {
      title: 'Control Plane 停止時の影響分離（判断層 vs 実行・通信層）',
      mermaid: `flowchart TD
  subgraph CP["Control Plane (変更・自己修復・スケール)"]
    API["kube-apiserver"] <--> ETCD[("etcd (Raft Quorum)")]
    SCHED["scheduler / controller-manager"] --> API
  end
  subgraph DP["Data Plane (既存トラフィック・実行中コンテナ)"]
    GW["Gateway / Ingress"] --> PROXY["kube-proxy / Cilium (既存ルール)"]
    PROXY --> POD["稼働中 Pod 群 (そのまま処理継続!)"]
  end
  CP -.->|"変更通知のみ (切れても既存DPは稼働継続)"| DP`,
    },
    relatedNodeIds: ['cluster-architecture', 'apiserver', 'etcd', 'node', 'kube-proxy', 'cilium'],
  },
  {
    id: 'universal-control-plane',
    number: '06',
    title: 'すべてが「ただのコントローラ」— 汎用コントロールプレーンとしての K8s',
    question: 'なぜ Kubernetes はコンテナ管理を超えて、証明書・DB・クラウド基盤まで動かせるのか？',
    tagline: '「型定義（CRD）＋ Watch ＋ 調整ループ」という同じ仕組みが、コアも外部エコシステムも貫いている',
    body: [
      'Kubernetes を深く理解した瞬間、「Deployment も、cert-manager も、Argo CD も、Karpenter も、全部まったく同じ構造のプログラムだ」と気づきます。',
      'Kubernetes のコアが本当に提供しているのは、突き詰めると **(1) 型安全な宣言的オブジェクトDB（apiserver + etcd）、(2) 認証・RBAC・Admission の共通関所、(3) 変更をリアルタイム配信する Watch 機構** の3点です。',
      '標準の Deployment コントローラも、あなたが書くカスタム Operator も、同じ API 規約の上で同じように Watch して Reconcile する「対等な市民」です。この対称性こそが、CRD によって TLS証明書（cert-manager）・外部Secret同期（External Secrets）・仮想マシン起動（Karpenter）・他クラウド資源（Crossplane）まで1つの統一言語（YAML + kubectl + GitOps）で制御できる巨大なエコシステムを生んだ本質です。',
    ],
    misconception: [
      {
        myth: 'Deployment や Service は特別な特権コードで、CRD/Operator は後付けのプラグインだ',
        reality: '設計思想も実装パターン（Informer + WorkQueue + Reconcile）も完全に同一。Gateway API のように公式標準自体も CRD ベースで進化している。',
      },
    ],
    relatedNodeIds: ['crd', 'operator', 'gateway-api', 'cert-manager', 'external-secrets', 'argocd', 'karpenter'],
  },
];

export const FAILURE_SCENARIOS: FailureScenario[] = [
  {
    id: 'apiserver-down',
    title: 'kube-apiserver（Control Plane）が全停止した',
    trigger: 'アップグレード失敗や証明書期限切れ、負荷パンク等で全 apiserver が応答不能になった状態。',
    stillWorks: [
      '稼働中のすべての Pod・コンテナはそのまま動き続ける',
      '既存 Service（kube-proxy / Cilium）と Ingress / Gateway 経由の外部トラフィックは通常通り疎通する',
      '既存 Pod に対する CoreDNS 名前解決はキャッシュ・既存情報で継続する',
      '同一ノード上でクラッシュしたコンテナの再起動（kubelet ローカルの restartPolicy）は継続する',
    ],
    stopsWorking: [
      'kubectl コマンドによる閲覧・デプロイ・ログ取得・exec',
      'HPA によるオートスケール、Deployment のローリング更新',
      'ノード障害時の別ノードへの Pod 再作成（Controller Manager / Scheduler が動けない）',
      '新規 Pod 作成に伴う EndpointSlice 更新・Service ルーティング反映',
    ],
    timeline: [
      '発生直後: ユーザー向け本番トラフィックへの直接影響はゼロ（Data Plane は自立稼働）',
      '数分後: スパイクが来ても HPA が動かず、ノード故障が重なると自己修復できない危険な無防備状態に',
      '復旧後: 各コントローラと kubelet が再接続して現在の実状態と Spec を再照合し、自動で収束を再開する',
    ],
    essence: 'Control Plane（状態変更・判断）と Data Plane（既存コンテナ実行・通信）が完全に疎結合に分離されているため、Control Plane の瞬間停止でサービス全断にはならない。',
    relatedNodeIds: ['cluster-architecture', 'apiserver', 'kubelet', 'kube-proxy', 'controller-manager'],
  },
  {
    id: 'etcd-quorum',
    title: 'etcd（3台構成）が 1台故障 vs 2台故障した',
    trigger: '3台構成の etcd クラスタでメンバが欠損した状態（Quorum = 2台）。',
    stillWorks: [
      '【1台故障時】残り2台で過半数（Quorum=2）を維持！読み書き・デプロイ・スケールすべて正常継続',
      '【2台故障時】稼働中の Data Plane（既存 Pod・既存 Service 通信）はそのまま動き続ける',
    ],
    stopsWorking: [
      '【2台故障時】過半数割れにより etcd が書き込み・一貫性読み取りを停止（Split Brain 防止）',
      '【2台故障時】kube-apiserver がエラーを返し、すべてのデプロイ・スケール・Pod再配置が停止',
    ],
    timeline: [
      '1台故障 (残2/3): Leader が落ちた場合でも数秒以内に新 Leader を選出（Election Timeout）して無停止継続',
      '2台故障 (残1/3): 残った1台は孤立（分断）の可能性があるため自己判断で書き込みを拒否し、データ整合性を守る',
      '復旧: 故障ノード復旧またはスナップショットからのリストアで Quorum 回復後に全機能再開',
    ],
    essence: 'Raft の Quorum（過半数合意）は「可用性よりも一貫性（CAP の CP）」を優先してクラスタ状態の矛盾・脳分裂を防ぐ設計。これが etcd を 3台・5台の奇数にする理由。',
    relatedNodeIds: ['etcd', 'apiserver', 'cluster-architecture'],
  },
  {
    id: 'node-partition',
    title: 'Worker Node がネットワーク分断された（NotReady）',
    trigger: 'Worker Node 自体は生きているが、Control Plane へのハートビート（Lease）が届かなくなった状態。',
    stillWorks: [
      '分断された Node 内のコンテナプロセス自体は即座には止まらない',
      '他の健全な Node 上の Pod 群は通常通り稼働を続ける',
    ],
    stopsWorking: [
      '対象 Node 上の Pod への新規状態変更や kubectl logs / exec',
      '一定時間経過後、Service の EndpointSlice から対象 Node の Pod が外される',
    ],
    timeline: [
      '0〜40秒: Node Controller が `node-monitor-grace-period`（既定40秒）の間ハートビート途絶を待機',
      '40秒経過: Node の Condition が `Ready: Unknown` に変わり、`node.kubernetes.io/unreachable:NoExecute` Taint が自動付与',
      'さらに約5分経過: Pod 既定の Toleration（`tolerationSeconds: 300`）が切れ、Deployment の場合は別 Node に代替 Pod が作成される（StatefulSet はデータ二重書き込み防止のため自動強制削除されない！）',
    ],
    essence: 'StatefulSet の Pod がノード分断時に自動再作成されないのは、もし旧ノード上の DB がまだ生きていると同一ディスクへ2台が同時書き込み（Split Brain）する恐れがあるため。安全側に倒す設計思想の代表例。',
    relatedNodeIds: ['node', 'kubelet', 'taints-tolerations', 'controller-manager', 'statefulset', 'deployment'],
  },
  {
    id: 'coredns-down',
    title: 'CoreDNS が全停止した',
    trigger: '設定ミス（Corefile破損）や OOM・ノード退避等で全 CoreDNS Pod が停止した状態。',
    stillWorks: [
      'すでに確立済みの TCP コネクション（DB接続プール等）や、IP 直指定の通信',
      'アプリ側や NodeLocal DNSCache に TTL 内でキャッシュされている名前解決',
    ],
    stopsWorking: [
      'Service 名（`api-server.default.svc.cluster.local`）の新規名前解決がすべて失敗',
      '外部 API（`api.github.com` 等）への名前解決も失敗し、クラスタ全体が連鎖障害に陥る',
    ],
    timeline: [
      '発生直後: キャッシュ切れと同時にマイクロサービス間・外部API呼び出しで一斉に DNS timeout / NXDOMAIN 発生',
      '対策の本質: CoreDNS は必ず replicas >= 2 + AZ分散（TopologySpread）+ PDB + `system-cluster-critical` PriorityClass で最優先保護する',
    ],
    essence: 'Kubernetes の疎結合（IP ではなく Service 名で繋がる設計）は DNS に強く依存しているため、CoreDNS はクラスタの単一障害点になりやすい最重要コンポーネント。',
    relatedNodeIds: ['dns-service', 'service', 'pdb', 'priority-preemption', 'affinity'],
  },
  {
    id: 'kube-proxy-down',
    title: 'あるノードで kube-proxy が停止した',
    trigger: '特定ノード上の kube-proxy DaemonSet Pod がクラッシュまたは停止した状態（iptables/IPVS モード）。',
    stillWorks: [
      '停止前にカーネル（iptables / IPVS）へ既に書き込まれていた Service ルールでの通信はそのまま動く',
      'Pod IP 間の直接通信（CNI 層）は影響を受けない',
    ],
    stopsWorking: [
      'そのノードから発信する通信で、停止後に増減・再起動した Pod への最新 EndpointSlice 反映が止まる',
      '結果として「削除済み旧 Pod IP にパケットを送り続けてタイムアウトする」サイレント障害が発生する',
    ],
    timeline: [
      '直後: 既存の転送ルールがカーネルに残っているため一見問題なく動く',
      'デプロイ発生後: 宛先 Pod の IP が入れ替わった瞬間から、そのノード発の通信だけ断続的に失敗し始める',
    ],
    essence: 'kube-proxy はデータパケットの中継プロキシではなく「カーネルの転送ルール同期コントローラ」。だから死んでも既存ルールは残るが、変化に追従できなくなる。',
    relatedNodeIds: ['kube-proxy', 'endpointslice', 'service', 'cni', 'cilium'],
  },
  {
    id: 'webhook-timeout',
    title: 'Admission Webhook が応答不能・タイムアウトした',
    trigger: 'Kyverno / Gatekeeper / 独自 Webhook の Pod が落ちたりネットワーク疎通が切れた状態。',
    stillWorks: [
      '既に稼働中の Pod や Service 通信（Data Plane）',
      'Webhook の `objectSelector` / `namespaceSelector` 対象外の操作',
    ],
    stopsWorking: [
      '`failurePolicy: Fail` の場合、対象リソース（Pod / Deployment 等）の作成・更新がすべてエラーで拒否される',
      '最悪の場合、`kube-system` まで対象に含めていると Webhook 自身の Pod 再起動すらブロックされるデッドロックが起きる！',
    ],
    timeline: [
      '発生直後: `kubectl apply` や HPA による Pod 増設が 10秒タイムアウト後に `Internal error occurred: failed calling webhook` で失敗',
      '教訓: Webhook には必ず `kube-system` 除外の `namespaceSelector` を付け、単純な検証はインプロセスで落ちない `ValidatingAdmissionPolicy (CEL)` へ移行する',
    ],
    essence: 'kube-apiserver のリクエスト処理経路のど真ん中（同期呼び出し）に外部プロセスを挟むリスクの象徴。これが CEL によるインプロセス検証（ValidatingAdmissionPolicy）が生まれた最大の動機。',
    relatedNodeIds: ['admission-control', 'validating-admission-policy', 'policy-engines', 'apiserver'],
  },
];

export const DEEP_INSIGHTS: Record<string, DeepInsight> = {
  apiserver: {
    whyItExists: '全コンポーネントが etcd を直接触るとスキーマ整合性・認可・監査・バージョン変換が破綻する。唯一の関所を設けることでクラスタ全体の安全と拡張性を一元担保している。',
    underTheHood: 'etcd の MVCC 履歴をメモリ内の Watch Cache に載せ、数千クライアントへの Watch ストリームをファンアウト配信する。リクエストは AuthN → AuthZ → Mutating → Schema → Validating → etcd の厳格なパイプラインを通る。',
    mentalModel: 'クラスタ内のすべての「議事録」を管理し、ルール違反を弾いて全員に最新決定をブロードキャストする唯一の議長。',
  },
  etcd: {
    whyItExists: '複数台の Control Plane が同時に動いても「どの Pod がどこにいるか」の真実が分裂（Split Brain）しないよう、強一貫性（Linearizability）を持つ分散ストアが必須だった。',
    underTheHood: 'Raft 合意プロトコルで過半数のディスク fsync を待ってからコミットする。さらに MVCC で過去の変更履歴を Revision 番号付きで保持するため、apiserver の Watch が取りこぼしなく差分を追える。',
    mentalModel: '全クラスタ状態の「唯一無二の登記簿」。遅いディスクに乗せると登記が遅れてクラスタ全体が不安定になる。',
  },
  scheduler: {
    whyItExists: 'コンテナ起動（kubelet）から「どこに置くべきかの最適化計算」を切り離すことで、クラスタ全体の空き資源・AZ分散・制約を俯瞰した高度な配置判断が可能になる。',
    underTheHood: 'Pod.spec.nodeName が空の Pod を Watch し、Scheduling Framework（Filter → Score → Reserve → Bind）プラグイン群を通して Binding サブリソースを apiserver へ書き込むだけ。実際の起動は一切しない。',
    mentalModel: 'レストランの「席案内係」。空席と人数・禁煙希望を見てテーブル番号を決めるだけで、料理（コンテナ起動）は各テーブル担当（kubelet）がやる。',
  },
  'controller-manager': {
    whyItExists: '「壊れたら直す」「足りなければ増やす」という自律的な自己修復を、人間や外部スクリプトではなくクラスタ自身が常時担うため。',
    underTheHood: '数十個のコントローラ（ReplicaSet, Node, Job, GC 等）が SharedInformer でキャッシュを共有し、WorkQueue 経由で Level-Triggered の Reconcile を並列実行する。',
    mentalModel: 'クラスタの各所を見回り、「設計図（Spec）と現実（Status）のズレ」を見つけ次第黙々と直し続ける保守スタッフ軍団。',
  },
  kubelet: {
    whyItExists: 'Control Plane から「コンテナを起動しろ」とプッシュ命令するのではなく、各ノードが自律的に自分の分担を監視・維持する Pull モデルにするため。',
    underTheHood: '自ノード名にバインドされた PodSpec を Watch し、PLEG（Pod Lifecycle Event Generator）で CRI ランタイムのコンテナ実状態と突き合わせながら起動・Probe・再起動・cgroup設定を実行する。',
    mentalModel: '各ワーカーマシンの「現場監督」。本社（apiserver）の指示書を見て、大工（CRI）・電気屋（CNI）・倉庫屋（CSI）に作業を振り、進捗を本社へ報告する。',
  },
  'kube-proxy': {
    whyItExists: 'Service の仮想 IP（ClusterIP）は物理ネットワーク上には存在しない架空のアドレス。どのノードのどの Pod から送っても宛先 Pod へ届くようにする翻訳レイヤーが必要。',
    underTheHood: '実体は通信をプロキシするアプリではなく、EndpointSlice を Watch して Linux カーネルの iptables / IPVS / nftables に DNAT・ランダム振り分けルールを書き込む同期デーモン。',
    mentalModel: '全ノードのカーネルに「架空の代表番号（ClusterIP）宛ての荷物を、今元気な担当者の直通番号（Pod IP）へ書き換えろ」という転送表を配る係。',
  },
  pod: {
    whyItExists: 'メインアプリと補助プロセス（プロキシ・ログ収集・設定リローダ）を1つのコンテナに詰め込むとライフサイクルやイメージ管理が破綻する。別コンテナのまま同じネットワーク・ディスクを共有する「論理ホスト」が必要だった。',
    underTheHood: '裏側では最初に pause コンテナが Network/IPC Namespace を作成し、他のコンテナがそこに合流する。だからコンテナがクラッシュ再起動しても Pod の IP アドレスは維持される。',
    mentalModel: '同じ住所（IP）と共有リビング（Volume）を使いながら、個別の部屋（ファイルシステム・プロセス空間）で暮らすコンテナたちのシェアハウス。',
  },
  'container-lifecycle': {
    whyItExists: 'コンテナプロセスが起動した瞬間はまだアプリがリクエストを受けられないことが多く、終了時も即座に殺すと処理中リクエストがエラーになる。トラフィック制御とプロセス生死を分離して扱う必要がある。',
    underTheHood: 'Readiness 失敗は kubelet が Pod Status の Ready を False にし、EndpointSlice コントローラがそれを検知して転送先から外す。削除時は kubelet の preStop/SIGTERM と EndpointSlice 除外が並列に走るため、preStop での数秒待機が無停止の要になる。',
    mentalModel: 'お店の「開店準備（Startup）」「営業中札の出し入れ（Readiness）」「救急車呼び出し（Liveness）」「閉店時の蛍の光（preStop + SIGTERM）」。',
  },
  deployment: {
    whyItExists: 'ReplicaSet だけでは「新バージョンへ段階的に入れ替える」「問題があったら1コマンドで前の世代に戻す」というリリース管理ができない。',
    underTheHood: 'Pod を直接作らず、PodTemplate のハッシュ値ごとに別々の ReplicaSet を作成・所有し、新旧2つの ReplicaSet の `replicas` 数をシーソーのように増減させてローリング更新とロールバックを実現している。',
    mentalModel: '新旧の ReplicaSet を操って無停止の世代交代を指揮する「リリースマネージャー」。',
  },
  replicaset: {
    whyItExists: '「指定数を保つ」責務と「世代交代する」責務を分離することで、各コントローラの実装を単純・堅牢に保っている。',
    underTheHood: 'labelSelector に一致する Pod 数を数え、足りなければ PodTemplate から生成、多すぎれば削除する。生成した Pod の `ownerReferences` に自身を刻む。',
    mentalModel: '「このテンプレートの Pod を常に N 個揃えておく」ことだけに集中する在庫管理者。',
  },
  statefulset: {
    whyItExists: 'DB や分散キューでは「誰が 0 番（Primary）か」と「再起動しても同じディスクに戻ること」が不可欠で、使い捨て前提の Deployment では扱えない。',
    underTheHood: '連番の Pod 名と Headless Service の DNS レコード、さらに連番の PVC を1対1で固定紐づけする。ノード分断時に二重起動（データ破損）を防ぐため、安易な自動強制削除をしない慎重な設計になっている。',
    mentalModel: '番号札と専用ロッカー（PVC）と固定内線番号（DNS）を与えられた「替えの利かない専門職チーム」。',
  },
  service: {
    whyItExists: 'Pod はデプロイや障害のたびに作り直されて IP が変わる。呼び出し元が Pod IP を知らなくて済む安定した抽象レイヤーがマイクロサービスの必須条件。',
    underTheHood: 'Service オブジェクト自体は単なるメタデータと仮想 IP の予約に過ぎない。実際の通信振り分けは EndpointSlice + kube-proxy（または Cilium eBPF）と CoreDNS の協調で成立する。',
    mentalModel: '担当者が毎日入れ替わっても変わらない「代表電話番号」と「社内電話帳（DNS）」。',
  },
  endpointslice: {
    whyItExists: '旧 Endpoints API は 1 Service の全 Pod IP を 1 オブジェクトに格納していたため、5000 Pod のうち 1 つ変わるだけで巨大 JSON が全ノードへ再配信され、apiserver 帯域を食い潰した。',
    underTheHood: '最大 100 エンドポイントごとにスライス分割し、変更があったスライスだけ Watch 配信する。さらに各 Pod の Zone 情報を保持することで Topology Aware Routing を可能にしている。',
    mentalModel: '分厚い1冊の名簿を100件ずつの分冊に分け、変更があった巻だけを各ノードへ配る仕組み。',
  },
  'gateway-api': {
    whyItExists: 'Ingress は単一オブジェクトに TLS・LB設定・アプリ経路が混在し、高度なルーティングも実装固有 Annotation 地獄に陥った。組織の役割分担に沿った表現力豊かな次世代標準が必要だった。',
    underTheHood: 'GatewayClass（インフラ基盤）・Gateway（クラスタ運用者）・HTTPRoute 等（アプリチーム）を別リソース＆別 Namespace に分離し、ReferenceGrant でクロス Namespace 参照を明示認可する。',
    mentalModel: 'ビルの「建物管理（GatewayClass）」「正面エントランスと警備（Gateway）」「各フロアの案内板（HTTPRoute）」を綺麗に役割分担した設計。',
  },
  'network-policy': {
    whyItExists: 'Kubernetes のデフォルト「全 Pod 相互通信可能」は利便性が高い反面、1つのフロント Pod が侵害されたときに内部 DB や他チーム環境へ横展開（Lateral Movement）される危険がある。',
    underTheHood: 'NetworkPolicy リソース自体は宣言に過ぎず、CNI プラグイン（Cilium eBPF や Calico iptables）が各 Pod の仮想 NIC の出入り口でパケットフィルタを強制する。対象 Pod に 1 つでも Policy が当たるとその方向は Default Deny へ切り替わる。',
    mentalModel: 'オフィスビルの「カードキー制限」。普段は開放されているが、1枚でも入室ルールを設定した部屋は許可証を持つ人以外入れなくなる。',
  },
  pvc: {
    whyItExists: 'アプリ開発者が AWS EBS や GCP PD や NFS のインフラ詳細をマニフェストに書くとポータビリティが失われる。ストレージの「要求（What）」と「実装（How）」を切り離す必要があった。',
    underTheHood: 'PVC が StorageClass を参照すると、External Provisioner（CSI Controller）がクラウド API を叩いて実ディスクと PV を自動生成し、1対1で Bound する。削除保護 Finalizer（pvc-protection）がマウント中 Pod のある PVC 消失を防ぐ。',
    mentalModel: '「20GBの高速ディスクを1台ください」と書く引換券。裏の倉庫（StorageClass + CSI）が環境に合った実ディスクを用意して引き換える。',
  },
  storageclass: {
    whyItExists: '環境やワークロードごとに「高速 SSD」「安価な HDD」「共有 RWX」などのクラスを管理者が事前定義し、開発者が名前1つで安全に選べるようにするため。',
    underTheHood: '特に `volumeBindingMode: WaitForFirstConsumer` は、kube-scheduler が Pod の配置先 AZ を決めるまでディスク作成を遅らせることで「Pod と別 AZ にディスクが作られてマウント不能」というクラウド特有の罠を根本解決する。',
    mentalModel: 'ストレージの「メニュー表と発注ルール」。注文（PVC）が入ったときにどの業者（CSI）へどの AZ で発注するかを決める。',
  },
  secret: {
    whyItExists: 'パスワードや鍵をイメージや ConfigMap に混ぜると、イメージレジストリや広い閲覧権限から機密が漏れる。機密情報だけを独立したアクセス制御・メモリ展開で扱う器が必要。',
    underTheHood: 'kubelet は Secret をノードのディスクへ書かず tmpfs（RAM ディスク）にマウントし、Pod 終了時にメモリから消去する。ただし etcd 内はデフォルト Base64 のため、KMS 保存時暗号化と External Secrets の併用が本番の必須条件。',
    mentalModel: '専用の金庫ボックス。ただし「Base64 は鍵ではなくただの封筒」なので、Git に直置きせず外部金庫（Secret Manager）から自動補充する。',
  },
  rbac: {
    whyItExists: 'クラスタ内のあらゆる操作が単一 API サーバーに集約されているため、人間・CI・各 Pod が「必要最小限の API だけ」を叩ける細かい認可制御が不可欠。',
    underTheHood: 'apiserver の認可フェーズで「誰が（Subject）」「どの RoleBinding 経由で」「どの Role の (apiGroup, resource, verb) を持つか」を加点方式（Deny なし）で評価する。',
    mentalModel: '「権限リスト（Role）」と「社員証への紐づけ（RoleBinding）」を分けることで、権限の使い回しと最小権限管理を両立する仕組み。',
  },
  crd: {
    whyItExists: 'あらゆるインフラ・ミドルウェアの概念を Kubernetes 本体に組み込むと肥大化して破綻する。ユーザーが独自の「宣言的 API」を後から安全に追加できる拡張ポイントが必要だった。',
    underTheHood: 'CRD を登録すると kube-apiserver が動的に新しい REST エンドポイントを生やし、OpenAPI v3 スキーマ検証・RBAC・Watch・etcd 保存を標準リソースと全く同じ基盤で提供し始める。',
    mentalModel: 'Kubernetes という OS に新しい「ファイル形式・システムコール」をプラグイン登録する仕組み。',
  },
  operator: {
    whyItExists: 'DB のフェイルオーバー・バックアップ・スキーマ連携など、汎用 Deployment だけでは自動化できない「ドメイン固有の熟練運用ノウハウ」をソフトウェアとしてクラスタへ組み込むため。',
    underTheHood: 'CRD のカスタムリソースを Watch し、Reconcile 関数の中で StatefulSet・Secret・Service・Job 等の標準リソースを冪等に組み立て・修復し続け、結果を CR の `status` に書き戻す。',
    mentalModel: '人間の SRE の運用手順書（Runbook）を 24時間365日サボらず実行し続ける「専用ロボット運用者」。',
  },
  'garbage-collection': {
    whyItExists: 'Deployment → ReplicaSet → Pod のように階層生成されたオブジェクトを親削除時に放置すると孤立リソースが無限に溜まり、逆にクラウド資源を消す前に etcd から消すと課金リークが起きる。',
    underTheHood: '子オブジェクトの `metadata.ownerReferences` を辿って連鎖削除を行う一方、`metadata.finalizers` が1つでも残っているオブジェクトは `deletionTimestamp` だけ付けて実削除を保留し、担当コントローラが後片付けを終えて Finalizer を消した瞬間に etcd から抹消する。',
    mentalModel: '親子関係による「自動片付け（ownerReferences）」と、「退去点検が終わるまで鍵を返せないロック（Finalizers）」。',
  },
  resources: {
    whyItExists: '1台のノードに多数のアプリが同居する環境で、1つのメモリリークや CPU スパイクが隣の重要サービスまで巻き添え死させるのを防ぐ資源隔離が必須。',
    underTheHood: 'Requests は kube-scheduler のパズル詰め込み計算と cgroup の CPU weight（最低保証比）に使われ、Limits は cgroup のハード上限（CPU は CFS クォータによるスロットリング、Memory は即 OOMKill）としてカーネルが強制する。',
    mentalModel: 'Requests は「飛行機の予約座席（確保される枠）」、Limits は「手荷物サイズ上限（超えたら CPU は減速、メモリは没収＝OOMKill）」。',
  },
  hpa: {
    whyItExists: 'トラフィックの波に合わせて人間が手動でレプリカ数を増減するのは間に合わず、常時ピーク想定で置くとクラウドコストが膨らむ。',
    underTheHood: '既定 15 秒ごとに Metrics API から実績値を引き、`ceil(現在数 × 実績 / 目標)` を計算して対象ワークロードの `/scale` サブリソースを更新する。過剰な増減（Thrashing）を防ぐため、スケールダウンには既定 300 秒の安定化ウィンドウが働く。',
    mentalModel: '混雑度（CPU/RPS）を見ながらレジの稼働レーン数を自動開閉する「フロアマネージャー」。ただし店舗自体（Node）が満席なら Karpenter / Cluster Autoscaler の出番。',
  },
};
