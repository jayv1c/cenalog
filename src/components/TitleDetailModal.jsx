import { useState, useEffect } from 'react';
import { X, Star, Check, Bookmark } from 'lucide-react';
import { getSeasonAvg, getSeriesProgress } from '../store/useLibrary';

export default function TitleDetailModal({
  item,
  entry,
  loadingDetails,
  errorDetails,
  onClose,
  onToggleWatchlist,
  onToggleMovieWatched,
  onChangeMovieReview,
  onToggleEpisodeWatched,
  onToggleSeasonWatchedAll,
  onChangeEpisodeComment,
  onOpenRating,
}) {
  const [activeSeason, setActiveSeason] = useState(1);

  useEffect(() => {
    if (item?.seasons?.length) {
      setActiveSeason(item.seasons[0].number);
    } else {
      setActiveSeason(1);
    }
  }, [item?.id, item?.seasons?.length]);

  if (!item) return null;

  const isMovie = item.type === 'movie';
  const progress = !isMovie && entry ? getSeriesProgress({ ...entry, meta: { ...item, seasons: item.seasons || entry.meta?.seasons || [] } }) : null;
  const currentSeasonMeta = item.seasons?.find((s) => s.number === activeSeason) || item.seasons?.[0];
  const currentSeasonRec = currentSeasonMeta ? entry?.seasonRecords?.[currentSeasonMeta.number] : null;
  const currentSeasonAvg =
    currentSeasonMeta && entry ? getSeasonAvg(entry, currentSeasonMeta.number, item.seasons) : null;
  const allSeasonWatched =
    currentSeasonMeta?.episodes?.length > 0 &&
    currentSeasonMeta.episodes.every((ep) => currentSeasonRec?.episodes?.[ep.number]?.watched);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-shell">
        <div className="detail-hero">
          {(item.backdrop || item.poster) && (
            <div className="detail-hero-bg" style={{ backgroundImage: `url(${item.backdrop || item.poster})` }} />
          )}
          <div className="detail-hero-content">
            <div className="detail-poster">
              {item.poster ? (
                <img src={item.poster} alt={item.title} />
              ) : (
                <div className="poster-fallback">{item.title}</div>
              )}
            </div>

            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div>
                  <h2 style={{ fontSize: 22, lineHeight: 1.15 }}>{item.title}</h2>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    {isMovie ? 'Filme' : 'Série'}
                    {item.year ? ` • ${item.year}` : ''}
                    {isMovie && item.runtime ? ` • ${item.runtime} min` : ''}
                    {item.genres?.length ? ` • ${item.genres.slice(0, 3).join(', ')}` : ''}
                  </p>
                </div>
                <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar">
                  <X size={16} />
                </button>
              </div>

              <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.55, maxHeight: 84, overflow: 'hidden' }}>
                {item.synopsis}
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                {isMovie ? (
                  <button
                    type="button"
                    className={`btn ${entry?.watched ? 'btn-primary' : ''}`}
                    onClick={() => onToggleMovieWatched(item)}
                  >
                    <Check size={14} /> {entry?.watched ? 'Assistido' : 'Marcar assistido'}
                  </button>
                ) : (
                  progress && (
                    <span className="source-indicator tabular">
                      {progress.watchedEps}/{progress.totalEps} ep ({progress.pct}%)
                    </span>
                  )
                )}

                <button
                  type="button"
                  className={`btn ${entry?.watchlist ? 'btn-amber-soft' : ''}`}
                  onClick={() => onToggleWatchlist(item)}
                >
                  <Bookmark size={14} /> {entry?.watchlist ? 'Na minha lista' : 'Quero assistir'}
                </button>

                {item.communityRating && (
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Star size={13} color="var(--amber)" fill="var(--amber)" />
                    Público: <strong className="tabular" style={{ color: 'var(--text)' }}>{item.communityRating.toFixed(1)}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="modal-body">
          {/* Overall Rating */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '12px 14px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>
                {isMovie ? 'Sua nota do filme' : 'Nota geral da série'}
              </div>
              {!isMovie && progress?.autoAvg !== null && progress?.autoAvg !== undefined && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Média automática dos episódios: <strong className="tabular">{progress.autoAvg.toFixed(1)} / 10</strong>
                </div>
              )}
            </div>

            <button
              type="button"
              className={`btn ${typeof entry?.overallRating === 'number' ? 'btn-amber-soft' : ''}`}
              onClick={() =>
                onOpenRating({
                  scope: 'overall',
                  item,
                  title: item.title,
                  subtitle: isMovie ? `Filme • ${item.year || ''}` : 'Nota geral da série',
                  initialValue: entry?.overallRating ?? null,
                })
              }
            >
              <Star
                size={14}
                fill={typeof entry?.overallRating === 'number' ? 'currentColor' : 'none'}
              />
              <span className="tabular">
                {typeof entry?.overallRating === 'number' ? `${entry.overallRating.toFixed(1)} / 10` : 'Avaliar (0–10)'}
              </span>
            </button>
          </div>

          {isMovie ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label style={{ fontSize: 13, fontWeight: 700 }}>Sua review / anotações</label>
              <textarea
                rows={4}
                className="textarea"
                placeholder="Escreva o que achou do filme..."
                value={entry?.review || ''}
                onChange={(e) => onChangeMovieReview(item, e.target.value)}
              />
            </div>
          ) : loadingDetails ? (
            <div className="empty-box">Carregando temporadas e episódios online...</div>
          ) : errorDetails ? (
            <div className="error-box">{errorDetails}</div>
          ) : !item.seasons?.length ? (
            <div className="empty-box">Nenhum episódio encontrado para esta série.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="tabs-bar" style={{ marginBottom: 0 }}>
                {item.seasons.map((s) => {
                  const sRating = entry?.seasonRecords?.[s.number]?.rating;
                  const sAvg = entry ? getSeasonAvg(entry, s.number, item.seasons) : null;
                  const displayR = typeof sRating === 'number' ? sRating : sAvg;
                  return (
                    <button
                      key={s.number}
                      type="button"
                      className={`tab-btn ${currentSeasonMeta?.number === s.number ? 'active' : ''}`}
                      onClick={() => setActiveSeason(s.number)}
                    >
                      Temp. {s.number}
                      {displayR !== null && displayR !== undefined && (
                        <span className="tabular" style={{ color: 'var(--amber)', fontSize: 12 }}>
                          ★ {displayR.toFixed(1)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {currentSeasonMeta && (
                <>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '12px 14px',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-md)',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>
                        {currentSeasonMeta.name || `Temporada ${currentSeasonMeta.number}`}
                      </div>
                      {currentSeasonAvg !== null && (
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Média dos episódios: <strong className="tabular">{currentSeasonAvg.toFixed(1)} / 10</strong>
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className={`btn ${typeof currentSeasonRec?.rating === 'number' ? 'btn-amber-soft' : ''}`}
                        onClick={() =>
                          onOpenRating({
                            scope: 'season',
                            item,
                            seasonNumber: currentSeasonMeta.number,
                            title: item.title,
                            subtitle: `Temporada ${currentSeasonMeta.number}`,
                            initialValue: currentSeasonRec?.rating ?? null,
                          })
                        }
                      >
                        <Star
                          size={14}
                          fill={typeof currentSeasonRec?.rating === 'number' ? 'currentColor' : 'none'}
                        />
                        <span className="tabular">
                          {typeof currentSeasonRec?.rating === 'number'
                            ? `${currentSeasonRec.rating.toFixed(1)} / 10`
                            : 'Nota da temp.'}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() =>
                          onToggleSeasonWatchedAll(item, currentSeasonMeta.number, currentSeasonMeta.episodes)
                        }
                      >
                        {allSeasonWatched ? 'Desmarcar temp.' : 'Marcar temp. inteira'}
                      </button>
                    </div>
                  </div>

                  <div className="episode-list">
                    {currentSeasonMeta.episodes.map((ep) => {
                      const eRec = currentSeasonRec?.episodes?.[ep.number] || {};
                      return (
                        <div key={ep.number} className="episode-item">
                          <div className="episode-head">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                              <button
                                type="button"
                                className={`ep-check ${eRec.watched ? 'checked' : ''}`}
                                onClick={() => onToggleEpisodeWatched(item, currentSeasonMeta.number, ep.number)}
                                aria-label={`Marcar episódio ${ep.number}`}
                              >
                                <Check size={14} strokeWidth={3} />
                              </button>
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 13, fontWeight: 600 }}>
                                  {ep.number}. {ep.title}
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--text-subtle)' }}>
                                  {ep.runtime || item.runtime || 45} min
                                  {ep.airDate ? ` • ${ep.airDate}` : ''}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              className={`btn ${typeof eRec.rating === 'number' ? 'btn-amber-soft' : ''}`}
                              onClick={() =>
                                onOpenRating({
                                  scope: 'episode',
                                  item,
                                  seasonNumber: currentSeasonMeta.number,
                                  epNumber: ep.number,
                                  title: item.title,
                                  subtitle: `T${currentSeasonMeta.number}E${ep.number} — ${ep.title}`,
                                  initialValue: eRec.rating ?? null,
                                })
                              }
                            >
                              <Star size={13} fill={typeof eRec.rating === 'number' ? 'currentColor' : 'none'} />
                              <span className="tabular">
                                {typeof eRec.rating === 'number' ? `${eRec.rating.toFixed(1)}` : 'Avaliar'}
                              </span>
                            </button>
                          </div>

                          <input
                            type="text"
                            className="input"
                            style={{ padding: '6px 10px', fontSize: 12 }}
                            placeholder="Comentário rápido deste episódio..."
                            value={eRec.comment || ''}
                            onChange={(e) =>
                              onChangeEpisodeComment(item, currentSeasonMeta.number, ep.number, e.target.value)
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
