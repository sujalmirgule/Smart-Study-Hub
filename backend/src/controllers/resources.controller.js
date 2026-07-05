/**
 * resources.controller.js
 *
 * Proxies YouTube Data API v3 and Google Books API.
 * API keys are read from process.env — NEVER sent to frontend.
 *
 * Fallback: If keys are not configured, returns a structured error
 * so the frontend can show a proper "API not configured" state
 * instead of crashing.
 */
const prisma = require('../lib/prisma');

/* ── Helpers ─────────────────────────────────────────────────── */
const ok  = (res, data)       => res.json({ success: true, data });
const err = (res, msg, code = 400) => res.status(code).json({ success: false, message: msg });

/* ── Query enhancer — maps short/common terms to richer academic queries ─── */
function enhanceQuery(raw) {
  const map = {
    'maths': 'mathematics',
    'math':  'mathematics',
    'phy':   'physics',
    'chem':  'chemistry',
    'bio':   'biology',
    'cs':    'computer science',
    'ds':    'data structures',
    'ai':    'artificial intelligence',
    'ml':    'machine learning',
    'ee':    'electrical engineering',
    'me':    'mechanical engineering',
    'ce':    'civil engineering',
    'eco':   'economics',
  };
  const lower = raw.toLowerCase().trim();
  return map[lower] || raw;
}

/* ── YouTube video search ──────────────────────────────────────
 * Returns up to 8 educational video results.
 * Query enhanced with academic modifiers.
 */
exports.searchVideos = async (req, res) => {
  const rawQ = (req.query.q || '').trim();
  if (!rawQ) return err(res, 'Query is required');

  const key = process.env.YOUTUBE_API_KEY;
  if (!key) {
    return res.status(503).json({
      success: false,
      notConfigured: true,
      message: 'YouTube API key not configured. Add YOUTUBE_API_KEY to backend/.env',
    });
  }

  const q = enhanceQuery(rawQ);

  try {
    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('key',              key);
    url.searchParams.set('q',               `${q} lecture tutorial explained`);
    url.searchParams.set('part',            'snippet');
    url.searchParams.set('type',            'video');
    url.searchParams.set('maxResults',      '8');
    url.searchParams.set('relevanceLanguage','en');
    url.searchParams.set('safeSearch',      'strict');
    url.searchParams.set('videoCategoryId', '27'); // 27 = Education

    const response = await fetch(url.toString());
    if (!response.ok) {
      const text = await response.text();
      console.error('[YouTube API] Error:', text);
      return err(res, 'YouTube API error', 502);
    }

    const json  = await response.json();
    const items = (json.items || []).map(item => ({
      id:        item.id.videoId,
      type:      'video',
      title:     item.snippet.title,
      channel:   item.snippet.channelTitle,
      snippet:   item.snippet.description?.slice(0, 160) || '',
      thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url,
      url:       `https://www.youtube.com/watch?v=${item.id.videoId}`,
      published: item.snippet.publishedAt,
    }));

    ok(res, { items, query: rawQ });
  } catch (e) {
    console.error('[searchVideos]', e.message);
    err(res, 'Failed to fetch videos', 502);
  }
};

/* ── Google Books search ───────────────────────────────────────
 * Always returns EXACTLY 5 best reference books.
 *
 * Strategy:
 *  1. Fetch up to 15 candidates from Google Books API
 *  2. Score each book for academic relevance:
 *     + 3 pts — has a cover image
 *     + 2 pts — has a description
 *     + 2 pts — is a textbook / has "textbook" in title-or-category
 *     + 2 pts — has known academic publisher
 *     + 1 pt  — has page count >= 100
 *     + 1 pt  — has an author name
 *     - 1 pt  — title is very short (< 5 chars, likely junk)
 *  3. Sort by score desc, slice top 5
 *  4. If fewer than 5 results total, return all (client shows fallback notice)
 */

