import { useEffect, useMemo, useState } from 'react';
import { FileCheck2, Info, Maximize, Minimize, Search } from 'lucide-react';
import { CATEGORIES, EDGES, NODE_MAP, NODES } from './data';
import type { CategoryId, CoverageSummary } from './types';
import { KnowledgeGraph, type EdgeMode, type ViewMode } from './components/KnowledgeGraph';
import { NodeDetailPanel } from './components/NodeDetailPanel';
import { ReaderPage } from './components/ReaderPage';
import { CoverageDialog } from './components/CoverageDialog';
import { NoticesDialog } from './components/NoticesDialog';

type PageMode = 'overview' | 'reader';

function parseHash(): { page: PageMode; nodeId: string | null } {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith('spec/')) {
    const id = decodeURIComponent(hash.slice('spec/'.length));
    if (NODE_MAP[id]) {
      return { page: 'reader', nodeId: id };
    }
  }
  return { page: 'overview', nodeId: null };
}

export function App() {
  const initial = parseHash();
  const [page, setPage] = useState<PageMode>(initial.page);
  const [selectedId, setSelectedId] = useState<string | null>(initial.nodeId ?? 'deployment');
  const [activeCategory, setActiveCategory] = useState<CategoryId | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('all');
  const [edgeMode, setEdgeMode] = useState<EdgeMode>('related');
  const [searchQuery, setSearchQuery] = useState('');
  const [coverageOpen, setCoverageOpen] = useState(false);
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [coverage, setCoverage] = useState<CoverageSummary | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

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
      .catch(() => {
        // ignore if unavailable
      });
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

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

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const activeNode = (selectedId && NODE_MAP[selectedId]) || NODE_MAP['deployment'] || NODES[0];

  const handleSelectCategory = (catId: CategoryId | null) => {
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
            {NODES.length} ノード · {EDGES.length} 関係 · {CATEGORIES.length} カテゴリ
            {coverage ? ` · 公式日英対訳 ${coverage.jaCount}/${coverage.totalNodes}` : ''}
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
          <div className="toolbar">
            <div className="toolbar-group" role="group" aria-label="表示モード">
              <button
                type="button"
                className={viewMode === 'all' ? 'active' : ''}
                onClick={() => {
                  setViewMode('all');
                  setActiveCategory(null);
                }}
              >
                全体
              </button>
              <button
                type="button"
                className={viewMode === 'category' ? 'active' : ''}
                onClick={() => {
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
                className={viewMode === 'near' ? 'active' : ''}
                onClick={() => {
                  if (!selectedId) setSelectedId(activeNode.id);
                  setViewMode('near');
                }}
              >
                関連仕様
              </button>
              <button
                type="button"
                className={viewMode === 'list' ? 'active' : ''}
                onClick={() => setViewMode('list')}
              >
                一覧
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
                disabled={!selectedId}
                onClick={() => setSelectedId(null)}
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
              <option value="">すべてのカテゴリ ({NODES.length})</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({categoryCounts[c.id] ?? 0})
                </option>
              ))}
            </select>

            <div className="search-wrap">
              <Search size={15} className="search-icon" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="検索：Deployment、Gateway API、RBAC、PVC、etcd…"
                aria-label="リソース検索"
              />
            </div>
          </div>

          <div className="overview-main">
            <nav className="panel-card cat-nav" aria-label="カテゴリ一覧">
              <h3>カテゴリ</h3>
              <button
                type="button"
                className={`cat-btn ${activeCategory === null ? 'active' : ''}`}
                onClick={() => handleSelectCategory(null)}
              >
                <span className="dot" style={{ background: '#244a8c' }} />
                <span className="cat-label">
                  <span>All Resources</span>
                  <span className="cat-sub">すべての領域</span>
                </span>
                <span className="count">{NODES.length}</span>
              </button>
              {CATEGORIES.map((cat) => (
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
              selectedId={selectedId}
              activeCategory={activeCategory}
              searchQuery={searchQuery}
              onSelectNode={(id) => setSelectedId(id)}
              onOpenReader={openReader}
              onClearSearch={() => setSearchQuery('')}
            />

            <NodeDetailPanel
              node={activeNode}
              onSelectNode={(id) => setSelectedId(id)}
              onOpenReader={openReader}
            />
          </div>

          <footer className="overview-footer">
            <span>クリック：関連仕様を強調 ／ 再クリック：解除 ／ ダブルクリック：詳細リーダー</span>
            <span>━━ 所有・基盤・制御・必須依存</span>
            <span>┅┅ 参照・関連・拡張・選択肢</span>
            <span>→ 制御元・前提から対象・派生へ</span>
            <span>公式ドキュメント出典: kubernetes/website (CC BY 4.0)</span>
          </footer>
        </main>
      ) : (
        <ReaderPage
          node={activeNode}
          onBackToOverview={openOverview}
          onNavigateNode={(id) => openReader(id)}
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
