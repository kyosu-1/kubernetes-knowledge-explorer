import type { ComparisonTable, GuidedFlow, TroubleshootCase } from '../types';

export const GUIDED_FLOWS: GuidedFlow[] = [
  {
    id: 'pod-boot',
    title: 'kubectl apply から Pod 起動まで',
    subtitle: '宣言的マニフェストがコンテナとして動き出す全経路',
    steps: [
      {
        nodeId: 'kubectl',
        title: 'マニフェスト送信',
        note: 'ユーザーが `kubectl apply` で Deployment YAML を kube-apiserver の REST API に送信する。',
      },
      {
        nodeId: 'apiserver',
        title: '認証・認可・Admission 検証',
        note: 'kube-apiserver が AuthN → RBAC → Mutating/Validating Admission を通し、妥当なオブジェクトだけ受け付ける。',
      },
      {
        nodeId: 'etcd',
        title: '望ましい状態を永続化',
        note: '承認された Deployment オブジェクトが etcd に保存され、Watch ストリームで各コントローラへ通知される。',
      },
      {
        nodeId: 'deployment',
        title: 'ReplicaSet を生成・更新',
        note: 'Deployment コントローラが新リビジョンの ReplicaSet を作成し、レプリカ数の目標を書き込む。',
      },
      {
        nodeId: 'replicaset',
        title: '未配置 Pod を作成',
        note: 'ReplicaSet コントローラが不足分を検知し、`nodeName` 未設定の Pod（Pending）を apiserver に作成する。',
      },
      {
        nodeId: 'scheduler',
        title: '最適な Node を選定・Bind',
        note: 'kube-scheduler が Requests・Taint・Affinity を評価し、配置先 Node を決定して Pod にバインドする。',
      },
      {
        nodeId: 'kubelet',
        title: '対象 Node で起動指示',
        note: '担当 Node 上の kubelet が Watch で自ノード宛 Pod を検知し、CRI / CNI / CSI を呼び出す。',
      },
      {
        nodeId: 'cri',
        title: 'イメージ取得・Sandbox とコンテナ起動',
        note: 'containerd 等のランタイムが CNI で IP を割り当て、cgroups/Namespaces で隔離されたコンテナを起動する。',
      },
      {
        nodeId: 'pod',
        title: 'Running & Probe 通過',
        note: 'Readiness Probe が成功すると Pod が Ready になり、EndpointSlice に登録されて通信受付を開始する。',
      },
    ],
  },
  {
    id: 'external-traffic',
    title: '外部リクエストが Pod に届くまで',
    subtitle: 'クライアントからの HTTPS 通信が対象コンテナへ到達する経路',
    steps: [
      {
        nodeId: 'gateway-api',
        title: 'L7 入口で TLS 終端・経路判定',
        note: 'Gateway / HTTPRoute（または Ingress）が Host や Path に基づき、宛先 Service と重み（カナリア等）を決定する。',
      },
      {
        nodeId: 'service',
        title: '仮想 IP (ClusterIP) による抽象化',
        note: 'Service が変動する Pod 群に対して不変の論理エンドポイント（IP / DNS 名）を提供する。',
      },
      {
        nodeId: 'endpointslice',
        title: '健全な Pod IP リストの参照',
        note: 'EndpointSlice が Readiness Probe 通過済みの最新 Pod IP・ポート一覧を保持する。',
      },
      {
        nodeId: 'kube-proxy',
        title: 'L4 負荷分散・DNAT 変換',
        note: '各 Node の kube-proxy（または eBPF/Cilium）が EndpointSlice に基づき宛先を具体的な Pod IP へ書き換える。',
      },
      {
        nodeId: 'cni',
        title: 'ノード間・仮想NIC ルーティング',
        note: 'CNI プラグインが構築した Pod ネットワーク経路（Overlay/BGP/VPC）を通って対象 Node・Pod へパケットを届ける。',
      },
      {
        nodeId: 'network-policy',
        title: 'Pod 入口の通信許可判定',
        note: 'NetworkPolicy が適用されている場合、CNI が送信元ラベル・ポートを検査して許可された通信のみコンテナへ通す。',
      },
      {
        nodeId: 'pod',
        title: 'コンテナの targetPort で処理',
        note: 'Pod 内のアプリコンテナがリクエストを受信してレスポンスを返す。',
      },
    ],
  },
  {
    id: 'dynamic-storage',
    title: '永続ディスクが Pod に付くまで',
    subtitle: 'StatefulSet / PVC からクラウドディスク動的作成・マウントまでの流れ',
    steps: [
      {
        nodeId: 'statefulset',
        title: 'Pod ごとの専用 PVC を自動生成',
        note: 'StatefulSet の `volumeClaimTemplates` が `data-db-0` のように連番 PVC を生成する。',
      },
      {
        nodeId: 'pvc',
        title: '容量・AccessMode・StorageClass を要求',
        note: 'PVC が「20Gi・RWO・fast-ssd」という抽象的なストレージ要求をクラスタに提示する。',
      },
      {
        nodeId: 'storageclass',
        title: 'プロビジョナーと配置タイミング決定',
        note: 'StorageClass（特に `WaitForFirstConsumer`）が Pod 配置先 AZ 確定後に適切な CSI ドライバを呼び出す。',
      },
      {
        nodeId: 'csi',
        title: '実ディスク作成とノードアタッチ',
        note: 'CSI Controller がクラウドディスクを作成し、CSI Node プラグインが対象 Worker Node へアタッチ・フォーマットする。',
      },
      {
        nodeId: 'pv',
        title: 'PV 生成・PVC と 1対1 バインド',
        note: '実ストレージを表す PV が自動作成され、PVC と Bound 状態になる。',
      },
      {
        nodeId: 'volume',
        title: 'Pod 内の mountPath へマウント',
        note: 'kubelet が Volume 経由でコンテナの指定ディレクトリへマウントし、Pod 再起動後もデータを保持する。',
      },
    ],
  },
  {
    id: 'zero-downtime',
    title: '無停止デプロイと可用性保護',
    subtitle: 'ローリング更新やノード保守で通信断を起こさない協調動作',
    steps: [
      {
        nodeId: 'deployment',
        title: 'RollingUpdate 戦略の制御',
        note: '`maxUnavailable: 0, maxSurge: 1` で、まず新バージョン Pod を先に増やしてから旧 Pod を落とす。',
      },
      {
        nodeId: 'replicaset',
        title: '新旧 ReplicaSet の段階的入替',
        note: '新 ReplicaSet を 1 ずつ増やし、Ready を確認してから旧 ReplicaSet を減らす。',
      },
      {
        nodeId: 'container-lifecycle',
        title: 'Readiness / preStop / Graceful Shutdown',
        note: '起動直後は Readiness で準備完了を待ち、終了時は preStop と SIGTERM で処理中リクエストを完遂する。',
      },
      {
        nodeId: 'endpointslice',
        title: '終了中 Pod をトラフィックから除外',
        note: 'Terminating 開始と同時に EndpointSlice から外され、新規リクエストが飛ばなくなる。',
      },
      {
        nodeId: 'affinity',
        title: '複数 AZ・ノードへ均等分散',
        note: 'TopologySpreadConstraints で単一ノード・単一 AZ への偏りを防ぐ。',
      },
      {
        nodeId: 'pdb',
        title: 'メンテナンス時の同時停止数を制限',
        note: 'ノード drain 時も `minAvailable` を下回らないよう Eviction API が段階的に退避させる。',
      },
    ],
  },
  {
    id: 'defense-in-depth',
    title: '最小権限・多層防御セキュリティ',
    subtitle: '本番ワークロードを守る境界・認証・ポリシーの重層設計',
    steps: [
      {
        nodeId: 'namespace',
        title: 'チーム・環境単位の境界分離',
        note: 'Namespace を切り、権限・リソース枠（ResourceQuota）・セキュリティ基準の適用単位を作る。',
      },
      {
        nodeId: 'pod-security',
        title: 'Pod Security Standards (Restricted)',
        note: 'Namespace ラベルで危険な特権コンテナの作成を Admission 段階で自動ブロックする。',
      },
      {
        nodeId: 'security-context',
        title: '非root・読取専用FS・Capabilities削除',
        note: 'コンテナ実行時の Linux 権限を最小化し、万一の侵害時の被害範囲を抑え込む。',
      },
      {
        nodeId: 'serviceaccount',
        title: 'アプリ専用ワークロード ID 付与',
        note: 'default SA を使わず専用 ServiceAccount を割り当て、API 不要ならトークン自動マウントを無効化する。',
      },
      {
        nodeId: 'rbac',
        title: '必要最小限の API 操作のみ許可',
        note: 'Role / RoleBinding で対象リソースと verb を最小限に絞る。',
      },
      {
        nodeId: 'network-policy',
        title: 'Pod 間通信をホワイトリスト制御',
        note: 'Default Deny を敷いたうえで、必要なフロント→API→DB 経路と DNS だけを明示許可する。',
      },
    ],
  },
  {
    id: 'gitops-secrets-tls',
    title: 'GitOps・Secret同期・TLS自動化（エコシステム連携）',
    subtitle: 'Gitコミットから機密情報同期・HTTPS証明書自動発行までを宣言的に完結',
    steps: [
      {
        nodeId: 'kustomize',
        title: '環境差分マニフェストを合成',
        note: 'Git 上の `base` + `overlays/prod` でイメージタグやレプリカ設定を宣言管理する。',
      },
      {
        nodeId: 'argocd',
        title: 'Argo CD が差分検知・自動同期',
        note: 'クラスタ内の Argo CD が Git の変更を Pull して kube-apiserver へ安全に適用する。',
      },
      {
        nodeId: 'external-secrets',
        title: '外部金庫から機密値を安全同期',
        note: 'Git には ExternalSecret CR だけを置き、AWS/GCP Secret Manager から実値を取得する。',
      },
      {
        nodeId: 'secret',
        title: 'Kubernetes Secret を自動生成',
        note: '生成された Secret は Pod から環境変数や tmpfs ボリュームとして参照される。',
      },
      {
        nodeId: 'deployment',
        title: '新バージョン Pod をローリング展開',
        note: 'Deployment が最新イメージと設定で無停止ロールアウトを実行する。',
      },
      {
        nodeId: 'cert-manager',
        title: 'TLS 証明書を自動発行・自動更新',
        note: 'cert-manager が Let\'s Encrypt / CA から証明書を取得し TLS Secret を維持する。',
      },
      {
        nodeId: 'gateway-api',
        title: 'HTTPS 終端して安全に外部公開',
        note: 'Gateway が自動更新された TLS Secret を参照し、HTTPRoute でアプリへ転送する。',
      },
    ],
  },
  {
    id: 'autoscale-e2e',
    title: 'メトリクス駆動 2層オートスケール（HPA × Karpenter）',
    subtitle: '負荷急増時に Pod 増加から Worker Node 自動追加まで連動する仕組み',
    steps: [
      {
        nodeId: 'pod',
        title: 'トラフィック増加で CPU/メモリ消費上昇',
        note: 'アプリ Pod のコンテナ負荷が上昇し、kubelet (cAdvisor) が使用量を計測する。',
      },
      {
        nodeId: 'metrics-server',
        title: 'クラスタ内の現在使用率を集約',
        note: 'Metrics Server が各 Node の kubelet から直近の CPU/メモリ消費を `metrics.k8s.io` へ公開する。',
      },
      {
        nodeId: 'hpa',
        title: 'HPA が目標レプリカ数を算出',
        note: 'Requests に対する現在使用率と目標値から必要な replicas を計算して Deployment を更新する。',
      },
      {
        nodeId: 'deployment',
        title: '不足分の新規 Pod を作成',
        note: 'Deployment → ReplicaSet 経由で追加 Pod が作成される。',
      },
      {
        nodeId: 'scheduler',
        title: '既存 Node に空きがなく Pending に',
        note: 'kube-scheduler がどの既存 Node にも Requests が収まらないと判断し Pending 状態になる。',
      },
      {
        nodeId: 'karpenter',
        title: 'Pending 要件に最適な VM を秒速起動',
        note: 'Karpenter が Pending Pod の CPU/メモリ/AZ/Arch 要件から最適なインスタンス型を直接起動する。',
      },
      {
        nodeId: 'node',
        title: '新 Node がクラスタ参加・Pod 起動完了',
        note: '追加された Node に Pending Pod が即座にスケジュールされ、負荷が平準化される。',
      },
    ],
  },
];

