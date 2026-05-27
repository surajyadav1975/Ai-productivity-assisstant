// Web search via Tavily (https://tavily.com - free 1000 req/mo).
// Falls back to a friendly message when no key is configured.

export const webSearchSchema = {
  type: 'function',
  function: {
    name: 'web_search',
    description:
      'Search the web for up-to-date information on any topic. Returns a list of relevant results with snippets.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'The search query.' },
        max_results: {
          type: 'number',
          description: 'Number of results to return (max 10). Defaults to 5.',
        },
      },
      required: ['query'],
    },
  },
};

export async function webSearch({ query, max_results }) {
  const key = process.env.TAVILY_API_KEY;
  if (!key) {
    return {
      error:
        'Web search is not configured. Set TAVILY_API_KEY in .env (free key at https://tavily.com) to enable.',
    };
  }

  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: key,
      query,
      max_results: Math.min(Math.max(max_results ?? 5, 1), 10),
      search_depth: 'basic',
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    return { error: `Tavily search failed: ${res.status} ${text}` };
  }

  const data = await res.json();
  return {
    query,
    answer: data.answer,
    results: (data.results ?? []).map((r) => ({
      title: r.title,
      url: r.url,
      snippet: r.content,
    })),
  };
}
