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
    genres: genres.length ? genres : ['Geral'],
    poster: raw.poster_path ? `${TMDB_IMG_POSTER}${raw.poster_path}` : null,
    backdrop: raw.backdrop_path ? `${TMDB_IMG_BACKDROP}${raw.backdrop_path}` : null,
    synopsis: raw.overview || 'Sinopse não disponível.',
    communityRating: raw.vote_average ? Number(raw.vote_average.toFixed(1)) : null,
    runtime: raw.runtime || (Array.isArray(raw.episode_run_time) && raw.episode_run_time[0]) || (type === 'movie' ? 120 : 45),
  };
}

function normalizeTvmazeShow(show) {
  const year = show.premiered ? Number(show.premiered.slice(0, 4)) : null;
  return {
    id: `tvmaze:series:${show.id}`,
    source: 'tvmaze',
    externalId: show.id,
    type: 'series',
    title: show.name || 'Sem título',
    year,
    genres: show.genres?.length ? show.genres : ['Drama'],
    poster: show.image?.original || show.image?.medium || null,
    backdrop: show.image?.original || null,
    synopsis: stripHtml(show.summary) || 'Sinopse não disponível.',
    communityRating: show.rating?.average ? Number(show.rating.average.toFixed(1)) : null,
    runtime: show.averageRuntime || show.runtime || 45,
    status: show.status || '',
  };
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
  const res = await fetch(`${TVMAZE_BASE}/shows/${item.externalId}/episodes`);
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
    seasons: Array.from(map.values()).sort((a, b) => a.number - b.number),
  };
}
