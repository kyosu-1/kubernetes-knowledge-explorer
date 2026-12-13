import { useState } from 'react';
import {
  Activity,
  AlertOctagon,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Lightbulb,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { CATEGORY_MAP, DESIGN_PRINCIPLES, FAILURE_SCENARIOS, NODE_MAP } from '../data';
import { InlineMarkdown } from './InlineMarkdown';
import { MermaidDiagram } from './MermaidDiagram';

type LabTab = 'principles' | 'simulator';

interface PrinciplesPageProps {
  onBackToOverview: () => void;
  onOpenNode: (id: string) => void;
  onFocusOnGraph: (id: string) => void;
}

export function PrinciplesPage({
  onBackToOverview,
  onOpenNode,
  onFocusOnGraph,
}: PrinciplesPageProps) {
  const [labTab, setLabTab] = useState<LabTab>('principles');
  const [activePrincipleId, setActivePrincipleId] = useState<string>(DESIGN_PRINCIPLES[0].id);
  const [activeScenarioId, setActiveScenarioId] = useState<string>(FAILURE_SCENARIOS[0].id);

  const principle =
    DESIGN_PRINCIPLES.find((p) => p.id === activePrincipleId) ?? DESIGN_PRINCIPLES[0];
  const scenario =
    FAILURE_SCENARIOS.find((s) => s.id === activeScenarioId) ?? FAILURE_SCENARIOS[0];

  return (
    <main className="reader-page" aria-label="Kubernetes の本質・設計原理">
      <div className="reader-header">
        <div>
          <div className="detail-tags">
            <span className="tag" style={{ background: '#e5edf9', color: '#1e3f7a', borderColor: '#bfd3f2' }}>
              <Sparkles size={12} />
              Deep Dive / First Principles
            </span>
            <span className="tag">6大設計原理</span>
            <span className="tag">障害シミュレーター (What-If Lab)</span>
          </div>
          <h1>Kubernetes の本質・設計原理</h1>
          <div className="muted">
            YAML や個別リソースの奥にある「なぜこの設計なのか」「何が壊れたら何が生き残るのか」を第一原理から理解する
          </div>
        </div>
        <button type="button" onClick={onBackToOverview}>
          <ArrowLeft size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
          全体像に戻る
        </button>
      </div>

      <div className="reader-toolbar">
        <div className="tab-group" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={labTab === 'principles'}
            className={labTab === 'principles' ? 'active' : ''}
            onClick={() => setLabTab('principles')}
          >
            <Compass size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            6大設計原理（なぜそう作られているか）
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={labTab === 'simulator'}
            className={labTab === 'simulator' ? 'active' : ''}
            onClick={() => setLabTab('simulator')}
          >
            <Activity size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            もし壊れたら？障害シミュレーター ({FAILURE_SCENARIOS.length})
          </button>
        </div>
      </div>

      <div className="reader-body">
        <div className="reader-container">
          {labTab === 'principles' ? (
            <div className="deep-layout">
              <nav className="deep-sidebar" aria-label="設計原理一覧">
                <h3>First Principles</h3>
                {DESIGN_PRINCIPLES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`deep-nav-btn ${p.id === principle.id ? 'active' : ''}`}
                    onClick={() => setActivePrincipleId(p.id)}
                  >
                    <span className="deep-num">{p.number}</span>
                    <span>
                      <strong>{p.title}</strong>
                      <small>{p.question}</small>
                    </span>
                  </button>
                ))}
              </nav>

              <article className="deep-content">
                <div className="principle-hero">
                  <div className="principle-kicker">
                    PRINCIPLE {principle.number} · 核心の問い
                  </div>
                  <h2>{principle.title}</h2>
                  <p className="principle-question">「{principle.question}」</p>
                  <p className="principle-tagline">{principle.tagline}</p>
                </div>

                <section className="guide-card">
                  <h2>メカニズムと本質</h2>
                  {principle.body.map((para, i) => (
                    <p key={i} style={{ whiteSpace: 'pre-line' }}>
                      <InlineMarkdown text={para} />
                    </p>
                  ))}
                </section>

                {principle.diagram && (
                  <MermaidDiagram
                    title={principle.diagram.title}
                    code={principle.diagram.mermaid}
                  />
                )}

                <section className="guide-card">
                  <h2 style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Lightbulb size={17} />
                    よくある誤解 vs 設計の本質
                  </h2>
                  <div className="myth-list">
                    {principle.misconception.map((m, idx) => (
                      <div key={idx} className="myth-pair">
                        <div className="myth-box">
                          <span className="myth-label">よくある誤解</span>
                          <p>
                            <InlineMarkdown text={m.myth} />
                          </p>
                        </div>
                        <div className="reality-box">
                          <span className="reality-label">本質・実態</span>
                          <p>
                            <InlineMarkdown text={m.reality} />
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="guide-card">
                  <h2>この原理に直結するリソースを探索する</h2>
                  <div className="deep-node-grid">
                    {principle.relatedNodeIds.map((id) => {
                      const n = NODE_MAP[id];
                      if (!n) return null;
                      const cat = CATEGORY_MAP[n.category];
                      return (
                        <div key={id} className="deep-node-card">
                          <div className="deep-node-head">
                            <span className="dot" style={{ background: cat.color }} />
                            <strong>{n.name}</strong>
                          </div>
                          <div className="muted">{n.subtitle}</div>
                          <div className="deep-node-actions">
                            <button
                              type="button"
                              style={{ fontSize: 11.5, padding: '4px 8px' }}
                              onClick={() => onOpenNode(id)}
                            >
                              <BookOpen size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                              詳細を読む
                            </button>
                            <button
                              type="button"
                              style={{ fontSize: 11.5, padding: '4px 8px' }}
                              onClick={() => onFocusOnGraph(id)}
                            >
                              グラフで見る
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </article>
            </div>
          ) : (
            <div className="deep-layout">
              <nav className="deep-sidebar" aria-label="障害シナリオ一覧">
                <h3>What-If 障害シナリオ</h3>
                {FAILURE_SCENARIOS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`deep-nav-btn sim-nav-btn ${s.id === scenario.id ? 'active' : ''}`}
                    onClick={() => setActiveScenarioId(s.id)}
                  >
                    <AlertOctagon size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      <strong>{s.title}</strong>
                    </span>
                  </button>
                ))}
              </nav>

              <article className="deep-content">
                <div className="sim-hero">
                  <div className="sim-kicker">
                    <ShieldAlert size={14} />
                    WHAT-IF FAILURE SIMULATOR
                  </div>
                  <h2>{scenario.title}</h2>
                  <p className="muted" style={{ fontSize: 13.5, margin: '6px 0 0' }}>
                    発生条件: {scenario.trigger}
                  </p>
                </div>

                <div className="sim-compare-grid">
                  <section className="sim-box sim-alive">
                    <h3>
                      <CheckCircle2 size={16} />
                      動き続けるもの（生存・Data Plane 等）
                    </h3>
                    <ul>
                      {scenario.stillWorks.map((item, i) => (
                        <li key={i}>
                          <InlineMarkdown text={item} />
                        </li>
                      ))}
                    </ul>
                  </section>

                  <section className="sim-box sim-stopped">
                    <h3>
                      <XCircle size={16} />
                      止まる・影響を受けるもの
                    </h3>
                    <ul>
                      {scenario.stopsWorking.map((item, i) => (
                        <li key={i}>
                          <InlineMarkdown text={item} />
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>

                <section className="guide-card">
                  <h2 style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Clock size={17} />
                    時間経過で何が起きるか（タイムライン）
                  </h2>
                  <ol className="sim-timeline">
                    {scenario.timeline.map((step, i) => (
                      <li key={i}>
                        <InlineMarkdown text={step} />
                      </li>
                    ))}
                  </ol>
                </section>

                <section className="essence-callout">
                  <div className="essence-label">
                    <Sparkles size={15} />
                    この障害からわかる Kubernetes 設計の本質
                  </div>
                  <p>
                    <InlineMarkdown text={scenario.essence} />
                  </p>
                </section>

                <section className="guide-card">
                  <h2>関係するコンポーネント・リソース</h2>
                  <div className="deep-node-grid">
                    {scenario.relatedNodeIds.map((id) => {
                      const n = NODE_MAP[id];
                      if (!n) return null;
                      const cat = CATEGORY_MAP[n.category];
                      return (
                        <div key={id} className="deep-node-card">
                          <div className="deep-node-head">
                            <span className="dot" style={{ background: cat.color }} />
                            <strong>{n.name}</strong>
                          </div>
                          <div className="muted">{n.subtitle}</div>
                          <div className="deep-node-actions">
                            <button
                              type="button"
                              style={{ fontSize: 11.5, padding: '4px 8px' }}
                              onClick={() => onOpenNode(id)}
                            >
                              詳細を読む
                            </button>
                            <button
                              type="button"
                              style={{ fontSize: 11.5, padding: '4px 8px' }}
                              onClick={() => onFocusOnGraph(id)}
                            >
                              グラフで見る
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </article>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
