import { BookOpen, ExternalLink, ArrowRight, ArrowLeft, CheckCircle2, Circle } from 'lucide-react';
import { CATEGORY_MAP, EDGES, NODE_MAP } from '../data';
import type { K8sNode } from '../types';

interface NodeDetailPanelProps {
  node: K8sNode;
  isLearned: boolean;
  onToggleLearned: (id: string) => void;
  onSelectNode: (id: string) => void;
  onOpenReader: (id: string) => void;
}

export function NodeDetailPanel({
  node,
  isLearned,
  onToggleLearned,
  onSelectNode,
  onOpenReader,
}: NodeDetailPanelProps) {
  const cat = CATEGORY_MAP[node.category];

  const outgoing = EDGES.filter((e) => e.from === node.id)
    .map((e) => ({ edge: e, target: NODE_MAP[e.to] }))
    .filter((x) => Boolean(x.target));

  const incoming = EDGES.filter((e) => e.to === node.id)
    .map((e) => ({ edge: e, source: NODE_MAP[e.from] }))
    .filter((x) => Boolean(x.source));

  return (
    <aside className="panel-card detail-panel" aria-label="選択中の仕様詳細">
      <div className="detail-tags">
        <span className="tag">
          <span className="dot" style={{ background: cat.color }} />
          {cat.name}
        </span>
        <span className="tag tag-mono">{node.apiGroup}</span>
        <span className="tag">{node.kindTag}</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <h2>{node.name}</h2>
        <button
          type="button"
          className={`learned-toggle ${isLearned ? 'is-learned' : ''}`}
          title="学習済みとしてマーク（ブラウザ保存）"
          onClick={() => onToggleLearned(node.id)}
        >
          {isLearned ? <CheckCircle2 size={14} /> : <Circle size={14} />}
          {isLearned ? '学習済' : '未学習'}
        </button>
      </div>
      <p className="detail-subtitle">{node.subtitle}</p>

      <ul className="spec-summary">
        {node.summary.map((point, idx) => (
          <li key={idx}>{point}</li>
        ))}
      </ul>

      <button
        type="button"
        className="btn-primary open-reader-btn"
        onClick={() => onOpenReader(node.id)}
      >
        <BookOpen size={15} />
        仕様詳細・図解・公式対訳を開く
      </button>

      <div className="detail-links">
        <a href={node.docs.enUrl} target="_blank" rel="noreferrer">
          <ExternalLink size={13} />
          公式Docs (EN)
        </a>
        {node.docs.jaUrl && (
          <a href={node.docs.jaUrl} target="_blank" rel="noreferrer">
            <ExternalLink size={13} />
            公式Docs (JA)
          </a>
        )}
      </div>

      {outgoing.length > 0 && (
        <div className="side-section">
          <h3>この仕様が操作・参照・構成する先 ({outgoing.length})</h3>
          <ul className="related-list">
            {outgoing.map(({ edge, target }, idx) => (
              <li key={`${target.id}-${idx}`}>
                <button
                  type="button"
                  className="related-btn"
                  onClick={() => onSelectNode(target.id)}
                >
                  <ArrowRight size={13} style={{ marginTop: 3, color: CATEGORY_MAP[target.category].color }} />
                  <strong>{target.name}</strong>
                  <span className="rel-meta">
                    {edge.label} · {edge.kind === 'foundation' ? '基盤/所有' : '関連/拡張'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {incoming.length > 0 && (
        <div className="side-section">
          <h3>この仕様を利用・制御する元 ({incoming.length})</h3>
          <ul className="related-list">
            {incoming.map(({ edge, source }, idx) => (
              <li key={`${source.id}-${idx}`}>
                <button
                  type="button"
                  className="related-btn"
                  onClick={() => onSelectNode(source.id)}
                >
                  <ArrowLeft size={13} style={{ marginTop: 3, color: CATEGORY_MAP[source.category].color }} />
                  <strong>{source.name}</strong>
                  <span className="rel-meta">
                    {edge.label} · {edge.kind === 'foundation' ? '基盤/所有' : '関連/拡張'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
