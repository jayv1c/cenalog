import { fetchTheatricalMovies, fetchTrendingCatalog, normalizeTvmazeShow } from './catalog';
import { localDate, validDate } from '../store/dates';

let cached;
function offsetDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localDate(date);
}

async function fetchSeasonReleases(start, end) {
  const days = [];
  for (let offset = -7; offset <= 7; offset++) days.push(offsetDate(offset));
  const requests = days.map((date) => `https://api.tvmaze.com/schedule/web?date=${date}`);
  const broadcast = days.map((date) => `https://api.tvmaze.com/schedule?country=BR&date=${date}`);
  const results = [];
  // Keep requests within the provider's rate limits.
  const urls = [...requests, ...broadcast];
  let failures = 0;
  for (let i = 0; i < urls.length; i += 6) {
    const batch = await Promise.allSettled(urls.slice(i, i + 6).map(async (url) => {
      const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error('TVmaze indisponível');
      return response.json();
    }));
    batch.forEach((r) => r.status === 'fulfilled' ? results.push(...r.value) : failures++);
  }
  const seen = new Set();
  const seasons = [];
  results.forEach((episode) => {
    const show = episode.show || episode._embedded?.show;
    if (!show || ['Sports', 'News', 'Talk Show'].includes(show.type) || episode.number !== 1 ||
      !episode.season || episode.season < 2 || episode.season > 99 ||
      !validDate(episode.airdate) || episode.airdate < start || episode.airdate > end) return;
    const key = `series-${show.id}-${episode.season}`;
    if (seen.has(key)) return;
    seen.add(key);
    seasons.push({ key, date: episode.airdate, label: `Temporada ${episode.season}`,
      item: normalizeTvmazeShow(show), score: show.rating?.average || 0 });
  });
  return { items: seasons.sort((a, b) => b.score - a.score || b.date.localeCompare(a.date)).slice(0, 12),
    error: failures === urls.length };
}

export function fetchHomeDiscoveries(tmdbKey, force = false) {
  const today = offsetDate(0);
  const cacheKey = today + ':' + (tmdbKey || '');
  if (!force && cached?.key === cacheKey && Date.now() - cached.time < 10 * 60 * 1000) return cached.promise;
  const safe = (promise, fallback) => promise.catch(() => ({ ...fallback, error: true }));
  const movies = (start, end, label) => tmdbKey
    ? safe(fetchTheatricalMovies(tmdbKey, start, end).then((items) => ({
      items: items.slice(0, 12).map((item) => ({ ...item, label })), error: false,
    })), { items: [] })
    : Promise.resolve({ items: [], error: false });
  const promise = Promise.all([
    movies(offsetDate(-28), today, 'Estreia recente'),
    movies(offsetDate(1), offsetDate(21), 'Próxima estreia'),
    safe(fetchTrendingCatalog(tmdbKey, 'series').then(({ items }) => ({
      items: items.filter((item) => item.poster).slice(0, 12), error: false,
    })), { items: [] }),
    safe(fetchSeasonReleases(offsetDate(-7), offsetDate(7)), { items: [] }),
  ]).then(([cinema, upcoming, trending, seasons]) => ({ cinema, upcoming, trending, seasons, today }));
  cached = { key: cacheKey, time: Date.now(), promise };
  return promise;
}
