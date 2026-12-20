import { useState, useEffect, useCallback, useMemo } from 'react';

const LIBRARY_STORAGE_KEY = 'cenalog_library_v1';

function loadLibrary() {
  try {
    const raw = localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

export function getSeasonAvg(entry, seasonNumber, seasonsMeta) {
  const sMeta = seasonsMeta?.find((s) => s.number === seasonNumber);
  const sRec = entry?.seasonRecords?.[seasonNumber];
  if (!sMeta || !sRec?.episodes) return null;
  const ratings = Object.values(sRec.episodes)
    .map((e) => e.rating)
    .filter((r) => typeof r === 'number');
  if (!ratings.length) return null;
  return Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(2));
}

export function getSeriesProgress(entry) {
  const seasons = entry?.meta?.seasons || [];
  let totalEps = 0;
  let watchedEps = 0;
  let watchedMinutes = 0;
  let ratedSum = 0;
  let ratedCount = 0;
  let nextEp = null;

  seasons.forEach((s) => {
    const sRec = entry?.seasonRecords?.[s.number] || {};
    (s.episodes || []).forEach((ep) => {
      totalEps += 1;
      const eRec = sRec.episodes?.[ep.number] || {};
      if (eRec.watched) {
        watchedEps += 1;
        watchedMinutes += ep.runtime || entry?.meta?.runtime || 45;
      } else if (!nextEp) {
        nextEp = { season: s.number, episode: ep };
      }
      if (typeof eRec.rating === 'number') {
        ratedSum += eRec.rating;
        ratedCount += 1;
      }
    });
  });

  const autoAvg = ratedCount > 0 ? Number((ratedSum / ratedCount).toFixed(2)) : null;
  const pct = totalEps > 0 ? Math.round((watchedEps / totalEps) * 100) : 0;
  const completed = totalEps > 0 && watchedEps === totalEps;
  const inProgress = watchedEps > 0 && watchedEps < totalEps;

  return { totalEps, watchedEps, watchedMinutes, autoAvg, pct, completed, inProgress, nextEp };
}

export function getEffectiveRating(entry) {
  if (!entry) return null;
  if (entry.meta?.type === 'movie') {
    return typeof entry.overallRating === 'number' ? entry.overallRating : null;
  }
  if (typeof entry.overallRating === 'number') return entry.overallRating;
  const progress = getSeriesProgress(entry);
  if (progress.autoAvg !== null) return progress.autoAvg;

  const seasonScores = (entry.meta?.seasons || [])
    .map((s) => entry.seasonRecords?.[s.number]?.rating)
    .filter((r) => typeof r === 'number');
  if (seasonScores.length) {
    return Number((seasonScores.reduce((a, b) => a + b, 0) / seasonScores.length).toFixed(2));
  }
  return null;
}

export function useLibrary() {
  const [library, setLibrary] = useState(loadLibrary);

  useEffect(() => {
    try {
      localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(library));
    } catch {
      // ignore storage quota errors
    }
  }, [library]);

  const ensureEntry = useCallback((prev, item) => {
    const existing = prev[item.id];
    if (existing) {
      return {
        ...existing,
        meta: {
          ...existing.meta,
          ...item,
          seasons: item.seasons?.length ? item.seasons : existing.meta?.seasons || [],
        },
      };
    }
    return {
      meta: item,
      watchlist: false,
      watched: false,
      overallRating: null,
      review: '',
      seasonRecords: {},
      updatedAt: Date.now(),
    };
  }, []);

  const syncTitleMeta = useCallback(
    (item) => {
      setLibrary((prev) => {
        if (!prev[item.id] && !item.seasons?.length) return prev;
        if (!prev[item.id]) return prev;
        return {
          ...prev,
          [item.id]: ensureEntry(prev, item),
        };
      });
    },
    [ensureEntry]
  );

  const toggleWatchlist = useCallback(
    (item) => {
      setLibrary((prev) => {
        const entry = ensureEntry(prev, item);
        return {
          ...prev,
          [item.id]: { ...entry, watchlist: !entry.watchlist, updatedAt: Date.now() },
        };
      });
    },
    [ensureEntry]
  );

  const toggleMovieWatched = useCallback(
    (item) => {
      setLibrary((prev) => {
        const entry = ensureEntry(prev, item);
        return {
          ...prev,
          [item.id]: { ...entry, watched: !entry.watched, updatedAt: Date.now() },
        };
      });
    },
    [ensureEntry]
  );

  const setMovieReview = useCallback(
    (item, review) => {
      setLibrary((prev) => {
        const entry = ensureEntry(prev, item);
        return {
          ...prev,
          [item.id]: { ...entry, review, updatedAt: Date.now() },
        };
      });
    },
    [ensureEntry]
  );

  const setOverallRating = useCallback(
    (item, rating) => {
      setLibrary((prev) => {
        const entry = ensureEntry(prev, item);
        return {
          ...prev,
          [item.id]: {
            ...entry,
            overallRating: rating,
            watched: item.type === 'movie' && rating !== null ? true : entry.watched,
            updatedAt: Date.now(),
          },
        };
      });
    },
    [ensureEntry]
  );

  const setSeasonRating = useCallback(
    (item, seasonNumber, rating) => {
      setLibrary((prev) => {
        const entry = ensureEntry(prev, item);
        const sRec = entry.seasonRecords?.[seasonNumber] || { rating: null, episodes: {} };
        return {
          ...prev,
          [item.id]: {
            ...entry,
            seasonRecords: {
              ...entry.seasonRecords,
              [seasonNumber]: { ...sRec, rating },
            },
            updatedAt: Date.now(),
          },
        };
      });
    },
    [ensureEntry]
  );

  const toggleEpisodeWatched = useCallback(
    (item, seasonNumber, epNumber) => {
      setLibrary((prev) => {
        const entry = ensureEntry(prev, item);
        const sRec = entry.seasonRecords?.[seasonNumber] || { rating: null, episodes: {} };
        const eRec = sRec.episodes?.[epNumber] || { watched: false, rating: null, comment: '' };
        return {
          ...prev,
          [item.id]: {
            ...entry,
            seasonRecords: {
              ...entry.seasonRecords,
              [seasonNumber]: {
                ...sRec,
                episodes: {
                  ...sRec.episodes,
                  [epNumber]: { ...eRec, watched: !eRec.watched },
                },
              },
            },
            updatedAt: Date.now(),
          },
        };
      });
    },
    [ensureEntry]
  );

  const toggleSeasonWatchedAll = useCallback(
    (item, seasonNumber, episodesMeta) => {
      setLibrary((prev) => {
        const entry = ensureEntry(prev, item);
        const sRec = entry.seasonRecords?.[seasonNumber] || { rating: null, episodes: {} };
        const allWatched = episodesMeta.every((ep) => sRec.episodes?.[ep.number]?.watched);
        const nextEpisodes = { ...(sRec.episodes || {}) };
        episodesMeta.forEach((ep) => {
          const cur = nextEpisodes[ep.number] || { watched: false, rating: null, comment: '' };
          nextEpisodes[ep.number] = { ...cur, watched: !allWatched };
        });
        return {
          ...prev,
          [item.id]: {
            ...entry,
            seasonRecords: {
              ...entry.seasonRecords,
              [seasonNumber]: { ...sRec, episodes: nextEpisodes },
            },
            updatedAt: Date.now(),
          },
        };
      });
    },
    [ensureEntry]
  );

  const setEpisodeRating = useCallback(
    (item, seasonNumber, epNumber, rating) => {
      setLibrary((prev) => {
        const entry = ensureEntry(prev, item);
        const sRec = entry.seasonRecords?.[seasonNumber] || { rating: null, episodes: {} };
        const eRec = sRec.episodes?.[epNumber] || { watched: false, rating: null, comment: '' };
        return {
          ...prev,
          [item.id]: {
            ...entry,
            seasonRecords: {
              ...entry.seasonRecords,
              [seasonNumber]: {
                ...sRec,
                episodes: {
                  ...sRec.episodes,
                  [epNumber]: {
                    ...eRec,
                    rating,
                    watched: rating !== null ? true : eRec.watched,
                  },
                },
              },
            },
            updatedAt: Date.now(),
          },
        };
      });
    },
    [ensureEntry]
  );

  const setEpisodeComment = useCallback(
    (item, seasonNumber, epNumber, comment) => {
      setLibrary((prev) => {
        const entry = ensureEntry(prev, item);
        const sRec = entry.seasonRecords?.[seasonNumber] || { rating: null, episodes: {} };
        const eRec = sRec.episodes?.[epNumber] || { watched: false, rating: null, comment: '' };
        return {
          ...prev,
          [item.id]: {
            ...entry,
            seasonRecords: {
              ...entry.seasonRecords,
              [seasonNumber]: {
                ...sRec,
                episodes: {
                  ...sRec.episodes,
                  [epNumber]: { ...eRec, comment },
                },
              },
            },
            updatedAt: Date.now(),
          },
        };
      });
    },
    [ensureEntry]
  );

  const exportBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify(library, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cenalog-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [library]);

  const importBackup = useCallback((jsonText) => {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Arquivo de backup inválido.');
    }
    setLibrary(parsed);
  }, []);

  const stats = useMemo(() => {
    let totalMinutes = 0;
    let episodesWatched = 0;
    let moviesWatched = 0;
    let seriesWatching = 0;
    let seriesCompleted = 0;
    let ratingSum = 0;
    let ratingCount = 0;
    const byGenre = {};

    Object.values(library).forEach((entry) => {
      const meta = entry.meta;
      if (!meta) return;
      const primaryGenre = meta.genres?.[0] || 'Geral';

      if (meta.type === 'movie') {
        if (entry.watched) {
          moviesWatched += 1;
          const mins = meta.runtime || 120;
          totalMinutes += mins;
          byGenre[primaryGenre] = (byGenre[primaryGenre] || 0) + mins;
        }
        if (typeof entry.overallRating === 'number') {
          ratingSum += entry.overallRating;
          ratingCount += 1;
        }
      } else {
        const prog = getSeriesProgress(entry);
        episodesWatched += prog.watchedEps;
        totalMinutes += prog.watchedMinutes;
        if (prog.watchedMinutes > 0) {
          byGenre[primaryGenre] = (byGenre[primaryGenre] || 0) + prog.watchedMinutes;
        }
        if (prog.completed) seriesCompleted += 1;
        if (prog.inProgress) seriesWatching += 1;
        const eff = getEffectiveRating(entry);
        if (eff !== null) {
          ratingSum += eff;
          ratingCount += 1;
        }
      }
    });

    const days = Math.floor(totalMinutes / (60 * 24));
    const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
    const mins = totalMinutes % 60;
    const avgRating = ratingCount > 0 ? (ratingSum / ratingCount).toFixed(2) : '—';

    return {
      totalMinutes,
      days,
      hours,
      mins,
      episodesWatched,
      moviesWatched,
      seriesWatching,
      seriesCompleted,
      avgRating,
      byGenre,
    };
  }, [library]);

  return {
    library,
    stats,
    syncTitleMeta,
    toggleWatchlist,
    toggleMovieWatched,
    setMovieReview,
    setOverallRating,
    setSeasonRating,
    toggleEpisodeWatched,
    toggleSeasonWatchedAll,
    setEpisodeRating,
    setEpisodeComment,
    exportBackup,
    importBackup,
  };
}
