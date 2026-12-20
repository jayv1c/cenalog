import { summarizeAvailability } from '../store/availability.js';
import { localDate } from '../store/dates.js';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG_POSTER = 'https://image.tmdb.org/t/p/w500';
const TMDB_IMG_BACKDROP = 'https://image.tmdb.org/t/p/w1280';
const TVMAZE_BASE = 'https://api.tvmaze.com';

const TMDB_KEY_STORAGE = 'cenalog_tmdb_key';

export function getSavedTmdbKey() {
  const envKey = import.meta.env?.VITE_TMDB_API_KEY;
  try {
    const local = localStorage.getItem(TMDB_KEY_STORAGE);
    if (local && local.trim()) return local.trim();
  } catch {
    // ignore storage errors
  }
  return envKey ? envKey.trim() : '';
}

export function saveTmdbKey(key) {
  try {
    if (key && key.trim()) {
      localStorage.setItem(TMDB_KEY_STORAGE, key.trim());
    } else {
      localStorage.removeItem(TMDB_KEY_STORAGE);
    }
  } catch {
    // ignore storage errors
  }
}

function buildTmdbRequest(path, key, extraParams = {}) {
  const isBearer = key.length > 40 && key.includes('.');
  const params = new URLSearchParams({
    language: 'pt-BR',
    ...extraParams,
  });
  if (!isBearer) {
    params.set('api_key', key);
  }
  const url = `${TMDB_BASE}${path}?${params.toString()}`;
  const headers = isBearer
    ? { Authorization: `Bearer ${key}`, accept: 'application/json' }
    : { accept: 'application/json' };
  return { url, headers };
}

function stripHtml(html) {
  if (!html) return '';
  return html.replace(/<[^>]+>/g, '').trim();
}

const TMDB_GENRE_MAP = {
  10759: 'Ação & Aventura',
  16: 'Animação',
  35: 'Comédia',
  80: 'Crime',
  99: 'Documentário',
  18: 'Drama',
  10751: 'Família',
  10762: 'Infantil',
  9648: 'Mistério',
  10765: 'Ficção & Fantasia',
  10768: 'Guerra & Política',
  37: 'Faroeste',
  28: 'Ação',
  12: 'Aventura',
  14: 'Fantasia',
  36: 'História',
  27: 'Terror',
  10402: 'Música',
  10749: 'Romance',
  878: 'Ficção Científica',
  53: 'Suspense',
  10752: 'Guerra',
};

function normalizeTmdbItem(raw, fallbackType) {
  const type = raw.media_type === 'movie' ? 'movie' : raw.media_type === 'tv' ? 'series' : fallbackType;
  const title = type === 'movie' ? raw.title || raw.original_title : raw.name || raw.original_name;
  const dateStr = type === 'movie' ? raw.release_date : raw.first_air_date;
  const year = dateStr ? Number(dateStr.slice(0, 4)) : null;
  const genreIds = raw.genre_ids || (raw.genres ? raw.genres.map((g) => g.id) : []);
  const genres = genreIds
    .map((id) => TMDB_GENRE_MAP[id] || (raw.genres?.find((g) => g.id === id)?.name ?? null))
    .filter(Boolean);

  return {
    id: `tmdb:${type}:${raw.id}`,
    source: 'tmdb',
    externalId: raw.id,
    type,
    title: title || 'Sem título',
    year,
    ...(type === 'series' ? seriesStatus(raw.status, raw.first_air_date, raw.last_air_date) : {}),
    genres: genres.length ? genres : ['Geral'],
    poster: raw.poster_path ? `${TMDB_IMG_POSTER}${raw.poster_path}` : null,
    backdrop: raw.backdrop_path ? `${TMDB_IMG_BACKDROP}${raw.backdrop_path}` : null,
    synopsis: raw.overview || 'Sinopse não disponível.',
    communityRating: raw.vote_average ? Number(raw.vote_average.toFixed(1)) : null,
    runtime: raw.runtime || (Array.isArray(raw.episode_run_time) && raw.episode_run_time[0]) || (type === 'movie' ? 120 : 45),
  };
}

