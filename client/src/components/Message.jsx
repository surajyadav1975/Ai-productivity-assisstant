import React from 'react';
import ToolCall from './ToolCall.jsx';

export default function Message({ message }) {
  const { role, content, toolCalls } = message;

  return (
    <div className={`message ${role}`}>
      <div className="role-label">{role === 'user' ? 'You' : 'Assistant'}</div>
      {content && <div className="bubble">{content}</div>}
      {toolCalls?.map((tc) => (
        <ToolCall
          key={tc.id}
          name={tc.name}
          args={tc.args}
          result={tc.result}
          status={tc.status}
        />
      ))}
    </div>
  );
}
