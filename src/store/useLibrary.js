import { useState, useCallback, useMemo } from 'react';
import { localDate, validDate } from './dates';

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
  let partialEp = null;
  let partialFraction = 0;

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
      if (!eRec.watched && eRec.progressMinutes > 0) {
        const duration = ep.runtime || entry?.meta?.runtime || 45;
        const minutes = Math.min(eRec.progressMinutes, duration);
        watchedMinutes += minutes;
        partialFraction += minutes / duration;
        if (!partialEp) partialEp = { season: s.number, episode: ep, minutes: eRec.progressMinutes };
      }
      if (typeof eRec.rating === 'number') {
        ratedSum += eRec.rating;
        ratedCount += 1;
      }
    });
  });

  const autoAvg = ratedCount > 0 ? Number((ratedSum / ratedCount).toFixed(2)) : null;
  const pct = totalEps > 0 ? Math.round(((watchedEps + partialFraction) / totalEps) * 100) : 0;
  const completed = totalEps > 0 && watchedEps === totalEps;
  const inProgress = (watchedEps > 0 || Boolean(partialEp)) && watchedEps < totalEps;

  return { totalEps, watchedEps, watchedMinutes, autoAvg, pct, completed, inProgress, nextEp: partialEp || nextEp };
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
      addedAt: localDate(),
      watchedAt: null,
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
          [item.id]: { ...entry, watched: !entry.watched, movieInProgress: false, movieProgressMinutes: 0, watchedAt: entry.watched ? null : localDate(), updatedAt: Date.now() },
        };
      });
    },
    [ensureEntry]
  );

  const setMovieProgress = useCallback((item, minutes, source) => {
    const runtime = Math.max(1, Number(item.runtime) || 120);
    const value = Math.max(0, Math.min(runtime, Math.round(Number(minutes) || 0)));
    setLibrary((prev) => {
      const entry = ensureEntry(prev, item);
      const watched = value >= runtime;
      return { ...prev, [item.id]: {
          ...entry, watched, movieInProgress: !watched, movieProgressMinutes: watched ? 0 : value,
          viewingSource: source === undefined ? entry.viewingSource || '' : String(source).trim().slice(0, 80),
        progressAt: watched ? null : localDate(),
        watchedAt: watched ? (entry.watchedAt || localDate()) : null, updatedAt: Date.now(),
      } };
    });
  }, [ensureEntry]);

  const clearMovieProgress = useCallback((id) => {
    setLibrary((prev) => !prev[id] ? prev : { ...prev, [id]: {
      ...prev[id], watched: false, movieInProgress: false, movieProgressMinutes: 0,
      watchedAt: null, progressAt: null, updatedAt: Date.now(),
    } });
  }, []);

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
            watched: item.type === 'movie' && rating !== null && !entry.movieInProgress ? true : entry.watched,
            watchedAt: item.type === 'movie' && rating !== null && !entry.watched && !entry.movieInProgress ? localDate() : entry.watchedAt,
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
                  [epNumber]: { ...eRec, watched: !eRec.watched, progressMinutes: 0, watchedAt: eRec.watched ? null : localDate() },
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

  const setEpisodeProgress = useCallback((item, seasonNumber, epNumber, minutes, runtime) => {
    const limit = Math.max(1, Number(runtime) || 45);
    const value = Math.max(0, Math.min(limit, Math.round(Number(minutes) || 0)));
    setLibrary((prev) => {
      const entry = ensureEntry(prev, item);
      const season = entry.seasonRecords?.[seasonNumber] || { episodes: {} };
      const episode = season.episodes?.[epNumber] || {};
      const watched = value >= limit;
      return { ...prev, [item.id]: { ...entry, updatedAt: Date.now(),
        seasonRecords: { ...entry.seasonRecords, [seasonNumber]: { ...season,
          episodes: { ...season.episodes, [epNumber]: { ...episode, watched,
            progressMinutes: watched ? 0 : value, progressAt: watched ? null : localDate(),
            watchedAt: watched ? (episode.watchedAt || localDate()) : null } },
        } },
      } };
    });
  }, [ensureEntry]);

  const toggleSeasonWatchedAll = useCallback(
    (item, seasonNumber, episodesMeta) => {
      setLibrary((prev) => {
        const entry = ensureEntry(prev, item);
        const sRec = entry.seasonRecords?.[seasonNumber] || { rating: null, episodes: {} };
        const allWatched = episodesMeta.every((ep) => sRec.episodes?.[ep.number]?.watched);
        const nextEpisodes = { ...(sRec.episodes || {}) };
        episodesMeta.forEach((ep) => {
          const cur = nextEpisodes[ep.number] || { watched: false, rating: null, comment: '' };
          nextEpisodes[ep.number] = {
            ...cur, watched: !allWatched, progressMinutes: 0,
            watchedAt: allWatched ? null : (cur.watched && cur.watchedAt ? cur.watchedAt : localDate()),
          };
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
                    progressMinutes: rating !== null ? 0 : eRec.progressMinutes || 0,
                    watchedAt: rating !== null && !eRec.watched ? localDate() : eRec.watchedAt,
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

  const setWatchedDate = useCallback((id, date, seasonNumber, episodeNumber) => {
    if (!validDate(date) || date > localDate()) return;
    setLibrary((prev) => {
      const entry = prev[id];
      if (!entry) return prev;
      if (entry.meta?.type === 'movie' && entry.watched) {
        return { ...prev, [id]: { ...entry, watchedAt: date, updatedAt: Date.now() } };
      }
      if (entry.meta?.type === 'movie' && entry.movieInProgress) {
        return { ...prev, [id]: { ...entry, progressAt: date, updatedAt: Date.now() } };
      }
      const season = entry.seasonRecords?.[seasonNumber];
      const episode = season?.episodes?.[episodeNumber];
      if (!episode?.watched && !(episode?.progressMinutes > 0)) return prev;
      return { ...prev, [id]: {
        ...entry, updatedAt: Date.now(),
        seasonRecords: { ...entry.seasonRecords, [seasonNumber]: {
          ...season, episodes: { ...season.episodes, [episodeNumber]: { ...episode, [episode.watched ? 'watchedAt' : 'progressAt']: date } },
        } },
      } };
    });
  }, []);

  const removeTitle = useCallback((id) => {
    setLibrary((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const removeEpisode = useCallback((id, seasonNumber, episodeNumber) => {
    setLibrary((prev) => {
      const entry = prev[id];
      const season = entry?.seasonRecords?.[seasonNumber];
      if (!season?.episodes?.[episodeNumber]) return prev;
      const episodes = { ...season.episodes };
      delete episodes[episodeNumber];
      return { ...prev, [id]: { ...entry, updatedAt: Date.now(),
        viewingSessions: (entry.viewingSessions || []).filter((s) => String(s.season) !== String(seasonNumber) || String(s.episode) !== String(episodeNumber)),
        seasonRecords: { ...entry.seasonRecords, [seasonNumber]: { ...season, episodes } },
      } };
    });
  }, []);

  const addViewingSession = useCallback((item, session) => {
    if (!validDate(session.date) || session.date > localDate()) return;
    setLibrary((prev) => {
      const entry = prev[item.id];
      if (!entry) return prev;
      const record = { ...session, id: crypto.randomUUID(), minutes: Math.max(1, Math.round(Number(session.minutes) || 1)) };
      return { ...prev, [item.id]: { ...entry, viewingSessions: [...(entry.viewingSessions || []), record], updatedAt: Date.now() } };
    });
  }, []);

  const setViewingSource = useCallback((id, source, seasonNumber, episodeNumber) => {
    const value = String(source || '').trim().slice(0, 80);
    setLibrary((prev) => {
      const entry = prev[id];
      if (!entry) return prev;
      if (seasonNumber == null) {
        return { ...prev, [id]: { ...entry, viewingSource: value, updatedAt: Date.now() } };
      }
      const season = entry.seasonRecords?.[seasonNumber];
      const episode = season?.episodes?.[episodeNumber];
      if (!episode) return prev;
      return { ...prev, [id]: { ...entry, updatedAt: Date.now(), seasonRecords: {
        ...entry.seasonRecords, [seasonNumber]: { ...season, episodes: {
          ...season.episodes, [episodeNumber]: { ...episode, viewingSource: value },
        } },
      } } };
    });
  }, []);

  const changeViewingSession = useCallback((id, sessionId, date) => {
    if (date && (!validDate(date) || date > localDate())) return;
    setLibrary((prev) => {
      const entry = prev[id];
      if (!entry) return prev;
      const sessions = (entry.viewingSessions || []).flatMap((s) => s.id !== sessionId ? [s] : date ? [{ ...s, date }] : []);
      return { ...prev, [id]: { ...entry, viewingSessions: sessions, updatedAt: Date.now() } };
    });
  }, []);

  const setReleaseAlerts = useCallback((item, enabled) => {
    setLibrary((prev) => {
      const entry = ensureEntry(prev, item);
      return { ...prev, [item.id]: { ...entry, watchlist: entry.watchlist || (!prev[item.id] && enabled),
        releaseAlerts: enabled, releaseCheckedAt: localDate(), updatedAt: Date.now() } };
    });
  }, [ensureEntry]);

  const saveReleaseCheck = useCallback((id, date, alerts, meta) => {
    setLibrary((prev) => {
      const entry = prev[id];
      if (!entry?.releaseAlerts) return prev;
      const existing = entry.releaseNotices || [];
      const keys = new Set([...(entry.releaseSeen || []), ...existing.map((a) => a.key)]);
      return { ...prev, [id]: { ...entry, meta: { ...entry.meta, ...meta }, releaseCheckedAt: date,
        releaseSeen: [...new Set([...keys, ...alerts.map((a) => a.key)])],
        releaseNotices: [...existing, ...alerts.filter((a) => !keys.has(a.key))], updatedAt: Date.now() } };
    });
  }, []);

  const clearReleaseNotice = useCallback((id, key) => {
    setLibrary((prev) => !prev[id] ? prev : { ...prev, [id]: { ...prev[id],
      releaseNotices: (prev[id].releaseNotices || []).filter((a) => a.key !== key), updatedAt: Date.now() } });
  }, []);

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
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
      Object.entries(parsed).some(([id, entry]) => !entry || typeof entry !== 'object' ||
        !entry.meta || entry.meta.id !== id || !['movie', 'series'].includes(entry.meta.type) ||
        typeof entry.meta.title !== 'string' ||
        (entry.viewingSessions != null && !Array.isArray(entry.viewingSessions)) ||
        (entry.meta.seasons != null && !Array.isArray(entry.meta.seasons)))) {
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
      const extraMinutes = (entry.viewingSessions || []).reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
      totalMinutes += extraMinutes;
      byGenre[primaryGenre] = (byGenre[primaryGenre] || 0) + extraMinutes;

      if (meta.type === 'movie') {
        if (entry.watched) {
          moviesWatched += 1;
          const mins = meta.runtime || 120;
          totalMinutes += mins;
          byGenre[primaryGenre] = (byGenre[primaryGenre] || 0) + mins;
        } else if (entry.movieInProgress) {
          const mins = Math.max(0, Number(entry.movieProgressMinutes) || 0);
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
    replaceLibrary: setLibrary,
    stats,
    syncTitleMeta,
    toggleWatchlist,
    toggleMovieWatched,
    setMovieProgress,
    clearMovieProgress,
    setMovieReview,
    setOverallRating,
    setSeasonRating,
    toggleEpisodeWatched,
    setEpisodeProgress,
    toggleSeasonWatchedAll,
    setEpisodeRating,
    setEpisodeComment,
    setWatchedDate,
    removeTitle,
    removeEpisode,
    addViewingSession,
    setViewingSource,
    changeViewingSession,
    setReleaseAlerts,
    saveReleaseCheck,
    clearReleaseNotice,
    exportBackup,
    importBackup,
  };
}