export function normalizeTvmazeShow(show) {
  const year = show.premiered ? Number(show.premiered.slice(0, 4)) : null;
  return {
    id: `tvmaze:series:${show.id}`,
    source: 'tvmaze',
    externalId: show.id,
    type: 'series',
    title: show.name || 'Sem título',
    year,
    ...seriesStatus(show.status, show.premiered, show.ended),
    genres: show.genres?.length ? show.genres : ['Drama'],
    poster: show.image?.original || show.image?.medium || null,
    backdrop: show.image?.original || null,
    synopsis: stripHtml(show.summary) || 'Sinopse não disponível.',
    communityRating: show.rating?.average ? Number(show.rating.average.toFixed(1)) : null,
    runtime: show.averageRuntime || show.runtime || 45,
    status: show.status || '',
  };
}

function seriesStatus(status, start, end) {
  const normalized = String(status || '').toLowerCase();
  const ended = ['ended', 'canceled', 'cancelled'].includes(normalized);
  const active = ['running', 'returning series', 'in production', 'planned', 'pilot', 'in development', 'to be determined'].includes(normalized);
  const year = (date) => /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? Number(date.slice(0, 4)) : null;
  return { status: status || '', seriesEnded: ended ? true : active ? false : null,
    year: year(start), endYear: ended ? year(end) : null };
}

