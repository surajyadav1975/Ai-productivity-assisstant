import { db } from '../db.js';
import cron from 'node-cron';

export const reminderSchemas = [
  {
    type: 'function',
    function: {
      name: 'set_reminder',
      description:
        'Set a reminder for a future time. Accepts natural ISO-like times or "in 10 minutes" style. ' +
        'Always pass an ISO 8601 timestamp (e.g. "2026-05-17T18:30:00") computed from the user\'s request.',
      parameters: {
        type: 'object',
        properties: {
          message: { type: 'string', description: 'What to remind the user about.' },
          remind_at: {
            type: 'string',
            description: 'ISO 8601 timestamp for when the reminder should fire.',
          },
        },
        required: ['message', 'remind_at'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_reminders',
      description: 'List the user\'s upcoming (not-yet-fired) reminders.',
      parameters: { type: 'object', properties: {} },
    },
  },
];

export function setReminder(sessionId, { message, remind_at }) {
  const date = new Date(remind_at);
  if (isNaN(date.getTime())) {
    return { error: `Invalid date: ${remind_at}` };
  }
  if (date.getTime() < Date.now()) {
    return { error: 'Reminder time must be in the future.' };
  }
  const info = db
    .prepare('INSERT INTO reminders (session_id, message, remind_at) VALUES (?, ?, ?)')
    .run(sessionId, message, date.toISOString());
  return {
    id: info.lastInsertRowid,
    message,
    remind_at: date.toISOString(),
    in_minutes: Math.round((date.getTime() - Date.now()) / 60000),
  };
}

export function listReminders(sessionId) {
  const rows = db
    .prepare(
      'SELECT id, message, remind_at FROM reminders WHERE session_id = ? AND notified = 0 ORDER BY remind_at ASC'
    )
    .all(sessionId);
  return { count: rows.length, reminders: rows };
}

// Background job: every minute, mark due reminders as notified.
// In a production app this would push notifications via websockets/email/etc.
export function startReminderJob() {
  cron.schedule('* * * * *', () => {
    const now = new Date().toISOString();
    const due = db
      .prepare('SELECT id, message FROM reminders WHERE notified = 0 AND remind_at <= ?')
      .all(now);
    if (due.length) {
      const ids = due.map((r) => r.id);
      const placeholders = ids.map(() => '?').join(',');
      db.prepare(`UPDATE reminders SET notified = 1 WHERE id IN (${placeholders})`).run(...ids);
      for (const r of due) {
        console.log(`[reminder #${r.id}] ${r.message}`);
      }
    }
  });
}
