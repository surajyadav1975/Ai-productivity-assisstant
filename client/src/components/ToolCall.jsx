import React, { useState } from 'react';

export default function ToolCall({ name, args, result, status }) {
  const [expanded, setExpanded] = useState(false);
  const hasResult = result !== undefined;

  return (
    <div className="tool-call">
      <div
        className="tool-header"
        style={{ cursor: 'pointer' }}
        onClick={() => setExpanded((v) => !v)}
      >
        <span>{status === 'running' ? <span className="spinner" /> : '⚙'}</span>
        <span>{name}(</span>
        <span style={{ color: 'var(--text-muted)' }}>{previewArgs(args)}</span>
        <span>)</span>
        <span style={{ flex: 1 }} />
        <span className={`status ${status}`}>
          {status === 'running' ? 'calling…' : status === 'error' ? 'error' : 'done'}
        </span>
      </div>
      {expanded && (
        <pre>
          {'Args: ' + JSON.stringify(args, null, 2)}
          {hasResult && '\n\nResult: ' + JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}

function previewArgs(args) {
  if (!args || Object.keys(args).length === 0) return '';
  const entries = Object.entries(args).slice(0, 2);
  return entries
    .map(([k, v]) => {
      const s = typeof v === 'string' ? `"${v}"` : JSON.stringify(v);
      return `${k}: ${s.length > 30 ? s.slice(0, 28) + '…' : s}`;
    })
    .join(', ');
}