export const TROUBLESHOOT_CASES: TroubleshootCase[] = [
  {
    id: 'pod-pending',
    symptom: 'Pod が Pending のまま起動しない',
    summary: 'スケジューラが配置先ノードを見つけられない、または PVC バインド待ちの状態。',
    nodeIds: ['scheduler', 'resources', 'taints-tolerations', 'affinity', 'pvc', 'storageclass', 'resource-quota'],
    checklist: [
      'kubectl describe pod の Events（FailedScheduling）で不足理由を確認する',
      'CPU / Memory の Requests がノードの Allocatable 空き容量を超えていないか確認する',
      'ノードの Taint に対する Toleration や nodeSelector / Affinity / TopologySpread の不一致がないか確認する',
      'PVC を参照している場合、PVC が Pending（StorageClass の誤り・AZ不一致）になっていないか確認する',
      'Namespace の ResourceQuota 上限に到達していないか確認する',
    ],
    commands: [
      { cmd: 'kubectl describe pod <pod-name>', desc: 'Events セクションの FailedScheduling 理由を確認' },
      { cmd: 'kubectl get events --field-selector reason=FailedScheduling', desc: 'クラスタ内の配置失敗イベントを抽出' },
      { cmd: 'kubectl get pvc,resourcequota', desc: 'PVC の Bound 状態と Namespace Quota を確認' },
    ],
  },
  {
    id: 'crashloop-oom',
    symptom: 'CrashLoopBackOff / OOMKilled を繰り返す',
    summary: 'コンテナ起動直後にアプリ異常終了、メモリ上限超過、または Liveness Probe 失敗で再起動ループしている。',
    nodeIds: ['pod', 'container-lifecycle', 'resources', 'cgroups-namespaces', 'configmap', 'secret'],
    checklist: [
      'kubectl describe pod の Last State（Reason: OOMKilled, Exit Code: 137 / 1）を確認する',
      'kubectl logs --previous で直前に落ちたコンテナの標準出力・エラーを確認する',
      'OOMKilled なら resources.limits.memory とアプリのメモリ上限設定（JVM/Node/Go）を見直す',
      'Liveness Probe が起動の遅いアプリを殺していないか確認し、Startup Probe の導入を検討する',
      'ConfigMap / Secret のキー名や環境変数・マウントパスの誤りがないか確認する',
    ],
    commands: [
      { cmd: 'kubectl logs <pod-name> --previous', desc: '直前に終了したコンテナのログを確認' },
      { cmd: 'kubectl describe pod <pod-name> | grep -A 12 "Last State"', desc: 'Exit Code と OOMKilled の有無を確認' },
      { cmd: 'kubectl top pod <pod-name> --containers', desc: '実メモリ・CPU使用量を確認' },
    ],
  },
  {
    id: 'service-unreachable',
    symptom: 'Service 経由で通信できない（Timeout / Refused）',
    summary: 'Service から Pod への紐づけ・ポート番号・Readiness・NetworkPolicy・DNS のいずれかで遮断されている。',
    nodeIds: ['service', 'endpointslice', 'labels-selectors', 'container-lifecycle', 'network-policy', 'dns-service', 'kube-proxy'],
    checklist: [
      'EndpointSlice が空でないか確認する（空なら Service の selector と Pod labels の不一致、または Readiness Probe 失敗）',
      'Service の targetPort とコンテナが実際に Listen しているポート・アドレス（0.0.0.0 か、127.0.0.1 になっていないか）を確認する',
      '対象 Namespace に Egress / Ingress の NetworkPolicy が効いて通信や DNS (53番) を止めていないか確認する',
      '別 Namespace の Service を呼ぶ場合、`<service>.<namespace>` を指定しているか確認する',
    ],
    commands: [
      { cmd: 'kubectl get svc,endpointslices -l app=<app>', desc: 'Service に Ready Pod IP が登録されているか確認' },
      { cmd: 'kubectl get networkpolicy', desc: '適用中の NetworkPolicy 一覧を確認' },
      { cmd: 'kubectl run tmp-net --rm -it --image=nicolaka/netshoot -- curl -v http://<svc>:<port>', desc: 'クラスタ内から直接疎通・DNS解決を検証' },
    ],
  },
  {
    id: 'ingress-5xx',
    symptom: 'Ingress / Gateway 経由で 404 / 502 / 503 になる',
    summary: '外部 L7 ルーティング設定（Host/Path/クラス名）またはバックエンド Service/TLS 設定の不整合。',
    nodeIds: ['gateway-api', 'ingress', 'service', 'endpointslice', 'secret', 'certificates'],
    checklist: [
      'Ingress の `ingressClassName` や HTTPRoute の `parentRefs` が正しいコントローラを指しているか確認する',
      'HTTPRoute / Ingress の Status Conditions（Accepted / ResolvedRefs）で参照エラーが出ていないか確認する',
      'TLS Secret が同一 Namespace に存在し、証明書と秘密鍵のペアが有効か確認する',
      'バックエンド Service のポート名・番号と EndpointSlice の Ready 状態を確認する',
    ],
    commands: [
      { cmd: 'kubectl describe ingress <name>', desc: 'Backend の IP 解決状況とイベントを確認' },
      { cmd: 'kubectl describe httproute <name>', desc: 'Gateway API の Accepted / ResolvedRefs 状態を確認' },
    ],
  },
  {
    id: 'stuck-terminating',
    symptom: 'Namespace / PVC / リソースが Terminating で消えない',
    summary: 'Finalizer を解除するコントローラが停止している、または削除対象に紐づく依存リソースが残っている。',
    nodeIds: ['garbage-collection', 'namespace', 'pvc', 'pv', 'crd', 'operator'],
    checklist: [
      '`metadata.finalizers` にどの Finalizer が残っているか確認する',
      'PVC が Terminating の場合、まだその PVC をマウントしている Pod（完了済み Job の Pod 含む）が残っていないか確認する（`kubernetes.io/pvc-protection`）',
      'Namespace の場合、`kubectl api-resources --verbs=list --namespaced -o name` で残存する CR や Webhook 障害を確認する',
      '外部クラウド資源の後片付けを担う Operator が動いているか確認し、安易に Finalizer を手動消去しない',
    ],
    commands: [
      { cmd: 'kubectl get <kind> <name> -o jsonpath="{.metadata.finalizers}"', desc: '残っている Finalizer を特定' },
      { cmd: 'kubectl describe ns <namespace>', desc: 'Namespace 削除を止めている Conditions を確認' },
    ],
  },
  {
    id: 'forbidden-admission',
    symptom: '403 Forbidden や Admission 拒否でデプロイできない',
    summary: 'RBAC 権限不足、Pod Security Standards 違反、または ValidatingAdmissionPolicy / Webhook によるブロック。',
    nodeIds: ['apiserver', 'rbac', 'serviceaccount', 'admission-control', 'pod-security', 'security-context', 'validating-admission-policy'],
    checklist: [
      'エラーメッセージが `is forbidden:` なら RBAC 権限不足、`violates PodSecurity` なら PSS 違反、`admission webhook` ならポリシー拒否',
      '`kubectl auth can-i` で対象ユーザー／ServiceAccount の権限有無を確認する',
      'Restricted PSS の場合は `runAsNonRoot: true`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, `seccompProfile` を確認する',
    ],
    commands: [
      { cmd: 'kubectl auth can-i create deployments --as=system:serviceaccount:<ns>:<sa>', desc: 'ServiceAccount の操作可否をテスト' },
      { cmd: 'kubectl get validatingadmissionpolicies,validatingwebhookconfigurations', desc: '有効な Admission ポリシー・Webhook を確認' },
    ],
  },
];

