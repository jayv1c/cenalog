import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Search,
  Star,
  Tv,
  Film,
  Trophy,
  BarChart3,
  Bookmark,
  Compass,
  Settings,
  Check,
  LogIn,
  LogOut,
  Play,
  DatabaseBackup,
  CalendarDays,
  List,
  Trash2,
} from 'lucide-react';
import {
  getSavedTmdbKey,
  saveTmdbKey,
  searchOnlineCatalog,
  fetchTitleDetails,
  fetchSeriesStatus,
} from './api/catalog';
import {
  useLibrary,
  getSeriesProgress,
  getEffectiveRating,
  getSeasonAvg,
} from './store/useLibrary';
import TitleDetailModal from './components/TitleDetailModal';
import RatingModal from './components/RatingModal';
import SettingsModal from './components/SettingsModal';
import { useCloudSync } from './store/useCloudSync';
import DiaryCalendar from './components/DiaryCalendar';
import WeeklyReleases from './components/WeeklyReleases';
import ForYou from './components/ForYou';
import ContinueWatching from './components/ContinueWatching';
import DeleteConfirm from './components/DeleteConfirm';
import CatalogFilters from './components/CatalogFilters';
import { useCatalogFilters } from './store/useCatalogFilters';
import { useReleaseAlerts } from './store/useReleaseAlerts';
import { viewingSourceStats } from './store/viewingStats';
import brandMark from './assets/cenalog-mark.svg';

function mediaSummary(library, type) {
  const entries = Object.values(library).filter((entry) => entry.meta?.type === type);
  const genres = {};
  let minutes = 0;
  let watched = 0;
  let completed = 0;
  let watching = 0;
  let episodes = 0;
  const ratings = [];
  entries.forEach((entry) => {
    const rating = getEffectiveRating(entry);
    if (rating !== null) ratings.push(rating);
    const progress = type === 'series' ? getSeriesProgress(entry) : null;
    const time = (progress ? progress.watchedMinutes : entry.watched ? entry.meta.runtime || 120 : entry.movieInProgress ? entry.movieProgressMinutes || 0 : 0)
      + (entry.viewingSessions || []).reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
    minutes += time;
    if (type === 'movie' && entry.watched) watched++;
    if (progress) {
      episodes += progress.watchedEps;
      if (progress.completed) completed++;
      if (progress.inProgress) watching++;
    }
    if (time) {
      const genre = entry.meta.genres?.[0] || 'Geral';
      genres[genre] = (genres[genre] || 0) + time;
    }
  });
  return {
    count: entries.length, minutes, watched, completed, watching, episodes,
    average: ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : '—',
    genres: Object.entries(genres).sort((a, b) => b[1] - a[1]),
  };
}

function MediaStats({ type, summary, sources }) {
  const isMovie = type === 'movie';
  const hours = Math.floor(summary.minutes / 60);
  const rows = [
    ['Tempo assistido', `${hours}h ${summary.minutes % 60}min`],
    ...(isMovie ? [['Filmes assistidos', summary.watched]] : [
      ['Episódios vistos', summary.episodes],
      ['Séries em andamento', summary.watching],
      ['Séries concluídas', summary.completed],
    ]),
    ['Nota média dos títulos avaliados', summary.average],
  ];
  return <section className="panel-card media-stats">
    <div className="stats-title">{isMovie ? <Film size={20} /> : <Tv size={20} />}<h3>{isMovie ? 'Filmes' : 'Séries'}</h3></div>
    {rows.map(([label, value]) => <div className="stat-row" key={label}>
      <span>{label}</span><strong className="tabular">{value}</strong>
    </div>)}
    <h4>Tempo por gênero</h4>
    {summary.genres.length ? summary.genres.map(([genre, mins]) => <div key={genre} className="genre-bar-item">
      <div className="genre-bar-head"><span>{genre}</span><span>{mins} min</span></div>
      <div className="genre-bar-track"><div className="genre-bar-fill" style={{ width: `${mins / summary.minutes * 100}%` }} /></div>
    </div>) : <p className="muted">Ainda não há tempo assistido registrado.</p>}
    <h4>Top 5 meios de assistir</h4>
    <p className="muted source-caption">Por número de registros, incluindo sessões extras.</p>
    {sources.top.length ? <ol className="source-ranking">{sources.top.map(({ label, count }, index) =>
      <li key={label}>
        <div className="source-rank-line"><span className="source-rank-position">{index + 1}º</span>
          <span className="source-rank-name">{label}</span><strong>{count}</strong></div>
        <div className="genre-bar-track"><div className="genre-bar-fill" style={{ width: `${count / sources.top[0].count * 100}%` }} /></div>
      </li>)}</ol> : <p className="muted">Nenhum meio de assistir informado ainda.</p>}
    {sources.unreported > 0 && <p className="muted source-caption">{sources.unreported} registro(s) sem meio informado.</p>}
  </section>;
}

