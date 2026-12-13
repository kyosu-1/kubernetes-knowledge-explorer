import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  FileCheck2,
  Info,
  Layers,
  Maximize,
  Minimize,
  Route,
  Search,
  Stethoscope,
} from 'lucide-react';
import {
  CATEGORIES,
  CORE_NODE_COUNT,
  ECOSYSTEM_NODE_COUNT,
  EDGES,
  GUIDED_FLOWS,
  NODE_MAP,
  NODES,
  TROUBLESHOOT_CASES,
} from './data';
import type { CategoryId, CoverageSummary, GuidedFlow, TroubleshootCase } from './types';
import { KnowledgeGraph, type EdgeMode, type ViewMode } from './components/KnowledgeGraph';
import { NodeDetailPanel } from './components/NodeDetailPanel';
import { ReaderPage } from './components/ReaderPage';
import { CoverageDialog } from './components/CoverageDialog';
import { NoticesDialog } from './components/NoticesDialog';
import { GuidedFlowBar, TroubleshootBar } from './components/FlowAndTroubleshootBar';
import { PrinciplesPage } from './components/PrinciplesPage';

type PageMode = 'overview' | 'reader' | 'principles';
const LEARNED_STORAGE_KEY = 'k8s-ke-learned:v1';

function parseHash(): { page: PageMode; nodeId: string | null } {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash === 'principles' || hash.startsWith('principles/')) {
    return { page: 'principles', nodeId: null };
  }
  if (hash.startsWith('spec/')) {
    const id = decodeURIComponent(hash.slice('spec/'.length));
    if (NODE_MAP[id]) {
      return { page: 'reader', nodeId: id };
    }
  }
  return { page: 'overview', nodeId: null };
}

function loadLearnedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(LEARNED_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function App() {
  const initial = parseHash();
  const [page, setPage] = useState<PageMode>(initial.page);
  const [selectedId, setSelectedId] = useState<string | null>(initial.nodeId ?? 'deployment');
  const [activeCategory, setActiveCategory] = useState<CategoryId | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('all');
  const [edgeMode, setEdgeMode] = useState<EdgeMode>('related');
  const [showEcosystem, setShowEcosystem] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [coverageOpen, setCoverageOpen] = useState(false);
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [coverage, setCoverage] = useState<CoverageSummary | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Guided Flows & Troubleshooting Finder
  const [activeFlow, setActiveFlow] = useState<GuidedFlow | null>(null);
  const [flowStepIndex, setFlowStepIndex] = useState(0);
  const [activeTroubleshoot, setActiveTroubleshoot] = useState<TroubleshootCase | null>(null);

  // Learning progress
  const [learnedIds, setLearnedIds] = useState<Set<string>>(() => loadLearnedIds());
  const [fitTrigger, setFitTrigger] = useState(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Sync with browser hash navigation
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHash();
      setPage(parsed.page);
      if (parsed.nodeId) {
        setSelectedId(parsed.nodeId);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Load docs coverage summary
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}docs/coverage.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CoverageSummary | null) => {
        if (data) setCoverage(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if (e.key === 'Escape') {
        if (coverageOpen) {
          setCoverageOpen(false);
          return;
        }
        if (noticesOpen) {
          setNoticesOpen(false);
          return;
        }
        if (searchQuery) {
          setSearchQuery('');
          return;
        }
        if (activeFlow) {
          setActiveFlow(null);
          return;
        }
        if (activeTroubleshoot) {
          setActiveTroubleshoot(null);
          return;
        }
        if (page === 'overview') {
          setSelectedId(null);
        }
        return;
      }

      if (inInput) return;

      if (e.key === '/' && page === 'overview') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'f' && page === 'overview') {
        setFitTrigger((n) => n + 1);
      } else if (activeFlow && page === 'overview') {
        if (e.key === 'ArrowRight' && flowStepIndex < activeFlow.steps.length - 1) {
          e.preventDefault();
          const nextIdx = flowStepIndex + 1;
          setFlowStepIndex(nextIdx);
          setSelectedId(activeFlow.steps[nextIdx].nodeId);
        } else if (e.key === 'ArrowLeft' && flowStepIndex > 0) {
          e.preventDefault();
          const prevIdx = flowStepIndex - 1;
          setFlowStepIndex(prevIdx);
          setSelectedId(activeFlow.steps[prevIdx].nodeId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [coverageOpen, noticesOpen, searchQuery, activeFlow, flowStepIndex, activeTroubleshoot, page]);

  const toggleLearned = (id: string) => {
    setLearnedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      try {
        localStorage.setItem(LEARNED_STORAGE_KEY, JSON.stringify([...next]));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const n of NODES) {
      counts[n.category] = (counts[n.category] ?? 0) + 1;
    }
    return counts;
  }, []);

  const openReader = (id: string) => {
    setSelectedId(id);
    setPage('reader');
    window.location.hash = `spec/${encodeURIComponent(id)}`;
  };

  const openOverview = () => {
    setPage('overview');
    window.location.hash = 'overview';
  };

  const openPrinciples = () => {
    setPage('principles');
    window.location.hash = 'principles';
  };

  const focusNodeOnOverview = (id: string) => {
    if (NODE_MAP[id]?.category === 'ecosystem') {
      setShowEcosystem(true);
    }
    setActiveFlow(null);
    setActiveTroubleshoot(null);
    setActiveCategory(null);
    setViewMode('near');
    setSelectedId(id);
    setPage('overview');
    window.location.hash = 'overview';
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const visibleCategories = useMemo(
    () => (showEcosystem ? CATEGORIES : CATEGORIES.filter((c) => c.id !== 'ecosystem')),
    [showEcosystem]
  );

  const visibleNodesCount = showEcosystem ? NODES.length : CORE_NODE_COUNT;

  const visibleEdgesCount = useMemo(() => {
    if (showEcosystem) return EDGES.length;
    return EDGES.filter(
      (e) =>
        NODE_MAP[e.from]?.category !== 'ecosystem' &&
        NODE_MAP[e.to]?.category !== 'ecosystem'
    ).length;
  }, [showEcosystem]);

  const startFlow = (flow: GuidedFlow) => {
    setActiveTroubleshoot(null);
    setViewMode('all');
    setActiveCategory(null);
    if (flow.steps.some((s) => NODE_MAP[s.nodeId]?.category === 'ecosystem')) {
      setShowEcosystem(true);
    }
    setActiveFlow(flow);
    setFlowStepIndex(0);
    if (flow.steps[0]) {
      setSelectedId(flow.steps[0].nodeId);
    }
  };

  const changeFlowStep = (idx: number) => {
    if (!activeFlow) return;
    const clamped = Math.max(0, Math.min(activeFlow.steps.length - 1, idx));
    setFlowStepIndex(clamped);
    setSelectedId(activeFlow.steps[clamped].nodeId);
  };

  const startTroubleshoot = (tc: TroubleshootCase) => {
    setActiveFlow(null);
    setViewMode('all');
    setActiveCategory(null);
    setActiveTroubleshoot(tc);
    if (tc.nodeIds[0]) {
      setSelectedId(tc.nodeIds[0]);
    }
  };

  const activeNode = (selectedId && NODE_MAP[selectedId]) || NODE_MAP['deployment'] || NODES[0];

  const handleSelectCategory = (catId: CategoryId | null) => {
    setActiveFlow(null);
    setActiveTroubleshoot(null);
    setActiveCategory(catId);
    if (catId) {
      setViewMode('category');
      const firstInCat = NODES.find((n) => n.category === catId);
      if (firstInCat) setSelectedId(firstInCat.id);
    } else {
      setViewMode('all');
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-brand">
          <div className="app-title-row">
            <span className="app-name">Kubernetes Knowledge Explorer</span>
            <span className="app-badge">CC BY 4.0 対訳対応</span>
          </div>
          <div className="muted app-stats">
            {visibleNodesCount} ノード · {visibleEdgesCount} 関係 · {visibleCategories.length} カテゴリ
            {coverage ? ` · 公式日英対訳 ${coverage.jaCount}/${coverage.enCount}` : ''}
            {learnedIds.size > 0 ? ` · 学習済 ${learnedIds.size}/${NODES.length}` : ''}
          </div>
        </div>

        <nav className="app-nav" aria-label="メインナビゲーション">
          <button
            type="button"
            aria-current={page === 'overview' ? 'page' : undefined}
            onClick={openOverview}
          >
            全体像
          </button>
          <button
            type="button"
            aria-current={page === 'reader' ? 'page' : undefined}
            onClick={() => openReader(activeNode.id)}
          >
            仕様詳細（{activeNode.name}）
          </button>
          <button
            type="button"
            aria-current={page === 'principles' ? 'page' : undefined}
            onClick={openPrinciples}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <Compass size={14} />
            本質・設計原理
          </button>
        </nav>

        <div className="app-actions">
          <button type="button" onClick={() => setCoverageOpen(true)}>
            <FileCheck2 size={14} />
            収録状況
          </button>
          <button type="button" onClick={() => setNoticesOpen(true)}>
            <Info size={14} />
            利用条件
          </button>
          <button type="button" onClick={toggleFullscreen}>
            {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
            {isFullscreen ? '全画面解除' : '全画面'}
          </button>
        </div>
      </header>

      {page === 'overview' ? (
        <main className="overview-page" aria-label="全体像">
          <div>
            <div className="toolbar">
              <div className="toolbar-group" role="group" aria-label="表示モード">
                <button
                  type="button"
                  className={viewMode === 'all' && !activeFlow && !activeTroubleshoot ? 'active' : ''}
                  onClick={() => {
                    setActiveFlow(null);
                    setActiveTroubleshoot(null);
                    setViewMode('all');
                    setActiveCategory(null);
                  }}
                >
                  全体
                </button>
                <button
                  type="button"
                  className={viewMode === 'category' && !activeFlow && !activeTroubleshoot ? 'active' : ''}
                  onClick={() => {
                    setActiveFlow(null);
                    setActiveTroubleshoot(null);
                    setViewMode('category');
                    if (!activeCategory) {
                      setActiveCategory(activeNode.category);
                    }
                  }}
                >
                  カテゴリ別
                </button>
                <button
                  type="button"
                  className={viewMode === 'near' && !activeFlow && !activeTroubleshoot ? 'active' : ''}
                  onClick={() => {
                    setActiveFlow(null);
                    setActiveTroubleshoot(null);
                    if (!selectedId) setSelectedId(activeNode.id);
                    setViewMode('near');
                  }}
                >
                  関連仕様
                </button>
                <button
                  type="button"
                  className={viewMode === 'list' ? 'active' : ''}
                  onClick={() => {
                    setActiveFlow(null);
                    setActiveTroubleshoot(null);
                    setViewMode('list');
                  }}
                >
                  一覧
                </button>
              </div>

              <div className="toolbar-group" role="group" aria-label="学習・診断モード">
                <button
                  type="button"
                  className={`special-mode-btn ${activeFlow ? 'active' : ''}`}
                  onClick={() =>
                    activeFlow ? setActiveFlow(null) : startFlow(GUIDED_FLOWS[0])
                  }
                >
                  <Route size={14} />
                  経路ツアー
                </button>
                <button
                  type="button"
                  className={`special-mode-btn ts-mode-btn ${activeTroubleshoot ? 'active' : ''}`}
                  onClick={() =>
                    activeTroubleshoot
                      ? setActiveTroubleshoot(null)
                      : startTroubleshoot(TROUBLESHOOT_CASES[0])
                  }
                >
                  <Stethoscope size={14} />
                  トラブル逆引き
                </button>
                <button
                  type="button"
                  className={`special-mode-btn eco-mode-btn ${showEcosystem ? 'active' : ''}`}
                  title="CNCF エコシステム拡張 12 ノードの表示を切り替え"
                  onClick={() => {
                    const next = !showEcosystem;
                    setShowEcosystem(next);
                    if (!next) {
                      if (activeCategory === 'ecosystem') {
                        setActiveCategory(null);
                        setViewMode('all');
                      }
                      if (selectedId && NODE_MAP[selectedId]?.category === 'ecosystem') {
                        setSelectedId('deployment');
                      }
                      if (
                        activeFlow &&
                        activeFlow.steps.some((s) => NODE_MAP[s.nodeId]?.category === 'ecosystem')
                      ) {
                        setActiveFlow(null);
                      }
                    }
                  }}
                >
                  <Layers size={14} />
                  エコシステム {showEcosystem ? `ON (+${ECOSYSTEM_NODE_COUNT})` : 'OFF'}
                </button>
              </div>

              <div className="toolbar-group">
                <label className="muted" htmlFor="edge-mode-select">
                  接続線
                </label>
                <select
                  id="edge-mode-select"
                  value={edgeMode}
                  onChange={(e) => setEdgeMode(e.target.value as EdgeMode)}
                >
                  <option value="related">選択した仕様のみ</option>
                  <option value="all">すべて表示</option>
                  <option value="none">非表示</option>
                </select>
                <button
                  type="button"
                  disabled={!selectedId && !activeFlow && !activeTroubleshoot}
                  onClick={() => {
                    setSelectedId(null);
                    setActiveFlow(null);
                    setActiveTroubleshoot(null);
                  }}
                >
                  強調解除
                </button>
              </div>

              <select
                className="category-mobile"
                aria-label="カテゴリ絞り込み"
                value={activeCategory ?? ''}
                onChange={(e) =>
                  handleSelectCategory((e.target.value || null) as CategoryId | null)
                }
              >
                <option value="">すべてのカテゴリ ({visibleNodesCount})</option>
                {visibleCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({categoryCounts[c.id] ?? 0})
                  </option>
                ))}
              </select>

              <div className="search-wrap">
                <Search size={15} className="search-icon" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="検索 (/)：Deployment、Gateway API、RBAC、PVC…"
                  aria-label="リソース検索"
                />
              </div>
            </div>

            {activeFlow && (
              <GuidedFlowBar
                flow={activeFlow}
                stepIndex={flowStepIndex}
                onSelectFlow={startFlow}
                onChangeStep={changeFlowStep}
                onOpenReader={openReader}
                onClose={() => setActiveFlow(null)}
              />
            )}

            {activeTroubleshoot && (
              <TroubleshootBar
                activeCase={activeTroubleshoot}
                onSelectCase={startTroubleshoot}
                onFocusNode={(id) => setSelectedId(id)}
                onClose={() => setActiveTroubleshoot(null)}
              />
            )}
          </div>

          <div className="overview-main">
            <nav className="panel-card cat-nav" aria-label="カテゴリ一覧">
              <h3>カテゴリ</h3>
              <button
                type="button"
                className={`cat-btn ${activeCategory === null && !activeFlow && !activeTroubleshoot ? 'active' : ''}`}
                onClick={() => handleSelectCategory(null)}
              >
                <span className="dot" style={{ background: '#244a8c' }} />
                <span className="cat-label">
                  <span>All Resources</span>
                  <span className="cat-sub">すべての領域</span>
                </span>
                <span className="count">{visibleNodesCount}</span>
              </button>
              {visibleCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`cat-btn ${activeCategory === cat.id ? 'active' : ''}`}
                  onClick={() => handleSelectCategory(cat.id)}
                >
                  <span className="dot" style={{ background: cat.color }} />
                  <span className="cat-label">
                    <span>{cat.name}</span>
                    <span className="cat-sub">{cat.jaName}</span>
                  </span>
                  <span className="count">{categoryCounts[cat.id] ?? 0}</span>
                </button>
              ))}
            </nav>

            <KnowledgeGraph
              viewMode={viewMode}
              edgeMode={edgeMode}
              showEcosystem={showEcosystem}
              selectedId={selectedId}
              activeCategory={activeCategory}
              activeFlow={activeFlow}
              flowStepIndex={flowStepIndex}
              activeTroubleshoot={activeTroubleshoot}
              learnedIds={learnedIds}
              searchQuery={searchQuery}
              fitTrigger={fitTrigger}
              onSelectNode={(id) => setSelectedId(id)}
              onOpenReader={openReader}
              onClearSearch={() => setSearchQuery('')}
            />

            <NodeDetailPanel
              node={activeNode}
              isLearned={learnedIds.has(activeNode.id)}
              onToggleLearned={toggleLearned}
              onSelectNode={(id) => setSelectedId(id)}
              onOpenReader={openReader}
            />
          </div>

          <footer className="overview-footer">
            <span>クリック：関連強調 ／ ダブルクリック：詳細リーダー ／ [/] 検索 ／ [Esc] 解除</span>
            <span>━━ 所有・基盤・制御・必須依存</span>
            <span>┅┅ 参照・関連・拡張・選択肢</span>
            <span>→ 制御元・前提から対象・派生へ</span>
            <span>出典: kubernetes/website (CC BY 4.0)</span>
          </footer>
        </main>
      ) : page === 'principles' ? (
        <PrinciplesPage
          onBackToOverview={openOverview}
          onOpenNode={openReader}
          onFocusOnGraph={focusNodeOnOverview}
        />
      ) : (
        <ReaderPage
          node={activeNode}
          isLearned={learnedIds.has(activeNode.id)}
          onToggleLearned={toggleLearned}
          onBackToOverview={openOverview}
          onNavigateNode={(id) => openReader(id)}
          onOpenPrinciples={openPrinciples}
        />
      )}

      <CoverageDialog
        open={coverageOpen}
        coverage={coverage}
        onClose={() => setCoverageOpen(false)}
        onSelectNode={(id) => openReader(id)}
      />
      <NoticesDialog open={noticesOpen} onClose={() => setNoticesOpen(false)} />
    </div>
  );
}
