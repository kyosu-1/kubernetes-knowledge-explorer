import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORY_MAP } from '../data';
import type { CoverageSummary } from '../types';

interface CoverageDialogProps {
  open: boolean;
  coverage: CoverageSummary | null;
  onClose: () => void;
  onSelectNode: (id: string) => void;
}

export function CoverageDialog({
  open,
  coverage,
  onClose,
  onSelectNode,
}: CoverageDialogProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'both' | 'en-only' | 'external'>('all');

  const rows = useMemo(() => {
    if (!coverage) return [];
    const q = query.trim().toLowerCase();
    return coverage.entries.filter((e) => {
      if (filter === 'both' && !(e.hasEn && e.hasJa)) return false;
      if (filter === 'en-only' && !(e.hasEn && !e.hasJa)) return false;
      if (filter === 'external' && e.hasEn) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        CATEGORY_MAP[e.category].name.toLowerCase().includes(q)
      );
    });
  }, [coverage, query, filter]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="coverage-title" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 id="coverage-title">公式ドキュメント原文・日本語訳の収録状況</h2>
            <div className="muted">
              {coverage
                ? `全 ${coverage.totalNodes} ノード · 英語原文 ${coverage.enCount} 件 · 日本語公式訳 ${coverage.jaCount} 件 · kubernetes/website (${coverage.sourceCommit?.slice(0, 8) ?? 'main'})`
                : '収録情報を読み込み中…'}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="閉じる">
            <X size={16} />
          </button>
        </div>

        <div className="modal-controls">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="リソース名・カテゴリで検索"
            style={{ flex: 1 }}
          />
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
            <option value="all">すべて表示</option>
            <option value="both">日英対訳あり</option>
            <option value="en-only">英語原文のみ</option>
            <option value="external">外部公式リンク（エコシステム）</option>
          </select>
        </div>

        <div className="modal-body">
          <table className="coverage-table">
            <thead>
              <tr>
                <th>リソース / 概念</th>
                <th>カテゴリ</th>
                <th>英語原文</th>
                <th>日本語公式訳</th>
                <th>ブロック数</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const cat = CATEGORY_MAP[row.category];
                return (
                  <tr key={row.id}>
                    <td>
                      <button
                        type="button"
                        style={{
                          padding: '3px 8px',
                          fontSize: 12.5,
                          fontWeight: 600,
                        }}
                        onClick={() => {
                          onSelectNode(row.id);
                          onClose();
                        }}
                      >
                        {row.name}
                      </button>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span className="dot" style={{ background: cat.color }} />
                        {cat.name}
                      </span>
                    </td>
                    <td>
                      <span className={row.hasEn ? 'pill-ok' : 'pill-none'}>
                        {row.hasEn ? '収録' : '外部リンク'}
                      </span>
                    </td>
                    <td>
                      <span className={row.hasJa ? 'pill-ok' : 'pill-none'}>
                        {row.hasJa ? '収録' : row.hasEn ? '英語のみ' : '独自ガイド'}
                      </span>
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>{row.blockCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