export default function App() {
  const [tmdbKey, setTmdbKey] = useState(getSavedTmdbKey);
  const [tab, setTab] = useState('home');
  const [mediaFilter, setMediaFilter] = useState('all');

  const [catalogItems, setCatalogItems] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [listFilter, setListFilter] = useState('all');
  const [diaryView, setDiaryView] = useState('calendar');
  const [rankingMode, setRankingMode] = useState('overall'); // overall | season | episode

  const [activeItem, setActiveItem] = useState(null);
  const detailRequest = useRef(0);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [errorDetails, setErrorDetails] = useState('');

  const [ratingTarget, setRatingTarget] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef(null);
  const gearRef = useRef(null);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const closeOutside = (event) => {
      if (!accountMenuRef.current?.contains(event.target)) setAccountMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
        gearRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [accountMenuOpen]);

  const {
    library,
    replaceLibrary,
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
  } = useLibrary();
  const cloud = useCloudSync(library, replaceLibrary);
  const catalogFilters = useCatalogFilters(catalogItems, tmdbKey, tab === 'catalog');
  useReleaseAlerts(library, tmdbKey, saveReleaseCheck, ['ready', 'saving', 'guest', 'offline', 'sync-error'].includes(cloud.status));
  const notices = Object.values(library).flatMap((entry) => (entry.releaseNotices || []).map((notice) => ({ ...notice, meta: entry.meta })));

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2300);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const navigate = (destination) => {
    setSearchQuery('');
    setCatalogItems([]);
    setCatalogError('');
    setMediaFilter('all');
    setTab(destination);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Search only after the user types a query.
  useEffect(() => {
    if (tab !== 'catalog' || !searchQuery.trim()) {
      setCatalogItems([]);
      setCatalogError('');
      setLoadingCatalog(false);
      return;
    }
    let cancelled = false;
    const delay = 380;
    setCatalogItems([]);
    setLoadingCatalog(true);
    const timer = setTimeout(async () => {
      setLoadingCatalog(true);
      setCatalogError('');
      try {
        const res = await searchOnlineCatalog(searchQuery, tmdbKey, 'all');
        if (!cancelled) {
          setCatalogItems(res.items);
        }
      } catch (err) {
        if (!cancelled) {
          setCatalogError(err.message || 'Erro ao carregar catálogo online.');
        }
      } finally {
        if (!cancelled) setLoadingCatalog(false);
      }
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, tmdbKey, tab]);

  const handleOpenTitle = async (item) => {
    const request = ++detailRequest.current;
    setLoadingDetails(false);
    const existing = library[item.id];
    const baseItem = existing?.meta ? { ...existing.meta, ...item,
      seriesEnded: item.seriesEnded ?? existing.meta.seriesEnded,
      endYear: item.endYear ?? existing.meta.endYear,
      seasons: existing.meta.seasons || [] } : item;
    setActiveItem(baseItem);
    setErrorDetails('');

    // Keep the saved episodes while refreshing the series status.
    if (baseItem.type === 'series' && baseItem.seasons?.length) {
      fetchSeriesStatus(baseItem, tmdbKey).then((status) => {
        if (request !== detailRequest.current) return;
        const updated = { ...baseItem, ...status };
        setActiveItem(updated);
        syncTitleMeta(updated);
      }).catch(() => {});
      return;
    }

    setLoadingDetails(true);
    try {
      const detailed = await fetchTitleDetails(item, tmdbKey);
      if (request !== detailRequest.current) return;
      setActiveItem(detailed);
      syncTitleMeta(detailed);
    } catch (err) {
      if (request === detailRequest.current) setErrorDetails(err.message || 'Não foi possível carregar os episódios.');
    } finally {
      if (request === detailRequest.current) setLoadingDetails(false);
    }
  };

  const closeTitle = useCallback(() => {
    detailRequest.current += 1;
    setActiveItem(null);
    setLoadingDetails(false);
  }, []);

  const handleSaveTmdbKey = (key) => {
    saveTmdbKey(key);
    setTmdbKey(key);
    showToast(key ? 'TMDB conectado! Filmes e séries em português ativados.' : 'Usando TVmaze (séries online sem chave).');
  };

  const handleSaveRating = (value) => {
    if (!ratingTarget) return;
    const { scope, item, seasonNumber, epNumber } = ratingTarget;
    if (scope === 'overall') setOverallRating(item, value);
    else if (scope === 'season') setSeasonRating(item, seasonNumber, value);
    else if (scope === 'episode') setEpisodeRating(item, seasonNumber, epNumber, value);
    setRatingTarget(null);
    showToast(`Nota ${Number(value).toFixed(1)} / 10 salva!`);
  };

  const handleClearRating = () => {
    if (!ratingTarget) return;
    const { scope, item, seasonNumber, epNumber } = ratingTarget;
    if (scope === 'overall') setOverallRating(item, null);
    else if (scope === 'season') setSeasonRating(item, seasonNumber, null);
    else if (scope === 'episode') setEpisodeRating(item, seasonNumber, epNumber, null);
    setRatingTarget(null);
    showToast('Nota removida.');
  };

  // My List entries
  const listEntries = useMemo(() => {
    return Object.values(library)
      .filter((entry) => {
        const meta = entry.meta;
        if (!meta) return false;
        if (mediaFilter !== 'all' && meta.type !== mediaFilter) return false;
        if (meta.type === 'movie') {
          if (listFilter === 'watching') return Boolean(entry.movieInProgress);
          if (listFilter === 'watchlist') return entry.watchlist && !entry.watched;
          if (listFilter === 'completed') return entry.watched;
          return entry.watched || entry.movieInProgress || entry.watchlist || typeof entry.overallRating === 'number';
        }
        const prog = getSeriesProgress(entry);
        if (listFilter === 'watching') return prog.inProgress;
        if (listFilter === 'watchlist') return entry.watchlist && !prog.inProgress && !prog.completed;
        if (listFilter === 'completed') return prog.completed;
        return prog.watchedEps > 0 || prog.inProgress || entry.watchlist || typeof entry.overallRating === 'number';
      })
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }, [library, listFilter, mediaFilter]);

  // Rankings rows (0-10)
  const rankingRows = useMemo(() => {
    const entries = Object.values(library).filter((entry) => mediaFilter === 'all' || entry.meta?.type === mediaFilter);
    if (rankingMode === 'overall') {
      return entries
        .map((entry) => {
          const rating = getEffectiveRating(entry);
          if (rating === null) return null;
          return {
            key: entry.meta.id,
            meta: entry.meta,
            title: entry.meta.title,
            subtitle:
              entry.meta.type === 'movie'
                ? `Filme • ${entry.meta.year || ''}`
                : `Série • ${entry.meta.seasons?.length || 0} temp.`,
            tag: entry.meta.type === 'movie' ? 'Filme' : typeof entry.overallRating === 'number' ? 'Nota geral' : 'Média eps',
            rating,
          };
        })
        .filter(Boolean)
        .sort((a, b) => b.rating - a.rating);
    }

    if (rankingMode === 'season') {
      const rows = [];
      entries
        .filter((e) => e.meta?.type === 'series')
        .forEach((entry) => {
          (entry.meta.seasons || []).forEach((s) => {
            const manual = entry.seasonRecords?.[s.number]?.rating;
            const avg = getSeasonAvg(entry, s.number, entry.meta.seasons);
            const rating = typeof manual === 'number' ? manual : avg;
            if (rating !== null) {
              rows.push({
                key: `${entry.meta.id}-s${s.number}`,
                meta: entry.meta,
                title: `${entry.meta.title} — Temporada ${s.number}`,
                subtitle: `${s.episodes?.length || 0} episódios`,
                tag: typeof manual === 'number' ? 'Nota temp.' : 'Média eps',
                rating,
              });
            }
          });
        });
      return rows.sort((a, b) => b.rating - a.rating);
    }

    // episode mode
    const rows = [];
    entries
      .filter((e) => e.meta?.type === 'series')
      .forEach((entry) => {
        (entry.meta.seasons || []).forEach((s) => {
          const sRec = entry.seasonRecords?.[s.number];
          (s.episodes || []).forEach((ep) => {
            const rating = sRec?.episodes?.[ep.number]?.rating;
            if (typeof rating === 'number') {
              rows.push({
                key: `${entry.meta.id}-s${s.number}e${ep.number}`,
                meta: entry.meta,
                title: ep.title,
                subtitle: `${entry.meta.title} • T${s.number}E${ep.number}`,
                tag: `${ep.runtime || entry.meta.runtime || 45} min`,
                rating,
              });
            }
          });
        });
      });
    return rows.sort((a, b) => b.rating - a.rating);
  }, [library, rankingMode, mediaFilter]);

  const summaries = useMemo(() => ({
    movie: mediaSummary(library, 'movie'),
    series: mediaSummary(library, 'series'),
  }), [library]);
  const sourceStats = useMemo(() => ({
    movie: viewingSourceStats(library, 'movie'),
    series: viewingSourceStats(library, 'series'),
  }), [library]);

  if (cloud.status === "starting" || cloud.status === "loading" || cloud.status === "load-error") {
    return <div className="startup-screen">
      <img className="brand-logo" src={brandMark} alt="" />
      <h1>CenaLog</h1>
      <p>{cloud.message || "Preparando seu diário…"}</p>
      {cloud.status === "load-error" && <button className="btn btn-primary" onClick={cloud.retry}>Tentar novamente</button>}
    </div>;
  }

  return (
    <div className="app-shell">
      {/* Header */}
      <header className="app-header">
        <button type="button" className="brand brand-home" onClick={() => navigate('home')} aria-label="CenaLog, ir ao início">
          <img className="brand-logo" src={brandMark} alt="" />
          <div>
            <h1 className="brand-title">CenaLog</h1>
            <p className="brand-subtitle">Diário de séries e filmes</p>
          </div>
        </button>

        <div className="account-menu" ref={accountMenuRef}>
          <button type="button" className="gear-button" ref={gearRef}
            aria-label="Abrir configurações e conta" aria-expanded={accountMenuOpen}
            aria-controls="account-options" onClick={() => setAccountMenuOpen((open) => !open)}>
            <Settings size={21} />
          </button>
          {accountMenuOpen && <div className="account-popover" id="account-options">
            <div className="popover-heading">Configurações</div>
            <button type="button" onClick={() => {
              setAccountMenuOpen(false);
              if (cloud.user) cloud.logout(); else cloud.login();
            }} disabled={cloud.status === 'saving' || cloud.status === 'loading'}>
              {cloud.user ? <LogOut size={17} /> : <LogIn size={17} />}
              {cloud.user ? 'Sair da conta' : 'Entrar com Google'}
            </button>
            <button type="button" onClick={() => {
              setAccountMenuOpen(false);
              setSettingsOpen(true);
            }}>
              <DatabaseBackup size={17} /> API e backup
            </button>
          </div>}
        </div>
      </header>

      {cloud.message && (
        <div className="cloud-message" role="status">
          <span>{cloud.message}</span>
          <button className="btn" onClick={cloud.retry}>Tentar novamente</button>
        </div>
      )}

      <nav className="main-menu" aria-label="Menu principal">
        {[
          { label: 'Início', icon: Compass, destination: 'home' },
          { label: 'Pesquisar', icon: Search, destination: 'catalog' },
          { label: 'Meu diário', icon: Bookmark, destination: 'list' },
          { label: 'Rankings', icon: Trophy, destination: 'rankings' },
          { label: 'Estatísticas', icon: BarChart3, destination: 'stats' },
        ].map(({ label, icon: Icon, destination }) => {
          const active = tab === destination;
          return <button type="button" key={label} className={`menu-link ${active ? 'selected' : ''}`}
            aria-label={label} aria-current={active ? 'page' : undefined} onClick={() => navigate(destination)}>
            <Icon size={19} /> <span className="menu-full">{label}</span>
            <span className="menu-short" aria-hidden="true">{label === 'Meu diário' ? 'Diário' : label === 'Estatísticas' ? 'Estat.' : label}</span>
          </button>;
        })}
      </nav>

      {tab === 'home' && <div className="home-content">
        {notices.length > 0 && <section className="panel-card release-notices">
          <h2>Novidades das suas séries</h2>
          {notices.map((notice) => <div className="stat-row" key={notice.key}>
            <button type="button" className="list-title-btn" onClick={() => handleOpenTitle(notice.meta)}>{notice.meta.title} · Temporada {notice.season} chegou</button>
            <button type="button" className="btn" onClick={() => clearReleaseNotice(notice.meta.id, notice.key)}>Dispensar</button>
          </div>)}
        </section>}
        <ContinueWatching library={library} onOpen={handleOpenTitle}
          onEpisode={(meta, season, number) => {
            toggleEpisodeWatched(meta, season, number);
            showToast('Episódio marcado como visto!');
          }} />
        <ForYou library={library} tmdbKey={tmdbKey} onOpen={handleOpenTitle} onSettings={() => setSettingsOpen(true)} />
        <WeeklyReleases tmdbKey={tmdbKey} onOpen={handleOpenTitle} onSettings={() => setSettingsOpen(true)} />
      </div>}
      {tab === 'catalog' && <div className="section-heading">
        <div><div className="section-kicker"><Play size={13} /> PESQUISAR</div><h2>Filmes e séries</h2></div>
      </div>}

      {/* Main Content */}
      <main>
        {(tab === 'list' || tab === 'rankings') && <div className="media-filter" aria-label="Filtrar por categoria">
          {[['all', 'Todos'], ['movie', 'Filmes'], ['series', 'Séries']].map(([value, label]) =>
            <button type="button" key={value} className={`pill-btn ${mediaFilter === value ? 'active' : ''}`}
              aria-pressed={mediaFilter === value} onClick={() => setMediaFilter(value)}>{label}</button>
          )}
        </div>}
        {tab === 'catalog' && (
          <div>
            {!tmdbKey && (
              <div className="banner-hint">
                <span>
                  Para incluir filmes na pesquisa, conecte o <strong>TMDB</strong>.
                </span>
                <button type="button" className="btn btn-primary" onClick={() => setSettingsOpen(true)}>
                  Conectar TMDB
                </button>
              </div>
            )}

            <div className="toolbar">
              <div className="search-box">
                <Search size={16} />
                <input
                  type="search"
                  className="input"
                  aria-label="Pesquisar filmes e séries"
                  placeholder="Digite o nome de um filme ou série..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

            </div>

            <CatalogFilters filters={catalogFilters} hasKey={Boolean(tmdbKey)} />

            {!searchQuery.trim() ? (
              <div className="search-empty"><Search size={25} /><p>Digite um nome para começar a pesquisa.</p></div>
            ) : loadingCatalog ? (
              <div className="empty-box">Pesquisando títulos...</div>
            ) : catalogError ? (
              <div className="error-box">{catalogError}</div>
            ) : catalogFilters.busy ? (
              <div className="empty-box">Verificando plataformas...</div>
            ) : catalogFilters.filtered.length === 0 ? (
              <div className="empty-box">Nenhum título encontrado para essa busca.</div>
            ) : (
              <div className="poster-grid">
                {catalogFilters.filtered.map((item) => {
                  const entry = library[item.id];
                  const userRating = getEffectiveRating(entry);
                  const prog = entry && item.type === 'series' ? getSeriesProgress(entry) : null;
                  const displayRating = userRating ?? item.communityRating;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="poster-card"
                      onClick={() => handleOpenTitle(item)}
                    >
                      <div className="poster-media">
                        {item.poster ? (
                          <img src={item.poster} alt={item.title} loading="lazy" />
                        ) : (
                          <div className="poster-fallback">{item.title}</div>
                        )}
                        <span className="poster-badge">{item.type === 'movie' ? 'Filme' : 'Série'}</span>
                        {displayRating !== null && displayRating !== undefined && (
                          <span className="poster-rating-badge tabular">
                            <Star size={11} fill="currentColor" /> {displayRating.toFixed(1)}
                          </span>
                        )}
                      </div>

                      <div className="poster-body">
                        <div className="poster-title">{item.title}</div>
                        <div className="poster-meta">
                          <span>{item.year || '—'}</span>
                          <span>
                            {prog && prog.totalEps > 0
                              ? `${prog.watchedEps}/${prog.totalEps} ep`
                              : entry?.watched
                                ? 'Visto'
                                : item.genres?.[0] || ''}
                          </span>
                        </div>
                        {prog && prog.totalEps > 0 && (
                          <div className="progress-track">
                            <div className="progress-fill" style={{ width: `${prog.pct}%` }} />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'list' && (
          <div>
            <div className="diary-view-switch">
              <button type="button" className={`pill-btn ${diaryView === 'calendar' ? 'active' : ''}`}
                aria-pressed={diaryView === 'calendar'} onClick={() => setDiaryView('calendar')}><CalendarDays size={16} /> Calendário</button>
              <button type="button" className={`pill-btn ${diaryView === 'list' ? 'active' : ''}`}
                aria-pressed={diaryView === 'list'} onClick={() => setDiaryView('list')}><List size={16} /> Lista</button>
            </div>
            {diaryView === 'calendar' ? (
              <DiaryCalendar library={library} filter={mediaFilter} onDateChange={setWatchedDate} onOpen={handleOpenTitle}
                onDelete={setDeleteTarget} onSessionDate={changeViewingSession} />
            ) : <>
            <div className="pill-group">
              {[
                { id: 'all', label: 'Tudo' },
                { id: 'watching', label: 'Assistindo' },
                { id: 'watchlist', label: 'Quero assistir' },
                { id: 'completed', label: 'Concluídos' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`pill-btn ${listFilter === f.id ? 'active' : ''}`}
                  onClick={() => setListFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {listEntries.length === 0 ? (
              <div className="empty-box">
                Nada por aqui ainda. Abra qualquer título no <strong>Catálogo Online</strong> para marcar episódios, avaliar ou adicionar à sua lista.
              </div>
            ) : (
              <div className="list-stack">
                {listEntries.map((entry) => {
                  const meta = entry.meta;
                  const isMovie = meta.type === 'movie';
                  const prog = isMovie ? null : getSeriesProgress(entry);
                  const eff = getEffectiveRating(entry);

                  return (
                    <div key={meta.id} className="list-row">
                      <button type="button" className="list-thumb" onClick={() => handleOpenTitle(meta)}>
                        {meta.poster ? (
                          <img src={meta.poster} alt={meta.title} />
                        ) : (
                          <div className="poster-fallback" style={{ fontSize: 10 }}>{meta.title}</div>
                        )}
                      </button>

                      <div className="list-info">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                          <button type="button" className="list-title-btn" onClick={() => handleOpenTitle(meta)}>
                            {meta.title}
                          </button>
                          <span className="rank-score tabular" style={{ fontSize: 13 }}>
                            <Star size={12} fill="currentColor" /> {eff !== null ? eff.toFixed(1) : '—'}
                          </span>
                          <button type="button" className="delete-record" aria-label={`Excluir ${meta.title}`}
                            onClick={() => setDeleteTarget({ meta })}><Trash2 size={17} /></button>
                        </div>

                        <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {isMovie
                            ? `Filme • ${meta.year || ''} • ${entry.movieInProgress ? `${entry.movieProgressMinutes || 0}/${meta.runtime || 120} min assistidos` : `${meta.runtime || 120} min`}`
                            : `Série • ${prog.watchedEps}/${prog.totalEps} episódios (${prog.pct}%)`}
                        </p>

                        {!isMovie && (
                          <>
                            <div className="progress-track">
                              <div className="progress-fill" style={{ width: `${prog.pct}%` }} />
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                              {prog.nextEp ? (
                                <>
                                  <span style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                                    Próximo: T{prog.nextEp.season}E{prog.nextEp.episode.number} — {prog.nextEp.episode.title}
                                  </span>
                                  <button
                                    type="button"
                                    className="btn btn-primary"
                                    onClick={() => {
                                      toggleEpisodeWatched(meta, prog.nextEp.season, prog.nextEp.episode.number);
                                      showToast(`T${prog.nextEp.season}E${prog.nextEp.episode.number} marcado como visto!`);
                                    }}
                                  >
                                    <Check size={13} /> Marcar visto
                                  </button>
                                </>
                              ) : (
                                <span style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600 }}>
                                  Série concluída!
                                </span>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            </>}
          </div>
        )}

        {tab === 'rankings' && (
          <div>
            <div className="pill-group">
              {[
                { id: 'overall', label: 'Por Série / Filme (Total)' },
                { id: 'season', label: 'Por Temporada' },
                { id: 'episode', label: 'Por Episódio' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`pill-btn ${rankingMode === m.id ? 'active' : ''}`}
                  onClick={() => setRankingMode(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {rankingRows.length === 0 ? (
              <div className="empty-box">
                Avalie séries, filmes, temporadas ou episódios (escala 0–10) para montar seu ranking automático.
              </div>
            ) : (
              <div className="ranking-card">
                {rankingRows.map((row, idx) => (
                  <button
                    key={row.key}
                    type="button"
                    className="ranking-row"
                    onClick={() => handleOpenTitle(row.meta)}
                  >
                    <span className={`rank-pos tabular ${idx < 3 ? 'top' : ''}`}>#{idx + 1}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {row.title}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{row.subtitle}</div>
                    </div>
                    <span className="source-indicator" style={{ fontSize: 11 }}>{row.tag}</span>
                    <span className="rank-score tabular">
                      <Star size={14} fill="currentColor" /> {row.rating.toFixed(1)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'stats' && (
          <section className="stats-section">
            <div className="section-heading"><div className="section-kicker"><BarChart3 size={13} /> SEUS DADOS</div><h2>Estatísticas</h2></div>
            <div className="stats-grid">
              <MediaStats type="movie" summary={summaries.movie} sources={sourceStats.movie} />
              <MediaStats type="series" summary={summaries.series} sources={sourceStats.series} />
            </div>
          </section>
        )}
      </main>

      {/* Detail Modal */}
      <TitleDetailModal
        tmdbKey={tmdbKey}
        onSettings={() => { closeTitle(); setSettingsOpen(true); }}
        key={activeItem?.id || 'closed'}
        item={activeItem}
        entry={activeItem ? library[activeItem.id] : null}
        loadingDetails={loadingDetails}
        errorDetails={errorDetails}
        onClose={closeTitle}
        onDelete={(meta) => setDeleteTarget({ meta })}
        onToggleWatchlist={toggleWatchlist}
        onToggleMovieWatched={toggleMovieWatched}
        onSetMovieProgress={(item, minutes, source) => { setMovieProgress(item, minutes, source); showToast('Progresso salvo!'); }}
        onClearMovieProgress={(id) => { clearMovieProgress(id); showToast('Progresso desmarcado.'); }}
        onChangeMovieReview={setMovieReview}
        onToggleEpisodeWatched={toggleEpisodeWatched}
        onAddSession={(item, session) => { addViewingSession(item, session); showToast('Sessão salva!'); }}
        onViewingSource={setViewingSource}
        onReleaseAlerts={(item, enabled) => { setReleaseAlerts(item, enabled); showToast(enabled ? 'Avisos ativados.' : 'Avisos desativados.'); }}
        onSetEpisodeProgress={(item, season, episode, minutes, runtime) => {
          setEpisodeProgress(item, season, episode, minutes, runtime);
          showToast('Progresso do episódio salvo!');
        }}
        onToggleSeasonWatchedAll={toggleSeasonWatchedAll}
        onChangeEpisodeComment={setEpisodeComment}
        onChangeWatchedDate={setWatchedDate}
        onOpenRating={(target) => setRatingTarget(target)}
      />

      {/* IMDb-style 0-10 Half-Star Rating Modal */}
      <RatingModal
        key={ratingTarget ? `${ratingTarget.item.id}-${ratingTarget.scope}-${ratingTarget.seasonNumber || ''}-${ratingTarget.epNumber || ''}` : 'closed'}
        open={Boolean(ratingTarget)}
        title={ratingTarget?.title || ''}
        subtitle={ratingTarget?.subtitle || ''}
        initialValue={ratingTarget?.initialValue ?? null}
        onSave={handleSaveRating}
        onClear={handleClearRating}
        onClose={() => setRatingTarget(null)}
      />

      {/* Settings & Backup Modal */}
      <SettingsModal
        open={settingsOpen}
        tmdbKey={tmdbKey}
        onSaveKey={handleSaveTmdbKey}
        onExport={() => {
          exportBackup();
          showToast('Backup JSON baixado!');
        }}
        onImport={(json) => {
          importBackup(json);
          showToast('Backup restaurado com sucesso!');
        }}
        onClose={() => setSettingsOpen(false)}
      />

      {deleteTarget && <DeleteConfirm key={`${deleteTarget.meta.id}-${deleteTarget.season || ''}-${deleteTarget.number || ''}`}
        target={deleteTarget} onCancel={() => setDeleteTarget(null)} onConfirm={(scope) => {
          if (scope === 'session') changeViewingSession(deleteTarget.meta.id, deleteTarget.sessionId, null);
          else if (scope === 'episode') removeEpisode(deleteTarget.meta.id, deleteTarget.season, deleteTarget.number);
          else {
            removeTitle(deleteTarget.meta.id);
            if (activeItem?.id === deleteTarget.meta.id) closeTitle();
          }
          setDeleteTarget(null);
          showToast('Registro excluído.');
        }} />}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
