import { weatherSchema, getWeather } from './weather.js';
import { todoSchemas, addTodo, listTodos, completeTodo } from './todos.js';
import { newsSchema, getNews } from './news.js';
import { reminderSchemas, setReminder, listReminders } from './reminders.js';
import { webSearchSchema, webSearch } from './webSearch.js';

export const toolSchemas = [
  weatherSchema,
  ...todoSchemas,
  newsSchema,
  ...reminderSchemas,
  webSearchSchema,
];

// Each handler receives (sessionId, args). Some tools ignore sessionId.
const handlers = {
  get_weather: (_s, a) => getWeather(a),
  add_todo: (s, a) => addTodo(s, a),
  list_todos: (s, a) => listTodos(s, a),
  complete_todo: (s, a) => completeTodo(s, a),
  get_news: (_s, a) => getNews(a),
  set_reminder: (s, a) => setReminder(s, a),
  list_reminders: (s) => listReminders(s),
  web_search: (_s, a) => webSearch(a),
};

export async function runTool(name, sessionId, args) {
  const fn = handlers[name];
  if (!fn) throw new Error(`Unknown tool: ${name}`);
  try {
    return await fn(sessionId, args);
  } catch (err) {
    return { error: err.message ?? String(err) };
  }
}
