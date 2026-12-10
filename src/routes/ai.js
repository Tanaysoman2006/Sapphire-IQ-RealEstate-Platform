import { Router } from 'express';

const router = Router();

async function withRetry(url, options, attempts = 3) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const response = await fetch(url, options);
    if (response.ok) return response;
    lastError = new Error(`Provider returned HTTP ${response.status}`);
    if (response.status !== 429 && response.status < 500) break;
    await new Promise(resolve => setTimeout(resolve, 500 * (2 ** attempt)));
  }
  throw lastError;
}

router.post('/search', async (req, res, next) => {
  try {
    if (process.env.ENABLE_AI_HUB !== 'true') return res.status(404).json({ message: 'AI Property Hub is disabled.' });
    const query = String(req.body.query || '').trim();
    if (!query) return res.status(400).json({ message: 'Enter a property search.' });

    const firecrawlKey = req.get('X-Firecrawl-Key') || process.env.FIRECRAWL_API_KEY;
    if (!firecrawlKey) return res.status(503).json({ message: 'Add FIRECRAWL_API_KEY or provide X-Firecrawl-Key.' });

    const searchResponse = await withRetry('https://api.firecrawl.dev/v1/search', {
      method: 'POST',
      headers: { Authorization: `Bearer ${firecrawlKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: `${query} real estate listing`, limit: 8, scrapeOptions: { formats: ['markdown'] } })
    });
    const searchData = await searchResponse.json();
    const seen = new Set();
    const listings = (searchData.data || []).filter(item => {
      const url = String(item.url || '');
      if (!url || seen.has(url)) return false;
      seen.add(url);
      return !/\b(rent|rental|pg)\b/i.test(`${item.title || ''} ${item.description || ''}`);
    }).slice(0, 6).map((item, index) => ({
      id: String(index + 1),
      title: item.title || 'Property listing',
      description: item.description || item.markdown || '',
      url: item.url,
      source: new URL(item.url).hostname
    }));

    if (!listings.length) return res.json({ items: [] });

    let ranked = listings;
    if (process.env.AI_API_KEY) {
      const aiResponse = await withRetry(process.env.AI_API_URL || 'https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.AI_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.AI_MODEL || 'gpt-4o-mini',
          temperature: 0,
          messages: [
            { role: 'system', content: 'Rank property listings for the user query. Return only a JSON array of objects with id and score (0-100).' },
            { role: 'user', content: JSON.stringify({ query, listings }) }
          ]
        })
      });
      const aiData = await aiResponse.json();
      try {
        const content = aiData.choices?.[0]?.message?.content || '[]';
        const scores = JSON.parse(content.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim());
        ranked = listings.map(item => ({ ...item, score: scores.find(score => score.id === item.id)?.score || 0 })).sort((a, b) => b.score - a.score);
      } catch {
        ranked = listings.map((item, index) => ({ ...item, score: 100 - index * 10 }));
      }
    } else {
      ranked = listings.map((item, index) => ({ ...item, score: 100 - index * 10 }));
    }
    res.json({ items: ranked });
  } catch (err) { next(err); }
});

export default router;
