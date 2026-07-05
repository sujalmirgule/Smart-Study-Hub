/**
 * resourceService.js
 *
 * Frontend service for Resource Finder.
 *
 * Strategy:
 *  - YouTube search: always goes through backend proxy (API key secured server-side)
 *  - Google Books: tries backend first; if backend is offline, falls back to
 *    calling Google Books API directly from the browser (free tier, no key needed)
 *    and applies the same relevance scoring logic client-side.
 *
 * This ensures books ALWAYS load even when the backend server isn't running.
 */
import api from './api';

/* ── Query enhancer (mirrors backend logic) ─────────────────── */
const QUERY_MAP = {
  maths: 'mathematics', math: 'mathematics',
  phy: 'physics',       chem: 'chemistry',
  bio: 'biology',       cs: 'computer science',
  ds: 'data structures', ai: 'artificial intelligence',
  ml: 'machine learning', ee: 'electrical engineering',
  me: 'mechanical engineering', ce: 'civil engineering',
  eco: 'economics',
};
function enhance(raw) {
  return QUERY_MAP[raw.toLowerCase().trim()] || raw;
}

/* ── Academic publisher list (mirrors backend) ───────────────── */
const ACADEMIC_PUBS = [
  'pearson','mcgraw','wiley','springer','oxford','cambridge','elsevier',
  'cengage','routledge','academic press','mit press','taylor','harvard',
  'ieee','prentice','addison','bsc','laxmi','schand','arihant','khanna',
  'vk global','nageen','oswal','nootan','ncert','cbs','tata mcgraw',
];

/* ── Client-side book fetch (Google Books free tier, no key) ── */
async function fetchBooksDirectly(rawQ) {
  const q      = enhance(rawQ);
  const params = new URLSearchParams({
    q:           `${q} textbook`,
    maxResults:  '15',
    printType:   'books',
    langRestrict:'en',
    orderBy:     'relevance',
  });
  const res  = await fetch(`https://www.googleapis.com/books/v1/volumes?${params}`);
  if (!res.ok) throw new Error('Google Books API error');
  const json = await res.json();
  const raw  = json.items || [];

  const scored = raw.map(item => {
    const info  = item.volumeInfo || {};
    const cats  = (info.categories || []).join(' ').toLowerCase();
    const title = (info.title || '').toLowerCase();
    const pub   = (info.publisher || '').toLowerCase();

    let score = 0;
    if (info.imageLinks?.thumbnail)                        score += 3;
    if (info.description && info.description.length > 40)  score += 2;
    if (title.includes('textbook') || cats.includes('education')) score += 2;
    if (ACADEMIC_PUBS.some(p => pub.includes(p)))          score += 2;
    if ((info.pageCount || 0) >= 100)                      score += 1;
    if (info.authors?.length)                              score += 1;
    if ((info.title || '').length < 5)                     score -= 1;

    const link =
      info.previewLink?.replace('http://', 'https://') ||
      info.infoLink?.replace('http://', 'https://')    ||
      `https://books.google.com/books?id=${item.id}`;

    return {
      score,
      item: {
        id:          item.id,
        type:        'book',
        title:       info.title || 'Unknown Title',
        author:      (info.authors || []).join(', ') || 'Unknown Author',
        publisher:   info.publisher || '',
        thumbnail:   info.imageLinks?.thumbnail?.replace('http://', 'https://') || null,
        url:         link,
        previewLink: info.previewLink?.replace('http://', 'https://') || null,
        infoLink:    info.infoLink?.replace('http://', 'https://')    || null,
        snippet:     info.description?.slice(0, 200) || '',
        pages:       info.pageCount || null,
        published:   info.publishedDate || '',
        categories:  (info.categories || []).join(', '),
      },
    };
  });

  const top5 = scored.sort((a, b) => b.score - a.score).slice(0, 5).map(s => s.item);
  return { items: top5, total: raw.length, query: rawQ, exactFive: top5.length === 5, source: 'client' };
}

