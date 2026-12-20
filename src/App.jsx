import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search,
  Star,
  Clock,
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
  Cloud,
  Play,
  Clapperboard,
} from 'lucide-react';
import {
  getSavedTmdbKey,
  saveTmdbKey,
  fetchTrendingCatalog,
  searchOnlineCatalog,
  fetchTitleDetails,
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

function formatDuration(days, hours, mins) {
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export default function App() {
  const [tmdbKey, setTmdbKey] = useState(getSavedTmdbKey);
  const [tab, setTab] = useState('catalog'); // catalog | list | rankings | stats
  const [sourceName, setSourceName] = useState('tvmaze');

  const [catalogItems, setCatalogItems] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [listFilter, setListFilter] = useState('all');
  const [rankingMode, setRankingMode] = useState('overall'); // overall | season | episode

  const [activeItem, setActiveItem] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [errorDetails, setErrorDetails] = useState('');

  const [ratingTarget, setRatingTarget] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState('');

  const {
    library,
    replaceLibrary,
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
  } = useLibrary();
  const cloud = useCloudSync(library, replaceLibrary);

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => setToast(''), 2300);
  }, []);

  // Load online catalog (debounced on search)
  useEffect(() => {
    let cancelled = false;
    const delay = searchQuery.trim() ? 380 : 0;
    const timer = setTimeout(async () => {
      setLoadingCatalog(true);
      setCatalogError('');
      try {
        const res = searchQuery.trim()
          ? await searchOnlineCatalog(searchQuery, tmdbKey, typeFilter)
          : await fetchTrendingCatalog(tmdbKey, typeFilter);
        if (!cancelled) {
          setCatalogItems(res.items);
          setSourceName(res.source);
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
  }, [searchQuery, tmdbKey, typeFilter]);

  const handleOpenTitle = async (item) => {
    const existing = library[item.id];
    const baseItem = existing?.meta ? { ...existing.meta, ...item, seasons: existing.meta.seasons || [] } : item;
    setActiveItem(baseItem);
    setErrorDetails('');

    // Already have seasons loaded? Still refresh silently if needed
    if (baseItem.type === 'series' && baseItem.seasons?.length) {
      return;
    }

    setLoadingDetails(true);
    try {
      const detailed = await fetchTitleDetails(item, tmdbKey);
      setActiveItem(detailed);
      syncTitleMeta(detailed);
    } catch (err) {
      setErrorDetails(err.message || 'Não foi possível carregar os episódios.');
    } finally {
      setLoadingDetails(false);
    }
  };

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
        if (meta.type === 'movie') {
          if (listFilter === 'watching') return false;
          if (listFilter === 'watchlist') return entry.watchlist && !entry.watched;
          if (listFilter === 'completed') return entry.watched;
          return entry.watched || entry.watchlist || typeof entry.overallRating === 'number';
        }
        const prog = getSeriesProgress(entry);
        if (listFilter === 'watching') return prog.inProgress;
        if (listFilter === 'watchlist') return entry.watchlist && prog.watchedEps === 0;
        if (listFilter === 'completed') return prog.completed;
        return prog.watchedEps > 0 || entry.watchlist || typeof entry.overallRating === 'number';
      })
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }, [library, listFilter]);

  // Rankings rows (0-10)
  const rankingRows = useMemo(() => {
    const entries = Object.values(library);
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
  }, [library, rankingMode]);

  const genreRows = useMemo(() => {
    const entries = Object.entries(stats.byGenre).sort((a, b) => b[1] - a[1]);
    const max = entries.length ? entries[0][1] : 1;
    return entries.map(([genre, mins]) => ({
      genre,
      mins,
      hours: (mins / 60).toFixed(1),
      pct: Math.max(4, Math.round((mins / max) * 100)),
    }));
  }, [stats.byGenre]);

  if (cloud.status === "starting" || cloud.status === "loading" || cloud.status === "load-error") {
    return <div className="startup-screen">
      <div className="brand-mark"><Clapperboard size={23} /></div>
      <h1>CenaLog</h1>
      <p>{cloud.message || "Preparando seu diário…"}</p>
      {cloud.status === "load-error" && <button className="btn btn-primary" onClick={cloud.retry}>Tentar novamente</button>}
    </div>;
  }

  return (
    <div className="app-shell">
      {/* Header */}
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark"><Clapperboard size={23} /></div>
          <div>
            <h1 className="brand-title">CenaLog</h1>
            <p className="brand-subtitle">Diário de séries e filmes</p>
          </div>
        </div>

        <div className="header-actions">
          <span className="source-indicator catalog-source">
            <span className="source-dot" />
            {sourceName === 'tmdb' ? 'TMDB (Filmes + Séries)' : 'TVmaze (Séries online)'}
          </span>
          <button type="button" className="btn account-button" onClick={cloud.user ? cloud.logout : cloud.login} disabled={["starting", "loading", "saving"].includes(cloud.status)}>
            {cloud.user ? <LogOut size={16} /> : <LogIn size={16} />}
            {cloud.user ? "Sair da conta" : "Entrar com Google"}
          </button>
          <button type="button" className="btn" onClick={() => setSettingsOpen(true)}>
            <Settings size={14} /> API & Backup
          </button>
        </div>
      </header>

      {cloud.message && (
        <div className="cloud-message" role="status">
          <span>{cloud.message}</span>
          <button className="btn" onClick={cloud.retry}>Tentar novamente</button>
        </div>
      )}

      <section className="journal-hero">
        <div className="hero-art" aria-hidden="true" style={catalogItems[0]?.poster ? { backgroundImage: `url("${catalogItems[0].poster}")` } : undefined} />
        <div className="hero-content">
          <div className="hero-eyebrow"><span /> SEU DIÁRIO</div>
          <h2>Seu diário de filmes e séries.</h2>
          <p>Acompanhe o que você assiste, organize sua lista e registre suas notas.</p>
          <div className="cloud-indicator"><Cloud size={15} /> {cloud.user
            ? (cloud.status === "saving" ? "Salvando na nuvem…" : cloud.status === "ready" ? `Sincronizado · ${cloud.user.displayName || cloud.user.email || "Minha conta"}` : "Verificando sincronização")
            : "Entre para sincronizar seus aparelhos"}</div>
        </div>
      </section>

      {/* Counters */}
      <section className="counters-grid" aria-label="Contadores de progresso">
        <div className="counter-card">
          <div className="counter-label">
            <Clock size={14} color="var(--accent)" /> Tempo assistido
          </div>
          <div className="counter-value tabular">
            {formatDuration(stats.days, stats.hours, stats.mins)}
          </div>
          <div className="counter-sub tabular">
            {stats.totalMinutes.toLocaleString('pt-BR')} minutos no total
          </div>
        </div>

        <div className="counter-card">
          <div className="counter-label">
            <Tv size={14} color="var(--accent)" /> Episódios vistos
          </div>
          <div className="counter-value tabular">{stats.episodesWatched}</div>
          <div className="counter-sub">{stats.seriesWatching} série(s) em andamento</div>
        </div>

        <div className="counter-card">
          <div className="counter-label">
            <Film size={14} color="var(--accent)" /> Filmes assistidos
          </div>
          <div className="counter-value tabular">{stats.moviesWatched}</div>
          <div className="counter-sub">{stats.seriesCompleted} série(s) concluída(s)</div>
        </div>

        <div className="counter-card">
          <div className="counter-label">
            <Star size={14} color="var(--amber)" fill="var(--amber)" /> Média geral (0–10)
          </div>
          <div className="counter-value tabular">{stats.avgRating}</div>
          <div className="counter-sub">{Object.keys(library).length} título(s) no diário</div>
        </div>
      </section>

      {/* Tabs */}
      <nav className="tabs-bar" role="tablist">
        <button type="button" className={`tab-btn ${tab === 'catalog' ? 'active' : ''}`} onClick={() => setTab('catalog')}>
          <Compass size={15} /> Catálogo Online
        </button>
        <button type="button" className={`tab-btn ${tab === 'list' ? 'active' : ''}`} onClick={() => setTab('list')}>
          <Bookmark size={15} /> Em Andamento & Lista
        </button>
        <button type="button" className={`tab-btn ${tab === 'rankings' ? 'active' : ''}`} onClick={() => setTab('rankings')}>
          <Trophy size={15} /> Rankings (0–10)
        </button>
        <button type="button" className={`tab-btn ${tab === 'stats' ? 'active' : ''}`} onClick={() => setTab('stats')}>
          <BarChart3 size={15} /> Estatísticas
        </button>
      </nav>

      {tab === 'catalog' && <div className="section-heading">
        <div><div className="section-kicker"><Play size={13} /> EXPLORAR</div><h2>Catálogo online</h2></div>
      </div>}

      {/* Main Content */}
      <main>
        {tab === 'catalog' && (
          <div>
            {!tmdbKey && (
              <div className="banner-hint">
                <span>
                  Catálogo online ativo via <strong>TVmaze</strong> (capas e episódios reais). Para liberar <strong>filmes</strong> e sinopses em português, conecte uma chave gratuita do <strong>TMDB</strong>.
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
                  placeholder={tmdbKey ? 'Buscar filmes e séries no TMDB...' : 'Buscar séries online no TVmaze...'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {tmdbKey && (
                <select
                  className="select"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  aria-label="Filtrar por tipo"
                >
                  <option value="all">Filmes e Séries</option>
                  <option value="series">Só Séries</option>
                  <option value="movie">Só Filmes</option>
                </select>
              )}
            </div>

            {loadingCatalog ? (
              <div className="empty-box">Carregando catálogo online e capas oficiais...</div>
            ) : catalogError ? (
              <div className="error-box">{catalogError}</div>
            ) : catalogItems.length === 0 ? (
              <div className="empty-box">Nenhum título encontrado para essa busca.</div>
            ) : (
              <div className="poster-grid">
                {catalogItems.map((item) => {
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
                        </div>

                        <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {isMovie
                            ? `Filme • ${meta.year || ''} • ${meta.runtime || 120} min`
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
          <div className="stats-grid">
            <div className="panel-card">
              <h3>Resumo da sua maratona</h3>
              <div className="stat-row">
                <span style={{ color: 'var(--text-muted)' }}>Tempo total assistido</span>
                <strong className="tabular">
                  {stats.days} dias, {stats.hours}h e {stats.mins} min
                </strong>
              </div>
              <div className="stat-row">
                <span style={{ color: 'var(--text-muted)' }}>Episódios vistos</span>
                <strong className="tabular">{stats.episodesWatched}</strong>
              </div>
              <div className="stat-row">
                <span style={{ color: 'var(--text-muted)' }}>Filmes assistidos</span>
                <strong className="tabular">{stats.moviesWatched}</strong>
              </div>
              <div className="stat-row">
                <span style={{ color: 'var(--text-muted)' }}>Séries em andamento</span>
                <strong className="tabular">{stats.seriesWatching}</strong>
              </div>
              <div className="stat-row">
                <span style={{ color: 'var(--text-muted)' }}>Séries concluídas</span>
                <strong className="tabular">{stats.seriesCompleted}</strong>
              </div>
            </div>

            <div className="panel-card">
              <h3>Tempo assistido por gênero</h3>
              {genreRows.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Marque episódios ou filmes como assistidos para ver o gráfico por gênero.
                </p>
              ) : (
                genreRows.map((g) => (
                  <div key={g.genre} className="genre-bar-item">
                    <div className="genre-bar-head">
                      <span>{g.genre}</span>
                      <span className="tabular" style={{ color: 'var(--text-muted)' }}>
                        {g.hours}h ({g.mins} min)
                      </span>
                    </div>
                    <div className="genre-bar-track">
                      <div className="genre-bar-fill" style={{ width: `${g.pct}%` }} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      {/* Detail Modal */}
      <TitleDetailModal
        item={activeItem}
        entry={activeItem ? library[activeItem.id] : null}
        loadingDetails={loadingDetails}
        errorDetails={errorDetails}
        onClose={() => setActiveItem(null)}
        onToggleWatchlist={toggleWatchlist}
        onToggleMovieWatched={toggleMovieWatched}
        onChangeMovieReview={setMovieReview}
        onToggleEpisodeWatched={toggleEpisodeWatched}
        onToggleSeasonWatchedAll={toggleSeasonWatchedAll}
        onChangeEpisodeComment={setEpisodeComment}
        onOpenRating={(target) => setRatingTarget(target)}
      />

      {/* IMDb-style 0-10 Half-Star Rating Modal */}
      <RatingModal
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

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
