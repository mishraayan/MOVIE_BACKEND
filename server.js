// server.js — MULTI QUALITY + USER SELECTABLE (720p, 1080p, 4K)
const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const TMDB_KEY = "05e16907f66da7763d02b9ecb403f6f3";

const SOURCES = [
  (id) => `https://v2.vidsrc.me/embed/${id}/`,
  (id) => `https://vidsrc.to/embed/movie/${id}`,
  (id) => `https://vidsrc.xyz/embed/movie/${id}`,
  (id) => `https://embed.su/embed/movie/${id}`,
  (id) => `https://autoembed.cc/embed/movie/${id}`,
  (id) => `https://www.2embed.cc/embed/${id}`,
  (id) => `https://multiembed.mov/?video_id=${id}&tmdb=1`,
  (id) => `https://embed.smashy.stream/movie/${id}`
];

app.get('/search', async (req, res) => {
  try {
    const { q } = req.query;
    const url = `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(q)}`;
    const { data } = await axios.get(url);
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: "Search failed" });
  }
});

// NEW: /stream/:tmdb_id → returns all available qualities
app.get('/stream/:tmdb_id', async (req, res) => {
  const { tmdb_id } = req.params;
  const qualities = [];

  for (let i = 0; i < SOURCES.length; i++) {
    try {
      const url = SOURCES[i](tmdb_id);
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          'Referer': 'https://google.com'
        },
        timeout: 10000
      });

      const html = response.data;

      // Extract all .m3u8 links
      const m3u8Links = [...html.matchAll(/(https?:\/\/[^\s"'()]+\.m3u8[^\s"'()]*)/gi)]
        .map(m => m[1])
        .filter(link => link.includes('http'));

      // Extract from iframe too
      const iframeMatch = html.match(/iframe[^>]+src=["']([^"']+)["']/i);
      if (iframeMatch) m3u8Links.push(iframeMatch[1]);

      for (const link of m3u8Links) {
        const cleanLink = link.includes('http') ? link : 'https:' + link;

        // Auto detect quality from URL
        let quality = "Auto";
        if (cleanLink.includes('1080') || cleanLink.includes('fhd') || cleanLink.includes('1920')) quality = "1080p";
        else if (cleanLink.includes('4k') || cleanLink.includes('2160') || cleanLink.includes('uhd')) quality = "4K";
        else if (cleanLink.includes('720') || cleanLink.includes('hd')) quality = "720p";
        else if (cleanLink.includes('480') || cleanLink.includes('sd')) quality = "480p";

        // Avoid duplicates
        if (!qualities.find(q => q.url === cleanLink)) {
          qualities.push({
            quality: quality,
            url: cleanLink,
            source: `source_${i + 1}`
          });
        }
      }

      // If we have at least 2 qualities, we can stop early
      if (qualities.length >= 3) break;

    } catch (e) {
      continue;
    }
  }

  if (qualities.length === 0) {
    return res.json({ success: false, error: "No stream found yet" });
  }

  // Sort: 4K > 1080p > 720p > 480p > Auto
  const order = { "4K": 1, "1080p": 2, "720p": 3, "480p": 4, "Auto": 5 };
  qualities.sort((a, b) => order[a.quality] - order[b.quality]);

  res.json({
    success: true,
    movie_id: tmdb_id,
    qualities: qualities
  });
});

app.get('/', (req, res) => {
  res.send(`
    <h1>Saavnify Backend — MULTI QUALITY 2025</h1>
    <p>Pushpa 2 → <a href="/stream/857598">Test Pushpa 2 (Multiple Qualities)</a></p>
    <p>RRR → <a href="/stream/579974">Test RRR</a></p>
    <p>Animal → <a href="/stream/1047926">Test Animal</a></p>
  `);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`LIVE → http://localhost:${PORT}`));