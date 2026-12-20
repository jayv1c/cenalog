import { fetchWeeklyMovies, normalizeTvmazeShow } from './catalog';
import { localDate, validDate } from '../store/dates';

let cached;
export function weekRange() {
  const start = new Date();
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 12);
  return [localDate(start), localDate(end)];
}

export function fetchWeeklyReleases(tmdbKey, force = false) {
  const [start, end] = weekRange();
  const cacheKey = start + ':' + (tmdbKey || '');
  if (!force && cached?.key === cacheKey && Date.now() - cached.time < 10 * 60 * 1000) return cached.promise;
  const dates = Array.from({ length: 7 }, (_, index) => {
    const d = new Date(start + 'T12:00:00');
    d.setDate(d.getDate() + index);
    return localDate(d);
  });
  const promise = (async () => {
    const requests = dates.flatMap((date) => [
      `https://api.tvmaze.com/schedule/web?date=${date}`,
      `https://api.tvmaze.com/schedule?country=US&date=${date}`,
    ]);
    const [schedules, movies] = await Promise.all([
      Promise.allSettled(requests.map(async (url) => {
        const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
        if (!res.ok) throw new Error('TVmaze indisponível');
        return res.json();
      })),
      tmdbKey ? fetchWeeklyMovies(tmdbKey, start, end).then(
        (items) => ({ items, error: false }),
        () => ({ items: [], error: true }),
      ) : Promise.resolve({ items: [], error: false }),
    ]);
    const releases = [];
    const seen = new Set();
    schedules.forEach((result) => {
      if (result.status !== 'fulfilled') return;
      result.value.forEach((episode) => {
        const show = episode.show || episode._embedded?.show;
        if (!show || ['Sports', 'News', 'Talk Show'].includes(show.type)
          || episode.number !== 1 || !episode.season || episode.season > 99 || !validDate(episode.airdate)
          || episode.airdate < start || episode.airdate > end) return;
        const key = `series-${show.id}-${episode.season}`;
        if (seen.has(key)) return;
        seen.add(key);
        releases.push({
          key, date: episode.airdate, label: episode.season === 1 ? 'Nova série' : `Temporada ${episode.season}`,
          item: normalizeTvmazeShow(show),
        });
      });
    });
    return {
      start, end,
      series: releases.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 10),
      movies: movies.items.slice(0, 8).sort((a, b) => a.date.localeCompare(b.date)),
      seriesError: schedules.every((r) => r.status === 'rejected'),
      movieError: movies.error,
    };
  })();
  cached = { key: cacheKey, time: Date.now(), promise };
  return promise;
}
