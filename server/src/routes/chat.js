import express from 'express';
import OpenAI from 'openai';
import { ensureSession, saveMessage, getHistory } from '../db.js';
import { toolSchemas, runTool } from '../tools/index.js';

const router = express.Router();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const MODEL = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';

const SYSTEM_PROMPT = `You are a friendly, concise personal productivity assistant.
You have access to tools for weather, todos, news, reminders, and web search.
- When the user asks for real-time info (weather, news, current events), USE the tools instead of guessing.
- For reminders, always compute a precise ISO 8601 timestamp. Current time is provided below.
- Keep replies short and helpful. Use bullet points when listing things.
- If a tool returns an error, explain it plainly to the user.

Current server time: {NOW}`;

// SSE helper
function sse(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

router.post('/chat', async (req, res) => {
  const { sessionId, message } = req.body;
  if (!sessionId || !message) {
    return res.status(400).json({ error: 'sessionId and message are required.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  try {
    ensureSession(sessionId);
    const userMsg = { role: 'user', content: message };
    saveMessage(sessionId, userMsg);

    const systemMsg = {
      role: 'system',
      content: SYSTEM_PROMPT.replace('{NOW}', new Date().toISOString()),
    };
    const history = getHistory(sessionId);
    const messages = [systemMsg, ...history];

    // Tool-calling loop: keep streaming until the model returns a final
    // assistant message with no further tool_calls. Hard cap to avoid loops.
    for (let step = 0; step < 5; step++) {
      const stream = await openai.chat.completions.create({
        model: MODEL,
        messages,
        tools: toolSchemas,
        stream: true,
      });

      let assistantContent = '';
      const toolCallAccumulator = {}; // index -> { id, name, arguments }

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta;
        if (!delta) continue;

        if (delta.content) {
          assistantContent += delta.content;
          sse(res, 'token', { text: delta.content });
        }

        if (delta.tool_calls) {
          for (const tc of delta.tool_calls) {
            const idx = tc.index;
            if (!toolCallAccumulator[idx]) {
              toolCallAccumulator[idx] = { id: '', name: '', arguments: '' };
            }
            if (tc.id) toolCallAccumulator[idx].id = tc.id;
            if (tc.function?.name) toolCallAccumulator[idx].name += tc.function.name;
            if (tc.function?.arguments)
              toolCallAccumulator[idx].arguments += tc.function.arguments;
          }
        }
      }

      const toolCalls = Object.values(toolCallAccumulator);
      const assistantMsg = { role: 'assistant', content: assistantContent || null };
      if (toolCalls.length) {
        assistantMsg.tool_calls = toolCalls.map((t) => ({
          id: t.id,
          type: 'function',
          function: { name: t.name, arguments: t.arguments },
        }));
      }

      messages.push(assistantMsg);
      saveMessage(sessionId, assistantMsg);

      if (!toolCalls.length) {
        sse(res, 'done', { ok: true });
        res.end();
        return;
      }

      // Run all tool calls, stream results to client, and append to history.
      for (const tc of toolCalls) {
        let args = {};
        try {
          args = tc.arguments ? JSON.parse(tc.arguments) : {};
        } catch {
          args = {};
        }

        sse(res, 'tool_call_start', { id: tc.id, name: tc.name, args });
        const result = await runTool(tc.name, sessionId, args);
        sse(res, 'tool_call_result', { id: tc.id, name: tc.name, result });

        const toolMsg = {
          role: 'tool',
          tool_call_id: tc.id,
          name: tc.name,
          content: JSON.stringify(result),
        };
        messages.push(toolMsg);
        saveMessage(sessionId, toolMsg);
      }
    }

    sse(res, 'error', { message: 'Tool-call loop exceeded maximum iterations.' });
    res.end();
  } catch (err) {
    console.error('Chat error:', err);
    sse(res, 'error', { message: err.message ?? 'Unknown error' });
    res.end();
  }
});

router.get('/history/:sessionId', (req, res) => {
  const history = getHistory(req.params.sessionId);
  res.json({ messages: history });
});

export default router;
