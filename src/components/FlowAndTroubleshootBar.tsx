import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Copy,
  BookOpen,
  X,
  Route,
  Stethoscope,
} from 'lucide-react';
import { GUIDED_FLOWS, NODE_MAP, TROUBLESHOOT_CASES } from '../data';
import type { GuidedFlow, TroubleshootCase } from '../types';
import { InlineMarkdown } from './InlineMarkdown';

interface FlowBarProps {
  flow: GuidedFlow;
  stepIndex: number;
  onSelectFlow: (flow: GuidedFlow) => void;
  onChangeStep: (index: number) => void;
  onOpenReader: (nodeId: string) => void;
  onClose: () => void;
}

export function GuidedFlowBar({
  flow,
  stepIndex,
  onSelectFlow,
  onChangeStep,
  onOpenReader,
  onClose,
}: FlowBarProps) {
  const step = flow.steps[stepIndex];
  const node = step ? NODE_MAP[step.nodeId] : null;

  return (
    <section className="mode-banner flow-banner" aria-label="シナリオ経路ツアー">
      <div className="mode-banner-top">
        <div className="mode-banner-title">
          <Route size={16} />
          <strong>経路ツアー</strong>
          <div className="mode-pills">
            {GUIDED_FLOWS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`mode-pill ${f.id === flow.id ? 'active' : ''}`}
                onClick={() => onSelectFlow(f)}
              >
                {f.title}
              </button>
            ))}
          </div>
        </div>
        <button type="button" className="mode-close-btn" onClick={onClose} aria-label="ツアーを終了">
          <X size={15} />
          終了
        </button>
      </div>

      {step && (
        <div className="flow-step-body">
          <div className="flow-step-main">
            <span className="flow-step-badge">
              Step {stepIndex + 1} / {flow.steps.length}
            </span>
            <strong className="flow-step-heading">
              {node?.name ?? step.nodeId} — {step.title}
            </strong>
            <span className="flow-step-note">
              <InlineMarkdown text={step.note} />
            </span>
          </div>

          <div className="flow-step-controls">
            <button
              type="button"
              disabled={stepIndex <= 0}
              onClick={() => onChangeStep(stepIndex - 1)}
            >
              <ChevronLeft size={14} />
              前へ
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={stepIndex >= flow.steps.length - 1}
              onClick={() => onChangeStep(stepIndex + 1)}
            >
              次へ
              <ChevronRight size={14} />
            </button>
            {node && (
              <button type="button" onClick={() => onOpenReader(node.id)}>
                <BookOpen size={13} />
                詳細
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flow-stepper" role="tablist" aria-label="ツアーステップ一覧">
        {flow.steps.map((s, idx) => (
          <button
            key={`${s.nodeId}-${idx}`}
            type="button"
            className={`stepper-chip ${idx === stepIndex ? 'current' : idx < stepIndex ? 'done' : ''}`}
            onClick={() => onChangeStep(idx)}
          >
            <span className="stepper-num">{idx + 1}</span>
            <span>{NODE_MAP[s.nodeId]?.name ?? s.nodeId}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

interface TroubleshootBarProps {
  activeCase: TroubleshootCase;
  onSelectCase: (tc: TroubleshootCase) => void;
  onFocusNode: (nodeId: string) => void;
  onClose: () => void;
}

export function TroubleshootBar({
  activeCase,
  onSelectCase,
  onFocusNode,
  onClose,
}: TroubleshootBarProps) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const copyCmd = (idx: number, cmd: string) => {
    navigator.clipboard?.writeText(cmd).then(() => {
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    });
  };

  return (
    <section className="mode-banner ts-banner" aria-label="トラブル症状からの逆引き">
      <div className="mode-banner-top">
        <div className="mode-banner-title">
          <Stethoscope size={16} />
          <strong>トラブル逆引き</strong>
          <div className="mode-pills">
            {TROUBLESHOOT_CASES.map((tc) => (
              <button
                key={tc.id}
                type="button"
                className={`mode-pill ts-pill ${tc.id === activeCase.id ? 'active' : ''}`}
                onClick={() => onSelectCase(tc)}
              >
                {tc.symptom}
              </button>
            ))}
          </div>
        </div>
        <button type="button" className="mode-close-btn" onClick={onClose} aria-label="逆引きを終了">
          <X size={15} />
          終了
        </button>
      </div>

      <div className="ts-grid">
        <div>
          <div className="ts-summary">{activeCase.summary}</div>
          <ul className="ts-checklist">
            {activeCase.checklist.map((item, i) => (
              <li key={i}>
                <InlineMarkdown text={item} />
              </li>
            ))}
          </ul>
        </div>
        <div className="ts-right">
          <div className="ts-subhead">確認すべき関連ノード（クリックで右パネル表示）</div>
          <div className="ts-node-chips">
            {activeCase.nodeIds.map((id) => {
              const n = NODE_MAP[id];
              if (!n) return null;
              return (
                <button
                  key={id}
                  type="button"
                  className="ts-node-chip"
                  onClick={() => onFocusNode(id)}
                >
                  {n.name}
                </button>
              );
            })}
          </div>
          <div className="ts-subhead" style={{ marginTop: 8 }}>切り分けコマンド</div>
          <div className="ts-cmds">
            {activeCase.commands.map((c, idx) => (
              <div key={idx} className="ts-cmd-row">
                <code title={c.desc}>{c.cmd}</code>
                <button
                  type="button"
                  style={{ padding: '2px 7px', fontSize: 11 }}
                  onClick={() => copyCmd(idx, c.cmd)}
                >
                  {copiedIdx === idx ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
