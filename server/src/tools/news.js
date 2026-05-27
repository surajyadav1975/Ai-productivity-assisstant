// News tool. Uses NewsAPI when NEWS_API_KEY is set, otherwise falls back
// to Hacker News top stories (no key required).

export const newsSchema = {
  type: 'function',
  function: {
    name: 'get_news',
    description:
      'Get the latest news headlines. Optionally filter by topic (e.g. "technology", "sports").',
    parameters: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          description: 'Optional topic or keyword to search for, e.g. "AI", "elections".',
        },
        limit: {
          type: 'number',
          description: 'Number of headlines to return (max 10). Defaults to 5.',
        },
      },
    },
  },
};

async function fetchNewsApi(topic, limit) {
  const key = process.env.NEWS_API_KEY;
  const url = topic
    ? `https://newsapi.org/v2/everything?q=${encodeURIComponent(topic)}&pageSize=${limit}&sortBy=publishedAt&language=en&apiKey=${key}`
    : `https://newsapi.org/v2/top-headlines?country=us&pageSize=${limit}&apiKey=${key}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`NewsAPI failed: ${res.status}`);
  const data = await res.json();
  return data.articles.map((a) => ({
    title: a.title,
    source: a.source?.name,
    url: a.url,
    published_at: a.publishedAt,
  }));
}

async function fetchHackerNews(limit) {
  const idsRes = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
  const ids = await idsRes.json();
  const top = ids.slice(0, limit);
  const stories = await Promise.all(
    top.map((id) =>
      fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then((r) => r.json())
    )
  );
  return stories.map((s) => ({
    title: s.title,
    source: 'Hacker News',
    url: s.url ?? `https://news.ycombinator.com/item?id=${s.id}`,
    score: s.score,
  }));
}

export async function getNews({ topic, limit } = {}) {
  const n = Math.min(Math.max(limit ?? 5, 1), 10);

  if (process.env.NEWS_API_KEY) {
    return { source: 'NewsAPI', articles: await fetchNewsApi(topic, n) };
  }

  const stories = await fetchHackerNews(n);
  const filtered = topic
    ? stories.filter((s) => s.title.toLowerCase().includes(topic.toLowerCase()))
    : stories;
  return {
    source: 'Hacker News (fallback - set NEWS_API_KEY for broader news)',
    articles: filtered.length ? filtered : stories,
  };
}
