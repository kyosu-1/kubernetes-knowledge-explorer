import type { K8sNode } from '../types';

export const INFRA_NODES: K8sNode[] = [
  // ===================== Networking (9) =====================
  {
    id: 'service',
    name: 'Service',
    subtitle: '変動するPod群への安定した仮想IPと負荷分散',
    category: 'networking',
    apiGroup: 'v1',
    kindTag: 'API Object',
    summary: [
      '作成・削除で IP が変わり続ける Pod 群に対し、不変の仮想 IP（ClusterIP）とクラスタ内 DNS 名を提供する。',
      'selector に一致する Ready 状態の Pod へ自動で L4 負荷分散する（実体は EndpointSlice + kube-proxy / eBPF）。',
      '用途に応じて ClusterIP（クラスタ内）、NodePort（ノード公開）、LoadBalancer（外部LB連携）、ExternalName を使い分ける。',
    ],
    explanation:
      'Kubernetes ネットワーキングの土台です。フロントエンドがバックエンド Pod の IP を直接知らなくても、`http://api-server.default.svc.cluster.local`（同一 Namespace 内なら `http://api-server`）へ繋ぐだけで常に健全な Pod に振り分けられます。',
    pitfalls: [
      'Service の selector と Pod の labels が1文字でもズレていると通信できない（`kubectl get endpointslices` が空になる）。',
      'Pod の Readiness Probe が通っていない場合も振り分け対象から外れる。',
    ],
    yaml: {
      title: 'ClusterIP Service 最小例',
      code: `apiVersion: v1
kind: Service
metadata:
  name: api-server
spec:
  type: ClusterIP
  selector:
    app: api-server
  ports:
    - name: http
      port: 80
      targetPort: 8080`,
    },
    kubectl: [
      { cmd: 'kubectl get svc,endpointslices -l app=api-server', desc: 'Serviceと紐づくバックエンドPod IPを確認' },
    ],
    diagram: {
      title: '外部リクエストが Pod に到達するまでの通信経路',
      mermaid: `flowchart LR
  Client["外部クライアント"] --> LB["Cloud LoadBalancer"]
  LB --> GW["Gateway / Ingress Controller"]
  GW -->|"L7ルーティング (Host/Path)"| SVC["Service (ClusterIP / 仮想IP)"]
  SVC -.->|"宛先リスト参照"| EPS["EndpointSlice (Ready Pod IP群)"]
  SVC -->|"L4転送 (kube-proxy / eBPF)"| P1["Pod A (10.244.1.5:8080)"]
  SVC --> P2["Pod B (10.244.2.9:8080)"]`,
    },
    docs: {
      docSlug: 'concepts/services-networking/service',
      enUrl: 'https://kubernetes.io/docs/concepts/services-networking/service/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/services-networking/service/',
    },
    x: 564,
    y: 496,
  },
  {
    id: 'endpointslice',
    name: 'EndpointSlice',
    subtitle: 'Service配下のPod IPリストを分割管理',
    category: 'networking',
    apiGroup: 'discovery.k8s.io/v1',
    kindTag: 'API Object',
    summary: [
      'Service のバックエンドとなる Pod IP・ポート・Ready状態・Topology（ゾーン）情報を保持するオブジェクト。',
      '旧 Endpoints API は全 Pod を1オブジェクトに詰めていたため大規模環境でボトルネック化。最大100件単位で分割する EndpointSlice が後継となった。',
      'kube-proxy や Ingress/Gateway コントローラ、Service Mesh がこのリストを監視して実際のルーティング先を更新する。',
    ],
    explanation:
      'Service と Pod の間を実際に繋いでいるのが EndpointSlice です。Pod が1つ増減したときも変更があったスライスだけ全ノードへ配信すれば済むため、数千 Pod 規模のクラスタでもネットワーク更新負荷を大幅に抑えられます。',
    kubectl: [
      { cmd: 'kubectl get endpointslices -l kubernetes.io/service-name=api-server -o yaml', desc: '対象ServiceのEndpointSlice詳細を確認' },
    ],
    docs: {
      docSlug: 'concepts/services-networking/endpoint-slices',
      enUrl: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/services-networking/endpoint-slices/',
    },
    x: 774,
    y: 496,
  },
  {
    id: 'headless-service',
    name: 'Headless Service',
    subtitle: 'ClusterIPを持たずPod IPをDNSで直接返す',
    category: 'networking',
    apiGroup: 'v1 (Service)',
    kindTag: 'Pattern',
    summary: [
      'Service の `spec.clusterIP: None` を指定した形態。単一の仮想IPや kube-proxy による負荷分散を行わない。',
      'CoreDNS に問い合わせると、背後の全 Ready Pod の A/AAAA レコード一覧を直接返す。',
      'StatefulSet と組み合わせることで `db-0.db-headless.default.svc.cluster.local` のような個別Pod固定DNS名を実現する。',
    ],
    explanation:
      '分散データベースや gRPC クライアントサイド負荷分散など、「ランダムな1台ではなく特定のノード（例: Primary）や全ピアへ直接繋ぎたい」ケースで使われます。',
    yaml: {
      title: 'Headless Service 例',
      code: `apiVersion: v1
kind: Service
metadata:
  name: db-headless
spec:
  clusterIP: None
  selector:
    app: db
  ports:
    - port: 5432`,
    },
    docs: {
      docSlug: 'concepts/services-networking/service',
      enUrl: 'https://kubernetes.io/docs/concepts/services-networking/service/#headless-services',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/services-networking/service/#headless-services',
    },
    x: 984,
    y: 496,
  },
  {
    id: 'ingress',
    name: 'Ingress',
    subtitle: 'HTTP/HTTPSの外部公開とL7ルーティング',
    category: 'networking',
    apiGroup: 'networking.k8s.io/v1',
    kindTag: 'API Object',
    summary: [
      'クラスタ外部からの HTTP / HTTPS 通信をホスト名やパスに応じて内部 Service へ振り分ける L7 ルーティング仕様。',
      'TLS 終端（証明書指定）や複数サービスの単一ロードバランサ集約を行える。',
      'Ingress オブジェクト単体では動作せず、Ingress Controller（NGINX, Envoy, ALB 等）の実装が必要。現在は次世代の Gateway API へ移行が進んでいる。',
    ],
    explanation:
      'Service の type: LoadBalancer をサービスごとに作るとクラウドLBのコストが膨らみますが、Ingress を使えば1つの入口で `api.example.com` や `/v1` などのルール別に複数 Service へ振り分けられます。ただし高度な機能（カナリア重み付け・ヘッダ書き換え等）が実装固有の Annotation に依存しがちという課題があり、後継として Gateway API が策定されました。',
    yaml: {
      title: 'Ingress マニフェスト例',
      code: `apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: web-ingress
spec:
  ingressClassName: nginx
  rules:
    - host: app.example.com
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: api-server
                port:
                  number: 80`,
    },
    kubectl: [
      { cmd: 'kubectl get ingress,ingressclass', desc: 'Ingress と利用可能な IngressClass を確認' },
    ],
    docs: {
      docSlug: 'concepts/services-networking/ingress',
      enUrl: 'https://kubernetes.io/docs/concepts/services-networking/ingress/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/services-networking/ingress/',
    },
    x: 564,
    y: 582,
  },
  {
    id: 'gateway-api',
    name: 'Gateway API',
    subtitle: '役割分離された次世代L4/L7ルーティング標準',
    category: 'networking',
    apiGroup: 'gateway.networking.k8s.io/v1',
    kindTag: 'API Object (CRD)',
    summary: [
      'Ingress の後継となる公式ルーティング仕様。GatewayClass（基盤）・Gateway（クラスタ運用者）・HTTPRoute 等（アプリ開発者）の3層に役割を分離。',
      '重み付きトラフィック分割（カナリア）、ヘッダ操作、クロスNamespace参照（ReferenceGrant）、gRPC/TCP/TLS ルーティングを標準APIで表現できる。',
      'Annotation 乱立から脱却し、Envoy Gateway / Cilium / Istio / GKE Gateway 等でポータブルに扱える。',
    ],
    explanation:
      'Ingress で悩ましかった「権限分離の難しさ」と「実装依存 Annotation の氾濫」を解決するために SIG-NETWORK が設計した次世代標準です。インフラ担当が Gateway（TLSやIP）を管理し、アプリチームが自分の Namespace 内で HTTPRoute だけを安全に定義できる設計が実務で高く評価されています。',
    yaml: {
      title: 'Gateway API（HTTPRoute カナリア分割例）',
      code: `apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: api-route
spec:
  parentRefs:
    - name: prod-gateway
  hostnames: ["api.example.com"]
  rules:
    - backendRefs:
        - name: api-v1
          port: 80
          weight: 90
        - name: api-v2
          port: 80
          weight: 10`,
    },
    diagram: {
      title: 'Gateway API の 3 層ロール分離モデル',
      mermaid: `flowchart TD
  GC["GatewayClass<br/>(基盤提供者: Envoy / Cilium / GKE)"] --> GW["Gateway<br/>(クラスタ運用者: TLS・Listener・IP)"]
  GW --> R1["HTTPRoute (Team A)<br/>/orders → order-svc"]
  GW --> R2["HTTPRoute (Team B)<br/>/users → user-svc (90/10 Canary)"]
  R1 --> S1["Service: order-svc"]
  R2 --> S2["Service: user-svc v1/v2"]`,
    },
    docs: {
      docSlug: 'concepts/services-networking/gateway',
      enUrl: 'https://kubernetes.io/docs/concepts/services-networking/gateway/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/services-networking/gateway/',
    },
    x: 774,
    y: 582,
  },
  {
    id: 'dns-service',
    name: 'DNS (CoreDNS)',
    subtitle: 'クラスタ内のサービスディスカバリ基盤',
    category: 'networking',
    apiGroup: 'Add-on / DNS',
    kindTag: 'Component',
    summary: [
      'クラスタ内の Service と Pod に対する名前解決を提供する DNS サーバー（標準実装は CoreDNS）。',
      'Service は `<service>.<namespace>.svc.cluster.local` の FQDN で名前解決でき、同一 Namespace 内なら `<service>` だけで引ける。',
      '各 Pod の `/etc/resolv.conf` に kubelet が CoreDNS の IP と search ドメイン（`ndots:5`）を自動注入する。',
    ],
    explanation:
      'マイクロサービス間で互いを発見する基本メカニズムです。Pod が外部ドメイン（例: `api.github.com`）を引く際、デフォルトの `ndots:5` 設定によりクラスタ内 search ドメインを先に4回探索するため、高トラフィック環境では FQDN 末尾にドットを付けるか NodeLocal DNSCache の導入が効きます。',
    pitfalls: [
      'CoreDNS の Pod 数が不足していると、クラスタ全体の名前解決タイムアウトを引き起こす。',
    ],
    kubectl: [
      { cmd: 'kubectl get configmap coredns -n kube-system -o yaml', desc: 'CoreDNS の Corefile 設定を確認' },
    ],
    docs: {
      docSlug: 'concepts/services-networking/dns-pod-service',
      enUrl: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/services-networking/dns-pod-service/',
    },
    x: 984,
    y: 582,
  },
  {
    id: 'network-policy',
    name: 'NetworkPolicy',
    subtitle: 'Pod間のL3/L4通信を制限するファイアウォール',
    category: 'networking',
    apiGroup: 'networking.k8s.io/v1',
    kindTag: 'API Object',
    summary: [
      'デフォルトでは全Pod間が通信許可（All Allow）のクラスタで、Pod単位の Ingress（受信）/ Egress（送信）通信を制御する。',
      'podSelector・namespaceSelector・ipBlock・ポート番号の組み合わせでホワイトリスト形式のルールを記述する。',
      '実際にルールを強制するには NetworkPolicy 対応の CNI（Cilium, Calico 等）がクラスタに必要。',
    ],
    explanation:
      'マルチテナント環境や本番クラスタでの横展開（Lateral Movement）防止に不可欠です。ある Pod を対象とする NetworkPolicy が1つでも適用されると、その方向（Ingress/Egress）は「明示許可された通信以外すべて拒否（Default Deny）」に切り替わります。',
    pitfalls: [
      'Egress を制限する NetworkPolicy を作るとき、CoreDNS（UDP/TCP 53番ポート）への通信許可を忘れると全名前解決が失敗する。',
    ],
    yaml: {
      title: 'NetworkPolicy 例（frontendからの8080のみ許可）',
      code: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-frontend-to-api
spec:
  podSelector:
    matchLabels:
      app: api-server
  policyTypes: ["Ingress"]
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: frontend
      ports:
        - protocol: TCP
          port: 8080`,
    },
    diagram: {
      title: 'NetworkPolicy による Default Deny とホワイトリスト許可',
      mermaid: `flowchart LR
  FE["Pod: frontend"] -->|"TCP 8080 許可"| API["Pod: api-server<br/>(NetworkPolicy適用)"]
  OTHER["その他すべてのPod"] -.->|"Default Deny (遮断)"| API
  API -->|"TCP 5432 許可"| DB["Pod: postgres"]
  API -->|"UDP/TCP 53 許可"| DNS["CoreDNS"]`,
    },
    docs: {
      docSlug: 'concepts/services-networking/network-policies',
      enUrl: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/services-networking/network-policies/',
    },
    x: 564,
    y: 668,
  },
  {
    id: 'cni',
    name: 'Network Plugins (CNI)',
    subtitle: 'PodへのIP割当とノード間ネットワーク実装',
    category: 'networking',
    apiGroup: 'Interface (CNCF)',
    kindTag: 'Interface',
    summary: [
      'Container Network Interface（CNI）仕様に準拠したプラグインが、Pod 作成時に仮想NIC作成・IP割当・ルーティング設定を担う。',
      '「全PodはNATなしで互いのIPに直接到達できる」という Kubernetes ネットワークモデルを実現する。',
      '代表的な実装に Cilium（eBPF）、Calico（BGP/VXLAN）、Flannel、AWS VPC CNI などがある。',
    ],
    explanation:
      'Kubernetes 本体はネットワーク実装を内包しておらず、CNI プラグインに委譲しています。小規模・検証ならシンプルな Flannel、本番の NetworkPolicy や可観測性・高性能ルーティングを求めるなら eBPF ベースの Cilium や Calico が広く採用されています。',
    docs: {
      docSlug: 'concepts/extend-kubernetes/compute-storage-net/network-plugins',
      enUrl: 'https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/',
    },
    x: 774,
    y: 668,
  },
  {
    id: 'service-topology',
    name: 'Cluster Networking Model',
    subtitle: 'Pod/Node/Service通信の4大原則とデュアルスタック',
    category: 'networking',
    apiGroup: 'Architecture',
    kindTag: 'Concept',
    summary: [
      'Kubernetes のネットワークは「全Podが固有IPを持ち、NATなしでPod間通信できる」フラットなモデルを前提とする。',
      'IPv4/IPv6 デュアルスタックや Topology Aware Routing（同一ゾーン内優先転送）でレイテンシと通信コストを最適化できる。',
      'Pod CIDR・Service CIDR・Node ネットワークのアドレス空間が重複しない設計がクラスタ構築時の要。',
    ],
    explanation:
      'Docker の単体ホストにおけるポートフォワーディング地獄を解消したのが Kubernetes の「IP-per-Pod」モデルです。Pod 自身が1台のVMのように振る舞うため、アプリ側のポート衝突を気にせず Service Discovery や既存プロトコルをそのまま移行できます。',
    docs: {
      docSlug: 'concepts/cluster-administration/networking',
      enUrl: 'https://kubernetes.io/docs/concepts/cluster-administration/networking/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/cluster-administration/networking/',
    },
    x: 984,
    y: 668,
  },

  // ===================== Storage & Config (7) =====================
  {
    id: 'volume',
    name: 'Volume',
    subtitle: 'Pod内コンテナで共有するストレージ抽象化',
    category: 'storage-config',
    apiGroup: 'v1 (PodSpec)',
    kindTag: 'Concept',
    summary: [
      'コンテナ単体のファイルシステムは再起動で消えるが、Volume は Pod のライフサイクルに紐づいてデータを保持・共有する。',
      '一時領域の `emptyDir`、設定注入の `configMap` / `secret`、永続領域の `persistentVolumeClaim` など多彩な種別がある。',
      '同一 Pod 内の複数コンテナが同じ Volume を別々のパスにマウントしてファイル連携できる。',
    ],
    explanation:
      'Volume は「Pod から見たマウント口」の抽象化です。キャッシュや一時作業領域には `emptyDir`（`medium: Memory` で tmpfs 化も可能）、Pod 削除後も残したいデータには PVC 経由の永続ストレージを使います。',
    docs: {
      docSlug: 'concepts/storage/volumes',
      enUrl: 'https://kubernetes.io/docs/concepts/storage/volumes/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/storage/volumes/',
    },
    x: 1268,
    y: 496,
  },
  {
    id: 'pvc',
    name: 'PersistentVolumeClaim',
    subtitle: 'アプリ側からの永続ストレージ要求チケット',
    category: 'storage-config',
    apiGroup: 'v1',
    kindTag: 'API Object',
    summary: [
      '開発者・Pod が「20Gi の ReadWriteOnce ディスクが欲しい」とストレージを要求する Namespace スコープのAPI。',
      '基盤の具体的なディスク種別（AWS EBS / GCP PD / NFS等）を隠蔽し、StorageClass 名で抽象的に指定できる。',
      'Pod は PVC を Volume としてマウントし、裏側では PVC と PV が 1対1 でバインドされる。',
    ],
    explanation:
      'Pod が「CPU 500m 欲しい」と要求するように、ストレージを要求する仕組みが PVC です。AccessMode は主に `ReadWriteOnce (RWO: 単一ノード読み書き)`、`ReadOnlyMany (ROX)`、`ReadWriteMany (RWX: 複数ノード同時読み書き・NFS/EFS等)` の3種を使い分けます。',
    yaml: {
      title: 'PVC マニフェスト例',
      code: `apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: app-data
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: standard-rwo
  resources:
    requests:
      storage: 20Gi`,
    },
    kubectl: [
      { cmd: 'kubectl get pvc,pv', desc: 'PVCのBound状態と紐づくPVを確認' },
    ],
    diagram: {
      title: 'PVC による動的プロビジョニングの流れ',
      mermaid: `flowchart LR
  POD["Pod (volumeMounts)"] -->|"参照"| PVC["PersistentVolumeClaim (20Gi / RWO)"]
  PVC -->|"storageClassName指定"| SC["StorageClass"]
  SC -->|"Provisioner呼出"| CSI["CSI Driver (EBS / PD / Ceph等)"]
  CSI -->|"実ディスク作成 & PV生成"| PV["PersistentVolume (Bound)"]
  PVC <-->|"1対1バインド"| PV`,
    },
    docs: {
      docSlug: 'concepts/storage/persistent-volumes',
      enUrl: 'https://kubernetes.io/docs/concepts/storage/persistent-volumes/#persistentvolumeclaims',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/storage/persistent-volumes/#persistentvolumeclaims',
    },
    x: 1480,
    y: 496,
  },
  {
    id: 'pv',
    name: 'PersistentVolume',
    subtitle: 'クラスタ内の実永続ストレージを表すAPI',
    category: 'storage-config',
    apiGroup: 'v1',
    kindTag: 'API Object',
    summary: [
      'クラスタ内に確保された実ストレージ領域（クラウドブロックストレージ・NFS等）を表すクラスタスコープのAPI。',
      '管理者が事前作成（静的）するか、StorageClass 経由で自動生成（動的プロビジョニング）される。',
      '`persistentVolumeReclaimPolicy`（Retain / Delete）で PVC 削除後に実ディスクを残すか消すかを決める。',
    ],
    explanation:
      'PV は Node と同様にクラスタ全体の共有リソースプールに属します。モダンな環境では手動で PV を書くことは少なく、PVC を作ると StorageClass + CSI ドライバが自動で PV と実クラウドディスクを生成・バインドしてくれます。本番DBでは誤削除防止のため ReclaimPolicy を `Retain` にするのが安全です。',
    docs: {
      docSlug: 'concepts/storage/persistent-volumes',
      enUrl: 'https://kubernetes.io/docs/concepts/storage/persistent-volumes/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/storage/persistent-volumes/',
    },
    x: 1268,
    y: 578,
  },
  {
    id: 'storageclass',
    name: 'StorageClass',
    subtitle: 'ストレージの性能クラスと動的作成ルール',
    category: 'storage-config',
    apiGroup: 'storage.k8s.io/v1',
    kindTag: 'API Object',
    summary: [
      '「高速SSD」「標準HDD」「共有ファイルシステム」などのストレージ種別と、動的プロビジョニング用 CSI ドライバを定義する。',
      '`volumeBindingMode: WaitForFirstConsumer` を指定すると、Pod の配置先 AZ が決まってから同じ AZ にディスクを作成できる。',
      '`allowVolumeExpansion: true` により、PVC のサイズ変更だけでオンライン容量拡張が可能になる。',
    ],
    explanation:
      'マルチAZクラスタでは `WaitForFirstConsumer` が非常に重要です。もし `Immediate` だと PVC 作成瞬間にランダムな AZ にディスクが作られ、別 AZ に配置された Pod からマウントできず Pending になるトラブルが起きます。',
    yaml: {
      title: 'StorageClass 例（WaitForFirstConsumer）',
      code: `apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast-ssd
provisioner: pd.csi.storage.gke.io
parameters:
  type: pd-ssd
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
reclaimPolicy: Retain`,
    },
    kubectl: [
      { cmd: 'kubectl get sc', desc: '利用可能な StorageClass とデフォルト設定を確認' },
    ],
    docs: {
      docSlug: 'concepts/storage/storage-classes',
      enUrl: 'https://kubernetes.io/docs/concepts/storage/storage-classes/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/storage/storage-classes/',
    },
    x: 1480,
    y: 578,
  },
  {
    id: 'csi',
    name: 'Storage Interface (CSI)',
    subtitle: '外部ストレージ連携の標準プラグイン仕様',
    category: 'storage-config',
    apiGroup: 'Interface (gRPC)',
    kindTag: 'Interface',
    summary: [
      'Container Storage Interface（CSI）は、ベンダー固有のストレージ操作コードを Kubernetes コアから分離する標準仕様。',
      'ボリュームの作成・削除（Provision）、ノードへのアタッチ（Attach）、Pod へのマウント（Mount）、スナップショット取得を担う。',
      'AWS EBS CSI、GCE PD CSI、Rook-Ceph、Longhorn など主要ストレージはすべて CSI ドライバとして提供される。',
    ],
    explanation:
      'CRI（ランタイム）・CNI（ネットワーク）と並ぶ3大拡張インターフェースのひとつです。クラスタ内では Control Plane 側の Controller プラグインと、各ノードに DaemonSet で動く Node プラグインの組で動作します。',
    docs: {
      docSlug: 'concepts/storage/volumes',
      enUrl: 'https://kubernetes.io/docs/concepts/storage/volumes/#csi',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/storage/volumes/#csi',
    },
    x: 1268,
    y: 660,
  },
  {
    id: 'configmap',
    name: 'ConfigMap',
    subtitle: '非機密な設定データをコンテナから分離',
    category: 'storage-config',
    apiGroup: 'v1',
    kindTag: 'API Object',
    summary: [
      '環境変数や設定ファイル（nginx.conf 等）などの非機密データを Key-Value で保持し、コンテナイメージから設定を切り離す。',
      'Pod へは環境変数（`env` / `envFrom`）または Volume マウント（設定ファイル）として注入できる。',
      '`immutable: true` を設定すると、誤書き換え防止と apiserver の Watch 負荷軽減に効果がある。',
    ],
    explanation:
      '同じコンテナイメージを dev / staging / prod 環境へそのまま昇格させるための必須リソースです。Volume としてマウントした場合は ConfigMap 更新後に kubelet が自動同期しますが、環境変数として注入した値は Pod 再起動まで反映されません（`subPath` マウント時も自動更新されない点に注意）。',
    pitfalls: [
      'ConfigMap のデータサイズ上限は 1MiB（etcd の値サイズ制約に由来）。巨大なバイナリやデータセットは置かない。',
    ],
    yaml: {
      title: 'ConfigMap マニフェスト例',
      code: `apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  LOG_LEVEL: "info"
  app.yaml: |
    timeout: 30s
    retry: 3`,
    },
    kubectl: [
      { cmd: 'kubectl create configmap app-config --from-file=config/', desc: 'ローカル設定ファイルからConfigMap生成' },
    ],
    docs: {
      docSlug: 'concepts/configuration/configmap',
      enUrl: 'https://kubernetes.io/docs/concepts/configuration/configmap/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/configuration/configmap/',
    },
    x: 1480,
    y: 660,
  },
  {
    id: 'secret',
    name: 'Secret',
    subtitle: 'パスワード・トークン・TLS証明書の管理',
    category: 'storage-config',
    apiGroup: 'v1',
    kindTag: 'API Object',
    summary: [
      'APIキー・DBパスワード・TLS証明書・レジストリ認証情報など機密情報を扱うためのオブジェクト。',
      'Pod へ Volume マウントするとディスクではなく tmpfs（RAM上）に展開され、ノードのディスクに平文を残さない。',
      'マニフェスト上の Base64 は暗号化ではないため、Git 直コミット厳禁。External Secrets Operator や Sealed Secrets、KMS暗号化と併用する。',
    ],
    explanation:
      'ConfigMap と使い方はよく似ていますが、RBAC で Secret の閲覧権限を厳しく絞れる点・必要ノードにのみ配布される点・メモリ上マウントされる点が異なります。実務では AWS Secrets Manager / GCP Secret Manager / Vault を正とし、External Secrets Operator で同期するのが主流です。',
    pitfalls: [
      'Base64 エンコードを暗号化と勘違いして Git リポジトリへ平文同様にコミットしてしまう事故が非常に多い。',
    ],
    yaml: {
      title: 'Secret マニフェスト例（stringData利用）',
      code: `apiVersion: v1
kind: Secret
metadata:
  name: db-credentials
type: Opaque
stringData:
  DB_USER: "app_user"
  DB_PASS: "replace-via-secret-manager"`,
    },
    kubectl: [
      { cmd: 'kubectl get secret db-credentials -o jsonpath="{.data.DB_USER}" | base64 -d', desc: 'Secretの特定キーをデコード確認' },
    ],
    docs: {
      docSlug: 'concepts/configuration/secret',
      enUrl: 'https://kubernetes.io/docs/concepts/configuration/secret/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/configuration/secret/',
    },
    x: 1268,
    y: 742,
  },
  {
    id: 'volume-snapshot',
    name: 'VolumeSnapshot',
    subtitle: 'PVC永続ディスクの標準スナップショット＆リストア',
    category: 'storage-config',
    apiGroup: 'snapshot.storage.k8s.io/v1',
    kindTag: 'API Object (CRD)',
    summary: [
      '稼働中ボリュームの特定時点のスナップショットを Kubernetes API で宣言的に取得・管理する仕組み。',
      'PVC / PV / StorageClass の対と同じく、`VolumeSnapshot` / `VolumeSnapshotContent` / `VolumeSnapshotClass` の3層構造を持つ。',
      'リストア時は新しい PVC の `spec.dataSource` に VolumeSnapshot を指定するだけで復元ディスクを作成できる。',
    ],
    explanation:
      'CSI ドライバのスナップショット機能（AWS EBS Snapshot, GCE Snapshot 等）を Kubernetes ネイティブな API で抽象化します。データベースの定期バックアップや、本番データの検証環境クローン作成を宣言的に自動化できます。',
    yaml: {
      title: 'VolumeSnapshot 取得マニフェスト例',
      code: `apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshot
metadata:
  name: db-snap-20261213
spec:
  volumeSnapshotClassName: csi-snapclass
  source:
    persistentVolumeClaimName: data-db-0`,
    },
    docs: {
      docSlug: 'concepts/storage/volume-snapshots',
      enUrl: 'https://kubernetes.io/docs/concepts/storage/volume-snapshots/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/storage/volume-snapshots/',
    },
    x: 1480,
    y: 742,
  },

  // ===================== Security & Access (7) =====================
  {
    id: 'namespace',
    name: 'Namespace',
    subtitle: 'クラスタ内の論理分離とスコープ境界',
    category: 'security',
    apiGroup: 'v1',
    kindTag: 'API Object',
    summary: [
      '単一クラスタ内のリソースをチーム・環境・アプリ単位で論理的に分割する仮想パーティション。',
      'RBAC 権限・ResourceQuota（総リソース上限）・LimitRange・NetworkPolicy の適用境界になる。',
      'Node・PV・StorageClass・ClusterRole などはクラスタスコープであり Namespace に属さない。',
    ],
    explanation:
      'Namespace 自体は強固なネットワーク分離やカーネル分離を自動で提供するわけではありません（別 Namespace の Pod にもデフォルトでは通信可能）。RBAC・ResourceQuota・NetworkPolicy・Pod Security Standards を組み合わせて初めて安全なマルチテナント境界として機能します。',
    kubectl: [
      { cmd: 'kubectl get ns', desc: 'Namespace一覧を表示' },
      { cmd: 'kubectl api-resources --namespaced=false', desc: 'クラスタスコープのリソース一覧を確認' },
    ],
    docs: {
      docSlug: 'concepts/overview/working-with-objects/namespaces',
      enUrl: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/overview/working-with-objects/namespaces/',
    },
    x: 64,
    y: 832,
  },
  {
    id: 'serviceaccount',
    name: 'ServiceAccount',
    subtitle: 'Pod内プロセスに与えるワークロードID',
    category: 'security',
    apiGroup: 'v1',
    kindTag: 'API Object',
    summary: [
      '人間のユーザーではなく、Pod 内のプロセスが kube-apiserver や外部クラウドAPIと認証するためのアイデンティティ。',
      'Kubernetes 1.22 以降は短命・対象限定（Audience指定）の JWT トークンが Projected Volume で自動マウント・ローテーションされる。',
      'クラウド環境では OIDC Federation（AWS IRSA / GKE Workload Identity）でクラウドIAMロールと安全に紐づけられる。',
    ],
    explanation:
      '各 Namespace には `default` ServiceAccount が自動生成されますが、本番アプリでは機能ごとに専用 ServiceAccount を作り最小権限の RBAC を付与するのが鉄則です。Kubernetes API を叩かないアプリでは `automountServiceAccountToken: false` でトークン露出自体を止められます。',
    yaml: {
      title: '専用 ServiceAccount 定義例',
      code: `apiVersion: v1
kind: ServiceAccount
metadata:
  name: api-server-sa
automountServiceAccountToken: false`,
    },
    docs: {
      docSlug: 'concepts/security/service-accounts',
      enUrl: 'https://kubernetes.io/docs/concepts/security/service-accounts/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/security/service-accounts/',
    },
    x: 274,
    y: 832,
  },
  {
    id: 'rbac',
    name: 'RBAC',
    subtitle: 'RoleとBindingによる宣言的なAPI認可',
    category: 'security',
    apiGroup: 'rbac.authorization.k8s.io/v1',
    kindTag: 'API Object',
    summary: [
      '「誰が（Subjects）」「どのリソースに（Resources）」「何をしてよいか（Verbs: get, list, watch, create 等）」を許可リスト方式で定義する。',
      'Namespace 内に閉じる `Role / RoleBinding` と、クラスタ全体に効く `ClusterRole / ClusterRoleBinding` がある。',
      '拒否ルール（Deny）はなくすべて加点方式（Additive）。最小権限の原則で設計する。',
    ],
    explanation:
      'Role は権限のセット、RoleBinding は「権限セットと対象（User / Group / ServiceAccount）の紐づけ」です。面白いパターンとして、共通の権限セットを `ClusterRole` で定義しておき、特定 Namespace 内の `RoleBinding` から参照することで「その Namespace 内だけで有効な共通ロール」を重複なく管理できます。',
    yaml: {
      title: 'Role + RoleBinding（Pod閲覧のみ許可）',
      code: `apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-reader
rules:
  - apiGroups: [""]
    resources: ["pods"]
    verbs: ["get", "watch", "list"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: read-pods-binding
subjects:
  - kind: ServiceAccount
    name: api-server-sa
roleRef:
  kind: Role
  name: pod-reader
  apiGroup: rbac.authorization.k8s.io`,
    },
    kubectl: [
      { cmd: 'kubectl auth can-i get secrets --as=system:serviceaccount:default:api-server-sa', desc: '特定ServiceAccountの権限有無を検証' },
    ],
    diagram: {
      title: 'RBAC の 3要素リレーション',
      mermaid: `flowchart LR
  SUB["Subject<br/>(ServiceAccount / User / Group)"] <-->|"紐づけ"| BIND["RoleBinding / ClusterRoleBinding"]
  BIND -->|"参照 (roleRef)"| ROLE["Role / ClusterRole<br/>(apiGroups + resources + verbs)"]
  ROLE -->|"許可"| RES["API Resources<br/>(pods, secrets, deployments...)"]`,
    },
    docs: {
      docSlug: 'reference/access-authn-authz/rbac',
      enUrl: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
      jaUrl: 'https://kubernetes.io/ja/docs/reference/access-authn-authz/rbac/',
    },
    x: 484,
    y: 832,
  },
  {
    id: 'admission-control',
    name: 'Admission Controllers',
    subtitle: '永続化直前のオブジェクト書き換え・検証フック',
    category: 'security',
    apiGroup: 'admissionregistration.k8s.io/v1',
    kindTag: 'Mechanism',
    summary: [
      'kube-apiserver で認証・認可を通過した直後、etcd へ保存される前にオブジェクトを検査・変更するプラグイン機構。',
      'Mutating（サイドカー自動注入・デフォルト値補完など書き換え）→ Validating（ポリシー違反の拒否）の2段階で実行される。',
      '外部 Webhook（Kyverno / OPA Gatekeeper 等）だけでなく、CEL 式で軽量に書ける ValidatingAdmissionPolicy も標準化されている。',
    ],
    explanation:
      'RBAC は「Pod を作ってよいか」しか判断できませんが、Admission Control は「root 実行の Pod は拒否する」「社内レジストリ以外のイメージは拒否する」といった中身（Spec）に基づくガバナンスを強制できます。',
    diagram: {
      title: 'Admission Control 2段階処理パイプライン',
      mermaid: `flowchart LR
  REQ["API Request (AuthN/RBAC通過)"] --> MUT["1. Mutating Admission<br/>デフォルト補完・サイドカー注入"]
  MUT --> SCH["2. Object Schema Validation"]
  SCH --> VAL["3. Validating Admission<br/>PSS / ValidatingAdmissionPolicy / Webhook"]
  VAL -->|"許可"| ETCD[("etcd 永続化")]
  VAL -->|"拒否"| REJ["403 / 422 拒否レスポンス"]`,
    },
    docs: {
      docSlug: 'reference/access-authn-authz/admission-controllers',
      enUrl: 'https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/',
      jaUrl: 'https://kubernetes.io/ja/docs/reference/access-authn-authz/admission-controllers/',
    },
    x: 64,
    y: 918,
  },
  {
    id: 'pod-security',
    name: 'Pod Security Standards',
    subtitle: '3段階の標準Podセキュリティレベル強制',
    category: 'security',
    apiGroup: 'Pod Security Admission',
    kindTag: 'Standard',
    summary: [
      '廃止された PodSecurityPolicy（PSP）の後継。Privileged / Baseline / Restricted の3段階の標準セキュリティ水準を定義する。',
      'Namespace にラベルを貼るだけで組み込み Admission が enforce（拒否）/ audit（監査）/ warn（警告）を実行する。',
      'Restricted では非root実行、特権昇格禁止、seccompProfile、不要 Linux Capabilities 全削除が求められる。',
    ],
    explanation:
      '追加ツールを入れなくても Namespace ラベルだけで即座にセキュリティベースラインを敷けるのが強みです。既存環境への導入時は、まず `warn` と `audit` を付けて違反ワークロードを洗い出してから `enforce` へ切り替えます。',
    yaml: {
      title: 'Namespace への Pod Security ラベル適用例',
      code: `apiVersion: v1
kind: Namespace
metadata:
  name: prod-apps
  labels:
    pod-security.kubernetes.io/enforce: restricted
    pod-security.kubernetes.io/warn: restricted`,
    },
    docs: {
      docSlug: 'concepts/security/pod-security-standards',
      enUrl: 'https://kubernetes.io/docs/concepts/security/pod-security-standards/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/security/pod-security-standards/',
    },
    x: 274,
    y: 918,
  },
  {
    id: 'security-context',
    name: 'Security Context',
    subtitle: 'Pod・コンテナ単位のLinux権限と隔離設定',
    category: 'security',
    apiGroup: 'v1 (PodSpec / Container)',
    kindTag: 'Configuration',
    summary: [
      'Pod またはコンテナごとに実行UID/GID（`runAsNonRoot`, `runAsUser`）、読み取り専用ルートFS、Linux Capabilities を細かく指定する。',
      '`allowPrivilegeEscalation: false` と `capabilities.drop: ["ALL"]`、`readOnlyRootFilesystem: true` が堅牢化の基本セット。',
      'seccomp（システムコール制限）や AppArmor / SELinux プロファイルの適用口にもなる。',
    ],
    explanation:
      '万が一アプリに RCE 脆弱性があっても、非 root・読み取り専用ルートFS・Capabilities 削除を徹底しておけばコンテナ脱出や改ざんリスクを劇的に下げられます。',
    yaml: {
      title: 'Restricted 準拠の SecurityContext 例',
      code: `securityContext:
  runAsNonRoot: true
  runAsUser: 10001
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities:
    drop: ["ALL"]
  seccompProfile:
    type: RuntimeDefault`,
    },
    docs: {
      docSlug: 'tasks/configure-pod-container/security-context',
      enUrl: 'https://kubernetes.io/docs/tasks/configure-pod-container/security-context/',
      jaUrl: 'https://kubernetes.io/ja/docs/tasks/configure-pod-container/security-context/',
    },
    x: 484,
    y: 918,
  },
  {
    id: 'certificates',
    name: 'PKI & Certificates',
    subtitle: 'クラスタ内部mTLSと証明書ライフサイクル',
    category: 'security',
    apiGroup: 'certificates.k8s.io/v1',
    kindTag: 'Security',
    summary: [
      'kube-apiserver、etcd、kubelet、controller-manager、scheduler 間の通信はすべて X.509 証明書による mTLS で保護される。',
      'Kubernetes CA がクライアント証明書・サーバー証明書を発行し、kubelet は自動ローテーション機能を持つ。',
      'アプリ向けの HTTPS 証明書（Ingress/Gateway用）は cert-manager と Let\'s Encrypt 等で自動化するのが一般的。',
    ],
    explanation:
      'クラスタの信頼の起点（Root of Trust）です。kubeadm 構築クラスタなどでは内部証明書の有効期限（デフォルト1年）が切れると apiserver に繋げなくなるため、定期アップグレードや期限監視が欠かせません。',
    kubectl: [
      { cmd: 'kubectl get csr', desc: 'CertificateSigningRequest（証明書署名要求）一覧を確認' },
    ],
    docs: {
      docSlug: 'setup/best-practices/certificates',
      enUrl: 'https://kubernetes.io/docs/setup/best-practices/certificates/',
      jaUrl: 'https://kubernetes.io/ja/docs/setup/best-practices/certificates/',
    },
    x: 64,
    y: 1004,
  },
  {
    id: 'validating-admission-policy',
    name: 'ValidatingAdmissionPolicy',
    subtitle: 'Webhook不要・CEL式で書く標準ポリシー検証',
    category: 'security',
    apiGroup: 'admissionregistration.k8s.io/v1',
    kindTag: 'API Object',
    summary: [
      '外部 Webhook サーバーを運用せずに、kube-apiserver 内部の CEL（Common Expression Language）で検証ルールを実行できる標準API。',
      '`ValidatingAdmissionPolicy`（ルール定義）と `ValidatingAdmissionPolicyBinding`（対象Namespace・Deny/Warn設定）のペアで使う。',
      'ネットワークホップや証明書管理が不要なため、低レイテンシかつ高可用なガバナンス基盤として急速に普及している。',
    ],
    explanation:
      '従来は「特定レジストリのイメージのみ許可」「replicas 上限」といった独自ガードレールを作るために OPA Gatekeeper や Kyverno の Webhook 運用が必要でしたが、単純〜中規模の検証ルールは Kubernetes ネイティブの CEL ポリシーだけで完結できるようになりました。',
    yaml: {
      title: 'ValidatingAdmissionPolicy 例（latestタグ禁止）',
      code: `apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata:
  name: disallow-latest-tag
spec:
  matchConstraints:
    resourceRules:
      - apiGroups: [""]
        apiVersions: ["v1"]
        operations: ["CREATE", "UPDATE"]
        resources: ["pods"]
  validations:
    - expression: "object.spec.containers.all(c, !c.image.endsWith(':latest'))"
      message: "イメージタグに :latest は使用できません"`,
    },
    docs: {
      docSlug: 'reference/access-authn-authz/validating-admission-policy',
      enUrl: 'https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/',
      jaUrl: 'https://kubernetes.io/ja/docs/reference/access-authn-authz/validating-admission-policy/',
    },
    x: 274,
    y: 1004,
  },
  {
    id: 'audit-logging',
    name: 'Audit Logging & Encryption',
    subtitle: 'API操作の監査証跡とetcd保存時暗号化',
    category: 'security',
    apiGroup: 'audit.k8s.io/v1',
    kindTag: 'Security',
    summary: [
      'kube-apiserver への全リクエスト（誰が・いつ・どのリソースに・何をしたか）を Audit Policy に従い構造化ログとして記録する。',
      '記録レベルは None / Metadata / Request / RequestResponse の4段階で、Secret 本文がログへ漏れないよう Secret は Metadata に絞るのが鉄則。',
      '併せて KMS v2 プロバイダで etcd 内の Secret 保存時暗号化（Encryption at Rest）を行うのが本番セキュリティ基準。',
    ],
    explanation:
      'インシデント発生時のフォレンジック調査・コンプライアンス対応の要です。マネージド Kubernetes（EKS / GKE / AKS）ではクラウドの監査ログ基盤（CloudTrail / Cloud Audit Logs）と連携して異常な `exec` や Secret 取得をアラート検知する構成が一般的です。',
    docs: {
      docSlug: 'tasks/debug/debug-cluster/audit',
      enUrl: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/',
      jaUrl: 'https://kubernetes.io/ja/docs/tasks/debug/debug-cluster/audit/',
    },
    x: 484,
    y: 1004,
  },

  // ===================== Extensibility & Ops (4) =====================
  {
    id: 'crd',
    name: 'CustomResourceDefinition',
    subtitle: 'Kubernetes APIを独自リソースで拡張',
    category: 'extensibility',
    apiGroup: 'apiextensions.k8s.io/v1',
    kindTag: 'API Object',
    summary: [
      '標準API（Pod, Deployment 等）に加え、`Certificate` や `PostgresCluster` のような独自APIオブジェクトをクラスタへ動的に追加できる。',
      'OpenAPI v3 スキーマによるバリデーション、kubectl での操作、RBAC 認可、Watch が標準リソース同様にそのまま使える。',
      'CRD 単体は「データの箱（スキーマ定義）」であり、実際の自動化動作は対応するカスタムコントローラ（Operator）が担う。',
    ],
    explanation:
      'Kubernetes が単なるコンテナオーケストレータから「汎用コントロールプレーン基盤」へ進化した最大の要因が CRD です。cert-manager、Argo CD、Prometheus Operator、Gateway API などエコシステムの主要ツールのほぼすべてが CRD で設計されています。',
    yaml: {
      title: 'CRD 最小スケルトン例',
      code: `apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: backups.ops.example.com
spec:
  group: ops.example.com
  scope: Namespaced
  names:
    plural: backups
    singular: backup
    kind: Backup
  versions:
    - name: v1alpha1
      served: true
      storage: true
      schema:
        openAPIV3Schema:
          type: object`,
    },
    kubectl: [
      { cmd: 'kubectl get crds', desc: 'クラスタに導入されている全CRD一覧を表示' },
    ],
    docs: {
      docSlug: 'concepts/extend-kubernetes/api-extension/custom-resources',
      enUrl: 'https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/extend-kubernetes/api-extension/custom-resources/',
    },
    x: 768,
    y: 852,
  },
  {
    id: 'operator',
    name: 'Operator Pattern',
    subtitle: 'CRD + カスタムコントローラで運用知識をコード化',
    category: 'extensibility',
    apiGroup: 'Pattern',
    kindTag: 'Pattern',
    summary: [
      '「CRD（宣言的インターフェース）＋ 専用コントローラ（調整ループ）」を組み合わせ、人間の運用ノウハウを自動化する設計パターン。',
      'DB のフェイルオーバー・バックアップ・バージョンアップ・証明書更新など、ステートフルで複雑な運用手順を宣言的に実行できる。',
      'Kubebuilder や Operator SDK を使い、Controller Runtime 上に冪等な Reconcile 関数を実装するのが標準的。',
    ],
    explanation:
      '「Deployment がステートレスアプリの運用を自動化したように、MySQL や Prometheus の運用もコントローラに任せよう」というのが Operator Pattern です。利用者は `kind: PostgresCluster` を書くだけで、裏側の StatefulSet・Secret・Service・定期バックアップ Job を Operator が一貫して管理します。',
    diagram: {
      title: 'Operator の Reconciliation Loop',
      mermaid: `flowchart LR
  CR["Custom Resource (Spec)<br/>例: PostgresCluster"] -->|"Watch検知"| OP["Operator Controller<br/>Reconcile()"]
  OP -->|"望ましい状態と比較"| STATE["実リソース群<br/>(StatefulSet / PVC / Service / Secret)"]
  STATE -->|"差分があれば作成・修正"| OP
  OP -->|"Status更新"| CR`,
    },
    docs: {
      docSlug: 'concepts/extend-kubernetes/operator',
      enUrl: 'https://kubernetes.io/docs/concepts/extend-kubernetes/operator/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/extend-kubernetes/operator/',
    },
    x: 980,
    y: 852,
  },
  {
    id: 'garbage-collection',
    name: 'Owners & Garbage Collection',
    subtitle: 'ownerReferencesによる連鎖削除とFinalizers',
    category: 'extensibility',
    apiGroup: 'v1 (ObjectMeta)',
    kindTag: 'Mechanism',
    summary: [
      '子オブジェクトの `metadata.ownerReferences` に親（例: ReplicaSet → Deployment）を記録することで所有階層を表現する。',
      '親オブジェクトを削除すると、Garbage Collector が配下の子オブジェクトを連鎖削除（Foreground / Background）する。',
      '`metadata.finalizers` が残っている間は削除が完了せず、外部リソース（クラウドLB等）の後片付けが終わってから消える仕組み。',
    ],
    explanation:
      '「Deployment を消したら ReplicaSet と Pod も綺麗に消える」裏側の仕組みです。逆に、Namespace や PVC がずっと `Terminating` のまま消えないトラブルの大半は、対応するコントローラが動いておらず Finalizer が外せないことが原因です。',
    pitfalls: [
      'Terminating で固まったリソースの Finalizer を無理やり手動削除すると、クラウド側に孤立したロードバランサやディスクが残る（課金リーク）。',
    ],
    diagram: {
      title: 'ownerReferences による連鎖削除と Finalizer 保護',
      mermaid: `flowchart TD
  DEP["Deployment 削除要求"] -->|"ownerRef 連鎖"| RS["ReplicaSet 削除"]
  RS -->|"ownerRef 連鎖"| POD["Pod 削除"]
  PVC["PVC 削除要求"] -->|"Finalizer残存 (pvc-protection)"| WAIT["Terminating 待機<br/>(マウント中Pod終了まで保護)"]
  WAIT -->|"全Pod終了後にFinalizer解除"| DEL["etcd から完全削除"]`,
    },
    docs: {
      docSlug: 'concepts/architecture/garbage-collection',
      enUrl: 'https://kubernetes.io/docs/concepts/architecture/garbage-collection/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/architecture/garbage-collection/',
    },
    x: 768,
    y: 962,
  },
  {
    id: 'kubectl',
    name: 'kubectl & Declarative Ops',
    subtitle: '宣言的マニフェスト管理とGitOpsの土台',
    category: 'extensibility',
    apiGroup: 'CLI / Workflow',
    kindTag: 'Tool & Concept',
    summary: [
      'Kubernetes API サーバーと通信する公式 CLI。`kubectl apply` による宣言的管理（Server-Side Apply 含む）が基本。',
      'Kustomize（環境差分パッチ）や Helm（パッケージング）と組み合わせ、Git を正とする GitOps（Argo CD / Flux）へ発展する。',
      '`kubectl describe` / `logs` / `events` / `debug`（Ephemeral Container）は日々の障害切り分けの必須武器。',
    ],
    explanation:
      '命令的コマンド（`kubectl create` / `edit`）は一時検証には便利ですが、本番では YAML マニフェストを Git 管理し、`kubectl apply` や GitOps コントローラで収束させる「宣言的運用」が基本です。',
    kubectl: [
      { cmd: 'kubectl apply -f manifest.yaml --server-side --dry-run=server', desc: 'サーバー側ドライランで差分と妥当性を事前確認' },
      { cmd: 'kubectl debug -it <pod> --image=nicolaka/netshoot', desc: 'distrolessコンテナ等へ一時デバッグコンテナを接続' },
      { cmd: 'kubectl events --sort-by=.lastTimestamp', desc: 'クラスタのイベントを時系列で確認' },
    ],
    docs: {
      docSlug: 'concepts/overview/working-with-objects/object-management',
      enUrl: 'https://kubernetes.io/docs/concepts/overview/working-with-objects/object-management/',
      jaUrl: 'https://kubernetes.io/ja/docs/concepts/overview/working-with-objects/object-management/',
    },
    x: 980,
    y: 962,
  },
];
