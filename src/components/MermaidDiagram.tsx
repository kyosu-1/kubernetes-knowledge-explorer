import { useEffect, useId, useState } from 'react';

let mermaidPromise: Promise<typeof import('mermaid').default> | null = null;

function getMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((mod) => {
      const m = mod.default;
      m.initialize({
        startOnLoad: false,
        theme: 'neutral',
        securityLevel: 'strict',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      });
      return m;
    });
  }
  return mermaidPromise;
}

interface MermaidDiagramProps {
  title: string;
  code: string;
}

export function MermaidDiagram({ title, code }: MermaidDiagramProps) {
  const uid = useId().replace(/:/g, '');
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    let active = true;
    getMermaid()
      .then((m) => m.render(`k8s-diagram-${uid}`, code))
      .then((res) => {
        if (active) {
          setSvg(res.svg);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setError(String(err));
        }
      });

    return () => {
      active = false;
    };
  }, [code, uid]);

  return (
    <div className="mermaid-card">
      <h3>{title}</h3>
      {error ? (
        <pre className="bi-code">{code}</pre>
      ) : svg ? (
        <div
          className="mermaid-box"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="muted">図解を描画中…</div>
      )}
    </div>
  );
}
