import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Compass,
  Copy,
  Cpu,
  ExternalLink,
  Languages,
  Lightbulb,
  MessageSquarePlus,
  Scale,
  Search,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { CATEGORY_MAP, COMPARISONS, DEEP_INSIGHTS, EDGES, NODE_MAP } from '../data';
import type { BundledDocData, K8sNode } from '../types';
import { MermaidDiagram } from './MermaidDiagram';
import { InlineMarkdown } from './InlineMarkdown';

type ReaderTab = 'guide' | 'bilingual';
type LangMode = 'both' | 'ja' | 'en';

interface ReaderPageProps {
  node: K8sNode;
  isLearned: boolean;
  onToggleLearned: (id: string) => void;
  onBackToOverview: () => void;
  onNavigateNode: (id: string) => void;
  onOpenPrinciples: () => void;
}

const MEMO_STORAGE_PREFIX = 'k8s-ke-memos:v1:';

export function ReaderPage({
  node,
  isLearned,
  onToggleLearned,
  onBackToOverview,
  onNavigateNode,
  onOpenPrinciples,
}: ReaderPageProps) {
  const [tab, setTab] = useState<ReaderTab>('guide');
  const [langMode, setLangMode] = useState<LangMode>('both');
  const [docSearch, setDocSearch] = useState('');
  const [docData, setDocData] = useState<BundledDocData | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [docError, setDocError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Per-block personal notes persisted in localStorage
  const [memos, setMemos] = useState<Record<string, string>>({});
  const [editingMemoId, setEditingMemoId] = useState<string | null>(null);
  const [memoDraft, setMemoDraft] = useState('');

  const cat = CATEGORY_MAP[node.category];

  useEffect(() => {
    setDocSearch('');
    setEditingMemoId(null);
    try {
      const saved = localStorage.getItem(`${MEMO_STORAGE_PREFIX}${node.id}`);
      setMemos(saved ? JSON.parse(saved) : {});
    } catch {
      setMemos({});
    }
  }, [node.id]);

  useEffect(() => {
    let cancelled = false;
    setLoadingDoc(true);
    setDocError('');
    setDocData(null);

    const url = `${import.meta.env.BASE_URL}docs/${node.id}.json`;
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<BundledDocData>;
      })
      .then((data) => {
        if (!cancelled) {
          setDocData(data);
          setLoadingDoc(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDocError(`ドキュメントの読み込みに失敗しました (${String(err)})`);
          setLoadingDoc(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [node.id]);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    });
  };

  const saveMemo = (blockId: string) => {
    const next = { ...memos };
    const trimmed = memoDraft.trim();
    if (trimmed) {
      next[blockId] = trimmed;
    } else {
      delete next[blockId];
    }
    setMemos(next);
    setEditingMemoId(null);
    try {
      localStorage.setItem(`${MEMO_STORAGE_PREFIX}${node.id}`, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const relatedEdges = useMemo(() => {
    const out = EDGES.filter((e) => e.from === node.id)
      .map((e) => ({ dir: '→', label: e.label, target: NODE_MAP[e.to] }))
      .filter((x) => Boolean(x.target));
    const inc = EDGES.filter((e) => e.to === node.id)
      .map((e) => ({ dir: '←', label: e.label, target: NODE_MAP[e.from] }))
      .filter((x) => Boolean(x.target));
    return [...out, ...inc];
  }, [node.id]);

  const matchingComparisons = useMemo(() => {
    return COMPARISONS.filter((cmp) => cmp.nodeIds.includes(node.id));
  }, [node.id]);

  const deepInsight = DEEP_INSIGHTS[node.id];

  const filteredBlocks = useMemo(() => {
    if (!docData) return [];
    const q = docSearch.trim().toLowerCase();
    if (!q) return docData.blocks;
    return docData.blocks.filter(
      (b) =>
        b.en.toLowerCase().includes(q) ||
        (b.ja && b.ja.toLowerCase().includes(q)) ||
        (memos[b.id] && memos[b.id].toLowerCase().includes(q))
    );
  }, [docData, docSearch, memos]);

  const tocHeadings = useMemo(() => {
    if (!docData) return [];
    return docData.blocks.filter((b) => b.type === 'heading');
  }, [docData]);

  return (
    <main className="reader-page" aria-label={`${node.name} の仕様詳細`}>
      <div className="reader-header">
        <div>
          <div className="detail-tags">
            <span className="tag">
              <span className="dot" style={{ background: cat.color }} />
              {cat.name} / {cat.jaName}
            </span>
            <span className="tag tag-mono">{node.apiGroup}</span>
            <span className="tag">{node.kindTag}</span>
          </div>
          <h1>{node.name}</h1>
          <div className="muted">{node.subtitle}</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className={`learned-toggle ${isLearned ? 'is-learned' : ''}`}
            onClick={() => onToggleLearned(node.id)}
          >
            {isLearned ? <CheckCircle2 size={14} /> : <Circle size={14} />}
            {isLearned ? '学習済' : '未学習'}
          </button>
          <a
            href={node.docs.enUrl}
            target="_blank"
            rel="noreferrer"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '7px 10px' }}
          >
            <ExternalLink size={14} />
            公式Docs (EN)
          </a>
          {node.docs.jaUrl && (
            <a
              href={node.docs.jaUrl}
              target="_blank"
              rel="noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '7px 10px' }}
            >
              <ExternalLink size={14} />
              公式Docs (JA)
            </a>
          )}
          <button type="button" onClick={onBackToOverview}>
            <ArrowLeft size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            全体像に戻る
          </button>
        </div>
      </div>

      <div className="reader-toolbar">
        <div className="tab-group" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'guide'}
            className={tab === 'guide' ? 'active' : ''}
            onClick={() => setTab('guide')}
          >
            <BookOpen size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            解説・図解・YAML
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'bilingual'}
            className={tab === 'bilingual' ? 'active' : ''}
            onClick={() => setTab('bilingual')}
          >
            <Languages size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            公式Docs 対訳リーダー
            {docData ? ` (${docData.blocks.length})` : ''}
          </button>
        </div>

        {tab === 'bilingual' && (
          <div className="tab-group">
            <select
              aria-label="表示言語モード"
              value={langMode}
              onChange={(e) => setLangMode(e.target.value as LangMode)}
            >
              <option value="both">日英対訳（並置）</option>
              <option value="ja">日本語訳のみ</option>
              <option value="en">英語原文のみ</option>
            </select>
            <div className="search-wrap" style={{ minWidth: 200 }}>
              <Search size={14} className="search-icon" />
              <input
                type="search"
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                placeholder="この文書内を検索…"
                aria-label="文書内検索"
              />
            </div>
          </div>
        )}
      </div>

      <div className="reader-body">
        <div className="reader-container">
          {tab === 'guide' ? (
            <div className="guide-grid">
              <div>
                <section className="guide-card">
                  <h2>要点と役割</h2>
                  <ul className="spec-summary" style={{ marginTop: 6 }}>
                    {node.summary.map((s, i) => (
                      <li key={i}>
                        <InlineMarkdown text={s} />
                      </li>
                    ))}
                  </ul>
                  <p>
                    <InlineMarkdown text={node.explanation} />
                  </p>
                </section>

                {deepInsight && (
                  <section className="insight-card">
                    <div className="insight-card-head">
                      <h2>
                        <Sparkles size={16} />
                        設計の本質：なぜ存在し、裏側でどう動くか
                      </h2>
                      <button
                        type="button"
                        style={{ fontSize: 11.5, padding: '4px 9px' }}
                        onClick={onOpenPrinciples}
                      >
                        <Compass size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                        6大設計原理へ
                      </button>
                    </div>
                    <div className="insight-grid">
                      <div className="insight-block">
                        <div className="insight-label">
                          <Lightbulb size={13} />
                          なぜ存在するのか（設計上の必然性）
                        </div>
                        <p>
                          <InlineMarkdown text={deepInsight.whyItExists} />
                        </p>
                      </div>
                      <div className="insight-block">
                        <div className="insight-label">
                          <Cpu size={13} />
                          裏側の内部実装（Under the Hood）
                        </div>
                        <p>
                          <InlineMarkdown text={deepInsight.underTheHood} />
                        </p>
                      </div>
                    </div>
                    <div className="mental-model-bar">
                      <strong>メンタルモデル:</strong>{' '}
                      <InlineMarkdown text={deepInsight.mentalModel} />
                    </div>
                  </section>
                )}

                {node.pitfalls && node.pitfalls.length > 0 && (
                  <section className="pitfall-box">
                    <h3>
                      <AlertTriangle size={15} />
                      実務でのつまずき・注意点
                    </h3>
                    <ul>
                      {node.pitfalls.map((p, i) => (
                        <li key={i}>
                          <InlineMarkdown text={p} />
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {node.diagram && (
                  <MermaidDiagram title={node.diagram.title} code={node.diagram.mermaid} />
                )}

                {matchingComparisons.map((cmp) => (
                  <section key={cmp.id} className="guide-card comparison-card">
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Scale size={17} />
                      {cmp.title}
                    </h2>
                    <div className="table-scroll">
                      <table className="comparison-table">
                        <thead>
                          <tr>
                            {cmp.headers.map((h, i) => (
                              <th key={i}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {cmp.rows.map((row, rIdx) => (
                            <tr key={rIdx}>
                              {row.map((cell, cIdx) => (
                                <td key={cIdx}>
                                  {cIdx === 0 ? <strong>{cell}</strong> : <InlineMarkdown text={cell} />}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ))}

                {node.yaml && (
                  <section className="code-card">
                    <div className="code-card-head">
                      <span>{node.yaml.title}</span>
                      <button
                        type="button"
                        className="code-copy-btn"
                        onClick={() => handleCopy('yaml', node.yaml!.code)}
                      >
                        {copiedKey === 'yaml' ? <Check size={13} /> : <Copy size={13} />}
                        {copiedKey === 'yaml' ? 'コピー済み' : 'YAMLコピー'}
                      </button>
                    </div>
                    <pre>
                      <code>{node.yaml.code}</code>
                    </pre>
                  </section>
                )}

                {node.kubectl && node.kubectl.length > 0 && (
                  <section className="guide-card">
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Terminal size={17} />
                      よく使う kubectl コマンド
                    </h2>
                    <div className="kubectl-list">
                      {node.kubectl.map((item, idx) => {
                        const key = `cmd-${idx}`;
                        return (
                          <div key={idx} className="kubectl-item">
                            <div className="kubectl-cmd-row">
                              <code>{item.cmd}</code>
                              <button
                                type="button"
                                style={{ padding: '4px 8px', fontSize: 11.5 }}
                                onClick={() => handleCopy(key, item.cmd)}
                              >
                                {copiedKey === key ? '済' : 'コピー'}
                              </button>
                            </div>
                            <div className="muted" style={{ marginTop: 4 }}>
                              {item.desc}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>

              <aside>
                <div className="guide-card">
                  <h2>関連するリソース ({relatedEdges.length})</h2>
                  <ul className="related-list">
                    {relatedEdges.map(({ dir, label, target }, idx) => (
                      <li key={`${target.id}-${idx}`}>
                        <button
                          type="button"
                          className="related-btn"
                          onClick={() => onNavigateNode(target.id)}
                        >
                          <span
                            className="dot"
                            style={{
                              background: CATEGORY_MAP[target.category].color,
                              marginTop: 6,
                            }}
                          />
                          <strong>
                            {dir} {target.name}
                          </strong>
                          <span className="rel-meta">
                            {label} · {target.subtitle}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="guide-card">
                  <h2>公式ドキュメント対訳</h2>
                  <p className="muted" style={{ lineHeight: 1.65 }}>
                    Kubernetes 公式ドキュメント（CC BY 4.0）の英語原文と公式日本語訳をブロック単位で並べて読めます。
                  </p>
                  <button
                    type="button"
                    className="btn-primary open-reader-btn"
                    style={{ marginTop: 8, marginBottom: 0 }}
                    onClick={() => setTab('bilingual')}
                  >
                    <Languages size={15} />
                    対訳リーダーに切り替える
                  </button>
                </div>
              </aside>
            </div>
          ) : (
            <div>
              {loadingDoc && <p className="muted">公式ドキュメントを読み込み中…</p>}
              {docError && <p style={{ color: '#8c2f39' }}>{docError}</p>}
              {docData && (
                <>
                  <div className="doc-license-banner">
                    <div>
                      <strong>{docData.titleEn}</strong>
                      {docData.titleJa && ` / ${docData.titleJa}`}
                    </div>
                    <div>{docData.notes}</div>
                    <div>
                      出典:{' '}
                      <a href={docData.enUrl} target="_blank" rel="noreferrer">
                        Kubernetes Documentation (EN)
                      </a>
                      {docData.jaUrl && (
                        <>
                          {' '}·{' '}
                          <a href={docData.jaUrl} target="_blank" rel="noreferrer">
                            公式日本語訳 (JA)
                          </a>
                        </>
                      )}{' '}
                      · ライセンス:{' '}
                      <a
                        href="https://creativecommons.org/licenses/by/4.0/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        CC BY 4.0
                      </a>{' '}
                      (© The Kubernetes Authors)
                      {docData.sourceCommit && (
                        <> · commit <code>{docData.sourceCommit.slice(0, 8)}</code></>
                      )}
                    </div>
                  </div>

                  {docData.blocks.length === 0 ? (
                    <div className="guide-card" style={{ marginTop: 12 }}>
                      <h2>外部公式ドキュメント（CNCF エコシステム）</h2>
                      <p>
                        この項目は Kubernetes コア（<code>kubernetes/website</code>）外の CNCF エコシステムプロジェクトです。著作権・最新性の観点から本文の自動転載は行わず、独自ガイドと公式ドキュメントへの直接リンクを提供しています。
                      </p>
                      <a
                        href={node.docs.enUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-primary open-reader-btn"
                        style={{ maxWidth: 340, textDecoration: 'none' }}
                      >
                        <ExternalLink size={15} />
                        {node.docs.externalSource ?? '公式ドキュメントを開く'}
                      </a>
                    </div>
                  ) : (
                    <>
                      {docSearch.trim() && (
                        <p className="muted" style={{ marginBottom: 10 }}>
                          一致ブロック: <strong>{filteredBlocks.length}</strong> / {docData.blocks.length}
                        </p>
                      )}

                      <div className="bilingual-layout">
                    <nav className="toc-sidebar" aria-label="セクション目次">
                      <h3>目次 ({tocHeadings.length})</h3>
                      {tocHeadings.length === 0 ? (
                        <p className="muted">見出しなし</p>
                      ) : (
                        tocHeadings.map((h) => (
                          <button
                            key={h.id}
                            type="button"
                            className={`toc-link ${(h.level ?? 2) >= 3 ? 'sub' : ''}`}
                            onClick={() => {
                              document
                                .getElementById(`block-${h.id}`)
                                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }}
                          >
                            {h.ja || h.en}
                          </button>
                        ))
                      )}
                    </nav>

                    <div className="bilingual-blocks">
                      {filteredBlocks.map((block) => {
                        const memo = memos[block.id];
                        const isEditing = editingMemoId === block.id;
                        const showEn = langMode === 'both' || langMode === 'en';
                        const showJa = langMode === 'both' || langMode === 'ja';
                        const singleCol = !showEn || !showJa;

                        return (
                          <article
                            key={block.id}
                            id={`block-${block.id}`}
                            className={`bi-block ${block.type === 'heading' ? 'heading' : ''} ${
                              memo ? 'has-memo' : ''
                            }`}
                          >
                            <div className={`bi-cols ${singleCol ? 'single' : ''}`}>
                              {showEn && (
                                <div>
                                  {langMode === 'both' && (
                                    <div className="bi-col-label">Original (EN)</div>
                                  )}
                                  {block.type === 'heading' ? (
                                    <h3 className="bi-heading-text">
                                      <InlineMarkdown text={block.en} highlight={docSearch} />
                                    </h3>
                                  ) : block.type === 'code' ? (
                                    <pre className="bi-code">{block.en}</pre>
                                  ) : (
                                    <p className="bi-text">
                                      <InlineMarkdown text={block.en} highlight={docSearch} />
                                    </p>
                                  )}
                                </div>
                              )}

                              {showJa && (
                                <div>
                                  {langMode === 'both' && (
                                    <div className="bi-col-label">日本語 (Official JA)</div>
                                  )}
                                  {block.ja ? (
                                    block.type === 'heading' ? (
                                      <h3 className="bi-heading-text">
                                        <InlineMarkdown text={block.ja} highlight={docSearch} />
                                      </h3>
                                    ) : block.type === 'code' ? (
                                      <pre className="bi-code">{block.ja}</pre>
                                    ) : (
                                      <p className="bi-text">
                                        <InlineMarkdown text={block.ja} highlight={docSearch} />
                                      </p>
                                    )
                                  ) : (
                                    <p className="muted">
                                      （このブロックに対応する日本語公式訳は未収録または英語版構成変更による差分です）
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>

                            {memo && !isEditing && (
                              <div className="memo-display">
                                <strong>メモ:</strong> {memo}
                              </div>
                            )}

                            {isEditing && (
                              <div className="memo-editor">
                                <textarea
                                  value={memoDraft}
                                  onChange={(e) => setMemoDraft(e.target.value)}
                                  placeholder="この段落への学習メモを入力（ブラウザの localStorage に保存されます）"
                                />
                                <div style={{ display: 'flex', gap: 6 }}>
                                  <button
                                    type="button"
                                    className="btn-primary"
                                    style={{ fontSize: 12, padding: '5px 10px' }}
                                    onClick={() => saveMemo(block.id)}
                                  >
                                    保存
                                  </button>
                                  <button
                                    type="button"
                                    style={{ fontSize: 12, padding: '5px 10px' }}
                                    onClick={() => setEditingMemoId(null)}
                                  >
                                    キャンセル
                                  </button>
                                </div>
                              </div>
                            )}

                            <div className="bi-block-foot">
                              <span className="muted" style={{ fontFamily: 'var(--mono)' }}>
                                #{block.id} · {block.type}
                              </span>
                              <button
                                type="button"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  fontSize: 11.5,
                                  padding: '3px 8px',
                                }}
                                onClick={() => {
                                  setEditingMemoId(block.id);
                                  setMemoDraft(memo || '');
                                }}
                              >
                                <MessageSquarePlus size={12} />
                                {memo ? 'メモを編集' : 'メモを追加'}
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