export const COMPARISONS: ComparisonTable[] = [
  {
    id: 'workloads-cmp',
    title: '迷いやすい比較：Deployment vs StatefulSet vs DaemonSet',
    nodeIds: ['deployment', 'statefulset', 'daemonset', 'replicaset'],
    headers: ['観点', 'Deployment', 'StatefulSet', 'DaemonSet'],
    rows: [
      ['主な用途', 'ステートレス Web API / Worker', 'DB / 分散キュー / クラスタ型ソフト', 'ログ・監視・CNI 等ノード常駐エージェント'],
      ['Pod 名・ID', 'ランダムハッシュ（交換可能）', '固定連番（app-0, app-1…）', 'ノードごとに 1 Pod 生成'],
      ['ストレージ', '通常なし（または共有 RWX）', 'Pod ごとに専用 PVC（再起動後も維持）', 'hostPath 等ノードローカル参照が多い'],
      ['DNS・通信', '通常の ClusterIP Service', 'Headless Service で個別 Pod 固定 DNS', 'HostPort や Node 内部通信が中心'],
      ['起動・更新順序', '並列にローリング更新', '順序付き（0→1→2 / 逆順停止）が既定', 'ノード単位で 1 台ずつ更新'],
    ],
  },
  {
    id: 'ingress-gateway-cmp',
    title: '迷いやすい比較：Service (LB) vs Ingress vs Gateway API',
    nodeIds: ['service', 'ingress', 'gateway-api'],
    headers: ['観点', 'Service (LoadBalancer)', 'Ingress', 'Gateway API'],
    rows: [
      ['主なレイヤー', 'L4 (TCP / UDP)', 'L7 (HTTP / HTTPS)', 'L4 + L7 (HTTP/gRPC/TCP/TLS)'],
      ['LB コスト集約', 'Service ごとに LB が増えやすい', '1つの LB で複数 Service を集約', '1つの Gateway で複数 Route を集約'],
      ['権限分離', '単一リソース', 'インフラ設定と経路が 1 オブジェクトに混在', 'GatewayClass / Gateway / Route で明確分離'],
      ['高度なルーティング', '不可', '実装固有 Annotation に依存', '重み付きカナリア・ヘッダ操作等を標準 API 化'],
      ['現在位置づけ', 'L4 公開の標準', '機能凍結（メンテナンスモード）', '次世代の公式標準（推奨）'],
    ],
  },
  {
    id: 'probes-cmp',
    title: '迷いやすい比較：Startup vs Readiness vs Liveness Probe',
    nodeIds: ['container-lifecycle', 'pod'],
    headers: ['Probe 種別', '失敗時の挙動', '使う目的', 'よくある注意点'],
    rows: [
      ['Startup Probe', '閾値超過でコンテナ再起動', '起動が遅いアプリの準備完了を待つ', '成功するまで Liveness / Readiness を待機させる'],
      ['Readiness Probe', 'EndpointSlice から除外（再起動しない）', 'トラフィックを受けられる準備ができたか判定', '一時的な過負荷・依存先準備中の切り離しに有効'],
      ['Liveness Probe', 'コンテナを強制再起動', 'デッドロック等の回復不能状態を検知', '外部 DB チェックを入れると全 Pod 連鎖再起動の危険'],
    ],
  },
  {
    id: 'config-secret-cmp',
    title: '迷いやすい比較：ConfigMap vs Secret',
    nodeIds: ['configmap', 'secret', 'volume'],
    headers: ['観点', 'ConfigMap', 'Secret'],
    rows: [
      ['用途', '環境変数・設定ファイル（非機密）', 'パスワード・APIキー・TLS証明書（機密）'],
      ['Pod マウント先', '通常のディスク上のボリューム', 'tmpfs（メモリ上・ディスクに平文を残さない）'],
      ['RBAC 制御', '広く読み取りを許可されやすい', '対象ワークロードだけに閲覧権限を厳格制限'],
      ['Git 管理', 'そのまま Git 管理して OK', 'Base64 は平文同然。External Secrets / KMS 併用が必須'],
    ],
  },
  {
    id: 'rbac-scope-cmp',
    title: '迷いやすい比較：Role / RoleBinding vs ClusterRole / ClusterRoleBinding',
    nodeIds: ['rbac', 'serviceaccount', 'namespace'],
    headers: ['組み合わせ', '有効範囲', 'よくある使い分け'],
    rows: [
      ['Role + RoleBinding', '単一 Namespace 内のみ', '特定アプリ専用の最小権限ロール'],
      ['ClusterRole + RoleBinding', 'RoleBinding がある Namespace 内のみ', '「閲覧専用」など共通権限テンプレートを複数 NS で再利用'],
      ['ClusterRole + ClusterRoleBinding', 'クラスタ全体（Node/PV 含む）', 'クラスタ管理者・監視エージェント・Operator 用'],
    ],
  },
  {
    id: 'autoscaling-cmp',
    title: '迷いやすい比較：HPA vs VPA vs Cluster Autoscaler / Karpenter',
    nodeIds: ['hpa', 'vpa-cluster-autoscaler', 'resources'],
    headers: ['仕組み', '調整する対象', 'スケール軸', '併用時のポイント'],
    rows: [
      ['HPA', 'Deployment / StatefulSet の replicas', 'Pod 数を水平増減', 'ステートレス Web API の基本。Requests 設定が必須'],
      ['VPA', 'Pod の CPU / Memory Requests・Limits', '1 Pod あたりの縦サイズ', '同一メトリクス（CPU等）で HPA と同時運用は競合に注意'],
      ['Cluster Autoscaler / Karpenter', 'Worker Node の台数・インスタンス型', 'ノード層を水平増減', 'Pending Pod を検知してノード追加。HPA と組み合わせるのが王道'],
    ],
  },
  {
    id: 'packaging-gitops-cmp',
    title: '迷いやすい比較：Helm vs Kustomize vs Argo CD',
    nodeIds: ['helm', 'kustomize', 'argocd', 'kubectl'],
    headers: ['ツール', '主な役割', '強み', 'よくある併用パターン'],
    rows: [
      ['Helm', 'パッケージ化・テンプレート展開', 'サードパーティ基盤ツール（Prometheus等）の導入・配布に最強', 'Argo CD から Helm Chart を指定してデプロイ'],
      ['Kustomize', 'パッチによる環境差分合成', '素の YAML のまま読める。自社アプリの dev/stg/prod 管理に最適', 'Base + Overlays を Git 管理し Argo CD で自動同期'],
      ['Argo CD', 'Git → クラスタの継続的同期（CD）', 'Pull 型 GitOps・Drift 自動修復・UI による状態可視化', 'Helm と Kustomize の両方を描画エンジンとして統合運用'],
    ],
  },
  {
    id: 'policy-cmp',
    title: '迷いやすい比較：ValidatingAdmissionPolicy (CEL) vs Kyverno vs OPA Gatekeeper',
    nodeIds: ['validating-admission-policy', 'policy-engines', 'admission-control', 'pod-security'],
    headers: ['方式', '記述言語', '実行場所', '向いている用途'],
    rows: [
      ['ValidatingAdmissionPolicy', 'CEL（式言語）', 'kube-apiserver 内蔵（Webhook不要）', 'タグ制限・必須ラベル等の軽量で高可用な検証ルール'],
      ['Kyverno', 'YAML ネイティブ', '外部 Admission Webhook', 'イメージ署名検証、自動書き換え（Mutate）、リソース自動生成（Generate）'],
      ['OPA Gatekeeper', 'Rego', '外部 Admission Webhook', '複雑な条件ロジックや Terraform/API 等と共通の OPA ポリシー資産活用'],
    ],
  },
];