/* ── Static fallback books shown when Google Books API is unavailable ── */
function staticFallbackBooks(query) {
  const q = query.toLowerCase();
  const all = [
    { id: 'fb1', type: 'book', title: 'Introduction to Algorithms', author: 'Cormen, Leiserson, Rivest, Stein', publisher: 'MIT Press', thumbnail: 'https://books.google.com/books/content?id=aefUBQAAQBAJ&printsec=frontcover&img=1&zoom=1', url: 'https://books.google.com/books?id=aefUBQAAQBAJ', snippet: 'The comprehensive textbook on algorithms used by universities worldwide.', pages: 1292, published: '2009', categories: 'Computer Science', keywords: ['algorithm','cs','computer','data structure','programming','code'] },
    { id: 'fb2', type: 'book', title: 'Physics for Scientists and Engineers', author: 'Serway & Jewett', publisher: 'Cengage', thumbnail: 'https://books.google.com/books/content?id=1aAeAAAAQBAJ&printsec=frontcover&img=1&zoom=1', url: 'https://books.google.com/books?id=1aAeAAAAQBAJ', snippet: 'Comprehensive physics textbook covering mechanics, thermodynamics, and electromagnetism.', pages: 1184, published: '2013', categories: 'Physics', keywords: ['physics','mechanics','thermodynamics','waves','electricity','magnetism','phy'] },
    { id: 'fb3', type: 'book', title: 'Calculus: Early Transcendentals', author: 'James Stewart', publisher: 'Cengage', thumbnail: 'https://books.google.com/books/content?id=KcGBQgAACAAJ&printsec=frontcover&img=1&zoom=1', url: 'https://books.google.com/books?id=KcGBQgAACAAJ', snippet: 'The most widely used calculus textbook. Covers single and multivariable calculus.', pages: 1368, published: '2015', categories: 'Mathematics', keywords: ['calculus','math','mathematics','differentiation','integration','maths'] },
    { id: 'fb4', type: 'book', title: 'Organic Chemistry', author: 'Clayden, Greeves, Warren', publisher: 'Oxford University Press', thumbnail: 'https://books.google.com/books/content?id=UdxGAgAAQBAJ&printsec=frontcover&img=1&zoom=1', url: 'https://books.google.com/books?id=UdxGAgAAQBAJ', snippet: 'Definitive organic chemistry text emphasising mechanisms and reactions.', pages: 1264, published: '2012', categories: 'Chemistry', keywords: ['chemistry','organic','chem','reaction','molecule','bond'] },
    { id: 'fb5', type: 'book', title: 'Campbell Biology', author: 'Urry, Cain, Wasserman, Minorsky', publisher: 'Pearson', thumbnail: 'https://books.google.com/books/content?id=j7YXAAAAQBAJ&printsec=frontcover&img=1&zoom=1', url: 'https://books.google.com/books?id=j7YXAAAAQBAJ', snippet: 'The gold-standard biology textbook covering cells, genetics, evolution and ecology.', pages: 1488, published: '2016', categories: 'Biology', keywords: ['biology','cell','genetics','evolution','ecology','bio'] },
    { id: 'fb6', type: 'book', title: 'Principles of Economics', author: 'N. Gregory Mankiw', publisher: 'Cengage', thumbnail: 'https://books.google.com/books/content?id=UlTcAQAAQBAJ&printsec=frontcover&img=1&zoom=1', url: 'https://books.google.com/books?id=UlTcAQAAQBAJ', snippet: 'The most popular economics textbook, accessible and rigorous.', pages: 888, published: '2014', categories: 'Economics', keywords: ['economics','economy','micro','macro','finance','eco'] },
    { id: 'fb7', type: 'book', title: 'Artificial Intelligence: A Modern Approach', author: 'Russell & Norvig', publisher: 'Pearson', thumbnail: 'https://books.google.com/books/content?id=koFptAEACAAJ&printsec=frontcover&img=1&zoom=1', url: 'https://books.google.com/books?id=koFptAEACAAJ', snippet: 'The definitive textbook on AI used in universities around the world.', pages: 1132, published: '2020', categories: 'Computer Science', keywords: ['ai','artificial intelligence','machine learning','ml','deep learning','neural'] },
    { id: 'fb8', type: 'book', title: 'Database System Concepts', author: 'Silberschatz, Korth, Sudarshan', publisher: 'McGraw-Hill', thumbnail: 'https://books.google.com/books/content?id=LLNlQgAACAAJ&printsec=frontcover&img=1&zoom=1', url: 'https://books.google.com/books?id=LLNlQgAACAAJ', snippet: 'Comprehensive coverage of database design, SQL, transactions, and storage.', pages: 1376, published: '2019', categories: 'Computer Science', keywords: ['database','dbms','sql','db','data','storage'] },
  ];

  // Score by keyword match
  const scored = all.map(b => ({
    score: b.keywords.reduce((s, kw) => s + (q.includes(kw) ? 2 : 0), 0),
    book: b,
  })).sort((a, b) => b.score - a.score);

  // Return top 5 (or all if fewer) — mix matched + generic
  return scored.slice(0, 5).map(s => s.book);
}