/* ══════════════════════════════════════════════════════════════
   FREE BOOKS — Open Library API (no key, no backend needed)
   Only returns books with an Internet Archive ID so they are
   genuinely readable online for free.
══════════════════════════════════════════════════════════════ */
export async function searchFreeBooks(rawQ) {
  const q = enhance(rawQ);

  // Open Library search — request fields that tell us if the book
  // is freely available on Internet Archive (ia field present)
  const params = new URLSearchParams({
    q:      `${q} textbook`,
    limit:  '20',
    fields: 'key,title,author_name,first_publish_year,cover_i,ia,number_of_pages_median,subject',
    lang:   'eng',
  });

  const res = await fetch(`https://openlibrary.org/search.json?${params}`);
  if (!res.ok) throw new Error('Open Library API error');
  const json = await res.json();

  // Keep only books that have an Internet Archive copy (freely readable)
  const readable = (json.docs || []).filter(d => d.ia && d.ia.length > 0).slice(0, 6);

  const items = readable.map(d => {
    const iaId      = Array.isArray(d.ia) ? d.ia[0] : d.ia;
    const coverId   = d.cover_i;
    return {
      id:        d.key,
      type:      'freeBook',
      title:     d.title || 'Unknown Title',
      author:    (d.author_name || []).slice(0, 2).join(', ') || 'Unknown Author',
      year:      d.first_publish_year || null,
      pages:     d.number_of_pages_median || null,
      subjects:  (d.subject || []).slice(0, 3).join(', '),
      // Free read link via Internet Archive
      readUrl:   `https://archive.org/details/${iaId}`,
      // Open Library detail page
      infoUrl:   `https://openlibrary.org${d.key}`,
      // Cover image from Open Library CDN
      thumbnail: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : null,
    };
  });

  return { items, query: rawQ };
}

/* ══════════════════════════════════════════════════════════════
   FREE PORTALS — curated list of free study resource websites
   Matched to the query using keyword groups.
══════════════════════════════════════════════════════════════ */
const PORTAL_DB = [
  {
    id: 'openstax', name: 'OpenStax', icon: '📘', color: '#2e9cf9',
    desc: 'Peer-reviewed, openly licensed textbooks — free to download or read online.',
    url: 'https://openstax.org/subjects',
    tags: ['math','mathematics','physics','chemistry','biology','economics','statistics',
           'algebra','calculus','astronomy','anatomy','sociology','psychology','history'],
  },
  {
    id: 'nptel', name: 'NPTEL', icon: '🎓', color: '#f97316',
    desc: 'Free video lectures + notes from IITs and IISc covering 2000+ courses.',
    url: 'https://nptel.ac.in/course.html',
    tags: ['engineering','physics','chemistry','mathematics','computer','electrical',
           'mechanical','civil','electronics','thermodynamics','mechanics','maths',
           'data structures','algorithms','signal','control','material'],
  },
  {
    id: 'mit', name: 'MIT OpenCourseWare', icon: '🏛', color: '#8b5cf6',
    desc: 'Free lecture notes, exams, and videos from real MIT courses.',
    url: 'https://ocw.mit.edu/search/',
    tags: ['math','physics','chemistry','biology','computer','engineering','economics',
           'architecture','management','science','calculus','linear algebra','mechanics'],
  },
  {
    id: 'khan', name: 'Khan Academy', icon: '🌿', color: '#10b981',
    desc: 'Free interactive exercises, videos, articles for every level.',
    url: 'https://www.khanacademy.org/search?search_again=1&q=',
    urlSuffix: true, // appends query
    tags: ['math','algebra','geometry','calculus','statistics','physics','chemistry',
           'biology','economics','computer','history','finance','gre','sat','mcat',
           'maths','science','medicine'],
  },
  {
    id: 'libretexts', name: 'LibreTexts', icon: '📚', color: '#06b6d4',
    desc: 'Open-access college textbooks across STEM, humanities, and social sciences.',
    url: 'https://libretexts.org/',
    tags: ['math','physics','chemistry','biology','engineering','geology','statistics',
           'medicine','social','humanities','mathematics','calculus'],
  },
  {
    id: 'archive', name: 'Internet Archive', icon: '🌐', color: '#f59e0b',
    desc: 'Millions of freely readable/downloadable books including old textbooks.',
    url: 'https://archive.org/search?query=',
    urlSuffix: true,
    tags: ['*'], // matches everything
  },
  {
    id: 'ncert', name: 'NCERT e-Books', icon: '🇮🇳', color: '#14d6b8',
    desc: 'Official NCERT textbooks for Classes 1–12, free PDF download.',
    url: 'https://ncert.nic.in/textbook.php',
    tags: ['ncert','class','cbse','maths','physics','chemistry','biology','science',
           'hindi','english','social','history','geography','civics','economics'],
  },
  {
    id: 'gutenberg', name: 'Project Gutenberg', icon: '📜', color: '#a78bfa',
    desc: 'Over 70,000 free eBooks — mostly pre-1928 classics and reference works.',
    url: 'https://www.gutenberg.org/ebooks/search/?query=',
    urlSuffix: true,
    tags: ['literature','history','philosophy','english','language','classic','novel',
           'economics','science','mathematics','open elective','humanities'],
  },
];

