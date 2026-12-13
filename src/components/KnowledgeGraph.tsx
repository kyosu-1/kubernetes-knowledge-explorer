import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus, Crosshair } from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP, EDGES, NODE_MAP, NODES } from '../data';
import type { CategoryId, K8sNode } from '../types';

export type ViewMode = 'all' | 'category' | 'near' | 'list';
export type EdgeMode = 'related' | 'all' | 'none';

const NODE_W = 184;
const NODE_H = 54;
const WORLD_W = 1740;
const WORLD_H = 1130;

interface KnowledgeGraphProps {
  viewMode: ViewMode;
  edgeMode: EdgeMode;
  selectedId: string | null;
  activeCategory: CategoryId | null;
  searchQuery: string;
  onSelectNode: (id: string | null) => void;
  onOpenReader: (id: string) => void;
  onClearSearch: () => void;
}

export function KnowledgeGraph({
  viewMode,
  edgeMode,
  selectedId,
  activeCategory,
  searchQuery,
  onSelectNode,
  onOpenReader,
  onClearSearch,
}: KnowledgeGraphProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState({ x: 20, y: 20, k: 0.62 });
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const didMove = useRef(false);

  // Connected neighbor sets for the selected node
  const { connectedNodeIds, connectedEdgeIdx } = useMemo(() => {
    const nodeIds = new Set<string>();
    const edgeIdx = new Set<number>();
    if (!selectedId) return { connectedNodeIds: nodeIds, connectedEdgeIdx: edgeIdx };
    nodeIds.add(selectedId);
    EDGES.forEach((e, idx) => {
      if (e.from === selectedId || e.to === selectedId) {
        nodeIds.add(e.from);
        nodeIds.add(e.to);
        edgeIdx.add(idx);
      }
    });
    return { connectedNodeIds: nodeIds, connectedEdgeIdx: edgeIdx };
  }, [selectedId]);

  const searchHits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return NODES.filter((n) => {
      const cat = CATEGORY_MAP[n.category];
      return (
        n.name.toLowerCase().includes(q) ||
        n.subtitle.toLowerCase().includes(q) ||
        n.apiGroup.toLowerCase().includes(q) ||
        n.id.toLowerCase().includes(q) ||
        cat.name.toLowerCase().includes(q) ||
        cat.jaName.toLowerCase().includes(q) ||
        n.summary.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [searchQuery]);

  const fitBounds = useCallback((minX: number, minY: number, maxX: number, maxY: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const pad = 36;
    const bw = Math.max(100, maxX - minX);
    const bh = Math.max(100, maxY - minY);
    const k = Math.min((rect.width - pad * 2) / bw, (rect.height - pad * 2) / bh, 1.35);
    const clampedK = Math.max(0.28, k);
    const x = (rect.width - bw * clampedK) / 2 - minX * clampedK;
    const y = (rect.height - bh * clampedK) / 2 - minY * clampedK;
    setTransform({ x, y, k: clampedK });
  }, []);

  const fitAll = useCallback(() => {
    fitBounds(20, 20, WORLD_W - 20, WORLD_H - 20);
  }, [fitBounds]);

  const focusNode = useCallback(
    (nodeId: string) => {
      const node = NODE_MAP[nodeId];
      if (!node) return;
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const targetK = Math.max(transform.k, 0.92);
      const cx = node.x + NODE_W / 2;
      const cy = node.y + NODE_H / 2;
      setTransform({
        k: targetK,
        x: rect.width / 2 - cx * targetK,
        y: rect.height / 2 - cy * targetK,
      });
    },
    [transform.k]
  );

  // Initial fit on mount & resize
  useEffect(() => {
    fitAll();
    const onResize = () => fitAll();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [fitAll]);

  // Auto-fit when switching to category or near view
  useEffect(() => {
    if (viewMode === 'category' && activeCategory) {
      const box = CATEGORY_MAP[activeCategory].box;
      fitBounds(box.x - 16, box.y - 16, box.x + box.w + 16, box.y + box.h + 16);
    } else if (viewMode === 'near' && selectedId) {
      const relNodes = NODES.filter((n) => connectedNodeIds.has(n.id));
      if (relNodes.length > 0) {
        const minX = Math.min(...relNodes.map((n) => n.x)) - 20;
        const minY = Math.min(...relNodes.map((n) => n.y)) - 20;
        const maxX = Math.max(...relNodes.map((n) => n.x + NODE_W)) + 20;
        const maxY = Math.max(...relNodes.map((n) => n.y + NODE_H)) + 20;
        fitBounds(minX, minY, maxX, maxY);
      }
    } else if (viewMode === 'all') {
      fitAll();
    }
  }, [viewMode, activeCategory, selectedId, connectedNodeIds, fitBounds, fitAll]);

  const zoomBy = (factor: number, centerX?: number, centerY?: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = centerX ?? rect.width / 2;
    const cy = centerY ?? rect.height / 2;
    setTransform((prev) => {
      const nextK = Math.min(2.2, Math.max(0.28, prev.k * factor));
      const ratio = nextK / prev.k;
      return {
        k: nextK,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('.graph-node')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    didMove.current = false;
    dragOrigin.current = { x: e.clientX, y: e.clientY, tx: transform.x, ty: transform.y };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || !dragOrigin.current) return;
    const dx = e.clientX - dragOrigin.current.x;
    const dy = e.clientY - dragOrigin.current.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      didMove.current = true;
    }
    setTransform((prev) => ({
      ...prev,
      x: dragOrigin.current!.tx + dx,
      y: dragOrigin.current!.ty + dy,
    }));
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragOrigin.current = null;
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    zoomBy(factor, cx, cy);
  };

  const isNodeDimmed = (node: K8sNode): boolean => {
    if (viewMode === 'category' && activeCategory && node.category !== activeCategory) {
      return true;
    }
    if (viewMode === 'near' && selectedId && !connectedNodeIds.has(node.id)) {
      return true;
    }
    if (selectedId && !connectedNodeIds.has(node.id)) {
      return true;
    }
    return false;
  };

  const visibleEdges = useMemo(() => {
    if (edgeMode === 'none') return [];
    return EDGES.map((edge, idx) => ({ edge, idx })).filter(({ edge, idx }) => {
      if (edgeMode === 'related') {
        if (selectedId) return connectedEdgeIdx.has(idx);
        if (activeCategory) {
          const a = NODE_MAP[edge.from];
          const b = NODE_MAP[edge.to];
          return a?.category === activeCategory || b?.category === activeCategory;
        }
        return false;
      }
      return true;
    });
  }, [edgeMode, selectedId, activeCategory, connectedEdgeIdx]);

  const computeEdgePath = (fromNode: K8sNode, toNode: K8sNode) => {
    const x1 = fromNode.x + NODE_W / 2;
    const y1 = fromNode.y + NODE_H / 2;
    const x2 = toNode.x + NODE_W / 2;
    const y2 = toNode.y + NODE_H / 2;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy) || 1;

    // Trim endpoints to sit nicely near box edges
    const sx = x1 + (dx / dist) * Math.min(NODE_W * 0.48, dist * 0.35);
    const sy = y1 + (dy / dist) * Math.min(NODE_H * 0.52, dist * 0.35);
    const ex = x2 - (dx / dist) * Math.min(NODE_W * 0.52, dist * 0.38);
    const ey = y2 - (dy / dist) * Math.min(NODE_H * 0.56, dist * 0.38);

    // Subtle quadratic bend perpendicular to line
    const bend = Math.min(34, dist * 0.08);
    const mx = (sx + ex) / 2 - (dy / dist) * bend;
    const my = (sy + ey) / 2 + (dx / dist) * bend;

    // Point at t=0.5 on quadratic Bezier for label placement
    const lx = 0.25 * sx + 0.5 * mx + 0.25 * ex;
    const ly = 0.25 * sy + 0.5 * my + 0.25 * ey;

    return { d: `M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}`, lx, ly };
  };

  const hintText = selectedId
    ? `選択中: ${NODE_MAP[selectedId]?.name}（関連 ${connectedNodeIds.size - 1} 件） · ダブルクリックで詳細リーダーを開く`
    : 'ノードをクリックすると関連リソースと接続線が強調されます · ドラッグで移動 / ホイールで拡大縮小';

  return (
    <section className="panel-card graph-stage" ref={stageRef}>
      {viewMode === 'list' ? (
        <div className="stage-overlay">
          <div className="list-grid">
            {NODES.filter((n) => !activeCategory || n.category === activeCategory).map((n) => {
              const cat = CATEGORY_MAP[n.category];
              return (
                <button
                  key={n.id}
                  type="button"
                  className={`list-item-btn ${selectedId === n.id ? 'selected' : ''}`}
                  onClick={() => onSelectNode(n.id)}
                  onDoubleClick={() => onOpenReader(n.id)}
                >
                  <div className="list-item-head">
                    <span className="dot" style={{ background: cat.color }} />
                    <span>{n.name}</span>
                  </div>
                  <span className="muted">{n.subtitle}</span>
                  <span className="muted" style={{ fontFamily: 'var(--mono)', fontSize: '11px' }}>
                    {n.apiGroup}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <svg
            className={`graph-svg ${dragging ? 'dragging' : ''}`}
            xmlns="http://www.w3.org/2000/svg"
            aria-label="Kubernetes 仕様間ナレッジグラフ"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
          >
            <defs>
              <marker
                id="arrow-accent"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <path d="M 0 0.5 L 7.5 4 L 0 7.5 Z" fill="#244a8c" />
              </marker>
              <marker
                id="arrow-muted"
                markerWidth="7"
                markerHeight="7"
                refX="6"
                refY="3.5"
                orient="auto"
              >
                <path d="M 0 0.5 L 6.5 3.5 L 0 6.5 Z" fill="#98a0b0" />
              </marker>
            </defs>

            <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.k})`}>
              {/* Category Boxes */}
              {CATEGORIES.map((cat) => {
                const dimmed =
                  viewMode === 'category' && activeCategory && activeCategory !== cat.id;
                return (
                  <g key={cat.id} opacity={dimmed ? 0.25 : 1}>
                    <rect
                      x={cat.box.x}
                      y={cat.box.y}
                      width={cat.box.w}
                      height={cat.box.h}
                      rx={14}
                      fill={cat.tint}
                      fillOpacity={0.62}
                      stroke={cat.color}
                      strokeOpacity={0.35}
                      strokeWidth={1.4}
                    />
                    <circle cx={cat.box.x + 18} cy={cat.box.y + 22} r={5} fill={cat.color} />
                    <text
                      x={cat.box.x + 30}
                      y={cat.box.y + 26}
                      fontSize={13.5}
                      fontWeight={700}
                      fill={cat.color}
                    >
                      {cat.name}
                    </text>
                    <text
                      x={cat.box.x + 30 + cat.name.length * 8.2 + 12}
                      y={cat.box.y + 26}
                      fontSize={11.5}
                      fill="#5d626e"
                    >
                      {cat.jaName}
                    </text>
                  </g>
                );
              })}

              {/* Edges */}
              <g>
                {visibleEdges.map(({ edge, idx }) => {
                  const fromNode = NODE_MAP[edge.from];
                  const toNode = NODE_MAP[edge.to];
                  if (!fromNode || !toNode) return null;
                  const highlighted = selectedId ? connectedEdgeIdx.has(idx) : false;
                  const { d, lx, ly } = computeEdgePath(fromNode, toNode);
                  const strokeColor = highlighted ? '#244a8c' : '#8d96a8';
                  const strokeOpacity = selectedId
                    ? highlighted
                      ? 0.92
                      : 0.12
                    : 0.45;

                  return (
                    <g key={`${edge.from}-${edge.to}-${idx}`} className="graph-edge">
                      <path
                        d={d}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={highlighted ? 2.1 : 1.25}
                        strokeOpacity={strokeOpacity}
                        strokeDasharray={edge.kind === 'related' ? '5 4' : undefined}
                        markerEnd={highlighted ? 'url(#arrow-accent)' : 'url(#arrow-muted)'}
                      />
                      {highlighted && (
                        <g transform={`translate(${lx}, ${ly})`}>
                          <rect
                            x={-edge.label.length * 5.2 - 8}
                            y={-10}
                            width={edge.label.length * 10.4 + 16}
                            height={19}
                            rx={5}
                            fill="#fffdf8"
                            fillOpacity={0.96}
                            stroke="#c5d4ec"
                            strokeWidth={1}
                          />
                          <text
                            textAnchor="middle"
                            y={3}
                            fontSize={10.2}
                            fontWeight={600}
                            fill="#1c3768"
                          >
                            {edge.label}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>

              {/* Nodes */}
              <g>
                {NODES.map((node) => {
                  const cat = CATEGORY_MAP[node.category];
                  const selected = selectedId === node.id;
                  const dimmed = isNodeDimmed(node);

                  return (
                    <g
                      key={node.id}
                      className={`graph-node ${dimmed ? 'dimmed' : ''}`}
                      transform={`translate(${node.x}, ${node.y})`}
                      role="button"
                      tabIndex={0}
                      aria-label={`${node.name} — ${node.subtitle}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectNode(selected ? null : node.id);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onOpenReader(node.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectNode(selected ? null : node.id);
                        }
                      }}
                    >
                      <rect
                        width={NODE_W}
                        height={NODE_H}
                        rx={9}
                        fill={selected ? '#e5edf9' : '#fffdf8'}
                        stroke={selected ? '#244a8c' : cat.color}
                        strokeOpacity={selected ? 1 : 0.65}
                        strokeWidth={selected ? 2.4 : 1.25}
                      />
                      <rect
                        x={0}
                        y={0}
                        width={6}
                        height={NODE_H}
                        rx={3}
                        fill={cat.color}
                      />
                      <text
                        x={15}
                        y={22}
                        fontSize={12.8}
                        fontWeight={700}
                        fill="#1e2430"
                      >
                        {node.name.length > 21 ? `${node.name.slice(0, 20)}…` : node.name}
                      </text>
                      <text
                        x={15}
                        y={39}
                        fontSize={10.3}
                        fill="#5d626e"
                      >
                        {node.subtitle.length > 16
                          ? `${node.subtitle.slice(0, 15)}…`
                          : node.subtitle}
                      </text>
                    </g>
                  );
                })}
              </g>
            </g>
          </svg>

          <div className="graph-hint">{hintText}</div>

          <div className="graph-tools">
            <button type="button" onClick={() => zoomBy(0.84)} aria-label="縮小">
              <Minus size={14} />
            </button>
            <button type="button" onClick={() => zoomBy(1.18)} aria-label="拡大">
              <Plus size={14} />
            </button>
            <button type="button" onClick={fitAll}>
              <Maximize2 size={13} />
              全体に合わせる
            </button>
            <button
              type="button"
              disabled={!selectedId}
              onClick={() => selectedId && focusNode(selectedId)}
            >
              <Crosshair size={13} />
              選択ノードへ
            </button>
          </div>
        </>
      )}

      {/* Search Results Dropdown */}
      {searchQuery.trim() && (
        <div className="search-dropdown">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="muted">
              「{searchQuery}」の検索結果: <strong>{searchHits.length}</strong> 件
            </span>
            <button type="button" style={{ fontSize: '11.5px', padding: '4px 8px' }} onClick={onClearSearch}>
              検索をクリア
            </button>
          </div>
          {searchHits.length === 0 ? (
            <p className="muted" style={{ marginTop: 8 }}>
              該当する仕様・概念が見つかりませんでした。
            </p>
          ) : (
            <div className="search-hit-grid">
              {searchHits.map((hit) => {
                const cat = CATEGORY_MAP[hit.category];
                return (
                  <button
                    key={hit.id}
                    type="button"
                    className="search-hit-btn"
                    onClick={() => {
                      onSelectNode(hit.id);
                      onClearSearch();
                      if (viewMode !== 'list') {
                        setTimeout(() => focusNode(hit.id), 30);
                      }
                    }}
                  >
                    <span className="dot" style={{ background: cat.color }} />
                    <span>{hit.name}</span>
                    <span className="muted">{hit.subtitle}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