exports.searchBooks = async (req, res) => {
  const rawQ = (req.query.q || '').trim();
  if (!rawQ) return err(res, 'Query is required');

  const key = process.env.GOOGLE_BOOKS_API_KEY;
  const q   = enhanceQuery(rawQ);

  // Build URL — fetch 15 so we have enough to pick best 5 after scoring
  const params = new URLSearchParams({
    q:           `${q} textbook`,
    maxResults:  '15',
    printType:   'books',
    langRestrict:'en',
    orderBy:     'relevance',
  });
  if (key) params.set('key', key);

  const apiUrl = `https://www.googleapis.com/books/v1/volumes?${params.toString()}`;

  try {
    const response = await fetch(apiUrl);
    if (!response.ok) {
      const txt = await response.text();
      console.error('[Google Books API] Error — using static fallback:', txt);
      return ok(res, { items: staticFallbackBooks(rawQ), total: 5, query: rawQ, exactFive: true, fallback: true });
    }

    const json        = await response.json();
    const raw         = json.items || [];

    // Score and map
    const ACADEMIC_PUBLISHERS = [
      'pearson','mcgraw','wiley','springer','oxford','cambridge','elsevier',
      'cengage','routledge','academic press','mit press','taylor','harvard',
      'ieee','prentice','addison','bsc','laxmi','schand','arihant','khanna',
      'vk global','nageen','oswal','nootan','ncert','cbs','tata mcgraw',
    ];

    const scored = raw.map(item => {
      const info  = item.volumeInfo || {};
      const cats  = (info.categories || []).join(' ').toLowerCase();
      const title = (info.title || '').toLowerCase();
      const pub   = (info.publisher || '').toLowerCase();

      let score = 0;
      if (info.imageLinks?.thumbnail)                      score += 3;
      if (info.description && info.description.length > 40) score += 2;
      if (title.includes('textbook') || cats.includes('education') || cats.includes('textbook')) score += 2;
      if (ACADEMIC_PUBLISHERS.some(p => pub.includes(p))) score += 2;
      if ((info.pageCount || 0) >= 100)                    score += 1;
      if (info.authors?.length)                            score += 1;
      if ((info.title || '').length < 5)                   score -= 1;

      // Build best available link in priority order
      const link =
        info.previewLink?.replace('http://', 'https://') ||
        info.infoLink?.replace('http://','https://')     ||
        `https://books.google.com/books?id=${item.id}`;

      return {
        score,
        item: {
          id:        item.id,
          type:      'book',
          title:     info.title || 'Unknown Title',
          author:    (info.authors || []).join(', ') || 'Unknown Author',
          publisher: info.publisher || '',
          thumbnail: info.imageLinks?.thumbnail?.replace('http://', 'https://') || null,
          url:       link,
          previewLink: info.previewLink?.replace('http://', 'https://') || null,
          infoLink:    info.infoLink?.replace('http://','https://')     || null,
          snippet:   info.description?.slice(0, 200) || '',
          pages:     info.pageCount || null,
          published: info.publishedDate || '',
          categories:(info.categories || []).join(', '),
        },
      };
    });

    // Sort by score desc, take top 5
    const top5 = scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(s => s.item);

    ok(res, {
      items: top5,
      total: raw.length,
      query: rawQ,
      exactFive: top5.length === 5,
    });
  } catch (e) {
    console.error('[searchBooks] Error — using static fallback:', e.message);
    return ok(res, { items: staticFallbackBooks(rawQ), total: 5, query: rawQ, exactFive: true, fallback: true });
  }
};

/* ── Saved resources CRUD ──────────────────────────────────────── */
exports.getSaved = async (req, res) => {
  try {
    const items = await prisma.savedResource.findMany({
      where:   { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    ok(res, items);
  } catch (e) {
    err(res, e.message, 500);
  }
};

exports.saveResource = async (req, res) => {
  const { type, title, url, thumbnail, author, publisher, channel, snippet, meta } = req.body;
  if (!type || !title || !url) return err(res, 'type, title, url required');

  // Prevent duplicate saves
  const existing = await prisma.savedResource.findFirst({
    where: { userId: req.user.id, url },
  });
  if (existing) return ok(res, existing);

  try {
    const item = await prisma.savedResource.create({
      data: { userId: req.user.id, type, title, url, thumbnail, author, publisher, channel, snippet, meta },
    });
    ok(res, item);
  } catch (e) {
    err(res, e.message, 500);
  }
};

exports.removeResource = async (req, res) => {
  try {
    await prisma.savedResource.deleteMany({
      where: { id: req.params.id, userId: req.user.id },
    });
    ok(res, { id: req.params.id });
  } catch (e) {
    err(res, e.message, 500);
  }
};