export function getPortalsForQuery(rawQ) {
  const q = rawQ.toLowerCase();
  const words = q.split(/\s+/);

  return PORTAL_DB.filter(p => {
    if (p.tags.includes('*')) return true; // always-match portals
    return p.tags.some(tag => words.some(w => w.includes(tag) || tag.includes(w)));
  });
}

/* ══════════════════════════════════════════════════════════════
   VIDEO SEARCH FALLBACK — Piped API (open-source YouTube proxy)
   No API key needed. Returns real YouTube data.
   Tries multiple public Piped instances for resilience.
══════════════════════════════════════════════════════════════ */
const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://piped-api.garudalinux.org',
  'https://api.piped.yt',
  'https://pipedapi.adminforge.de',
  'https://pipedapi.reallyaweso.me',
  'https://piped-api.privacy.com.de',
];

const INVIDIOUS_INSTANCES = [
  'https://invidious.snopyta.org',
  'https://vid.puffyan.us',
  'https://invidious.kavin.rocks',
  'https://inv.riverside.rocks',
  'https://invidious.flokinet.to',
];

async function fetchVideosViaPiped(rawQ) {
  const q = enhance(rawQ) + ' lecture tutorial';
  const params = new URLSearchParams({ q, filter: 'videos' });

  for (const base of PIPED_INSTANCES) {
    try {
      const res = await fetch(`${base}/search?${params}`, {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) continue;
      const json = await res.json();
      const items = (json.items || [])
        .filter(v => v.type === 'stream' && v.title && v.url)
        .slice(0, 8)
        .map(v => ({
          id:        v.url?.replace('/watch?v=', '') || v.videoId || '',
          type:      'video',
          title:     v.title,
          channel:   v.uploaderName || 'Unknown Channel',
          thumbnail: v.thumbnail || null,
          duration:  v.duration ? `${Math.floor(v.duration / 60)}:${String(v.duration % 60).padStart(2, '0')}` : null,
          url:       v.url ? `https://www.youtube.com${v.url}` : `https://www.youtube.com/watch?v=${v.videoId}`,
          views:     v.views ? `${(v.views / 1000).toFixed(0)}k` : null,
          source:    'piped',
        }));
      if (items.length > 0) return { items, query: rawQ, source: 'piped' };
    } catch (_e) { /* try next */ }
  }
  throw new Error('All Piped instances unavailable');
}

async function fetchVideosViaInvidious(rawQ) {
  const q = enhance(rawQ) + ' lecture tutorial';
  const params = new URLSearchParams({ q, type: 'video', sort_by: 'relevance' });

  for (const base of INVIDIOUS_INSTANCES) {
    try {
      const res = await fetch(`${base}/api/v1/search?${params}`, {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) continue;
      const json = await res.json();
      const items = (Array.isArray(json) ? json : [])
        .filter(v => v.type === 'video' && v.title && v.videoId)
        .slice(0, 8)
        .map(v => ({
          id:        v.videoId,
          type:      'video',
          title:     v.title,
          channel:   v.author || 'Unknown Channel',
          thumbnail: `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`,
          duration:  v.lengthSeconds ? `${Math.floor(v.lengthSeconds / 60)}:${String(v.lengthSeconds % 60).padStart(2, '0')}` : null,
          url:       `https://www.youtube.com/watch?v=${v.videoId}`,
          views:     v.viewCount ? `${(v.viewCount / 1000).toFixed(0)}k` : null,
          source:    'invidious',
        }));
      if (items.length > 0) return { items, query: rawQ, source: 'invidious' };
    } catch (_e) { /* try next */ }
  }
  throw new Error('All Invidious instances unavailable');
}



/* ── YouTube search URL fallback (last resort) ──────────────── */
function buildYouTubeSearchFallback(rawQ) {
  const q      = enhance(rawQ);
  const search = encodeURIComponent(`${q} lecture tutorial`);
  // Return 3 curated educational channel searches as "cards"
  return {
    source: 'search-links',
    items:  [],
    searchUrl: `https://www.youtube.com/results?search_query=${search}&sp=EgIQAQ%3D%3D`, // filter: long videos
    query: rawQ,
  };
}

/* ── Curated static videos shown when all live sources fail ──── */
function staticFallbackVideos(rawQ) {
  const q = rawQ.toLowerCase();
  const all = [
    { id: '8mAITcNt710', title: 'Mathematics for Machine Learning - Full Course', channel: 'freeCodeCamp', keywords: ['math','maths','mathematics','calculus','linear algebra'] },
    { id: 'OmJ-4B-mS-Y', title: 'Calculus - Full College Course', channel: 'freeCodeCamp', keywords: ['calculus','math','maths','mathematics','differentiation','integration'] },
    { id: 'VCB7zVoHq6Y', title: 'Physics - Full Course for Beginners', channel: 'freeCodeCamp', keywords: ['physics','mechanics','thermodynamics','waves','phy'] },
    { id: 'uzkc-qNVoOk', title: 'Chemistry - Periodic Table, Reactions & More', channel: 'Professor Dave Explains', keywords: ['chemistry','chem','organic','periodic','reaction'] },
    { id: 'QnFl8kdM9U8', title: 'Biology - The Science of Life (Full Course)', channel: 'Amoeba Sisters', keywords: ['biology','bio','cell','genetics','evolution','ecology'] },
    { id: 'kYB8IZa5AuE', title: 'Computer Science Full Course - CS50', channel: 'Harvard CS50', keywords: ['computer science','cs','programming','code','algorithm','data structure'] },
    { id: 'aircAruvnKk', title: 'But what IS a neural network? | Deep learning', channel: '3Blue1Brown', keywords: ['ai','artificial intelligence','machine learning','ml','deep learning','neural'] },
    { id: 'Tl5176Y84xc', title: 'SQL and Databases Full Course', channel: 'freeCodeCamp', keywords: ['database','dbms','sql','db','data'] },
    { id: 'LHBE0aQNqhM', title: 'Economics Full Course - Micro and Macro', channel: 'Jacob Clifford', keywords: ['economics','economy','micro','macro','finance','eco'] },
    { id: 'GqmQg-cszw4', title: 'Electrical Engineering Full Course', channel: 'freeCodeCamp', keywords: ['electrical','electronics','circuit','ee','engineering'] },
    { id: 'BZUQLAqbEJQ', title: 'Mechanical Engineering Full Overview', channel: 'Zach Star', keywords: ['mechanical','mechanics','engineering','me','thermodynamics'] },
    { id: 'QcBoc4LXHIY', title: 'Data Structures Easy to Advanced - Full Tutorial', channel: 'freeCodeCamp', keywords: ['data structures','ds','algorithm','computer','cs'] },
  ];

  const scored = all.map(v => ({
    score: v.keywords.reduce((s, kw) => s + (q.includes(kw) ? 2 : 0), 0),
    item: {
      id:        v.id,
      type:      'video',
      title:     v.title,
      channel:   v.channel,
      thumbnail: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
      url:       `https://www.youtube.com/watch?v=${v.id}`,
      source:    'static',
    },
  })).sort((a, b) => b.score - a.score);

  return { items: scored.slice(0, 6).map(s => s.item), query: rawQ, source: 'static' };
}

export const resourceService = {
  /**
   * Search YouTube for educational videos.
   * 1. Tries backend (YOUTUBE_API_KEY — best quality)
   * 2. Falls back to Piped API (no key, real YouTube data)
   * 3. Falls back to a YouTube search URL (guaranteed)
   * @param {string} query
   */
  async searchVideos(query) {
    // ── 1. Try backend ──────────────────────────────────────────
    try {
      const res = await api.get(`/resources/videos?q=${encodeURIComponent(query)}`);
      if (res.notConfigured) {
        console.info('[resourceService] YouTube API key not configured — trying Piped API');
      } else if (!res.success) {
        throw new Error(res.message || 'Video search failed');
      } else {
        return { ...res.data, source: 'backend' };
      }
    } catch (backendErr) {
      if (!backendErr.notConfigured) {
        console.info('[resourceService] Backend error — trying Piped API:', backendErr.message);
      }
    }

    // ── 2. Try Piped API ────────────────────────────────────────
    try {
      console.info('[resourceService] Fetching videos via Piped API');
      return await fetchVideosViaPiped(query);
    } catch (_e) { /* fall through */ }

    // ── 3. Try Invidious API ────────────────────────────────────
    try {
      console.info('[resourceService] Piped failed — trying Invidious API');
      return await fetchVideosViaInvidious(query);
    } catch (_e) { /* fall through */ }

    // ── 4. Static curated videos (always works) ─────────────────
    console.info('[resourceService] All live sources failed — using static fallback videos');
    return staticFallbackVideos(query);
  },


  /**
   * Search Google Books for textbooks/references.
   * Tries backend first (for better scoring + API key support).
   * Falls back to direct Google Books API call if backend is offline.
   * @param {string} query
   */
  async searchBooks(query) {
    try {
      const res = await api.get(`/resources/books?q=${encodeURIComponent(query)}`);
      if (res.notConfigured) throw Object.assign(new Error(res.message), { notConfigured: true });
      if (!res.success) throw new Error(res.message || 'Book search failed');
      return res.data;
    } catch (e) {
      // If it's a notConfigured error, re-throw (we still can't get API-key-enhanced results)
      // But for network errors (backend offline), fall back to direct client-side call
      if (e.notConfigured) throw e;
      console.info('[resourceService] Backend offline — fetching books directly from Google Books API');
      return await fetchBooksDirectly(query);
    }
  },

  /** Get all bookmarked resources for the current user. */
  async getSaved() {
    try {
      const res = await api.get('/resources/saved');
      return res.data || [];
    } catch {
      return []; // offline — local state handles saved resources
    }
  },

  /** Bookmark a resource (backend persistence). */
  async save(resource) {
    try {
      const res = await api.post('/resources/saved', resource);
      return res.data;
    } catch {
      return null; // local dispatch handles optimistic save
    }
  },

  /** Remove a saved resource by id. */
  async remove(id) {
    try {
      const res = await api.delete(`/resources/saved/${id}`);
      return res.data;
    } catch {
      return null;
    }
  },
};
