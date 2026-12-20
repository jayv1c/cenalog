import { useState } from 'react';
import { ArrowLeft, Star, Check, Bookmark, Trash2 } from 'lucide-react';
import { getSeasonAvg, getSeriesProgress } from '../store/useLibrary';
import DateEditButton from './DateEditButton';
import MovieProgress from './MovieProgress';
import EpisodeProgress from './EpisodeProgress';
import ViewingSessionForm from './ViewingSessionForm';
import ViewingSource from './ViewingSource';
import WatchAvailability from './WatchAvailability';
import { useDialogAccessibility } from './useDialogAccessibility';
import AutoSaveNote from './AutoSaveNote';
import { dateLabel } from '../store/dates';

function Synopsis({ text }) {
  const [expanded, setExpanded] = useState(false);
  if (!text) return null;
  return <div className="synopsis">
    <p className={expanded ? '' : 'synopsis-clamped'}>{text}</p>
    {text.length > 130 && <button type="button" onClick={() => setExpanded((v) => !v)}>{expanded ? 'Ver menos' : 'Ver sinopse completa'}</button>}
  </div>;
}

export default function TitleDetailModal({
  item,
  entry,
  tmdbKey,
  onSettings,
  loadingDetails,
  errorDetails,
  onClose,
  onDelete,
  onToggleWatchlist,
  onSetMovieProgress,
  onClearMovieProgress,
  onChangeMovieReview,
  onToggleEpisodeWatched,
  onSetEpisodeProgress,
  onAddSession,
  onViewingSource,
  onReleaseAlerts,
  onToggleSeasonWatchedAll,
  onChangeEpisodeComment,
  onChangeWatchedDate,
  onOpenRating,
}) {
  const [activeSeason, setActiveSeason] = useState(null);

  const dialogRef = useDialogAccessibility(Boolean(item), onClose);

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
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-shell title-modal">
        <div className="detail-navigation">
          <button type="button" className="btn" onClick={onClose}><ArrowLeft size={17} /> Voltar</button>
          {entry && <button type="button" className="delete-record" aria-label={`Excluir ${item.title}`} onClick={() => onDelete(item)}><Trash2 size={18} /></button>}
        </div>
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
                    {item.year ? ` • ${item.year}${!isMovie ? ` – ${item.seriesEnded && item.endYear ? item.endYear : ''}` : ''}` : ''}
                    {isMovie && item.runtime ? ` • ${item.runtime} min` : ''}
                    {item.genres?.length ? ` • ${item.genres.slice(0, 3).join(', ')}` : ''}
                  </p>
                </div>
              </div>

              <Synopsis key={item.id} text={item.synopsis} />
              <WatchAvailability key={item.id} item={item} tmdbKey={tmdbKey} onSettings={onSettings} />

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                {isMovie ? (
                  <span className="source-indicator">{entry?.watched ? 'Assistido' : entry?.movieInProgress ? 'Em andamento' : 'Ainda não assistido'}</span>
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
          {!isMovie && item.seriesEnded === true && <div className="series-ended-label">Série encerrada</div>}
          {!isMovie && item.seriesEnded === false && <label className="release-toggle">
            <input type="checkbox" checked={Boolean(entry?.releaseAlerts)} onChange={(e) => onReleaseAlerts(item, e.target.checked)} />
            Avisar sobre novas temporadas neste app
          </label>}
          {isMovie && <MovieProgress key={item.id + ':' + Boolean(entry?.watched) + ':' + Boolean(entry?.movieInProgress) + ':' + (entry?.movieProgressMinutes || 0)}
            item={item} entry={entry} onSave={onSetMovieProgress} onClear={onClearMovieProgress} onSourceChange={onViewingSource} />}
          {isMovie && (entry?.watched || entry?.movieInProgress) && <ViewingSessionForm runtime={item.runtime || 120} onSave={(session) => onAddSession(item, session)} />}
          {isMovie && (entry?.watched || entry?.movieInProgress) && <div className="detail-date-row">
            <DateEditButton value={entry.watched ? entry.watchedAt : entry.progressAt} title={item.title}
              onChange={(date) => onChangeWatchedDate(item.id, date)} />
          </div>}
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
              <AutoSaveNote key={item.id} multiline
                placeholder="Escreva o que achou do filme..."
                value={entry?.review || ''}
                onSave={(value) => onChangeMovieReview(item, value)}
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
                                  {ep.airDate ? ` • Estreia: ${dateLabel(ep.airDate)}` : ''}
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
                            {(eRec.watched || eRec.progressMinutes > 0) && <DateEditButton
                              value={eRec.watched ? eRec.watchedAt : eRec.progressAt} title={`${item.title} T${currentSeasonMeta.number}E${ep.number}`}
                              onChange={(date) => onChangeWatchedDate(item.id, date, currentSeasonMeta.number, ep.number)} />}
                          </div>

                          {(eRec.watched || eRec.progressMinutes > 0) && <ViewingSource key={currentSeasonMeta.number + '-' + ep.number}
                            value={eRec.viewingSource || ''}
                            onChange={(source) => onViewingSource(item.id, source, currentSeasonMeta.number, ep.number)} />}

                          {!eRec.watched && <EpisodeProgress key={`${item.id}-${currentSeasonMeta.number}-${ep.number}-${eRec.progressMinutes || 0}`}
                            value={eRec.progressMinutes || 0} runtime={ep.runtime || item.runtime || 45}
                            onSave={(minutes) => onSetEpisodeProgress(item, currentSeasonMeta.number, ep.number, minutes, ep.runtime || item.runtime || 45)} />}
                          {(eRec.watched || eRec.progressMinutes > 0) && <ViewingSessionForm runtime={ep.runtime || item.runtime || 45}
                            onSave={(session) => onAddSession(item, { ...session, season: currentSeasonMeta.number, episode: ep.number })} />}

                          <AutoSaveNote key={`${item.id}-${currentSeasonMeta.number}-${ep.number}`}
                            placeholder="Comentário rápido deste episódio..."
                            value={eRec.comment || ''}
                            onSave={(value) => onChangeEpisodeComment(item, currentSeasonMeta.number, ep.number, value)}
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
