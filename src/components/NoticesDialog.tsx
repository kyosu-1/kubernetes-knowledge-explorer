import { X } from 'lucide-react';

interface NoticesDialogProps {
  open: boolean;
  onClose: () => void;
}

export function NoticesDialog({ open, onClose }: NoticesDialogProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="notices-title" onClick={onClose}>
      <div className="modal-card" style={{ width: 'min(760px, 95vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 id="notices-title">収録方針・著作権・利用条件</h2>
            <div className="muted">Kubernetes Knowledge Explorer</div>
          </div>
          <button type="button" onClick={onClose} aria-label="閉じる">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ lineHeight: 1.75 }}>
          <h3 style={{ marginTop: 0 }}>1. 目的と位置づけ</h3>
          <p>
            本サイトは、Kubernetes の主要APIオブジェクト・コンポーネント・設計パターンの「つながり」を視覚的に把握し、公式ドキュメントと併せて学習・参照するための非公式エクスプローラーです。CNCF および Kubernetes プロジェクトによる公式の承認・推奨を受けたものではありません。
          </p>

          <h3>2. Kubernetes 公式ドキュメントのライセンス（CC BY 4.0）</h3>
          <p>
            対訳リーダーに収録している英語原文および日本語公式訳テキストは、
            <a href="https://github.com/kubernetes/website" target="_blank" rel="noreferrer">
              kubernetes/website
            </a>
            （<a href="https://kubernetes.io/docs/" target="_blank" rel="noreferrer">Kubernetes Documentation</a>, Copyright © The Kubernetes Authors）から取得し、
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
              Creative Commons Attribution 4.0 International (CC BY 4.0)
            </a>{' '}
            ライセンスに基づいて利用しています。
          </p>
          <p>
            <strong>加工・変換について：</strong>
            ブラウザでの対訳閲覧に適した形式にするため、Hugo ショートコードの展開・簡略化、および見出し単位での日英ブロックアラインメントを実施しています。英語版と日本語版で翻訳時期やセクション構成に差分がある場合、行の対応が前後することがあります。正確・最新の規範文書は必ず公式ドキュメントを参照してください。
          </p>

          <h3>3. 独自解説・グラフ・メモデータ</h3>
          <p>
            ナレッジグラフの構造、日本語の要点解説、図解（Mermaid）、YAML例、kubectl コマンド集は本リポジトリの独自コンテンツです。対訳リーダー内で追加した学習メモは、お使いのブラウザの <code>localStorage</code> にのみ保存され、外部サーバーへ送信されません。
          </p>

          <h3>4. インスピレーション</h3>
          <p>
            ナレッジグラフと対訳リーダーを組み合わせた学習体験の設計は、
            <a href="https://hyudai28.github.io/identity-knowledge-explorer/" target="_blank" rel="noreferrer">
              Identity Knowledge Explorer
            </a>{' '}
            に着想を得ています。
          </p>
        </div>
      </div>
    </div>
  );
}
