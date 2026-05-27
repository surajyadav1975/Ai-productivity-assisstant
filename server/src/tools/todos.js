import { db } from '../db.js';

export const todoSchemas = [
  {
    type: 'function',
    function: {
      name: 'add_todo',
      description: 'Add a new todo item to the user\'s task list.',
      parameters: {
        type: 'object',
        properties: {
          task: { type: 'string', description: 'The task description.' },
        },
        required: ['task'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_todos',
      description:
        'List the user\'s todo items. Use status="pending" for open tasks, "done" for completed, or "all".',
      parameters: {
        type: 'object',
        properties: {
          status: {
            type: 'string',
            enum: ['pending', 'done', 'all'],
            description: 'Which todos to list. Defaults to "pending".',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'complete_todo',
      description: 'Mark a todo item as completed by its id.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'number', description: 'The id of the todo to complete.' },
        },
        required: ['id'],
      },
    },
  },
];

export function addTodo(sessionId, { task }) {
  const info = db
    .prepare('INSERT INTO todos (session_id, task) VALUES (?, ?)')
    .run(sessionId, task);
  return { id: info.lastInsertRowid, task, done: false };
}

export function listTodos(sessionId, { status = 'pending' } = {}) {
  let rows;
  if (status === 'all') {
    rows = db
      .prepare('SELECT id, task, done FROM todos WHERE session_id = ? ORDER BY created_at DESC')
      .all(sessionId);
  } else {
    const done = status === 'done' ? 1 : 0;
    rows = db
      .prepare(
        'SELECT id, task, done FROM todos WHERE session_id = ? AND done = ? ORDER BY created_at DESC'
      )
      .all(sessionId, done);
  }
  return {
    count: rows.length,
    todos: rows.map((r) => ({ id: r.id, task: r.task, done: !!r.done })),
  };
}

export function completeTodo(sessionId, { id }) {
  const info = db
    .prepare('UPDATE todos SET done = 1 WHERE id = ? AND session_id = ?')
    .run(id, sessionId);
  if (info.changes === 0) {
    return { error: `Todo with id ${id} not found.` };
  }
  return { id, completed: true };
}