export async function fetchSeriesStatus(item, tmdbKey) {
  if (item.source === 'tmdb' && tmdbKey) {
    const { url, headers } = buildTmdbRequest(`/tv/${item.externalId}`, tmdbKey);
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error('Status indisponível');
    const raw = await res.json();
    return seriesStatus(raw.status, raw.first_air_date, raw.last_air_date);
  }
  if (item.source === 'tvmaze') {
    const res = await fetch(`${TVMAZE_BASE}/shows/${item.externalId}`, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error('Status indisponível');
    const raw = await res.json();
    return seriesStatus(raw.status, raw.premiered, raw.ended);
  }
  throw new Error('Status indisponível');
}

export async function fetchTheatricalMovies(tmdbKey, start, end, signal = AbortSignal.timeout(15000)) {
  if (!tmdbKey) return [];
  const { url, headers } = buildTmdbRequest('/discover/movie', tmdbKey, {
    region: 'BR', 'release_date.gte': start, 'release_date.lte': end,
    with_release_type: '3|2', sort_by: 'popularity.desc', include_adult: 'false',
  });
  const res = await fetch(url, { headers, signal });
  if (!res.ok) throw new Error('Não foi possível consultar os lançamentos de filmes.');
  const data = await res.json();
  return (data.results || []).filter((movie) => movie.release_date >= start && movie.release_date <= end)
    .map((movie) => ({ key: `movie-${movie.id}`, date: movie.release_date, label: 'Filme', item: normalizeTmdbItem(movie, 'movie') }));
}

export async function fetchTrendingCatalog(tmdbKey, typeFilter = 'all') {
  if (tmdbKey) {
    const endpoint =
      typeFilter === 'movie'
        ? '/trending/movie/week'
        : typeFilter === 'series'
          ? '/trending/tv/week'
          : '/trending/all/week';
    const { url, headers } = buildTmdbRequest(endpoint, tmdbKey);
    const res = await fetch(url, { headers });
    if (!res.ok) {
      throw new Error('Falha ao consultar TMDB. Verifique sua chave de API.');
    }
    const data = await res.json();
    const results = (data.results || [])
      .filter((r) => r.media_type !== 'person')
      .map((r) => normalizeTmdbItem(r, typeFilter === 'movie' ? 'movie' : 'series'));
    return { source: 'tmdb', items: results };
  }

  // Fallback: live TVmaze catalog (real posters + real episodes, no API key needed)
  const res = await fetch(`${TVMAZE_BASE}/shows?page=0`);
  if (!res.ok) {
    throw new Error('Não foi possível conectar ao catálogo online.');
  }
  const data = await res.json();
  const sorted = [...data]
    .filter((s) => s.image?.medium && s.rating?.average)
    .sort((a, b) => (b.rating?.average || 0) - (a.rating?.average || 0))
    .slice(0, 48)
    .map(normalizeTvmazeShow);

  return { source: 'tvmaze', items: sorted };
}

export async function searchOnlineCatalog(query, tmdbKey, typeFilter = 'all') {
  const q = query.trim();
  if (!q) return fetchTrendingCatalog(tmdbKey, typeFilter);

  if (tmdbKey) {
    const endpoint =
      typeFilter === 'movie'
        ? '/search/movie'
        : typeFilter === 'series'
          ? '/search/tv'
          : '/search/multi';
    const { url, headers } = buildTmdbRequest(endpoint, tmdbKey, { query: q, include_adult: 'false' });
    const res = await fetch(url, { headers });
    if (!res.ok) {
      throw new Error('Erro na busca do TMDB. Verifique sua chave.');
    }
    const data = await res.json();
    const items = (data.results || [])
      .filter((r) => r.media_type !== 'person')
      .map((r) => normalizeTmdbItem(r, typeFilter === 'movie' ? 'movie' : 'series'));
    return { source: 'tmdb', items };
  }

  const res = await fetch(`${TVMAZE_BASE}/search/shows?q=${encodeURIComponent(q)}`);
  if (!res.ok) {
    throw new Error('Erro ao buscar séries no TVmaze.');
  }
  const data = await res.json();
  const items = data.map((entry) => normalizeTvmazeShow(entry.show));
  return { source: 'tvmaze', items };
}

export async function fetchTitleDetails(item, tmdbKey) {
  if (item.source === 'tmdb' && tmdbKey) {
    if (item.type === 'movie') {
      const { url, headers } = buildTmdbRequest(`/movie/${item.externalId}`, tmdbKey);
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error('Erro ao carregar detalhes do filme.');
      const raw = await res.json();
      return {
        ...normalizeTmdbItem(raw, 'movie'),
        runtime: raw.runtime || item.runtime || 120,
        seasons: [],
      };
    }

    // TV Series: fetch base details + each regular season's episodes
    const { url, headers } = buildTmdbRequest(`/tv/${item.externalId}`, tmdbKey);
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error('Erro ao carregar detalhes da série.');
    const raw = await res.json();
    const base = normalizeTmdbItem(raw, 'series');
    const seasonMeta = (raw.seasons || []).filter((s) => s.season_number > 0);

    const seasons = await Promise.all(
      seasonMeta.slice(0, 20).map(async (s) => {
        try {
          const sReq = buildTmdbRequest(`/tv/${item.externalId}/season/${s.season_number}`, tmdbKey);
          const sRes = await fetch(sReq.url, { headers: sReq.headers });
          if (!sRes.ok) return null;
          const sData = await sRes.json();
          return {
            number: s.season_number,
            name: s.name || `Temporada ${s.season_number}`,
            episodes: (sData.episodes || []).map((ep) => ({
              number: ep.episode_number,
              title: ep.name || `Episódio ${ep.episode_number}`,
              runtime: ep.runtime || base.runtime || 45,
              airDate: ep.air_date || '',
              overview: ep.overview || '',
              still: ep.still_path ? `https://image.tmdb.org/t/p/w300${ep.still_path}` : null,
            })),
          };
        } catch {
          return null;
        }
      })
    );

    return {
      ...base,
      status: raw.status || '',
      seasons: seasons.filter(Boolean),
    };
  }

  // TVmaze show episodes
  const [res, status] = await Promise.all([
    fetch(`${TVMAZE_BASE}/shows/${item.externalId}/episodes`),
    fetchSeriesStatus(item, tmdbKey).catch(() => ({})),
  ]);
  if (!res.ok) throw new Error('Erro ao carregar episódios da série.');
  const episodes = await res.json();
  const map = new Map();
  episodes.forEach((ep) => {
    const sNum = ep.season || 1;
    if (!map.has(sNum)) {
      map.set(sNum, { number: sNum, name: `Temporada ${sNum}`, episodes: [] });
    }
    map.get(sNum).episodes.push({
      number: ep.number || map.get(sNum).episodes.length + 1,
      title: ep.name || `Episódio ${ep.number}`,
      runtime: ep.runtime || item.runtime || 45,
      airDate: ep.airdate || '',
      overview: stripHtml(ep.summary),
      still: ep.image?.medium || null,
    });
  });

  return {
    ...item,
    ...status,
    seasons: Array.from(map.values()).sort((a, b) => a.number - b.number),
  };
}

export async function fetchSeasonPremieres(item, tmdbKey) {
  let response;
  if (item.source === 'tmdb' && tmdbKey) {
    const { url, headers } = buildTmdbRequest(`/tv/${item.externalId}`, tmdbKey);
    response = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('Catálogo indisponível');
    const data = await response.json();
    return (data.seasons || []).filter((s) => s.season_number > 0 && s.air_date)
      .map((s) => ({ number: s.season_number, date: s.air_date }));
  }
  if (item.source !== 'tvmaze') return [];
  response = await fetch(`${TVMAZE_BASE}/shows/${item.externalId}/seasons`, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Catálogo indisponível');
  const data = await response.json();
  return data.filter((s) => s.number > 0 && s.premiereDate).map((s) => ({ number: s.number, date: s.premiereDate }));
}

async function tmdbJson(path, key, params = {}) {
  const { url, headers } = buildTmdbRequest(path, key, params);
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error('Não foi possível consultar plataformas.');
  return res.json();
}

export async function fetchProvidersList(key) {
  const results = await Promise.all(['movie', 'tv'].map((type) =>
    tmdbJson(`/watch/providers/${type}`, key, { watch_region: 'BR' })));
  return [...new Map(results.flatMap((r) => r.results || []).map((p) => [p.provider_id, p])).values()]
    .sort((a, b) => a.provider_name.localeCompare(b.provider_name));
}

export async function fetchTitleProviders(item, key) {
  const type = item.type === 'movie' ? 'movie' : 'tv';
  const data = await tmdbJson(`/${type}/${item.externalId}/watch/providers`, key);
  return new Set((data.results?.BR?.flatrate || []).map((p) => String(p.provider_id)));
}

export async function fetchRelatedTitles(item, key) {
  if (!key || item.source !== 'tmdb') return [];
  const type = item.type === 'movie' ? 'movie' : 'tv';
  const data = await tmdbJson(`/${type}/${item.externalId}/recommendations`, key);
  return (data.results || []).filter((r) => !r.adult)
    .map((r) => normalizeTmdbItem(r, item.type)).filter((r) => r.poster);
}


export async function fetchWatchAvailability(item, key) {
  if (!key) throw new Error('missing-key');
  let id = item.externalId;
  const type = item.type === 'movie' ? 'movie' : 'tv';
  if (item.source !== 'tmdb') {
    if (item.source !== 'tvmaze' || type !== 'tv') throw new Error('Título não identificado.');
    const data = await tmdbJson('/search/tv', key, { query: item.title, include_adult: 'false' });
    const normalize = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const matches = (data.results || []).filter((r) =>
      [r.name, r.original_name].some((name) => normalize(name) === normalize(item.title)) &&
      (!item.year || Number(r.first_air_date?.slice(0, 4)) === item.year));
    if (matches.length !== 1) throw new Error('Título não identificado.');
    id = matches[0].id;
  }
  const [watch, cinema] = await Promise.allSettled([
    tmdbJson(`/${type}/${id}/watch/providers`, key),
    type === 'movie' ? tmdbJson(`/movie/${id}/release_dates`, key) : Promise.resolve(null),
  ]);
  if (watch.status === 'rejected' && cinema.status === 'rejected') throw new Error('Disponibilidade indisponível.');
  const region = watch.status === 'fulfilled' ? watch.value.results?.BR : null;
  const releases = cinema.status === 'fulfilled' ? cinema.value?.results?.find((r) => r.iso_3166_1 === 'BR')?.release_dates : [];
  const now = new Date();
  const since = new Date(now);
  since.setDate(since.getDate() - 28);
  return { ...summarizeAvailability(region, releases, localDate(now), localDate(since)),
    streamingKnown: watch.status === 'fulfilled', cinemaKnown: cinema.status === 'fulfilled' };
}
