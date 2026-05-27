import React, { useEffect, useRef, useState } from 'react';
import Message from './components/Message.jsx';

const SUGGESTIONS = [
  { label: 'Weather', text: "What's the weather in Bangalore right now?" },
  { label: 'Todos', text: 'Add "finish resume" and "call mom" to my todo list.' },
  { label: 'News', text: "What's the latest tech news today?" },
  { label: 'Reminder', text: 'Remind me to drink water in 30 minutes.' },
];

function newSessionId() {
  return 'sess_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export default function App() {
  const [sessionId, setSessionId] = useState(() => {
    const stored = localStorage.getItem('sessionId');
    if (stored) return stored;
    const sid = newSessionId();
    localStorage.setItem('sessionId', sid);
    return sid;
  });
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const messagesRef = useRef(null);

  useEffect(() => {
    fetch(`/api/history/${sessionId}`)
      .then((r) => r.json())
      .then((data) => {
        const msgs = (data.messages ?? [])
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .map((m, i) => ({
            id: `hist-${i}`,
            role: m.role,
            content: m.content ?? '',
            toolCalls: [],
          }));
        setMessages(msgs);
      })
      .catch(() => {});
  }, [sessionId]);

  useEffect(() => {
    messagesRef.current?.scrollTo({
      top: messagesRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages]);

  function startNewChat() {
    const sid = newSessionId();
    localStorage.setItem('sessionId', sid);
    setSessionId(sid);
    setMessages([]);
  }

  async function sendMessage(text) {
    if (!text.trim() || streaming) return;
    setInput('');
    setStreaming(true);

    const userMsg = { id: `u-${Date.now()}`, role: 'user', content: text, toolCalls: [] };
    const assistantId = `a-${Date.now()}`;
    const assistantMsg = { id: assistantId, role: 'assistant', content: '', toolCalls: [] };
    setMessages((m) => [...m, userMsg, assistantMsg]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, message: text }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}`);
      }

      await parseSSE(res.body, (event, data) => {
        if (event === 'token') {
          setMessages((msgs) =>
            msgs.map((m) =>
              m.id === assistantId ? { ...m, content: m.content + data.text } : m
            )
          );
        } else if (event === 'tool_call_start') {
          setMessages((msgs) =>
            msgs.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    toolCalls: [
                      ...m.toolCalls,
                      { id: data.id, name: data.name, args: data.args, status: 'running' },
                    ],
                  }
                : m
            )
          );
        } else if (event === 'tool_call_result') {
          setMessages((msgs) =>
            msgs.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    toolCalls: m.toolCalls.map((tc) =>
                      tc.id === data.id
                        ? {
                            ...tc,
                            result: data.result,
                            status: data.result?.error ? 'error' : 'done',
                          }
                        : tc
                    ),
                  }
                : m
            )
          );
        } else if (event === 'error') {
          setMessages((msgs) =>
            msgs.map((m) =>
              m.id === assistantId
                ? { ...m, content: m.content + `\n\n[Error: ${data.message}]` }
                : m
            )
          );
        }
      });
    } catch (err) {
      setMessages((msgs) =>
        msgs.map((m) =>
          m.id === assistantId
            ? { ...m, content: m.content + `\n\n[Network error: ${err.message}]` }
            : m
        )
      );
    } finally {
      setStreaming(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>AI Productivity Assistant</h1>
          <div className="sub">Powered by OpenAI · 5 tools enabled</div>
        </div>
        <button className="new-chat-btn" onClick={startNewChat}>
          + New chat
        </button>
      </header>

      <div className="messages" ref={messagesRef}>
        {messages.length === 0 ? (
          <div className="empty">
            <h2>How can I help today?</h2>
            <p>Ask anything — I can check weather, manage todos, fetch news, set reminders, and search the web.</p>
            <div className="suggestions">
              {SUGGESTIONS.map((s) => (
                <button key={s.label} className="suggestion" onClick={() => sendMessage(s.text)}>
                  <div className="label">{s.label}</div>
                  {s.text}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => <Message key={m.id} message={m} />)
        )}
      </div>

      <div className="composer">
        <textarea
          rows={1}
          placeholder="Message your assistant…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={streaming}
        />
        <button onClick={() => sendMessage(input)} disabled={streaming || !input.trim()}>
          {streaming ? '…' : 'Send'}
        </button>
      </div>
    </div>
  );
}

// Minimal SSE parser over a fetch response stream.
async function parseSSE(body, onEvent) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let idx;
    while ((idx = buffer.indexOf('\n\n')) !== -1) {
      const rawEvent = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);

      let event = 'message';
      let data = '';
      for (const line of rawEvent.split('\n')) {
        if (line.startsWith('event: ')) event = line.slice(7).trim();
        else if (line.startsWith('data: ')) data += line.slice(6);
      }
      if (!data) continue;
      try {
        onEvent(event, JSON.parse(data));
      } catch {
        onEvent(event, data);
      }
    }
  }
}
